import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  View,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Input, OptionPicker, Txt, Wrap, usePalette } from './components';
import { formatAmountInput, isIsoDate, parseAmountToFils } from '../domain/finance';
import { confirm } from './context';
import { PinPad } from './pin-pad';
import { DatePicker } from './date-picker';
import { ModalBackdrop } from './bottom-sheet';
export interface Field {
  key: string;
  label: string;
  kind?: 'text' | 'money' | 'balance' | 'integer' | 'date' | 'select' | 'password' | 'pin';
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
  visibleWhen?: (values: Record<string, string>) => boolean;
}
export interface EditorSpec {
  title: string;
  presentation?: 'sheet';
  fields: Field[];
  initial?: Record<string, string>;
  save: (values: Record<string, string>) => Promise<void>;
  stepByStep?: boolean;
  validateStep?: (key: string, value: string) => Promise<void>;
  confirmLabel?: string;
  remove?: { title: string; detail: string; action: () => Promise<void> };
}
export function Editor({ spec, close }: { spec: EditorSpec; close: () => void }) {
  const p = usePalette();
  const { width } = useWindowDimensions();
  const sheet = spec.presentation === 'sheet';
  const dialog = !sheet && Platform.OS === 'web' && width >= 720;
  const inset = dialog ? 24 : 16;
  const { remove } = spec;
  const [values, setValues] = useState(spec.initial ?? {}),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const initialValues = useRef({ ...spec.initial });
  const discardPromptOpen = useRef(false);
  const [step, setStep] = useState(0);
  const visibleFields = spec.stepByStep
    ? spec.fields.slice(step, step + 1)
    : spec.fields.filter((field) => field.visibleWhen?.(values) ?? true);
  const hasNext = Boolean(spec.stepByStep && step < spec.fields.length - 1);
  const [openDate, setOpenDate] = useState<string>();
  const keyboardHiddenAt = useRef(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = Keyboard.addListener('keyboardDidHide', () => {
      if (TextInput.State.currentlyFocusedInput()) {
        keyboardHiddenAt.current = Date.now();
        Keyboard.dismiss();
      }
    });
    return () => listener.remove();
  }, []);

  function dismissEditor() {
    if (busy || discardPromptOpen.current) return;
    const dirty = spec.fields.some(
      ({ key }) => (values[key] ?? '') !== (initialValues.current[key] ?? ''),
    );
    if (!dirty) {
      close();
      return;
    }
    if (Platform.OS === 'web') {
      if (window.confirm('Discard changes?\nYour unsaved changes will be lost.')) close();
      return;
    }
    discardPromptOpen.current = true;
    const keepEditing = () => {
      discardPromptOpen.current = false;
    };
    Alert.alert(
      'Discard changes?',
      'Your unsaved changes will be lost.',
      [
        { text: 'Keep editing', style: 'cancel', onPress: keepEditing },
        {
          text: 'Discard changes',
          style: 'destructive',
          onPress: () => {
            discardPromptOpen.current = false;
            close();
          },
        },
      ],
      { cancelable: true, onDismiss: keepEditing },
    );
  }
  function requestClose() {
    if (Platform.OS === 'android') {
      if (Keyboard.isVisible() || TextInput.State.currentlyFocusedInput()) {
        Keyboard.dismiss();
        return;
      }
      // The IME can report a hide just before the modal receives the same Back action.
      if (Date.now() - keyboardHiddenAt.current < 150) return;
    }
    if (openDate) setOpenDate(undefined);
    else if (!busy) goBack();
  }
  function goBack() {
    if (step === 0) {
      dismissEditor();
      return;
    }
    setError('');
    setValues((current) => ({ ...current, [spec.fields[step].key]: '' }));
    setStep(step - 1);
  }
  async function apply(action: () => Promise<void>, finish = true) {
    setBusy(true);
    setError('');
    try {
      await action();
      if (finish) close();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  const save = () =>
    apply(async () => {
      for (const f of visibleFields) {
        const v = values[f.key] ?? '';
        if (f.required && !v.trim()) throw new Error(`${f.label} is required.`);
        if (v && f.kind === 'money' && parseAmountToFils(v) === null)
          throw new Error(`${f.label}: use a positive amount, up to 3 decimals.`);
        if (v && f.kind === 'integer' && !/^-?\d+$/.test(v))
          throw new Error(`${f.label}: use a whole number.`);
        if (v && f.kind === 'date' && !isIsoDate(v))
          throw new Error(`${f.label}: use a real yyyy-MM-dd date.`);
        if (f.kind === 'pin' && !/^\d{4,6}$/.test(v)) throw new Error('Enter a 4–6 digit PIN.');
        await spec.validateStep?.(f.key, v);
      }
      if (hasNext) setStep(step + 1);
      else await spec.save(values);
    }, !hasNext);
  return (
    <Modal
      animationType={dialog ? 'fade' : 'slide'}
      transparent={dialog || sheet}
      onRequestClose={requestClose}
    >
      <View
        style={{
          flex: 1,
          ...((dialog || sheet) && {
            padding: dialog ? 24 : 0,
            alignItems: 'center',
            justifyContent: sheet ? 'flex-end' : 'center',
          }),
        }}
      >
        {(dialog || sheet) && (
          <ModalBackdrop
            onPress={openDate ? () => setOpenDate(undefined) : dismissEditor}
            disabled={busy}
          />
        )}
        <SafeAreaView
          edges={sheet ? ['left', 'right', 'bottom'] : undefined}
          style={
            dialog || sheet
              ? {
                  width: '100%',
                  maxWidth: 624,
                  ...(sheet ? { maxHeight: '90%' } : { height: '92%', maxHeight: 760 }),
                  backgroundColor: p.bg,
                  borderTopLeftRadius: 22,
                  borderTopRightRadius: 22,
                  borderBottomLeftRadius: dialog ? 22 : 0,
                  borderBottomRightRadius: dialog ? 22 : 0,
                  overflow: 'hidden',
                }
              : { flex: 1, backgroundColor: p.bg }
          }
        >
          <KeyboardAvoidingView
            style={sheet ? { flexShrink: 1 } : { flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View
              style={{
                paddingVertical: 16,
                paddingHorizontal: inset,
                borderBottomWidth: 1,
                borderColor: p.line,
                backgroundColor: p.card,
              }}
            >
              <Txt bold heading size={19}>
                {spec.stepByStep ? visibleFields[0]?.label : spec.title}
              </Txt>
              {spec.stepByStep && (
                <Txt muted size={11}>
                  Step {step + 1} of {spec.fields.length}
                </Txt>
              )}
            </View>
            <ScrollView
              style={sheet ? { flexGrow: 0 } : undefined}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={Platform.OS !== 'web' || dialog}
              contentContainerStyle={{
                padding: inset,
                gap: 14,
                maxWidth: 700,
                width: '100%',
                alignSelf: 'center',
              }}
            >
              {visibleFields.map((f) => (
                <View key={f.key} style={{ gap: 6 }}>
                  {f.kind === 'select' ? (
                    <OptionPicker
                      label={f.label}
                      icon={f.key === 'category_id' || f.key === 'parent_id' ? 'tag' : undefined}
                      value={values[f.key] ?? ''}
                      options={f.options ?? []}
                      onChange={(v) => setValues({ ...values, [f.key]: v })}
                    />
                  ) : f.kind === 'date' ? (
                    <DatePicker
                      label={f.label}
                      value={values[f.key] ?? ''}
                      open={openDate === f.key}
                      optional={!f.required}
                      onClose={() => setOpenDate(undefined)}
                      onToggle={() => {
                        Keyboard.dismiss();
                        setOpenDate(openDate === f.key ? undefined : f.key);
                      }}
                      onChange={(v) => {
                        setValues((current) => ({ ...current, [f.key]: v }));
                        setOpenDate(undefined);
                      }}
                    />
                  ) : f.kind === 'pin' ? (
                    <PinPad
                      label={f.label}
                      value={values[f.key] ?? ''}
                      disabled={busy}
                      onChange={(v) => {
                        setError('');
                        setValues((current) => ({ ...current, [f.key]: v }));
                      }}
                    />
                  ) : (
                    <Input
                      label={f.label}
                      value={
                        f.kind === 'money' || f.kind === 'balance'
                          ? formatAmountInput(values[f.key] ?? '')
                          : (values[f.key] ?? '')
                      }
                      onChangeText={(v) =>
                        setValues({
                          ...values,
                          [f.key]:
                            f.kind === 'money' || f.kind === 'balance' ? formatAmountInput(v) : v,
                        })
                      }
                      secureTextEntry={f.kind === 'password'}
                      keyboardType={
                        f.kind === 'money'
                          ? 'decimal-pad'
                          : f.kind === 'integer'
                            ? 'number-pad'
                            : 'default'
                      }
                      autoCapitalize="none"
                    />
                  )}
                  {f.hint ? (
                    <Txt muted size={12}>
                      {f.hint}
                    </Txt>
                  ) : null}
                </View>
              ))}
            </ScrollView>
            <View
              style={{
                paddingVertical: 12,
                paddingHorizontal: inset,
                gap: 8,
                borderTopWidth: 1,
                borderColor: p.line,
                backgroundColor: p.card,
              }}
            >
              {error ? (
                <View accessibilityRole="alert">
                  <Txt color={p.red}>{error}</Txt>
                </View>
              ) : null}
              <View
                style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
              >
                {remove && (
                  <Button
                    title="Delete"
                    secondary
                    danger
                    disabled={busy}
                    onPress={() => confirm(remove.title, remove.detail, () => apply(remove.action))}
                  />
                )}
                <View style={{ marginLeft: 'auto' }}>
                  <Wrap>
                    <Button
                      title={step > 0 ? 'Back' : 'Cancel'}
                      secondary
                      disabled={busy}
                      onPress={goBack}
                    />
                    <Button
                      title={
                        busy ? 'Working…' : hasNext ? 'Continue' : (spec.confirmLabel ?? 'Save')
                      }
                      icon={busy ? 'loader' : hasNext ? 'arrow-right' : 'check'}
                      disabled={busy}
                      onPress={() => void save()}
                    />
                  </Wrap>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
export const choices = (values: string[]) => values.map((value) => ({ value, label: value }));
