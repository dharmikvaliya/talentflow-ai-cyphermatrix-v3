import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Zap,
  Cpu,
  Layers,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Lock,
  GitBranch,
  BarChart3,
  Search,
  Play,
  RotateCcw,
  Users
} from 'lucide-react';
import { getTrialSampleData, createTrialRun } from '../services/api';

export default function LandingPage() {
  const navigate = useNavigate();

  // Trial Sandbox State
  const [sampleData, setSampleData] = useState(null);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [isTrialLoading, setIsTrialLoading] = useState(false);
  const [trialError, setTrialError] = useState(null);
  const [trialRunResult, setTrialRunResult] = useState(null);

  useEffect(() => {
    getTrialSampleData()
      .then(data => {
        setSampleData(data);
        if (data.candidates?.length > 0) setSelectedCandidate(data.candidates[0]);
        if (data.jobDescriptions?.length > 0) setSelectedJob(data.jobDescriptions[0]);
      })
      .catch(err => {
        console.warn('Could not load sample trial data:', err);
      });
  }, []);

  const handleRunTrial = async () => {
    if (!selectedCandidate || !selectedJob) return;
    setIsTrialLoading(true);
    setTrialError(null);
    setTrialRunResult(null);

    try {
      const res = await createTrialRun({
        candidateSampleId: selectedCandidate.id,
        jobDescriptionSampleId: selectedJob.id
      });
      setTrialRunResult(res);
      // Navigate to run results page after brief animation
      setTimeout(() => {
        navigate(`/runs/${res.runId}`);
      }, 1200);
    } catch (err) {
      setTrialError(err.message || 'Trial run could not be initiated.');
      setIsTrialLoading(false);
    }
  };

  return (
    <div className="landing-page" style={{ padding: '0 1.5rem 4rem 1.5rem', maxWidth: '1280px', margin: '0 auto' }}>
      
      {/* 1. HERO SECTION */}
      <section style={{ textAlign: 'center', padding: '4rem 1rem 3rem 1rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 16px', borderRadius: '9999px', background: 'rgba(99, 102, 241, 0.12)', border: '1px solid rgba(99, 102, 241, 0.3)', color: '#818cf8', fontSize: '0.875rem', fontWeight: 600, marginBottom: '1.5rem' }}>
          <Sparkles size={16} /> TalentFlow AI V3.0 Enterprise — Parallel DAG Edition
        </div>

        <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.8rem)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.025em', color: '#f8fafc', marginBottom: '1.25rem' }}>
          Autonomous Recruitment Pipeline <br />
          <span style={{ background: 'linear-gradient(135deg, #6366f1 0%, #38bdf8 50%, #10b981 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Without Hallucinations or Resume Gaming
          </span>
        </h1>

        <p style={{ maxWidth: '800px', margin: '0 auto 2.5rem auto', fontSize: '1.15rem', color: '#94a3b8', lineHeight: 1.6 }}>
          TalentFlow AI V3 orchestrates a 7-stage concurrent intelligence pipeline that parses resumes, matches empirical skill requirements, detects keyword stuffing & prompt injections, and generates deterministic, audit-proof hiring decisions.
        </p>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <a
            href="#trial-sandbox"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '14px 28px', background: 'linear-gradient(135deg, #4f46e5, #6366f1)', color: '#fff', borderRadius: '10px', fontWeight: 600, textDecoration: 'none', boxShadow: '0 10px 25px -5px rgba(79, 70, 229, 0.4)' }}
          >
            <Play size={18} fill="#fff" /> Try Live Sandbox Demo
          </a>

          <Link
            to="/app"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '14px 28px', background: '#1e293b', color: '#f1f5f9', borderRadius: '10px', fontWeight: 600, textDecoration: 'none', border: '1px solid #334155' }}
          >
            Launch Recruiter Workspace <ArrowRight size={18} />
          </Link>
        </div>

        {/* Feature Badges */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', flexWrap: 'wrap', marginTop: '3rem', color: '#94a3b8', fontSize: '0.9rem' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Zap size={16} color="#38bdf8" /> 35-50% Faster Parallel DAG</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><ShieldCheck size={16} color="#10b981" /> Deterministic 100pt Rubric</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Lock size={16} color="#f59e0b" /> Prompt Injection Hardened</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><GitBranch size={16} color="#a855f7" /> Entity Versioning & Diffs</span>
        </div>
      </section>

      {/* 2. HOW IT WORKS: 4-STEP RECRUITER JOURNEY */}
      <section style={{ margin: '4rem 0', padding: '3rem 2rem', background: 'rgba(15, 23, 42, 0.6)', border: '1px solid #1e293b', borderRadius: '16px' }}>
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <span style={{ color: '#818cf8', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Recruiter Workflow</span>
          <h2 style={{ fontSize: '2.2rem', color: '#f8fafc', fontWeight: 700, marginTop: '0.5rem' }}>How TalentFlow AI Works</h2>
          <p style={{ color: '#94a3b8', maxWidth: '650px', margin: '0.5rem auto 0 auto' }}>From raw candidate PDF to audit-ready executive scorecard in four automated stages.</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
          
          {/* Step 1 */}
          <div style={{ padding: '1.75rem', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', position: 'relative' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.2rem', marginBottom: '1rem' }}>
              1
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#f1f5f9', marginBottom: '0.5rem' }}>Upload</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.92rem', lineHeight: 1.5 }}>
              Drag-and-drop resume PDFs. V3 automatically isolates candidate identity from resume versions, preventing stale arrays and enabling chronological version comparison.
            </p>
          </div>

          {/* Step 2 */}
          <div style={{ padding: '1.75rem', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.2rem', marginBottom: '1rem' }}>
              2
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#f1f5f9', marginBottom: '0.5rem' }}>Analyse</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.92rem', lineHeight: 1.5 }}>
              The central DAG orchestrator concurrently executes Skills Extraction (Branch 2A) and Resume Integrity & Prompt-Injection Screening (Branch 2B) with bounded concurrency.
            </p>
          </div>

          {/* Step 3 */}
          <div style={{ padding: '1.75rem', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.2rem', marginBottom: '1rem' }}>
              3
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#f1f5f9', marginBottom: '0.5rem' }}>Review</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.92rem', lineHeight: 1.5 }}>
              Review transparent 100-point rubric scores across 5 dimensions. Inspect grounded evidence quotes, highlighted skill gaps, and targeted verification interview questions.
            </p>
          </div>

          {/* Step 4 */}
          <div style={{ padding: '1.75rem', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.2rem', marginBottom: '1rem' }}>
              4
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#f1f5f9', marginBottom: '0.5rem' }}>Report</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.92rem', lineHeight: 1.5 }}>
              Export executive briefing summaries in Markdown, structured JSON, or print-ready PDF format. Record recruiter notes and human-in-the-loop review overrides.
            </p>
          </div>

        </div>
      </section>

      {/* 3. INTERACTIVE CONTROLLED TRIAL SANDBOX */}
      <section id="trial-sandbox" style={{ margin: '4rem 0', padding: '3rem 2rem', background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.6) 0%, rgba(15, 23, 42, 0.9) 100%)', border: '1px solid rgba(99, 102, 241, 0.25)', borderRadius: '16px', boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.5)' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#10b981', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>
            <ShieldCheck size={16} /> Zero Configuration Required — Safe Mock Inference
          </div>
          <h2 style={{ fontSize: '2.2rem', color: '#f8fafc', fontWeight: 700 }}>Interactive Trial Sandbox</h2>
          <p style={{ color: '#94a3b8', maxWidth: '700px', margin: '0.5rem auto 0 auto' }}>
            Experience the V3 Parallel DAG orchestrator directly. Select pre-loaded applicant profiles (including keyword-stuffed and adversarial prompt-injection test cases) and watch the pipeline detect anomalies live.
          </p>
        </div>

        {sampleData ? (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem', marginBottom: '2.5rem' }}>
              
              {/* Candidate Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  1. Select Preloaded Candidate:
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {sampleData.candidates.map((cand) => (
                    <div
                      key={cand.id}
                      onClick={() => setSelectedCandidate(cand)}
                      style={{
                        padding: '1rem',
                        borderRadius: '10px',
                        background: selectedCandidate?.id === cand.id ? 'rgba(99, 102, 241, 0.15)' : '#0f172a',
                        border: selectedCandidate?.id === cand.id ? '2px solid #6366f1' : '1px solid #334155',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                        <span style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.95rem' }}>{cand.name}</span>
                        <span style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: '4px', background: cand.id.includes('injection') ? 'rgba(239, 68, 68, 0.2)' : (cand.id.includes('keyword') ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)'), color: cand.id.includes('injection') ? '#fca5a5' : (cand.id.includes('keyword') ? '#fcd34d' : '#86efac') }}>
                          {cand.category}
                        </span>
                      </div>
                      <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0, lineHeight: 1.4 }}>{cand.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Job Description Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.75rem' }}>
                  2. Select Target Job Requisition:
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {sampleData.jobDescriptions.map((jd) => (
                    <div
                      key={jd.id}
                      onClick={() => setSelectedJob(jd)}
                      style={{
                        padding: '1rem',
                        borderRadius: '10px',
                        background: selectedJob?.id === jd.id ? 'rgba(56, 189, 248, 0.15)' : '#0f172a',
                        border: selectedJob?.id === jd.id ? '2px solid #38bdf8' : '1px solid #334155',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      <span style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.95rem', display: 'block', marginBottom: '0.25rem' }}>
                        {jd.title}
                      </span>
                      <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0, lineHeight: 1.4 }}>
                        {jd.content.substring(0, 140)}...
                      </p>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Error Banner */}
            {trialError && (
              <div style={{ padding: '1rem', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', color: '#fca5a5', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} /> {trialError}
              </div>
            )}

            {/* Trial Launch Button */}
            <div style={{ textAlign: 'center' }}>
              <button
                onClick={handleRunTrial}
                disabled={isTrialLoading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '16px 36px',
                  background: isTrialLoading ? '#475569' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#fff',
                  borderRadius: '12px',
                  fontWeight: 700,
                  fontSize: '1.05rem',
                  border: 'none',
                  cursor: isTrialLoading ? 'not-allowed' : 'pointer',
                  boxShadow: '0 10px 25px -5px rgba(16, 185, 129, 0.4)'
                }}
              >
                {isTrialLoading ? (
                  <>
                    <RotateCcw className="animate-spin" size={20} /> Launching Parallel DAG Analysis...
                  </>
                ) : (
                  <>
                    <Play size={20} fill="#fff" /> Run Trial Pipeline Now
                  </>
                )}
              </button>
              <p style={{ color: '#64748b', fontSize: '0.8rem', marginTop: '0.75rem' }}>
                * Controlled sandbox execution is rate-limited to 5 analyses/day per IP. Zero external API keys needed.
              </p>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>
            <RotateCcw className="animate-spin" size={24} style={{ margin: '0 auto 10px auto' }} />
            Loading Sandbox Sample Datasets...
          </div>
        )}
      </section>

      {/* 4. ARCHITECTURAL SUPERIORITY: V2 VS V3 */}
      <section style={{ margin: '4rem 0' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <h2 style={{ fontSize: '2rem', color: '#f8fafc', fontWeight: 700 }}>Architectural Comparison: V2 vs V3</h2>
          <p style={{ color: '#94a3b8' }}>See how TalentFlow AI V3 improves on performance, data integrity, and adversarial safety.</p>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', background: '#0f172a', borderRadius: '12px', overflow: 'hidden', border: '1px solid #1e293b' }}>
            <thead>
              <tr style={{ background: '#1e293b', color: '#f1f5f9', fontSize: '0.9rem' }}>
                <th style={{ padding: '1rem 1.25rem' }}>Core Capability</th>
                <th style={{ padding: '1rem 1.25rem', color: '#94a3b8' }}>TalentFlow V2</th>
                <th style={{ padding: '1rem 1.25rem', color: '#38bdf8' }}>TalentFlow V3 (Current)</th>
                <th style={{ padding: '1rem 1.25rem' }}>Enterprise Benefit</th>
              </tr>
            </thead>
            <tbody style={{ fontSize: '0.875rem', color: '#cbd5e1' }}>
              <tr style={{ borderBottom: '1px solid #1e293b' }}>
                <td style={{ padding: '1rem 1.25rem', fontWeight: 600 }}>Workflow Architecture</td>
                <td style={{ padding: '1rem 1.25rem', color: '#94a3b8' }}>Sequential 7-stage loop</td>
                <td style={{ padding: '1rem 1.25rem', color: '#38bdf8', fontWeight: 600 }}>Concurrent Parallel DAG</td>
                <td style={{ padding: '1rem 1.25rem' }}>35-50% lower execution latency</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #1e293b' }}>
                <td style={{ padding: '1rem 1.25rem', fontWeight: 600 }}>Database Multi-Tenancy</td>
                <td style={{ padding: '1rem 1.25rem', color: '#94a3b8' }}>Shared V2 namespace</td>
                <td style={{ padding: '1rem 1.25rem', color: '#38bdf8', fontWeight: 600 }}>Strict Database Isolation (`talentflow_cyphermatrix_v3`)</td>
                <td style={{ padding: '1rem 1.25rem' }}>Zero data contamination risk</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #1e293b' }}>
                <td style={{ padding: '1rem 1.25rem', fontWeight: 600 }}>Resume Version Management</td>
                <td style={{ padding: '1rem 1.25rem', color: '#94a3b8' }}>Flat record (stale arrays on re-upload)</td>
                <td style={{ padding: '1rem 1.25rem', color: '#38bdf8', fontWeight: 600 }}>Candidate Identity vs Version Snapshots with diffs</td>
                <td style={{ padding: '1rem 1.25rem' }}>Preserves candidate history & change tracking</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #1e293b' }}>
                <td style={{ padding: '1rem 1.25rem', fontWeight: 600 }}>Prompt Injection Defense</td>
                <td style={{ padding: '1rem 1.25rem', color: '#94a3b8' }}>Basic tag stripping</td>
                <td style={{ padding: '1rem 1.25rem', color: '#38bdf8', fontWeight: 600 }}>Dual Input Nonced Boundaries + Non-LLM Scoring Gate</td>
                <td style={{ padding: '1rem 1.25rem' }}>Deterministic veto prevents hijacked decisions</td>
              </tr>
              <tr>
                <td style={{ padding: '1rem 1.25rem', fontWeight: 600 }}>Reporting Formats</td>
                <td style={{ padding: '1rem 1.25rem', color: '#94a3b8' }}>Markdown only</td>
                <td style={{ padding: '1rem 1.25rem', color: '#38bdf8', fontWeight: 600 }}>Markdown, JSON Audit, and PDF Downloads</td>
                <td style={{ padding: '1rem 1.25rem' }}>ATS and compliance ready</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. CALL TO ACTION FOOTER */}
      <section style={{ textAlign: 'center', padding: '3.5rem 1rem', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '16px', border: '1px solid #334155' }}>
        <h2 style={{ fontSize: '2rem', color: '#f8fafc', fontWeight: 700, marginBottom: '0.75rem' }}>
          Ready to Modernize Your Recruitment Pipeline?
        </h2>
        <p style={{ color: '#94a3b8', maxWidth: '600px', margin: '0 auto 2rem auto' }}>
          Enter the Recruiter Workspace to upload resumes, evaluate against custom job specifications, or compare candidates.
        </p>
        <Link
          to="/app"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '16px 36px', background: 'linear-gradient(135deg, #4f46e5, #6366f1)', color: '#fff', borderRadius: '12px', fontWeight: 700, textDecoration: 'none', fontSize: '1.05rem', boxShadow: '0 10px 25px -5px rgba(79, 70, 229, 0.4)' }}
        >
          Enter Recruiter Workspace <ArrowRight size={20} />
        </Link>
      </section>

    </div>
  );
}
