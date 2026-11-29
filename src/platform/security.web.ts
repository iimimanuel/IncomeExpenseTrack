const unavailable = async (): Promise<never> => {
  throw new Error('PIN and biometric protection require the Android app.');
};
export const hasPin = async () => false;
export const getPinLength = async (): Promise<number | null> => null;
export const enableBiometrics = async (_enabled: boolean) => {};
export const setPin = unavailable as (pin: string) => Promise<void>;
export const verifyPin = unavailable as (pin: string) => Promise<boolean>;
export const biometricUnlock = unavailable;
export const isBiometricUnlockEnabled = async () => false;
export const clearPin = async () => {};
export const rememberPassword = unavailable as (password: string) => Promise<void>;
export const backupPassword = async (): Promise<string | null> => null;
export const forgetPassword = async () => {};
