import React, { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import {
  Button,
  Card,
  Choice,
  Input,
  Page,
  Progress,
  Row,
  Txt,
  Wrap,
  usePalette,
} from './components';
import { useApp, safely } from './context';
import { Forms } from './forms';
import {
  accountBalance,
  addMonths,
  budgetSpent,
  categoryTreeIds,
  circleTotals,
  dayAfter,
  formatMoney,
  loanTotals,
  nextOccurrence,
  occurrence,
  periodRange,
  today,
  totals,
} from '../domain/finance';
import { deleteCategory, addTransaction } from '../domain/actions';
import { type Tables, type Transaction, type Category } from '../domain/models';
export type Screen =
  | 'Home'
  | 'Activity'
  | 'Accounts'
  | 'Categories'
  | 'Merchants'
  | 'Budgets'
  | 'Recurring'
  | 'Loans'
  | 'Savings circles'
  | 'Settings';
export function confirm(title: string, detail: string, action: () => Promise<unknown>) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${detail}`)) void safely(action);
    return;
  }
  Alert.alert(title, detail, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Confirm', style: 'destructive', onPress: () => void safely(action) },
  ]);
}
export function useMoney() {
  const { data, hidden } = useApp();
  return (n: number) => formatMoney(n, data.settings.currency, hidden);
}
export function TransactionRows({ rows, forms }: { rows: Transaction[]; forms: Forms }) {
  const { data, change } = useApp();
  const money = useMoney();
  return (
    <>
      {rows.length === 0 && <Txt muted>No entries yet.</Txt>}
      {rows.map((t) => (
        <View key={t.id}>
          <Row
            title={t.description || 'Untitled entry'}
            detail={`${t.date} · ${t.type} · ${data.tables.categories.find((c) => c.id === t.category_id)?.name ?? 'Uncategorized'}${t.merchant ? ` · ${t.merchant}` : ''}`}
            value={money(t.type === 'income' ? t.amount_fils : -t.amount_fils)}
            onPress={() => forms.transaction(t)}
          />
          <Wrap>
            <Button title="Edit" secondary onPress={() => forms.transaction(t)} />
            <Button
              title="Delete"
              secondary
              onPress={() =>
                confirm('Delete entry?', t.description, () =>
                  change((data) => ({
                    ...data,
                    transactions: data.transactions.filter((r) => r.id !== t.id),
                  })),
                )
              }
            />
          </Wrap>
        </View>
      ))}
    </>
  );
}
function Bars({ values }: { values: { label: string; amount: number; second?: number }[] }) {
  const p = usePalette(),
    money = useMoney();
  const max = Math.max(1, ...values.map((v) => Math.max(v.amount, v.second ?? 0)));
  return (
    <View style={{ gap: 12 }}>
      {values.map((v) => (
        <View key={v.label} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={12}>{v.label}</Txt>
            <Txt size={12} muted>
              {money(v.amount)}
              {v.second !== undefined ? ` / ${money(v.second)}` : ''}
            </Txt>
          </View>
          <View style={{ height: 7, backgroundColor: p.line, borderRadius: 4 }}>
            <View
              style={{
                height: 7,
                width: `${(v.amount / max) * 100}%`,
                backgroundColor: p.accent,
                borderRadius: 4,
              }}
            />
          </View>
          {v.second !== undefined && (
            <View style={{ height: 7, backgroundColor: p.line, borderRadius: 4 }}>
              <View
                style={{
                  height: 7,
                  width: `${(v.second / max) * 100}%`,
                  backgroundColor: p.green,
                  borderRadius: 4,
                }}
              />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
export function Home({ forms, go }: { forms: Forms; go: (s: Screen) => void }) {
  const { data } = useApp(),
    t = data.tables,
    money = useMoney(),
    p = usePalette();
  const [month, setMonth] = useState(today().slice(0, 7) + '-01');
  const range = periodRange('monthly', month),
    summary = totals(t.transactions, ...range);
  const expense = t.transactions.filter(
    (t) => t.type === 'expense' && t.date >= range[0] && t.date <= range[1],
  );
  const group = (key: (t: Transaction) => string) => {
    const map = new Map<string, number>();
    for (const r of expense) {
      const k = key(r);
      map.set(k, (map.get(k) ?? 0) + r.amount_fils);
    }
    return [...map]
      .map(([label, amount]) => ({ label, amount }))
      .sort((a, b) => b.amount - a.amount);
  };
  const merchants = group((t) => t.merchant || 'No merchant');
  const year = totals(t.transactions, today().slice(0, 4) + '-01-01', today());
  const cards: Record<string, React.ReactNode> = {
    Accounts: (
      <>
        {t.accounts
          .filter((a) => !a.closed)
          .map((a) => (
            <Row
              key={a.id}
              title={a.name}
              detail={a.kind}
              value={money(accountBalance(a, t))}
              onPress={() => go('Accounts')}
            />
          ))}
      </>
    ),
    Loans: (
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
    ),
    'Savings circles': (
      <>
        <Row
          title="Owed to you"
          value={money(
            t.circles.reduce(
              (s, c) => s + Math.max(0, -circleTotals(c, t.transactions).position),
              0,
            ),
          )}
        />
        <Row
          title="You owe"
          value={money(
            t.circles.reduce(
              (s, c) => s + Math.max(0, circleTotals(c, t.transactions).position),
              0,
            ),
          )}
        />
        <Button title="View circles" secondary onPress={() => go('Savings circles')} />
      </>
    ),
    Categories: (
      <Bars
        values={group((r) => {
          const c = t.categories.find((c) => c.id === r.category_id);
          return (
            t.categories.find((p) => p.id === c?.parent_id)?.name ?? c?.name ?? 'Uncategorized'
          );
        })}
      />
    ),
    Merchants: (
      <Bars
        values={[
          ...merchants.slice(0, 5),
          ...(merchants.length > 5
            ? [{ label: 'Other', amount: merchants.slice(5).reduce((s, m) => s + m.amount, 0) }]
            : []),
        ]}
      />
    ),
    'Income vs spending': (
      <Bars
        values={[
          { label: 'Income', amount: summary.income },
          { label: 'Spending', amount: summary.expense },
        ]}
      />
    ),
    'Monthly trend': (
      <>
        <Txt muted size={12}>
          Spending / income
        </Txt>
        <Bars
          values={Array.from({ length: 6 }, (_, i) => {
            const m = addMonths(today().slice(0, 7) + '-01', i - 5),
              s = totals(t.transactions, ...periodRange('monthly', m));
            return { label: m.slice(0, 7), amount: s.expense, second: s.income };
          })}
        />
      </>
    ),
    'Daily spending': (
      <Bars
        values={Array.from({ length: 30 }, (_, i) => {
          const d = dayAfter(today(), i - 29);
          return { label: d, amount: totals(t.transactions, d, d).expense };
        })}
      />
    ),
    'Month comparison': (
      <Bars
        values={[
          {
            label: 'This month to date',
            amount: totals(t.transactions, today().slice(0, 7) + '-01', today()).expense,
          },
          {
            label: 'Last month to same day',
            amount: totals(
              t.transactions,
              addMonths(today().slice(0, 7) + '-01', -1),
              addMonths(today(), -1),
            ).expense,
          },
        ]}
      />
    ),
    'Weekday averages': (
      <Bars
        values={['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label, index) => {
          const dates = Array.from({ length: 31 }, (_, i) => dayAfter(range[0], i)).filter(
            (d) => d <= range[1] && new Date(d + 'T00:00:00Z').getUTCDay() === index,
          );
          return {
            label,
            amount: Math.round(
              expense.filter((r) => dates.includes(r.date)).reduce((s, r) => s + r.amount_fils, 0) /
                Math.max(1, dates.length),
            ),
          };
        })}
      />
    ),
    'Recent activity': (
      <TransactionRows
        rows={t.transactions
          .slice()
          .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
          .slice(0, 5)}
        forms={forms}
      />
    ),
  };
  return (
    <Page>
      <View style={{ gap: 4 }}>
        <Txt size={12} muted>
          YOUR MONEY, AT A GLANCE
        </Txt>
        <Txt size={30} bold>
          Pocket Sense
        </Txt>
      </View>
      <Wrap>
        <Button title="←" secondary onPress={() => setMonth(addMonths(month, -1))} />
        <Txt bold>{month.slice(0, 7)}</Txt>
        <Button title="→" secondary onPress={() => setMonth(addMonths(month, 1))} />
        <Button title="+ New entry" onPress={() => forms.transaction()} />
      </Wrap>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {[
          ['Income', summary.income],
          ['Spent', summary.expense],
          ['Net', summary.income - summary.expense],
          ['Spent this year', year.expense],
        ].map(([label, value]) => (
          <View key={String(label)} style={{ minWidth: 145, flex: 1 }}>
            <Card>
              <Txt muted size={12}>
                {label}
              </Txt>
              <Txt bold size={23} color={label === 'Income' ? p.green : p.text}>
                {money(Number(value))}
              </Txt>
            </Card>
          </View>
        ))}
      </View>
      {data.settings.homeOrder
        .filter(
          (key) =>
            !data.settings.hiddenCards.includes(key) || ['Loans', 'Savings circles'].includes(key),
        )
        .map((key) =>
          cards[key] ? (
            <Card key={key} title={key}>
              {cards[key]}
            </Card>
          ) : null,
        )}
    </Page>
  );
}
export function Activity({ forms }: { forms: Forms }) {
  const { data } = useApp();
  const [query, setQuery] = useState(''),
    [type, setType] = useState('all'),
    [category, setCategory] = useState(''),
    [from, setFrom] = useState(''),
    [until, setUntil] = useState('');
  const rows = data.tables.transactions
    .filter(
      (t) =>
        (type === 'all' || t.type === type) &&
        (!category || t.category_id === Number(category)) &&
        (!from || t.date >= from) &&
        (!until || t.date <= until) &&
        `${t.description} ${t.merchant ?? ''}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  return (
    <Page>
      <Wrap>
        <Txt bold size={26}>
          Activity
        </Txt>
        <Button title="+ New entry" onPress={() => forms.transaction()} />
      </Wrap>
      <Input
        placeholder="Search descriptions and merchants"
        value={query}
        onChangeText={setQuery}
      />
      <Choice
        value={type}
        options={['all', 'expense', 'income'].map((value) => ({ value, label: value }))}
        onChange={setType}
      />
      <Wrap>
        <Input label="From (yyyy-MM-dd)" value={from} onChangeText={setFrom} />
        <Input label="To (yyyy-MM-dd)" value={until} onChangeText={setUntil} />
      </Wrap>
      <Choice
        value={category}
        options={[
          { value: '', label: 'All categories' },
          ...data.tables.categories.map((c) => ({ value: String(c.id), label: c.name })),
        ]}
        onChange={setCategory}
      />
      <Txt muted>{rows.length} entries</Txt>
      <Card>
        <TransactionRows rows={rows} forms={forms} />
      </Card>
    </Page>
  );
}
export function Accounts({ forms }: { forms: Forms }) {
  const { data, change, configure } = useApp(),
    t = data.tables,
    money = useMoney();
  const [selected, setSelected] = useState<number | null>(null);
  const removeTransfer = (id: number) =>
    confirm('Delete transfer?', 'Both account balances will be recalculated.', () =>
      change((t) => ({ ...t, transfers: t.transfers.filter((r) => r.id !== id) })),
    );
  return (
    <Page>
      <Wrap>
        <Txt bold size={26}>
          Accounts
        </Txt>
        <Button title="+ Account" onPress={() => forms.account()} />
        <Button
          title="Transfer"
          secondary
          onPress={() => void safely(async () => forms.transfer())}
        />
      </Wrap>
      {t.accounts.map((a) => (
        <Card key={a.id}>
          <Row
            title={a.name}
            detail={`${a.kind}${a.closed ? ' · Closed' : ''}${data.settings.defaultAccountId === a.id ? ' · Default' : ''}`}
            value={money(accountBalance(a, t))}
            onPress={() => setSelected(selected === a.id ? null : a.id)}
          />
          <Wrap>
            <Button title="Edit" secondary onPress={() => forms.account(a)} />
            {!a.closed && (
              <Button
                title="Set default"
                secondary
                onPress={() => void safely(() => configure({ defaultAccountId: a.id }))}
              />
            )}
            <Button
              title={a.closed ? 'Reopen' : 'Close'}
              secondary
              onPress={() =>
                a.closed
                  ? void safely(() =>
                      change((t) => ({
                        ...t,
                        accounts: t.accounts.map((x) => (x.id === a.id ? { ...x, closed: 0 } : x)),
                      })),
                    )
                  : forms.moveAccount(a, false)
              }
            />
            <Button title="Delete & move" secondary onPress={() => forms.moveAccount(a, true)} />
          </Wrap>
          {selected === a.id && (
            <TransactionRows
              rows={t.transactions.filter((r) => r.account_id === a.id)}
              forms={forms}
            />
          )}
        </Card>
      ))}
      <Card title="Transfers">
        {t.transfers.map((r) => (
          <View key={r.id}>
            <Row
              title={`${t.accounts.find((a) => a.id === r.from_account_id)?.name} → ${t.accounts.find((a) => a.id === r.to_account_id)?.name}`}
              detail={`${r.date} · ${r.note ?? ''}`}
              value={money(r.amount_fils)}
            />
            <Wrap>
              <Button title="Edit" secondary onPress={() => forms.transfer(r)} />
              <Button title="Delete" secondary onPress={() => removeTransfer(r.id)} />
            </Wrap>
          </View>
        ))}
        {!t.transfers.length && (
          <Txt muted>No transfers yet. Transfers do not count as income or spending.</Txt>
        )}
      </Card>
    </Page>
  );
}
export function Catalog({ kind, forms }: { kind: 'Categories' | 'Merchants'; forms: Forms }) {
  const { data, change } = useApp();
  const [query, setQuery] = useState('');
  const categories = kind === 'Categories';
  return (
    <Page>
      <Wrap>
        <Txt bold size={26}>
          {kind}
        </Txt>
        <Button title="+ Add" onPress={() => (categories ? forms.category() : forms.merchant())} />
      </Wrap>
      <Input placeholder="Search" value={query} onChangeText={setQuery} />
      <Card>
        {(categories ? data.tables.categories : data.tables.merchants)
          .filter((r) => r.name.toLowerCase().includes(query.toLowerCase()))
          .map((row) => (
            <View key={row.id}>
              <Row
                title={row.name}
                detail={
                  'type' in row
                    ? `${row.type} · ${data.tables.categories.find((c) => c.id === (row as Category).parent_id)?.name ?? 'Main category'}`
                    : undefined
                }
              />
              <Wrap>
                <Button
                  title="Edit"
                  secondary
                  onPress={() =>
                    'type' in row ? forms.category(row as Category) : forms.merchant(row)
                  }
                />
                <Button
                  title="Delete"
                  secondary
                  onPress={() =>
                    confirm(
                      `Delete ${row.name}?`,
                      categories
                        ? 'Entries remain uncategorized. Related budgets are removed and child categories become main categories.'
                        : 'Existing entries keep their merchant text.',
                      () =>
                        change((t) =>
                          categories
                            ? deleteCategory(t, row.id)
                            : { ...t, merchants: t.merchants.filter((m) => m.id !== row.id) },
                        ),
                    )
                  }
                />
              </Wrap>
            </View>
          ))}
      </Card>
    </Page>
  );
}
export function Planning({
  screen,
  forms,
}: {
  screen: 'Budgets' | 'Recurring' | 'Loans' | 'Savings circles';
  forms: Forms;
}) {
  const { data, change } = useApp(),
    t = data.tables,
    money = useMoney(),
    p = usePalette();
  const [filter, setFilter] = useState('all');
  const remove = (key: keyof Tables, id: number, linked?: 'loan_id' | 'circle_id') =>
    confirm(
      'Delete item?',
      linked
        ? 'This also deletes the associated entries and changes account balances.'
        : 'This item will be removed.',
      () =>
        change((t) => ({
          ...t,
          [key]: t[key].filter((r) => r.id !== id),
          transactions: linked ? t.transactions.filter((r) => r[linked] !== id) : t.transactions,
        })),
    );
  return (
    <Page>
      <Wrap>
        <Txt bold size={26}>
          {screen}
        </Txt>
        <Button
          title="+ Add"
          onPress={() =>
            screen === 'Budgets'
              ? forms.budget()
              : screen === 'Recurring'
                ? forms.recurring()
                : screen === 'Loans'
                  ? forms.loan()
                  : forms.circle()
          }
        />
      </Wrap>
      {screen === 'Loans' && (
        <Choice
          value={filter}
          options={['all', 'unsettled', 'settled'].map((value) => ({ value, label: value }))}
          onChange={setFilter}
        />
      )}
      {screen === 'Budgets' &&
        t.budgets.map((b) => {
          const category = t.categories.find((c) => c.id === b.category_id)!;
          const range = periodRange(b.period ?? 'monthly');
          const spent = budgetSpent(
            b,
            categoryTreeIds(category, t.categories),
            t.transactions,
            ...range,
          );
          return (
            <Card key={b.id} title={category.name}>
              <Txt muted>
                {b.period} · {range.join(' — ')}
              </Txt>
              <Txt bold>
                {money(spent)} / {money(b.limit_fils)}
              </Txt>
              <Progress value={spent / b.limit_fils} />
              <Txt color={spent > b.limit_fils ? p.red : p.muted}>
                {spent > b.limit_fils ? 'Over budget' : 'Remaining'}:{' '}
                {money(Math.abs(b.limit_fils - spent))}
              </Txt>
              <Wrap>
                <Button title="Edit" secondary onPress={() => forms.budget(b)} />
                <Button title="Delete" secondary onPress={() => remove('budgets', b.id)} />
              </Wrap>
            </Card>
          );
        })}
      {screen === 'Recurring' &&
        t.recurring_expenses.map((r) => (
          <Card key={r.id} title={r.description}>
            <Row
              title={money(r.amount_fils)}
              detail={`${r.type ?? 'expense'} · ${r.frequency} · ${r.active === 0 ? 'Paused' : `Next ${nextOccurrence(r.anchor_date, r.frequency, today())}`}`}
            />
            <Txt muted>{r.notes}</Txt>
            {r.reminder_days != null && (
              <Txt muted>
                Reminder: {r.reminder_days} days before ·{' '}
                {String(Math.floor((r.due_time ?? 540) / 60)).padStart(2, '0')}:
                {String((r.due_time ?? 540) % 60).padStart(2, '0')}
              </Txt>
            )}
            <Wrap>
              <Button
                title="Post entry"
                onPress={() =>
                  confirm('Post recurring entry?', `Record ${r.description} dated today?`, () =>
                    change((t) =>
                      addTransaction(t, {
                        amount_fils: r.amount_fils,
                        type: r.type ?? 'expense',
                        date: today(),
                        description: r.description,
                        merchant: r.merchant,
                        category_id: r.category_id,
                        account_id: t.accounts.some((a) => a.id === r.account_id && !a.closed)
                          ? r.account_id
                          : data.settings.defaultAccountId,
                      }),
                    ),
                  )
                }
              />
              <Button
                title={r.active === 0 ? 'Resume' : 'Pause'}
                secondary
                onPress={() =>
                  void safely(() =>
                    change((t) => ({
                      ...t,
                      recurring_expenses: t.recurring_expenses.map((x) =>
                        x.id === r.id ? { ...x, active: x.active === 0 ? 1 : 0 } : x,
                      ),
                    })),
                  )
                }
              />
              <Button title="Edit" secondary onPress={() => forms.recurring(r)} />
              <Button title="Delete" secondary onPress={() => remove('recurring_expenses', r.id)} />
            </Wrap>
          </Card>
        ))}
      {screen === 'Loans' &&
        t.loans
          .filter(
            (l) =>
              filter === 'all' ||
              loanTotals(l, t.transactions).remaining > 0 === (filter === 'unsettled'),
          )
          .map((l) => {
            const s = loanTotals(l, t.transactions);
            return (
              <Card key={l.id} title={l.person}>
                <Txt muted>
                  {l.direction === 'lent' ? 'Lent to' : 'Borrowed from'} ·{' '}
                  {l.due_date ? `Due ${l.due_date}` : 'No due date'}
                </Txt>
                <Row title={s.remaining ? 'Remaining' : 'Settled'} value={money(s.remaining)} />
                <Txt muted>
                  Principal {money(s.principal)} · Repaid {money(s.repaid)}
                </Txt>
                {Boolean(l.due_date) && l.due_date! < today() && s.remaining > 0 && (
                  <Txt color={p.red}>Overdue</Txt>
                )}
                <Txt muted>{l.note}</Txt>
                <Wrap>
                  {s.remaining > 0 && (
                    <Button title="Repay / settle" onPress={() => forms.repayment(l)} />
                  )}
                  <Button title="Edit" secondary onPress={() => forms.loan(l)} />
                  <Button
                    title="Delete"
                    secondary
                    onPress={() => remove('loans', l.id, 'loan_id')}
                  />
                </Wrap>
                <TransactionRows
                  rows={t.transactions.filter((r) => r.loan_id === l.id)}
                  forms={forms}
                />
              </Card>
            );
          })}
      {screen === 'Savings circles' &&
        t.circles.map((c) => {
          const s = circleTotals(c, t.transactions);
          return (
            <Card key={c.id} title={c.name}>
              <Txt muted>
                {c.rounds} participants · {c.frequency} · Turn {c.payout_round}
              </Txt>
              <Row title="Pot" value={money(s.pot)} />
              <Row title="Paid / remaining" value={`${money(s.paid)} / ${money(s.remaining)}`} />
              <Progress value={s.paid / s.pot} />
              <Row
                title={s.position > 0 ? 'You owe the circle' : 'Circle owes you'}
                value={money(Math.abs(s.position))}
              />
              <Txt muted>
                Payout due {occurrence(c.start_date, c.frequency, c.payout_round - 1)} · Before your
                turn: {money(c.contribution_fils * c.payout_round)} · After:{' '}
                {money(c.contribution_fils * (c.rounds - c.payout_round))}
              </Txt>
              <Wrap>
                {s.remaining > 0 && (
                  <Button title="Record payment" onPress={() => forms.circlePayment(c)} />
                )}
                {s.received < s.pot && (
                  <Button
                    title="Record payout"
                    secondary
                    onPress={() => forms.circlePayment(c, true)}
                  />
                )}
                <Button title="Edit" secondary onPress={() => forms.circle(c)} />
                <Button
                  title="Delete"
                  secondary
                  onPress={() => remove('circles', c.id, 'circle_id')}
                />
              </Wrap>
              {Array.from({ length: c.rounds }, (_, i) => {
                const due = occurrence(c.start_date, c.frequency, i);
                return (
                  <Row
                    key={i}
                    title={`Round ${i + 1}${i + 1 === c.payout_round ? ' · Your payout' : ''}`}
                    detail={`${due}${i < s.paidRounds ? ' · Paid' : i === s.paidRounds && s.partial ? ` · Partial ${money(s.partial)}` : due < today() ? ' · Overdue' : ''}`}
                    value={money(c.contribution_fils)}
                  />
                );
              })}
              <TransactionRows
                rows={t.transactions.filter((r) => r.circle_id === c.id)}
                forms={forms}
              />
            </Card>
          );
        })}
      {((screen === 'Budgets' && !t.budgets.length) ||
        (screen === 'Recurring' && !t.recurring_expenses.length) ||
        (screen === 'Loans' && !t.loans.length) ||
        (screen === 'Savings circles' && !t.circles.length)) && (
        <Card>
          <Txt muted>No items yet. Add one to get started.</Txt>
        </Card>
      )}
    </Page>
  );
}
