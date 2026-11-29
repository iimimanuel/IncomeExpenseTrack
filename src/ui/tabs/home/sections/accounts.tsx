import React, { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { safely, useApp } from '../../../context';
import { useMoney } from '../../../transaction-rows';
import { Button, IconButton, Row, Txt, Wrap, usePalette } from '../../../components';
import { accountBalance, formatMoney } from '../../../../domain/finance';
import { AccountActions } from '../../../account-actions';
import { AccountIcon } from '../../../account-icon';
import type { DashboardSectionProps } from '../types';
import { BottomSheet, ModalBackdrop } from '../../../bottom-sheet';
import { BatchedRows } from '../../../batched-rows';
import { Transfers } from './transfers';
import { InvestmentHistory } from './investment-history';

export function AccountsSection({ forms }: Pick<DashboardSectionProps, 'forms'>) {
  const {
    data: { tables: t, settings },
    change,
    configure,
    hidden,
  } = useApp();
  const money = useMoney();
  const p = usePalette();
  const [selectedId, setSelectedId] = useState<number>();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [investmentOpen, setInvestmentOpen] = useState(false);
  const account = t.accounts.find((item) => item.id === selectedId);
  const recent = account
    ? t.transactions
        .filter(
          (entry) => entry.account_id === account.id || entry.investment_account_id === account.id,
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
        .slice(0, 5)
    : [];
  const close = () => setSelectedId(undefined);
  const balance = (a: (typeof t.accounts)[number]) =>
    formatMoney(accountBalance(a, t), a.currency ?? settings.currency, hidden);
  return (
    <>
      <AccountActions forms={forms} />
      <View style={{ flexDirection: 'row', gap: 8, width: '100%', maxWidth: 360 }}>
        <View style={{ flex: 1 }}>
          <Button title="Transfer history" secondary onPress={() => setHistoryOpen(true)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Investment history" secondary onPress={() => setInvestmentOpen(true)} />
        </View>
      </View>
      <BatchedRows items={t.accounts}>
        {(visible) =>
          visible.map((a) => (
            <Row
              key={a.id}
              title={a.name}
              detail={`${a.kind} · ${a.currency ?? settings.currency}${a.closed ? ' · Closed' : ''}${settings.defaultAccountId === a.id ? ' · Default' : ''}`}
              leading={<AccountIcon kind={a.kind} />}
              value={balance(a)}
              accessibilityLabel={`Show ${a.name} summary`}
              onPress={() => setSelectedId(a.id)}
            />
          ))
        }
      </BatchedRows>
      {historyOpen && (
        <BottomSheet title="Transfer history" busy={false} close={() => setHistoryOpen(false)}>
          <Transfers forms={forms} close={() => setHistoryOpen(false)} />
        </BottomSheet>
      )}
      {investmentOpen && (
        <BottomSheet title="Investment history" busy={false} close={() => setInvestmentOpen(false)}>
          <InvestmentHistory forms={forms} close={() => setInvestmentOpen(false)} />
        </BottomSheet>
      )}
      {account && (
        <Modal animationType="slide" transparent onRequestClose={close}>
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'flex-end',
            }}
          >
            <ModalBackdrop onPress={close} />
            <SafeAreaView
              edges={['left', 'right', 'bottom']}
              style={{
                width: '100%',
                maxWidth: 624,
                maxHeight: '85%',
                backgroundColor: p.card,
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
              }}
            >
              <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <AccountIcon kind={account.kind} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Txt bold heading size={18}>
                      {account.name}
                    </Txt>
                    <Txt muted size={11}>
                      {account.kind}
                    </Txt>
                  </View>
                  <IconButton label="Close account summary" icon="x" onPress={close} />
                </View>
                <Row title="Current balance" value={balance(account)} />
                <Wrap>
                  <Button
                    title="Edit account"
                    icon="edit-2"
                    secondary
                    onPress={() => {
                      close();
                      forms.account(account);
                    }}
                  />
                  {account.kind === 'investment' && !account.closed && (
                    <Button
                      title="Transfer in"
                      icon="repeat"
                      secondary
                      onPress={() => {
                        close();
                        void safely(async () => forms.transfer(undefined, account.id));
                      }}
                    />
                  )}
                  {account.kind !== 'investment' &&
                    !account.closed &&
                    settings.defaultAccountId !== account.id && (
                      <Button
                        title="Set default"
                        secondary
                        onPress={() =>
                          void safely(() => configure({ defaultAccountId: account.id }))
                        }
                      />
                    )}
                  <Button
                    title={account.closed ? 'Reopen' : 'Close account'}
                    secondary
                    onPress={() => {
                      if (account.closed || account.kind === 'investment')
                        void safely(() =>
                          change((tables) => ({
                            ...tables,
                            accounts: tables.accounts.map((item) =>
                              item.id === account.id
                                ? { ...item, closed: account.closed ? 0 : 1 }
                                : item,
                            ),
                          })),
                        );
                      else {
                        close();
                        forms.moveAccount(account, false);
                      }
                    }}
                  />
                  {account.kind !== 'investment' && (
                    <Button
                      title="Delete & move"
                      danger
                      secondary
                      onPress={() => {
                        close();
                        forms.moveAccount(account, true);
                      }}
                    />
                  )}
                </Wrap>
                <Txt bold>Recent activity</Txt>
                {recent.map((entry) => (
                  <Row
                    key={entry.id}
                    title={entry.description}
                    detail={entry.date}
                    value={
                      entry.investment_account_id === account.id
                        ? formatMoney(
                            entry.forex_received_fils ?? 0,
                            account.currency ?? settings.currency,
                            hidden,
                          )
                        : money(entry.type === 'expense' ? -entry.amount_fils : entry.amount_fils)
                    }
                  />
                ))}
                {recent.length === 0 && <Txt muted>No entries yet.</Txt>}
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      )}
    </>
  );
}
