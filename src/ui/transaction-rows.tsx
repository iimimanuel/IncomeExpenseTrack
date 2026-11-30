import React from 'react';
import { View } from 'react-native';
import { Icon, Row, Txt, usePalette } from './components';
import { useApp } from './context';
import type { Forms } from './forms';
import { formatForexRate, formatMoney, isForexConversion } from '../domain/finance';
import type { Transaction } from '../domain/models';
import { BatchedRows } from './batched-rows';
import { isDeposit } from '../domain/deposits';

export function useMoney() {
  const { data, hidden } = useApp();
  return (n: number) => formatMoney(n, data.settings.currency, hidden);
}
export function TransactionRow({
  entry: t,
  forms,
  divider,
}: {
  entry: Transaction;
  forms?: Forms;
  divider: boolean;
}) {
  const { data, hidden } = useApp();
  const money = useMoney();
  const p = usePalette();
  const title = t.description || 'Untitled entry';
  const detail = [
    t.date,
    isDeposit(t)
      ? `Time deposit · ${t.deposit_ref} · ${t.type === 'expense' ? 'Out' : t.deposit_closed ? 'Final return' : 'In'}`
      : undefined,
    isForexConversion(t)
      ? `Investment · ${formatMoney(t.forex_received_fils, t.forex_currency, hidden)} · ${formatForexRate(t.amount_fils, t.forex_received_fils, t.forex_currency, hidden, t.investment_source_currency)}`
      : hidden
        ? t.type
        : undefined,
    !isForexConversion(t) &&
      data.tables.categories.find((category) => category.id === t.category_id)?.name,
    t.merchant,
  ]
    .filter(Boolean)
    .join(' · ');
  const value = money(t.type === 'income' ? t.amount_fils : -t.amount_fils);
  return (
    <Row
      title={title}
      leading={
        <Icon
          name={t.type === 'income' ? 'arrow-down-left' : 'arrow-up-right'}
          size={15}
          color={hidden ? p.muted : p[t.type]}
        />
      }
      detail={detail}
      value={value}
      valueColor={hidden ? undefined : p[t.type]}
      onPress={forms ? () => forms.transaction(t) : undefined}
      accessibilityLabel={forms ? `Edit ${title}, ${detail}, ${value}` : undefined}
      trailing={forms ? <Icon name="chevron-right" size={14} color={p.muted} /> : undefined}
      divider={divider}
    />
  );
}

export function TransactionRows({ rows }: { rows: Transaction[] }) {
  if (!rows.length) return <Txt muted>No entries yet.</Txt>;
  return (
    <View>
      <BatchedRows items={rows}>
        {(visible) =>
          visible.map((entry, index) => (
            <TransactionRow key={entry.id} entry={entry} divider={index < rows.length - 1} />
          ))
        }
      </BatchedRows>
    </View>
  );
}
