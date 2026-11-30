import type { Tables, Transaction } from './models';
import { newId } from './models';

export const isDeposit = (row: Transaction) => Boolean(row.deposit_ref);
export function depositGroups(rows: Transaction[]) {
  const groups = new Map<string, Transaction[]>();
  for (const row of rows)
    if (row.deposit_ref) groups.set(row.deposit_ref, [...(groups.get(row.deposit_ref) ?? []), row]);
  return [...groups].map(([reference, entries]) => {
    const placed = entries
      .filter((t) => t.type === 'expense')
      .reduce((n, t) => n + t.amount_fils, 0);
    const returned = entries
      .filter((t) => t.type === 'income')
      .reduce((n, t) => n + t.amount_fils, 0);
    const closing = entries.find((t) => t.deposit_closed === 1);
    return {
      reference,
      entries,
      placed,
      returned,
      outstanding: Math.max(0, placed - returned),
      closed: Boolean(closing),
      closing,
      interest: closing ? returned - placed : 0,
    };
  });
}
export function reportingTransactions(rows: Transaction[]): Transaction[] {
  const ordinary = rows.filter((row) => !isDeposit(row));
  for (const group of depositGroups(rows)) {
    if (!group.closing || !group.interest) continue;
    ordinary.push({
      ...group.closing,
      deposit_ref: undefined,
      deposit_closed: undefined,
      type: group.interest > 0 ? 'income' : 'expense',
      amount_fils: Math.abs(group.interest),
      description: `Deposit ${group.interest > 0 ? 'interest' : 'loss'}: ${group.reference}`,
    });
  }
  return ordinary;
}
export function categorizeDeposits(tables: Tables) {
  const entries = tables.transactions.filter(isDeposit);
  if (!entries.length) return;
  let category = tables.categories.find((c) => c.purpose === 'time-deposit');
  if (!category) {
    let name = 'Time deposit';
    let suffix = 2;
    while (tables.categories.some((c) => c.name.toLowerCase() === name.toLowerCase()))
      name = `Time deposit ${suffix++}`;
    category = {
      id: newId(tables.categories),
      name,
      type: 'expense',
      color: '#64748b',
      purpose: 'time-deposit',
    };
    tables.categories.push(category);
  }
  for (const entry of entries) entry.category_id = category.id;
}
export function validateDeposits(tables: Tables) {
  for (const entry of tables.transactions) {
    if (entry.deposit_closed != null && !entry.deposit_ref)
      throw new Error('A deposit closing flag requires a deposit reference.');
    if (!entry.deposit_ref) continue;
    if (
      !entry.deposit_ref.trim() ||
      entry.deposit_ref !== entry.deposit_ref.trim() ||
      entry.deposit_ref.length > 120
    )
      throw new Error('Use a deposit reference of 1–120 characters without surrounding spaces.');
    if (
      entry.forex_currency != null ||
      entry.investment_account_id != null ||
      entry.loan_id != null ||
      entry.circle_id != null
    )
      throw new Error('Time deposits cannot also be investment, loan, or circle entries.');
    if (entry.deposit_closed === 1 && entry.type !== 'income')
      throw new Error('Close a deposit on its final money-in entry.');
  }
  for (const group of depositGroups(tables.transactions)) {
    if (!group.placed)
      throw new Error(`Deposit ${group.reference}: record money out before a return.`);
    if (group.entries.filter((t) => t.deposit_closed === 1).length > 1)
      throw new Error(`Deposit ${group.reference} has more than one closing entry.`);
    const first = group.entries
      .filter((t) => t.type === 'expense')
      .map((t) => t.date)
      .sort()[0];
    if (group.entries.some((t) => t.date < first))
      throw new Error('Deposit returns cannot precede placement.');
    if (group.closing && group.entries.some((t) => t.date > group.closing!.date))
      throw new Error(
        'Deposit entries cannot be dated after its closing return. Use a new reference for a renewal.',
      );
    if (!Number.isSafeInteger(group.placed) || !Number.isSafeInteger(group.returned))
      throw new Error('Deposit total is too large.');
  }
}
