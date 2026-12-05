import React, { useState, useEffect } from 'react';
import { GitCompare } from 'lucide-react';
import { listCandidates, compareCandidates, listVersions, compareVersions } from '../services/api';
import { Button, StatusBadge, ErrorState, EmptyState } from '../components/ui';

export default function ComparePage() {
  const [people, setPeople] = useState([]);
  const [candAId, setCandAId] = useState('');
  const [candBId, setCandBId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    listCandidates().then(({ candidates }) => {
      setPeople(candidates);
      setCandAId(candidates[0]?._id || '');
      setCandBId(candidates[1]?._id || '');
    }).catch(err => setError(err.message));
  }, []);

  const [versions, setVersions] = useState([]);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [revisionResult, setRevisionResult] = useState(null);
  useEffect(() => {
    let active = true;
    setVersions([]); setRevisionResult(null); setResult(null);
    if (candAId) listVersions(candAId).then(({ versions }) => {
      if (!active) return;
      setVersions(versions);
      setFirst(String(versions[1]?.versionNumber || ''));
      setSecond(String(versions[0]?.versionNumber || ''));
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [candAId]);

  useEffect(() => {
    let active = true;
    setRevisionResult(null);
    if (candAId && versions.length >= 2 && first && second && first !== second) {
      compareVersions(candAId, first, second).then(data => { if (active) setRevisionResult(data); })
        .catch(err => { if (active) setError(err.message); });
    }
    return () => { active = false; };
  }, [candAId, versions, first, second]);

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
              {people.map(person => <option key={person._id} value={person._id}>{person.fileName} · {person.candidateCode}</option>)}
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
              {people.map(person => <option key={person._id} value={person._id}>{person.fileName} · {person.candidateCode}</option>)}
            </select>
          </div>

          <div>
            <Button onClick={handleCompare} disabled={loading || !candAId || !candBId || candAId === candBId} style={{ width: '100%' }}>
              {loading ? 'Comparing...' : 'Compare Candidates'}
            </Button>
          </div>
        </div>
      </div>

      {versions.length >= 2 && <section className="card">
        <h2 className="card-title">Compare résumé revisions for Candidate A</h2>
        {[['Earlier', first, setFirst], ['Later', second, setSecond]].map(([label, selected, change]) =>
          <label key={label}>{label} revision
            <select className="form-select" value={selected} onChange={e => change(e.target.value)}>
              {versions.map(v => <option key={v._id} value={v.versionNumber}>v{v.versionNumber} · {v.fileName}</option>)}
            </select>
          </label>)}
        {revisionResult && <div>
          <p>{revisionResult.diff ? <>Roles: {revisionResult.diff.experience.v1TotalRoles} → {revisionResult.diff.experience.v2TotalRoles}.
            Projects: {revisionResult.diff.projects.v1TotalProjects} → {revisionResult.diff.projects.v2TotalProjects}.</> : 'Parsed profiles are unavailable for one or both revisions.'}</p>
          <p>{revisionResult.scoreComparison.reason || ('Score: ' + (revisionResult.scoreComparison.version1Score ?? 'Insufficient evidence') +
            ' → ' + (revisionResult.scoreComparison.version2Score ?? 'Insufficient evidence') + ' · Rubric ' + revisionResult.scoreComparison.rubricVersion)}</p>
        </div>}
      </section>}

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
                  <strong>{cand.skillsCount ?? 'Unavailable'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Professional experience (years): </span>
                  <strong>{cand.experienceYears ?? 'Unavailable'}</strong>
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
