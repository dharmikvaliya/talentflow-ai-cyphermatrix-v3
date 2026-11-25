import React, { useEffect, useState } from 'react';
import { Star, MessageSquarePlus } from 'lucide-react';
import { listFeedbackByRun, submitFeedback } from '../services/api';
import { Button, StatusBadge, EmptyState, ErrorState, LoadingState } from './ui';
import { useAuth } from '../context/AuthContext';

export default function FeedbackTab({ runId, isTrial = false, onFeedbackSubmitted = null }) {
  const { user, hasPermission } = useAuth();
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(!isTrial && Boolean(user));
  const [error, setError] = useState(null);

  const [rating, setRating] = useState(4);
  const [decision, setDecision] = useState('shortlist');
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadFeedback = () => {
    if (isTrial || !user) return;
    setLoading(true);
    listFeedbackByRun(runId)
      .then((res) => { setFeedbacks(res.feedbacks || []); setError(null); })
      .catch((err) => setError(err.message || 'Unable to load recruiter feedback.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFeedback();
  }, [runId, isTrial, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comments.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitFeedback({ runId, rating, decision, comments });
      setComments('');
      loadFeedback();
      if (onFeedbackSubmitted) onFeedbackSubmitted();
    } catch (err) {
      setError(err.message || 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isTrial || !user) {
    return (
      <EmptyState
        title="Team Feedback Unavailable in Trial Mode"
        description="Sign in to an authenticated workspace to submit structured scorecards, shortlist candidates, and collaborate with your hiring team."
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {error && <ErrorState message={error} />}

      {hasPermission('feedback:submit') && (
        <form onSubmit={handleSubmit} className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title">
              <MessageSquarePlus size={17} color="var(--primary)" /> Submit Candidate Scorecard &amp; Feedback
            </h3>
            <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              Submitting as <strong>{user.name}</strong> ({user.role})
            </span>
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
                <option value="shortlist">Shortlist Candidate</option>
                <option value="further_review">Needs Further Review</option>
                <option value="reject">Reject Application</option>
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
              placeholder="Summarize technical strengths, interview observations, and hiring rationale..."
              style={{ minHeight: '100px' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Scorecard'}
            </Button>
          </div>
        </form>
      )}

      {/* Existing Feedback List */}
      <div>
        <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '12px', color: 'var(--text-main)' }}>
          Submitted Team Feedback ({feedbacks.length})
        </h3>
        {loading ? (
          <LoadingState message="Loading team feedback..." />
        ) : feedbacks.length === 0 ? (
          <EmptyState title="No team feedback yet" description="Submit the first structured scorecard above." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {feedbacks.map((fb) => (
              <div key={fb._id} className="card" style={{ marginBottom: 0, padding: '16px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{fb.reviewerName}</span>
                    <StatusBadge status="primary" label={fb.reviewerRole} />
                    <StatusBadge status={fb.decision} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--primary)', fontWeight: 600 }}>
                      <Star size={14} fill="var(--primary)" /> {fb.rating}/5
                    </span>
                    <span>{fb.createdAt ? new Date(fb.createdAt).toLocaleString() : ''}</span>
                  </div>
                </div>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-main)', lineHeight: 1.55, margin: 0 }}>
                  {fb.comments}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
