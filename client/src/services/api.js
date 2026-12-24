import axios from 'axios';

const apiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const getApiBaseUrl = () => (apiBase ? `${apiBase}/api` : '/api');

const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 45000,
  headers: {
    Accept: 'application/json'
  }
});

// Attach JWT token if signed in
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('talentflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Consistent error extraction
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const customError = {
      message: error.response?.data?.error?.message || error.message || 'An unexpected error occurred',
      code: error.response?.data?.error?.code || 'UNKNOWN_ERROR',
      details: error.response?.data?.error?.details || null,
      status: error.response?.status
    };
    return Promise.reject(customError);
  }
);

// Auth
export const loginUser = (email, password) => api.post('/auth/login', { email, password });
export const registerUser = (payload) => api.post('/auth/register', payload);
export const bootstrapAdminUser = (payload) => api.post('/auth/bootstrap-admin', payload);
export const fetchCurrentUser = () => api.get('/auth/me');

// Jobs
export const listJobs = () => api.get('/jobs');
export const createJob = (payload) => api.post('/jobs', payload);
export const getJob = (id) => api.get(`/jobs/${id}`);
export const updateJob = (id, payload) => api.patch(`/jobs/${id}`, payload);

// Candidates & Analysis
export const uploadResume = async (file, strategy = 'initial', candidateId = null, jobId = null, repositoryUrl = '') => {
  const formData = new FormData();
  formData.append('resume', file);
  if (strategy) formData.append('strategy', strategy);
  if (candidateId) formData.append('candidateId', candidateId);

  if (jobId) formData.append('jobId', jobId);
  if (repositoryUrl.trim()) formData.append('repositoryUrl', repositoryUrl.trim());
  return api.post('/candidates/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const listCandidates = () => api.get('/candidates');
export const listVersions = id => api.get('/candidates/' + id + '/versions');
export const compareVersions = (id, first, second) => api.get('/candidates/' + id + '/versions/' + first + '/compare/' + second);
export const clearReviewHold = (id, reason) => api.post('/runs/' + id + '/security-review', { reason });

export async function downloadReport(runId, format, isTrial) {
  const prefix = isTrial ? '/trial/runs/' : '/runs/';
  const blob = await api.get(prefix + runId + (format === 'md' ? '/report.md' : '/export/json'), { responseType: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'evaluation-' + runId + '.' + format;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const getCandidate = (candidateId) => api.get(`/candidates/${candidateId}`);
export const compareCandidates = (candidateA, candidateB) =>
  api.get(`/candidates/compare?candidateA=${encodeURIComponent(candidateA)}&candidateB=${encodeURIComponent(candidateB)}`);
export const addCandidateNote = (candidateId, content) =>
  api.post(`/candidates/${candidateId}/notes`, { content });

// Runs
export const createWorkflowRun = ({ candidateId, jobDescription, jobId, provider, model, resumeVersionId }) =>
  api.post('/runs', { candidateId, jobDescription, jobId, provider, model, resumeVersionId });

export const getWorkflowRun = (runId) => api.get(`/runs/${runId}`);
export const retryWorkflowStage = (runId, stageKey) => api.post(`/runs/${runId}/stages/${stageKey}/retry`);
export const updateRunReview = (runId, decision, notes) => api.patch(`/runs/${runId}/review`, { decision, notes });
export const getWorkflowRunsHistory = () => api.get('/runs');

// Feedback & Scorecards
export const listFeedbackByRun = (runId) => api.get(`/feedback/run/${runId}`);
export const submitFeedback = (payload) => api.post('/feedback', payload);
export const updateFeedback = (id, payload) => api.patch(`/feedback/${id}`, payload);

// Providers & Health
export const getHealthStatus = () => api.get('/health');
export const getAvailableProviders = () => api.get('/providers');
export const updateActiveProvider = (provider, model = null) => api.post('/providers/active', { provider, model });

// Trial Sandbox
export const getTrialSampleData = () => api.get('/trial/sample-data');
export const createTrialRun = (trialPayload) => api.post('/trial/run', trialPayload);
export const getTrialRun = (runId) => api.get(`/trial/runs/${runId}`);

// Admin
export const listAdminUsers = () => api.get('/admin/users');
export const createAdminUser = (payload) => api.post('/admin/users', payload);
export const updateAdminUser = (id, payload) => api.patch(`/admin/users/${id}`, payload);
export const approveAdminUser = (id) => api.post(`/admin/users/${id}/approve`);
export const rejectAdminUser = (id) => api.post(`/admin/users/${id}/reject`);
export const getRolesMatrix = () => api.get('/admin/roles');
export const getAuditLogs = () => api.get('/admin/audit-logs');
export const listAdminFeedbacks = () => api.get('/admin/feedbacks');
export const getSystemMonitoring = () => api.get('/admin/monitoring');
export const getTrialSettings = () => api.get('/admin/trial-settings');
export const updateTrialSettings = (payload) => api.patch('/admin/trial-settings', payload);

export default api;
