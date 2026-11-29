import React, { createContext, useContext, useMemo } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { Dropdown } from 'react-native-element-dropdown';
import {
  Pressable,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { currencies } from '../domain/finance';
import { getPalette } from './theme';

const Theme = createContext(getPalette('persona3', 'light'));

export function ThemeProvider({
  palette,
  children,
}: {
  palette: ReturnType<typeof getPalette>;
  children: React.ReactNode;
}) {
  return <Theme.Provider value={palette}>{children}</Theme.Provider>;
}
export const usePalette = () => useContext(Theme);
const regularFont = 'RobotoMono_400Regular';
const semiboldFont = 'RobotoMono_600SemiBold';
export function Txt({
  children,
  muted = false,
  size = 13,
  bold = false,
  color,
  heading = false,
}: {
  children: React.ReactNode;
  muted?: boolean;
  size?: number;
  bold?: boolean;
  color?: string;
  heading?: boolean;
}) {
  const p = usePalette();
  const style = {
    color: color ?? (muted ? p.muted : p.text),
    fontSize: size,
    fontFamily: bold ? semiboldFont : regularFont,
    lineHeight: Math.ceil(size * (size >= 24 ? 1.14 : 1.4)),
    letterSpacing: size >= 24 ? -size * 0.025 : undefined,
    textAlign: 'left' as const,
  };
  return (
    <Text accessibilityRole={heading ? 'header' : undefined} style={style}>
      {children}
    </Text>
  );
}
export function Page({
  children,
  narrow = false,
  floatingAction = false,
}: {
  children: React.ReactNode;
  narrow?: boolean;
  floatingAction?: boolean;
}) {
  const p = usePalette();
  const { width } = useWindowDimensions();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={Platform.OS !== 'web' || width >= 600}
      style={{ flex: 1, backgroundColor: p.bg }}
      contentContainerStyle={{
        paddingHorizontal: width < 600 ? 16 : 24,
        paddingTop: width < 600 ? 16 : 24,
        paddingBottom: floatingAction ? 88 : 32,
      }}
    >
      <View
        style={{
          maxWidth: narrow ? 620 : 1120,
          width: '100%',
          alignSelf: 'center',
          gap: 16,
          direction: 'ltr',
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
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: p.line,
        gap: 12,
      }}
    >
      {title ? (
        <Txt bold size={14} heading>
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
  icon,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  icon?: IconName;
}) {
  const p = usePalette();
  const foreground = secondary ? (danger ? p.red : p.accent) : danger ? '#fff' : p.onAccent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: secondary ? p.line : 'transparent',
        backgroundColor: secondary ? (pressed ? p.tint : p.card) : danger ? '#a43040' : p.action,
        opacity: disabled ? 0.4 : pressed && !secondary ? 0.8 : 1,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
        minHeight: 44,
      })}
    >
      {icon ? <Icon name={icon} color={foreground} size={16} /> : null}
      <Text style={{ fontSize: 12, fontFamily: semiboldFont, color: foreground, flexShrink: 1 }}>
        {title}
      </Text>
    </Pressable>
  );
}
export function FloatingEntryButton({ wide, onPress }: { wide: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New entry"
      onPress={onPress}
      style={({ pressed }) => ({
        position: 'absolute',
        right: wide ? 28 : 16,
        bottom: wide ? 24 : 14,
        width: wide ? undefined : 54,
        height: 54,
        paddingHorizontal: wide ? 16 : 0,
        borderRadius: 18,
        backgroundColor: p.action,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        opacity: pressed ? 0.8 : 1,
        ...Platform.select({
          web: { boxShadow: '0 5px 16px #10284d40' },
          android: { elevation: 6 },
          default: {
            shadowColor: '#10284d',
            shadowOffset: { width: 0, height: 5 },
            shadowOpacity: 0.25,
            shadowRadius: 8,
          },
        }),
      })}
    >
      <Icon name="plus" size={24} color={p.onAccent} />
      {wide && (
        <Txt bold size={12} color={p.onAccent}>
          New entry
        </Txt>
      )}
    </Pressable>
  );
}
export type IconName = React.ComponentProps<typeof Feather>['name'];
export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const p = usePalette();
  return <Feather accessible={false} name={name} size={size} color={color ?? p.accent} />;
}
export function IconButton({
  label,
  icon,
  onPress,
  onHero = false,
  active = false,
  disabled = false,
  expanded,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  onHero?: boolean;
  active?: boolean;
  disabled?: boolean;
  expanded?: boolean;
}) {
  const p = usePalette();
  const { hero } = p;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={expanded}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: onHero ? hero.line : p.line,
        backgroundColor: onHero
          ? pressed
            ? hero.pressed
            : hero.inset
          : pressed || active
            ? p.tint
            : p.card,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <Icon name={icon} size={18} color={onHero ? hero.text : undefined} />
    </Pressable>
  );
}
export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
      }}
    >
      <Txt bold heading size={22}>
        {title}
      </Txt>
      {children}
    </View>
  );
}
export function Input(props: TextInputProps & { label?: string }) {
  const p = usePalette();
  return (
    <View style={{ gap: 5 }}>
      {props.label ? (
        <Txt muted size={11}>
          {props.label}
        </Txt>
      ) : null}
      <TextInput
        {...props}
        accessibilityLabel={props.accessibilityLabel ?? props.label ?? props.placeholder}
        placeholderTextColor={p.muted}
        style={[
          {
            borderWidth: 1,
            borderColor: p.line,
            borderRadius: 12,
            padding: 12,
            minHeight: 44,
            fontSize: 14,
            fontFamily: regularFont,
            color: p.text,
            backgroundColor: p.card,
            textAlign: 'left',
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
  valueColor,
  leading,
  trailing,
  divider = true,
  accessibilityLabel,
  expanded,
}: {
  title: string;
  detail?: string;
  value?: string;
  onPress?: () => void;
  valueColor?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  divider?: boolean;
  accessibilityLabel?: string;
  expanded?: boolean;
}) {
  const p = usePalette();
  const style: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: divider ? 1 : 0,
    borderColor: p.line,
  };
  const content = (
    <>
      {leading}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Txt bold>{title}</Txt>
        {detail ? (
          <Txt muted size={11}>
            {detail}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <View style={{ maxWidth: '45%' }}>
          <Txt bold color={valueColor}>
            {value}
          </Txt>
        </View>
      ) : null}
      {trailing}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-expanded={expanded}
      onPress={onPress}
      style={({ pressed }) => [style, { minHeight: 44, opacity: pressed ? 0.65 : 1 }]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  );
}
export function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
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
  segmented = false,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  segmented?: boolean;
}) {
  const p = usePalette();
  return (
    <View
      accessibilityRole="radiogroup"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: segmented ? 4 : 8,
        ...(segmented && {
          backgroundColor: p.bg,
          borderRadius: 12,
          padding: 4,
          alignSelf: 'flex-start',
        }),
      }}
    >
      {options.map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="radio"
          aria-checked={value === o.value}
          onPress={() => onChange(o.value)}
          style={({ pressed }) => ({
            borderRadius: segmented ? 8 : 10,
            paddingVertical: 8,
            paddingHorizontal: segmented ? 10 : 12,
            minHeight: 44,
            justifyContent: 'center',
            backgroundColor: value === o.value ? p.tint : segmented ? 'transparent' : p.card,
            borderWidth: segmented ? 0 : 1,
            borderColor: value === o.value ? p.accent : p.line,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Txt size={12} bold={value === o.value} color={value === o.value ? p.accent : p.muted}>
            {o.label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}
export function PickerToggle({
  label,
  icon,
  value,
  open,
  onPress,
}: {
  label: string;
  icon?: IconName;
  value: string;
  open: boolean;
  onPress: () => void;
}) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}`}
      aria-expanded={open}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        minHeight: 44,
        borderWidth: 1,
        borderColor: p.line,
        borderRadius: 12,
        backgroundColor: pressed ? p.tint : p.card,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
        {icon && <Icon name={icon} size={15} />}
        <Txt bold>{label}</Txt>
      </View>
      <View style={{ flexShrink: 1 }}>
        <Wrap>
          <Txt bold color={p.accent}>
            {value}
          </Txt>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} />
        </Wrap>
      </View>
    </Pressable>
  );
}

type PickerOption = { value: string; label: string; color?: string };

export function OptionPicker({
  label,
  icon,
  value,
  options,
  onChange,
}: {
  label: string;
  icon?: IconName;
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
}) {
  const p = usePalette();
  const data = useMemo(() => options.map((option) => ({ ...option })), [options]);
  const selected = data.find((option) => option.value === value);
  const swatch = (color: string) => (
    <View
      style={{
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: color,
        borderWidth: 1,
        borderColor: p.line,
      }}
    />
  );
  return (
    <View style={{ gap: 5 }}>
      <Txt muted size={11}>
        {label}
      </Txt>
      <Dropdown
        mode="default"
        data={data}
        labelField="label"
        valueField="value"
        accessibilityLabel={selected ? label + ' ' + selected.label : label}
        itemAccessibilityLabelField="label"
        value={value}
        onChange={(option: PickerOption) => onChange(option.value)}
        placeholder="Select"
        search={data.length > 8}
        searchPlaceholder="Search options"
        searchPlaceholderTextColor={p.muted}
        maxHeight={260}
        activeColor={p.tint}
        fontFamily={regularFont}
        style={{
          minHeight: 44,
          paddingHorizontal: 12,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: p.line,
          backgroundColor: p.card,
        }}
        containerStyle={{
          backgroundColor: p.card,
          borderColor: p.line,
          borderRadius: 10,
          overflow: 'hidden',
        }}
        inputSearchStyle={{
          color: p.text,
          backgroundColor: p.bg,
          borderColor: p.line,
          borderRadius: 8,
          fontSize: 12,
        }}
        selectedTextStyle={{ color: p.text, fontSize: 13 }}
        selectedTextProps={{ numberOfLines: 1 }}
        placeholderStyle={{ color: p.muted, fontSize: 13 }}
        renderLeftIcon={() =>
          selected?.color || icon ? (
            <View style={{ marginRight: 8 }}>
              {selected?.color ? swatch(selected.color) : icon && <Icon name={icon} size={15} />}
            </View>
          ) : null
        }
        renderRightIcon={(open) => <Icon name={open ? 'chevron-up' : 'chevron-down'} size={15} />}
        renderItem={(option: PickerOption, chosen) => (
          <View
            style={{
              minHeight: 44,
              paddingHorizontal: 12,
              paddingVertical: 8,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {option.color && swatch(option.color)}
            <View style={{ flex: 1 }}>
              <Txt size={12} bold={chosen}>
                {option.label}
              </Txt>
            </View>
            {chosen && <Icon name="check" size={15} />}
          </View>
        )}
      />
    </View>
  );
}

const currencyOptions = [
  ...new Set(['USD', 'EUR', 'GBP', 'IDR', 'JOD', 'SAR', 'AED', 'INR', ...currencies]),
].map((code) => ({ value: code, label: code }));

export function CurrencyPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (currency: string) => void;
}) {
  return (
    <OptionPicker
      label="Currency"
      value={value}
      options={currencyOptions}
      onChange={(code) => {
        if (code !== value) onChange(code);
      }}
    />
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
