import React, { useState } from 'react';
import { Card, Txt } from '../../components';
import { depositGroups, isDeposit } from '../../../domain/deposits';
import { useMoney } from '../../transaction-rows';
import { PageHeader } from '../../components';
import { useApp } from '../../context';
import { isForexConversion } from '../../../domain/finance';
import type { Forms } from '../../forms';
import { ActivityFilters, type ActivityFilter } from './sections/filters';
import { ActivityResults } from './sections/results';

export function Activity({ forms }: { forms: Forms }) {
  const { data } = useApp();
  const money = useMoney();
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
          (type === 'deposit'
            ? isDeposit(t)
            : type === 'forex'
              ? isForexConversion(t)
              : t.type === type && !isForexConversion(t) && !isDeposit(t))) &&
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
      {type === 'deposit' &&
        depositGroups(data.tables.transactions).map((g) => (
          <Card key={g.reference} title={g.reference}>
            <Txt muted>All-time deposit position</Txt>
            <Txt>
              {g.closed ? 'Closed' : 'Active'} · Out {money(g.placed)} · In {money(g.returned)}
            </Txt>
            <Txt>
              {g.closed
                ? `${g.interest >= 0 ? 'Interest earned' : 'Realized loss'}: ${money(Math.abs(g.interest))}`
                : `Principal outstanding: ${money(g.outstanding)} · Interest recognized on final return`}
            </Txt>
          </Card>
        ))}
    </ActivityResults>
  );
}
