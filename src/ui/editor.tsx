import React, { useState } from 'react';
import { Modal, View, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Choice, Input, Txt, Wrap, usePalette } from './components';
import { isIsoDate, parseAmountToFils } from '../domain/finance';
export interface Field {
  key: string;
  label: string;
  kind?: 'text' | 'money' | 'integer' | 'date' | 'select' | 'password';
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
}
export interface EditorSpec {
  title: string;
  fields: Field[];
  initial?: Record<string, string>;
  save: (values: Record<string, string>) => Promise<void>;
  confirmLabel?: string;
}
export function Editor({ spec, close }: { spec: EditorSpec; close: () => void }) {
  const p = usePalette();
  const [values, setValues] = useState(spec.initial ?? {}),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setError('');
    try {
      for (const f of spec.fields) {
        const v = values[f.key] ?? '';
        if (f.required && !v.trim()) throw new Error(`${f.label} is required.`);
        if (v && f.kind === 'money' && parseAmountToFils(v) === null)
          throw new Error(`${f.label}: use a positive amount, up to 3 decimals.`);
        if (v && f.kind === 'integer' && !/^-?\d+$/.test(v))
          throw new Error(`${f.label}: use a whole number.`);
        if (v && f.kind === 'date' && !isIsoDate(v))
          throw new Error(`${f.label}: use a real yyyy-MM-dd date.`);
      }
      await spec.save(values);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal animationType="slide" onRequestClose={() => !busy && close()}>
      <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: 22,
              gap: 18,
              maxWidth: 700,
              width: '100%',
              alignSelf: 'center',
            }}
          >
            <Txt bold size={26}>
              {spec.title}
            </Txt>
            {spec.fields.map((f) => (
              <View key={f.key} style={{ gap: 6 }}>
                {f.kind === 'select' ? (
                  <>
                    <Txt muted size={12}>
                      {f.label}
                    </Txt>
                    <Choice
                      value={values[f.key] ?? ''}
                      options={f.options ?? []}
                      onChange={(v) => setValues({ ...values, [f.key]: v })}
                    />
                  </>
                ) : (
                  <Input
                    label={f.label}
                    value={values[f.key] ?? ''}
                    onChangeText={(v) => setValues({ ...values, [f.key]: v })}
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
            {error ? <Txt color={p.red}>{error}</Txt> : null}
            <Wrap>
              <Button
                title={busy ? 'Saving…' : (spec.confirmLabel ?? 'Save')}
                disabled={busy}
                onPress={() => void save()}
              />
              <Button title="Cancel" secondary disabled={busy} onPress={close} />
            </Wrap>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
export const choices = (values: string[]) => values.map((value) => ({ value, label: value }));
