import { useApp } from './context';
import { isDeposit } from '../domain/deposits';
import { type EditorSpec, type Field, choices } from './editor';
import {
  newId,
  type Tables,
  type Transaction,
  type Category,
  type Account,
  type Budget,
  type RecurringExpense,
  type Loan,
  type Circle,
  type Transfer,
} from '../domain/models';
import {
  filsToDecimal,
  frequencies,
  parseAmountToFils,
  today,
  loanTotals,
  circleTotals,
  currencies,
  validForexAmount,
} from '../domain/finance';
import {
  addTransaction,
  circleEntry,
  loanEntry,
  renameMerchant,
  deleteCategory,
  closeAccount,
  deleteAccount,
} from '../domain/actions';
const text = (key: string, label: string, required = false): Field => ({ key, label, required });
const money = (key = 'amount', label = 'Amount'): Field => ({
  key,
  label,
  kind: 'money',
  required: true,
});
const date = (key = 'date', label = 'Date', required = true): Field => ({
  key,
  label,
  kind: 'date',
  required,
});
const select = (
  key: string,
  label: string,
  options: { value: string; label: string }[],
  required = true,
): Field => ({ key, label, kind: 'select', options, required });
const amount = (v: string) => parseAmountToFils(v)!;
const numberOrNull = (v: string | undefined) => (v ? Number(v) : null);
const forexCurrencies = choices([...new Set(['USD', 'IDR', 'EUR', 'SGD', ...currencies])]);
const reminderFields: Field[] = [
  select(
    'reminder_days',
    'Remind me',
    [
      { value: '', label: 'No reminder' },
      ...['0', '1', '3', '7'].map((value) => ({
        value,
        label: value === '0' ? 'On the day' : `${value} days before`,
      })),
    ],
    false,
  ),
  text('due_clock', 'Due time (HH:mm)'),
];
function reminder(v: Record<string, string>) {
  const clock = v.due_clock || '09:00';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) throw new Error('Due time must be HH:mm.');
  const [h, m] = clock.split(':').map(Number);
  return { reminder_days: numberOrNull(v.reminder_days), due_time: h * 60 + m };
}
function reminderInitial(row?: { reminder_days?: number | null; due_time?: number | null }) {
  const minutes = row?.due_time ?? 540;
  return {
    reminder_days: row?.reminder_days == null ? '' : String(row.reminder_days),
    due_clock: `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
  };
}
function replace<K extends keyof Tables>(t: Tables, key: K, row: Tables[K][number]): Tables {
  return { ...t, [key]: [...t[key].filter((x) => x.id !== row.id), row] };
}
function uniqueName(
  t: Tables,
  key: 'accounts' | 'categories' | 'merchants',
  name: string,
  id?: number,
) {
  if (t[key].some((x) => x.id !== id && x.name.toLowerCase() === name.trim().toLowerCase()))
    throw new Error('That name already exists.');
}
export function useForms(open: (spec: EditorSpec) => void) {
  const { data, change } = useApp();
  const t = data.tables;
  const defaultId = data.settings.defaultAccountId;
  const accounts = () =>
    t.accounts
      .filter((a) => !a.closed && a.kind !== 'investment')
      .map((a) => ({ value: String(a.id), label: `${a.name} · ${data.settings.currency}` }));
  const accountField = select('account_id', 'Account', accounts());
  const categories = () => [
    { value: '', label: 'Uncategorized' },
    ...t.categories.map((c) => ({ value: String(c.id), label: `${c.name} · ${c.type}` })),
  ];
  const categoryField = select('category_id', 'Category', categories(), false);
  const typeField = select('type', 'Type', choices(['expense', 'income']));
  const validCategory = (id: number | null, type: string) => {
    if (
      id != null &&
      t.categories.find((c) => c.id === id)?.purpose !== 'time-deposit' &&
      t.categories.find((c) => c.id === id)?.type !== type
    )
      throw new Error('Choose a category matching the entry type.');
  };
  return {
    transaction(row?: Transaction, prefill: Partial<Record<string, string>> = {}) {
      const destinations = t.accounts
        .filter(
          (a) => a.kind === 'investment' && (!a.closed || a.id === row?.investment_account_id),
        )
        .map((a) => ({ value: String(a.id), label: `${a.name} · ${a.currency}` }));
      const canLink =
        row?.type === 'expense' && !isDeposit(row) && row.loan_id == null && row.circle_id == null;
      open({
        title: row ? 'Edit entry' : 'New entry',
        presentation: row && !row.forex_currency ? undefined : 'sheet',
        fields: [
          typeField,
          money(),
          ...(!row?.forex_currency && row?.loan_id == null && row?.circle_id == null
            ? [
                select('tracking', 'Category treatment', [
                  { value: 'ordinary', label: 'Ordinary income / spending' },
                  { value: 'deposit', label: 'Time deposit — principal excluded' },
                ]),
                {
                  ...text('deposit_ref', 'Deposit reference (same for money out and in)', true),
                  visibleWhen: (v: Record<string, string>) => v.tracking === 'deposit',
                  hint: 'Use a unique name for each deposit, e.g. BCA November 2026. Expense = money out; income = money in.',
                },
                {
                  ...select('deposit_closed', 'Final return / close deposit', [
                    { value: '0', label: 'No — still active' },
                    { value: '1', label: 'Yes — recognize in minus out as interest' },
                  ]),
                  visibleWhen: (v: Record<string, string>) =>
                    v.tracking === 'deposit' && v.type === 'income',
                },
              ]
            : []),
          ...(canLink
            ? [
                select(
                  'investment_account_id',
                  'Investment account',
                  [{ value: '', label: 'None' }, ...destinations],
                  false,
                ),
                ...(row?.forex_currency && !row.investment_account_id
                  ? [select('forex_currency', 'Recorded currency', forexCurrencies)]
                  : []),
                {
                  ...money('forex_received', 'Amount received'),
                  required: false,
                  hint: 'Enter the amount in the investment account currency. Leave blank if both accounts use the same currency.',
                },
              ]
            : []),
          text('description', 'Description', true),
          date(),
          {
            ...categoryField,
            visibleWhen: (values) => !values.investment_account_id && values.tracking !== 'deposit',
          },
          text('merchant', 'Merchant (existing or new)'),
          accountField,
        ],
        initial: {
          type: row?.type ?? 'expense',
          tracking: row?.deposit_ref ? 'deposit' : 'ordinary',
          deposit_ref: row?.deposit_ref ?? '',
          deposit_closed: String(row?.deposit_closed ?? 0),
          amount: row ? filsToDecimal(row.amount_fils) : '',
          forex_currency: row?.forex_currency ?? 'USD',
          investment_account_id: String(row?.investment_account_id ?? ''),
          forex_received: row?.forex_received_fils ? filsToDecimal(row.forex_received_fils) : '',
          description: row?.description ?? '',
          date: row?.date ?? today(),
          category_id: String(row?.category_id ?? ''),
          merchant: row?.merchant ?? '',
          account_id: String(row?.account_id ?? defaultId),
          ...prefill,
        },
        remove: row && {
          title: 'Delete entry?',
          detail: row.description,
          action: () =>
            change((tables) => ({
              ...tables,
              transactions: tables.transactions.filter((entry) => entry.id !== row.id),
            })),
        },
        save: async (v) => {
          const cat =
            v.tracking === 'deposit' ||
            v.investment_account_id ||
            (row?.investment_account_id && v.category_id === String(row.category_id))
              ? null
              : numberOrNull(v.category_id);
          validCategory(cat, v.type);
          await change((t) => {
            const destinationId =
              v.tracking === 'deposit' ? null : numberOrNull(v.investment_account_id);
            const destination = t.accounts.find(
              (a) => a.id === destinationId && a.kind === 'investment',
            );
            if (
              destinationId != null &&
              (!destination || (destination.closed && destinationId !== row?.investment_account_id))
            )
              throw new Error('Choose an open investment account.');
            const sent = amount(v.amount);
            const sourceCurrency = data.settings.currency;
            const currency =
              destination?.currency ??
              (row?.forex_currency && !row.investment_account_id ? v.forex_currency : undefined);
            const received =
              v.tracking === 'deposit'
                ? undefined
                : v.forex_received
                  ? amount(v.forex_received)
                  : destination?.currency === sourceCurrency
                    ? sent
                    : undefined;
            if (destination && received === undefined)
              throw new Error('Enter the amount received.');
            if (
              received !== undefined &&
              (v.type !== 'expense' || !currency || !validForexAmount(currency, received))
            )
              throw new Error(
                'Choose an investment account for this debit and enter a valid received amount.',
              );
            const entry = {
              ...row,
              type: v.type as Transaction['type'],
              amount_fils: sent,
              deposit_ref: v.tracking === 'deposit' ? v.deposit_ref.trim() : undefined,
              deposit_closed:
                v.tracking === 'deposit'
                  ? v.type === 'income' && v.deposit_closed === '1'
                    ? (1 as const)
                    : (0 as const)
                  : undefined,
              forex_received_fils: received,
              forex_currency: received === undefined ? undefined : currency,
              investment_account_id: destination?.id,
              investment_source_currency: received === undefined ? undefined : sourceCurrency,
              description: v.description.trim(),
              date: v.date,
              category_id: cat,
              merchant: v.merchant?.trim() || null,
              account_id: Number(v.account_id),
            };
            if (!row) return addTransaction(t, entry);
            const added = addTransaction(
              { ...t, transactions: t.transactions.filter((x) => x.id !== row.id) },
              entry,
            );
            return {
              ...added,
              transactions: [
                ...t.transactions.filter((x) => x.id !== row.id),
                { ...entry, id: row.id },
              ],
            };
          });
        },
      });
    },
    category(row?: Category) {
      open({
        title: row ? 'Edit category' : 'New category',
        fields: [
          text('name', 'Name', true),
          typeField,
          text('color', 'Color (#rrggbb)', true),
          select(
            'parent_id',
            'Parent category',
            [
              { value: '', label: 'Main category' },
              ...t.categories
                .filter((c) => c.parent_id == null && c.id !== row?.id)
                .map((c) => ({ value: String(c.id), label: c.name })),
            ],
            false,
          ),
        ],
        initial: {
          name: row?.name ?? '',
          type: row?.type ?? 'expense',
          color: row?.color ?? '#6366f1',
          parent_id: String(row?.parent_id ?? ''),
        },
        remove: row && {
          title: `Delete ${row.name}?`,
          detail:
            'Entries remain uncategorized. Related budgets are removed and child categories become main categories.',
          action: () => change((tables) => deleteCategory(tables, row.id)),
        },
        save: async (v) => {
          await change((t) => {
            uniqueName(t, 'categories', v.name, row?.id);
            const parentId = numberOrNull(v.parent_id),
              parent = t.categories.find((c) => c.id === parentId);
            if (parent && parent.type !== v.type)
              throw new Error('Parent must have the same type.');
            if (parentId && t.categories.some((c) => c.parent_id === row?.id))
              throw new Error('A category with children cannot become a subcategory.');
            if (
              row &&
              row.type !== v.type &&
              (t.transactions.some((r) => r.category_id === row.id) ||
                t.recurring_expenses.some((r) => r.category_id === row.id) ||
                t.budgets.some((b) => b.category_id === row.id) ||
                t.categories.some((c) => c.parent_id === row.id))
            )
              throw new Error('Keep the type of a category already in use.');
            return replace(t, 'categories', {
              ...row,
              id: row?.id ?? newId(t.categories),
              name: v.name.trim(),
              type: v.type as Category['type'],
              color: v.color,
              parent_id: parentId,
            });
          });
        },
      });
    },
    merchant(row?: { id: number; name: string }) {
      open({
        title: row ? 'Rename merchant' : 'New merchant',
        fields: [text('name', 'Name', true)],
        initial: { name: row?.name ?? '' },
        remove: row && {
          title: `Delete ${row.name}?`,
          detail: 'Existing entries keep their merchant text.',
          action: () =>
            change((tables) => ({
              ...tables,
              merchants: tables.merchants.filter((merchant) => merchant.id !== row.id),
            })),
        },
        save: async (v) => {
          await change((t) => {
            uniqueName(t, 'merchants', v.name, row?.id);
            return row
              ? renameMerchant(t, row.id, v.name.trim())
              : {
                  ...t,
                  merchants: [...t.merchants, { id: newId(t.merchants), name: v.name.trim() }],
                };
          });
        },
      });
    },
    account(row?: Account) {
      const kinds = ['cash', 'bank', 'savings', 'card', 'ewallet', 'investment'] as const;
      open({
        title: row ? 'Edit account' : 'Add account',
        presentation: 'sheet',
        fields: [
          text('name', 'Name', true),
          select(
            'kind',
            'Account type',
            kinds
              .filter((kind) => !row || (kind === 'investment') === (row.kind === 'investment'))
              .map((kind) => ({ value: kind, label: kind === 'investment' ? 'Investment' : kind })),
          ),
          {
            ...select('currency', 'Account currency', forexCurrencies),
            visibleWhen: (values) => values.kind === 'investment',
          },
          {
            key: 'opening',
            label: 'Opening balance (negative allowed)',
            kind: 'balance',
            required: true,
          },
        ],
        initial: {
          name: row?.name ?? '',
          kind: row?.kind ?? 'bank',
          currency: row?.currency ?? 'USD',
          opening: row ? filsToDecimal(row.opening_fils) : '0',
        },
        save: async (v) => {
          const investment = v.kind === 'investment';
          const negative = v.opening.startsWith('-');
          const opening = v.opening === '0' ? 0 : parseAmountToFils(v.opening.replace(/^[-+]/, ''));
          if (opening === null) throw new Error('Invalid opening balance.');
          await change((t) => {
            uniqueName(t, 'accounts', v.name, row?.id);
            if (
              investment &&
              row &&
              row.currency !== v.currency &&
              (row.opening_fils !== 0 ||
                t.transactions.some((entry) => entry.investment_account_id === row.id))
            )
              throw new Error('Keep the currency of an account with a balance or contributions.');
            if (investment && opening !== 0 && !validForexAmount(v.currency, opening))
              throw new Error('Use the correct decimal places for the account currency.');
            return replace(t, 'accounts', {
              ...row,
              id: row?.id ?? newId(t.accounts),
              name: v.name.trim(),
              kind: v.kind as Account['kind'],
              currency: investment ? v.currency : undefined,
              opening_fils: negative ? -opening : opening,
              closed: row?.closed ?? 0,
            });
          });
        },
      });
    },
    transfer(row?: Transfer, targetId?: number) {
      const currency = data.settings.currency;
      const destinations = t.accounts.filter((a) => !a.closed || a.id === row?.to_account_id);
      if (destinations.length < 2) throw new Error('Add a second open account first.');
      const investmentCurrency = (id: string) =>
        destinations.find((a) => a.id === Number(id) && a.kind === 'investment')?.currency;
      open({
        title: row ? 'Edit transfer' : 'Transfer',
        presentation: 'sheet',
        fields: [
          select('from', 'From', accounts()),
          select(
            'to',
            'To',
            destinations.map((a) => ({
              value: String(a.id),
              label: `${a.name} · ${a.currency ?? currency}`,
            })),
          ),
          money('amount', `Amount sent (${currency})`),
          {
            ...money('received', 'Amount received'),
            hint: 'Enter the amount in the destination account currency. This transfer will be categorized as Investment.',
            visibleWhen: (values) => {
              const targetCurrency = investmentCurrency(values.to);
              return Boolean(targetCurrency && targetCurrency !== currency);
            },
          },
          date(),
          text('note', 'Note'),
        ],
        initial: {
          from: String(row?.from_account_id ?? defaultId),
          to: String(row?.to_account_id ?? targetId ?? ''),
          amount: row ? filsToDecimal(row.amount_fils) : '',
          date: row?.date ?? today(),
          note: row?.note ?? '',
        },
        save: async (v) => {
          if (v.from === v.to) throw new Error('Choose two different accounts.');
          await change((t) => {
            const destination = t.accounts.find((a) => a.id === Number(v.to));
            if (!destination || (destination.closed && destination.id !== row?.to_account_id))
              throw new Error('Choose an open destination account.');
            const sent = amount(v.amount);
            if (destination.kind === 'investment') {
              const targetCurrency = destination.currency!;
              const received = targetCurrency === currency ? sent : amount(v.received);
              if (!validForexAmount(targetCurrency, received))
                throw new Error('Enter a valid received amount in the destination currency.');
              return addTransaction(
                row ? { ...t, transfers: t.transfers.filter((entry) => entry.id !== row.id) } : t,
                {
                  type: 'expense',
                  account_id: Number(v.from),
                  amount_fils: sent,
                  forex_received_fils: received,
                  forex_currency: targetCurrency,
                  investment_source_currency: currency,
                  investment_account_id: destination.id,
                  date: v.date,
                  description: v.note.trim() || `Transfer to ${destination.name}`,
                },
              );
            }
            return replace(t, 'transfers', {
              ...row,
              id: row?.id ?? newId(t.transfers),
              from_account_id: Number(v.from),
              to_account_id: Number(v.to),
              amount_fils: sent,
              date: v.date,
              note: v.note,
              created_at: row?.created_at ?? new Date().toISOString(),
            });
          });
        },
      });
    },
    moveAccount(row: Account, remove: boolean) {
      open({
        title: remove ? 'Delete account and move history' : 'Close account and move balance',
        presentation: 'sheet',
        fields: [
          select(
            'into',
            'Move into',
            accounts().filter((a) => a.value !== String(row.id)),
          ),
        ],
        initial: { into: '' },
        confirmLabel: remove ? 'Move and delete' : 'Move and close',
        save: async (v) => {
          await change((t) =>
            remove
              ? deleteAccount(t, row.id, Number(v.into))
              : closeAccount(t, row.id, Number(v.into)),
          );
        },
      });
    },
    budget(row?: Budget) {
      open({
        title: row ? 'Edit budget' : 'New budget',
        fields: [
          select(
            'category_id',
            'Expense category',
            t.categories
              .filter((c) => c.type === 'expense' && c.purpose !== 'time-deposit')
              .map((c) => ({ value: String(c.id), label: c.name })),
          ),
          money('limit', 'Limit'),
          select('period', 'Period', choices(['monthly', 'weekly'])),
        ],
        initial: {
          category_id: String(row?.category_id ?? ''),
          limit: row ? filsToDecimal(row.limit_fils) : '',
          period: row?.period ?? 'monthly',
        },
        save: async (v) => {
          await change((t) => {
            if (
              t.budgets.some(
                (b) =>
                  b.id !== row?.id &&
                  b.category_id === Number(v.category_id) &&
                  (b.period ?? 'monthly') === v.period,
              )
            )
              throw new Error('This category already has a budget for this period.');
            return replace(t, 'budgets', {
              ...row,
              id: row?.id ?? newId(t.budgets),
              category_id: Number(v.category_id),
              limit_fils: amount(v.limit),
              period: v.period as Budget['period'],
            });
          });
        },
      });
    },
    recurring(row?: RecurringExpense) {
      open({
        title: row ? 'Edit recurring item' : 'New recurring item',
        fields: [
          text('description', 'Description', true),
          typeField,
          money(),
          select('frequency', 'Repeat', choices(frequencies)),
          date('anchor_date', 'First due date'),
          categoryField,
          text('merchant', 'Merchant'),
          accountField,
          text('notes', 'Notes'),
          ...reminderFields,
        ],
        initial: {
          description: row?.description ?? '',
          type: row?.type ?? 'expense',
          amount: row ? filsToDecimal(row.amount_fils) : '',
          frequency: row?.frequency ?? 'monthly',
          anchor_date: row?.anchor_date ?? today(),
          category_id: String(row?.category_id ?? ''),
          merchant: row?.merchant ?? '',
          account_id: String(row?.account_id ?? defaultId),
          notes: row?.notes ?? '',
          ...reminderInitial(row),
        },
        save: async (v) => {
          const cat = numberOrNull(v.category_id);
          validCategory(cat, v.type);
          const rem = reminder(v);
          await change((t) =>
            replace(t, 'recurring_expenses', {
              ...row,
              id: row?.id ?? newId(t.recurring_expenses),
              description: v.description.trim(),
              type: v.type as RecurringExpense['type'],
              amount_fils: amount(v.amount),
              frequency: v.frequency as RecurringExpense['frequency'],
              anchor_date: v.anchor_date,
              category_id: cat,
              merchant: v.merchant,
              account_id: Number(v.account_id),
              notes: v.notes,
              active: row?.active ?? 1,
              ...rem,
            }),
          );
        },
      });
    },
    loan(row?: Loan) {
      open({
        title: row ? 'Edit loan' : 'New loan',
        fields: [
          text('person', 'Person', true),
          ...(!row
            ? [
                select('direction', 'Direction', choices(['lent', 'borrowed'])),
                money(),
                date(),
                accountField,
              ]
            : []),
          date('due_date', 'Due date (optional)', false),
          text('note', 'Note'),
          ...reminderFields,
        ],
        initial: {
          person: row?.person ?? '',
          direction: row?.direction ?? 'lent',
          amount: '',
          date: today(),
          account_id: String(defaultId),
          due_date: row?.due_date ?? '',
          note: row?.note ?? '',
          ...reminderInitial(row),
        },
        save: async (v) => {
          const rem = reminder(v);
          if (rem.reminder_days !== null && !v.due_date)
            throw new Error('A loan reminder requires a due date.');
          await change((t) => {
            const loan: Loan = {
              ...row,
              id: row?.id ?? newId(t.loans),
              person: v.person.trim(),
              direction: row?.direction ?? (v.direction as Loan['direction']),
              due_date: v.due_date || null,
              note: v.note,
              ...rem,
            };
            const next = replace(t, 'loans', loan);
            return row
              ? next
              : loanEntry(next, loan, amount(v.amount), v.date, Number(v.account_id), false);
          });
        },
      });
    },
    repayment(row: Loan) {
      open({
        title: `Repayment · ${row.person}`,
        fields: [money(), date(), accountField],
        initial: {
          amount: filsToDecimal(loanTotals(row, t.transactions).remaining),
          date: today(),
          account_id: String(defaultId),
        },
        save: async (v) => {
          await change((t) =>
            loanEntry(t, row, amount(v.amount), v.date, Number(v.account_id), true),
          );
        },
      });
    },
    circle(row?: Circle) {
      open({
        title: row ? 'Edit savings circle' : 'New savings circle',
        fields: [
          text('name', 'Name', true),
          money('contribution', 'Contribution per round'),
          {
            key: 'rounds',
            label: 'Participants / rounds (1–120)',
            kind: 'integer',
            required: true,
          },
          select('frequency', 'Frequency', choices(frequencies.slice(0, 3))),
          date('start_date', 'First payment date'),
          { key: 'payout_round', label: 'Your payout round', kind: 'integer', required: true },
          text('note', 'Note'),
          ...reminderFields,
        ],
        initial: {
          name: row?.name ?? '',
          contribution: row ? filsToDecimal(row.contribution_fils) : '',
          rounds: String(row?.rounds ?? 12),
          frequency: row?.frequency ?? 'monthly',
          start_date: row?.start_date ?? today(),
          payout_round: String(row?.payout_round ?? 1),
          note: row?.note ?? '',
          ...reminderInitial(row),
        },
        save: async (v) => {
          const rem = reminder(v);
          await change((t) =>
            replace(t, 'circles', {
              ...row,
              id: row?.id ?? newId(t.circles),
              name: v.name.trim(),
              contribution_fils: amount(v.contribution),
              rounds: Number(v.rounds),
              frequency: v.frequency as Circle['frequency'],
              start_date: v.start_date,
              payout_round: Number(v.payout_round),
              note: v.note,
              ...rem,
            }),
          );
        },
      });
    },
    circlePayment(row: Circle, payout = false) {
      const summary = circleTotals(row, t.transactions);
      open({
        title: payout ? `Payout · ${row.name}` : `Payment · ${row.name}`,
        fields: [money(), date(), accountField],
        initial: {
          amount: filsToDecimal(
            payout
              ? summary.pot - summary.received
              : Math.min(summary.remaining, row.contribution_fils - summary.partial),
          ),
          date: today(),
          account_id: String(defaultId),
        },
        save: async (v) => {
          await change((t) =>
            circleEntry(t, row, amount(v.amount), v.date, Number(v.account_id), payout),
          );
        },
      });
    },
  };
}
export type Forms = ReturnType<typeof useForms>;
