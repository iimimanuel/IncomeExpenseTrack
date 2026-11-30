import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import type { Backup } from '../src/domain/models';
import { parseBackup } from '../src/data/backup';
import {
  encryptedChannel,
  parsePairing,
  revision,
  type Message,
  type Pairing,
} from '../src/connection/protocol';

type Session = { pairing: Pairing; token: string; addresses: string[]; port: number };
type Props = {
  doc: Backup | null;
  dirty: boolean;
  hasDraft: boolean;
  onData: (data: Backup, source: string) => void;
  onPending: (pending: boolean) => void;
};
export function PhoneConnection(props: Props) {
  const latest = useRef(props);
  latest.current = props;
  const [session, setSession] = useState<Session | null>(null);
  const [qr, setQr] = useState('');
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState('Not connected');
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [starting, setStarting] = useState(false);
  const [base, setBase] = useState('');
  const active = useRef<{ ws: WebSocket; channel: ReturnType<typeof encryptedChannel> } | null>(
    null,
  );
  const requestId = useRef<string | null>(null);
  const pairing = session
    ? { ...session.pairing, url: `ws://${address || '127.0.0.1'}:${session.port}/phone` }
    : null;
  useEffect(() => {
    let cancelled = false;
    if (pairing)
      void QRCode.toDataURL(JSON.stringify(pairing), {
        width: 270,
        margin: 2,
        errorCorrectionLevel: 'M',
      })
        .then((url) => {
          if (!cancelled) setQr(url);
        })
        .catch(() => setError('Could not generate QR code.'));
    return () => {
      cancelled = true;
    };
  }, [session, address]);
  function stop(revoke = true) {
    const c = active.current;
    active.current = null;
    if (c) {
      c.ws.onclose = null;
      c.ws.onmessage = null;
      c.ws.close();
      c.channel.destroy();
    }
    requestId.current = null;
    setConnected(false);
    setSending(false);
    latest.current.onPending(false);
    setSession(null);
    setQr('');
    setBase('');
    setStatus('Disconnected. Your local workspace is retained.');
    if (revoke) void fetch('http://127.0.0.1:5175/session', { method: 'DELETE' }).catch(() => {});
  }
  useEffect(
    () => () => {
      const c = active.current;
      active.current = null;
      c?.ws.close();
      c?.channel.destroy();
    },
    [],
  );
  async function start() {
    if (latest.current.hasDraft) {
      setError('Save or cancel the open transaction draft before pairing.');
      return;
    }
    if (
      (latest.current.dirty || latest.current.hasDraft) &&
      !window.confirm(
        'Connecting a phone will replace the current workspace after approval. Export your local edits first. Continue?',
      )
    )
      return;
    setStarting(true);
    setError('');
    try {
      stop(false);
      const response = await fetch('http://127.0.0.1:5175/session', { method: 'POST' });
      if (!response.ok)
        throw new Error(
          'Pairing server rejected the request. Open the console at http://127.0.0.1:5174/.',
        );
      const info = (await response.json()) as Session;
      parsePairing(JSON.stringify(info.pairing));
      setSession(info);
      setAddress(info.addresses[0] ?? '127.0.0.1');
      latest.current.onPending(true);
      const channel = encryptedChannel(info.pairing, 'desktop', (n) =>
        crypto.getRandomValues(new Uint8Array(n)),
      );
      const ws = new WebSocket(
        `ws://127.0.0.1:${info.port}/desktop?session=${info.pairing.session}&token=${info.token}`,
      );
      active.current = { ws, channel };
      ws.onopen = () =>
        setStatus('Scan the QR in phone Settings → Manage on PC. Code expires in 10 minutes.');
      ws.onmessage = (event) => {
        try {
          const message = channel.open(String(event.data));
          if (message.kind === 'hello') {
            ws.send(channel.seal({ kind: 'hello' }));
            setStatus('Phone approved — receiving records…');
          } else if (message.kind === 'snapshot' || message.kind === 'result') {
            if (message.kind === 'result') {
              if (message.requestId !== requestId.current)
                throw new Error('Unexpected save confirmation. Refresh the phone copy.');
              requestId.current = null;
              setSending(false);
              latest.current.onPending(false);
              if (message.error) {
                setError(message.error);
                setStatus('Changes were not applied. Local edits are retained.');
                return;
              }
            }
            if (!message.backup || !message.revision) throw new Error('Invalid phone snapshot.');
            const backup = parseBackup(JSON.stringify(message.backup));
            if (revision(backup) !== message.revision)
              throw new Error('Phone snapshot integrity check failed.');
            latest.current.onData(backup, 'Connected phone');
            setBase(message.revision);
            setConnected(true);
            setSending(false);
            latest.current.onPending(false);
            setError('');
            setStatus(
              message.kind === 'result'
                ? 'Saved on phone — database confirmed.'
                : 'Connected. Edit records, then send changes to the phone.',
            );
          }
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
          stop();
        }
      };
      ws.onclose = () => {
        if (active.current?.ws === ws) {
          stop();
          setError(
            'Session ended. Re-pair to refresh from phone. If a save was pending, check the phone before retrying.',
          );
        }
      };
      ws.onerror = () => {
        setError('Pairing connection failed. Restart npm run desktop and try again.');
        stop();
      };
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the local pairing server.');
      stop();
    } finally {
      setStarting(false);
    }
  }
  function send(message: Message) {
    const c = active.current;
    if (!c || c.ws.readyState !== WebSocket.OPEN)
      throw new Error('Phone disconnected. Pair again.');
    c.ws.send(c.channel.seal(message));
  }
  return (
    <section className="phone-panel">
      <div className="phone-heading">
        <div>
          <h2>Phone connection</h2>
          <p>{status}</p>
        </div>
        <div className="actions">
          {!session ? (
            <button className="primary" disabled={starting} onClick={() => void start()}>
              {starting ? 'Starting…' : 'Connect phone / Show QR'}
            </button>
          ) : (
            <>
              <button
                disabled={!connected || sending}
                onClick={() => {
                  if (
                    (latest.current.dirty || latest.current.hasDraft) &&
                    !window.confirm('Discard local edits and reload the current phone records?')
                  )
                    return;
                  try {
                    send({ kind: 'refresh' });
                    setSending(true);
                    latest.current.onPending(true);
                    setStatus('Refreshing phone records…');
                  } catch (e) {
                    setError(String(e));
                  }
                }}
              >
                Refresh from phone
              </button>
              <button
                disabled={
                  !connected ||
                  sending ||
                  !props.doc ||
                  revision(props.doc) === base ||
                  props.hasDraft
                }
                className="primary"
                onClick={() => {
                  if (!props.doc || !base) return;
                  try {
                    const id = crypto.randomUUID();
                    requestId.current = id;
                    send({
                      kind: 'apply',
                      requestId: id,
                      revision: base,
                      transactions: props.doc.tables.transactions,
                    });
                    setSending(true);
                    props.onPending(true);
                    setError('');
                    setStatus('Waiting for approval on the phone. No changes are saved yet.');
                  } catch (e) {
                    requestId.current = null;
                    setError(String(e));
                  }
                }}
              >
                Send changes to phone
              </button>
              <button onClick={() => stop()}>Disconnect</button>
            </>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="connection-error">
          {error}
        </p>
      )}
      {session && !connected && (
        <div className="pairing-grid">
          {qr && (
            <img
              src={qr}
              width={240}
              height={240}
              alt="Scan this pairing QR code from Pocket Sense on your phone"
            />
          )}
          <div>
            <strong>Pair on the same Wi-Fi</strong>
            <ol>
              <li>Phone: Settings → Manage on PC → Scan PC pairing QR.</li>
              <li>Approve sharing on the phone.</li>
              <li>Edit here, send changes, and approve saving on the phone.</li>
            </ol>
            <label>
              PC network address
              <select value={address} onChange={(e) => setAddress(e.target.value)}>
                {(session.addresses.length ? session.addresses : ['127.0.0.1']).map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            {!session.addresses.length && (
              <p className="connection-error">
                No private LAN adapter found. Connect the PC to Wi-Fi or Ethernet.
              </p>
            )}
            <p className="hint-inline">
              Allow Node.js on your private network if Windows Firewall asks. Session ends when the
              phone leaves the connection screen or backgrounds.
            </p>
            <details>
              <summary>Manual pairing code</summary>
              <textarea readOnly aria-label="Manual pairing code" value={JSON.stringify(pairing)} />
            </details>
          </div>
        </div>
      )}
    </section>
  );
}
