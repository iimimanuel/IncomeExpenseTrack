import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Backup, Transaction } from '../src/domain/models';
import { newId } from '../src/domain/models';
import { initialTables } from '../src/domain/defaults';
import { decryptBackup, encryptBackup, makeBackup } from '../src/data/backup';
import { exportCsv } from '../src/data/csv';
import {
  filsToDecimal,
  formatMoney,
  isForexConversion,
  parseAmountToFils,
  today,
  totals,
} from '../src/domain/finance';
import { duplicateEntry, validateEdit } from './data';
import { PhoneConnection } from './phone-connection';
import { depositGroups, isDeposit, reportingTransactions } from '../src/domain/deposits';
import './style.css';

type SortKey = 'date' | 'amount_fils' | 'description' | 'id';
const download = (name: string, value: string, type = 'application/json') => {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
function App() {
  const [doc, setDoc] = useState<Backup | null>(null);
  const [source, setSource] = useState('No file loaded');
  const [dirty, setDirty] = useState(false);
  const [history, setHistory] = useState<Backup[]>([]);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [account, setAccount] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [sort, setSort] = useState<SortKey>('date');
  const [asc, setAsc] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [draft, setDraft] = useState<Transaction | null>(null);
  const [amount, setAmount] = useState('');
  const [received, setReceived] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [password, setPassword] = useState('');
  const [working, setWorking] = useState(false);
  const [phonePending, setPhonePending] = useState(false);
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkAccount, setBulkAccount] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const tables = doc?.tables;
  const rows = useMemo(
    () =>
      (tables?.transactions ?? [])
        .filter(
          (t) =>
            (!query ||
              `${t.id} ${t.description} ${t.merchant ?? ''}`
                .toLowerCase()
                .includes(query.toLowerCase())) &&
            (type === 'all' ||
              (type === 'deposit'
                ? isDeposit(t)
                : type === 'investment'
                  ? isForexConversion(t)
                  : !isForexConversion(t) && !isDeposit(t) && t.type === type)) &&
            (!account || t.account_id === Number(account)) &&
            (!category ||
              (category === 'none' ? t.category_id == null : t.category_id === Number(category))) &&
            (!from || t.date >= from) &&
            (!until || t.date <= until),
        )
        .sort((a, b) => {
          const x = a[sort],
            y = b[sort];
          const result =
            typeof x === 'number' && typeof y === 'number'
              ? x - y
              : String(x).localeCompare(String(y));
          return (asc ? result : -result) || b.id - a.id;
        }),
    [tables, query, type, account, category, from, until, sort, asc],
  );
  const lastPage = Math.max(0, Math.ceil(rows.length / pageSize) - 1);
  const activePage = Math.min(page, lastPage);
  const visible = rows.slice(activePage * pageSize, (activePage + 1) * pageSize);
  const rowIds = new Set(rows.map((t) => t.id));
  const summary = totals(
    reportingTransactions(tables?.transactions ?? []).filter((t) => rowIds.has(t.id)),
  );
  useEffect(() => {
    setPage(0);
    setSelected(new Set());
  }, [query, type, account, category, from, until, pageSize]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty || draft) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, draft]);
  const run = (fn: () => void) => {
    setError('');
    setNotice('');
    try {
      fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  function commit(transactions: Transaction[]) {
    if (!doc) return;
    const next = validateEdit(doc, transactions);
    setHistory((h) => [...h.slice(-19), doc]);
    setDoc(next);
    setDirty(true);
    setSelected(new Set());
  }
  function replace(next: Backup, filename: string) {
    setDoc(next);
    setSource(filename);
    setDirty(false);
    setHistory([]);
    setSelected(new Set());
    setDraft(null);
    setQuery('');
    setType('all');
    setAccount('');
    setCategory('');
    setFrom('');
    setUntil('');
    setPage(0);
  }
  async function load(file?: File) {
    if (!file) return;
    if (
      (dirty || draft) &&
      !window.confirm('Replace this workspace? Export your changes first if you want to keep them.')
    )
      return;
    setWorking(true);
    setError('');
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('Maximum file size is 25 MB.');
      const next = await decryptBackup(await file.text(), password);
      replace(next, file.name);
      setPassword('');
      setNotice(`Imported ${next.tables.transactions.length} transactions.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setWorking(false);
    }
  }
  function edit(row?: Transaction) {
    const next = row
      ? { ...row }
      : {
          id: newId(tables!.transactions),
          type: 'expense' as const,
          amount_fils: 0,
          date: today(),
          description: '',
          account_id: tables!.accounts.find((a) => !a.closed && a.kind !== 'investment')!.id,
        };
    setDraft(next);
    setAmount(row ? filsToDecimal(row.amount_fils) : '');
    setReceived(row?.forex_received_fils ? filsToDecimal(row.forex_received_fils) : '');
    setError('');
  }
  function closeEditor() {
    if (window.confirm('Discard this transaction draft?')) {
      setDraft(null);
      setError('');
    }
  }
  async function saveFile(encrypted: boolean) {
    if (!doc) return;
    setWorking(true);
    setError('');
    try {
      if (
        !encrypted &&
        !window.confirm('Export an unencrypted backup? Anyone with the file can read its contents.')
      )
        return;
      const content = encrypted
        ? await encryptBackup(makeBackup(doc.tables, doc.currency), password, (n) =>
            crypto.getRandomValues(new Uint8Array(n)),
          )
        : JSON.stringify(makeBackup(doc.tables, doc.currency), null, 2);
      download(`pocketsense-edited-${today()}${encrypted ? '.encrypted' : ''}.json`, content);
      setDirty(false);
      setPassword('');
      setNotice('Backup download started. Restore it on your phone to apply changes.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setWorking(false);
    }
  }
  const money = (n: number) => formatMoney(n, doc?.currency ?? 'USD');
  const spendingAccounts = tables?.accounts.filter((a) => a.kind !== 'investment') ?? [];
  function changeSort(key: SortKey) {
    if (sort === key) setAsc(!asc);
    else {
      setSort(key);
      setAsc(key === 'description');
    }
  }
  function bulkApply() {
    run(() => {
      if (!tables || !selected.size) return;
      if (!bulkCategory && !bulkAccount) throw new Error('Choose a category or account to apply.');
      commit(
        tables.transactions.map((t) => {
          if (!selected.has(t.id)) return t;
          if (bulkCategory && (isForexConversion(t) || isDeposit(t)))
            throw new Error(
              'Investment and time deposit categories are managed automatically. Exclude these rows from bulk categorization.',
            );
          return {
            ...t,
            ...(bulkCategory
              ? { category_id: bulkCategory === 'none' ? null : Number(bulkCategory) }
              : {}),
            ...(bulkAccount ? { account_id: Number(bulkAccount) } : {}),
          };
        }),
      );
      setBulkCategory('');
      setBulkAccount('');
      setNotice('Bulk changes applied. Export a backup to keep them.');
    });
  }
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">P</span>
          <div>
            Pocket Sense<small>DESKTOP CONSOLE</small>
          </div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <div className="nav-active">
          ▤ <span>Transactions</span>
          <b>{tables?.transactions.length ?? 0}</b>
        </div>
        <div className="sidebar-note">
          <strong>Local transaction workspace</strong>
          <p>Pair your phone over Wi-Fi or import a backup. Approve PC changes on your phone.</p>
          <span className="status-dot" /> No cloud connection
        </div>
      </aside>
      <main>
        <header>
          <div>
            <div className="eyebrow">DATA MANAGEMENT / TRANSACTIONS</div>
            <h1>Transaction console</h1>
            <p>Search, reconcile, and edit your financial records.</p>
          </div>
          <span className={`badge ${dirty ? 'warning' : ''}`}>
            {dirty ? 'Unexported changes' : doc ? 'Workspace ready' : 'No workspace'}
          </span>
        </header>
        <PhoneConnection
          doc={doc}
          dirty={dirty}
          hasDraft={!!draft}
          onData={replace}
          onPending={setPhonePending}
        />
        <fieldset className="workspace-controls" disabled={phonePending}>
          <section className="filebar">
            <div className="fileinfo">
              <span>WORKSPACE FILE</span>
              <strong title={source}>{source}</strong>
              <small>
                {doc
                  ? `${doc.currency} · Backup v${doc.version} · ${tables!.accounts.length} accounts`
                  : 'Pocket Sense JSON or encrypted backup'}
              </small>
            </div>
            <label className="password">
              Backup password
              <input
                type="password"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="For encrypted import / export"
              />
            </label>
            <input
              ref={input}
              hidden
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                void load(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button disabled={working} onClick={() => input.current?.click()}>
              Import backup
            </button>
            <button
              disabled={!doc || working || !password}
              className="primary"
              onClick={() => void saveFile(true)}
            >
              Export encrypted
            </button>
            <button disabled={!doc || working} onClick={() => void saveFile(false)}>
              Export JSON
            </button>
          </section>
          {error && (
            <div className="message error" role="alert">
              {error}
              <button aria-label="Dismiss error" onClick={() => setError('')}>
                ×
              </button>
            </div>
          )}
          {notice && (
            <div className="message" role="status">
              {notice}
              <button aria-label="Dismiss notice" onClick={() => setNotice('')}>
                ×
              </button>
            </div>
          )}
          {!doc ? (
            <section className="empty">
              <span className="empty-icon">▤</span>
              <h2>Open your transaction workspace</h2>
              <p>
                Export a backup from Pocket Sense on your phone, then import it here.
                <br />
                All backup tables are preserved when you edit transactions.
              </p>
              <button className="primary" onClick={() => input.current?.click()}>
                Choose backup file
              </button>
              <button
                onClick={() => {
                  const t = initialTables();
                  const expense = t.categories.find((c) => c.type === 'expense');
                  t.transactions = Array.from({ length: 18 }, (_, i) => ({
                    id: i + 1,
                    type: 'expense',
                    amount_fils: (i + 1) * 5250,
                    date: `2026-11-${String(i + 1).padStart(2, '0')}`,
                    description: [
                      'Groceries',
                      'Lunch',
                      'Transport',
                      'Office supplies',
                      'Internet bill',
                      'Coffee',
                    ][i % 6],
                    category_id: expense?.id,
                    account_id: 1,
                    merchant: ['Market', 'Cafe', 'Transit'][i % 3],
                  }));
                  replace(makeBackup(t, 'USD'), 'Sample workspace — not your phone data');
                }}
              >
                Explore sample data
              </button>
              <small>Connect a phone above, or use a backup file for offline editing.</small>
            </section>
          ) : (
            <>
              <div className="metrics">
                <div>
                  <span>FILTERED RECORDS</span>
                  <strong>
                    {rows.length.toLocaleString()}
                    <small> / {tables!.transactions.length.toLocaleString()}</small>
                  </strong>
                </div>
                <div>
                  <span>INCOME</span>
                  <strong className="positive">{money(summary.income)}</strong>
                </div>
                <div>
                  <span>EXPENSES</span>
                  <strong>{money(summary.expense)}</strong>
                </div>
                <div>
                  <span>INVESTMENTS</span>
                  <strong>{money(summary.investment)}</strong>
                </div>
              </div>
              {type === 'deposit' && (
                <section className="phone-panel">
                  <h2>Deposit positions · all time</h2>
                  {depositGroups(tables!.transactions).map((g) => (
                    <p key={g.reference} className="hint-inline">
                      <strong>{g.reference}</strong> · {g.closed ? 'Closed' : 'Active'} · Out{' '}
                      {money(g.placed)} · In {money(g.returned)} ·{' '}
                      {g.closed
                        ? `${g.interest >= 0 ? 'Interest' : 'Loss'} ${money(Math.abs(g.interest))}`
                        : `Outstanding ${money(g.outstanding)}`}
                    </p>
                  ))}
                </section>
              )}
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Transaction ledger</h2>
                    <span>Transfers are preserved in the backup and excluded from this table.</span>
                  </div>
                  <div className="actions">
                    <button
                      disabled={!history.length}
                      onClick={() => {
                        const previous = history[history.length - 1];
                        setDoc(previous);
                        setHistory(history.slice(0, -1));
                        setSelected(new Set());
                        setDirty(true);
                      }}
                    >
                      Undo
                    </button>
                    <button
                      onClick={() =>
                        download(
                          `transactions-${today()}.csv`,
                          exportCsv({ ...tables!, transactions: rows }, 'transactions'),
                          'text/csv;charset=utf-8',
                        )
                      }
                    >
                      Export filtered CSV
                    </button>
                    <button className="primary" onClick={() => edit()}>
                      + New transaction
                    </button>
                  </div>
                </div>
                <div className="filters">
                  <label className="search">
                    Search
                    <input
                      placeholder="Description, merchant, or ID…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <label>
                    Type
                    <select value={type} onChange={(e) => setType(e.target.value)}>
                      <option value="all">All types</option>
                      <option value="income">Income</option>
                      <option value="expense">Expense</option>
                      <option value="investment">Investment</option>
                      <option value="deposit">Time deposits</option>
                    </select>
                  </label>
                  <label>
                    Account
                    <select value={account} onChange={(e) => setAccount(e.target.value)}>
                      <option value="">All accounts</option>
                      {spendingAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                          {a.closed ? ' (closed)' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Category
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                      <option value="">All categories</option>
                      <option value="none">Uncategorized</option>
                      {tables!.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    From
                    <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                  </label>
                  <label>
                    Through
                    <input
                      type="date"
                      min={from}
                      value={until}
                      onChange={(e) => setUntil(e.target.value)}
                    />
                  </label>
                  <button
                    onClick={() => {
                      setQuery('');
                      setType('all');
                      setAccount('');
                      setCategory('');
                      setFrom('');
                      setUntil('');
                    }}
                  >
                    Reset
                  </button>
                </div>
                {from && until && from > until && (
                  <div className="message error">Start date is after the end date.</div>
                )}
                <div className="bulk">
                  <strong>{selected.size} selected</strong>
                  <button onClick={() => setSelected(new Set(rows.map((t) => t.id)))}>
                    Select all {rows.length} results
                  </button>
                  <button disabled={!selected.size} onClick={() => setSelected(new Set())}>
                    Clear
                  </button>
                  <select
                    aria-label="Bulk category"
                    value={bulkCategory}
                    onChange={(e) => setBulkCategory(e.target.value)}
                  >
                    <option value="">Set category…</option>
                    <option value="none">Uncategorized</option>
                    {tables!.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.type})
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Bulk account"
                    value={bulkAccount}
                    onChange={(e) => setBulkAccount(e.target.value)}
                  >
                    <option value="">Move to account…</option>
                    {spendingAccounts
                      .filter((a) => !a.closed)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                  <button disabled={!selected.size} onClick={bulkApply}>
                    Apply
                  </button>
                  <button
                    className="danger"
                    disabled={!selected.size}
                    onClick={() =>
                      run(() => {
                        if (
                          window.confirm(
                            `Delete ${selected.size} selected transactions? This changes account balances. You can undo before closing this workspace.`,
                          )
                        )
                          commit(tables!.transactions.filter((t) => !selected.has(t.id)));
                      })
                    }
                  >
                    Delete selected
                  </button>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>
                          <input
                            aria-label="Select current page"
                            type="checkbox"
                            checked={visible.length > 0 && visible.every((t) => selected.has(t.id))}
                            onChange={(e) => {
                              const next = new Set(selected);
                              visible.forEach((t) =>
                                e.target.checked ? next.add(t.id) : next.delete(t.id),
                              );
                              setSelected(next);
                            }}
                          />
                        </th>
                        {(['id', 'date', 'description'] as SortKey[]).map((key) => (
                          <th
                            key={key}
                            aria-sort={sort === key ? (asc ? 'ascending' : 'descending') : 'none'}
                          >
                            <button onClick={() => changeSort(key)}>
                              {key === 'id' ? 'ID' : key === 'date' ? 'Date' : 'Description'}{' '}
                              {sort === key ? (asc ? '▴' : '▾') : ''}
                            </button>
                          </th>
                        ))}
                        <th>Type</th>
                        <th>Category</th>
                        <th>Account</th>
                        <th>Merchant</th>
                        <th className="number">
                          <button onClick={() => changeSort('amount_fils')}>
                            Amount {sort === 'amount_fils' ? (asc ? '▴' : '▾') : ''}
                          </button>
                        </th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((t) => (
                        <tr key={t.id} className={selected.has(t.id) ? 'selected' : ''}>
                          <td>
                            <input
                              aria-label={`Select transaction ${t.id}`}
                              type="checkbox"
                              checked={selected.has(t.id)}
                              onChange={() => {
                                const next = new Set(selected);
                                next.has(t.id) ? next.delete(t.id) : next.add(t.id);
                                setSelected(next);
                              }}
                            />
                          </td>
                          <td className="muted mono">#{t.id}</td>
                          <td className="mono nowrap">{t.date}</td>
                          <td className="description">
                            <button className="text-button" onClick={() => edit(t)}>
                              {t.description || 'Untitled'}
                            </button>
                            {t.deposit_ref && <small>{t.deposit_ref}</small>}
                            {t.loan_id != null || t.circle_id != null ? (
                              <small>Linked record</small>
                            ) : null}
                          </td>
                          <td>
                            <span
                              className={`type ${isForexConversion(t) ? 'investment' : t.type}`}
                            >
                              {isDeposit(t)
                                ? `Deposit ${t.type === 'expense' ? 'out' : t.deposit_closed ? 'final in' : 'in'}`
                                : isForexConversion(t)
                                  ? 'Investment'
                                  : t.type}
                            </span>
                          </td>
                          <td>
                            {tables!.categories.find((c) => c.id === t.category_id)?.name ?? (
                              <span className="muted">Uncategorized</span>
                            )}
                          </td>
                          <td>{tables!.accounts.find((a) => a.id === t.account_id)?.name}</td>
                          <td className="muted">{t.merchant || '—'}</td>
                          <td className={`number mono ${t.type === 'income' ? 'positive' : ''}`}>
                            {t.type === 'income' ? '+' : '−'}
                            {money(t.amount_fils)}
                          </td>
                          <td className="row-actions">
                            <button onClick={() => edit(t)}>Edit</button>
                            <button
                              disabled={t.loan_id != null || t.circle_id != null}
                              title="Duplicate with today's date"
                              onClick={() =>
                                run(() => {
                                  const copy = duplicateEntry(
                                    t,
                                    newId(tables!.transactions),
                                    today(),
                                  );
                                  setDraft(copy);
                                  setAmount(filsToDecimal(copy.amount_fils));
                                  setReceived(
                                    copy.forex_received_fils
                                      ? filsToDecimal(copy.forex_received_fils)
                                      : '',
                                  );
                                })
                              }
                            >
                              Copy
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!rows.length && (
                    <div className="no-results">No transactions match these filters.</div>
                  )}
                </div>
                <footer>
                  <span>
                    {rows.length ? activePage * pageSize + 1 : 0}–
                    {Math.min((activePage + 1) * pageSize, rows.length)} of {rows.length} records
                  </span>
                  <div>
                    <label>
                      Rows{' '}
                      <select
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                      >
                        {[25, 50, 100, 250].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <button disabled={!activePage} onClick={() => setPage(activePage - 1)}>
                      Previous
                    </button>
                    <span>
                      Page {activePage + 1} of {lastPage + 1}
                    </span>
                    <button
                      disabled={activePage >= lastPage}
                      onClick={() => setPage(activePage + 1)}
                    >
                      Next
                    </button>
                  </div>
                </footer>
              </section>
              <div className="workspace-foot">
                <span>Local session · Export before closing · Undo retains the last 20 edits</span>
                <span>Pocket Sense / Admin</span>
              </div>
            </>
          )}
        </fieldset>
      </main>
      {draft && doc && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeEditor();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-title"
            className="editor"
          >
            <div className="panel-head">
              <div>
                <div className="eyebrow">TRANSACTION RECORD</div>
                <h2 id="editor-title">
                  {tables!.transactions.some((t) => t.id === draft.id)
                    ? `Edit #${draft.id}`
                    : 'New transaction'}
                </h2>
              </div>
              <button aria-label="Close editor" onClick={closeEditor}>
                ×
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(() => {
                  const value = parseAmountToFils(amount);
                  if (value === null)
                    throw new Error('Enter a positive amount with up to 3 decimals.');
                  const next = {
                    ...draft,
                    deposit_ref: draft.deposit_ref?.trim(),
                    category_id: draft.deposit_ref !== undefined ? null : draft.category_id,
                    amount_fils: value,
                    description: draft.description.trim(),
                    merchant: draft.merchant?.trim() || null,
                  };
                  if (!next.description) throw new Error('Description is required.');
                  if (isForexConversion(draft)) {
                    const forex = parseAmountToFils(received);
                    if (forex === null) throw new Error('Enter a valid received amount.');
                    next.forex_received_fils = forex;
                  }
                  commit([...tables!.transactions.filter((t) => t.id !== draft.id), next]);
                  setDraft(null);
                  setNotice('Transaction saved in this workspace. Export to keep your changes.');
                });
              }}
            >
              <div className="form-grid">
                <label>
                  Description
                  <input
                    autoFocus
                    required
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  />
                </label>
                <label>
                  Date
                  <input
                    required
                    type="date"
                    value={draft.date}
                    onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                  />
                </label>
                {!isForexConversion(draft) && draft.loan_id == null && draft.circle_id == null && (
                  <>
                    <label>
                      Category treatment
                      <select
                        value={draft.deposit_ref === undefined ? 'ordinary' : 'deposit'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            deposit_ref: e.target.value === 'deposit' ? '' : undefined,
                            deposit_closed: e.target.value === 'deposit' ? 0 : undefined,
                            category_id: null,
                          })
                        }
                      >
                        <option value="ordinary">Ordinary income / spending</option>
                        <option value="deposit">Time deposit — principal excluded</option>
                      </select>
                    </label>
                    {draft.deposit_ref !== undefined && (
                      <>
                        <label>
                          Deposit reference
                          <input
                            required
                            maxLength={120}
                            placeholder="BCA November 2026"
                            list="deposit-references"
                            value={draft.deposit_ref}
                            onChange={(e) => setDraft({ ...draft, deposit_ref: e.target.value })}
                          />
                          <datalist id="deposit-references">
                            {depositGroups(tables!.transactions).map((g) => (
                              <option key={g.reference} value={g.reference} />
                            ))}
                          </datalist>
                        </label>
                        {draft.type === 'income' && (
                          <label>
                            Final return / close deposit
                            <select
                              value={draft.deposit_closed ?? 0}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  deposit_closed: Number(e.target.value) as 0 | 1,
                                })
                              }
                            >
                              <option value={0}>No — still active</option>
                              <option value={1}>Yes — recognize in minus out as interest</option>
                            </select>
                          </label>
                        )}
                        <p className="hint-inline">
                          Expense = money out. Income = money in. Use the same reference for both.
                          Principal is excluded from reports; interest is recognized on the final
                          return.
                        </p>
                      </>
                    )}
                  </>
                )}
                <label>
                  Type
                  <select
                    disabled={
                      isForexConversion(draft) || draft.loan_id != null || draft.circle_id != null
                    }
                    value={draft.type}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        type: e.target.value as Transaction['type'],
                        deposit_closed: draft.deposit_ref === undefined ? undefined : 0,
                        category_id: null,
                      })
                    }
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </label>
                <label>
                  Amount ({doc.currency})
                  <input
                    required
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label>
                  Account
                  <select
                    value={draft.account_id ?? ''}
                    onChange={(e) => setDraft({ ...draft, account_id: Number(e.target.value) })}
                  >
                    {spendingAccounts
                      .filter((a) => !a.closed || a.id === draft.account_id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                          {a.closed ? ' (closed)' : ''}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Category
                  <select
                    disabled={isForexConversion(draft) || draft.deposit_ref !== undefined}
                    value={draft.category_id ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        category_id: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  >
                    <option value="">Uncategorized</option>
                    {tables!.categories
                      .filter((c) => c.type === draft.type)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Merchant
                  <input
                    list="merchant-names"
                    value={draft.merchant ?? ''}
                    onChange={(e) => setDraft({ ...draft, merchant: e.target.value })}
                  />
                  <datalist id="merchant-names">
                    {tables!.merchants.map((m) => (
                      <option key={m.id} value={m.name} />
                    ))}
                  </datalist>
                </label>
                {isForexConversion(draft) && (
                  <label>
                    Amount received ({draft.forex_currency})
                    <input
                      required
                      inputMode="decimal"
                      value={received}
                      onChange={(e) => setReceived(e.target.value)}
                    />
                  </label>
                )}
              </div>
              {(draft.loan_id != null || draft.circle_id != null) && (
                <p className="hint">
                  Linked financial record. Changes are checked against the outstanding balance.
                </p>
              )}
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              <div className="form-footer">
                <span>Changes apply to this workspace.</span>
                <button type="button" onClick={closeEditor}>
                  Cancel
                </button>
                <button className="primary" type="submit">
                  Save transaction
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
