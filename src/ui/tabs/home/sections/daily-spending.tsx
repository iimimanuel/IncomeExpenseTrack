import React from 'react';
import { reportingTransactions } from '../../../../domain/deposits';
import { useApp } from '../../../context';
import type { DashboardSectionProps } from '../types';
import { dayAfter, isForexConversion } from '../../../../domain/finance';
import { DailySpending } from '../../../charts';

export function DailySpendingSection({ currentDate }: Pick<DashboardSectionProps, 'currentDate'>) {
  const {
    data: { tables: t },
  } = useApp();
  const days = new Map<string, { amount: number; investment: number }>();
  const start = dayAfter(currentDate, -29);
  for (const entry of reportingTransactions(t.transactions)) {
    if (entry.type !== 'expense' || entry.date < start || entry.date > currentDate) continue;
    const day = days.get(entry.date) ?? { amount: 0, investment: 0 };
    day[isForexConversion(entry) ? 'investment' : 'amount'] += entry.amount_fils;
    days.set(entry.date, day);
  }
  return (
    <DailySpending
      values={Array.from({ length: 30 }, (_, i) => {
        const date = dayAfter(currentDate, i - 29);
        return { date, ...(days.get(date) ?? { amount: 0, investment: 0 }) };
      })}
    />
  );
}
