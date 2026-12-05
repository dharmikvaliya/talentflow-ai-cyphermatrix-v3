import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { ROLES, getPermissionsForRole } from '../config/permissions.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  findUserByEmail,
  memoryUsers,
  recordAuditLog
} from '../middleware/auth.js';

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    organizationId: user.organizationId || 'org_default',
    assignedJobIds: user.assignedJobIds || [],
    isActive: user.isActive !== false,
    approvalStatus: user.approvalStatus || (user.isActive === false ? 'PENDING' : 'APPROVED'),
    permissions: getPermissionsForRole(user.role),
    lastLoginAt: user.lastLoginAt || null,
    createdAt: user.createdAt
  };
}

/**
 * POST /api/auth/register
 * Public registration. Strictly forbids self-assignment of ADMIN role.
 */
export async function register(req, res, next) {
  try {
    const { name, email, password, role, organizationId } = req.body;
    if (!name || !email || !password || String(password).length < 6) {
      return res.status(400).json({
        error: { code: 'INVALID_INPUT', message: 'Name, valid email, and password (min 6 chars) are required.' }
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await findUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' }
      });
    }

    // Security: Public registration NEVER allows ADMIN role
    const allowedPublicRoles = [ROLES.RECRUITER, ROLES.HIRING_MANAGER, ROLES.REVIEWER];
    const assignedRole = allowedPublicRoles.includes(role) ? role : ROLES.RECRUITER;
    const orgId = String(organizationId || 'org_default').trim() || 'org_default';
    const passwordHash = hashPassword(password);

    let newUser;
    if (mongoose.connection.readyState === 1) {
      newUser = await User.create({
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash,
        role: assignedRole,
        organizationId: orgId,
        isActive: false,
        approvalStatus: 'PENDING'
      });
    } else {
      const id = `mem_user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      newUser = {
        _id: id,
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash,
        role: assignedRole,
        organizationId: orgId,
        assignedJobIds: [],
        isActive: false,
        approvalStatus: 'PENDING',
        createdAt: new Date().toISOString()
      };
      memoryUsers.set(id, newUser);
    }

    await recordAuditLog({
      organizationId: orgId,
      actorId: newUser._id.toString(),
      actorEmail: normalizedEmail,
      actorRole: assignedRole,
      action: 'USER_REGISTRATION_PENDING',
      resourceType: 'User',
      resourceId: newUser._id.toString(),
      ipAddress: req.ip
    });

    return res.status(201).json({
      pendingApproval: true,
      message: 'Registration submitted. An administrator must approve your account before you can sign in.',
      user: sanitizeUser(newUser)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/bootstrap-admin
 * Securely bootstraps the very first ADMIN for an organization.
 * Fails closed (403) if an ADMIN already exists in that organization.
 */
export async function bootstrapAdmin(req, res, next) {
  try {
    const { name, email, password, organizationId = 'org_default', bootstrapSecret } = req.body;
    if (!name || !email || !password || String(password).length < 6) {
      return res.status(400).json({
        error: { code: 'INVALID_INPUT', message: 'Name, email, and password (min 6 chars) are required.' }
      });
    }

    if (!process.env.ADMIN_BOOTSTRAP_SECRET || bootstrapSecret !== process.env.ADMIN_BOOTSTRAP_SECRET) {
      return res.status(403).json({
        error: { code: 'INVALID_BOOTSTRAP_SECRET', message: 'Invalid admin bootstrap secret.' }
      });
    }

    const orgId = String(organizationId).trim() || 'org_default';
    let existingAdmin = null;
    if (mongoose.connection.readyState === 1) {
      existingAdmin = await User.findOne({ organizationId: orgId, role: ROLES.ADMIN });
    } else {
      for (const u of memoryUsers.values()) {
        if ((u.organizationId || 'org_default') === orgId && u.role === ROLES.ADMIN) {
          existingAdmin = u;
          break;
        }
      }
    }

    if (existingAdmin) {
      return res.status(403).json({
        error: {
          code: 'ADMIN_ALREADY_BOOTSTRAPPED',
          message: 'An organization Admin already exists. New Admins must be created by an existing Admin.'
        }
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingEmail = await findUserByEmail(normalizedEmail);
    if (existingEmail) {
      return res.status(409).json({
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' }
      });
    }

    const passwordHash = hashPassword(password);
    let adminUser;
    if (mongoose.connection.readyState === 1) {
      adminUser = await User.create({
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash,
        role: ROLES.ADMIN,
        organizationId: orgId,
        isActive: true
      });
    } else {
      const id = `mem_admin_${Date.now()}`;
      adminUser = {
        _id: id,
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash,
        role: ROLES.ADMIN,
        organizationId: orgId,
        assignedJobIds: [],
        isActive: true,
        createdAt: new Date().toISOString()
      };
      memoryUsers.set(id, adminUser);
    }

    const token = signToken(adminUser);
    await recordAuditLog({
      organizationId: orgId,
      actorId: adminUser._id.toString(),
      actorEmail: normalizedEmail,
      actorRole: ROLES.ADMIN,
      action: 'ADMIN_BOOTSTRAPPED',
      resourceType: 'User',
      resourceId: adminUser._id.toString(),
      ipAddress: req.ip
    });

    return res.status(201).json({
      token,
      user: sanitizeUser(adminUser)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/login
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Email and password are required.' }
      });
    }

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' }
      });
    }

    if (user.approvalStatus === 'PENDING') {
      return res.status(403).json({
        error: { code: 'ACCOUNT_PENDING_APPROVAL', message: 'Your registration is pending administrator approval.' }
      });
    }

    if (user.approvalStatus === 'REJECTED') {
      return res.status(403).json({
        error: { code: 'ACCOUNT_REJECTED', message: 'Your registration request was rejected by an administrator.' }
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        error: { code: 'ACCOUNT_DEACTIVATED', message: 'Your account has been deactivated. Contact an administrator.' }
      });
    }

    user.lastLoginAt = new Date();
    if (mongoose.connection.readyState === 1 && typeof user.save === 'function') {
      await user.save();
    }

    const token = signToken(user);
    await recordAuditLog({
      organizationId: user.organizationId || 'org_default',
      actorId: user._id.toString(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: user._id.toString(),
      ipAddress: req.ip
    });

    return res.json({
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/auth/me
 */
export async function getMe(req, res) {
  return res.json({
    user: {
      ...req.user,
      permissions: getPermissionsForRole(req.user.role)
    }
  });
}
