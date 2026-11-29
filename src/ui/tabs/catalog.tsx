import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Icon, Input, Page, PageHeader, Row, Txt, usePalette } from '../components';
import { useApp } from '../context';
import type { Forms } from '../forms';
import type { Category, Merchant } from '../../domain/models';
import { BatchedRows } from '../batched-rows';

export function Catalog({ kind, forms }: { kind: 'Categories' | 'Merchants'; forms: Forms }) {
  const { data } = useApp();
  const p = usePalette();
  const [query, setQuery] = useState('');
  const categories = kind === 'Categories';
  const source: (Category | Merchant)[] = categories
    ? data.tables.categories
    : data.tables.merchants;
  const rows = source.filter((row) => row.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Page>
      <PageHeader title={kind}>
        <Button
          title={categories ? 'New category' : 'New merchant'}
          icon="plus"
          onPress={() => (categories ? forms.category() : forms.merchant())}
        />
      </PageHeader>
      <Input placeholder="Search" value={query} onChangeText={setQuery} />
      <Card>
        {rows.length === 0 ? (
          <Txt muted>
            {query.trim()
              ? 'No matching results.'
              : categories
                ? 'No categories yet.'
                : 'No merchants yet.'}
          </Txt>
        ) : (
          <View>
            <BatchedRows items={rows} key={query}>
              {(visible) =>
                visible.map((row, index) => (
                  <Row
                    key={row.id}
                    title={row.name}
                    accessibilityLabel={`Edit ${row.name}`}
                    detail={
                      'type' in row
                        ? `${row.type} · ${data.tables.categories.find((category) => category.id === row.parent_id)?.name ?? 'Main category'}`
                        : undefined
                    }
                    onPress={() => ('type' in row ? forms.category(row) : forms.merchant(row))}
                    trailing={<Icon name="chevron-right" size={14} color={p.muted} />}
                    divider={index < rows.length - 1}
                  />
                ))
              }
            </BatchedRows>
          </View>
        )}
      </Card>
    </Page>
  );
}
