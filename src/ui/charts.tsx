import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { formatMoney } from '../domain/finance';
import { Button, Row, Txt, Wrap, usePalette } from './components';
import { useApp } from './context';

const plotHeight = 124;
const tick = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });
const compactTick = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const shortMonth = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const longMonth = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const shortDate = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const calendarDate = (date: string) => new Date(`${date}T00:00:00Z`);

function chartCeiling(amount: number) {
  if (amount <= 0) return 1000;
  const magnitude = 10 ** Math.floor(Math.log10(amount));
  const step = [1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= amount) ?? 10;
  return Math.ceil(step * magnitude);
}

function ChartPlot({
  ceiling,
  hidden,
  children,
  labels,
}: {
  ceiling: number;
  hidden: boolean;
  children: React.ReactNode;
  labels: React.ReactNode;
}) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <View style={{ height: plotHeight, minWidth: 36, justifyContent: 'space-between' }}>
        {[ceiling, ceiling / 2, 0].map((level) => {
          const amount = level / 1000;
          return (
            <Txt key={level} muted size={10}>
              {hidden ? '•••' : (amount >= 1000 ? compactTick : tick).format(amount)}
            </Txt>
          );
        })}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <View style={{ height: plotHeight }}>
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFillObject, { justifyContent: 'space-between' }]}
          >
            {[0, 1, 2].map((line) => (
              <View key={line} style={{ height: 1, backgroundColor: p.line }} />
            ))}
          </View>
          {children}
        </View>
        {labels}
      </View>
    </View>
  );
}

type MonthTotals = { date: string; income: number; expense: number; investment: number };

export function MonthlyTrend({
  months,
  selected,
  onChange,
}: {
  months: MonthTotals[];
  selected: string;
  onChange: (month: string) => void;
}) {
  const p = usePalette();
  const { data, hidden } = useApp();
  const { width } = useWindowDimensions();
  const annual = months.length > 6;
  const compactLabels = annual && width < 600;
  const ceiling = chartCeiling(
    Math.max(
      ...months.map(({ income, expense, investment }) => Math.max(income, expense, investment)),
    ),
  );
  const month = months.find(({ date }) => date === selected) ?? months[months.length - 1];
  const series = [
    { label: 'Income', key: 'income' },
    { label: 'Spending', key: 'expense' },
    { label: 'Investment', key: 'investment' },
  ] as const;
  return (
    <>
      <ChartPlot
        ceiling={ceiling}
        hidden={hidden}
        labels={
          <View style={{ flexDirection: 'row' }}>
            {months.map(({ date }, index) => (
              <View key={date} style={{ flex: 1, alignItems: 'center' }}>
                {(!compactLabels || index % 2 === 0 || index === months.length - 1) && (
                  <Txt
                    size={compactLabels ? 8 : 10}
                    muted={date !== selected}
                    bold={date === selected}
                  >
                    {shortMonth.format(calendarDate(date))}
                  </Txt>
                )}
              </View>
            ))}
          </View>
        }
      >
        <View style={{ flex: 1, flexDirection: 'row' }}>
          {months.map((value) => (
            <Pressable
              key={value.date}
              accessibilityRole="button"
              accessibilityLabel={longMonth.format(calendarDate(value.date))}
              aria-pressed={value.date === selected}
              onPress={() => onChange(value.date)}
              style={({ pressed }) => ({
                flex: 1,
                borderRadius: 8,
                backgroundColor: pressed || value.date === selected ? p.tint : 'transparent',
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'center',
                paddingHorizontal: annual ? 2 : 4,
                gap: annual ? 2 : 3,
              })}
            >
              {series
                .filter(({ key }) => key !== 'investment' || value.investment > 0)
                .map(({ key }) => (
                  <View
                    key={key}
                    style={{
                      width: value.investment > 0 ? '24%' : '34%',
                      maxWidth: 19,
                      height: value[key]
                        ? Math.max(2, (value[key] / ceiling) * (plotHeight - 1))
                        : 0,
                      borderTopLeftRadius: 3,
                      borderTopRightRadius: 3,
                      backgroundColor: p[key],
                    }}
                  />
                ))}
            </Pressable>
          ))}
        </View>
      </ChartPlot>
      <View
        accessibilityLiveRegion="polite"
        style={{ paddingTop: 10, borderTopWidth: 1, borderColor: p.line, gap: 8 }}
      >
        <Txt bold size={12}>
          {longMonth.format(calendarDate(month.date))}
        </Txt>
        <Wrap>
          {series
            .filter(({ key }) => key !== 'investment' || month.investment > 0)
            .map(({ label, key }) => (
              <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: p[key] }} />
                <Txt size={11} color={p[key]}>
                  {label} {formatMoney(month[key], data.settings.currency, hidden)}
                </Txt>
              </View>
            ))}
        </Wrap>
      </View>
    </>
  );
}

