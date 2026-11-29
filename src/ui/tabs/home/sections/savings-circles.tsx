import React from 'react';
import { useApp } from '../../../context';
import { useMoney } from '../../../transaction-rows';
import type { DashboardSectionProps } from '../types';
import { Button, Row } from '../../../components';
import { circleTotals } from '../../../../domain/finance';

export function SavingsCirclesSection({ go }: Pick<DashboardSectionProps, 'go'>) {
  const {
    data: { tables: t },
  } = useApp();
  const money = useMoney();
  return (
    <>
      <Row
        title="Owed to you"
        value={money(
          t.circles.reduce((s, c) => s + Math.max(0, -circleTotals(c, t.transactions).position), 0),
        )}
      />
      <Row
        title="You owe"
        value={money(
          t.circles.reduce((s, c) => s + Math.max(0, circleTotals(c, t.transactions).position), 0),
        )}
      />
      <Button title="View circles" secondary onPress={() => go('Savings circles')} />
    </>
  );
}
