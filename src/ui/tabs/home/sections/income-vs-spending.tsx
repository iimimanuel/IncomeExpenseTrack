import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { periodRange, totals } from '../../../../domain/finance';
import { BottomSheet } from '../../../bottom-sheet';
import { Icon, Txt } from '../../../components';
import { useApp } from '../../../context';
import type { DashboardSectionProps } from '../types';
import { SpendingBars } from './spending-bars';

const monthLabel = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function IncomeVsSpendingSection({ month }: Pick<DashboardSectionProps, 'month'>) {
  const { data } = useApp();
  const [open, setOpen] = useState(false);
  const summary = totals(data.tables.transactions, ...periodRange('monthly', month));
  const income = { label: 'Income', amount: summary.income, type: 'income' as const };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Show spending breakdown"
        aria-expanded={open}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({ gap: 12, opacity: pressed ? 0.7 : 1 })}
      >
        <SpendingBars
          values={[
            income,
            { label: 'Total outflow', amount: summary.expense + summary.investment },
          ]}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Txt size={12} bold>
            View breakdown
          </Txt>
          <Icon name="chevron-right" size={15} />
        </View>
      </Pressable>
      {open && (
        <BottomSheet title="Spending breakdown" busy={false} close={() => setOpen(false)}>
          <Txt muted>{monthLabel.format(new Date(month + 'T00:00:00Z'))}</Txt>
          <SpendingBars
            values={[
              income,
              { label: 'Spending', amount: summary.expense },
              ...(summary.investment > 0
                ? [{ label: 'Investment', amount: summary.investment, type: 'investment' as const }]
                : []),
            ]}
          />
          {summary.investment === 0 && <Txt muted>No investments this month.</Txt>}
        </BottomSheet>
      )}
    </>
  );
}
