import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import { NativeModules, Platform } from 'react-native';
import { fromByteArray, toByteArray } from 'base64-js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha256';
import { utf8ToBytes, bytesToHex, hexToBytes } from '@noble/hashes/utils';
type Pin = { salt: string; hash: string; failures: number; retryAt: number; length?: number };
const key = 'pocketsense.pin';
const pinIterations = 200000;

async function derivePinHash(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  const native = NativeModules.PocketSenseAndroid;
  if (
    Platform.OS === 'android' &&
    typeof native?.derivePinHash === 'function' &&
    /^\d+$/.test(pin)
  ) {
    const encoded: string | null = await native.derivePinHash(
      pin,
      fromByteArray(salt),
      pinIterations,
    );
    if (encoded !== null) return toByteArray(encoded);
  }
  return pbkdf2Async(sha256, utf8ToBytes(pin), salt, { c: pinIterations, dkLen: 32 });
}
async function read(): Promise<Pin | null> {
  const raw = await SecureStore.getItemAsync(key);
  return raw ? JSON.parse(raw) : null;
}
export const hasPin = async () => Boolean(await read());
export async function getPinLength(): Promise<number | null> {
  const length = (await read())?.length;
  return length === 4 || length === 5 || length === 6 ? length : null;
}
export async function setPin(pin: string) {
  if (!/^\d{4,6}$/.test(pin)) throw new Error('Use a 4–6 digit PIN.');
  const salt = Crypto.getRandomBytes(16);
  const hash = await derivePinHash(pin, salt);
  await SecureStore.setItemAsync(
    key,
    JSON.stringify({
      salt: bytesToHex(salt),
      hash: bytesToHex(hash),
      failures: 0,
      retryAt: 0,
      length: pin.length,
    }),
  );
  hash.fill(0);
}
export async function verifyPin(pin: string): Promise<boolean> {
  const stored = await read();
  if (!stored) return true;
  if (stored.retryAt > Date.now())
    throw new Error(`Try again in ${Math.ceil((stored.retryAt - Date.now()) / 1000)} seconds.`);
  const hash = await derivePinHash(pin, hexToBytes(stored.salt));
  const expected = hexToBytes(stored.hash);
  let difference = 0;
  for (let i = 0; i < hash.length; i++) difference |= hash[i] ^ expected[i];
  hash.fill(0);
  const ok = difference === 0;
  if (ok) stored.length = pin.length;
  stored.failures = ok ? 0 : stored.failures + 1;
  stored.retryAt = ok
    ? 0
    : stored.failures >= 5
      ? Date.now() + Math.min(3600, 30 * 2 ** (stored.failures - 5)) * 1000
      : 0;
  await SecureStore.setItemAsync(key, JSON.stringify(stored));
  return ok;
}
export const isBiometricUnlockEnabled = async () =>
  (await SecureStore.getItemAsync('pocketsense.biometric.enabled')) === 'true';

export async function biometricUnlock(): Promise<boolean> {
  if (!(await isBiometricUnlockEnabled()))
    throw new Error('Enable biometric unlock in Settings after unlocking with your PIN.');
  const pin = await read();
  if (!pin) return true;
  if (pin.retryAt > Date.now())
    throw new Error('Wait for the PIN retry timer before trying biometrics.');
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock Pocket Sense',
    disableDeviceFallback: true,
  });
  return result.success;
}
export const enableBiometrics = (enabled: boolean) =>
  SecureStore.setItemAsync('pocketsense.biometric.enabled', String(enabled));
export const clearPin = async () => {
  await SecureStore.deleteItemAsync(key);
  await enableBiometrics(false);
};
export const rememberPassword = (password: string) =>
  SecureStore.setItemAsync('pocketsense.backup.password', password);
export const backupPassword = () => SecureStore.getItemAsync('pocketsense.backup.password');
export const forgetPassword = () => SecureStore.deleteItemAsync('pocketsense.backup.password');
