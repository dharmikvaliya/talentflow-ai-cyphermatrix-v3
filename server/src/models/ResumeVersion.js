import mongoose from 'mongoose';

const resumeVersionSchema = new mongoose.Schema({
  candidateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Candidate',
    required: true,
    index: true
  },
  versionNumber: {
    type: Number,
    required: true,
    default: 1
  },
  repositoryUrl: { type: String, default: null },
  fileName: {
    type: String,
    required: true
  },
  filePath: {
    type: String,
    default: ''
  },
  fileSize: {
    type: Number,
    required: true
  },
  fileHash: {
    type: String,
    default: ''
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
  },
  strategyApplied: {
    type: String,
    enum: ['initial', 'new_version', 'replace'],
    default: 'initial'
  },
  diffFromPrevious: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  status: {
    type: String,
    enum: ['active', 'archived', 'superseded'],
    default: 'active'
  }
}, {
  timestamps: true
});

resumeVersionSchema.index({ candidateId: 1, versionNumber: -1 });

const ResumeVersion = mongoose.model('ResumeVersion', resumeVersionSchema);

export default ResumeVersion;
