import React from 'react';
import { View } from 'react-native';
import { Icon, Txt, type IconName } from '../../../components';

const dateFormatter = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function HistoryEntryHeader({
  date,
  from,
  to,
  actionIcon,
}: {
  date: string;
  from: string;
  to?: string;
  actionIcon: IconName;
}) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt muted size={11}>
          {dateFormatter.format(new Date(date + 'T00:00:00Z'))}
        </Txt>
        <Icon name={actionIcon} size={15} />
      </View>
      <Txt bold size={12}>
        {to ? `${from} → ${to}` : from}
      </Txt>
    </View>
  );
}
