import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMonths, dayAfter, isIsoDate, today } from '../domain/finance';
import { Button, IconButton, PickerToggle, Txt, Wrap, usePalette } from './components';
import { ModalBackdrop } from './bottom-sheet';

const monthLabel = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dateLabel = new Intl.DateTimeFormat('en', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const utcDate = (value: string) => new Date(`${value}T00:00:00Z`);

export function DatePicker({
  label,
  value,
  onChange,
  open,
  onToggle,
  onClose,
  optional,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  optional: boolean;
}) {
  const p = usePalette();
  const selectedMonth = (isIsoDate(value) ? value : today()).slice(0, 7) + '-01';
  const [month, setMonth] = useState(selectedMonth);
  const start = utcDate(month).getUTCDay();
  const nextMonth = addMonths(month, 1);
  const dayCount = utcDate(dayAfter(nextMonth, -1)).getUTCDate();

  return (
    <View style={{ gap: 8 }}>
      <PickerToggle
        label={label}
        icon="calendar"
        value={isIsoDate(value) ? dateLabel.format(utcDate(value)) : 'Select date'}
        open={open}
        onPress={() => {
          if (!open) setMonth(selectedMonth);
          onToggle();
        }}
      />
      {open && (
        <Modal animationType="fade" transparent onRequestClose={onClose}>
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'flex-end',
            }}
          >
            <ModalBackdrop onPress={onClose} />
            <SafeAreaView
              edges={['left', 'right', 'bottom']}
              style={{
                width: '100%',
                maxWidth: 440,
                maxHeight: '90%',
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
                backgroundColor: p.card,
                overflow: 'hidden',
              }}
            >
              <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 16, gap: 8 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <IconButton
                    label="Previous month"
                    icon="chevron-left"
                    onPress={() => setMonth(addMonths(month, -1))}
                  />
                  <Txt bold>{monthLabel.format(utcDate(month))}</Txt>
                  <IconButton
                    label="Next month"
                    icon="chevron-right"
                    onPress={() => setMonth(nextMonth)}
                  />
                </View>
                <View style={{ flexDirection: 'row' }}>
                  {weekdays.map((weekday) => (
                    <View key={weekday} style={{ flex: 1, alignItems: 'center' }}>
                      <Txt size={10} muted>
                        {weekday}
                      </Txt>
                    </View>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {Array.from({ length: start + dayCount }, (_, index) => {
                    const day = index - start + 1;
                    const date = day < 1 ? '' : dayAfter(month, day - 1);
                    const selected = date === value;
                    return (
                      <View key={index} style={{ width: `${100 / 7}%`, minHeight: 44 }}>
                        {date && (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={dateLabel.format(utcDate(date))}
                            accessibilityState={{ selected }}
                            onPress={() => onChange(date)}
                            style={({ pressed }) => ({
                              flex: 1,
                              alignItems: 'center',
                              justifyContent: 'center',
                              borderRadius: 8,
                              backgroundColor: selected ? p.action : pressed ? p.tint : p.card,
                            })}
                          >
                            <Txt bold={selected} color={selected ? p.onAccent : undefined}>
                              {day}
                            </Txt>
                          </Pressable>
                        )}
                      </View>
                    );
                  })}
                </View>
                <Wrap>
                  <Button title="Today" secondary onPress={() => onChange(today())} />
                  {optional && value !== '' && (
                    <Button title="Clear date" secondary onPress={() => onChange('')} />
                  )}
                  <Button title="Cancel" secondary onPress={onClose} />
                </Wrap>
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      )}
    </View>
  );
}
