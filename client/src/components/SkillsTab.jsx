import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { MetricCard, StatusBadge, EmptyState } from './ui';

/**
 * Grounded SVG Radar Chart comparing measured Scoring Rubric Dimensions
 * (Current Earned % vs Target 100%). Only rendered when real breakdown metrics exist.
 */
function RubricRadarChart({ breakdown = [] }) {
  if (!Array.isArray(breakdown) || breakdown.length < 3) return null;

  const size = 340;
  const cx = size / 2;
  const cy = 150;
  const radius = 82;
  const count = breakdown.length;

  const getPoint = (index, ratio) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius * ratio,
      y: cy + Math.sin(angle) * radius * ratio
    };
  };

  const targetPolygon = breakdown.map((_, i) => {
    const p = getPoint(i, 1);
    return `${p.x},${p.y}`;
  }).join(' ');

  const currentPolygon = breakdown.map((b, i) => {
    const ratio = b.weight > 0 ? Math.min(1, Math.max(0, b.earned / b.weight)) : 0;
    const p = getPoint(i, ratio);
    return `${p.x},${p.y}`;
  }).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ display: 'flex', gap: '16px', fontSize: '0.75rem', marginBottom: '8px', color: 'var(--text-muted)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--primary)' }} /> Candidate Measured
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--success)', opacity: 0.5 }} /> Role Target (100%)
        </span>
      </div>

      <svg width={size} height={300} viewBox={`0 0 ${size} 300`} style={{ maxWidth: '100%', height: 'auto' }} role="img" aria-label="Measured rubric radar chart">
        {[0.25, 0.5, 0.75, 1].map((ring) => (
          <circle
            key={ring}
            cx={cx}
            cy={cy}
            r={radius * ring}
            fill="none"
            stroke="#E7EAF0"
            strokeWidth="1"
          />
        ))}
        {breakdown.map((_, i) => {
          const outer = getPoint(i, 1);
          return <line key={i} x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#E7EAF0" strokeWidth="1" />;
        })}
        <polygon points={targetPolygon} fill="rgba(22, 134, 92, 0.12)" stroke="#16865C" strokeWidth="1.5" strokeDasharray="3 3" />
        <polygon points={currentPolygon} fill="rgba(117, 101, 217, 0.24)" stroke="#7565D9" strokeWidth="2" />
        {breakdown.map((b, i) => {
          const labelPos = getPoint(i, 1.24);
          const shortName = b.component.split(' ').slice(0, 2).join(' ');
          return (
            <text
              key={i}
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="10"
              fontWeight="600"
              fill="#64748B"
            >
              {shortName}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export default function SkillsTab({ skillsAnalysis, scoringBreakdown = [] }) {
  if (!skillsAnalysis) {
    return <EmptyState title="Skills analysis pending" description="Skills matching results will appear once the analysis stage completes." />;
  }

  const matches = skillsAnalysis.requirementMatches || [];
  const required = matches.filter((m) => m.type === 'required');
  const preferred = matches.filter((m) => m.type === 'preferred');

  const reqMatched = required.filter((m) => m.status === 'match').length;
  const partialCount = matches.filter((m) => m.status === 'partial').length;
  const missingCritical = required.filter((m) => m.status === 'missing').length;
  const prefMatched = preferred.filter((m) => m.status === 'match').length;

  const getStatusBadge = (status) => {
    if (status === 'match') return <StatusBadge status="success" label="Matched" icon={<CheckCircle2 size={12} />} />;
    if (status === 'partial') return <StatusBadge status="medium" label="Partial" icon={<AlertTriangle size={12} />} />;
    return <StatusBadge status="failed" label="Missing" icon={<XCircle size={12} />} />;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Skills Gap Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '16px' }}>
        <MetricCard label="Required Skills Matched" value={`${reqMatched} / ${required.length}`} accent="var(--success)" />
        <MetricCard label="Partial Matches" value={partialCount} accent="var(--warning)" />
        <MetricCard label="Missing Critical" value={missingCritical} accent="var(--danger)" />
        <MetricCard label="Preferred Skills Matched" value={`${prefMatched} / ${preferred.length}`} accent="var(--primary)" />
      </div>

      {/* Grounded Radar + Dimension Progress Bars (Reference Image 3) */}
      {scoringBreakdown.length > 0 && (
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title">Measured Dimension Coverage vs Role Target</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', alignItems: 'center' }}>
            <RubricRadarChart breakdown={scoringBreakdown} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {scoringBreakdown.map((b, idx) => {
                const pct = b.weight > 0 ? Math.round((b.earned / b.weight) * 100) : 0;
                return (
                  <div key={idx}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{b.component}</span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {b.earned} / {b.weight} pts ({pct}%)
                      </span>
                    </div>
                    <div style={{ height: '8px', background: 'var(--bg-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          height: '100%',
                          background: pct >= 75 ? 'var(--success)' : pct >= 50 ? 'var(--primary)' : 'var(--warning)'
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Requirement Matching Table with Supporting Resume Quotations */}
      <div className="card" style={{ marginBottom: 0, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="card-title">Job Requirement Matching &amp; Resume Evidence</h3>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{matches.length} criteria evaluated</span>
        </div>

        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Job Requirement</th>
                <th>Priority</th>
                <th>Match Status</th>
                <th>Supporting Resume Quotation / Explanation</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m, idx) => (
                <tr key={idx}>
                  <td style={{ fontWeight: 600, maxWidth: '280px' }}>{m.requirement}</td>
                  <td>
                    <StatusBadge status={m.type === 'required' ? 'primary' : 'pending'} label={m.type} />
                  </td>
                  <td>{getStatusBadge(m.status)}</td>
                  <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    {m.evidence ? `"${m.evidence}"` : m.explanation || 'No supporting quote found in resume.'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Extracted Candidate Skills Tags */}
      <div className="card" style={{ marginBottom: 0 }}>
        <div className="card-header">
          <h3 className="card-title">Extracted Candidate Skills ({(skillsAnalysis.skills || []).length})</h3>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {(skillsAnalysis.skills || []).map((skill, idx) => {
            const label = typeof skill === 'string' ? skill : skill.name;
            return (
              <span
                key={idx}
                style={{
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-page)',
                  border: '1px solid var(--border)',
                  fontSize: '0.8125rem',
                  color: 'var(--text-main)'
                }}
              >
                {label}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
