import React from 'react';
import { View } from 'react-native';
import { safely, useApp } from '../../../context';
import { Card } from '../../../components';
import type { SettingsWork } from '../types';
import { requestReminders } from '../../../../platform/notifications';
import { SettingSwitch } from './setting-switch';

export function Reminders({ work }: Pick<SettingsWork, 'work'>) {
  const {
    data: { settings: s },
    configure,
  } = useApp();
  return (
    <Card title="Reminders">
      <View>
        <SettingSwitch
          title="Enable reminders"
          detail="Scheduled while you use the app. Lock-screen alerts stay private."
          value={s.reminders}
          onValueChange={(value) =>
            work(async () => {
              if (value && !(await requestReminders()))
                throw new Error('Notification permission was not granted.');
              await configure({ reminders: value });
            })
          }
        />
        <SettingSwitch
          title="Show amounts in reminders"
          value={s.reminderAmounts}
          onValueChange={(reminderAmounts) => void safely(() => configure({ reminderAmounts }))}
          divider={false}
        />
      </View>
    </Card>
  );
}
