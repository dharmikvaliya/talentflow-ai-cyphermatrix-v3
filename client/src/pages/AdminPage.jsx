import React, { useEffect, useState } from 'react';
import {
  listAdminUsers,
  listJobs,
  createAdminUser,
  updateAdminUser,
  approveAdminUser,
  rejectAdminUser,
  getRolesMatrix,
  getAuditLogs,
  listAdminFeedbacks,
  getSystemMonitoring,
  getTrialSettings,
  updateTrialSettings,
  getAvailableProviders,
  updateActiveProvider
} from '../services/api';
import { Button, StatusBadge, MetricCard, LoadingState, ErrorState, EmptyState, ConfirmDialog } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function AdminPage({ section = 'users' }) {
  const { isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [adminFeedbacks, setAdminFeedbacks] = useState([]);
  const [rolesData, setRolesData] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [monitoring, setMonitoring] = useState(null);
  const [trialSettings, setTrialSettings] = useState({ trialProvider: 'mock', trialModel: 'mock-deterministic', maxTrialRunsPerIp: 5 });
  const [providersData, setProvidersData] = useState(null);

  // New user form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('RECRUITER');
  const [confirmAction, setConfirmAction] = useState(null);

  const loadSection = async () => {
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (section === 'users') {
        const [usersRes, jobsRes, fbRes] = await Promise.all([listAdminUsers(), listJobs(), listAdminFeedbacks()]);
        setUsers(usersRes.users || []);
        setJobs(jobsRes.jobs || []);
        setAdminFeedbacks(fbRes.feedbacks || []);
      } else if (section === 'roles') {
        const res = await getRolesMatrix();
        setRolesData(res);
      } else if (section === 'audit-logs') {
        const [logsRes, fbRes] = await Promise.all([getAuditLogs(), listAdminFeedbacks()]);
        setAuditLogs(logsRes.logs || []);
        setAdminFeedbacks(fbRes.feedbacks || []);
      } else if (section === 'monitoring') {
        const res = await getSystemMonitoring();
        setMonitoring(res.monitoring);
      } else if (section === 'trial') {
        const res = await getTrialSettings();
        setTrialSettings(res.trialSettings);
      } else if (section === 'providers') {
        const res = await getAvailableProviders();
        setProvidersData(res);
      }
    } catch (err) {
      setError(err.message || 'Failed to load admin resource.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadSection();
    else setLoading(false);
  }, [section, isAdmin]);

  if (!isAdmin) {
    return <ErrorState message="Access denied: Administrator privileges are required to view this page." />;
  }

  if (loading) return <LoadingState variant="skeleton" message="Loading administration panel..." />;

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    try {
      await createAdminUser({ name: newName, email: newEmail, password: newPassword, role: newRole });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setSuccessMsg('User created successfully.');
      loadSection();
    } catch (err) {
      setError(err.message || 'Failed to create user.');
    }
  };

  const handleUpdateUser = async (id, updates) => {
    try {
      await updateAdminUser(id, updates);
      setSuccessMsg('User updated.');
      loadSection();
    } catch (err) {
      setError(err.message || 'Failed to update user.');
    }
  };

  const handleApproveUser = async (id) => {
    setError(null);
    try {
      await approveAdminUser(id);
      setSuccessMsg('Registration approved. The user can now sign in.');
      loadSection();
    } catch (err) {
      setError(err.message || 'Failed to approve registration.');
    }
  };

  const handleRejectUser = async (id) => {
    setError(null);
    try {
      await rejectAdminUser(id);
      setSuccessMsg('Registration rejected.');
      loadSection();
    } catch (err) {
      setError(err.message || 'Failed to reject registration.');
    }
  };

  const handleSaveTrial = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await updateTrialSettings(trialSettings);
      setSuccessMsg('Trial settings saved.');
    } catch (err) {
      setError(err.message || 'Failed to update trial settings.');
    }
  };

  const handleSelectProvider = async (providerId, model) => {
    setError(null);
    try {
      await updateActiveProvider(providerId, model);
      setSuccessMsg(`Active provider switched to ${providerId.toUpperCase()}.`);
      loadSection();
    } catch (err) {
      setError(err.message || 'Failed to switch provider.');
    }
  };

  return (
    <div>
      {error && <ErrorState message={error} />}
      {successMsg && (
        <div className="alert alert-info" role="status">
          {successMsg}
        </div>
      )}

      {/* USER MANAGEMENT */}
      {section === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>User Management</h1>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Create, assign roles, and activate or deactivate organization accounts.</p>
          </div>

          {(() => {
            const pendingUsers = users.filter((u) => u.approvalStatus === 'PENDING');
            if (pendingUsers.length === 0) return null;
            return (
              <div className="card" style={{ marginBottom: 0, borderColor: 'var(--primary)' }}>
                <div className="card-header">
                  <h2 className="card-title">Pending Registration Approvals</h2>
                  <StatusBadge status="warning" label={`${pendingUsers.length} Pending`} />
                </div>
                <div className="table-responsive">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Requested Role</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingUsers.map((u) => (
                        <tr key={u.id}>
                          <td style={{ fontWeight: 600 }}>{u.name}</td>
                          <td>{u.email}</td>
                          <td><StatusBadge status="primary" label={u.role} /></td>
                          <td style={{ display: 'flex', gap: '8px' }}>
                            <Button size="sm" onClick={() => handleApproveUser(u.id)}>
                              Approve
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setConfirmAction({ type: 'reject', user: u })}>
                              Reject
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          <form onSubmit={handleCreateUser} className="card" style={{ marginBottom: 0 }}>
            <div className="card-header"><h2 className="card-title">Add Organization User</h2></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <input className="form-input" placeholder="Full Name" required value={newName} onChange={(e) => setNewName(e.target.value)} />
              <input className="form-input" type="email" placeholder="Work Email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              <input className="form-input" type="password" placeholder="Temp Password (min 6)" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              <select className="form-select" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                <option value="RECRUITER">RECRUITER</option>
                <option value="HIRING_MANAGER">HIRING_MANAGER</option>
                <option value="REVIEWER">REVIEWER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <Button type="submit">Create User</Button>
            </div>
          </form>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Assigned Jobs</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const needsJobAssignment = u.role === 'HIRING_MANAGER' || u.role === 'REVIEWER';
                    const assignedIds = Array.isArray(u.assignedJobIds) ? u.assignedJobIds : [];
                    const toggleJob = (jobId) => {
                      const next = assignedIds.includes(jobId)
                        ? assignedIds.filter((id) => id !== jobId)
                        : [...assignedIds, jobId];
                      handleUpdateUser(u.id, { assignedJobIds: next });
                    };
                    return (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 600 }}>{u.name}</td>
                      <td>{u.email}</td>
                      <td>
                        <select
                          aria-label={`Role for ${u.email}`}
                          className="form-select"
                          style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8125rem' }}
                          value={u.role}
                          onChange={(e) => handleUpdateUser(u.id, { role: e.target.value })}
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="RECRUITER">RECRUITER</option>
                          <option value="HIRING_MANAGER">HIRING_MANAGER</option>
                          <option value="REVIEWER">REVIEWER</option>
                        </select>
                      </td>
                      <td>
                        {!needsJobAssignment ? (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>All org jobs</span>
                        ) : jobs.length === 0 ? (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No jobs yet</span>
                        ) : (
                          <details style={{ maxWidth: '230px' }}>
                            <summary style={{ fontSize: '0.75rem', color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}>
                              {assignedIds.length === 0 ? 'All org jobs (default)' : `${assignedIds.length} job(s) assigned`}
                            </summary>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px', padding: '6px', background: 'var(--bg-page)', borderRadius: '6px', border: '1px solid var(--border)' }}>
                              {jobs.map((job) => (
                                <label
                                  key={job._id}
                                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', cursor: 'pointer' }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={assignedIds.includes(job._id)}
                                    onChange={() => toggleJob(job._id)}
                                  />
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{job.title}</span>
                                </label>
                              ))}
                              {assignedIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateUser(u.id, { assignedJobIds: [] })}
                                  style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.72rem', textAlign: 'left', cursor: 'pointer', padding: '2px 0' }}
                                >
                                  Reset to all org jobs
                                </button>
                              )}
                            </div>
                          </details>
                        )}
                      </td>
                      <td>
                        <StatusBadge
                          status={
                            u.approvalStatus === 'PENDING'
                              ? 'warning'
                              : u.approvalStatus === 'REJECTED'
                                ? 'closed'
                                : u.isActive
                                  ? 'active'
                                  : 'closed'
                          }
                          label={
                            u.approvalStatus === 'PENDING'
                              ? 'Pending Approval'
                              : u.approvalStatus === 'REJECTED'
                                ? 'Rejected'
                                : u.isActive
                                  ? 'Active'
                                  : 'Inactive'
                          }
                        />
                      </td>
                      <td style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {u.approvalStatus === 'PENDING' ? (
                          <>
                            <Button size="sm" onClick={() => handleApproveUser(u.id)}>
                              Approve
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setConfirmAction({ type: 'reject', user: u })}>
                              Reject
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (u.isActive) {
                                setConfirmAction({ type: 'deactivate', user: u });
                              } else {
                                handleUpdateUser(u.id, { isActive: true });
                              }
                            }}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 0 }}>
            <div className="card-header" style={{ padding: '16px 20px', marginBottom: 0 }}>
              <h2 className="card-title">Submitted Team Reviews (Recruiter / Tech Reviewer / HR)</h2>
              <StatusBadge status="primary" label={`${adminFeedbacks.length} Reviews`} />
            </div>
            {adminFeedbacks.length === 0 ? (
              <div style={{ padding: '16px 20px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                No team reviews submitted yet.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Reviewer</th>
                      <th>Role &amp; Stage</th>
                      <th>Rating</th>
                      <th>Decision</th>
                      <th>Run ID</th>
                      <th>Comments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminFeedbacks.map((fb) => (
                      <tr key={fb._id}>
                        <td style={{ fontWeight: 600 }}>{fb.reviewerName}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <StatusBadge status="primary" label={fb.reviewerRole} />
                            {fb.reviewStage && <StatusBadge status="info" label={fb.reviewStage} />}
                          </div>
                        </td>
                        <td style={{ fontWeight: 600 }}>{fb.rating}/5</td>
                        <td><StatusBadge status={fb.decision} /></td>
                        <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{fb.runId ? fb.runId.slice(-6) : '—'}</td>
                        <td style={{ maxWidth: '280px', fontSize: '0.8125rem' }}>{fb.comments}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ROLES & PERMISSIONS */}
      {section === 'roles' && rolesData && (
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '16px' }}>Roles &amp; Permissions Matrix</h1>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
            {rolesData.roles.map((role) => (
              <div key={role} className="card" style={{ marginBottom: 0 }}>
                <div className="card-header">
                  <h2 className="card-title">{role}</h2>
                  <StatusBadge status="primary" label={`${(rolesData.matrix[role] || []).length} perms`} />
                </div>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                  {(rolesData.matrix[role] || []).map((perm) => (
                    <li key={perm}><code>{perm}</code></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LLM PROVIDERS */}
      {section === 'providers' && providersData && (
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '16px' }}>LLM Provider Configuration</h1>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
            {(providersData.providers || []).map((p) => {
              const isActive = providersData.activeProvider === p.id;
              return (
                <div key={p.id} className="card" style={{ marginBottom: 0, borderColor: isActive ? 'var(--primary)' : 'var(--border)' }}>
                  <div className="card-header">
                    <h2 className="card-title">{p.name}</h2>
                    {isActive && <StatusBadge status="success" label="Active" />}
                  </div>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                    Default Model: <code>{p.defaultModel}</code><br />
                    API Key Configured: <strong>{p.hasKey ? 'Yes' : 'No'}</strong>
                  </p>
                  <Button
                    variant={isActive ? 'outline' : 'primary'}
                    size="sm"
                    disabled={isActive || !p.hasKey}
                    onClick={() => handleSelectProvider(p.id, p.defaultModel)}
                  >
                    {isActive ? 'Currently Active' : 'Activate Provider'}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TRIAL SETTINGS */}
      {section === 'trial' && (
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '16px' }}>Controlled Trial Settings</h1>
          <form onSubmit={handleSaveTrial} className="card" style={{ maxWidth: '520px' }}>
            <div className="form-group">
              <label className="form-label">Trial Backend Provider</label>
              <select
                className="form-select"
                value={trialSettings.trialProvider}
                onChange={(e) => setTrialSettings({ ...trialSettings, trialProvider: e.target.value })}
              >
                <option value="mock">Mock Deterministic Engine (Recommended)</option>
                <option value="openai">OpenAI</option>
                <option value="groq">Groq</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Max Trial Analyses per IP (24h)</label>
              <input
                type="number"
                min={1}
                max={100}
                className="form-input"
                value={trialSettings.maxTrialRunsPerIp}
                onChange={(e) => setTrialSettings({ ...trialSettings, maxTrialRunsPerIp: Number(e.target.value) })}
              />
            </div>
            <Button type="submit">Save Trial Settings</Button>
          </form>
        </div>
      )}

      {/* SYSTEM MONITORING */}
      {section === 'monitoring' && monitoring && (
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '16px' }}>System Monitoring</h1>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px' }}>
            <MetricCard label="Database Status" value={monitoring.databaseConnected ? 'Connected' : 'In-Memory'} helper={monitoring.databaseName} />
            <MetricCard label="Active Provider" value={monitoring.activeProvider?.toUpperCase()} helper={monitoring.activeModel} />
            <MetricCard label="Total Runs" value={monitoring.runs?.totalRuns || 0} helper={`${monitoring.runs?.completedRuns || 0} completed • ${monitoring.runs?.failedRuns || 0} failed`} />
            <MetricCard label="Trial Sandbox Runs" value={monitoring.runs?.trialRuns || 0} helper="Public demo evaluations" />
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {section === 'audit-logs' && (
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '16px' }}>Audit Logs</h1>
          {auditLogs.length === 0 ? (
            <EmptyState title="No audit events recorded yet" description="Sensitive user, job, feedback, and admin actions appear here." />
          ) : (
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="table-responsive">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Actor</th>
                      <th>Role</th>
                      <th>Action</th>
                      <th>Resource</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log, i) => (
                      <tr key={log._id || i}>
                        <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                          {log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}
                        </td>
                        <td>{log.actorEmail}</td>
                        <td><StatusBadge status="primary" label={log.actorRole} /></td>
                        <td style={{ fontWeight: 600 }}>{log.action}</td>
                        <td style={{ color: 'var(--text-muted)' }}>{log.resourceType} {log.resourceId ? `(${log.resourceId.slice(-6)})` : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'reject' ? 'Reject Registration' : 'Deactivate User'}
        message={
          confirmAction?.type === 'reject'
            ? `Reject registration for ${confirmAction?.user?.name} (${confirmAction?.user?.email})? They will not be able to sign in.`
            : `Deactivate ${confirmAction?.user?.name} (${confirmAction?.user?.email})? They will lose access until reactivated.`
        }
        confirmLabel={confirmAction?.type === 'reject' ? 'Reject User' : 'Deactivate'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const act = confirmAction;
          setConfirmAction(null);
          if (!act) return;
          if (act.type === 'reject') handleRejectUser(act.user.id);
          else handleUpdateUser(act.user.id, { isActive: false });
        }}
      />
    </div>
  );
}
