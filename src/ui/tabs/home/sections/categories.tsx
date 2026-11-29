import React from 'react';
import { useApp } from '../../../context';
import type { DashboardSectionProps } from '../types';
import { SpendingBars } from './spending-bars';
import { groupSpending, monthlyExpenses } from './spending-data';
import { periodRange, totals } from '../../../../domain/finance';

export function CategoriesSection({ month }: Pick<DashboardSectionProps, 'month'>) {
  const {
    data: { tables: t },
  } = useApp();
  const expense = monthlyExpenses(t.transactions, month);
  const { investment } = totals(t.transactions, ...periodRange('monthly', month));
  const categories = groupSpending(expense, (r) => {
    const c = t.categories.find((c) => c.id === r.category_id);
    return t.categories.find((p) => p.id === c?.parent_id)?.name ?? c?.name ?? 'Uncategorized';
  });
  return (
    <SpendingBars
      values={
        investment
          ? [...categories, { label: 'Investment', amount: investment, type: 'investment' }]
          : categories
      }
    />
  );
}
