import React from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Icon, IconButton, Txt, usePalette, type IconName } from './components';
import { useApp } from './context';
import { primaryTabs, moreTabs, type Screen, type TabDestination } from './tabs/tab-config';

export function Brand() {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          backgroundColor: p.action,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="wifi-off" size={19} color={p.onAccent} />
      </View>
      <Txt bold size={14}>
        -
      </Txt>
    </View>
  );
}

export function WorkspaceHeader({
  wide,
  lock,
  voice,
  back,
}: {
  wide: boolean;
  lock: () => void;
  voice: () => void;
  back?: () => void;
}) {
  const p = usePalette();
  const { hidden, setHidden } = useApp();
  return (
    <View
      style={{
        minHeight: 56,
        paddingHorizontal: wide ? 28 : 16,
        paddingVertical: 6,
        gap: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: p.card,
        borderBottomWidth: 1,
        borderColor: p.line,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
        {back && <IconButton label="Back" icon="arrow-left" onPress={back} />}
        <Brand />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <IconButton
          label={hidden ? 'Show amounts' : 'Hide amounts'}
          icon={hidden ? 'eye-off' : 'eye'}
          onPress={() => setHidden(!hidden)}
        />
        {Platform.OS === 'android' && <IconButton label="Voice" icon="mic" onPress={voice} />}
        {Platform.OS !== 'web' && <IconButton label="Lock" icon="lock" onPress={lock} />}
      </View>
    </View>
  );
}

export function NavItem({
  label,
  icon,
  selected,
  compact = false,
  onPress,
}: {
  label: string;
  icon: IconName;
  selected?: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  const p = usePalette();
  const color = selected ? p.accent : p.muted;
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'tab'}
      accessibilityLabel={label}
      aria-selected={selected}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: compact ? 1 : undefined,
        minHeight: compact ? 54 : 46,
        paddingHorizontal: compact ? 2 : 12,
        paddingVertical: compact ? 5 : 9,
        borderRadius: 12,
        gap: compact ? 3 : 10,
        flexDirection: compact ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: compact ? 'center' : 'flex-start',
        backgroundColor: selected || pressed ? p.tint : 'transparent',
      })}
    >
      <Icon name={icon} size={compact ? 19 : 18} color={color} />
      <Txt bold={selected || compact} color={color} size={compact ? 10 : 12}>
        {label}
      </Txt>
      {selected === undefined && (
        <View style={{ marginStart: 'auto' }}>
          <Icon name="chevron-right" size={16} color={p.muted} />
        </View>
      )}
    </Pressable>
  );
}

export function Navigation({
  wide,
  screen,
  showingMore,
  go,
  showMore,
}: {
  wide: boolean;
  screen: Screen;
  showingMore: boolean;
  go: (screen: Screen) => void;
  showMore: () => void;
}) {
  const p = usePalette();
  const items = (destinations: readonly TabDestination[]) =>
    destinations.map(({ screen: destination, icon }) => (
      <NavItem
        key={destination}
        label={destination}
        icon={icon}
        selected={!showingMore && screen === destination}
        compact={!wide}
        onPress={() => go(destination)}
      />
    ));
  if (wide) {
    return (
      <ScrollView
        accessibilityRole="tablist"
        style={{
          width: 200,
          flexGrow: 0,
          backgroundColor: p.card,
          borderEndWidth: 1,
          borderColor: p.line,
        }}
        contentContainerStyle={{ padding: 12, paddingTop: 16, gap: 4 }}
      >
        {items(primaryTabs)}
        <View
          style={{ height: 1, backgroundColor: p.line, marginVertical: 8, marginHorizontal: 8 }}
        />
        {items(moreTabs)}
      </ScrollView>
    );
  }
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        gap: 4,
        padding: 6,
        backgroundColor: p.card,
        borderTopWidth: 1,
        borderColor: p.line,
      }}
    >
      {items(primaryTabs)}
      <NavItem
        label="More"
        icon="grid"
        compact
        selected={showingMore || moreTabs.some((item) => item.screen === screen)}
        onPress={showMore}
      />
    </View>
  );
}
