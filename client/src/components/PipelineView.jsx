import React from 'react';
import { CheckCircle2, Clock, XCircle, RotateCcw, AlertTriangle, GitBranch, ArrowDown } from 'lucide-react';
import { StatusBadge, Button } from './ui';

export default function PipelineView({ stages = [], onRetryStage, canRetry = true }) {
  const completedCount = stages.filter((s) => s.status === 'success').length;

  const parserStage = stages.find((s) => s.key === 'resumeParser');
  const skillsStage = stages.find((s) => s.key === 'skillsAnalysis');
  const integrityStage = stages.find((s) => s.key === 'resumeIntegrity');
  const scoringStage = stages.find((s) => s.key === 'scoring');
  const questionsStage = stages.find((s) => s.key === 'interviewQuestions');
  const recommendationStage = stages.find((s) => s.key === 'recommendation');
  const reportStage = stages.find((s) => s.key === 'report');

  const getStageIcon = (status) => {
    if (status === 'running') return <div className="spinner" style={{ width: '11px', height: '11px' }} />;
    if (status === 'success') return <CheckCircle2 size={12} />;
    if (status === 'failed') return <XCircle size={12} />;
    if (status === 'skipped') return <AlertTriangle size={12} />;
    return <Clock size={12} />;
  };

  const renderStageNode = (st, label) => {
    if (!st) return null;
    const isRunning = st.status === 'running';
    const isFailed = st.status === 'failed';

    return (
      <div
        key={st.key}
        style={{
          background: isRunning ? 'var(--primary-light)' : '#FFFFFF',
          border: isRunning ? '1.5px solid var(--primary)' : isFailed ? '1.5px solid var(--danger)' : '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            {label}
          </span>
          <StatusBadge
            status={st.status}
            label={st.status === 'success' ? 'Completed' : st.status}
            icon={getStageIcon(st.status)}
          />
        </div>

        <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-main)' }}>
          {st.name}
        </div>

        {st.error && (
          <div style={{ fontSize: '0.75rem', color: 'var(--danger)', background: 'var(--danger-bg)', padding: '6px 8px', borderRadius: 'var(--radius-sm)' }}>
            {st.error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid var(--border)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          <span>{st.durationMs > 0 ? `${(st.durationMs / 1000).toFixed(2)}s` : '—'}</span>
          {isFailed && canRetry && onRetryStage && (
            <Button variant="outline" size="sm" onClick={() => onRetryStage(st.key)} style={{ padding: '2px 8px', fontSize: '0.75rem' }}>
              <RotateCcw size={11} /> Retry
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <GitBranch size={17} color="var(--primary)" /> Execution Pipeline Status
          </h2>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            Live backend stage tracking with parallel Skills Analysis and Resume Integrity branches
          </span>
        </div>
        <StatusBadge status={completedCount === stages.length && stages.length > 0 ? 'completed' : 'primary'} label={`${completedCount} / ${stages.length} Completed`} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Preprocessing & Parser */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          <div style={{ background: 'var(--bg-page)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '12px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>Step 0</span>
              <StatusBadge status="success" label="Completed" icon={<CheckCircle2 size={12} />} />
            </div>
            <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-main)' }}>Preprocessing</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', paddingTop: '6px', borderTop: '1px solid var(--border)' }}>Text extracted &amp; sanitized</div>
          </div>

          {renderStageNode(parserStage, 'Stage 1')}
        </div>

        <div style={{ textAlign: 'center', color: 'var(--text-muted)' }} aria-hidden="true">
          <ArrowDown size={15} />
        </div>

        {/* Independent Parallel Branches */}
        <div style={{ padding: '14px', background: 'var(--bg-page)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Independent Parallel Branches
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
            {renderStageNode(skillsStage, 'Branch 2A')}
            {renderStageNode(integrityStage, 'Branch 2B')}
          </div>
        </div>

        <div style={{ textAlign: 'center', color: 'var(--text-muted)' }} aria-hidden="true">
          <ArrowDown size={15} />
        </div>

        {/* Validation, Deterministic Scoring & Downstream */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          {renderStageNode(scoringStage, 'Stage 3 • Deterministic Scoring')}
          {renderStageNode(questionsStage, 'Stage 4 • Interview Questions')}
          {renderStageNode(recommendationStage, 'Stage 5 • Recommendation')}
          {renderStageNode(reportStage, 'Stage 6 • Final Report')}
        </div>
      </div>
    </div>
  );
}
