import React, { useState } from 'react';
import { NavLink, useNavigate, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  Users,
  FilePlus2,
  GitCompare,
  History,
  UserCog,
  Shield,
  Cpu,
  Sliders,
  Activity,
  FileText,
  LogOut,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, LoadingState } from './ui';

export default function WorkspaceLayout({ children }) {
  const { user, loading, logout, hasPermission, isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  if (loading) {
    return <LoadingState message="Verifying workspace session..." />;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinkStyle = ({ isActive }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '9px 12px',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.875rem',
    fontWeight: isActive ? 600 : 500,
    color: isActive ? 'var(--primary)' : 'var(--text-muted)',
    background: isActive ? 'var(--primary-light)' : 'transparent',
    textDecoration: 'none',
    transition: 'background-color 0.15s ease, color 0.15s ease'
  });

  const mainNav = [
    { to: '/app/overview', label: 'Overview', icon: <LayoutDashboard size={17} />, show: true },
    { to: '/app/jobs', label: 'Jobs', icon: <Briefcase size={17} />, show: hasPermission('job:view') },
    { to: '/app/candidates', label: 'Candidates', icon: <Users size={17} />, show: hasPermission('candidate:view') },
    { to: '/app', label: 'Analyse Resume', icon: <FilePlus2 size={17} />, show: hasPermission('candidate:upload'), end: true },
    { to: '/app/compare', label: 'Compare Candidates', icon: <GitCompare size={17} />, show: hasPermission('candidate:view') },
    { to: '/app/history', label: 'Reports & History', icon: <History size={17} />, show: hasPermission('candidate:view') }
  ].filter(i => i.show);

  const adminNav = [
    { to: '/app/admin/users', label: 'User Management', icon: <UserCog size={17} />, show: hasPermission('admin:users') },
    { to: '/app/admin/roles', label: 'Roles & Permissions', icon: <Shield size={17} />, show: hasPermission('admin:roles') },
    { to: '/app/admin/providers', label: 'LLM Providers', icon: <Cpu size={17} />, show: hasPermission('admin:providers') },
    { to: '/app/admin/trial', label: 'Trial Settings', icon: <Sliders size={17} />, show: hasPermission('admin:trial') },
    { to: '/app/admin/monitoring', label: 'System Monitoring', icon: <Activity size={17} />, show: hasPermission('admin:monitoring') },
    { to: '/app/admin/audit-logs', label: 'Audit Logs', icon: <FileText size={17} />, show: hasPermission('admin:audit_logs') }
  ].filter(i => i.show);

  return (
    <div className="workspace-shell">
      {/* Left Sidebar */}
      <aside className={`workspace-sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Workspace navigation">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px 16px', borderBottom: '1px solid var(--border)', marginBottom: '12px' }}>
          <NavLink to="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '7px',
                background: 'var(--primary)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.8rem'
              }}
            >
              TF
            </div>
            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>
              TalentFlow AI
            </span>
          </NavLink>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            style={{ display: mobileOpen ? 'inline-flex' : 'none', padding: '4px' }}
          >
            <X size={16} />
          </button>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, overflowY: 'auto' }}>
          <div style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '4px 12px 6px' }}>
            Recruitment
          </div>
          {mainNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              style={navLinkStyle}
              onClick={() => setMobileOpen(false)}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}

          {adminNav.length > 0 && (
            <>
              <div style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '16px 12px 6px' }}>
                Administration
              </div>
              {adminNav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  style={navLinkStyle}
                  onClick={() => setMobileOpen(false)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border)', marginTop: '12px' }}>
          <button
            type="button"
            onClick={handleLogout}
            className="btn btn-ghost"
            style={{ width: '100%', justifyContent: 'flex-start', color: 'var(--text-muted)' }}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="workspace-main">
        <header className="workspace-topbar no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              style={{ display: 'inline-flex', padding: '6px 8px' }}
            >
              <Menu size={16} />
            </button>
            <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              Organization: <strong style={{ color: 'var(--text-main)' }}>{user.organizationId || 'org_default'}</strong>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-main)' }}>{user.name}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.email}</div>
            </div>
            <StatusBadge status="primary" label={user.role} />
          </div>
        </header>

        <main className="workspace-content">
          {children}
        </main>
      </div>
    </div>
  );
}
