import React from 'react';
import { Linking } from 'react-native';
import { useApp } from '../../../context';
import { Button, Card, Txt } from '../../../components';
import type { EditorSpec } from '../../../editor';
import { defaultSettings } from '../../../../data/settings';
import { initialTables } from '../../../../domain/defaults';
import { clearPin, forgetPassword, hasPin, verifyPin } from '../../../../platform/security';

export function About({ edit }: { edit: (spec: EditorSpec) => void }) {
  const { commit, setHidden } = useApp();
  return (
    <Card title="About">
      <Txt bold>Pocket Sense · React Native port</Txt>
      <Txt muted>
        GPL-3.0-or-later · Based on upstream 2.7.0, commit 3e8f626a0bcd6868ddec199cfabd9f97c248e4e4.
      </Txt>
      <Button
        title="Source & license"
        secondary
        onPress={() => void Linking.openURL('https://github.com/software-ace/PocketSense')}
      />
      <Button
        title="Erase all data"
        danger
        onPress={() =>
          edit({
            title: 'Erase all local data',
            fields: [
              { key: 'confirm', label: 'Type ERASE to confirm', required: true },
              { key: 'pin', label: 'Current PIN (if set)', kind: 'password' },
            ],
            confirmLabel: 'Erase permanently',
            save: async (v) => {
              if (v.confirm !== 'ERASE') throw new Error('Type ERASE exactly.');
              if ((await hasPin()) && !(await verifyPin(v.pin ?? '')))
                throw new Error('Incorrect PIN.');
              await commit(() => ({ tables: initialTables(), settings: defaultSettings() }));
              await clearPin();
              await forgetPassword();
              setHidden(true);
            },
          })
        }
      />
    </Card>
  );
}
