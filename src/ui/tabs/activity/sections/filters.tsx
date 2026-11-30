import React, { useMemo, useState } from 'react';
import { PanResponder, View, type ViewStyle } from 'react-native';
import {
  Button,
  Card,
  Choice,
  IconButton,
  Input,
  OptionPicker,
  Txt,
  Wrap,
} from '../../../components';
import { useApp } from '../../../context';
import { DatePicker } from '../../../date-picker';
import { addMonths, periodRange, today } from '../../../../domain/finance';

const dateFields = [
  { key: 'from', label: 'From date' },
  { key: 'until', label: 'To date' },
] as const;
type DateMode = 'range' | 'month' | 'year';
const monthLabel = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' });
const horizontalSwipe = { touchAction: 'pan-y' } as ViewStyle;

function MonthPager({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const step = (direction: number) => onChange(addMonths(month, direction));
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) =>
      Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.25,
    onPanResponderRelease: (_, { dx }) => {
      if (Math.abs(dx) >= 36) step(dx < 0 ? 1 : -1);
    },
  });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton label="Previous month" icon="chevron-left" onPress={() => step(-1)} />
      <View
        {...swipe.panHandlers}
        style={[
          { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
          horizontalSwipe,
        ]}
      >
        <Txt bold>{monthLabel.format(new Date(month + 'T00:00:00Z'))}</Txt>
      </View>
      <IconButton label="Next month" icon="chevron-right" onPress={() => step(1)} />
    </View>
  );
}

export type ActivityFilter = {
  query: string;
  type: string;
  category: string;
  from: string;
  until: string;
};

export function ActivityFilters({
  filters,
  onChange,
}: {
  filters: ActivityFilter;
  onChange: (patch: Partial<ActivityFilter>) => void;
}) {
  const { data } = useApp();
  const { query, type, category, from, until } = filters;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dateMode, setDateMode] = useState<DateMode>('range');
  const [month, setMonth] = useState(() => today().slice(0, 7) + '-01');
  const [openDate, setOpenDate] = useState<'from' | 'until'>();
  const closeCalendar = () => setOpenDate(undefined);
  const filtering = Boolean(category || from || until);
  const year = month.slice(0, 4);
  const years = useMemo(() => {
    const available = new Set([year, today().slice(0, 4)]);
    for (const entry of data.tables.transactions) available.add(entry.date.slice(0, 4));
    return [...available].sort().reverse();
  }, [data.tables.transactions, year]);
  const applyPeriod = (mode: DateMode, selectedMonth: string) => {
    setMonth(selectedMonth);
    const selectedYear = selectedMonth.slice(0, 4);
    const [from, until] =
      mode === 'month'
        ? periodRange('monthly', selectedMonth)
        : mode === 'year'
          ? [`${selectedYear}-01-01`, `${selectedYear}-12-31`]
          : ['', ''];
    onChange({ from, until });
  };
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Input
            placeholder="Search activity"
            accessibilityLabel="Search descriptions and merchants"
            value={query}
            onChangeText={(query) => onChange({ query })}
          />
        </View>
        <IconButton
          label={filtersOpen ? 'Hide filters' : filtering ? 'Filters active' : 'Filters'}
          icon="sliders"
          active={filtersOpen || filtering}
          expanded={filtersOpen}
          onPress={() => setFiltersOpen(!filtersOpen)}
        />
      </View>
      <OptionPicker
        label="Entry type"
        value={type}
        options={[
          { value: 'all', label: 'All' },
          { value: 'expense', label: 'Expenses' },
          { value: 'income', label: 'Income' },
          { value: 'forex', label: 'Investment' },
          { value: 'deposit', label: 'Time deposits' },
        ]}
        onChange={(type) => onChange({ type })}
      />
      {filtersOpen && (
        <>
          <Choice
            segmented
            value={dateMode}
            options={[
              { value: 'range', label: 'Date range' },
              { value: 'month', label: 'Month' },
              { value: 'year', label: 'Year' },
            ]}
            onChange={(value) => {
              const mode = value as DateMode;
              if (mode === dateMode) return;
              setDateMode(mode);
              applyPeriod(mode, month);
            }}
          />
          {dateMode !== 'range' && (
            <OptionPicker
              label="Year"
              value={year}
              options={years.map((value) => ({ value, label: value }))}
              onChange={(value) => applyPeriod(dateMode, value + month.slice(4))}
            />
          )}
          {dateMode === 'month' && (
            <MonthPager month={month} onChange={(value) => applyPeriod('month', value)} />
          )}
          {dateMode === 'range' && (
            <Wrap>
              {dateFields.map(({ key, label }) => (
                <View key={key} style={{ flex: 1, minWidth: 120 }}>
                  <DatePicker
                    label={label}
                    value={filters[key]}
                    open={openDate === key}
                    onToggle={() => setOpenDate(openDate === key ? undefined : key)}
                    onClose={closeCalendar}
                    onChange={(value) => {
                      onChange({ [key]: value });
                      closeCalendar();
                    }}
                    optional
                  />
                </View>
              ))}
            </Wrap>
          )}
          <OptionPicker
            label="Category"
            value={category}
            options={[
              { value: '', label: 'All categories' },
              ...data.tables.categories.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            onChange={(category) => onChange({ category })}
          />
          {filtering && (
            <Wrap>
              <Button
                title="Clear filters"
                secondary
                onPress={() => {
                  setDateMode('range');
                  onChange({ category: '', from: '', until: '' });
                }}
              />
            </Wrap>
          )}
        </>
      )}
    </Card>
  );
}
