import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { Icon, Txt, usePalette, type IconName } from './components';

const actionWidth = 72;
const swipeStyle = { touchAction: 'pan-y' } as ViewStyle;

type SwipeAction = {
  label: string;
  icon: IconName;
  danger?: boolean;
  onPress: () => void;
};

export function SwipeActionsRow({
  open,
  onOpenChange,
  actions,
  divider,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: SwipeAction[];
  divider: boolean;
  children: React.ReactNode;
}) {
  const p = usePalette();
  const width = actions.length * actionWidth;
  const target = open ? -width : 0;
  const [offset] = useState(() => new Animated.Value(target));
  const previousTarget = useRef(target);
  const start = useRef(0);
  const animate = useCallback(
    (revealed: boolean) => {
      Animated.timing(offset, {
        toValue: revealed ? -width : 0,
        duration: 160,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    },
    [offset, width],
  );

  useEffect(() => {
    if (previousTarget.current !== target) {
      previousTarget.current = target;
      animate(open);
    }
    return () => offset.stopAnimation();
  }, [animate, offset, open, target]);

  const { panHandlers } = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, { dx, dy, numberActiveTouches }) =>
          numberActiveTouches === 1 &&
          Math.abs(dx) > 10 &&
          Math.abs(dx) > Math.abs(dy) * 1.25 &&
          (open || dx < 0),
        onPanResponderGrant: () => {
          start.current = open ? -width : 0;
          offset.stopAnimation((value) => {
            start.current = value;
          });
        },
        onPanResponderMove: (_, { dx }) => {
          offset.setValue(Math.max(-width, Math.min(0, start.current + dx)));
        },
        onPanResponderRelease: (_, { dx, vx }) => {
          const fastSwipe = Math.abs(dx) >= 22 && Math.abs(vx) >= 0.5;
          const revealed = fastSwipe ? vx < 0 : start.current + dx <= -width / 2;
          if (revealed === open) animate(open);
          else onOpenChange(revealed);
        },
        onPanResponderTerminate: () => animate(open),
      }),
    [animate, offset, onOpenChange, open, width],
  );

  return (
    <View style={{ overflow: 'hidden', borderBottomWidth: divider ? 1 : 0, borderColor: p.line }}>
      <View
        pointerEvents={open ? 'auto' : 'none'}
        aria-hidden={!open}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
        style={[
          StyleSheet.absoluteFillObject,
          { flexDirection: 'row', justifyContent: 'flex-end' },
        ]}
      >
        {actions.map((action) => {
          const color = action.danger ? '#ffffff' : p.accent;
          return (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              disabled={!open}
              onPress={() => {
                onOpenChange(false);
                action.onPress();
              }}
              style={({ pressed }) => ({
                width: actionWidth,
                gap: 4,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: action.danger ? '#a43040' : p.tint,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Icon name={action.icon} size={16} color={color} />
              <Txt bold size={11} color={color}>
                {action.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      <Animated.View
        {...panHandlers}
        style={[
          { backgroundColor: p.card, transform: [{ translateX: offset }] },
          Platform.OS === 'web' ? swipeStyle : undefined,
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}
