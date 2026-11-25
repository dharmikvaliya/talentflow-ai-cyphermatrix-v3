import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  CheckCircle2,
  ShieldCheck,
  Search,
  BarChart3,
  Users,
  ArrowRight,
  Lock,
  ClipboardCheck,
  Layers
} from 'lucide-react';
import { Button, StatusBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div style={{ background: '#FFFFFF', color: 'var(--text-main)', minHeight: '100vh' }}>
      {/* Clean Public Header */}
      <header
        style={{
          background: 'rgba(255, 255, 255, 0.92)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid var(--border)',
          position: 'sticky',
          top: 0,
          zIndex: 40
        }}
      >
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap'
          }}
        >
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: 'var(--primary)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.95rem'
              }}
            >
              TF
            </div>
            <span style={{ fontWeight: 700, fontSize: '1.125rem', color: 'var(--text-main)' }}>
              TalentFlow AI
            </span>
          </Link>

          <nav aria-label="Primary" style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
            <a href="#features" style={{ color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 500 }}>
              Features
            </a>
            <a href="#how-it-works" style={{ color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 500 }}>
              How It Works
            </a>
            <a href="#security" style={{ color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 500 }}>
              Security
            </a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {user ? (
              <Button onClick={() => navigate('/app')}>
                Open Workspace <ArrowRight size={15} />
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => navigate('/auth')}>
                  Sign In
                </Button>
                <Button onClick={() => navigate('/auth?mode=register')}>
                  Get Started
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section with Subtle Lavender-to-White Background */}
      <section
        style={{
          background: 'linear-gradient(180deg, #F3F0FF 0%, #F8FAFC 70%, #FFFFFF 100%)',
          padding: '64px 24px 48px',
          borderBottom: '1px solid var(--border)'
        }}
      >
        <div style={{ maxWidth: '1040px', margin: '0 auto', textAlign: 'center' }}>
          <div style={{ marginBottom: '16px' }}>
            <StatusBadge status="primary" label="Evidence-Based Recruitment Intelligence" />
          </div>

          <h1
            style={{
              fontSize: 'clamp(2rem, 4.2vw, 3.125rem)',
              fontWeight: 700,
              lineHeight: 1.15,
              letterSpacing: '-0.025em',
              color: 'var(--text-main)',
              marginBottom: '16px',
              maxWidth: '780px',
              marginLeft: 'auto',
              marginRight: 'auto'
            }}
          >
            Make candidate evaluation clearer, faster and evidence-based.
          </h1>

          <p
            style={{
              fontSize: '1.0625rem',
              color: 'var(--text-muted)',
              maxWidth: '680px',
              margin: '0 auto 28px',
              lineHeight: 1.6
            }}
          >
            Analyse resumes against job requirements, identify skill gaps, inspect supporting evidence and help your hiring team make more informed decisions.
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '48px' }}>
            <Button onClick={() => navigate('/demo')} style={{ padding: '11px 22px', fontSize: '0.9375rem' }}>
              Try Interactive Demo <ArrowRight size={16} />
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate(user ? '/app' : '/auth')}
              style={{ padding: '11px 22px', fontSize: '0.9375rem', background: '#FFFFFF' }}
            >
              {user ? 'Go to Workspace' : 'Sign In'}
            </Button>
          </div>

          {/* Rounded White Application Frame Preview (Reference Image 1) */}
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid var(--border)',
              borderRadius: '14px',
              boxShadow: 'var(--shadow-md)',
              overflow: 'hidden',
              textAlign: 'left',
              maxWidth: '960px',
              margin: '0 auto'
            }}
          >
            {/* Preview Top Bar */}
            <div
              style={{
                padding: '12px 20px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#FAFBFD'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#E7EAF0' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#E7EAF0' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#E7EAF0' }} />
                <span style={{ marginLeft: '8px', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  TalentFlow AI Workspace — Candidate Evaluation Preview
                </span>
              </div>
              <StatusBadge status="primary" label="Deterministic Rubric" />
            </div>

            {/* Preview Body: Sidebar + Evaluation Content */}
            <div className="preview-grid">
              <div
                className="preview-sidebar"
                style={{
                  borderRight: '1px solid var(--border)',
                  padding: '16px 12px',
                  background: '#FFFFFF',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                {['Overview', 'Jobs', 'Candidates', 'Analyse Resume', 'Reports'].map((item, idx) => (
                  <div
                    key={item}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '6px',
                      fontSize: '0.8125rem',
                      fontWeight: idx === 2 ? 600 : 500,
                      background: idx === 2 ? 'var(--primary-light)' : 'transparent',
                      color: idx === 2 ? 'var(--primary)' : 'var(--text-muted)'
                    }}
                  >
                    {item}
                  </div>
                ))}
              </div>

              <div style={{ padding: '20px 24px', background: '#FFFFFF' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      Candidate Evaluation &amp; Skills Match
                    </div>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      Structured 5-dimension rubric with resume quote grounding
                    </div>
                  </div>
                  <StatusBadge status="shortlisted" label="Advisory Scorecard" />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                  <div style={{ padding: '12px', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Required Skills</div>
                    <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-main)' }}>40 pt Weight</div>
                  </div>
                  <div style={{ padding: '12px', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Experience &amp; Projects</div>
                    <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-main)' }}>35 pt Weight</div>
                  </div>
                  <div style={{ padding: '12px', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Integrity Check</div>
                    <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--success)' }}>Deterministic</div>
                  </div>
                </div>

                <div style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
                  <div style={{ padding: '10px 14px', background: 'var(--bg-page)', borderBottom: '1px solid var(--border)', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr' }}>
                    <span>Job Requirement</span>
                    <span>Status</span>
                    <span>Resume Evidence</span>
                  </div>
                  <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', fontSize: '0.8125rem', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', alignItems: 'center' }}>
                    <span style={{ fontWeight: 500 }}>Node.js &amp; TypeScript APIs</span>
                    <span><StatusBadge status="success" label="Matched" /></span>
                    <span style={{ color: 'var(--text-muted)' }}>Verified in work history</span>
                  </div>
                  <div style={{ padding: '10px 14px', fontSize: '0.8125rem', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', alignItems: 'center' }}>
                    <span style={{ fontWeight: 500 }}>Distributed Caching (Redis)</span>
                    <span><StatusBadge status="medium" label="Partial" /></span>
                    <span style={{ color: 'var(--text-muted)' }}>Mentioned in project summary</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1. How TalentFlow Works */}
      <section id="how-it-works" style={{ maxWidth: '1140px', margin: '0 auto', padding: '64px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
            How TalentFlow Works
          </h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: '600px', margin: '0 auto' }}>
            A transparent four-step workflow designed for recruiters, hiring managers, and interview panels.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
          {[
            {
              step: '01',
              title: 'Submit Resume & JD',
              desc: 'Upload a PDF resume and pair it with a saved job requisition or pasted job description.',
              icon: <FileText size={20} />
            },
            {
              step: '02',
              title: 'Parallel Analysis',
              desc: 'Automated parsing, requirement matching, and deterministic resume integrity checks run concurrently.',
              icon: <Layers size={20} />
            },
            {
              step: '03',
              title: 'Review Evidence & Gaps',
              desc: 'Inspect matched, partial, and missing skills alongside direct quotations from the resume.',
              icon: <Search size={20} />
            },
            {
              step: '04',
              title: 'Scorecard & Report',
              desc: 'Collect structured team feedback, shortlist candidates, and export audit-ready reports.',
              icon: <ClipboardCheck size={20} />
            }
          ].map((item) => (
            <div
              key={item.step}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-lg)',
                padding: '24px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '8px',
                    background: 'var(--primary-light)',
                    color: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {item.icon}
                </div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  STEP {item.step}
                </span>
              </div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '8px', color: 'var(--text-main)' }}>
                {item.title}
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 2 & 3. Resume/JD Analysis & Evidence-Grounded Evaluation */}
      <section id="features" style={{ background: 'var(--bg-page)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', padding: '64px 24px' }}>
        <div style={{ maxWidth: '1140px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '40px' }}>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
              Built for Structured, Evidence-Grounded Hiring
            </h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: '640px', margin: '0 auto' }}>
              Every evaluation separates objective capability scoring from qualitative verification signals.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
            <div className="card" style={{ marginBottom: 0 }}>
              <div style={{ color: 'var(--primary)', marginBottom: '12px' }}><BarChart3 size={22} /></div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '8px' }}>Resume &amp; JD Requirement Matching</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Breaks job descriptions into required and preferred criteria, classifying each as Matched, Partially Matched, or Missing with clear explanations.
              </p>
            </div>

            <div className="card" style={{ marginBottom: 0 }}>
              <div style={{ color: 'var(--success)', marginBottom: '12px' }}><CheckCircle2 size={22} /></div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '8px' }}>Evidence-Grounded Evaluation</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Deterministic scoring weights (Required Skills 40, Experience 20, Preferred Skills 15, Projects 15, Education 10) compute scores in code—never guessed by an LLM.
              </p>
            </div>

            <div className="card" style={{ marginBottom: 0 }}>
              <div style={{ color: 'var(--primary)', marginBottom: '12px' }}><Users size={22} /></div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '8px' }}>Role-Based Recruiter Workflow</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Supports Admins, Recruiters, Hiring Managers, and Reviewers with job-scoped candidate access, structured scorecards, and shortlist decisions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Resume Integrity and Security */}
      <section id="security" style={{ maxWidth: '1140px', margin: '0 auto', padding: '64px 24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'center' }}>
          <div>
            <StatusBadge status="primary" label="Security & Integrity" />
            <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '12px', marginBottom: '12px' }}>
              Resume Integrity &amp; Prompt Injection Safeguards
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9375rem', lineHeight: 1.6, marginBottom: '16px' }}>
              Resumes and job descriptions are treated as untrusted inputs. TalentFlow AI flags keyword stuffing, verbatim JD copying, and prompt override attempts while keeping capability scoring strictly deterministic.
            </p>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.875rem', color: 'var(--text-main)' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={16} color="var(--success)" /> Nonced boundary encapsulation for untrusted resume and JD text
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Lock size={16} color="var(--success)" /> Role-based backend authorization and organization data isolation
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} color="var(--success)" /> Targeted technical interview questions to verify flagged claims
              </li>
            </ul>
          </div>

          <div className="card" style={{ marginBottom: 0, background: 'var(--bg-page)' }}>
            <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, marginBottom: '12px' }}>
              Try the Interactive Demo
            </h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.55, marginBottom: '20px' }}>
              Explore how TalentFlow AI evaluates synthetic sample resumes—including a verified engineering profile, a keyword-stuffed resume, and a prompt-injection test case—without creating an account.
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <Button onClick={() => navigate('/demo')}>
                Try Interactive Demo <ArrowRight size={15} />
              </Button>
              <Button variant="outline" onClick={() => navigate('/auth?mode=register')}>
                Create Recruiter Account
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid var(--border)', padding: '28px 24px', background: 'var(--bg-page)' }}>
        <div
          style={{
            maxWidth: '1140px',
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            fontSize: '0.8125rem',
            color: 'var(--text-muted)'
          }}
        >
          <span>TalentFlow AI — Structured, Evidence-Based Candidate Evaluation</span>
          <div style={{ display: 'flex', gap: '20px' }}>
            <Link to="/demo" style={{ color: 'var(--text-muted)' }}>Interactive Demo</Link>
            <Link to="/auth" style={{ color: 'var(--text-muted)' }}>Sign In</Link>
            <Link to="/auth?mode=register" style={{ color: 'var(--text-muted)' }}>Get Started</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
