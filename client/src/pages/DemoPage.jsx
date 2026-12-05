import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Play, ShieldCheck, Info } from 'lucide-react';
import { getTrialSampleData, createTrialRun } from '../services/api';
import { Button, StatusBadge, ErrorState, LoadingState } from '../components/ui';

export default function DemoPage() {
  const navigate = useNavigate();
  const [sampleData, setSampleData] = useState(null);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState(null);
  const [customResume, setCustomResume] = useState('');
  const [customJob, setCustomJob] = useState('');
  const [remainingRuns, setRemainingRuns] = useState(null);

  useEffect(() => {
    getTrialSampleData()
      .then((data) => {
        setSampleData(data);
        if (data.candidates?.length) setSelectedCandidate(data.candidates[0]);
        if (data.jobDescriptions?.length) setSelectedJob(data.jobDescriptions[0]);
      })
      .catch((err) => setError(err.message || 'Unable to load sample demo data.'));
  }, []);

  const handleRunDemo = async () => {
    if (!selectedCandidate || !selectedJob) return;
    setIsRunning(true);
    setError(null);
    try {
      const res = await createTrialRun({
        candidateSampleId: customResume.trim() ? undefined : selectedCandidate.id,
        customRawText: customResume.trim() || undefined,
        jobDescriptionSampleId: customJob.trim() ? undefined : selectedJob.id,
        customJobDescription: customJob.trim() || undefined
      });
      if (res.remainingTrialRuns !== undefined) {
        setRemainingRuns(res.remainingTrialRuns);
      }
      navigate(`/demo/runs/${res.runId}`);
    } catch (err) {
      setError(err.message || 'Trial limit reached or demo run failed.');
      setIsRunning(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page)' }}>
      {/* Simple Trial Header */}
      <header style={{ background: '#FFFFFF', borderBottom: '1px solid var(--border)', padding: '14px 24px' }}>
        <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: 'var(--text-main)' }}>
            <ArrowLeft size={16} /> Back to TalentFlow AI
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <StatusBadge status="primary" label="Guided Trial Sandbox" />
            <Button variant="outline" size="sm" onClick={() => navigate('/auth')}>
              Sign In
            </Button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: '1040px', margin: '0 auto', padding: '32px 24px' }}>
        <div style={{ marginBottom: '24px' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
            Interactive Demo Sandbox
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9375rem', maxWidth: '720px' }}>
            Choose samples or enter résumé and job text to see how TalentFlow AI extracts evidence, detects integrity risks, and computes an objective score.
          </p>
        </div>

        <div className="alert alert-info" style={{ marginBottom: '24px' }}>
          <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Demo Environment Notice:</strong> The trial uses one server-selected engine. Anyone with a trial report link can open it. Use anonymized text for a public demo.
            {remainingRuns !== null && ` Remaining trial runs today: ${remainingRuns}.`}
          </div>
        </div>

        {error && <ErrorState message={error} />}

        {!sampleData ? (
          <LoadingState message="Loading synthetic sample profiles..." />
        ) : (
          <div className="card">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '24px' }}>
              <div>
                <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, marginBottom: '12px' }}>
                  1. Choose a Sample Candidate
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {sampleData.candidates.map((cand) => {
                    const active = selectedCandidate?.id === cand.id;
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => setSelectedCandidate(cand)}
                        style={{
                          textAlign: 'left',
                          padding: '14px',
                          borderRadius: 'var(--radius-md)',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border)',
                          background: active ? 'var(--primary-light)' : '#FFFFFF',
                          cursor: 'pointer',
                          fontFamily: 'inherit'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.875rem' }}>{cand.name}</span>
                          <StatusBadge
                            status={cand.id.includes('injection') ? 'high' : cand.id.includes('keyword') ? 'medium' : 'low'}
                            label={cand.category}
                          />
                        </div>
                        <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>{cand.summary}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, marginBottom: '12px' }}>
                  2. Choose a Sample Job Description
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {sampleData.jobDescriptions.map((jd) => {
                    const active = selectedJob?.id === jd.id;
                    return (
                      <button
                        key={jd.id}
                        type="button"
                        onClick={() => setSelectedJob(jd)}
                        style={{
                          textAlign: 'left',
                          padding: '14px',
                          borderRadius: 'var(--radius-md)',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border)',
                          background: active ? 'var(--primary-light)' : '#FFFFFF',
                          cursor: 'pointer',
                          fontFamily: 'inherit'
                        }}
                      >
                        <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.875rem', marginBottom: '4px' }}>
                          {jd.title}
                        </div>
                        <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
                          {jd.content.substring(0, 150)}...
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <label className="form-label" htmlFor="trial-resume">Custom résumé text (overrides sample)</label>
            <textarea className="form-textarea" id="trial-resume" value={customResume} onChange={e => setCustomResume(e.target.value)} />
            <label className="form-label" htmlFor="trial-job">Custom job text (overrides sample)</label>
            <textarea className="form-textarea" id="trial-job" value={customJob} onChange={e => setCustomJob(e.target.value)} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                <ShieldCheck size={16} color="var(--success)" />
                Rate-limited server-side to protect demo availability
              </div>
              <Button onClick={handleRunDemo} disabled={isRunning}>
                {isRunning ? 'Starting Sample Analysis...' : (
                  <>
                    <Play size={15} /> Run Analysis <ArrowRight size={15} />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
