import React from 'react';
import { CheckCircle2, Clock, XCircle, RotateCcw, AlertTriangle, GitBranch, Zap, Shield, Cpu } from 'lucide-react';

export default function PipelineView({ stages = [], onRetryStage }) {
  const completedCount = stages.filter(s => s.status === 'success').length;
  const isParallelMode = true;

  // Split stages into DAG topology
  const parserStage = stages.find(s => s.key === 'resumeParser') || stages[0];
  const skillsStage = stages.find(s => s.key === 'skillsAnalysis') || stages[1];
  const integrityStage = stages.find(s => s.key === 'resumeIntegrity') || stages[2];
  const scoringStage = stages.find(s => s.key === 'scoring') || stages[3];
  const questionsStage = stages.find(s => s.key === 'interviewQuestions') || stages[4];
  const recommendationStage = stages.find(s => s.key === 'recommendation') || stages[5];
  const reportStage = stages.find(s => s.key === 'report') || stages[6];

  const renderStageCard = (st, stageLabel, branchBadge = null) => {
    if (!st) return null;

    let badgeClass = 'badge-pending';
    let icon = <Clock size={12} />;

    if (st.status === 'running') {
      badgeClass = 'badge-running';
      icon = <div className="spinner" style={{ width: '10px', height: '10px' }} />;
    } else if (st.status === 'success') {
      badgeClass = 'badge-success';
      icon = <CheckCircle2 size={12} />;
    } else if (st.status === 'failed') {
      badgeClass = 'badge-failed';
      icon = <XCircle size={12} />;
    } else if (st.status === 'skipped') {
      badgeClass = 'badge-skipped';
      icon = <AlertTriangle size={12} />;
    }

    return (
      <div
        key={st.key}
        style={{
          border: st.status === 'running' ? '2px solid #6366f1' : '1px solid #334155',
          borderRadius: '8px',
          padding: '0.75rem',
          background: st.status === 'running' ? 'rgba(99, 102, 241, 0.12)' : '#1e293b',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '105px',
          transition: 'all 0.2s',
          position: 'relative'
        }}
      >
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8' }}>
              {stageLabel}
            </span>
            <span className={`badge ${badgeClass}`} style={{ fontSize: '0.68rem', padding: '0.1rem 0.4rem' }}>
              {icon} {st.status}
            </span>
          </div>

          <div style={{ fontWeight: 600, fontSize: '0.82rem', color: '#f8fafc', lineHeight: 1.25, marginBottom: '0.25rem' }}>
            {st.name}
          </div>

          {branchBadge && (
            <span style={{ fontSize: '0.65rem', color: '#38bdf8', background: 'rgba(56, 189, 248, 0.15)', padding: '1px 5px', borderRadius: '4px', display: 'inline-block' }}>
              {branchBadge}
            </span>
          )}
        </div>

        <div style={{ marginTop: '0.4rem', paddingTop: '0.35rem', borderTop: '1px solid #334155', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
            {st.durationMs > 0 ? `${(st.durationMs / 1000).toFixed(2)}s` : '—'}
          </span>

          {st.status === 'failed' && onRetryStage && (
            <button
              type="button"
              onClick={() => onRetryStage(st.key)}
              style={{ padding: '2px 6px', fontSize: '0.68rem', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
              title="Retry this failed stage"
            >
              <RotateCcw size={10} /> Retry
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="card" style={{ marginBottom: '1.5rem', background: '#0f172a', border: '1px solid #1e293b' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #1e293b', paddingBottom: '0.75rem' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <GitBranch size={18} color="#818cf8" /> Parallel DAG Orchestrator Pipeline
          </h3>
          <span style={{ fontSize: '0.78rem', color: '#38bdf8' }}>
            Stage 2 executes concurrent branches: Skills (LLM) & Resume Integrity (Deterministic Engine)
          </span>
        </div>
        <span style={{ fontSize: '0.8rem', color: '#94a3b8', background: '#1e293b', padding: '4px 10px', borderRadius: '9999px', border: '1px solid #334155' }}>
          {completedCount} of {stages.length} stages completed
        </span>
      </div>

      {/* DAG Visual Layout */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        
        {/* Stage 1: Root */}
        <div>
          {renderStageCard(parserStage, 'Stage 1: Root Ingestion', 'Root Preprocessor')}
        </div>

        {/* Parallel Phase: Branch 2A & Branch 2B side-by-side */}
        <div style={{ padding: '0.75rem', background: 'rgba(99, 102, 241, 0.05)', border: '1px dashed rgba(99, 102, 241, 0.3)', borderRadius: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#818cf8', fontWeight: 600, marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <Zap size={13} /> Concurrent Analysis Phase (Bounded Concurrency = 2)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            {renderStageCard(skillsStage, 'Stage 2A: Skills Matcher', 'Parallel Branch A (LLM)')}
            {renderStageCard(integrityStage, 'Stage 2B: Integrity Engine', 'Parallel Branch B (Code)')}
          </div>
        </div>

        {/* Downstream Sequential Stages: 3, 4, 5, 6 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
          {renderStageCard(scoringStage, 'Stage 3: Scoring Barrier', 'Non-LLM Rubric')}
          {renderStageCard(questionsStage, 'Stage 4: Interview Probes', 'Targeted Questions')}
          {renderStageCard(recommendationStage, 'Stage 5: Strategy Agent', 'Hiring Guardrail')}
          {renderStageCard(reportStage, 'Stage 6: Report Assembler', 'Multi-Format Export')}
        </div>

      </div>
    </div>
  );
}
