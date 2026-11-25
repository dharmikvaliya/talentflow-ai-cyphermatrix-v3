import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { GitCompare, ArrowRight, UserCheck, AlertCircle, CheckCircle, Plus, Minus, ArrowLeft } from 'lucide-react';
import { getWorkflowRunsHistory, getCandidateVersions, compareCandidateVersions, compareCandidates } from '../services/api';

export default function ComparePage() {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('versions'); // 'versions' | 'candidates'
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Version Comparison State
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [versions, setVersions] = useState([]);
  const [v1, setV1] = useState(1);
  const [v2, setV2] = useState(2);
  const [versionDiffResult, setVersionDiffResult] = useState(null);

  // Candidate Head-to-Head State
  const [candAId, setCandAId] = useState('');
  const [candBId, setCandBId] = useState('');
  const [candCompareResult, setCandCompareResult] = useState(null);

  useEffect(() => {
    getWorkflowRunsHistory()
      .then(res => {
        setRuns(res.runs || []);
        if (res.runs?.length > 0) {
          const firstCandId = res.runs[0].candidateId?._id || res.runs[0].candidateId;
          setSelectedCandidateId(firstCandId);
          if (res.runs.length > 1) {
            setCandAId(firstCandId);
            setCandBId(res.runs[1].candidateId?._id || res.runs[1].candidateId);
          }
        }
      })
      .catch(err => console.warn('Could not load runs history:', err));
  }, []);

  useEffect(() => {
    if (selectedCandidateId) {
      getCandidateVersions(selectedCandidateId)
        .then(res => {
          setVersions(res.versions || []);
          if (res.versions?.length >= 2) {
            setV1(res.versions[1].versionNumber);
            setV2(res.versions[0].versionNumber);
          }
        })
        .catch(err => console.warn('Could not load versions:', err));
    }
  }, [selectedCandidateId]);

  const handleCompareVersions = async () => {
    if (!selectedCandidateId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await compareCandidateVersions(selectedCandidateId, v1, v2);
      setVersionDiffResult(res);
    } catch (err) {
      setError(err.message || 'Failed to compare candidate versions.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompareCandidates = async () => {
    if (!candAId || !candBId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await compareCandidates(candAId, candBId);
      setCandCompareResult(res.comparison);
    } catch (err) {
      setError(err.message || 'Failed to compare candidates.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
      
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <Link to="/app" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#818cf8', fontSize: '0.875rem', textDecoration: 'none', marginBottom: '0.5rem' }}>
            <ArrowLeft size={16} /> Back to Workspace
          </Link>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <GitCompare color="#6366f1" size={26} /> Evaluation Comparison Lab
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.95rem' }}>
            Compare resume versions across updates or perform head-to-head candidate evaluations.
          </p>
        </div>

        {/* Tab Toggle */}
        <div style={{ display: 'flex', background: '#0f172a', padding: '4px', borderRadius: '8px', border: '1px solid #1e293b' }}>
          <button
            onClick={() => setActiveTab('versions')}
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              border: 'none',
              background: activeTab === 'versions' ? '#6366f1' : 'transparent',
              color: activeTab === 'versions' ? '#fff' : '#94a3b8',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            Version Diff (v1 vs v2)
          </button>
          <button
            onClick={() => setActiveTab('candidates')}
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              border: 'none',
              background: activeTab === 'candidates' ? '#6366f1' : 'transparent',
              color: activeTab === 'candidates' ? '#fff' : '#94a3b8',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            Candidate Comparison
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '1rem', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid #ef4444', color: '#fca5a5', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {/* TAB 1: VERSION DIFF */}
      {activeTab === 'versions' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.2rem', color: '#f8fafc', fontWeight: 600, marginBottom: '1rem' }}>
            Resume Version Comparison
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            Select a candidate with multiple uploaded resume versions to examine newly added skills, dropped skills, and score delta.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '0.5rem' }}>Candidate ID / Name:</label>
              <input
                type="text"
                value={selectedCandidateId}
                onChange={(e) => setSelectedCandidateId(e.target.value)}
                placeholder="Candidate ID..."
                style={{ width: '100%', padding: '10px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '0.5rem' }}>Base Version (v1):</label>
              <input
                type="number"
                value={v1}
                onChange={(e) => setV1(parseInt(e.target.value, 10))}
                style={{ width: '100%', padding: '10px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '0.5rem' }}>Updated Version (v2):</label>
              <input
                type="number"
                value={v2}
                onChange={(e) => setV2(parseInt(e.target.value, 10))}
                style={{ width: '100%', padding: '10px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button
                onClick={handleCompareVersions}
                disabled={loading}
                style={{ width: '100%', padding: '11px', background: '#4f46e5', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
              >
                {loading ? 'Comparing...' : 'Compute Version Diff'}
              </button>
            </div>
          </div>

          {/* Diff Results */}
          {versionDiffResult && (
            <div style={{ marginTop: '2rem', borderTop: '1px solid #1e293b', paddingTop: '1.5rem' }}>
              <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', marginBottom: '1rem' }}>
                Diff Results: Version {versionDiffResult.version1.versionNumber} vs Version {versionDiffResult.version2.versionNumber}
              </h3>

              {versionDiffResult.scoreComparison?.scoreDelta !== null && (
                <div style={{ padding: '1rem', background: '#1e293b', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', gap: '2rem' }}>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>v1 Score:</span>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#f8fafc' }}>{versionDiffResult.scoreComparison.version1Score || 'N/A'}/100</div>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>v2 Score:</span>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#38bdf8' }}>{versionDiffResult.scoreComparison.version2Score || 'N/A'}/100</div>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Score Delta:</span>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: (versionDiffResult.scoreComparison.scoreDelta >= 0 ? '#10b981' : '#ef4444') }}>
                      {versionDiffResult.scoreComparison.scoreDelta >= 0 ? `+${versionDiffResult.scoreComparison.scoreDelta}` : versionDiffResult.scoreComparison.scoreDelta} pts
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
                {/* Added Skills */}
                <div style={{ padding: '1.25rem', background: '#1e293b', borderRadius: '8px', borderLeft: '4px solid #10b981' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#10b981', fontWeight: 600, marginBottom: '0.5rem' }}>
                    <Plus size={16} /> Newly Acquired Skills ({versionDiffResult.diff?.skills?.added?.length || 0})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {(versionDiffResult.diff?.skills?.added || []).map((s, idx) => (
                      <span key={idx} style={{ padding: '3px 8px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.2)', color: '#86efac', fontSize: '0.8rem' }}>
                        +{s}
                      </span>
                    ))}
                    {(versionDiffResult.diff?.skills?.added || []).length === 0 && (
                      <span style={{ color: '#64748b', fontSize: '0.85rem' }}>None</span>
                    )}
                  </div>
                </div>

                {/* Removed Skills */}
                <div style={{ padding: '1.25rem', background: '#1e293b', borderRadius: '8px', borderLeft: '4px solid #ef4444' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#ef4444', fontWeight: 600, marginBottom: '0.5rem' }}>
                    <Minus size={16} /> Removed / Dropped Skills ({versionDiffResult.diff?.skills?.removed?.length || 0})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {(versionDiffResult.diff?.skills?.removed || []).map((s, idx) => (
                      <span key={idx} style={{ padding: '3px 8px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5', fontSize: '0.8rem' }}>
                        -{s}
                      </span>
                    ))}
                    {(versionDiffResult.diff?.skills?.removed || []).length === 0 && (
                      <span style={{ color: '#64748b', fontSize: '0.85rem' }}>None</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CANDIDATE HEAD-TO-HEAD */}
      {activeTab === 'candidates' && (
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.2rem', color: '#f8fafc', fontWeight: 600, marginBottom: '1rem' }}>
            Head-to-Head Candidate Comparison
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            Evaluate two distinct candidates side-by-side to compare qualifications, skill breadth, and verified experience.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '0.5rem' }}>Candidate A ID:</label>
              <input
                type="text"
                value={candAId}
                onChange={(e) => setCandAId(e.target.value)}
                placeholder="Candidate A ID..."
                style={{ width: '100%', padding: '10px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '0.5rem' }}>Candidate B ID:</label>
              <input
                type="text"
                value={candBId}
                onChange={(e) => setCandBId(e.target.value)}
                placeholder="Candidate B ID..."
                style={{ width: '100%', padding: '10px 12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc' }}
              />
            </div>
          </div>

          <button
            onClick={handleCompareCandidates}
            disabled={loading}
            style={{ padding: '12px 24px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
          >
            {loading ? 'Evaluating...' : 'Compare Candidates'}
          </button>

          {/* Head to Head Results */}
          {candCompareResult && (
            <div style={{ marginTop: '2rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
              <div style={{ padding: '1.5rem', background: '#1e293b', borderRadius: '10px' }}>
                <h3 style={{ color: '#38bdf8', fontSize: '1.2rem', marginBottom: '0.5rem' }}>{candCompareResult.candidateA.name}</h3>
                <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Total Skills: {candCompareResult.candidateA.skillsCount}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '1rem' }}>
                  {candCompareResult.candidateA.skills.map((s, i) => (
                    <span key={i} style={{ padding: '3px 8px', borderRadius: '4px', background: '#334155', color: '#cbd5e1', fontSize: '0.8rem' }}>{s}</span>
                  ))}
                </div>
              </div>

              <div style={{ padding: '1.5rem', background: '#1e293b', borderRadius: '10px' }}>
                <h3 style={{ color: '#a855f7', fontSize: '1.2rem', marginBottom: '0.5rem' }}>{candCompareResult.candidateB.name}</h3>
                <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Total Skills: {candCompareResult.candidateB.skillsCount}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '1rem' }}>
                  {candCompareResult.candidateB.skills.map((s, i) => (
                    <span key={i} style={{ padding: '3px 8px', borderRadius: '4px', background: '#334155', color: '#cbd5e1', fontSize: '0.8rem' }}>{s}</span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
