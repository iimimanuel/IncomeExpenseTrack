import React from 'react';
import { Button, Card, Page, PageHeader, Progress, Txt, Wrap, usePalette } from '../components';
import { useApp } from '../context';
import type { Forms } from '../forms';
import { useMoney } from '../transaction-rows';
import { budgetSpent, categoryTreeIds, periodRange } from '../../domain/finance';
import { useRemovePlanningItem } from './planning-actions';
import { BatchedRows } from '../batched-rows';

export function Budgets({ forms }: { forms: Forms }) {
  const { data } = useApp();
  const t = data.tables;
  const money = useMoney();
  const remove = useRemovePlanningItem();
  const p = usePalette();
  return (
    <Page>
      <PageHeader title="Budgets">
        <Button title="New budget" icon="plus" onPress={() => forms.budget()} />
      </PageHeader>
      <BatchedRows items={t.budgets}>
        {(visible) =>
          visible.map((b) => {
            const category = t.categories.find((c) => c.id === b.category_id)!;
            const range = periodRange(b.period ?? 'monthly');
            const spent = budgetSpent(
              b,
              categoryTreeIds(category, t.categories),
              t.transactions,
              ...range,
            );
            return (
              <Card key={b.id} title={category.name}>
                <Txt muted>
                  {b.period} · {range.join(' — ')}
                </Txt>
                <Txt bold>
                  {money(spent)} / {money(b.limit_fils)}
                </Txt>
                <Progress value={spent / b.limit_fils} />
                <Txt color={spent > b.limit_fils ? p.red : p.muted}>
                  {spent > b.limit_fils ? 'Over budget' : 'Remaining'}:{' '}
                  {money(Math.abs(b.limit_fils - spent))}
                </Txt>
                <Wrap>
                  <Button title="Edit" secondary onPress={() => forms.budget(b)} />
                  <Button title="Delete" secondary onPress={() => remove('budgets', b.id)} />
                </Wrap>
              </Card>
            );
          })
        }
      </BatchedRows>
      {t.budgets.length === 0 && (
        <Card>
          <Txt muted>No items yet. Add one to get started.</Txt>
        </Card>
      )}
    </Page>
  );
}
