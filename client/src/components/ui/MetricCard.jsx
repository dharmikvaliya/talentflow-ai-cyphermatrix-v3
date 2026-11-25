import React from 'react';

export default function MetricCard({ label, value, helper = null, icon = null, accent = 'var(--primary)' }) {
  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: 'var(--space-5)',
        boxShadow: 'var(--shadow-xs)',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-muted)' }}>
          {label}
        </span>
        {icon && (
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--primary-light)',
              color: accent,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {icon}
          </div>
        )}
      </div>
      <div style={{ fontSize: '1.625rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.2 }}>
        {value}
      </div>
      {helper && (
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {helper}
        </div>
      )}
    </div>
  );
}
