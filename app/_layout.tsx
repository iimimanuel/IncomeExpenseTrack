import { RobotoMono_400Regular } from '@expo-google-fonts/roboto-mono/400Regular';
import { RobotoMono_600SemiBold } from '@expo-google-fonts/roboto-mono/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';

export default function Layout() {
  const [loaded, error] = useFonts({
    RobotoMono_400Regular,
    RobotoMono_600SemiBold,
  });
  if (!loaded && !error) return null;
  return <Stack screenOptions={{ headerShown: false }} />;
}
