import React from 'react';
import { useApp } from '../../../context';
import { TransactionRows } from '../../../transaction-rows';

export function RecentActivitySection() {
  const {
    data: { tables: t },
  } = useApp();
  return (
    <TransactionRows
      rows={t.transactions
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
        .slice(0, 3)}
    />
  );
}
