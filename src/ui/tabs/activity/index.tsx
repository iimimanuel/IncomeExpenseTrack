import React, { useState } from 'react';
import { PageHeader } from '../../components';
import { useApp } from '../../context';
import { isForexConversion } from '../../../domain/finance';
import type { Forms } from '../../forms';
import { ActivityFilters, type ActivityFilter } from './sections/filters';
import { ActivityResults } from './sections/results';

export function Activity({ forms }: { forms: Forms }) {
  const { data } = useApp();
  const [filter, setFilter] = useState<ActivityFilter>({
    query: '',
    type: 'all',
    category: '',
    from: '',
    until: '',
  });
  const { query, type, category, from, until } = filter;
  const search = query.toLowerCase();
  const rows = data.tables.transactions
    .filter(
      (t) =>
        (type === 'all' ||
          (type === 'forex' ? isForexConversion(t) : t.type === type && !isForexConversion(t))) &&
        (!category || t.category_id === Number(category)) &&
        (!from || t.date >= from) &&
        (!until || t.date <= until) &&
        (!search || `${t.description} ${t.merchant ?? ''}`.toLowerCase().includes(search)),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  return (
    <ActivityResults rows={rows} forms={forms}>
      <PageHeader title="Activity" />
      <ActivityFilters
        filters={filter}
        onChange={(patch) => setFilter((current) => ({ ...current, ...patch }))}
      />
    </ActivityResults>
  );
}
