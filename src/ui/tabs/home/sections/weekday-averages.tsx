import React from 'react';
import { useApp } from '../../../context';
import type { DashboardSectionProps } from '../types';
import { SpendingBars } from './spending-bars';
import { dayAfter, periodRange } from '../../../../domain/finance';
import { monthlyExpenses } from './spending-data';

export function WeekdayAveragesSection({ month }: Pick<DashboardSectionProps, 'month'>) {
  const {
    data: { tables: t },
  } = useApp();
  const range = periodRange('monthly', month);
  const expense = monthlyExpenses(t.transactions, month);
  return (
    <SpendingBars
      values={['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label, index) => {
        const dates = Array.from({ length: 31 }, (_, i) => dayAfter(range[0], i)).filter(
          (d) => d <= range[1] && new Date(d + 'T00:00:00Z').getUTCDay() === index,
        );
        return {
          label,
          amount: Math.round(
            expense.filter((r) => dates.includes(r.date)).reduce((s, r) => s + r.amount_fils, 0) /
              Math.max(1, dates.length),
          ),
        };
      })}
    />
  );
}
