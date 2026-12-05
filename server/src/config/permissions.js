/**
 * Role-Based Access Control (RBAC) & Modular Permissions Matrix
 */
export const ROLES = {
  ADMIN: 'ADMIN',
  RECRUITER: 'RECRUITER',
  HIRING_MANAGER: 'HIRING_MANAGER',
  REVIEWER: 'REVIEWER'
};

export const PERMISSIONS = {
  // Jobs
  JOB_VIEW: 'job:view',
  JOB_CREATE: 'job:create',
  JOB_EDIT: 'job:edit',

  // Candidates & Analysis
  CANDIDATE_VIEW: 'candidate:view',
  CANDIDATE_UPLOAD: 'candidate:upload',
  CANDIDATE_SHORTLIST: 'candidate:shortlist',
  CANDIDATE_NOTES: 'candidate:notes',

  // Feedback & Scorecards
  FEEDBACK_VIEW: 'feedback:view',
  FEEDBACK_SUBMIT: 'feedback:submit',

  // Reports
  SECURITY_REVIEW: 'security:review',
  REPORT_EXPORT: 'report:export',

  // Administration
  ADMIN_USERS: 'admin:users',
  ADMIN_ROLES: 'admin:roles',
  ADMIN_PROVIDERS: 'admin:providers',
  ADMIN_TRIAL: 'admin:trial',
  ADMIN_MONITORING: 'admin:monitoring',
  ADMIN_AUDIT_LOGS: 'admin:audit_logs'
};

export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: Object.values(PERMISSIONS),
  [ROLES.RECRUITER]: [
    PERMISSIONS.JOB_VIEW,
    PERMISSIONS.JOB_CREATE,
    PERMISSIONS.JOB_EDIT,
    PERMISSIONS.CANDIDATE_VIEW,
    PERMISSIONS.CANDIDATE_UPLOAD,
    PERMISSIONS.CANDIDATE_SHORTLIST,
    PERMISSIONS.CANDIDATE_NOTES,
    PERMISSIONS.FEEDBACK_VIEW,
    PERMISSIONS.FEEDBACK_SUBMIT,
    PERMISSIONS.REPORT_EXPORT
  ],
  [ROLES.HIRING_MANAGER]: [
    PERMISSIONS.JOB_VIEW,
    PERMISSIONS.CANDIDATE_VIEW,
    PERMISSIONS.CANDIDATE_SHORTLIST,
    PERMISSIONS.CANDIDATE_NOTES,
    PERMISSIONS.FEEDBACK_VIEW,
    PERMISSIONS.FEEDBACK_SUBMIT,
    PERMISSIONS.REPORT_EXPORT
  ],
  [ROLES.REVIEWER]: [
    PERMISSIONS.JOB_VIEW,
    PERMISSIONS.CANDIDATE_VIEW,
    PERMISSIONS.FEEDBACK_VIEW,
    PERMISSIONS.FEEDBACK_SUBMIT
  ]
};

export function hasPermission(role, permission) {
  if (!role || !ROLE_PERMISSIONS[role]) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function getPermissionsForRole(role) {
  return ROLE_PERMISSIONS[role] || [];
}
