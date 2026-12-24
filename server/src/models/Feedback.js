import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema({
  runId: {
    type: String,
    required: true,
    index: true
  },
  candidateId: {
    type: String,
    required: true,
    index: true
  },
  jobId: {
    type: String,
    default: null,
    index: true
  },
  organizationId: {
    type: String,
    required: true,
    default: 'org_default',
    index: true
  },
  reviewerId: {
    type: String,
    required: true
  },
  reviewerName: {
    type: String,
    required: true
  },
  reviewerRole: {
    type: String,
    required: true
  },
  reviewStage: {
    type: String,
    enum: ['RECRUITER_SCREEN', 'TECHNICAL_REVIEW', 'HR_REVIEW', 'ADMIN_REVIEW'],
    default: 'RECRUITER_SCREEN'
  },
  rating: {
    type: Number,
    min: 1,
    max: 5,
    required: true
  },
  criteriaRatings: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  decision: {
    type: String,
    enum: ['shortlist', 'further_review', 'reject'],
    default: 'further_review'
  },
  comments: {
    type: String,
    required: true
  },
  skillRatings: [
    {
      skill: String,
      rating: { type: Number, min: 1, max: 5 }
    }
  ]
}, {
  timestamps: true
});

const Feedback = mongoose.model('Feedback', feedbackSchema);
export default Feedback;
