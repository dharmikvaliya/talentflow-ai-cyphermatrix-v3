import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Play
} from 'lucide-react';
import { uploadResume, createWorkflowRun, listCandidates, listJobs, getHealthStatus } from '../services/api';
import { Button, Stepper, StatusBadge, ErrorState } from '../components/ui';

const WIZARD_STEPS = [
  { id: 'resume', title: 'Submit Resume', subtitle: 'PDF upload (max 5 MB)' },
  { id: 'jd', title: 'Job Description', subtitle: 'Select or paste role' },
  { id: 'analysis', title: 'Analysis', subtitle: 'Review & launch' }
];

const SAMPLE_JD = `Job Title: Full-Stack Software Engineer
Department: Engineering
Location: Remote / Hybrid

Required Qualifications:
- 3+ years experience with JavaScript/TypeScript, Node.js, and Express.
- Strong hands-on experience with React and modern CSS.
- Experience with MongoDB or PostgreSQL database design.
- Practical experience integrating structured LLM APIs and schema validation (Zod).

Preferred Qualifications:
- Experience with Docker and automated testing (Vitest, Jest).`;

export default function UploadPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(1);
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const [people, setPeople] = useState([]);
  const [existingId, setExistingId] = useState('');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [savedJobs, setSavedJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  const [health, setHealth] = useState(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    listCandidates().then(res => setPeople(res.candidates)).catch(err => setError(err.message));
    listJobs()
      .then((res) => setSavedJobs(res.jobs || []))
      .catch(() => {});
    getHealthStatus()
      .then((res) => setHealth(res))
      .catch(() => {});
  }, []);

  const handleFileSelected = async (selectedFile) => {
    setError(null);
    if (!selectedFile || isUploading) return;

    const isPdf = selectedFile.type === 'application/pdf' || selectedFile.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Invalid file type: Only PDF documents (.pdf) are accepted.');
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      setError('File size exceeds the 5 MB maximum limit.');
      return;
    }

    setFile(selectedFile);
    setIsUploading(true);
    try {
      const res = await uploadResume(selectedFile, existingId ? 'new_version' : 'initial', existingId, selectedJobId, repositoryUrl);
      setCandidate(res);
    } catch (err) {
      setError(err.message || 'Failed to extract text from PDF.');
      setFile(null);
      setCandidate(null);
    } finally {
      setIsUploading(false);
    }
  };

  const handleJobSelect = (jobId) => {
    setSelectedJobId(jobId);
    const found = savedJobs.find((j) => j._id === jobId);
    setJobDescription(found?.description || '');
  };

  const handleStartAnalysis = async () => {
    if (!candidate?.candidateId) {
      setError('Please upload a valid resume PDF first.');
      setStep(1);
      return;
    }
    if (!jobDescription || jobDescription.trim().length < 20) {
      setError('Job description must be at least 20 characters.');
      setStep(2);
      return;
    }

    setIsStarting(true);
    setError(null);
    try {
      const res = await createWorkflowRun({
        candidateId: candidate.candidateId,
        resumeVersionId: candidate.versionId,
        jobDescription: jobDescription.trim(),
        jobId: selectedJobId || null
      });
      navigate(`/runs/${res.runId}`);
    } catch (err) {
      setError(err.message || 'Could not start analysis.');
      setIsStarting(false);
    }
  };

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto' }}>
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)' }}>
          Analyse Candidate Resume
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '4px' }}>
          Follow the three-step workflow to evaluate a candidate against your job requirements.
        </p>
      </div>

      <Stepper steps={WIZARD_STEPS} currentStep={step} />

      {error && <ErrorState message={error} />}

      {/* STEP 1: SUBMIT RESUME */}
      {step === 1 && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Step 1: Submit Resume</h2>
            {candidate && <StatusBadge status="success" label="PDF Validated" icon={<CheckCircle2 size={13} />} />}
          </div>

          {!candidate && <fieldset disabled={isUploading} style={{ border: 0, padding: 0 }}>
            <div className="form-group">
              <label htmlFor="revision-candidate" className="form-label">Candidate</label>
              <select id="revision-candidate" className="form-select" value={existingId}
                onChange={e => {
                  setExistingId(e.target.value);
                  handleJobSelect(people.find(person => person._id === e.target.value)?.jobId || '');
                }}>
                <option value="">New candidate</option>
                {people.map(person => <option key={person._id} value={person._id}>
                  {person.fileName} · {person.candidateCode} · add revision {(person.totalVersions || 1) + 1}
                </option>)}
              </select>
            </div>
          {savedJobs.length > 0 && (
            <div className="form-group">
              <label className="form-label" htmlFor="saved-job-select">Select a Saved Job Requisition (Optional)</label>
              <select
                id="saved-job-select"
                className="form-select"
                disabled={Boolean(existingId) || isUploading}
                value={selectedJobId}
                onChange={(e) => handleJobSelect(e.target.value)}
              >
                <option value="">Custom job description</option>
                {savedJobs.map((job) => (
                  <option key={job._id} value={job._id}>
                    {job.title} ({job.department} • {job.status})
                  </option>
                ))}
              </select>
            </div>
          )}

            <div className="form-group">
              <label htmlFor="candidate-repo" className="form-label">Candidate-supplied GitHub repository (optional)</label>
              <input id="candidate-repo" type="url" className="form-input" placeholder="https://github.com/owner/repository"
                value={repositoryUrl} onChange={e => setRepositoryUrl(e.target.value)} />
            </div>
          </fieldset>}
          {!candidate ? (
            <div
              className={`dropzone ${dragActive ? 'active' : ''}`}
              onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (e.dataTransfer.files?.[0]) handleFileSelected(e.dataTransfer.files[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click(); }}
              aria-label="Upload resume PDF"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                style={{ display: 'none' }}
                onChange={(e) => e.target.files?.[0] && handleFileSelected(e.target.files[0])}
              />
              <div style={{ color: 'var(--primary)', marginBottom: '12px' }}>
                {isUploading ? <div className="spinner" style={{ width: '32px', height: '32px' }} /> : <UploadCloud size={36} />}
              </div>
              <div style={{ fontWeight: 600, fontSize: '0.9375rem', color: 'var(--text-main)', marginBottom: '4px' }}>
                {isUploading ? 'Validating and extracting text from PDF...' : 'Drag & drop resume PDF here'}
              </div>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                Supports PDF format (.pdf) up to 5 MB
              </p>
              {!isUploading && (
                <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                  Browse File
                </Button>
              )}
            </div>
          ) : (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '14px 16px',
                  background: 'var(--bg-page)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '16px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileText size={19} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9375rem', color: 'var(--text-main)' }}>{candidate.fileName} · Revision {candidate.versionNumber}</div>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      {file ? `${(file.size / 1024).toFixed(1)} KB • ` : ''}
                      {candidate.pageCount} page(s) • {candidate.charCount} characters extracted
                    </div>
                  </div>
                </div>
                <Button
                  variant="danger-outline"
                  size="sm"
                  onClick={() => { setCandidate(null); setFile(null); }}
                >
                  <Trash2 size={14} /> Remove / Replace
                </Button>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Extracted Text Preview</label>
                <div
                  style={{
                    background: 'var(--bg-page)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px',
                    fontSize: '0.8125rem',
                    color: 'var(--text-muted)',
                    maxHeight: '140px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {candidate.rawTextPreview}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
            <Button disabled={!candidate} onClick={() => { setError(null); setStep(2); }}>
              Next: Job Description <ArrowRight size={15} />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: JOB DESCRIPTION */}
      {step === 2 && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Step 2: Job Description</h2>
            <Button variant="outline" size="sm" onClick={() => setJobDescription(SAMPLE_JD)}>
              Load Sample JD
            </Button>
          </div>

          {savedJobs.length > 0 && (
            <div className="form-group">
              <label className="form-label" htmlFor="evaluation-job">Evaluation job</label>
              <select
                id="evaluation-job"
                className="form-select"
                disabled={isStarting}
                value={selectedJobId}
                onChange={(e) => handleJobSelect(e.target.value)}
              >
                <option value="">Use candidate’s job or custom text</option>
                {savedJobs.map((job) => (
                  <option key={job._id} value={job._id}>
                    {job.title} ({job.department} • {job.status})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="jd-textarea">Job Description Text *</label>
            <textarea
              id="jd-textarea"
              className="form-textarea"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job responsibilities, required qualifications, and preferred skills..."
              style={{ minHeight: '220px' }}
            />
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>
              {jobDescription.trim().length} characters (minimum 20 required)
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
            <Button variant="outline" onClick={() => { setError(null); setStep(1); }}>
              <ArrowLeft size={15} /> Back
            </Button>
            <Button
              disabled={jobDescription.trim().length < 20}
              onClick={() => { setError(null); setStep(3); }}
            >
              Next: Review &amp; Analyse <ArrowRight size={15} />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: ANALYSIS */}
      {step === 3 && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Step 3: Review &amp; Start Analysis</h2>
            <StatusBadge
              status={health?.environment?.llmMockMode ? 'medium' : 'success'}
              label={
                health?.environment?.llmMockMode
                  ? 'Engine: Offline Mock'
                  : `Engine: ${(health?.environment?.configuredProvider || 'configured').toUpperCase()}`
              }
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '20px' }}>
            <div style={{ padding: '14px', background: 'var(--bg-page)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>CANDIDATE RESUME</div>
              <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{candidate?.fileName}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                {candidate?.pageCount} page(s) • {candidate?.charCount} characters
              </div>
            </div>

            <div style={{ padding: '14px', background: 'var(--bg-page)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>JOB DESCRIPTION</div>
              <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                {savedJobs.find((j) => j._id === selectedJobId)?.title || 'Custom Job Description'}
              </div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                {jobDescription.trim().length} characters ready
              </div>
            </div>
          </div>

          <div style={{ padding: '14px 16px', background: 'var(--primary-light)', border: '1px solid var(--primary-border)', borderRadius: 'var(--radius-md)', marginBottom: '20px' }}>
            <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-main)', marginBottom: '6px' }}>
              What will be analysed:
            </div>
            <ul style={{ paddingLeft: '18px', fontSize: '0.8125rem', color: 'var(--text-main)', lineHeight: 1.6 }}>
              <li>Structured extraction of education, work history, projects, and listed skills.</li>
              <li>Requirement-by-requirement matching with supporting resume quotations.</li>
              <li>Deterministic resume integrity screening and 5-dimension capability scoring.</li>
              <li>Tailored interview questions and an advisory hiring recommendation.</li>
            </ul>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
            <Button variant="outline" onClick={() => setStep(2)} disabled={isStarting}>
              <ArrowLeft size={15} /> Back
            </Button>
            <Button onClick={handleStartAnalysis} disabled={isStarting}>
              {isStarting ? 'Starting Analysis...' : (
                <>
                  <Play size={15} /> Start Analysis
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
