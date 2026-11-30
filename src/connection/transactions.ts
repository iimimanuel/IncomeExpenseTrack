import type { Backup, Transaction } from '../domain/models';
import { newId } from '../domain/models';
import { makeBackup, parseBackup } from '../data/backup';
import { isForexConversion } from '../domain/finance';
import { revision } from './protocol';

export function applyPhoneChanges(
  previous: Backup,
  expectedRevision: string,
  transactions: Transaction[],
) {
  if (revision(previous) !== expectedRevision)
    throw new Error('Phone data changed. Refresh the PC copy and retry.');
  return validateEdit(previous, transactions);
}

export function validateEdit(previous: Backup, transactions: Transaction[]): Backup {
  const next = parseBackup(
    JSON.stringify(makeBackup({ ...previous.tables, transactions }, previous.currency)),
  );
  for (const loan of next.tables.loans) {
    const rows = next.tables.transactions.filter((t) => t.loan_id === loan.id);
    const principalType = loan.direction === 'lent' ? 'expense' : 'income';
    const principal = rows
      .filter((t) => t.type === principalType)
      .reduce((n, t) => n + t.amount_fils, 0);
    const repaid = rows
      .filter((t) => t.type !== principalType)
      .reduce((n, t) => n + t.amount_fils, 0);
    const oldRows = previous.tables.transactions.filter((t) => t.loan_id === loan.id);
    if (JSON.stringify(rows) !== JSON.stringify(oldRows) && repaid > principal)
      throw new Error(`Loan ${loan.person}: repayments cannot exceed principal.`);
  }
  for (const circle of next.tables.circles) {
    const rows = next.tables.transactions.filter((t) => t.circle_id === circle.id);
    const oldRows = previous.tables.transactions.filter((t) => t.circle_id === circle.id);
    const pot = circle.contribution_fils * circle.rounds;
    if (
      JSON.stringify(rows) !== JSON.stringify(oldRows) &&
      ['income', 'expense'].some(
        (type) => rows.filter((t) => t.type === type).reduce((n, t) => n + t.amount_fils, 0) > pot,
      )
    )
      throw new Error(`Circle ${circle.name}: linked amounts exceed its total.`);
  }
  for (const t of next.tables.transactions) {
    const category = next.tables.categories.find((c) => c.id === t.category_id);
    if (
      category &&
      category.purpose !== 'time-deposit' &&
      category.type !== t.type &&
      !isForexConversion(t)
    )
      throw new Error(`Transaction #${t.id}: category must match the transaction type.`);
  }
  for (const row of next.tables.transactions) {
    if (
      row.merchant &&
      !next.tables.merchants.some((m) => m.name.toLowerCase() === row.merchant!.toLowerCase())
    )
      next.tables.merchants.push({ id: newId(next.tables.merchants), name: row.merchant });
  }
  return next;
}

export function duplicateEntry(row: Transaction, id: number, date: string): Transaction {
  if (row.loan_id != null || row.circle_id != null)
    throw new Error('Linked loan and circle entries cannot be duplicated here.');
  const { uid: _uid, ...copy } = row;
  return { ...copy, id, date, created_at: new Date().toISOString() };
}
