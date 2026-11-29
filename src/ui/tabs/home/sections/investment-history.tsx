import React from 'react';
import { Pressable, View } from 'react-native';
import { formatForexRate, formatMoney, isForexConversion } from '../../../../domain/finance';
import { BatchedRows } from '../../../batched-rows';
import { Icon, Row, Txt, usePalette } from '../../../components';
import { useApp } from '../../../context';
import type { DashboardSectionProps } from '../types';
import { HistoryEntryHeader } from './history-entry-header';

export function InvestmentHistory({
  forms,
  close,
  groupByAccount = false,
}: Pick<DashboardSectionProps, 'forms'> & { close: () => void; groupByAccount?: boolean }) {
  const { data, hidden } = useApp();
  const p = usePalette();
  const accounts = new Map(data.tables.accounts.map((account) => [account.id, account.name]));
  const entries = data.tables.transactions
    .filter(isForexConversion)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const invested = entries.reduce((sum, entry) => sum + entry.amount_fils, 0);
  const receivedTotals = new Map<string, { title: string; currency: string; amount: number }>();
  for (const entry of entries) {
    const destination = accounts.get(entry.investment_account_id ?? -1);
    const currency = entry.forex_currency;
    const key = groupByAccount ? `${entry.investment_account_id ?? ''}:${currency}` : currency;
    receivedTotals.set(key, {
      title: groupByAccount
        ? (destination ?? `Unlinked · ${currency}`)
        : `Total ${currency} received`,
      currency,
      amount: (receivedTotals.get(key)?.amount ?? 0) + entry.forex_received_fils,
    });
  }

  return (
    <>
      <View style={{ paddingHorizontal: 12, borderRadius: 10, backgroundColor: p.tint }}>
        <Row
          title="Total invested"
          value={formatMoney(invested, data.settings.currency, hidden)}
          divider={receivedTotals.size > 0}
        />
        {Array.from(receivedTotals, ([key, { title, currency, amount }]) => (
          <Row
            key={key}
            title={title}
            value={formatMoney(amount, currency, hidden)}
            divider={false}
          />
        ))}
      </View>
      {entries.length === 0 ? (
        <Txt muted>
          No contributions yet. You can link a debit from Activity by choosing an investment
          account.
        </Txt>
      ) : (
        <BatchedRows items={entries}>
          {(visible) =>
            visible.map((entry) => {
              const sourceCurrency = entry.investment_source_currency ?? data.settings.currency;
              const sent = formatMoney(entry.amount_fils, sourceCurrency, hidden);
              const received = formatMoney(entry.forex_received_fils, entry.forex_currency, hidden);
              return (
                <Pressable
                  key={entry.id}
                  accessibilityRole="button"
                  onPress={() => {
                    close();
                    forms.transaction(entry);
                  }}
                  style={({ pressed }) => ({
                    gap: 10,
                    padding: 12,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: p.line,
                    backgroundColor: pressed ? p.tint : p.card,
                  })}
                >
                  <HistoryEntryHeader
                    date={entry.date}
                    from={accounts.get(entry.account_id ?? -1) ?? entry.description}
                    to={accounts.get(entry.investment_account_id ?? -1)}
                    actionIcon="chevron-right"
                  />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Txt muted size={10}>
                        Sent · {sourceCurrency}
                      </Txt>
                      <Txt bold size={13}>
                        {sent}
                      </Txt>
                    </View>
                    <Icon name="arrow-right" size={14} color={p.muted} />
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Txt muted size={10}>
                        Received · {entry.forex_currency}
                      </Txt>
                      <Txt bold color={p.investment} size={13}>
                        {received}
                      </Txt>
                    </View>
                  </View>
                  {sourceCurrency !== entry.forex_currency && (
                    <View style={{ paddingTop: 8, borderTopWidth: 1, borderColor: p.line }}>
                      <Txt muted size={11}>
                        {formatForexRate(
                          entry.amount_fils,
                          entry.forex_received_fils,
                          entry.forex_currency,
                          hidden,
                          sourceCurrency,
                        )}
                      </Txt>
                    </View>
                  )}
                </Pressable>
              );
            })
          }
        </BatchedRows>
      )}
    </>
  );
}
