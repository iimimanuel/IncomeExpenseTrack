import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { today } from '../../../../domain/finance';
import { monthCoverage, monthsInCoverageYear } from '../../../../domain/month-coverage';
import { Card, Icon, IconButton, Row, Txt, usePalette } from '../../../components';
import { useApp } from '../../../context';

const shortMonth = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const monthAndYear = new Intl.DateTimeFormat('en', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthDate = (month: string) => new Date(`${month}-01T00:00:00Z`);

function Calendar() {
  const {
    data: {
      tables: { transactions, transfers },
    },
  } = useApp();
  const p = usePalette();
  const currentDate = today();
  const coverage = useMemo(
    () => monthCoverage({ transactions, transfers }, currentDate),
    [transactions, transfers, currentDate],
  );
  const [selectedYear, setSelectedYear] = useState<number>();
  if (!coverage) return <Txt muted>No recorded months yet. Add an entry or transfer to start.</Txt>;

  const { firstMonth, lastMonth, missingMonths } = coverage;
  const firstYear = Number(firstMonth.slice(0, 4));
  const lastYear = Number(lastMonth.slice(0, 4));
  const year = Math.min(lastYear, Math.max(firstYear, selectedYear ?? lastYear));
  const visibleMonths = monthsInCoverageYear(coverage, year);
  const firstLabel = monthAndYear.format(monthDate(firstMonth));
  const lastLabel = monthAndYear.format(monthDate(lastMonth));

  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <Txt bold>
          {missingMonths === 0
            ? 'Every month has records'
            : missingMonths === 1
              ? '1 month without records'
              : `${missingMonths} months without records`}
        </Txt>
        <Txt muted size={11}>
          {firstMonth === lastMonth ? firstLabel : `${firstLabel} to ${lastLabel}`}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <IconButton
          label="Previous year"
          icon="chevron-left"
          disabled={year === firstYear}
          onPress={() => setSelectedYear(year - 1)}
        />
        <View accessibilityLiveRegion="polite">
          <Txt bold>{year}</Txt>
        </View>
        <IconButton
          label="Next year"
          icon="chevron-right"
          disabled={year === lastYear}
          onPress={() => setSelectedYear(year + 1)}
        />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {visibleMonths.map(({ month, records }) => {
          const label =
            records === 0 ? 'No records' : records === 1 ? '1 record' : `${records} records`;
          const date = monthDate(month);
          return (
            <View
              key={month}
              accessible
              accessibilityLabel={`${monthAndYear.format(date)}, ${label}`}
              style={{
                width: '31%',
                minHeight: 54,
                padding: 8,
                gap: 3,
                borderRadius: 9,
                borderWidth: 1,
                borderColor: month === lastMonth ? p.accent : p.line,
                backgroundColor: records > 0 ? p.tint : p.bg,
              }}
            >
              <Txt size={12} bold>
                {shortMonth.format(date)}
              </Txt>
              <Txt size={10} color={records === 0 ? p.red : p.muted}>
                {label}
              </Txt>
            </View>
          );
        })}
      </View>
      <Txt muted size={11}>
        Counts recorded income, expenses, and transfers.
      </Txt>
    </View>
  );
}

export function MonthCalendar() {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Row
        title="Month calendar"
        accessibilityLabel="Month calendar"
        onPress={() => setOpen(!open)}
        expanded={open}
        divider={open}
        trailing={<Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} />}
      />
      {open && <Calendar />}
    </Card>
  );
}
