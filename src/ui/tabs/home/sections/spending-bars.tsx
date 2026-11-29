import React from 'react';
import { View } from 'react-native';
import { Txt, usePalette } from '../../../components';
import { useMoney } from '../../../transaction-rows';
import type { TransactionType } from '../../../../domain/models';

export function SpendingBars({
  values,
}: {
  values: { label: string; amount: number; type?: TransactionType | 'investment' }[];
}) {
  const p = usePalette();
  const money = useMoney();
  if (values.length === 0) return <Txt muted>No spending this month.</Txt>;
  const max = Math.max(1, ...values.map(({ amount }) => amount));
  return (
    <View style={{ gap: 12 }}>
      {values.map(({ label, amount, type = 'expense' }) => (
        <View key={type + ':' + label} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flexShrink: 1 }}>
              <Txt size={12}>{label}</Txt>
            </View>
            <Txt size={12} color={p[type]}>
              {money(amount)}
            </Txt>
          </View>
          <View style={{ height: 7, backgroundColor: p.line, borderRadius: 4 }}>
            <View
              style={{
                height: 7,
                width: `${(amount / max) * 100}%`,
                backgroundColor: p[type],
                borderRadius: 4,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
