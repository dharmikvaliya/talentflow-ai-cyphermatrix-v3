import React, { useState } from 'react';
import { Download, FileText, CheckCircle2, ShieldCheck, Shield, Printer, Check, X, AlertCircle } from 'lucide-react';
import { getApiBaseUrl, updateRunReview } from '../services/api';

export default function FinalReportTab({ report, runId, initialReview = null, initialNotes = '' }) {
  const [reviewDecision, setReviewDecision] = useState(initialReview);
  const [recruiterNotes, setRecruiterNotes] = useState(initialNotes || '');
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [reviewSavedSuccess, setReviewSavedSuccess] = useState(false);

  if (!report) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
        Final candidate report is being compiled by the orchestrator...
      </div>
    );
  }

  const handleDownloadMarkdown = () => {
    window.location.href = `${getApiBaseUrl()}/runs/${runId}/report.md`;
  };

  const handleDownloadJson = () => {
    window.location.href = `${getApiBaseUrl()}/runs/${runId}/export/json`;
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleSaveReview = async (decision) => {
    setIsSavingReview(true);
    setReviewSavedSuccess(false);
    try {
      await updateRunReview(runId, decision, recruiterNotes);
      setReviewDecision(decision);
      setReviewSavedSuccess(true);
      setTimeout(() => setReviewSavedSuccess(false), 3000);
    } catch (err) {
      console.warn('Failed to save review:', err);
    } finally {
      setIsSavingReview(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Action Bar */}
      <div className="card" style={{ marginBottom: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: '#0f172a', border: '1px solid #1e293b' }}>
        <div>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#f8fafc', margin: 0 }}>Final Consolidated Candidate Report</h3>
          <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '4px 0 0 0' }}>
            Deterministic compilation of all validated agent outputs with full evidentiary traceability.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '8px 14px', background: '#334155', color: '#f8fafc', border: 'none', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
          >
            <Download size={14} /> Markdown (.md)
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '8px 14px', background: '#334155', color: '#f8fafc', border: 'none', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
          >
            <Download size={14} /> JSON Audit (.json)
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '8px 14px', background: 'linear-gradient(135deg, #4f46e5, #6366f1)', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
          >
            <Printer size={14} /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Recruiter Human-in-the-Loop Review Box */}
      <div style={{ padding: '1.25rem', background: '#1e293b', border: '1px solid #334155', borderRadius: '10px' }}>
        <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#f8fafc', margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={18} color="#10b981" /> Recruiter Human Review & Decision Override
        </h4>
        <p style={{ color: '#94a3b8', fontSize: '0.85rem', margin: '0 0 1rem 0' }}>
          AI recommendations are strictly advisory. Record the human recruiter's final hiring verdict and compliance notes.
        </p>

        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '0.75rem' }}>
          <button
            type="button"
            onClick={() => handleSaveReview('approved')}
            disabled={isSavingReview}
            style={{
              padding: '7px 14px',
              borderRadius: '6px',
              border: reviewDecision === 'approved' ? '2px solid #10b981' : '1px solid #334155',
              background: reviewDecision === 'approved' ? 'rgba(16, 185, 129, 0.2)' : '#0f172a',
              color: reviewDecision === 'approved' ? '#86efac' : '#cbd5e1',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Check size={14} /> Approve for Interview
          </button>

          <button
            type="button"
            onClick={() => handleSaveReview('rejected')}
            disabled={isSavingReview}
            style={{
              padding: '7px 14px',
              borderRadius: '6px',
              border: reviewDecision === 'rejected' ? '2px solid #ef4444' : '1px solid #334155',
              background: reviewDecision === 'rejected' ? 'rgba(239, 68, 68, 0.2)' : '#0f172a',
              color: reviewDecision === 'rejected' ? '#fca5a5' : '#cbd5e1',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <X size={14} /> Reject Application
          </button>

          <button
            type="button"
            onClick={() => handleSaveReview('escalated')}
            disabled={isSavingReview}
            style={{
              padding: '7px 14px',
              borderRadius: '6px',
              border: reviewDecision === 'escalated' ? '2px solid #f59e0b' : '1px solid #334155',
              background: reviewDecision === 'escalated' ? 'rgba(245, 158, 11, 0.2)' : '#0f172a',
              color: reviewDecision === 'escalated' ? '#fcd34d' : '#cbd5e1',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <AlertCircle size={14} /> Escalate for Leadership Review
          </button>

          {reviewSavedSuccess && (
            <span style={{ color: '#10b981', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Check size={14} /> Saved successfully!
            </span>
          )}
        </div>

        <input
          type="text"
          value={recruiterNotes}
          onChange={(e) => setRecruiterNotes(e.target.value)}
          placeholder="Recruiter notes or verification comments (e.g. Verified GitHub repo and technical references)..."
          style={{ width: '100%', padding: '8px 12px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', color: '#f8fafc', fontSize: '0.85rem' }}
        />
      </div>

      {/* Rendered Report Document View */}
      <div className="card printable-report" style={{ marginBottom: 0, padding: '2.5rem', background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '12px' }}>
        {/* Document Header */}
        <div style={{ borderBottom: '2px solid #4f46e5', paddingBottom: '1.25rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.05em', color: '#4f46e5', textTransform: 'uppercase' }}>
                TalentFlow AI V3 Candidate Evaluation
              </span>
              <h1 style={{ fontSize: '1.85rem', fontWeight: 800, marginTop: '0.2rem', color: '#0f172a' }}>
                {report.candidateSummary?.name}
              </h1>
              <div style={{ fontSize: '0.875rem', color: '#475569', marginTop: '0.25rem' }}>
                Contact: {[report.candidateSummary?.email, report.candidateSummary?.phone].filter(Boolean).join(' | ') || 'N/A'}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                Execution Provider: <strong style={{ color: '#4f46e5' }}>{report.workflowTrace?.provider?.toUpperCase() || 'MOCK'}</strong> ({report.workflowTrace?.model || 'deterministic'}){report.workflowTrace?.fallbackUsed ? ' [Fallback Engaged]' : ''}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>HIRING RECOMMENDATION</div>
              <span className={`badge badge-${report.recommendation?.recommendation?.toLowerCase()}`} style={{ fontSize: '1.1rem', padding: '0.35rem 0.85rem', marginTop: '0.3rem', display: 'inline-block' }}>
                {report.recommendation?.recommendation?.toUpperCase()}
              </span>
              <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '0.3rem' }}>
                Objective Score: <strong>{report.scoreAndBreakdown?.totalScore}/100</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Executive Summary */}
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.6rem', color: '#0f172a' }}>
            1. Executive Overview
          </h3>
          <p style={{ fontSize: '0.95rem', lineHeight: 1.6, color: '#334155' }}>
            {report.candidateSummary?.overview}
          </p>
        </div>

        {/* Section 2: Objective Scoring Breakdown */}
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.6rem', color: '#0f172a' }}>
            2. Objective Rubric Score Breakdown ({report.scoreAndBreakdown?.totalScore}/100)
          </h3>
          <table className="custom-table" style={{ width: '100%', marginBottom: '0.75rem', borderCollapse: 'collapse', color: '#0f172a' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                <th style={{ padding: '8px' }}>Component</th>
                <th style={{ padding: '8px' }}>Weight</th>
                <th style={{ padding: '8px' }}>Earned</th>
                <th style={{ padding: '8px' }}>Criteria / Explanation</th>
              </tr>
            </thead>
            <tbody>
              {report.scoreAndBreakdown?.breakdown?.map((b, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '8px' }}><strong>{b.component}</strong></td>
                  <td style={{ padding: '8px' }}>{b.weight} pts</td>
                  <td style={{ padding: '8px' }}><strong>{b.earned} pts</strong></td>
                  <td style={{ padding: '8px' }}>{b.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ fontSize: '0.875rem', color: '#64748b', fontStyle: 'italic' }}>
            {report.scoreAndBreakdown?.scoreExplanation}
          </p>
        </div>

        {/* Section 3: Strengths & Gaps */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
          <div>
            <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.6rem', color: '#16a34a' }}>
              Key Strengths (Evidence Grounded)
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {report.strengths?.map((s, idx) => (
                <div key={idx} style={{ background: '#f0fdf4', padding: '0.75rem', borderRadius: '6px', border: '1px solid #bbf7d0', fontSize: '0.875rem' }}>
                  <strong style={{ color: '#166534' }}>{s.point}</strong>
                  <div style={{ fontSize: '0.775rem', color: '#14532d', marginTop: '0.25rem', fontStyle: 'italic' }}>
                    "{s.evidence}"
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.6rem', color: '#d97706' }}>
              Identified Skill Gaps
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {report.skillGaps?.map((g, idx) => (
                <div key={idx} style={{ background: '#fffbeb', padding: '0.75rem', borderRadius: '6px', border: '1px solid #fde68a', fontSize: '0.875rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ color: '#92400e' }}>{g.point}</strong>
                    <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 700, color: '#92400e' }}>{g.severity}</span>
                  </div>
                  {g.evidence && (
                    <div style={{ fontSize: '0.775rem', color: '#78350f', marginTop: '0.25rem', fontStyle: 'italic' }}>
                      "{g.evidence}"
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Section 4: Recommendation & Next Steps */}
        <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem', color: '#0f172a' }}>
            4. Hiring Recommendation & Next Steps
          </h3>
          <p style={{ fontSize: '0.9rem', marginBottom: '1rem', lineHeight: 1.5, color: '#334155' }}>
            {report.recommendation?.reasoning}
          </p>
          <div style={{ fontSize: '0.875rem' }}>
            <strong style={{ color: '#0f172a' }}>Suggested Next Steps:</strong>
            <ol style={{ paddingLeft: '1.2rem', marginTop: '0.35rem', color: '#334155' }}>
              {report.recommendation?.suggestedNextSteps?.map((step, idx) => (
                <li key={idx} style={{ marginBottom: '0.2rem' }}>{step}</li>
              ))}
            </ol>
          </div>
        </div>

        {/* Resume Integrity Analysis Section */}
        {report.resumeIntegrity && (
          <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#0f172a' }}>
              <Shield size={18} color="#4f46e5" /> Resume Integrity Analysis
            </h3>
            <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', color: '#334155' }}>
              <span><strong>Risk Level:</strong> <span className={`badge badge-${report.resumeIntegrity.riskLevel === 'high' ? 'failed' : report.resumeIntegrity.riskLevel === 'medium' ? 'skipped' : 'success'}`} style={{ fontSize: '0.75rem' }}>{report.resumeIntegrity.riskLevel?.toUpperCase()}</span></span>
              <span><strong>Confidence:</strong> {Math.round((report.resumeIntegrity.confidence || 0) * 100)}%</span>
              <span><strong>Review Required:</strong> {report.resumeIntegrity.reviewRequired ? 'Yes' : 'No'}</span>
            </div>
            <p style={{ fontSize: '0.9rem', color: '#334155', lineHeight: 1.5, marginBottom: '0.75rem' }}>
              {report.resumeIntegrity.summary}
            </p>
            <div style={{ fontSize: '0.8rem', color: '#64748b', fontStyle: 'italic', borderTop: '1px solid #e2e8f0', paddingTop: '0.5rem' }}>
              Notice: The capability score measures job-fit evidence. Resume-integrity analysis identifies textual signals that may require human verification. An elevated integrity risk does not prove dishonesty and does not automatically reduce the capability score.
            </div>
          </div>
        )}

        {/* Responsible Hiring Advisory Disclaimer */}
        <div style={{ fontSize: '0.8rem', color: '#64748b', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
          <strong>Responsible AI Notice: </strong> {report.disclaimer}
        </div>
      </div>
    </div>
  );
}
