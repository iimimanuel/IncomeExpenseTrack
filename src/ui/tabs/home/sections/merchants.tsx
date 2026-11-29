import React from 'react';
import { useApp } from '../../../context';
import type { DashboardSectionProps } from '../types';
import { SpendingBars } from './spending-bars';
import { groupSpending, monthlyExpenses } from './spending-data';

export function MerchantsSection({ month }: Pick<DashboardSectionProps, 'month'>) {
  const {
    data: { tables: t },
  } = useApp();
  const merchants = groupSpending(
    monthlyExpenses(t.transactions, month),
    (row) => row.merchant || 'No merchant',
  );
  return (
    <SpendingBars
      values={[
        ...merchants.slice(0, 5),
        ...(merchants.length > 5
          ? [{ label: 'Other', amount: merchants.slice(5).reduce((s, m) => s + m.amount, 0) }]
          : []),
      ]}
    />
  );
}
