import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { WebSocket as Client } from 'ws';
import { createRelay } from '../desktop/relay';
import {
  changedTransactions,
  encryptedChannel,
  parsePairing,
  revision,
  type Pairing,
} from '../src/connection/protocol';
import { applyPhoneChanges } from '../src/connection/transactions';
import { makeBackup, parseBackup } from '../src/data/backup';
import { emptyTables } from '../src/domain/models';

const pairing = (): Pairing => ({
  format: 'pocketsense-pair',
  version: 1,
  url: 'ws://192.168.1.2:5175/phone',
  session: randomBytes(16).toString('hex'),
  key: randomBytes(32).toString('hex'),
  expires: Date.now() + 600000,
});
const entry = {
  id: 1,
  type: 'expense' as const,
  amount_fils: 10000,
  date: '2026-11-30',
  description: 'Coffee',
  account_id: 1,
};
const open = (ws: Client) =>
  new Promise<void>((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });
const message = (ws: Client) =>
  new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Message timeout')), 3000);
    ws.once('message', (raw) => {
      clearTimeout(timer);
      resolve(raw.toString());
    });
  });

describe('encrypted PC connection', () => {
  it('accepts private LAN codes and rejects expired/public endpoints', () => {
    const p = pairing();
    expect(parsePairing(JSON.stringify(p))).toEqual(p);
    expect(() => parsePairing(JSON.stringify({ ...p, expires: Date.now() - 1 }))).toThrow(
      'expired',
    );
    expect(() => parsePairing(JSON.stringify({ ...p, url: 'ws://8.8.8.8:5175/phone' }))).toThrow(
      'private LAN',
    );
    expect(() =>
      parsePairing(JSON.stringify({ ...p, url: 'ws://192.168.1.999:5175/phone' })),
    ).toThrow();
  });
  it('authenticates messages, rejects replay, reflection, and wrong keys', () => {
    const p = pairing();
    const phone = encryptedChannel(p, 'phone', randomBytes);
    const pc = encryptedChannel(p, 'desktop', randomBytes);
    const raw = phone.seal({ kind: 'hello' });
    expect(raw).not.toContain('hello');
    expect(pc.open(raw)).toEqual({ kind: 'hello' });
    expect(() => pc.open(raw)).toThrow('replayed');
    expect(() => phone.open(raw)).toThrow('session');
    expect(() =>
      encryptedChannel({ ...p, key: randomBytes(32).toString('hex') }, 'desktop', randomBytes).open(
        raw,
      ),
    ).toThrow();
    const tampered = JSON.parse(phone.seal({ kind: 'hello' }));
    tampered.data = 'AAAA' + tampered.data.slice(4);
    expect(() => pc.open(JSON.stringify(tampered))).toThrow();
  });
  it('checks revisions before applying and keeps non-transaction data', () => {
    const t = emptyTables();
    t.transactions = [entry];
    t.transfers = [];
    const before = parseBackup(JSON.stringify(makeBackup(t, 'USD')));
    const edited = [{ ...before.tables.transactions[0], description: 'Edited' }];
    const after = applyPhoneChanges(before, revision(before), edited);
    expect(after.tables.accounts).toEqual(before.tables.accounts);
    expect(after.tables.transactions[0].description).toBe('Edited');
    expect(() => applyPhoneChanges(after, revision(before), edited)).toThrow('Phone data changed');
    expect(changedTransactions(before.tables.transactions, edited)).toEqual({
      added: 0,
      edited: 1,
      deleted: 0,
    });
  });
  it('relays encrypted snapshot, edit, and phone save acknowledgement end to end', async () => {
    const origin = 'http://127.0.0.1:5174';
    const relay = createRelay({ port: 0, host: '127.0.0.1', origin });
    const port = await relay.listen();
    let pc: Client | undefined, phone: Client | undefined;
    try {
      const forbidden = await fetch(`http://127.0.0.1:${port}/session`, {
        method: 'POST',
        headers: { Origin: 'https://untrusted.example' },
      });
      expect(forbidden.status).toBe(403);
      const response = await fetch(`http://127.0.0.1:${port}/session`, {
        method: 'POST',
        headers: { Origin: origin },
      });
      const info = (await response.json()) as { pairing: Pairing; token: string };
      const pcChannel = encryptedChannel(info.pairing, 'desktop', randomBytes);
      const phoneChannel = encryptedChannel(info.pairing, 'phone', randomBytes);
      pc = new Client(
        `ws://127.0.0.1:${port}/desktop?session=${info.pairing.session}&token=${info.token}`,
        { origin },
      );
      await open(pc);
      phone = new Client(`ws://127.0.0.1:${port}/phone?session=${info.pairing.session}`);
      await open(phone);
      let received = message(pc);
      phone.send(phoneChannel.seal({ kind: 'hello' }));
      expect(pcChannel.open(await received).kind).toBe('hello');
      received = message(phone);
      pc.send(pcChannel.seal({ kind: 'hello' }));
      expect(phoneChannel.open(await received).kind).toBe('hello');
      const t = emptyTables();
      t.transactions = [entry];
      const before = parseBackup(JSON.stringify(makeBackup(t, 'USD')));
      received = message(pc);
      phone.send(
        phoneChannel.seal({ kind: 'snapshot', backup: before, revision: revision(before) }),
      );
      const snapshot = pcChannel.open(await received);
      expect(snapshot.kind).toBe('snapshot');
      received = message(phone);
      pc.send(
        pcChannel.seal({
          kind: 'apply',
          requestId: 'test',
          revision: revision(before),
          transactions: [{ ...entry, description: 'Changed on PC' }],
        }),
      );
      const edit = phoneChannel.open(await received);
      if (edit.kind !== 'apply') throw new Error('Expected apply');
      const saved = applyPhoneChanges(before, edit.revision, edit.transactions);
      received = message(pc);
      phone.send(
        phoneChannel.seal({
          kind: 'result',
          requestId: edit.requestId,
          backup: saved,
          revision: revision(saved),
        }),
      );
      const result = pcChannel.open(await received);
      expect(result.kind).toBe('result');
      if (result.kind === 'result')
        expect(result.backup?.tables.transactions[0].description).toBe('Changed on PC');
      const disconnected = new Promise<void>((resolve) => phone!.once('close', () => resolve()));
      await fetch(`http://127.0.0.1:${port}/session`, {
        method: 'DELETE',
        headers: { Origin: origin },
      });
      await disconnected;
    } finally {
      pc?.terminate();
      phone?.terminate();
      await relay.close();
    }
  }, 10000);
});
