import React, { useState } from 'react';
import { useApp } from '../../../context';
import { Button, Card, OptionPicker, Row, Txt, Wrap } from '../../../components';
import type { SettingsWork } from '../types';
import { choices } from '../../../editor';
import { BottomSheet } from '../../../bottom-sheet';
import { BatchedRows } from '../../../batched-rows';
import {
  applyCsv,
  exportCsv,
  previewCsv,
  type CsvKind,
  type CsvRowResult,
} from '../../../../data/csv';
import { readFile, shareFile } from '../../../../platform/files';

export function CsvFiles({ busy, work }: SettingsWork) {
  const { data, commit } = useApp();
  const s = data.settings;
  const [kind, setKind] = useState<CsvKind>('transactions'),
    [preview, setPreview] = useState<CsvRowResult[] | null>(null),
    [csvSource, setCsvSource] = useState(''),
    [filter, setFilter] = useState('all'),
    [importOpen, setImportOpen] = useState(false);
  function closeImport() {
    setImportOpen(false);
    setPreview(null);
    setCsvSource('');
  }
  async function importCsv() {
    const raw = await readFile();
    if (raw === null) return;
    const rows = previewCsv(raw, data.tables, kind, s.defaultAccountId, s.currency);
    setCsvSource(raw);
    setPreview(rows);
    setFilter('all');
  }

  return (
    <Card title="CSV files">
      <OptionPicker
        label="File contents"
        value={kind}
        options={choices(['transactions', 'categories', 'merchants'])}
        onChange={(value) => {
          setKind(value as CsvKind);
          setPreview(null);
        }}
      />
      <Txt muted>
        {kind === 'transactions'
          ? 'Required columns are date, type, amount, and description. Optional columns include category, merchant, and account. Use yyyy-MM-dd dates and a decimal point for amounts.'
          : kind === 'categories'
            ? 'Columns: name, type, color, parent. Parents must be main categories of the same type.'
            : 'Column: name.'}
      </Txt>
      {kind === 'transactions' && (
        <Txt muted>
          For an investment transfer, use expense as the type. Set account to the source account and
          investment_account to the destination account. Enter the received amount in forex_received
          and the destination currency in forex_currency. Use investment_source_currency for the
          spending currency.
        </Txt>
      )}
      <Wrap>
        <Button
          title="Export CSV"
          disabled={busy}
          onPress={() =>
            work(() => shareFile(`pocketsense-${kind}.csv`, exportCsv(data.tables, kind)))
          }
        />
        <Button title="Import CSV" secondary disabled={busy} onPress={() => setImportOpen(true)} />
      </Wrap>
      {importOpen && (
        <BottomSheet title="Import CSV" busy={busy} close={closeImport}>
          {!preview ? (
            <Button
              title="Choose CSV file"
              icon="upload"
              disabled={busy}
              onPress={() => work(importCsv)}
            />
          ) : (
            <>
              <OptionPicker
                label="Preview rows"
                value={filter}
                options={['all', 'new', 'duplicate', 'rejected'].map((value) => ({
                  value,
                  label: `${value} (${preview.filter((r) => value === 'all' || r.state === value).length})`,
                }))}
                onChange={setFilter}
              />
              <BatchedRows
                key={filter}
                items={preview.filter((r) => filter === 'all' || r.state === filter)}
              >
                {(visible) =>
                  visible.map((r) => (
                    <Row
                      key={r.row}
                      title={`Row ${r.row} · ${r.state} · ${r.label}`}
                      detail={r.reason}
                    />
                  ))
                }
              </BatchedRows>
              <Button
                title="Add new rows"
                disabled={busy || !preview.some((r) => r.state === 'new')}
                onPress={() =>
                  work(async () => {
                    await commit((d) => ({
                      ...d,
                      tables: applyCsv(
                        d.tables,
                        previewCsv(
                          csvSource,
                          d.tables,
                          kind,
                          d.settings.defaultAccountId,
                          d.settings.currency,
                        ),
                      ),
                    }));
                    closeImport();
                  })
                }
              />
            </>
          )}
        </BottomSheet>
      )}
    </Card>
  );
}
