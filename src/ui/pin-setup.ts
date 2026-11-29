import { hasPin, setPin, verifyPin } from '../platform/security';
import type { EditorSpec, Field } from './editor';

export async function openPinSetup(edit: (spec: EditorSpec) => void) {
  const changing = await hasPin();
  const fields: Field[] = [
    { key: 'pin', label: 'New PIN', kind: 'pin', required: true, hint: 'Choose 4–6 digits.' },
    { key: 'confirm', label: 'Confirm PIN', kind: 'pin', required: true },
  ];
  if (changing)
    fields.unshift({ key: 'current', label: 'Current PIN', kind: 'pin', required: true });
  edit({
    title: changing ? 'Change PIN' : 'Set PIN',
    presentation: 'sheet',
    stepByStep: true,
    fields,
    validateStep: async (key, value) => {
      if (key === 'current' && !(await verifyPin(value))) throw new Error('Incorrect current PIN.');
    },
    save: async ({ pin, confirm }) => {
      if (pin !== confirm) throw new Error('PINs do not match.');
      await setPin(pin);
    },
  });
}
