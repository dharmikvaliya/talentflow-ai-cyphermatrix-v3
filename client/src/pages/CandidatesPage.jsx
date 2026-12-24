import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { getWorkflowRunsHistory, updateRunReview } from '../services/api';
import { Button, StatusBadge, LoadingState, EmptyState, ErrorState, ConfirmDialog } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function CandidatesPage() {
  const { hasPermission } = useAuth();
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [confirmReject, setConfirmReject] = useState(null);

  const loadRuns = () => {
    setLoading(true);
    getWorkflowRunsHistory()
      .then((res) => { setRuns(res.runs || []); setError(null); })
      .catch((err) => setError(err.message || 'Failed to load candidates.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRuns();
  }, []);

  const executeStageUpdate = async (runId, decision) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const mapDecision = {
        shortlisted: 'approved',
        further_review: 'escalated',
        rejected: 'rejected'
      };
      await updateRunReview(runId, mapDecision[decision] || decision, '');
      setSuccessMsg(`Candidate stage updated to "${decision.replace(/_/g, ' ')}".`);
      loadRuns();
    } catch (err) {
      setError(err.message || 'Failed to update shortlist status.');
    }
  };

  const handleStageUpdate = (runId, decision, candidateName) => {
    if (decision === 'rejected') {
      setConfirmReject({ runId, candidateName });
      return;
    }
    executeStageUpdate(runId, decision);
  };

  const filtered = useMemo(() => {
    const matching = runs.filter((run) => {
      const name = (run.finalReport?.candidateSummary?.name || run.candidateId?.fileName || '').toLowerCase();
      const matchesSearch = !search || name.includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || run.status === statusFilter;
      const matchesStage = stageFilter === 'all' || (run.shortlistStatus || 'new') === stageFilter;
      return matchesSearch && matchesStatus && matchesStage;
    });

    return [...matching].sort((a, b) => {
      if (sortBy === 'score_desc') {
        return (b.finalReport?.scoreAndBreakdown?.totalScore ?? -1) - (a.finalReport?.scoreAndBreakdown?.totalScore ?? -1);
      }
      if (sortBy === 'score_asc') {
        return (a.finalReport?.scoreAndBreakdown?.totalScore ?? 999) - (b.finalReport?.scoreAndBreakdown?.totalScore ?? 999);
      }
      if (sortBy === 'name_asc') {
        const na = (a.finalReport?.candidateSummary?.name || a.candidateId?.fileName || '').toLowerCase();
        const nb = (b.finalReport?.candidateSummary?.name || b.candidateId?.fileName || '').toLowerCase();
        return na.localeCompare(nb);
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [runs, search, statusFilter, stageFilter, sortBy]);

  if (loading) return <LoadingState variant="skeleton" message="Loading candidate pipeline..." />;

  const hasActiveFilters = Boolean(search || statusFilter !== 'all' || stageFilter !== 'all');
  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setStageFilter('all');
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)' }}>Candidates Pipeline</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Search, filter, and review candidate evaluations across recruitment stages.
          </p>
        </div>
        {hasPermission('candidate:upload') && (
          <Link to="/app" className="btn btn-primary" style={{ textDecoration: 'none' }}>
            Analyse New Resume
          </Link>
        )}
      </div>

      {error && <ErrorState message={error} />}
      {successMsg && <div className="alert alert-info" role="status">{successMsg}</div>}

      {/* Search, Filters & Sort */}
      <div className="card" style={{ padding: '14px 16px', marginBottom: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '11px', color: 'var(--text-muted)' }} />
            <input
              type="search"
              className="form-input"
              style={{ paddingLeft: '34px' }}
              placeholder="Search candidate name or filename..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search candidates"
            />
          </div>

          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by analysis status"
          >
            <option value="all">All Analysis Statuses</option>
            <option value="completed">Completed</option>
            <option value="running">Running</option>
            <option value="failed">Failed</option>
          </select>

          <select
            className="form-select"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter by shortlist stage"
          >
            <option value="all">All Shortlist Stages</option>
            <option value="new">New</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="further_review">Further Review</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            className="form-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort candidates"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="score_desc">Sort: Highest Score</option>
            <option value="score_asc">Sort: Lowest Score</option>
            <option value="name_asc">Sort: Name (A–Z)</option>
          </select>
        </div>
        <div style={{ marginTop: '10px', fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Showing <strong>{filtered.length}</strong> of <strong>{runs.length}</strong> evaluations</span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 600, cursor: 'pointer', fontSize: '0.75rem' }}
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching candidates"
          description="Adjust your search filters or upload a new resume to start an evaluation."
          icon={<Users size={20} />}
          action={hasActiveFilters ? <Button variant="outline" size="sm" onClick={resetFilters}>Reset Filters</Button> : null}
        />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Analysis</th>
                  <th>Score</th>
                  <th>Recommendation</th>
                  <th>Integrity</th>
                  <th>Shortlist Stage</th>
                  <th>Last Activity</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((run) => {
                  const name = run.finalReport?.candidateSummary?.name || run.candidateId?.fileName || 'Candidate';
                  const score = run.finalReport?.scoreAndBreakdown?.totalScore;
                  const rec = run.finalReport?.recommendation?.recommendation;
                  const integrity = run.resumeIntegrity?.riskLevel;

                  return (
                    <tr key={run._id}>
                      <td style={{ fontWeight: 600 }}>{name}</td>
                      <td><StatusBadge status={run.status} /></td>
                      <td>{score != null ? <strong>{score}/100</strong> : score === null ? 'Insufficient evidence' : '—'}</td>
                      <td>{rec ? <StatusBadge status={rec} /> : '—'}</td>
                      <td>{integrity ? <StatusBadge status={integrity} /> : '—'}</td>
                      <td>
                        {hasPermission('candidate:shortlist') ? (
                          <select
                            aria-label={`Shortlist status for ${name}`}
                            className="form-select"
                            style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8125rem' }}
                            value={run.shortlistStatus || 'new'}
                            onChange={(e) => handleStageUpdate(run._id, e.target.value, name)}
                          >
                            <option value="new">New</option>
                            <option value="shortlisted" disabled={run.approvalHeld || run.status !== 'completed'}>Shortlisted</option>
                            <option value="further_review">Further Review</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        ) : (
                          <StatusBadge status={run.shortlistStatus || 'new'} />
                        )}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
                        {run.updatedAt ? new Date(run.updatedAt).toLocaleDateString() : '—'}
                      </td>
                      <td>
                        <Link to={`/runs/${run._id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                          Review
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmReject)}
        title="Reject Candidate"
        message={`Are you sure you want to mark "${confirmReject?.candidateName || 'this candidate'}" as rejected?`}
        confirmLabel="Reject Candidate"
        onCancel={() => setConfirmReject(null)}
        onConfirm={() => {
          const target = confirmReject;
          setConfirmReject(null);
          if (target) executeStageUpdate(target.runId, 'rejected');
        }}
      />
    </div>
  );
}
