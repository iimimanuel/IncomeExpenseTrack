import React from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton, Txt, usePalette } from './components';

export function ModalBackdrop({
  onPress,
  disabled = false,
}: {
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Dismiss popup"
      disabled={disabled}
      onPress={onPress}
      style={[StyleSheet.absoluteFillObject, { backgroundColor: '#0c193366' }]}
    />
  );
}

export function BottomSheet({
  title,
  busy,
  close,
  children,
}: {
  title: string;
  busy: boolean;
  close: () => void;
  children: React.ReactNode;
}) {
  const p = usePalette();
  return (
    <Modal
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (
          Platform.OS === 'android' &&
          (Keyboard.isVisible() || TextInput.State.currentlyFocusedInput())
        )
          Keyboard.dismiss();
        else if (!busy) close();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        <ModalBackdrop onPress={close} disabled={busy} />
        <SafeAreaView
          edges={['left', 'right', 'bottom']}
          style={{
            width: '100%',
            maxWidth: 624,
            maxHeight: '85%',
            backgroundColor: p.bg,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16,
              paddingTop: 8,
            }}
          >
            <Txt bold heading size={19}>
              {title}
            </Txt>
            <IconButton
              label={`Close ${title.toLowerCase()}`}
              icon="x"
              disabled={busy}
              onPress={close}
            />
          </View>
          <ScrollView
            style={{ flexGrow: 0 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16, gap: 12 }}
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
