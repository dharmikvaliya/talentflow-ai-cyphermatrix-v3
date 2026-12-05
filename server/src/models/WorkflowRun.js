import mongoose from 'mongoose';

const stageTraceSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'success', 'failed', 'skipped'],
    default: 'pending'
  },
  branch: {
    type: String,
    enum: ['root', 'parallel_analysis_a', 'parallel_analysis_b', 'parallel_analysis_c', 'barrier_scoring', 'downstream_questions', 'downstream_recommendation', 'report_assembler'],
    default: 'root'
  },
  startedAt: {
    type: Date,
    default: null
  },
  endedAt: {
    type: Date,
    default: null
  },
  durationMs: {
    type: Number,
    default: 0
  },
  inputSummary: {
    type: String,
    default: ''
  },
  output: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  retries: {
    type: Number,
    default: 0
  },
  error: {
    type: String,
    default: null
  },
  provider: {
    type: String,
    default: null
  },
  model: {
    type: String,
    default: null
  },
  fallbackUsed: {
    type: Boolean,
    default: false
  },
  fallbackWarning: {
    type: String,
    default: null
  },
  repairedTruncation: {
    type: Boolean,
    default: false
  }
}, { _id: false });

const workflowRunSchema = new mongoose.Schema({
  candidateId: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  organizationId: {
    type: String,
    default: 'org_default',
    index: true
  },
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
  resumeVersionId: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  provider: {
    type: String,
    default: null
  },
  model: {
    type: String,
    default: null
  },
  jobDescription: {
    type: String,
    required: true
  },
  executionMode: {
    type: String,
    enum: ['parallel_dag', 'sequential_fallback'],
    default: 'parallel_dag'
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed'],
    default: 'pending'
  },
  stages: {
    type: [stageTraceSchema],
    default: []
  },
  resumeIntegrity: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  securityAssessment: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  finalReport: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  isTrial: {
    type: Boolean,
    default: false
  },
  securityReview: { type: mongoose.Schema.Types.Mixed, default: null },
  repositoryUrl: { type: String, default: null },
  versionNumber: { type: Number, default: null },
  evidenceVerification: { type: mongoose.Schema.Types.Mixed, default: null },
  draftQuestions: { type: [String], default: [] },
  recruiterNotes: {
    type: String,
    default: null
  },
  humanReviewDecision: {
    type: String,
    enum: [null, 'approved', 'rejected', 'escalated'],
    default: null
  }
}, {
  optimisticConcurrency: true,
  timestamps: true
});

const WorkflowRun = mongoose.model('WorkflowRun', workflowRunSchema);

export default WorkflowRun;
