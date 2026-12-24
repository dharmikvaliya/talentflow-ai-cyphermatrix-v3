import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Plus, MapPin, Building2, Search } from 'lucide-react';
import { listJobs, createJob, updateJob } from '../services/api';
import { Button, StatusBadge, LoadingState, EmptyState, ErrorState } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function JobsPage() {
  const { hasPermission } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [location, setLocation] = useState('Remote / Hybrid');
  const [employmentType, setEmploymentType] = useState('Full-time');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    listJobs()
      .then((res) => { setJobs(res.jobs || []); setError(null); })
      .catch((err) => setError(err.message || 'Failed to load jobs.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await createJob({ title, department, location, employmentType, description });
      setTitle('');
      setDescription('');
      setShowCreate(false);
      setSuccessMsg('Job requisition created successfully.');
      load();
    } catch (err) {
      setError(err.message || 'Failed to create job.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (jobId, newStatus) => {
    setError(null);
    setSuccessMsg(null);
    try {
      await updateJob(jobId, { status: newStatus });
      setSuccessMsg(`Job status updated to "${newStatus}".`);
      load();
    } catch (err) {
      setError(err.message || 'Failed to update job status.');
    }
  };

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      const text = `${j.title || ''} ${j.department || ''} ${j.location || ''}`.toLowerCase();
      const matchesSearch = !search || text.includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || j.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [jobs, search, statusFilter]);

  if (loading) return <LoadingState variant="skeleton" message="Loading job requisitions..." />;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)' }}>Jobs</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Manage open requisitions and link candidate evaluations to specific roles.
          </p>
        </div>

        {hasPermission('job:create') && (
          <Button onClick={() => setShowCreate((p) => !p)}>
            <Plus size={16} /> {showCreate ? 'Cancel' : 'Create Job'}
          </Button>
        )}
      </div>

      {error && <ErrorState message={error} />}
      {successMsg && <div className="alert alert-info" role="status">{successMsg}</div>}

      {jobs.length > 0 && (
        <div className="card" style={{ padding: '14px 16px', marginBottom: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: '12px', top: '11px', color: 'var(--text-muted)' }} />
              <input
                type="search"
                className="form-input"
                style={{ paddingLeft: '34px' }}
                placeholder="Search title, department, location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search jobs"
              />
            </div>
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter jobs by status"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="card">
          <div className="card-header">
            <h2 className="card-title">New Job Requisition</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="job-title">Job Title *</label>
              <input id="job-title" className="form-input" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Senior Backend Engineer" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="job-dept">Department</label>
              <input id="job-dept" className="form-input" value={department} onChange={(e) => setDepartment(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="job-loc">Location</label>
              <input id="job-loc" className="form-input" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="job-type">Employment Type</label>
              <select id="job-type" className="form-select" value={employmentType} onChange={(e) => setEmploymentType(e.target.value)}>
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="job-desc">Job Description &amp; Requirements *</label>
            <textarea
              id="job-desc"
              className="form-textarea"
              required
              minLength={20}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="List required skills, preferred qualifications, and responsibilities..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Job'}</Button>
          </div>
        </form>
      )}

      {filteredJobs.length === 0 ? (
        <EmptyState
          title={jobs.length === 0 ? 'No job requisitions found' : 'No matching job requisitions'}
          description={jobs.length === 0 ? 'Create a job requisition so recruiters can select it during the resume analysis workflow.' : 'Adjust your search or status filter.'}
          icon={<Briefcase size={20} />}
          action={jobs.length > 0 ? <Button variant="outline" size="sm" onClick={() => { setSearch(''); setStatusFilter('all'); }}>Reset Filters</Button> : null}
        />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Role Title</th>
                  <th>Department</th>
                  <th>Location</th>
                  <th>Type</th>
                  <th>Status</th>
                  {hasPermission('job:edit') && <th>Manage</th>}
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => (
                  <tr key={job._id}>
                    <td style={{ fontWeight: 600 }}>{job.title}</td>
                    <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--text-muted)' }}><Building2 size={14} /> {job.department}</span></td>
                    <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--text-muted)' }}><MapPin size={14} /> {job.location}</span></td>
                    <td>{job.employmentType}</td>
                    <td><StatusBadge status={job.status} /></td>
                    {hasPermission('job:edit') && (
                      <td>
                        <select
                          aria-label={`Change status for ${job.title}`}
                          className="form-select"
                          style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8125rem' }}
                          value={job.status}
                          onChange={(e) => handleStatusChange(job._id, e.target.value)}
                        >
                          <option value="open">Open</option>
                          <option value="paused">Paused</option>
                          <option value="closed">Closed</option>
                        </select>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
