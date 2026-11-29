import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Txt, usePalette } from '../../../components';
import { useApp } from '../../../context';
import { useMoney } from '../../../transaction-rows';
import type { DashboardSectionProps } from '../types';
import { totals } from '../../../../domain/finance';
import { BottomSheet } from '../../../bottom-sheet';
import { InvestmentHistory } from './investment-history';

export function CashFlowSection({ wide, forms }: Pick<DashboardSectionProps, 'wide' | 'forms'>) {
  const { data, hidden } = useApp();
  const [investmentOpen, setInvestmentOpen] = useState(false);
  const money = useMoney();
  const p = usePalette();
  const { hero } = p;
  const { transactions } = data.tables;
  const summary = totals(transactions);
  const net = summary.income - summary.expense - summary.investment;
  const netColor = hidden || net === 0 ? hero.text : net > 0 ? hero.income : hero.expense;
  const metrics = [
    { label: 'Income', value: summary.income, color: p.income },
    { label: 'Spent', value: summary.expense, color: p.expense },
    { label: 'Invested', value: summary.investment, color: p.investment },
  ];
  return (
    <View
      style={{
        gap: 10,
        flexDirection: wide ? 'row' : 'column',
      }}
    >
      <View
        style={{
          flex: wide ? 1 : undefined,
          gap: 12,
          minWidth: 0,
          padding: wide ? 24 : 16,
          backgroundColor: hero.surface,
          borderRadius: 16,
        }}
      >
        <Txt bold size={12} color={hero.text}>
          All time
        </Txt>
        <View style={{ gap: 4 }}>
          <Txt size={12} color={hero.muted}>
            Net cash flow
          </Txt>
          <Txt bold size={wide ? 32 : 26} color={netColor}>
            {money(net)}
          </Txt>
        </View>
      </View>
      <View
        style={{
          flex: wide ? 1 : undefined,
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        {metrics.map(({ label, value, color }, index) => {
          const invested = label === 'Invested';
          const Tile = invested ? Pressable : View;
          return (
            <Tile
              key={label}
              {...(invested
                ? {
                    accessibilityRole: 'button' as const,
                    accessibilityLabel: `Invested, ${money(value)}. View all investments`,
                    onPress: () => setInvestmentOpen(true),
                  }
                : {})}
              style={{
                flexGrow: 1,
                flexBasis: wide ? '29%' : index === 2 ? '100%' : '45%',
                minWidth: 0,
                justifyContent: 'center',
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 11,
                backgroundColor: p.card,
                borderColor: p.line,
                borderWidth: 1,
                borderRadius: 12,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Txt size={11} muted>
                  {label}
                </Txt>
                {invested && <Icon name="chevron-right" size={14} />}
              </View>
              <Txt bold size={15} color={hidden ? p.text : color}>
                {money(value).replace(`${data.settings.currency} `, '')}
              </Txt>
            </Tile>
          );
        })}
      </View>
      {investmentOpen && (
        <BottomSheet title="Invested" busy={false} close={() => setInvestmentOpen(false)}>
          <Txt muted>All time</Txt>
          <InvestmentHistory forms={forms} close={() => setInvestmentOpen(false)} groupByAccount />
        </BottomSheet>
      )}
    </View>
  );
}
