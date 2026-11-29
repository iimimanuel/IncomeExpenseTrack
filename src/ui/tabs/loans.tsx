import React, { useState } from 'react';
import {
  Button,
  Card,
  OptionPicker,
  Page,
  PageHeader,
  Row,
  Txt,
  Wrap,
  usePalette,
} from '../components';
import { useApp } from '../context';
import type { Forms } from '../forms';
import { TransactionRows, useMoney } from '../transaction-rows';
import { loanTotals, today } from '../../domain/finance';
import { useRemovePlanningItem } from './planning-actions';
import { BatchedRows } from '../batched-rows';

export function Loans({ forms }: { forms: Forms }) {
  const { data } = useApp();
  const t = data.tables;
  const money = useMoney();
  const remove = useRemovePlanningItem();
  const p = usePalette();
  const [filter, setFilter] = useState('all');
  return (
    <Page>
      <PageHeader title="Loans">
        <Button title="New loan" icon="plus" onPress={() => forms.loan()} />
      </PageHeader>
      <OptionPicker
        label="Status"
        value={filter}
        options={['all', 'unsettled', 'settled'].map((value) => ({ value, label: value }))}
        onChange={setFilter}
      />

      <BatchedRows
        pageSize={8}
        key={filter}
        items={t.loans.filter(
          (l) =>
            filter === 'all' ||
            loanTotals(l, t.transactions).remaining > 0 === (filter === 'unsettled'),
        )}
      >
        {(visible) =>
          visible.map((l) => {
            const s = loanTotals(l, t.transactions);
            return (
              <Card key={l.id} title={l.person}>
                <Txt muted>
                  {l.direction === 'lent' ? 'Lent to' : 'Borrowed from'} ·{' '}
                  {l.due_date ? `Due ${l.due_date}` : 'No due date'}
                </Txt>
                <Row title={s.remaining ? 'Remaining' : 'Settled'} value={money(s.remaining)} />
                <Txt muted>
                  Principal {money(s.principal)} · Repaid {money(s.repaid)}
                </Txt>
                {Boolean(l.due_date) && l.due_date! < today() && s.remaining > 0 && (
                  <Txt color={p.red}>Overdue</Txt>
                )}
                <Txt muted>{l.note}</Txt>
                <Wrap>
                  {s.remaining > 0 && (
                    <Button title="Repay / settle" onPress={() => forms.repayment(l)} />
                  )}
                  <Button title="Edit" secondary onPress={() => forms.loan(l)} />
                  <Button
                    title="Delete"
                    secondary
                    onPress={() => remove('loans', l.id, 'loan_id')}
                  />
                </Wrap>
                <TransactionRows rows={t.transactions.filter((r) => r.loan_id === l.id)} />
              </Card>
            );
          })
        }
      </BatchedRows>
      {t.loans.length === 0 && (
        <Card>
          <Txt muted>No items yet. Add one to get started.</Txt>
        </Card>
      )}
    </Page>
  );
}
