import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Users, CheckCircle2, Clock, ArrowRight, FilePlus2 } from 'lucide-react';
import { getWorkflowRunsHistory, listJobs } from '../services/api';
import { MetricCard, StatusBadge, Button, LoadingState, EmptyState } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function OverviewPage() {
  const { user, hasPermission } = useAuth();
  const [runs, setRuns] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getWorkflowRunsHistory().catch(() => ({ runs: [] })),
      listJobs().catch(() => ({ jobs: [] }))
    ]).then(([runsRes, jobsRes]) => {
      setRuns(runsRes.runs || []);
      setJobs(jobsRes.jobs || []);
      setLoading(false);
    });
  }, []);

  if (loading) return <LoadingState variant="skeleton" message="Loading workspace overview..." />;

  const completedRuns = runs.filter((r) => r.status === 'completed');
  const shortlistedCount = runs.filter((r) => r.shortlistStatus === 'shortlisted').length;
  const openJobsCount = jobs.filter((j) => j.status === 'open').length;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)' }}>
            Welcome back, {user?.name}
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Real-time summary of your organization&apos;s active jobs and candidate evaluations.
          </p>
        </div>

        {hasPermission('candidate:upload') && (
          <Link to="/app" className="btn btn-primary" style={{ textDecoration: 'none' }}>
            <FilePlus2 size={16} /> Analyse Resume
          </Link>
        )}
      </div>

      {/* Real Measured Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <MetricCard
          label="Open Jobs"
          value={openJobsCount}
          helper={`${jobs.length} total accessible jobs`}
          icon={<Briefcase size={18} />}
        />
        <MetricCard
          label="Total Evaluations"
          value={runs.length}
          helper={`${completedRuns.length} completed analyses`}
          icon={<Users size={18} />}
        />
        <MetricCard
          label="Shortlisted Candidates"
          value={shortlistedCount}
          helper="Marked shortlist by reviewers"
          icon={<CheckCircle2 size={18} />}
          accent="var(--success)"
        />
        <MetricCard
          label="In Progress / Pending"
          value={runs.filter((r) => r.status === 'running' || r.status === 'pending').length}
          helper="Active pipeline runs"
          icon={<Clock size={18} />}
        />
      </div>

      {/* Recent Candidate Evaluations */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Recent Candidate Evaluations</h2>
          <Link to="/app/candidates" style={{ fontSize: '0.8125rem', fontWeight: 600 }}>
            View All Candidates <ArrowRight size={13} style={{ verticalAlign: 'middle' }} />
          </Link>
        </div>

        {runs.length === 0 ? (
          <EmptyState
            title="No evaluations yet"
            description="Upload a candidate resume and job description to run your first structured evaluation."
            action={
              hasPermission('candidate:upload') ? (
                <Link to="/app" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                  Analyse Resume
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Analysis Status</th>
                  <th>Score</th>
                  <th>Stage / Shortlist</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {runs.slice(0, 8).map((run) => {
                  const candName = run.finalReport?.candidateSummary?.name || run.candidateId?.fileName || 'Candidate';
                  const score = run.finalReport?.scoreAndBreakdown?.totalScore;
                  return (
                    <tr key={run._id}>
                      <td style={{ fontWeight: 600 }}>{candName}</td>
                      <td><StatusBadge status={run.status} /></td>
                      <td>{score != null ? <strong>{score}/100</strong> : score === null ? 'Insufficient evidence' : '—'}</td>
                      <td><StatusBadge status={run.shortlistStatus || 'new'} /></td>
                      <td style={{ color: 'var(--text-muted)' }}>
                        {run.createdAt ? new Date(run.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td>
                        <Link to={`/runs/${run._id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                          Open
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
