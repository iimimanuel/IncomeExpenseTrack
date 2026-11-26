import { NativeModules, Platform } from 'react-native';
export async function recognizeSpeech(): Promise<string> {
  if (Platform.OS !== 'android' || !NativeModules.PocketSenseAndroid)
    throw new Error(
      'Voice entry needs the Android development build and an installed speech recognizer.',
    );
  return NativeModules.PocketSenseAndroid.recognize();
}
