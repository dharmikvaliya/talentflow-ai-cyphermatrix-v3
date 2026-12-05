import React from 'react';
import { Download, Shield, Printer } from 'lucide-react';
import { getApiBaseUrl } from '../services/api';
import { Button, StatusBadge, LoadingState } from './ui';

export default function FinalReportTab({ report, runId, canExport = true, isTrial = false }) {
  if (!report) {
    return <LoadingState message="Final candidate report is being compiled..." />;
  }

  const baseRunPath = isTrial ? `${getApiBaseUrl()}/trial/runs/${runId}` : `${getApiBaseUrl()}/runs/${runId}`;

  const handleDownloadMarkdown = () => {
    window.location.href = `${baseRunPath}/report.md`;
  };

  const handleDownloadJson = () => {
    window.location.href = `${baseRunPath}/export/json`;
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Light-First Export Bar */}
      <div className="card no-print" style={{ marginBottom: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 className="card-title">Consolidated Candidate Evaluation Report</h3>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Deterministic compilation of validated analysis outputs and supporting resume evidence.
          </p>
        </div>

        {canExport && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button variant="outline" size="sm" onClick={handleDownloadMarkdown}>
              <Download size={14} /> Markdown (.md)
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownloadJson}>
              <Download size={14} /> JSON (.json)
            </Button>
            <Button size="sm" onClick={handlePrintPdf}>
              <Printer size={14} /> Print / PDF
            </Button>
          </div>
        )}
      </div>

      {/* Clean White Report Document */}
      <div className="card printable-report" style={{ marginBottom: 0, padding: '32px' }}>
        <div style={{ borderBottom: '2px solid var(--primary)', paddingBottom: '16px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.05em', color: 'var(--primary)', textTransform: 'uppercase' }}>
              TalentFlow AI Candidate Evaluation
            </span>
            <h1 style={{ fontSize: '1.625rem', fontWeight: 700, marginTop: '4px', color: 'var(--text-main)' }}>
              {report.candidateSummary?.name}
            </h1>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Contact: {[report.candidateSummary?.email, report.candidateSummary?.phone].filter(Boolean).join(' | ') || 'N/A'}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '4px' }}>
              HIRING RECOMMENDATION
            </div>
            <StatusBadge status={report.recommendation?.recommendation || 'Maybe'} />
            <div style={{ fontSize: '0.875rem', color: 'var(--text-main)', marginTop: '6px' }}>
              Objective Score: <strong>{report.scoreAndBreakdown?.totalScore}/100</strong>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '8px', color: 'var(--text-main)' }}>
            1. Executive Overview
          </h3>
          <p style={{ fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--text-main)' }}>
            {report.candidateSummary?.overview}
          </p>
        </div>

        <div style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '8px', color: 'var(--text-main)' }}>
            2. Objective Rubric Score Breakdown ({report.scoreAndBreakdown?.totalScore}/100)
          </h3>
          <div className="table-responsive">
            <table className="custom-table" style={{ marginBottom: '8px' }}>
              <thead>
                <tr>
                  <th>Component</th>
                  <th>Weight</th>
                  <th>Earned</th>
                  <th>Explanation</th>
                </tr>
              </thead>
              <tbody>
                {report.scoreAndBreakdown?.breakdown?.map((b, idx) => (
                  <tr key={idx}>
                    <td style={{ fontWeight: 600 }}>{b.component}</td>
                    <td>{b.weight} pts</td>
                    <td><strong>{b.earned} pts</strong></td>
                    <td style={{ color: 'var(--text-muted)' }}>{b.explanation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '24px' }}>
          <div>
            <h4 style={{ fontSize: '0.9375rem', fontWeight: 600, marginBottom: '8px', color: 'var(--success)' }}>
              Key Strengths (Evidence Grounded)
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {report.strengths?.map((s, idx) => (
                <div key={idx} style={{ background: 'var(--success-bg)', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--success-border)', fontSize: '0.8125rem' }}>
                  <strong style={{ color: 'var(--text-main)' }}>{s.point}</strong>
                  <div style={{ color: 'var(--success)', marginTop: '4px', fontStyle: 'italic' }}>"{s.evidence}"</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 style={{ fontSize: '0.9375rem', fontWeight: 600, marginBottom: '8px', color: 'var(--warning)' }}>
              Identified Skill Gaps
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {report.skillGaps?.map((g, idx) => (
                <div key={idx} style={{ background: 'var(--warning-bg)', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--warning-border)', fontSize: '0.8125rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ color: 'var(--text-main)' }}>{g.point}</strong>
                    <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--warning)' }}>{g.severity}</span>
                  </div>
                  {g.evidence && <div style={{ color: 'var(--text-muted)', marginTop: '4px', fontStyle: 'italic' }}>"{g.evidence}"</div>}
                </div>
              ))}
            </div>
          </div>
        </div>

        {report.resumeIntegrity && (
          <div style={{ background: 'var(--bg-page)', padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Shield size={17} color="var(--primary)" /> Resume Integrity Summary
            </h3>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '8px', fontSize: '0.8125rem' }}>
              <span>Risk Level: <StatusBadge status={report.resumeIntegrity.riskLevel} /></span>
              <span>Confidence: <strong>{(() => { const c = report.resumeIntegrity.confidence || 0; return c > 1 ? Math.round(c) : Math.round(c * 100); })()}%</strong></span>
              <span>Review Required: <strong>{report.resumeIntegrity.reviewRequired ? 'Yes' : 'No'}</strong></span>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0 }}>{report.resumeIntegrity.summary}</p>
          </div>
        )}

        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
          <strong>Advisory Notice:</strong> {report.disclaimer}
        </div>
      </div>
    </div>
  );
}
