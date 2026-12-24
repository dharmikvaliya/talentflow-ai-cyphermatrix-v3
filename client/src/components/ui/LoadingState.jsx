import React from 'react';

export default function LoadingState({ message = 'Loading...', variant = 'spinner', rows = 4 }) {
  if (variant === 'skeleton') {
    return (
      <div role="status" aria-live="polite" aria-label={message} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="card" style={{ marginBottom: 0, padding: '18px' }}>
              <div className="skeleton" style={{ width: '45%', height: '12px', marginBottom: '12px' }} />
              <div className="skeleton" style={{ width: '35%', height: '24px', marginBottom: '8px' }} />
              <div className="skeleton" style={{ width: '65%', height: '10px' }} />
            </div>
          ))}
        </div>
        <div className="card" style={{ marginBottom: 0, padding: '18px' }}>
          <div className="skeleton" style={{ width: '30%', height: '16px', marginBottom: '16px' }} />
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="skeleton" style={{ width: '100%', height: '38px', marginBottom: i === rows - 1 ? 0 : '10px' }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        textAlign: 'center',
        padding: '48px 24px',
        color: 'var(--text-muted)'
      }}
    >
      <div className="spinner" style={{ width: '28px', height: '28px', marginBottom: '12px' }} />
      <p style={{ fontSize: '0.875rem' }}>{message}</p>
    </div>
  );
}
