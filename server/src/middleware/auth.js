import crypto from 'crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { ROLES, hasPermission } from '../config/permissions.js';

// In-memory stores when MongoDB is disconnected (test/local fallback)
export const memoryUsers = new Map();
export const memoryJobs = new Map();
export const memoryFeedbacks = new Map();
export const memoryAuditLogs = [];

const developmentSecret = crypto.randomBytes(32);
const getJwtSecret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('Configure JWT_SECRET before starting the server.');
  return developmentSecret;
};

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function base64UrlEncode(str) {
  return Buffer.from(str).toString('base64url');
}

function base64UrlDecode(str) {
  return Buffer.from(str, 'base64url').toString('utf8');
}

export function signToken(user) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    sub: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    organizationId: user.organizationId || 'org_default',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 // 7 days
  }));
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(payload));
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function findUserById(userId) {
  if (mongoose.connection.readyState === 1 && mongoose.isValidObjectId(userId)) {
    return User.findById(userId);
  }
  return memoryUsers.get(userId?.toString()) || null;
}

export async function findUserByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (mongoose.connection.readyState === 1) {
    return User.findOne({ email: normalized });
  }
  for (const u of memoryUsers.values()) {
    if (u.email === normalized) return u;
  }
  return null;
}

/**
 * Strict fail-closed authentication middleware.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required. Please sign in.' }
      });
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.sub) {
      return res.status(401).json({
        error: { code: 'INVALID_TOKEN', message: 'Invalid or expired session token.' }
      });
    }

    const user = await findUserById(decoded.sub);
    if (!user || user.isActive === false) {
      return res.status(401).json({
        error: { code: 'ACCOUNT_INACTIVE', message: 'User account not found or deactivated.' }
      });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId || 'org_default',
      assignedJobIds: user.assignedJobIds || []
    };

    next();
  } catch (err) {
    return res.status(401).json({
      error: { code: 'AUTH_ERROR', message: 'Authentication failed.' }
    });
  }
}

/**
 * Permission middleware (fail-closed 403).
 */
export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user || !hasPermission(req.user.role, permission)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: `Insufficient permissions. Required permission: ${permission}`
        }
      });
    }
    next();
  };
}

/**
 * Role middleware (fail-closed 403).
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have the required role to access this resource.'
        }
      });
    }
    next();
  };
}

/**
 * Optional auth for legacy endpoints in automated test mode unless REQUIRE_AUTH=true.
 * In production or when Bearer token is present, enforces strict JWT verification.
 */
export async function enforceAuthUnlessLegacyTest(req, res, next) {
  const hasAuthHeader = Boolean(req.headers.authorization);
  const isLegacyTestBypass = process.env.NODE_ENV === 'test' && process.env.REQUIRE_AUTH !== 'true' && !hasAuthHeader;

  if (isLegacyTestBypass) {
    req.user = { id: 'legacy-test', organizationId: 'org_default', role: ROLES.ADMIN, name: 'Test recruiter' };
    return next();
  }
  return requireAuth(req, res, next);
}

/**
 * Verifies organization & job-level access scope.
 */
export function canAccessJob(user, job) {
  if (!user || !job) return false;
  if (user.organizationId !== (job.organizationId || 'org_default')) return false;
  if (user.role === ROLES.ADMIN) return true;

  const jobIdStr = job._id.toString();
  const isAssignedOnJob = Array.isArray(job.assignedUserIds) && job.assignedUserIds.includes(user.id);
  const isAssignedOnUser = Array.isArray(user.assignedJobIds) && user.assignedJobIds.includes(jobIdStr);
  const isCreator = job.createdBy === user.id;

  // If job has explicit assignments, enforce them; if recruiter created it or is assigned, allow
  if (isAssignedOnJob || isAssignedOnUser || isCreator) return true;
  // HIRING_MANAGER and REVIEWER see their organization's jobs unless scoped to specific assignedJobIds
  if ((user.role === ROLES.HIRING_MANAGER || user.role === ROLES.REVIEWER) && (!user.assignedJobIds || user.assignedJobIds.length === 0)) {
    return true;
  }
  // Recruiters can also view open unassigned org jobs unless restricted
  if (user.role === ROLES.RECRUITER && (!job.assignedUserIds || job.assignedUserIds.length === 0)) {
    return true;
  }
  return false;
}

/**
 * Records sensitive operations to AuditLog.
 */
export async function recordAuditLog({
  organizationId = 'org_default',
  actorId = null,
  actorEmail = 'system',
  actorRole = 'SYSTEM',
  action,
  resourceType = 'system',
  resourceId = null,
  details = null,
  ipAddress = null
}) {
  const entry = {
    organizationId,
    actorId,
    actorEmail,
    actorRole,
    action,
    resourceType,
    resourceId: resourceId ? resourceId.toString() : null,
    details,
    ipAddress,
    createdAt: new Date().toISOString()
  };

  memoryAuditLogs.unshift(entry);
  if (memoryAuditLogs.length > 500) memoryAuditLogs.pop();

  if (mongoose.connection.readyState === 1) {
    try {
      await AuditLog.create(entry);
    } catch (err) {
      console.warn('[AuditLog] Failed to persist audit log:', err.message);
    }
  }
}
