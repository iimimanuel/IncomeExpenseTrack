import React from 'react';
import { View } from 'react-native';
import { Button } from './components';
import { safely } from './context';
import type { Forms } from './forms';

export function AccountActions({ forms }: { forms: Pick<Forms, 'account' | 'transfer'> }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, width: '100%', maxWidth: 360 }}>
      <View style={{ flex: 1 }}>
        <Button
          title="Transfer"
          icon="repeat"
          secondary
          onPress={() => void safely(async () => forms.transfer())}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Button title="Add account" icon="plus" onPress={() => forms.account()} />
      </View>
    </View>
  );
}
