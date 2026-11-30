import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Crypto from 'expo-crypto';
import { Button, Card, Input, Txt, Wrap } from '../../../components';
import { useApp } from '../../../context';
import { makeBackup } from '../../../../data/backup';
import type { Backup } from '../../../../domain/models';
import {
  changedTransactions,
  encryptedChannel,
  parsePairing,
  revision,
  type Message,
  type Pairing,
} from '../../../../connection/protocol';
import { applyPhoneChanges, validateEdit } from '../../../../connection/transactions';

type Apply = Extract<Message, { kind: 'apply' }>;
export function PcConnection() {
  const { data, commit } = useApp();
  const latest = useRef(data);
  latest.current = data;
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState('');
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [status, setStatus] = useState('Disconnected');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<Apply | null>(null);
  const pendingRef = useRef<Apply | null>(null);
  const [busy, setBusy] = useState(false);
  const processing = useRef(false);
  const active = useRef<{
    ws: WebSocket;
    channel: ReturnType<typeof encryptedChannel>;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const scanned = useRef(false);
  function disconnect() {
    const connection = active.current;
    active.current = null;
    if (connection) {
      clearTimeout(connection.timer);
      connection.ws.onclose = null;
      connection.ws.onerror = null;
      connection.ws.onmessage = null;
      connection.ws.close();
      connection.channel.destroy();
    }
    pendingRef.current = null;
    setPending(null);
    setPairing(null);
    setStatus('Disconnected');
  }
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') disconnect();
    });
    return () => {
      listener.remove();
      disconnect();
    };
  }, []);
  function send(message: Message) {
    const c = active.current;
    if (!c || c.ws.readyState !== WebSocket.OPEN) throw new Error('PC disconnected. Pair again.');
    c.ws.send(c.channel.seal(message));
  }
  function snapshot() {
    const d = latest.current;
    const backup = makeBackup(d.tables, d.settings.currency);
    send({ kind: 'snapshot', backup, revision: revision(backup) });
  }
  function scan(raw: string) {
    try {
      const next = parsePairing(raw);
      setPairing(next);
      setScanning(false);
      setManual('');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setScanning(false);
    }
  }
  function connect() {
    if (!pairing || active.current) return;
    try {
      const p = parsePairing(JSON.stringify(pairing));
      const channel = encryptedChannel(p, 'phone', Crypto.getRandomBytes);
      const ws = new WebSocket(`${p.url}?session=${p.session}`);
      const timer = setTimeout(() => {
        setError(
          'PC connection timed out. Check Wi-Fi and the PC firewall, then generate a new QR.',
        );
        disconnect();
      }, 15_000);
      active.current = { ws, channel, timer };
      setStatus('Connecting…');
      setError('');
      ws.onopen = () => {
        try {
          send({ kind: 'hello' });
        } catch (e) {
          setError(String(e));
          disconnect();
        }
      };
      ws.onmessage = (event) => {
        try {
          const message = channel.open(String(event.data));
          if (message.kind === 'hello') {
            clearTimeout(timer);
            snapshot();
            setStatus('Connected — PC has a copy');
          } else if (message.kind === 'refresh') {
            if (pendingRef.current || processing.current)
              throw new Error('Resolve the pending changes first.');
            snapshot();
            setStatus('Connected — refreshed PC copy');
          } else if (message.kind === 'apply') {
            if (pendingRef.current || processing.current) {
              send({
                kind: 'result',
                requestId: message.requestId,
                error: 'A change request is already pending on the phone.',
              });
              return;
            }
            if (
              !Array.isArray(message.transactions) ||
              typeof message.requestId !== 'string' ||
              typeof message.revision !== 'string'
            )
              throw new Error('Invalid change request.');
            const d = latest.current;
            const before = makeBackup(d.tables, d.settings.currency);
            if (revision(before) !== message.revision) {
              send({
                kind: 'result',
                requestId: message.requestId,
                error: 'Phone data changed. Refresh from phone before editing again.',
              });
              return;
            }
            validateEdit(before, message.transactions);
            pendingRef.current = message;
            setPending(message);
            setStatus('Review the PC changes below');
          }
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
          disconnect();
        }
      };
      ws.onerror = () => {
        setError('Could not connect to the PC. Check the network and firewall.');
        disconnect();
      };
      ws.onclose = () => {
        if (active.current?.ws === ws) disconnect();
      };
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      disconnect();
    }
  }
  async function approve() {
    const request = pendingRef.current;
    if (!request || processing.current) return;
    const connection = active.current;
    processing.current = true;
    setBusy(true);
    setError('');
    try {
      let saved: Backup | undefined;
      await commit((current) => {
        if (active.current !== connection)
          throw new Error('Session disconnected. Changes were not applied.');
        const before = makeBackup(current.tables, current.settings.currency);
        saved = applyPhoneChanges(before, request.revision, request.transactions);
        return { ...current, tables: saved.tables };
      });
      send({
        kind: 'result',
        requestId: request.requestId,
        backup: saved!,
        revision: revision(saved!),
      });
      setStatus('Saved on phone');
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(message);
      try {
        send({ kind: 'result', requestId: request.requestId, error: message });
      } catch {
        /* Connection ended; PC must refresh. */
      }
    } finally {
      pendingRef.current = null;
      setPending(null);
      processing.current = false;
      setBusy(false);
    }
  }
  const changes = pending
    ? changedTransactions(data.tables.transactions, pending.transactions)
    : null;
  if (Platform.OS !== 'android') return null;
  return (
    <Card title="Manage on PC">
      <Txt muted>
        Open the desktop console on the same Wi-Fi. Scan its QR code and approve sharing. Keep this
        screen open; leaving it or locking the app disconnects access.
      </Txt>
      <Txt bold>{status}</Txt>
      {error ? <Txt color="#b02a3e">{error}</Txt> : null}
      {!active.current && !pairing && (
        <>
          <Button
            title="Scan PC pairing QR"
            onPress={() => {
              void (async () => {
                try {
                  const result = permission?.granted ? permission : await requestPermission();
                  if (!result.granted) {
                    setError(
                      'Camera permission is needed to scan. You can paste the pairing code instead.',
                    );
                    return;
                  }
                  scanned.current = false;
                  setScanning(true);
                } catch (e) {
                  setError(String(e));
                }
              })();
            }}
          />
          {scanning && (
            <>
              <View style={{ height: 280, overflow: 'hidden', borderRadius: 12 }}>
                <CameraView
                  style={{ flex: 1 }}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={({ data: raw }) => {
                    if (!scanned.current) {
                      scanned.current = true;
                      scan(raw);
                    }
                  }}
                />
              </View>
              <Button title="Cancel scan" secondary onPress={() => setScanning(false)} />
            </>
          )}
          <Input
            label="Or paste the PC pairing code"
            value={manual}
            onChangeText={setManual}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Button
            title="Read pairing code"
            secondary
            disabled={!manual.trim()}
            onPress={() => scan(manual)}
          />
        </>
      )}
      {pairing && !active.current && (
        <>
          <Txt bold>Connect to {pairing.url.split('/')[2]}?</Txt>
          <Txt muted>
            This shares your finance records with this PC. PC edits require approval here. Only scan
            a code shown on your own PC.
          </Txt>
          <Wrap>
            <Button title="Connect and share data" onPress={connect} />
            <Button title="Cancel" secondary onPress={() => setPairing(null)} />
          </Wrap>
        </>
      )}
      {active.current && (
        <Button title="Disconnect PC" secondary disabled={busy} onPress={disconnect} />
      )}
      {pending && changes && (
        <>
          <Txt bold>
            PC requests: {changes.added} new · {changes.edited} edited · {changes.deleted} deleted
          </Txt>
          <Txt muted>
            Approving updates transactions and account balances on this phone. Other records and
            settings are preserved.
          </Txt>
          <Wrap>
            <Button
              title="Approve and save on phone"
              disabled={busy}
              onPress={() => void approve()}
            />
            <Button
              title="Reject changes"
              secondary
              disabled={busy}
              onPress={() => {
                try {
                  send({
                    kind: 'result',
                    requestId: pending.requestId,
                    error: 'Changes rejected on phone.',
                  });
                  pendingRef.current = null;
                  setPending(null);
                  setStatus('Connected — changes rejected');
                } catch (e) {
                  setError(String(e));
                  disconnect();
                }
              }}
            />
          </Wrap>
        </>
      )}
    </Card>
  );
}
