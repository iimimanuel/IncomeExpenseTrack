import React from 'react';
import { useApp } from '../../../context';
import type { DashboardSectionProps } from '../types';
import { SpendingBars } from './spending-bars';
import { addMonths, totals } from '../../../../domain/finance';

export function MonthComparisonSection({
  currentDate,
}: Pick<DashboardSectionProps, 'currentDate'>) {
  const {
    data: { tables: t },
  } = useApp();
  const firstDay = currentDate.slice(0, 7) + '-01';
  const current = totals(t.transactions, firstDay, currentDate);
  const previous = totals(t.transactions, addMonths(firstDay, -1), addMonths(currentDate, -1));
  return (
    <SpendingBars
      values={[
        {
          label: 'This month to date',
          amount: current.expense,
        },
        {
          label: 'Last month to same day',
          amount: previous.expense,
        },
        ...(current.investment || previous.investment
          ? [
              {
                label: 'Invested this month to date',
                amount: current.investment,
                type: 'investment' as const,
              },
              {
                label: 'Invested last month to same day',
                amount: previous.investment,
                type: 'investment' as const,
              },
            ]
          : []),
      ]}
    />
  );
}
