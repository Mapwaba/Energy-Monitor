import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LocaleProvider } from '../src/i18n/LocaleContext';
import { DemoStoreProvider } from '../src/data/demoStore';

export default function RootLayout() {
  return (
    <LocaleProvider>
      <DemoStoreProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)/sign-in" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="work-order/details" />
          <Stack.Screen name="work-order/checklist" />
          <Stack.Screen name="work-order/sign-off" />
        </Stack>
      </DemoStoreProvider>
    </LocaleProvider>
  );
}
