import React from 'react';

const STATUS_MAP = {
  completed: 'badge-success',
  success: 'badge-success',
  shortlisted: 'badge-success',
  open: 'badge-success',
  hire: 'badge-hire',
  low: 'badge-success',
  active: 'badge-success',

  running: 'badge-running',
  further_review: 'badge-running',

  pending: 'badge-pending',
  new: 'badge-pending',
  paused: 'badge-skipped',
  skipped: 'badge-skipped',
  maybe: 'badge-maybe',
  medium: 'badge-maybe',

  failed: 'badge-failed',
  rejected: 'badge-failed',
  reject: 'badge-failed',
  closed: 'badge-pending',
  no: 'badge-no',
  high: 'badge-failed',

  primary: 'badge-primary'
};

export default function StatusBadge({ status = 'pending', label = null, icon = null, style = {} }) {
  const key = String(status).toLowerCase();
  const badgeClass = STATUS_MAP[key] || 'badge-pending';
  const displayText = label || String(status).replace(/_/g, ' ');

  return (
    <span className={`badge ${badgeClass}`} style={style}>
      {icon}
      <span>{displayText}</span>
    </span>
  );
}
