import React, { useEffect, useState } from 'react';
import { Star, MessageSquarePlus, CheckCircle2, Clock, Pencil, ShieldAlert } from 'lucide-react';
import { listFeedbackByRun, submitFeedback, updateFeedback } from '../services/api';
import { Button, StatusBadge, EmptyState, ErrorState, LoadingState } from './ui';
import { useAuth } from '../context/AuthContext';

const ROLE_FORM_CONFIG = {
  REVIEWER: {
    title: 'Technical Evaluation Scorecard (Reviewer)',
    subtitle: 'Evaluate technical depth, architecture, problem-solving, and project/GitHub evidence.',
    criteria: [
      { key: 'technicalDepth', label: 'Technical Skills & Architecture' },
      { key: 'codeQuality', label: 'Code & Project Depth' },
      { key: 'problemSolving', label: 'Problem Solving' }
    ],
    decisions: [
      { value: 'shortlist', label: 'Technical Pass (Recommend Next Round)' },
      { value: 'further_review', label: 'Needs Deeper Technical Probe' },
      { value: 'reject', label: 'Technical Reject' }
    ],
    placeholder: 'Note technical strengths, code/architecture depth, GitHub verification observations, and technical gaps...'
  },
  HIRING_MANAGER: {
    title: 'HR & Overall Fit Evaluation (Hiring Manager)',
    subtitle: 'Evaluate communication, culture fit, career alignment, and overall hiring readiness (non-technical).',
    criteria: [
      { key: 'communicationFit', label: 'Communication & Culture Fit' },
      { key: 'roleAlignment', label: 'Role & Experience Alignment' },
      { key: 'overallReadiness', label: 'Overall Hiring Readiness' }
    ],
    decisions: [
      { value: 'shortlist', label: 'Approve / Shortlist for Next Round' },
      { value: 'further_review', label: 'Hold / Needs Further Review' },
      { value: 'reject', label: 'Reject Application' }
    ],
    placeholder: 'Summarize communication clarity, culture fit, role expectations, availability, and overall HR decision...'
  },
  DEFAULT: {
    title: 'Recruiter Screening & Evaluation',
    subtitle: 'Record initial screening notes, role fit, and shortlist recommendation.',
    criteria: [
      { key: 'skillMatch', label: 'JD Requirement Fit' },
      { key: 'experienceFit', label: 'Experience Relevance' },
      { key: 'communication', label: 'Initial Screening Impression' }
    ],
    decisions: [
      { value: 'shortlist', label: 'Shortlist Candidate' },
      { value: 'further_review', label: 'Needs Further Review' },
      { value: 'reject', label: 'Reject Application' }
    ],
    placeholder: 'Summarize screening findings, resume consistency, and hiring rationale...'
  }
};

function getFormConfig(role) {
  return ROLE_FORM_CONFIG[role] || ROLE_FORM_CONFIG.DEFAULT;
}

