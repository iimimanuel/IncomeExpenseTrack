import { describe, expect, it } from 'vitest';
import {
  accountBalance,
  formatAmountInput,
  formatForexRate,
  monthlyTrendRange,
  parseAmountToFils,
  totals,
} from '../src/domain/finance';
import { decryptBackup, encryptBackup, makeBackup, parseBackup } from '../src/data/backup';
import { emptyTables } from '../src/domain/models';
import { randomBytes, createDecipheriv, createCipheriv, pbkdf2Sync } from 'node:crypto';

describe('money', () => {
  it('keeps a Forex conversion linked to its debit and counts it as investment', () => {
    const tables = emptyTables();
    tables.accounts[0].opening_fils = 5_000_000_000;
    tables.transactions = [
      {
        id: 1,
        type: 'expense',
        account_id: 1,
        date: '2026-11-15',
        description: 'Forex conversion',
        amount_fils: 1_500_000_000,
        forex_currency: 'USD',
        forex_received_fils: 95_250,
      },
    ];
    const restored = parseBackup(JSON.stringify(makeBackup(tables, 'IDR'))).tables;
    expect(restored.transactions[0]).toMatchObject({
      forex_currency: 'USD',
      forex_received_fils: 95_250,
    });
    expect(accountBalance(restored.accounts[0], restored)).toBe(3_500_000_000);
    expect(totals(restored.transactions)).toEqual({
      income: 0,
      expense: 0,
      investment: 1_500_000_000,
    });
    expect(formatForexRate(1_500_000_000, 95_250, 'USD', false)).toBe('1 USD = IDR 15,748.031496');
    expect(formatForexRate(1_500_000_000, 95_250, 'USD', true)).not.toContain('15,748');
    expect(() => parseBackup(JSON.stringify(makeBackup(tables, 'USD')))).toThrow(/require IDR/);
  });
  it('credits a foreign-currency investment account while tracking the contribution in the spending currency', () => {
    const tables = emptyTables();
    tables.accounts[0].opening_fils = 200_000;
    tables.accounts.push({
      id: 2,
      kind: 'investment',
      name: 'Broker',
      currency: 'EUR',
      opening_fils: 10_000,
    });
    tables.transactions.push({
      id: 1,
      account_id: 1,
      type: 'expense',
      date: '2026-11-15',
      description: 'Contribution',
      amount_fils: 100_000,
      forex_received_fils: 90_000,
      forex_currency: 'EUR',
      investment_account_id: 2,
      investment_source_currency: 'USD',
    });
    const restored = parseBackup(JSON.stringify(makeBackup(tables, 'USD'))).tables;
    expect(
      restored.categories.find((category) => category.id === restored.transactions[0].category_id)
        ?.name,
    ).toBe('Investment');
    expect(accountBalance(restored.accounts[0], restored)).toBe(100_000);
    expect(accountBalance(restored.accounts[1], restored)).toBe(100_000);
    expect(totals(restored.transactions, '2026-11-01', '2026-11-30').investment).toBe(100_000);
    expect(totals(restored.transactions, '2026-12-01', '2026-12-31').investment).toBe(0);
    expect(formatForexRate(100_000, 90_000, 'EUR', false, 'USD')).toBe('1 EUR = USD 1.111111');
  });
  it('groups amount input while keeping editing signs and decimal digits intact', () => {
    expect(formatAmountInput('1234567.25')).toBe('1,234,567.25');
    expect(formatAmountInput('-1234.')).toBe('-1,234.');
    expect(formatAmountInput('-')).toBe('-');
    expect(formatAmountInput('1,234.005')).toBe('1,234.005');
    expect(parseAmountToFils(formatAmountInput('1234567.25'))).toBe(1234567250);
  });
  it('accepts upstream decimal and thousands rules', () => {
    expect(parseAmountToFils('1,250.5')).toBe(1250500);
    expect(parseAmountToFils('12,5')).toBeNull();
    expect(parseAmountToFils('0')).toBeNull();
  });
  it('keeps income and expense totals separate', () =>
    expect(
      totals([
        { id: 1, amount_fils: 1000, type: 'income', date: '2026-01-01', description: 'salary' },
        { id: 2, amount_fils: 250, type: 'expense', date: '2026-01-02', description: 'tea' },
      ]),
    ).toEqual({ income: 1000, expense: 250, investment: 0 }));
});
describe('monthly trend range', () => {
  it('includes January through December in the selected year even before December', () => {
    expect(monthlyTrendRange('2026-11-01', '2026-11-27', 12)).toEqual({
      start: '2026-01-01',
      end: '2026-12-01',
    });
    expect(monthlyTrendRange('2025-03-01', '2026-11-27', 12)).toEqual({
      start: '2025-01-01',
      end: '2025-12-01',
    });
  });

  it('keeps the six-month view anchored to the current range or an older selection', () => {
    expect(monthlyTrendRange('2025-02-01', '2026-11-27', 6)).toEqual({
      start: '2025-01-01',
      end: '2025-06-01',
    });
    expect(monthlyTrendRange('2026-09-01', '2026-11-27', 6)).toEqual({
      start: '2026-06-01',
      end: '2026-11-01',
    });
    expect(monthlyTrendRange('2025-12-01', '2026-11-27', 6)).toEqual({
      start: '2025-07-01',
      end: '2025-12-01',
    });
  });
});
describe('backup compatibility', () => {
  it('round-trips a v5 plaintext backup', () => {
    const backup = makeBackup(emptyTables(), 'USD');
    expect(parseBackup(JSON.stringify(backup)).currency).toBe('USD');
  });
  it('round-trips an encrypted backup and independently decrypts with Node crypto', async () => {
    const backup = makeBackup(emptyTables(), 'JOD');
    const encrypted = await encryptBackup(backup, 'correct horse', randomBytes);
    expect((await decryptBackup(encrypted, 'correct horse')).tables.accounts[0].name).toBe('Cash');
    await expect(decryptBackup(encrypted, 'wrong')).rejects.toThrow();
    const doc = JSON.parse(encrypted),
      bytes = Buffer.from(doc.data, 'base64');
    const key = pbkdf2Sync('correct horse', Buffer.from(doc.salt, 'base64'), 200000, 32, 'sha256');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(doc.nonce, 'base64'));
    decipher.setAuthTag(bytes.subarray(-16));
    expect(
      JSON.parse(
        Buffer.concat([decipher.update(bytes.subarray(0, -16)), decipher.final()]).toString(),
      ).currency,
    ).toBe('JOD');
  });
});
