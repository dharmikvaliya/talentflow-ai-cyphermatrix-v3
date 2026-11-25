import axios from 'axios';

const apiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const getApiBaseUrl = () => (apiBase ? `${apiBase}/api` : '/api');

const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 45000,
  headers: {
    'Accept': 'application/json'
  }
});

// Response interceptor for consistent error extraction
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

export const uploadResume = async (file, strategy = 'initial', candidateId = null) => {
  const formData = new FormData();
  formData.append('resume', file);
  if (strategy) formData.append('strategy', strategy);
  if (candidateId) formData.append('candidateId', candidateId);

  return api.post('/candidates/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const getCandidate = async (candidateId) => {
  return api.get(`/candidates/${candidateId}`);
};

export const getCandidateVersions = async (candidateId) => {
  return api.get(`/candidates/${candidateId}/versions`);
};

export const compareCandidateVersions = async (candidateId, v1, v2) => {
  return api.get(`/candidates/${candidateId}/versions/${v1}/compare/${v2}`);
};

export const compareCandidates = async (candidateA, candidateB) => {
  return api.get(`/candidates/compare?candidateA=${encodeURIComponent(candidateA)}&candidateB=${encodeURIComponent(candidateB)}`);
};

export const addCandidateNote = async (candidateId, content) => {
  return api.post(`/candidates/${candidateId}/notes`, { content });
};

export const createWorkflowRun = async ({ candidateId, jobDescription, provider, model, resumeVersionId }) => {
  return api.post('/runs', { candidateId, jobDescription, provider, model, resumeVersionId });
};

export const getWorkflowRun = async (runId) => {
  return api.get(`/runs/${runId}`);
};

export const retryWorkflowStage = async (runId, stageKey) => {
  return api.post(`/runs/${runId}/stages/${stageKey}/retry`);
};

export const updateRunReview = async (runId, decision, notes) => {
  return api.patch(`/runs/${runId}/review`, { decision, notes });
};

export const getAvailableProviders = async () => {
  return api.get('/providers');
};

export const updateActiveProvider = async (provider, model = null) => {
  return api.post('/providers/active', { provider, model });
};

export const getWorkflowRunsHistory = async () => {
  return api.get('/runs');
};

export const getHealthStatus = async () => {
  return api.get('/health');
};

// Trial sandbox endpoints
export const getTrialSampleData = async () => {
  return api.get('/trial/sample-data');
};

export const createTrialRun = async (trialPayload) => {
  return api.post('/trial/run', trialPayload);
};

export default api;
