import React from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Txt, usePalette } from './components';

const rows = ['123', '456', '789', 'C0B'];

export function PinPad({
  value,
  onChange,
  disabled = false,
  label = 'PIN',
  showValue = true,
  maxDigits = 6,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label?: string;
  showValue?: boolean;
  maxDigits?: number;
}) {
  const p = usePalette();
  return (
    <View style={{ alignSelf: 'center', gap: 10 }}>
      {showValue && (
        <View
          accessible
          accessibilityLabel={`${label}, ${value.length} digits entered`}
          style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 6 }}
        >
          {Array.from({ length: maxDigits }, (_, index) => (
            <View
              key={index}
              style={{
                width: 11,
                height: 11,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: p.accent,
                backgroundColor: index < value.length ? p.accent : 'transparent',
              }}
            />
          ))}
        </View>
      )}
      {rows.map((row) => (
        <View key={row} style={{ flexDirection: 'row', gap: 14 }}>
          {Array.from(row).map((key) => {
            const clear = key === 'C';
            const erase = key === 'B';
            const unavailable =
              disabled || (clear || erase ? !value.length : value.length >= maxDigits);
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={clear ? 'Clear PIN' : erase ? 'Delete last digit' : key}
                disabled={unavailable}
                onPress={() => onChange(clear ? '' : erase ? value.slice(0, -1) : value + key)}
                style={({ pressed }) => ({
                  width: 72,
                  height: 72,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 36,
                  backgroundColor: pressed ? p.line : p.tint,
                  opacity: unavailable ? 0.5 : 1,
                })}
              >
                {erase ? (
                  <Icon name="delete" size={23} />
                ) : (
                  <Txt bold size={clear ? 13 : 24}>
                    {clear ? 'Clear' : key}
                  </Txt>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
