import React from 'react';
import { View } from 'react-native';
import type { AccountKind } from '../domain/models';
import { Icon, usePalette, type IconName } from './components';

const icons: Record<AccountKind, IconName> = {
  cash: 'dollar-sign',
  bank: 'columns',
  savings: 'archive',
  card: 'credit-card',
  ewallet: 'smartphone',
  investment: 'trending-up',
};

export function AccountIcon({ kind }: { kind: AccountKind }) {
  const p = usePalette();
  return (
    <View
      style={{
        width: 32,
        height: 32,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: p.tint,
      }}
    >
      <Icon name={icons[kind]} size={16} />
    </View>
  );
}
