import mongoose from 'mongoose';

const candidateSchema = new mongoose.Schema({
  // Canonical Identity
  candidateCode: {
    type: String,
    default: () => `CAN-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
  },
  organizationId: {
    type: String,
    default: 'org_default',
    index: true
  },
  isTrial: { type: Boolean, default: false },
  jobId: {
    type: String,
    default: null,
    index: true
  },
  shortlistStatus: {
    type: String,
    enum: ['new', 'shortlisted', 'further_review', 'rejected'],
    default: 'new'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  primaryEmail: {
    type: String,
    sparse: true,
    index: true,
    default: null
  },
  fullName: {
    type: String,
    default: null
  },
  phone: {
    type: String,
    default: null
  },
  totalVersions: {
    type: Number,
    default: 1
  },
  activeVersionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ResumeVersion',
    default: null
  },
  tags: {
    type: [String],
    default: []
  },
  notes: [
    {
      author: { type: String, default: 'Recruiter' },
      content: { type: String, required: true },
      createdAt: { type: Date, default: Date.now }
    }
  ],

  // Backward compatibility fields with V2 (representing active version snapshot)
  fileName: {
    type: String,
    required: true
  },
  filePath: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  rawText: {
    type: String,
    required: true
  },
  pageCount: {
    type: Number,
    default: 1
  },
  charCount: {
    type: Number,
    default: 0
  },
  parsedProfile: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  }
}, {
  timestamps: true
});

const Candidate = mongoose.model('Candidate', candidateSchema);

export default Candidate;
