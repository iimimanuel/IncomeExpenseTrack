import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { AppData } from '../data/settings';
import { reminderPlan } from '../domain/reminders';
import { formatMoney } from '../domain/finance';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
export async function requestReminders(): Promise<boolean> {
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Pocket Sense reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.SECRET,
    });
  return (await Notifications.requestPermissionsAsync()).granted;
}
export async function syncReminders(data: AppData) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!data.settings.reminders) return;
  for (const item of reminderPlan(data.tables)) {
    await Notifications.scheduleNotificationAsync({
      identifier: item.id,
      content: {
        title: 'Pocket Sense',
        body:
          item.title +
          (data.settings.reminderAmounts
            ? ` · ${formatMoney(item.amount, data.settings.currency)}`
            : ''),
        data: { item: item.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: item.date,
        channelId: 'reminders',
      },
    });
  }
}
