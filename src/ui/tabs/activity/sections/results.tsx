import React from 'react';
import { FlatList, Platform, View, useWindowDimensions } from 'react-native';
import type { Transaction } from '../../../../domain/models';
import { Txt, usePalette } from '../../../components';
import type { Forms } from '../../../forms';
import { TransactionRow } from '../../../transaction-rows';

export function ActivityResults({
  rows,
  forms,
  children,
}: {
  rows: Transaction[];
  forms: Forms;
  children: React.ReactNode;
}) {
  const p = usePalette();
  const { width } = useWindowDimensions();
  const padding = width < 600 ? 16 : 24;
  const column = { width: '100%' as const, maxWidth: 1120, alignSelf: 'center' as const };
  const card = {
    ...column,
    backgroundColor: p.card,
    borderColor: p.line,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 16,
  };
  return (
    <FlatList
      data={rows}
      keyExtractor={(entry) => String(entry.id)}
      initialNumToRender={12}
      windowSize={7}
      maxToRenderPerBatch={12}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={Platform.OS !== 'web' || width >= 600}
      style={{ flex: 1, backgroundColor: p.bg }}
      contentContainerStyle={{ paddingHorizontal: padding, paddingTop: padding, paddingBottom: 88 }}
      ListHeaderComponent={
        <View style={{ ...column, gap: 16 }}>
          {children}
          <View
            style={{
              ...card,
              borderTopWidth: 1,
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              paddingTop: 16,
              paddingBottom: 8,
            }}
          >
            <Txt muted size={11}>
              {rows.length === 1 ? '1 entry' : `${rows.length} entries`}
            </Txt>
          </View>
        </View>
      }
      renderItem={({ item, index }) => (
        <View style={card}>
          <TransactionRow entry={item} forms={forms} divider={index < rows.length - 1} />
        </View>
      )}
      ListEmptyComponent={
        <View style={card}>
          <Txt muted>No entries yet.</Txt>
        </View>
      }
      ListFooterComponent={
        <View
          style={{
            ...card,
            height: 16,
            borderBottomWidth: 1,
            borderBottomLeftRadius: 16,
            borderBottomRightRadius: 16,
          }}
        />
      }
    />
  );
}
