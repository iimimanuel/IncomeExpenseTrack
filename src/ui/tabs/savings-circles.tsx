import React from 'react';
import { Button, Card, Page, PageHeader, Progress, Row, Txt, Wrap } from '../components';
import { useApp } from '../context';
import type { Forms } from '../forms';
import { TransactionRows, useMoney } from '../transaction-rows';
import { circleTotals, occurrence, today } from '../../domain/finance';
import { useRemovePlanningItem } from './planning-actions';
import { BatchedRows } from '../batched-rows';

export function SavingsCircles({ forms }: { forms: Forms }) {
  const { data } = useApp();
  const t = data.tables;
  const money = useMoney();
  const remove = useRemovePlanningItem();
  return (
    <Page>
      <PageHeader title="Savings circles">
        <Button title="New savings circle" icon="plus" onPress={() => forms.circle()} />
      </PageHeader>
      <BatchedRows pageSize={8} items={t.circles}>
        {(visible) =>
          visible.map((c) => {
            const s = circleTotals(c, t.transactions);
            return (
              <Card key={c.id} title={c.name}>
                <Txt muted>
                  {c.rounds} participants · {c.frequency} · Turn {c.payout_round}
                </Txt>
                <Row title="Pot" value={money(s.pot)} />
                <Row title="Paid / remaining" value={`${money(s.paid)} / ${money(s.remaining)}`} />
                <Progress value={s.paid / s.pot} />
                <Row
                  title={s.position > 0 ? 'You owe the circle' : 'Circle owes you'}
                  value={money(Math.abs(s.position))}
                />
                <Txt muted>
                  Payout due {occurrence(c.start_date, c.frequency, c.payout_round - 1)} · Before
                  your turn: {money(c.contribution_fils * c.payout_round)} · After:{' '}
                  {money(c.contribution_fils * (c.rounds - c.payout_round))}
                </Txt>
                <Wrap>
                  {s.remaining > 0 && (
                    <Button title="Record payment" onPress={() => forms.circlePayment(c)} />
                  )}
                  {s.received < s.pot && (
                    <Button
                      title="Record payout"
                      secondary
                      onPress={() => forms.circlePayment(c, true)}
                    />
                  )}
                  <Button title="Edit" secondary onPress={() => forms.circle(c)} />
                  <Button
                    title="Delete"
                    secondary
                    onPress={() => remove('circles', c.id, 'circle_id')}
                  />
                </Wrap>
                <BatchedRows items={Array.from({ length: c.rounds }, (_, i) => i)}>
                  {(rounds) =>
                    rounds.map((i) => {
                      const due = occurrence(c.start_date, c.frequency, i);
                      return (
                        <Row
                          key={i}
                          title={`Round ${i + 1}${i + 1 === c.payout_round ? ' · Your payout' : ''}`}
                          detail={`${due}${i < s.paidRounds ? ' · Paid' : i === s.paidRounds && s.partial ? ` · Partial ${money(s.partial)}` : due < today() ? ' · Overdue' : ''}`}
                          value={money(c.contribution_fils)}
                        />
                      );
                    })
                  }
                </BatchedRows>
                <TransactionRows rows={t.transactions.filter((r) => r.circle_id === c.id)} />
              </Card>
            );
          })
        }
      </BatchedRows>
      {t.circles.length === 0 && (
        <Card>
          <Txt muted>No items yet. Add one to get started.</Txt>
        </Card>
      )}
    </Page>
  );
}
