import React, { useState, useEffect } from 'react';
import { GitCompare } from 'lucide-react';
import { getWorkflowRunsHistory, compareCandidates } from '../services/api';
import { Button, StatusBadge, ErrorState, EmptyState } from '../components/ui';

export default function ComparePage() {
  const [runs, setRuns] = useState([]);
  const [candAId, setCandAId] = useState('');
  const [candBId, setCandBId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    getWorkflowRunsHistory()
      .then((res) => {
        const list = res.runs || [];
        setRuns(list);
        if (list.length >= 2) {
          setCandAId(list[0].candidateId?._id || list[0].candidateId);
          setCandBId(list[1].candidateId?._id || list[1].candidateId);
        }
      })
      .catch(() => {});
  }, []);

  const handleCompare = async () => {
    if (!candAId || !candBId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await compareCandidates(candAId, candBId);
      setResult(res.comparison);
    } catch (err) {
      setError(err.message || 'Could not compare selected candidates.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <GitCompare size={22} color="var(--primary)" /> Candidate Comparison
        </h1>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
          Compare two evaluated candidates side-by-side across skills and experience.
        </p>
      </div>

      {error && <ErrorState message={error} />}

      <div className="card">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="compare-a">Candidate A</label>
            <select
              id="compare-a"
              className="form-select"
              value={candAId}
              onChange={(e) => setCandAId(e.target.value)}
            >
              <option value="">-- Select Candidate A --</option>
              {runs.map((r) => {
                const cId = r.candidateId?._id || r.candidateId;
                const label = r.finalReport?.candidateSummary?.name || r.candidateId?.fileName || cId;
                return <option key={`a-${r._id}`} value={cId}>{label}</option>;
              })}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="compare-b">Candidate B</label>
            <select
              id="compare-b"
              className="form-select"
              value={candBId}
              onChange={(e) => setCandBId(e.target.value)}
            >
              <option value="">-- Select Candidate B --</option>
              {runs.map((r) => {
                const cId = r.candidateId?._id || r.candidateId;
                const label = r.finalReport?.candidateSummary?.name || r.candidateId?.fileName || cId;
                return <option key={`b-${r._id}`} value={cId}>{label}</option>;
              })}
            </select>
          </div>

          <div>
            <Button onClick={handleCompare} disabled={loading || !candAId || !candBId} style={{ width: '100%' }}>
              {loading ? 'Comparing...' : 'Compare Candidates'}
            </Button>
          </div>
        </div>
      </div>

      {!result ? (
        <EmptyState
          title="Select two candidates to compare"
          description="Choose two evaluated candidates above to inspect their skills and role history side-by-side."
          icon={<GitCompare size={20} />}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
          {[result.candidateA, result.candidateB].map((cand, idx) => (
            <div key={cand.id || idx} className="card">
              <div className="card-header">
                <h2 className="card-title">{cand.name}</h2>
                <StatusBadge status="primary" label={`Candidate ${idx === 0 ? 'A' : 'B'}`} />
              </div>
              <div style={{ display: 'flex', gap: '24px', marginBottom: '16px', fontSize: '0.875rem' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Extracted Skills: </span>
                  <strong>{cand.skillsCount}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Experience Roles: </span>
                  <strong>{cand.experienceYears}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {(cand.skills || []).map((s, i) => (
                  <span
                    key={i}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-page)',
                      border: '1px solid var(--border)',
                      fontSize: '0.8125rem',
                      color: 'var(--text-main)'
                    }}
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
