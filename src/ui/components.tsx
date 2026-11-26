import React, { createContext, useContext } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useApp, useOptionalApp } from './context';
import { translate } from './locale';
export const light = {
  bg: '#f5f6fa',
  card: '#ffffff',
  text: '#162236',
  muted: '#65738a',
  line: '#e2e6ef',
  accent: '#6255d9',
  tint: '#ece9ff',
  green: '#16856c',
  red: '#d14b60',
};
export type Palette = typeof light;
const Theme = createContext(light);
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { data } = useApp();
  const system = useColorScheme();
  const mode = data.settings.theme;
  const dark = mode === 'dark' || mode === 'black' || (mode === 'system' && system === 'dark');
  const palette = dark
    ? {
        ...light,
        bg: mode === 'black' ? '#000000' : '#101521',
        card: mode === 'black' ? '#080808' : '#1b2433',
        text: '#edf0fa',
        muted: '#a7b2c5',
        line: '#313c50',
        tint: '#342c60',
        accent: '#b6a6ff',
        green: '#63d5b8',
        red: '#ff9aad',
      }
    : light;
  return <Theme.Provider value={palette}>{children}</Theme.Provider>;
}
export const usePalette = () => useContext(Theme);
export function Txt({
  children,
  muted = false,
  size = 15,
  bold = false,
  color,
}: {
  children: React.ReactNode;
  muted?: boolean;
  size?: number;
  bold?: boolean;
  color?: string;
}) {
  const p = usePalette();
  const language = useOptionalApp()?.data.settings.language ?? 'en';
  return (
    <Text
      style={{
        color: color ?? (muted ? p.muted : p.text),
        fontSize: size,
        fontWeight: bold ? '700' : '400',
        lineHeight: size * 1.45,
        textAlign: language === 'ar' ? 'right' : 'left',
        writingDirection: language === 'ar' ? 'rtl' : 'ltr',
      }}
    >
      {typeof children === 'string' ? translate(children, language) : children}
    </Text>
  );
}
export function Page({ children }: { children: React.ReactNode }) {
  const p = usePalette();
  const language = useOptionalApp()?.data.settings.language ?? 'en';
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: p.bg }}
      contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 32 }}
    >
      <View
        style={{
          maxWidth: 1100,
          width: '100%',
          alignSelf: 'center',
          gap: 16,
          direction: language === 'ar' ? 'rtl' : 'ltr',
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}
export function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  const p = usePalette();
  return (
    <View
      style={{
        backgroundColor: p.card,
        borderRadius: 20,
        padding: 18,
        borderWidth: 1,
        borderColor: p.line,
        gap: 12,
      }}
    >
      {title ? (
        <Txt bold size={17}>
          {title}
        </Txt>
      ) : null}
      {children}
    </View>
  );
}
export function Button({
  title,
  onPress,
  secondary = false,
  danger = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const p = usePalette();
  const language = useOptionalApp()?.data.settings.language ?? 'en';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={translate(title, language)}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: secondary ? p.tint : danger ? p.red : p.accent,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        alignItems: 'center',
      })}
    >
      <Text style={{ fontWeight: '700', color: secondary ? p.accent : '#fff' }}>
        {translate(title, language)}
      </Text>
    </Pressable>
  );
}
export function Input(props: TextInputProps & { label?: string }) {
  const p = usePalette();
  const language = useOptionalApp()?.data.settings.language ?? 'en';
  return (
    <View style={{ gap: 5 }}>
      {props.label ? (
        <Txt muted size={12}>
          {props.label}
        </Txt>
      ) : null}
      <TextInput
        {...props}
        accessibilityLabel={translate(props.label ?? props.placeholder ?? '', language)}
        placeholder={props.placeholder ? translate(props.placeholder, language) : undefined}
        placeholderTextColor={p.muted}
        style={[
          {
            borderWidth: 1,
            borderColor: p.line,
            borderRadius: 12,
            padding: 12,
            fontSize: 16,
            color: p.text,
            backgroundColor: p.card,
            textAlign: language === 'ar' ? 'right' : 'left',
            writingDirection: language === 'ar' ? 'rtl' : 'ltr',
          },
          props.style,
        ]}
      />
    </View>
  );
}
export function Row({
  title,
  detail,
  value,
  onPress,
}: {
  title: string;
  detail?: string;
  value?: string;
  onPress?: () => void;
}) {
  const p = usePalette();
  const language = useOptionalApp()?.data.settings.language ?? 'en';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{
        flexDirection: language === 'ar' ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderColor: p.line,
      }}
    >
      <View style={{ flex: 1 }}>
        <Txt bold>{title}</Txt>
        {detail ? (
          <Txt muted size={12}>
            {detail}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <View style={{ maxWidth: '45%' }}>
          <Txt bold>{value}</Txt>
        </View>
      ) : null}
    </Pressable>
  );
}
export function Wrap({ children }: { children: React.ReactNode }) {
  const language = useOptionalApp()?.data.settings.language ?? 'en';
  return (
    <View
      style={{
        flexDirection: language === 'ar' ? 'row-reverse' : 'row',
        flexWrap: 'wrap',
        gap: 8,
        alignItems: 'center',
      }}
    >
      {children}
    </View>
  );
}
export function Choice({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const p = usePalette();
  return (
    <Wrap>
      {options.map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === o.value }}
          onPress={() => onChange(o.value)}
          style={{
            borderRadius: 20,
            paddingVertical: 9,
            paddingHorizontal: 13,
            backgroundColor: value === o.value ? p.tint : p.card,
            borderWidth: 1,
            borderColor: value === o.value ? p.accent : p.line,
          }}
        >
          <Txt size={13} color={value === o.value ? p.accent : p.muted}>
            {o.label}
          </Txt>
        </Pressable>
      ))}
    </Wrap>
  );
}
export function Progress({ value }: { value: number }) {
  const p = usePalette();
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: p.line, overflow: 'hidden' }}>
      <View
        style={{
          height: 8,
          width: `${Math.max(0, Math.min(100, value * 100))}%`,
          backgroundColor: value > 1 ? p.red : p.accent,
        }}
      />
    </View>
  );
}
