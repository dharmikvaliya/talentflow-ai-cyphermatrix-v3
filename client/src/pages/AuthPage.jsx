import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, ErrorState } from '../components/ui';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState(initialMode); // 'login' | 'register' | 'bootstrap'

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('RECRUITER');
  const [organizationId, setOrganizationId] = useState('org_default');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const { login, register, bootstrapAdmin } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email, password);
        navigate('/app');
      } else if (mode === 'register') {
        const res = await register({ name, email, password, role, organizationId });
        if (res?.pendingApproval) {
          setMode('login');
          setPassword('');
          setNotice(res.message || 'Registration submitted. An administrator must approve your account before you can sign in.');
        } else {
          navigate('/app');
        }
      } else {
        await bootstrapAdmin({ name, email, password, organizationId, bootstrapSecret });
        navigate('/app');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(180deg, #F3F0FF 0%, #F8FAFC 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '24px'
      }}
    >
      <div style={{ maxWidth: '440px', width: '100%', margin: '0 auto' }}>
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.875rem',
            color: 'var(--text-muted)',
            marginBottom: '20px'
          }}
        >
          <ArrowLeft size={15} /> Back to Home
        </Link>

        <div className="card" style={{ padding: '28px', marginBottom: 0 }}>
          <div style={{ marginBottom: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <div
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '7px',
                  background: 'var(--primary)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.85rem'
                }}
              >
                TF
              </div>
              <span style={{ fontWeight: 700, fontSize: '1rem' }}>TalentFlow AI</span>
            </div>

            <h1 style={{ fontSize: '1.375rem', fontWeight: 700, color: 'var(--text-main)' }}>
              {mode === 'login'
                ? 'Sign in to your workspace'
                : mode === 'register'
                  ? 'Request team account'
                  : 'Bootstrap Organization Admin'}
            </h1>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              {mode === 'login'
                ? 'Access assigned jobs, candidate scorecards, and evaluation reports.'
                : mode === 'register'
                  ? 'Register as a Recruiter, HR / Hiring Manager, or Employee / Reviewer. An Admin must approve your account before you can sign in.'
                  : 'Securely initializes the first Admin account for an organization.'}
            </p>
          </div>

          {error && <ErrorState message={error} />}
          {notice && (
            <div className="alert alert-info" role="status" style={{ marginBottom: '16px' }}>
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {mode !== 'login' && (
              <div className="form-group">
                <label className="form-label" htmlFor="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  className="form-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="auth-email">Work Email</label>
              <input
                id="auth-email"
                className="form-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                className="form-input"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>

            {mode === 'register' && (
              <div className="form-group">
                <label className="form-label" htmlFor="auth-role">Team Role</label>
                <select
                  id="auth-role"
                  className="form-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="RECRUITER">Recruiter</option>
                  <option value="HIRING_MANAGER">HR / Hiring Manager</option>
                  <option value="REVIEWER">Employee / Reviewer</option>
                </select>
              </div>
            )}

            {(mode === 'bootstrap' || mode === 'register') && (
              <div className="form-group">
                <label className="form-label" htmlFor="auth-org">Organization ID</label>
                <input
                  id="auth-org"
                  className="form-input"
                  type="text"
                  value={organizationId}
                  onChange={(e) => setOrganizationId(e.target.value)}
                />
              </div>
            )}

            {mode === 'bootstrap' && (
              <div className="form-group">
                <label className="form-label" htmlFor="auth-secret">Bootstrap Secret</label>
                <input
                  id="auth-secret"
                  className="form-input"
                  type="password"
                  value={bootstrapSecret}
                  onChange={(e) => setBootstrapSecret(e.target.value)}
                  placeholder="Enter server ADMIN_BOOTSTRAP_SECRET"
                />
              </div>
            )}

            <Button type="submit" disabled={submitting} style={{ width: '100%', marginTop: '8px' }}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Create First Admin'}
            </Button>
          </form>

          <div
            style={{
              marginTop: '20px',
              paddingTop: '16px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              fontSize: '0.8125rem',
              textAlign: 'center',
              color: 'var(--text-muted)'
            }}
          >
            {mode === 'login' ? (
              <span>
                Need an account?{' '}
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(null); }}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  Register
                </button>
              </span>
            ) : (
              <span>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(null); }}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  Sign In
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={() => { setMode(mode === 'bootstrap' ? 'login' : 'bootstrap'); setError(null); }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                fontFamily: 'inherit'
              }}
            >
              <ShieldCheck size={13} /> {mode === 'bootstrap' ? 'Return to Sign In' : 'First-time Organization Admin Setup'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
