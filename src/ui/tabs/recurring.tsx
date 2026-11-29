import React from 'react';
import { Button, Card, Page, PageHeader, Row, Txt, Wrap } from '../components';
import { confirm, safely, useApp } from '../context';
import type { Forms } from '../forms';
import { useMoney } from '../transaction-rows';
import { nextOccurrence, today } from '../../domain/finance';
import { addTransaction } from '../../domain/actions';
import { useRemovePlanningItem } from './planning-actions';
import { BatchedRows } from '../batched-rows';

export function Recurring({ forms }: { forms: Forms }) {
  const { data, change } = useApp();
  const t = data.tables;
  const money = useMoney();
  const remove = useRemovePlanningItem();
  return (
    <Page>
      <PageHeader title="Recurring">
        <Button title="New recurring item" icon="plus" onPress={() => forms.recurring()} />
      </PageHeader>
      <BatchedRows items={t.recurring_expenses}>
        {(visible) =>
          visible.map((r) => (
            <Card key={r.id} title={r.description}>
              <Row
                title={money(r.amount_fils)}
                detail={`${r.type ?? 'expense'} · ${r.frequency} · ${r.active === 0 ? 'Paused' : `Next ${nextOccurrence(r.anchor_date, r.frequency, today())}`}`}
              />
              <Txt muted>{r.notes}</Txt>
              {r.reminder_days != null && (
                <Txt muted>
                  Reminder: {r.reminder_days} days before ·{' '}
                  {String(Math.floor((r.due_time ?? 540) / 60)).padStart(2, '0')}:
                  {String((r.due_time ?? 540) % 60).padStart(2, '0')}
                </Txt>
              )}
              <Wrap>
                <Button
                  title="Post entry"
                  onPress={() =>
                    confirm('Post recurring entry?', `Record ${r.description} dated today?`, () =>
                      change((t) =>
                        addTransaction(t, {
                          amount_fils: r.amount_fils,
                          type: r.type ?? 'expense',
                          date: today(),
                          description: r.description,
                          merchant: r.merchant,
                          category_id: r.category_id,
                          account_id: t.accounts.some((a) => a.id === r.account_id && !a.closed)
                            ? r.account_id
                            : data.settings.defaultAccountId,
                        }),
                      ),
                    )
                  }
                />
                <Button
                  title={r.active === 0 ? 'Resume' : 'Pause'}
                  secondary
                  onPress={() =>
                    void safely(() =>
                      change((t) => ({
                        ...t,
                        recurring_expenses: t.recurring_expenses.map((x) =>
                          x.id === r.id ? { ...x, active: x.active === 0 ? 1 : 0 } : x,
                        ),
                      })),
                    )
                  }
                />
                <Button title="Edit" secondary onPress={() => forms.recurring(r)} />
                <Button
                  title="Delete"
                  secondary
                  onPress={() => remove('recurring_expenses', r.id)}
                />
              </Wrap>
            </Card>
          ))
        }
      </BatchedRows>
      {t.recurring_expenses.length === 0 && (
        <Card>
          <Txt muted>No items yet. Add one to get started.</Txt>
        </Card>
      )}
    </Page>
  );
}
