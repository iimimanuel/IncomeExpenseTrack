import React from 'react';
import { reportingTransactions } from '../../../../domain/deposits';
import { View } from 'react-native';
import { safely, useApp } from '../../../context';
import type { DashboardSectionProps } from '../types';
import { addMonths, isForexConversion, monthlyTrendRange } from '../../../../domain/finance';
import { MonthlyTrend } from '../../../charts';
import { Choice, IconButton, Txt } from '../../../components';

const rangeLabel = new Intl.DateTimeFormat('en', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const labelFor = (date: string) => rangeLabel.format(new Date(`${date}T00:00:00Z`));

export function MonthlyTrendSection({
  month,
  currentDate,
  onMonthChange,
}: Pick<DashboardSectionProps, 'month' | 'currentDate' | 'onMonthChange'>) {
  const {
    data: { tables, settings },
    configure,
  } = useApp();
  const count = settings.monthlyTrendMonths;
  const { start, end } = monthlyTrendRange(month, currentDate, count);
  const months = Array.from({ length: count }, (_, i) => {
    const date = addMonths(start, i);
    return { date, income: 0, expense: 0, investment: 0 };
  });
  const monthBuckets = new Map(months.map((bucket) => [bucket.date.slice(0, 7), bucket]));
  for (const entry of reportingTransactions(tables.transactions)) {
    const bucket = monthBuckets.get(entry.date.slice(0, 7));
    if (bucket) bucket[isForexConversion(entry) ? 'investment' : entry.type] += entry.amount_fils;
  }
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          label="Previous year"
          icon="chevron-left"
          onPress={() => onMonthChange(addMonths(month, -12))}
        />
        <Txt size={13} bold>
          {month.slice(0, 4)}
        </Txt>
        <IconButton
          label="Next year"
          icon="chevron-right"
          onPress={() => onMonthChange(addMonths(month, 12))}
        />
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Choice
          segmented
          value={String(count)}
          options={[
            { value: '6', label: '6 months' },
            { value: '12', label: '1 year' },
          ]}
          onChange={(value) =>
            void safely(() => configure({ monthlyTrendMonths: value === '12' ? 12 : 6 }))
          }
        />
        <Txt muted size={10}>
          {labelFor(start)} – {labelFor(end)}
        </Txt>
      </View>
      <MonthlyTrend selected={month} onChange={onMonthChange} months={months} />
    </>
  );
}
