import { gcm } from '@noble/ciphers/aes';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils';
import { sha256 } from '@noble/hashes/sha256';
import { fromByteArray, toByteArray } from 'base64-js';
import type { Backup, Transaction } from '../domain/models';

export type Pairing = {
  format: 'pocketsense-pair';
  version: 1;
  url: string;
  session: string;
  key: string;
  expires: number;
};
export type Message =
  | { kind: 'hello' }
  | { kind: 'snapshot'; backup: Backup; revision: string }
  | { kind: 'apply'; requestId: string; revision: string; transactions: Transaction[] }
  | { kind: 'result'; requestId: string; error?: string; backup?: Backup; revision?: string }
  | { kind: 'refresh' };

export function parsePairing(raw: string): Pairing {
  const p = JSON.parse(raw) as Pairing;
  if (
    !p ||
    p.format !== 'pocketsense-pair' ||
    p.version !== 1 ||
    !/^[a-f0-9]{64}$/.test(p.key) ||
    !/^[a-f0-9]{32}$/.test(p.session) ||
    !Number.isSafeInteger(p.expires) ||
    p.expires <= Date.now() ||
    p.expires > Date.now() + 11 * 60_000
  )
    throw new Error('Invalid or expired pairing code. Generate a new QR code on the PC.');
  const match = /^ws:\/\/((?:\d{1,3}\.){3}\d{1,3}):(\d+)\/phone$/.exec(p.url);
  if (!match) throw new Error('Pairing requires a local IPv4 network address.');
  const octets = match[1].split('.').map(Number);
  if (
    octets.some((n) => n > 255) ||
    !(
      octets[0] === 10 ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168) ||
      octets[0] === 127
    ) ||
    Number(match[2]) < 1 ||
    Number(match[2]) > 65535
  )
    throw new Error('Use a private LAN address for pairing.');
  return p;
}
export function revision(backup: Backup): string {
  return bytesToHex(
    sha256(utf8ToBytes(JSON.stringify({ currency: backup.currency, tables: backup.tables }))),
  );
}
export function changedTransactions(before: Transaction[], after: Transaction[]) {
  const old = new Map(before.map((t) => [t.id, JSON.stringify(t)]));
  const next = new Set(after.map((t) => t.id));
  return {
    added: after.filter((t) => !old.has(t.id)).length,
    edited: after.filter((t) => old.has(t.id) && old.get(t.id) !== JSON.stringify(t)).length,
    deleted: before.filter((t) => !next.has(t.id)).length,
  };
}
export function encryptedChannel(
  pairing: Pairing,
  sender: 'phone' | 'desktop',
  random: (n: number) => Uint8Array,
) {
  const key = hexToBytes(pairing.key);
  const receiveFrom = sender === 'phone' ? 'desktop' : 'phone';
  let sent = 0,
    received = 0;
  return {
    seal(message: Message): string {
      const nonce = random(12);
      const data = utf8ToBytes(
        JSON.stringify({ session: pairing.session, sender, seq: ++sent, message }),
      );
      return JSON.stringify({
        nonce: fromByteArray(nonce),
        data: fromByteArray(gcm(key, nonce).encrypt(data)),
      });
    },
    open(raw: string): Message {
      if (raw.length > 36 * 1024 * 1024) throw new Error('Connection message is too large.');
      const envelope = JSON.parse(raw);
      const nonce = toByteArray(envelope.nonce);
      if (nonce.length !== 12) throw new Error('Invalid encrypted message.');
      const bytes = gcm(key, nonce).decrypt(toByteArray(envelope.data));
      const value = JSON.parse(new TextDecoder().decode(bytes));
      if (
        value.session !== pairing.session ||
        value.sender !== receiveFrom ||
        !Number.isSafeInteger(value.seq) ||
        value.seq <= received
      )
        throw new Error('Rejected replayed or invalid session message.');
      if (
        !value.message ||
        !['hello', 'snapshot', 'apply', 'result', 'refresh'].includes(value.message.kind)
      )
        throw new Error('Unsupported connection message.');
      received = value.seq;
      return value.message as Message;
    },
    destroy() {
      key.fill(0);
    },
  };
}
