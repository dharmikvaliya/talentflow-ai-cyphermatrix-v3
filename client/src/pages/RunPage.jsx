import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  Tag,
  Briefcase,
  GraduationCap,
  Shield,
  HelpCircle,
  MessageSquare,
  Layers,
  FileCheck2
} from 'lucide-react';
import { getWorkflowRun, getTrialRun, retryWorkflowStage, clearReviewHold, updateRunReview, addCandidateNote } from '../services/api';
import { useAuth } from '../context/AuthContext';
import PipelineView from '../components/PipelineView';
import SkillsTab from '../components/SkillsTab';
import ResumeIntegrityTab from '../components/ResumeIntegrityTab';
import EvaluationTab from '../components/EvaluationTab';
import QuestionsTab from '../components/QuestionsTab';
import RecommendationTab from '../components/RecommendationTab';
import AgentTraceTab from '../components/AgentTraceTab';
import FeedbackTab from '../components/FeedbackTab';
import FinalReportTab from '../components/FinalReportTab';
import { Button, StatusBadge, MetricCard, LoadingState, ErrorState, EmptyState, ConfirmDialog } from '../components/ui';

export default function RunPage({ isTrialMode = false }) {
  const { id } = useParams();
  const { user, hasPermission } = useAuth();
  const [run, setRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reason, setReason] = useState('');
  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [showPipeline, setShowPipeline] = useState(true);
  const [confirmReject, setConfirmReject] = useState(false);

  const fetchRun = useCallback(async () => {
    try {
      const data = isTrialMode ? await getTrialRun(id) : await getWorkflowRun(id);
      setRun(data.run);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to fetch workflow run');
    } finally {
      setLoading(false);
    }
  }, [id, isTrialMode]);

  useEffect(() => {
    fetchRun();
  }, [fetchRun]);

  useEffect(() => {
    if (!run || !['running','pending'].includes(run.status)) return;
    const timer = setInterval(fetchRun, 1500);
    return () => clearInterval(timer);
  }, [run?.status, fetchRun]);

  const handleRetryStage = async (stageKey) => {
    try {
      setError(null);
      await retryWorkflowStage(id, stageKey);
      await fetchRun();
    } catch (err) {
      setError(err.message || `Failed to retry stage ${stageKey}`);
    }
  };

  const handleShortlistDecision = async (decision) => {
    try {
      await updateRunReview(id, decision, '');
      await fetchRun();
    } catch (err) {
      setError(err.message || 'Failed to update candidate status.');
    }
  };

  if (loading && !run) return <LoadingState message="Loading candidate evaluation..." />;
  if (error && !run) {
    return (
      <div style={{ maxWidth: '640px', margin: '32px auto' }}>
        <ErrorState message={error} />
        <Link to={isTrialMode ? '/demo' : '/app/candidates'} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
          <ArrowLeft size={14} /> Back
        </Link>
      </div>
    );
  }

  const parserOutput = run?.stages?.find((s) => s.key === 'resumeParser')?.output;
  const skillsOutput = run?.stages?.find((s) => s.key === 'skillsAnalysis')?.output;
  const integrityOutput = run?.resumeIntegrity || run?.stages?.find((s) => s.key === 'resumeIntegrity')?.output;
  const scoringOutput = run?.stages?.find((s) => s.key === 'scoring')?.output;
  const questionsOutput = run?.stages?.find((s) => s.key === 'interviewQuestions')?.output;
  const recommendationOutput = run?.stages?.find((s) => s.key === 'recommendation')?.output;
  const finalReportOutput = run?.finalReport;

  const candidateName = parserOutput?.name || run?.candidateId?.fileName || 'Candidate';
  const canShortlist = !isTrialMode && user && hasPermission('candidate:shortlist');
  const hold = run?.requiresClearance;
  const canExport = isTrialMode || (user && hasPermission('report:export'));

  const tabs = [
    { key: 'overview', label: 'Overview', icon: <User size={15} /> },
    { key: 'skills', label: `Skills (${skillsOutput?.skills?.length || 0})`, icon: <Tag size={15} /> },
    { key: 'experience', label: `Experience (${parserOutput?.experience?.length || 0})`, icon: <Briefcase size={15} /> },
    { key: 'education', label: `Education (${parserOutput?.education?.length || 0})`, icon: <GraduationCap size={15} /> },
    { key: 'integrity', label: 'Resume Integrity', icon: <Shield size={15} /> },
    { key: 'questions', label: 'Interview Questions', icon: <HelpCircle size={15} /> },
    { key: 'feedback', label: 'Team Reviews', icon: <MessageSquare size={15} /> },
    { key: 'execution', label: 'Execution Details', icon: <Layers size={15} /> },
    { key: 'finalReport', label: 'Final Report', icon: <FileCheck2 size={15} /> }
  ];

  const content = (
    <div style={{ maxWidth: '1160px', margin: '0 auto' }}>
      {/* Candidate Header */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <Link
            to={isTrialMode ? '/demo' : '/app/candidates'}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '6px' }}
          >
            <ArrowLeft size={14} /> {isTrialMode ? 'Back to Interactive Demo' : 'Back to Candidates'}
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)' }}>
              {candidateName} {run?.versionNumber && <small>· Revision {run.versionNumber}</small>}
            </h1>
            <StatusBadge status={run?.status || 'pending'} />
            {run?.shortlistStatus && <StatusBadge status={run.shortlistStatus} />}
            {isTrialMode && <StatusBadge status="primary" label="Trial Demo Run" />}
          </div>
          {parserOutput?.email && (
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              {[parserOutput.email, parserOutput.phone].filter(Boolean).join(' • ')}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {!isTrialMode && user && hasPermission('feedback:submit') && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setActiveTab('feedback')}
            >
              <MessageSquare size={14} />{' '}
              {user.role === 'REVIEWER'
                ? 'Submit Technical Review'
                : user.role === 'HIRING_MANAGER'
                  ? 'Submit HR Review'
                  : 'Team Reviews'}
            </Button>
          )}
          {canShortlist && (
            <>
              <Button variant="outline" size="sm" disabled={run?.status !== 'completed' || (hold && !run?.securityReview)} onClick={() => handleShortlistDecision('approved')}>
                Shortlist
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleShortlistDecision('escalated')}>
                Further Review
              </Button>
              <Button variant="danger-outline" size="sm" onClick={() => setConfirmReject(true)}>
                Reject
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={() => setShowPipeline((p) => !p)}>
            {showPipeline ? 'Hide Pipeline' : 'Show Pipeline'}
          </Button>
        </div>
      </div>

      {error && <ErrorState message={error} />}

      {run?.securityAssessment && run.securityAssessment.status !== 'CLEAN' && (
        <div
          className={`alert ${run.securityAssessment.blocked || run.securityAssessment.status === 'HIGH_RISK' ? 'alert-danger' : 'alert-warning'}`}
          role="alert"
        >
          <Shield size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Security Status: {run.securityAssessment.status}</strong> — {run.securityAssessment.summary}
            {run.securityAssessment.blocked && (
              <div style={{ marginTop: '4px', fontSize: '0.8125rem' }}>
                This submission triggered deterministic prompt-injection blocking. Do not treat this evaluation as an ordinary candidate approval without manual security review.
              </div>
            )}
          </div>
        </div>
      )}

      {hold && <section className="card">
        <h3>Review hold</h3>
        {run.securityReview ? <p>Cleared by {run.securityReview.reviewerName} on {new Date(run.securityReview.reviewedAt).toLocaleString()}. {run.securityReview.reason}</p>
          : <p>Approval requires a recorded security review.</p>}
        {!isTrialMode && !run.securityReview && run.status === 'completed' && hasPermission('security:review') &&
          <form onSubmit={async e => { e.preventDefault(); try { await clearReviewHold(id, reason); setReason(''); await fetchRun(); } catch (err) { setError(err.message); } }}>
            <label htmlFor="clearance">Review findings</label>
            <textarea required id="clearance" className="form-textarea" value={reason} onChange={e => setReason(e.target.value)} />
            <Button type="submit" disabled={!reason.trim()}>Record clearance</Button>
          </form>}
      </section>}
      {!isTrialMode && hasPermission('candidate:upload') && run?.status === 'completed' &&
        <Button variant="outline" size="sm" onClick={() => handleRetryStage('resumeParser')}>Re-evaluate this résumé revision</Button>}

      {/* Live Pipeline Visualization */}
      {showPipeline && (
        <PipelineView
          stages={run?.stages || []}
          onRetryStage={handleRetryStage}
          canRetry={!isTrialMode && hasPermission('candidate:upload')}
        />
      )}

      {showPipeline && run?.draftQuestions?.length > 0 && <details className="card">
        <summary>Draft interview questions from the masked profile</summary>
        <ul>{run.draftQuestions.map(q => <li key={q}>{q}</li>)}</ul>
      </details>}

      {/* 9-Tab Navigation */}
      <div className="tabs-header" role="tablist" aria-label="Candidate evaluation sections">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={activeTab === t.key}
            onClick={() => setActiveTab(t.key)}
            className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              {t.icon} {t.label}
            </span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '16px' }}>
            <MetricCard
              label="Overall Score"
              value={scoringOutput ? (scoringOutput.totalScore == null ? 'Insufficient evidence' : scoringOutput.totalScore + '/100') : 'Pending'}
              helper="5-dimension deterministic rubric"
            />
            <MetricCard
              label="AI Recommendation"
              value={recommendationOutput ? recommendationOutput.recommendation : 'Pending'}
              helper={recommendationOutput ? `Confidence: ${recommendationOutput.confidence}` : 'Advisory only'}
            />
            <MetricCard
              label="Integrity Status"
              value={integrityOutput ? integrityOutput.riskLevel.toUpperCase() : 'Pending'}
              helper={integrityOutput?.reviewRequired ? 'Human review flagged' : 'No major risk signals'}
            />
            <MetricCard
              label="Review Status"
              value={(run?.shortlistStatus || 'new').replace(/_/g, ' ')}
              helper="Current pipeline stage"
            />
          </div>

          <EvaluationTab scoring={scoringOutput} />
          <RecommendationTab recommendation={recommendationOutput} score={scoringOutput?.totalScore} />

          {!isTrialMode && (
            <div className="card" style={{ marginBottom: 0 }}>
              <div className="card-header">
                <h3 className="card-title">Candidate Notes</h3>
                <StatusBadge status="primary" label={`${run?.candidateId?.notes?.length || 0} Notes`} />
              </div>

              {hasPermission('candidate:notes') && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const candId = run?.candidateId?._id || run?.candidateId;
                    if (!candId || !noteText.trim()) return;
                    setAddingNote(true);
                    try {
                      await addCandidateNote(candId, noteText.trim());
                      setNoteText('');
                      await fetchRun();
                    } catch (err) {
                      setError(err.message || 'Failed to add candidate note.');
                    } finally {
                      setAddingNote(false);
                    }
                  }}
                  style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}
                >
                  <input
                    className="form-input"
                    style={{ flex: 1, minWidth: '220px' }}
                    placeholder="Add an internal note about this candidate..."
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" disabled={addingNote || !noteText.trim()}>
                    {addingNote ? 'Saving...' : 'Add Note'}
                  </Button>
                </form>
              )}

              {!run?.candidateId?.notes?.length ? (
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0 }}>
                  No internal notes added yet.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {run.candidateId.notes.map((n, idx) => (
                    <div key={idx} style={{ padding: '10px 12px', background: 'var(--bg-page)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                        <strong>{n.author || 'Team Member'}</strong>
                        <span>{n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}</span>
                      </div>
                      <p style={{ fontSize: '0.875rem', margin: 0, color: 'var(--text-main)' }}>{n.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'skills' && (
        <SkillsTab skillsAnalysis={skillsOutput} scoringBreakdown={scoringOutput?.breakdown || []} />
      )}

      {activeTab === 'experience' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Work Experience</h2>
          </div>
          {!parserOutput?.experience?.length ? (
            <EmptyState title="No work experience extracted" description="No structured employment entries were found in the uploaded resume." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {parserOutput.experience.map((exp, idx) => (
                <div key={idx} style={{ padding: '16px', background: 'var(--bg-page)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                      {exp.role} <span style={{ color: 'var(--primary)' }}>@ {exp.company}</span>
                    </div>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      {[exp.startDate, exp.endDate].filter(Boolean).join(' – ') || 'Dates not specified'}
                    </span>
                  </div>
                  {exp.description && <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '8px' }}>{exp.description}</p>}
                  {exp.highlights?.length > 0 && (
                    <ul style={{ paddingLeft: '18px', fontSize: '0.8125rem', color: 'var(--text-main)', lineHeight: 1.55 }}>
                      {exp.highlights.map((h, i) => <li key={i}>{h}</li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'experience' && <section className="card">
        <h2 className="card-title">Projects in this revision</h2>
        {!parserOutput?.projects?.length && <p>No projects extracted.</p>}
        {parserOutput?.projects?.map((p, i) => <article key={i}><h3>{p.name}</h3><p>{p.description}</p>
          <ul>{p.highlights?.map((h, j) => <li key={j}>{h}</li>)}</ul></article>)}
      </section>}

      {activeTab === 'education' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Education &amp; Academic Background</h2>
          </div>
          {!parserOutput?.education?.length ? (
            <EmptyState title="No education entries extracted" description="No formal degree or institution entries were found in the uploaded resume." />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              {parserOutput.education.map((edu, idx) => (
                <div key={idx} style={{ padding: '16px', background: 'var(--bg-page)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}>{edu.degree}</div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--primary)', fontWeight: 500 }}>{edu.institution}</div>
                  {edu.field && <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '4px' }}>Field: {edu.field}</div>}
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                    {[edu.startYear, edu.endYear].filter(Boolean).join(' – ')} {edu.grade ? `• Grade: ${edu.grade}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'integrity' && (
        <ResumeIntegrityTab integrity={integrityOutput} onSwitchToQuestions={() => setActiveTab('questions')} />
      )}

      {activeTab === 'questions' && <QuestionsTab questions={questionsOutput} />}

      {activeTab === 'feedback' && (
        <FeedbackTab runId={id} isTrial={isTrialMode} isHoldActive={Boolean(hold && !run?.securityReview)} onFeedbackSubmitted={fetchRun} />
      )}

      {activeTab === 'execution' && <AgentTraceTab stages={run?.stages || []} />}

      {activeTab === 'finalReport' && (
        <FinalReportTab report={finalReportOutput} runId={id} canExport={canExport} isTrial={isTrialMode} />
      )}

      <ConfirmDialog
        open={confirmReject}
        title="Reject Candidate"
        message={`Are you sure you want to mark ${candidateName} as rejected?`}
        confirmLabel="Reject Candidate"
        onCancel={() => setConfirmReject(false)}
        onConfirm={() => {
          setConfirmReject(false);
          handleShortlistDecision('rejected');
        }}
      />
    </div>
  );

  if (isTrialMode) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-page)' }}>
        <header style={{ background: '#FFFFFF', borderBottom: '1px solid var(--border)', padding: '14px 24px', marginBottom: '24px' }}>
          <div style={{ maxWidth: '1160px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Link to="/demo" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
              TalentFlow AI — Trial Demo Results
            </Link>
            <StatusBadge status="primary" label="Sandbox Environment" />
          </div>
        </header>
        <div style={{ padding: '0 24px 48px' }}>{content}</div>
      </div>
    );
  }

  return content;
}