export default function FeedbackTab({ runId, isTrial = false, isHoldActive = false, onFeedbackSubmitted = null }) {
  const { user, hasPermission } = useAuth();
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(!isTrial && Boolean(user));
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const formConfig = getFormConfig(user?.role);
  const defaultCriteria = () =>
    Object.fromEntries(formConfig.criteria.map((c) => [c.key, 4]));

  const [editingId, setEditingId] = useState(null);
  const [rating, setRating] = useState(4);
  const [decision, setDecision] = useState(isHoldActive ? 'further_review' : 'shortlist');
  const [comments, setComments] = useState('');
  const [criteriaRatings, setCriteriaRatings] = useState(defaultCriteria);
  const [submitting, setSubmitting] = useState(false);

  const loadFeedback = () => {
    if (isTrial || !user) return;
    setLoading(true);
    listFeedbackByRun(runId)
      .then((res) => { setFeedbacks(res.feedbacks || []); setError(null); })
      .catch((err) => setError(err.message || 'Unable to load team reviews.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFeedback();
  }, [runId, isTrial, user]);

  useEffect(() => {
    setCriteriaRatings(defaultCriteria());
    if (isHoldActive && decision === 'shortlist' && hasPermission('candidate:shortlist')) {
      setDecision('further_review');
    }
  }, [user?.role, isHoldActive]);

  const resetForm = () => {
    setEditingId(null);
    setRating(4);
    setDecision(isHoldActive && hasPermission('candidate:shortlist') ? 'further_review' : 'shortlist');
    setComments('');
    setCriteriaRatings(defaultCriteria());
  };

  const handleStartEdit = (fb) => {
    setEditingId(fb._id);
    setRating(fb.rating || 4);
    setDecision(fb.decision || 'further_review');
    setComments(fb.comments || '');
    setCriteriaRatings(fb.criteriaRatings || defaultCriteria());
    setError(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comments.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (editingId) {
        await updateFeedback(editingId, { rating, decision, comments, criteriaRatings });
        setSuccessMsg('Review updated successfully.');
      } else {
        await submitFeedback({ runId, rating, decision, comments, criteriaRatings });
        setSuccessMsg('Review submitted successfully.');
      }
      resetForm();
      loadFeedback();
      if (onFeedbackSubmitted) onFeedbackSubmitted();
    } catch (err) {
      setError(err.message || 'Failed to save review.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isTrial || !user) {
    return (
      <EmptyState
        title="Team Reviews Unavailable in Trial Mode"
        description="Sign in to an authenticated workspace to submit technical/HR scorecards, shortlist candidates, and collaborate with your hiring team."
      />
    );
  }

  // 3-Stage Review Progress Tracker
  const recruiterReview = feedbacks.find((f) => f.reviewerRole === 'RECRUITER' || f.reviewerRole === 'ADMIN');
  const techReview = feedbacks.find((f) => f.reviewerRole === 'REVIEWER');
  const hrReview = feedbacks.find((f) => f.reviewerRole === 'HIRING_MANAGER');
  const stages = [
    { key: 'recruiter', label: '1. Recruiter Screen', role: 'RECRUITER', item: recruiterReview },
    { key: 'tech', label: '2. Technical Review', role: 'REVIEWER', item: techReview },
    { key: 'hr', label: '3. HR Overall Review', role: 'HIRING_MANAGER', item: hrReview }
  ];
  const completedCount = stages.filter((s) => Boolean(s.item)).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {error && <ErrorState message={error} />}
      {successMsg && <div className="alert alert-info" role="status">{successMsg}</div>}

      {/* 3-Stage Review Progress Tracker */}
      <div className="card" style={{ marginBottom: 0 }}>
        <div className="card-header">
          <h3 className="card-title">Multi-Stage Review Progress</h3>
          <StatusBadge
            status={completedCount === 3 ? 'success' : completedCount > 0 ? 'primary' : 'warning'}
            label={`${completedCount} / 3 Reviews Submitted`}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
          {stages.map((st) => (
            <div
              key={st.key}
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                border: `1px solid ${st.item ? 'var(--primary)' : 'var(--border)'}`,
                background: st.item ? '#F3F0FF' : 'var(--bg-page)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '4px' }}>
                <span style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--text-main)' }}>{st.label}</span>
                {st.item ? <CheckCircle2 size={15} color="var(--primary)" /> : <Clock size={15} color="var(--text-muted)" />}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {st.item ? (
                  <>
                    By <strong>{st.item.reviewerName}</strong> · {st.item.rating}/5 ({st.item.decision})
                  </>
                ) : (
                  `Pending (${st.role})`
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {hasPermission('feedback:submit') && (
        <form onSubmit={handleSubmit} className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <MessageSquarePlus size={17} color="var(--primary)" /> {editingId ? `Edit: ${formConfig.title}` : formConfig.title}
              </h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '4px' }}>{formConfig.subtitle}</p>
            </div>
            <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              Submitting as <strong>{user.name}</strong> ({user.role})
            </span>
          </div>

          {isHoldActive && (
            <div className="alert alert-warning" style={{ marginBottom: '16px' }}>
              <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span style={{ fontSize: '0.8125rem' }}>
                <strong>Security Hold Active:</strong> Shortlisting is locked until an Admin clears the security hold above. You can still submit <strong>Needs Further Review</strong> or <strong>Reject</strong> feedback.
              </span>
            </div>
          )}

          {/* Role-specific criteria ratings */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '16px' }}>
            {formConfig.criteria.map((c) => (
              <div key={c.key} style={{ padding: '10px 12px', background: 'var(--bg-page)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <label className="form-label" htmlFor={`crit-${c.key}`} style={{ fontSize: '0.75rem' }}>{c.label}</label>
                <select
                  id={`crit-${c.key}`}
                  className="form-select"
                  value={criteriaRatings[c.key] ?? 4}
                  onChange={(e) => setCriteriaRatings((prev) => ({ ...prev, [c.key]: Number(e.target.value) }))}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} / 5</option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
            <div>
              <label className="form-label">Overall Rating (1–5)</label>
              <div style={{ display: 'flex', gap: '6px', paddingTop: '4px' }}>
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRating(num)}
                    aria-label={`Rate ${num} out of 5`}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '2px',
                      color: num <= rating ? 'var(--primary)' : 'var(--border-strong)'
                    }}
                  >
                    <Star size={22} fill={num <= rating ? 'var(--primary)' : 'none'} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="fb-decision">Recommendation Decision</label>
              <select
                id="fb-decision"
                className="form-select"
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
              >
                {formConfig.decisions.map((d) => (
                  <option
                    key={d.value}
                    value={d.value}
                    disabled={isHoldActive && hasPermission('candidate:shortlist') && d.value === 'shortlist'}
                  >
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="fb-comments">Written Evaluation Comments *</label>
            <textarea
              id="fb-comments"
              className="form-textarea"
              required
              minLength={3}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder={formConfig.placeholder}
              style={{ minHeight: '100px' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            {editingId && (
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel Edit
              </Button>
            )}
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : editingId ? 'Update Review' : 'Submit Review'}
            </Button>
          </div>
        </form>
      )}

      {/* Existing Feedback List */}
      <div>
        <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '12px', color: 'var(--text-main)' }}>
          Submitted Team Reviews ({feedbacks.length})
        </h3>
        {loading ? (
          <LoadingState message="Loading team reviews..." />
        ) : feedbacks.length === 0 ? (
          <EmptyState title="No team reviews yet" description="Submit the first structured review above." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {feedbacks.map((fb) => {
              const canEdit = fb.reviewerId === user.id || user.role === 'ADMIN';
              const criteriaEntries = fb.criteriaRatings && typeof fb.criteriaRatings === 'object'
                ? Object.entries(fb.criteriaRatings)
                : [];
              return (
                <div key={fb._id} className="card" style={{ marginBottom: 0, padding: '16px 20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{fb.reviewerName}</span>
                      <StatusBadge status="primary" label={fb.reviewerRole} />
                      <StatusBadge status={fb.decision} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--primary)', fontWeight: 600 }}>
                        <Star size={14} fill="var(--primary)" /> {fb.rating}/5
                      </span>
                      <span>{fb.updatedAt && fb.updatedAt !== fb.createdAt ? `Edited ${new Date(fb.updatedAt).toLocaleString()}` : fb.createdAt ? new Date(fb.createdAt).toLocaleString() : ''}</span>
                      {canEdit && (
                        <Button type="button" variant="outline" size="sm" onClick={() => handleStartEdit(fb)}>
                          <Pencil size={13} /> Edit
                        </Button>
                      )}
                    </div>
                  </div>
                  {criteriaEntries.length > 0 && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      {criteriaEntries.map(([k, v]) => (
                        <span
                          key={k}
                          style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: '999px', background: 'var(--bg-page)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
                        >
                          {k}: <strong>{v}/5</strong>
                        </span>
                      ))}
                    </div>
                  )}
                  <p style={{ fontSize: '0.875rem', color: 'var(--text-main)', lineHeight: 1.55, margin: 0 }}>
                    {fb.comments}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
