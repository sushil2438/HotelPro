import React from 'react';

const CLASS_MAP = {
  Confirmed: 'hp-badge--confirmed',
  Paid: 'hp-badge--paid',
  Completed: 'hp-badge--completed',
  Available: 'hp-badge--available',
  ACTIVE: 'hp-badge--active',
  'Pending Payment': 'hp-badge--pending',
  Pending: 'hp-badge--pending',
  'Cash on Arrival': 'hp-badge--pending',
  Cancelled: 'hp-badge--cancelled',
  Failed: 'hp-badge--failed',
  Maintenance: 'hp-badge--maintenance',
  SUSPENDED: 'hp-badge--suspended',
  Refunded: 'hp-badge--refunded',
  Occupied: 'hp-badge--occupied',
};

export default function StatusBadge({ status }) {
  const cls = CLASS_MAP[status] || 'hp-badge--pending';
  return <span className={`hp-badge ${cls}`}>{status}</span>;
}
