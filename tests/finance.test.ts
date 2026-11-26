import { describe, expect, it } from 'vitest';
import { parseAmountToFils, totals } from '../src/domain/finance';
import { decryptBackup, encryptBackup, makeBackup, parseBackup } from '../src/data/backup';
import { emptyTables } from '../src/domain/models';
import { randomBytes, createDecipheriv, createCipheriv, pbkdf2Sync } from 'node:crypto';

describe('money', () => {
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
    ).toEqual({ income: 1000, expense: 250 }));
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
