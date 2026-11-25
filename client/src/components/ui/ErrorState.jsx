import React from 'react';
import { AlertCircle } from 'lucide-react';

export default function ErrorState({ message = 'An unexpected error occurred.', action = null }) {
  return (
    <div className="alert alert-danger" role="alert" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <AlertCircle size={18} style={{ flexShrink: 0 }} />
        <span>{message}</span>
      </div>
      {action}
    </div>
  );
}
