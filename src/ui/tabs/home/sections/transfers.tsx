import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Txt, usePalette } from '../../../components';
import { confirm, safely, useApp } from '../../../context';
import type { Forms } from '../../../forms';
import { SwipeActionsRow } from '../../../swipe-actions-row';
import { useMoney } from '../../../transaction-rows';
import { BatchedRows } from '../../../batched-rows';
import { HistoryEntryHeader } from './history-entry-header';

export function Transfers({ forms, close }: { forms: Forms; close: () => void }) {
  const { data, change } = useApp();
  const t = data.tables;
  const money = useMoney();
  const p = usePalette();
  const accounts = new Map(t.accounts.map((account) => [account.id, account.name]));
  const transfers = [...t.transfers].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const [openTransfer, setOpenTransfer] = useState<number | null>(null);
  const removeTransfer = (id: number) =>
    confirm('Delete transfer?', 'Both account balances will be recalculated.', () =>
      change((t) => ({ ...t, transfers: t.transfers.filter((r) => r.id !== id) })),
    );
  return (
    <View>
      {t.transfers.length ? (
        <View style={{ gap: 10 }}>
          <BatchedRows items={transfers}>
            {(visible) =>
              visible.map((r) => {
                const from = accounts.get(r.from_account_id) ?? 'Account';
                const to = accounts.get(r.to_account_id) ?? 'Account';
                const open = openTransfer === r.id;
                const setOpen = (revealed: boolean) =>
                  setOpenTransfer((current) =>
                    revealed ? r.id : current === r.id ? null : current,
                  );
                const amount = money(r.amount_fils);
                return (
                  <View
                    key={r.id}
                    style={{
                      borderWidth: 1,
                      borderColor: p.line,
                      borderRadius: 10,
                      overflow: 'hidden',
                    }}
                  >
                    <SwipeActionsRow
                      open={open}
                      onOpenChange={setOpen}
                      divider={false}
                      actions={[
                        {
                          label: 'Edit',
                          icon: 'edit-2',
                          onPress: () =>
                            void safely(async () => {
                              forms.transfer(r);
                              close();
                            }),
                        },
                        {
                          label: 'Delete',
                          icon: 'trash-2',
                          danger: true,
                          onPress: () => removeTransfer(r.id),
                        },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setOpen(!open)}
                        accessibilityLabel={`${open ? 'Hide' : 'Show'} actions for transfer from ${from} to ${to}, ${r.date}, ${amount}`}
                        aria-expanded={open}
                        style={({ pressed }) => ({
                          gap: 8,
                          padding: 12,
                          backgroundColor: pressed ? p.tint : p.card,
                        })}
                      >
                        <HistoryEntryHeader
                          date={r.date}
                          from={from}
                          to={to}
                          actionIcon="more-horizontal"
                        />
                        <Txt bold color={p.accent} size={13}>
                          {amount}
                        </Txt>
                        {r.note ? (
                          <Txt muted size={11}>
                            {r.note}
                          </Txt>
                        ) : null}
                      </Pressable>
                    </SwipeActionsRow>
                  </View>
                );
              })
            }
          </BatchedRows>
        </View>
      ) : (
        <Txt muted>No transfers yet. Transfers do not count as income or spending.</Txt>
      )}
    </View>
  );
}