export function DailySpending({
  values,
}: {
  values: { date: string; amount: number; investment: number }[];
}) {
  const p = usePalette();
  const { data, hidden } = useApp();
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState(0);
  const ceiling = chartCeiling(
    Math.max(...values.map(({ amount, investment }) => Math.max(amount, investment))),
  );
  const total = values.reduce((sum, { amount }) => sum + amount, 0);
  const investmentTotal = values.reduce((sum, { investment }) => sum + investment, 0);
  const baseline = plotHeight - 1;
  const lineFor = (key: 'amount' | 'investment') =>
    values
      .map((value, index) => {
        const x = (index / Math.max(1, values.length - 1)) * width;
        const y = baseline - (value[key] / ceiling) * (plotHeight - 3);
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  const line = lineFor('amount');
  return (
    <>
      <ChartPlot
        ceiling={ceiling}
        hidden={hidden}
        labels={
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Txt muted size={10}>
              {shortDate.format(calendarDate(values[0].date))}
            </Txt>
            <Txt muted size={10}>
              {shortDate.format(calendarDate(values[values.length - 1].date))}
            </Txt>
          </View>
        }
      >
        <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ flex: 1 }}>
          {width > 0 && (
            <Svg width={width} height={plotHeight} accessible={false}>
              <Path
                d={`${line} L${width},${baseline} L0,${baseline} Z`}
                fill={p.expense}
                opacity={0.12}
              />
              <Path
                d={line}
                stroke={p.expense}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {investmentTotal > 0 && (
                <Path
                  d={lineFor('investment')}
                  stroke={p.investment}
                  fill="none"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  strokeLinejoin="round"
                />
              )}
            </Svg>
          )}
        </View>
      </ChartPlot>
      <View style={{ paddingTop: 10, borderTopWidth: 1, borderColor: p.line, gap: 8 }}>
        <Txt bold size={12} color={p.expense}>
          {'30-day spending ' + formatMoney(total, data.settings.currency, hidden)}
        </Txt>
        {investmentTotal > 0 && (
          <Txt bold size={12} color={p.investment}>
            {'30-day investment ' + formatMoney(investmentTotal, data.settings.currency, hidden)}
          </Txt>
        )}
        <Wrap>
          <Button
            title={expanded ? 'Hide daily amounts' : 'Show daily amounts'}
            secondary
            onPress={() => setExpanded(!expanded)}
          />
        </Wrap>
        {expanded && (
          <ScrollView
            accessibilityLabel="Daily amounts"
            nestedScrollEnabled
            showsVerticalScrollIndicator
            style={{ maxHeight: 216, borderTopWidth: 1, borderColor: p.line }}
          >
            {values.map(({ date, amount, investment }) => (
              <Row
                key={date}
                title={shortDate.format(calendarDate(date))}
                value={formatMoney(amount, data.settings.currency, hidden)}
                valueColor={amount ? p.expense : undefined}
                detail={
                  investment > 0
                    ? 'Invested ' + formatMoney(investment, data.settings.currency, hidden)
                    : undefined
                }
              />
            ))}
          </ScrollView>
        )}
      </View>
    </>
  );
}
