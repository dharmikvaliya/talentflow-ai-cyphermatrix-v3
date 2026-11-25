import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  department: {
    type: String,
    default: 'Engineering',
    trim: true
  },
  location: {
    type: String,
    default: 'Remote / Hybrid',
    trim: true
  },
  employmentType: {
    type: String,
    enum: ['Full-time', 'Part-time', 'Contract', 'Internship'],
    default: 'Full-time'
  },
  description: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['open', 'paused', 'closed'],
    default: 'open'
  },
  organizationId: {
    type: String,
    required: true,
    default: 'org_default',
    index: true
  },
  createdBy: {
    type: String,
    default: null
  },
  assignedUserIds: {
    type: [String],
    default: []
  }
}, {
  timestamps: true
});

const Job = mongoose.model('Job', jobSchema);
export default Job;
