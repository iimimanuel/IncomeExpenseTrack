import { newId, type Tables, type Transaction, type Loan, type Circle } from './models';
import { accountBalance, circleTotals, loanTotals, today } from './finance';

export function deleteCategory(t: Tables, id: number): Tables {
  return {
    ...t,
    categories: t.categories
      .filter((c) => c.id !== id)
      .map((c) => (c.parent_id === id ? { ...c, parent_id: null } : c)),
    transactions: t.transactions.map((r) =>
      r.category_id === id ? { ...r, category_id: null } : r,
    ),
    recurring_expenses: t.recurring_expenses.map((r) =>
      r.category_id === id ? { ...r, category_id: null } : r,
    ),
    budgets: t.budgets.filter((b) => b.category_id !== id),
  };
}
export function renameMerchant(t: Tables, id: number, name: string): Tables {
  const old = t.merchants.find((m) => m.id === id);
  if (!old) throw new Error('Merchant not found.');
  if (t.merchants.some((m) => m.id !== id && m.name.toLowerCase() === name.toLowerCase()))
    throw new Error('Merchant already exists.');
  return {
    ...t,
    merchants: t.merchants.map((m) => (m.id === id ? { ...m, name } : m)),
    transactions: t.transactions.map((r) =>
      r.merchant === old.name ? { ...r, merchant: name } : r,
    ),
    recurring_expenses: t.recurring_expenses.map((r) =>
      r.merchant === old.name ? { ...r, merchant: name } : r,
    ),
  };
}
export function addTransaction(t: Tables, input: Omit<Transaction, 'id'>): Tables {
  let merchants = t.merchants;
  if (
    input.merchant &&
    !merchants.some((m) => m.name.toLowerCase() === input.merchant!.toLowerCase())
  )
    merchants = [...merchants, { id: newId(merchants), name: input.merchant }];
  return {
    ...t,
    merchants,
    transactions: [
      ...t.transactions,
      { ...input, id: newId(t.transactions), created_at: new Date().toISOString() },
    ],
  };
}
export function closeAccount(t: Tables, id: number, intoId: number): Tables {
  const a = t.accounts.find((a) => a.id === id),
    target = t.accounts.find((a) => a.id === intoId && !a.closed);
  if (!a || a.closed || !target || id === intoId)
    throw new Error('Choose a different open account.');
  const balance = accountBalance(a, t);
  return {
    ...t,
    accounts: t.accounts.map((a) => (a.id === id ? { ...a, closed: 1 } : a)),
    recurring_expenses: t.recurring_expenses.map((r) =>
      r.account_id === id ? { ...r, account_id: intoId } : r,
    ),
    transfers:
      balance === 0
        ? t.transfers
        : [
            ...t.transfers,
            {
              id: newId(t.transfers),
              from_account_id: balance > 0 ? id : intoId,
              to_account_id: balance > 0 ? intoId : id,
              amount_fils: Math.abs(balance),
              date: today(),
              note: 'Account closed',
              created_at: new Date().toISOString(),
            },
          ],
  };
}
export function deleteAccount(t: Tables, id: number, intoId: number): Tables {
  const source = t.accounts.find((a) => a.id === id),
    target = t.accounts.find((a) => a.id === intoId && !a.closed);
  if (!source || !target || id === intoId) throw new Error('Choose a different open account.');
  return {
    ...t,
    accounts: t.accounts
      .filter((a) => a.id !== id)
      .map((a) =>
        a.id === intoId ? { ...a, opening_fils: a.opening_fils + source.opening_fils } : a,
      ),
    transactions: t.transactions.map((r) =>
      r.account_id === id ? { ...r, account_id: intoId } : r,
    ),
    recurring_expenses: t.recurring_expenses.map((r) =>
      r.account_id === id ? { ...r, account_id: intoId } : r,
    ),
    transfers: t.transfers
      .map((r) => ({
        ...r,
        from_account_id: r.from_account_id === id ? intoId : r.from_account_id,
        to_account_id: r.to_account_id === id ? intoId : r.to_account_id,
      }))
      .filter((r) => r.from_account_id !== r.to_account_id),
  };
}
export function loanEntry(
  t: Tables,
  loan: Loan,
  amount: number,
  date: string,
  accountId: number,
  repayment: boolean,
): Tables {
  if (
    amount <= 0 ||
    !Number.isSafeInteger(amount) ||
    (repayment && amount > loanTotals(loan, t.transactions).remaining)
  )
    throw new Error('Repayment must be positive and no greater than the balance.');
  const type = (loan.direction === 'lent') !== repayment ? 'expense' : 'income';
  const category = t.categories.find(
    (c) => c.uid === `default:${type === 'expense' ? 'loansPaid' : 'loansReceived'}`,
  );
  return addTransaction(t, {
    amount_fils: amount,
    type,
    date,
    description: `Payment ${type === 'expense' ? 'for' : 'from'} ${loan.person}`,
    loan_id: loan.id,
    account_id: accountId,
    category_id: category?.id,
  });
}
export function circleEntry(
  t: Tables,
  circle: Circle,
  amount: number,
  date: string,
  accountId: number,
  payout: boolean,
): Tables {
  const summary = circleTotals(circle, t.transactions);
  if (
    amount <= 0 ||
    !Number.isSafeInteger(amount) ||
    amount > (payout ? summary.pot - summary.received : summary.remaining)
  )
    throw new Error('Amount exceeds the remaining circle balance.');
  const type = payout ? 'income' : 'expense',
    category = t.categories.find(
      (c) => c.uid === `default:${payout ? 'circlePayouts' : 'circlePayments'}`,
    );
  return addTransaction(t, {
    amount_fils: amount,
    type,
    date,
    description: `${payout ? 'Payout from' : 'Payment to'} ${circle.name}`,
    circle_id: circle.id,
    account_id: accountId,
    category_id: category?.id,
  });
}
