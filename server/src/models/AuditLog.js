import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  organizationId: {
    type: String,
    default: 'org_default',
    index: true
  },
  actorId: {
    type: String,
    default: null
  },
  actorEmail: {
    type: String,
    default: 'system'
  },
  actorRole: {
    type: String,
    default: 'SYSTEM'
  },
  action: {
    type: String,
    required: true
  },
  resourceType: {
    type: String,
    default: 'system'
  },
  resourceId: {
    type: String,
    default: null
  },
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  ipAddress: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
