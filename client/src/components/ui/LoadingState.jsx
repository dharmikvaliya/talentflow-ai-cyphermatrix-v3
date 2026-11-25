import React from 'react';

export default function LoadingState({ message = 'Loading...' }) {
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
