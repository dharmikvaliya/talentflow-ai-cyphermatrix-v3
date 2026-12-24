import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, ArrowRight, Clock, Search } from 'lucide-react';
import { getWorkflowRunsHistory } from '../services/api';
import { Button, StatusBadge, LoadingState, EmptyState, ErrorState } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function HistoryPage() {
  const { hasPermission } = useAuth();
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    getWorkflowRunsHistory()
      .then((res) => { setRuns(res.runs || []); setError(null); })
      .catch((err) => setError(err.message || 'Failed to load runs history.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return runs.filter((r) => {
      const name = (r.finalReport?.candidateSummary?.name || r.candidateId?.fileName || 'Candidate').toLowerCase();
      const matchesSearch = !search || name.includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [runs, search, statusFilter]);

  if (loading) return <LoadingState variant="skeleton" message="Loading runs history..." />;

  const canUpload = hasPermission('candidate:upload');

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)' }}>
            Recruitment Analysis History
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '2px' }}>
            Browse and review past candidate evaluations and generated reports.
          </p>
        </div>
        {canUpload && (
          <Link to="/app" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
            New Analysis
          </Link>
        )}
      </div>

      {error && <ErrorState message={error} />}

      <div className="card" style={{ padding: '14px 16px', marginBottom: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '11px', color: 'var(--text-muted)' }} />
            <input
              type="search"
              className="form-input"
              style={{ paddingLeft: '34px' }}
              placeholder="Search candidate or filename..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search analysis history"
            />
          </div>
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter history by status"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="running">Running</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={runs.length === 0 ? 'No evaluations yet' : 'No matching history entries'}
          description={
            runs.length === 0
              ? 'Upload your first candidate resume to trigger the autonomous workflow.'
              : 'Adjust your search or status filter to view past evaluations.'
          }
          icon={<History size={22} />}
          action={
            runs.length === 0 && canUpload ? (
              <Link to="/app" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                Start New Evaluation
              </Link>
            ) : runs.length > 0 ? (
              <Button variant="outline" size="sm" onClick={() => { setSearch(''); setStatusFilter('all'); }}>
                Reset Filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>Recommendation</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const rec = r.finalReport?.recommendation?.recommendation;
                  const score = r.finalReport?.scoreAndBreakdown?.totalScore;
                  const candidateName = r.finalReport?.candidateSummary?.name || r.candidateId?.fileName || 'Candidate';
                  return (
                    <tr key={r._id}>
                      <td style={{ fontWeight: 600 }}>
                        {candidateName}{r.versionNumber ? ` · v${r.versionNumber}` : ''}
                      </td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td>
                        {score !== undefined ? (
                          <span style={{ fontWeight: 700, color: score >= 70 ? 'var(--success)' : score >= 50 ? 'var(--warning)' : 'var(--danger)' }}>
                            {score == null ? 'Insufficient evidence' : `${score} / 100`}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>—</span>
                        )}
                      </td>
                      <td>
                        {rec ? (
                          <StatusBadge status={rec} />
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>In progress</span>
                        )}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={14} /> {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—'}
                        </span>
                      </td>
                      <td>
                        <Link to={`/runs/${r._id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                          View Report <ArrowRight size={14} />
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
    </div>
  );
}
