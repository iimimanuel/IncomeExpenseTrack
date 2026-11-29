import React from 'react';
import { View } from 'react-native';
import { safely, useApp } from '../../../context';
import { Button, Card, Wrap } from '../../../components';
import type { EditorSpec } from '../../../editor';
import { clearPin, enableBiometrics, hasPin, verifyPin } from '../../../../platform/security';
import { SettingSwitch } from './setting-switch';
import { openPinSetup } from '../../../pin-setup';

export function Security({ edit }: { edit: (spec: EditorSpec) => void }) {
  const {
    data: { settings: s },
    configure,
    setHidden,
  } = useApp();

  return (
    <Card title="Security">
      <View>
        <SettingSwitch
          title="Hide amounts by default"
          detail="Hide at launch and after 30 seconds away."
          value={s.hideAmounts}
          onValueChange={(value) =>
            void safely(async () => {
              await configure({ hideAmounts: value });
              setHidden(value);
            })
          }
        />
        <SettingSwitch
          title="Private screen"
          detail="Block Android screenshots and recent-app previews."
          value={s.privateScreen}
          onValueChange={(privateScreen) => void safely(() => configure({ privateScreen }))}
        />
        <SettingSwitch
          title="Biometric unlock"
          value={s.biometric}
          onValueChange={(biometric) =>
            void safely(async () => {
              if (biometric && !(await hasPin())) throw new Error('Set a PIN first.');
              await enableBiometrics(biometric);
              await configure({ biometric });
            })
          }
        />
      </View>
      <Wrap>
        <Button
          title="Set / change PIN"
          secondary
          onPress={() => void safely(() => openPinSetup(edit))}
        />
        <Button
          title="Remove PIN"
          secondary
          onPress={() =>
            edit({
              title: 'Remove PIN',
              fields: [{ key: 'pin', label: 'Current PIN', kind: 'pin', required: true }],
              save: async (v) => {
                if (!(await verifyPin(v.pin))) throw new Error('Incorrect PIN.');
                await clearPin();
                await configure({ biometric: false });
              },
            })
          }
        />
      </Wrap>
    </Card>
  );
}
