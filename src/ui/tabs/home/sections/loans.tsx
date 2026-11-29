import React from 'react';
import { useApp } from '../../../context';
import { useMoney } from '../../../transaction-rows';
import type { DashboardSectionProps } from '../types';
import { Button, Row } from '../../../components';
import { loanTotals } from '../../../../domain/finance';

export function LoansSection({ go }: Pick<DashboardSectionProps, 'go'>) {
  const {
    data: { tables: t },
  } = useApp();
  const money = useMoney();
  return (
    <>
      <Row
        title="Owed to you"
        value={money(
          t.loans
            .filter((l) => l.direction === 'lent')
            .reduce((s, l) => s + loanTotals(l, t.transactions).remaining, 0),
        )}
        onPress={() => go('Loans')}
      />
      <Row
        title="You owe"
        value={money(
          t.loans
            .filter((l) => l.direction === 'borrowed')
            .reduce((s, l) => s + loanTotals(l, t.transactions).remaining, 0),
        )}
        onPress={() => go('Loans')}
      />
      <Button title="View loans" secondary onPress={() => go('Loans')} />
    </>
  );
}
