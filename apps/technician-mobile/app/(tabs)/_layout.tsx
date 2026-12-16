import { Tabs } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';

export default function TabsLayout() {
  const { locale } = useLocale();
  const fr = locale === 'fr';

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#00142F' },
        headerTintColor: '#FFFFFF',
        tabBarActiveTintColor: '#1D4ED8',
        tabBarInactiveTintColor: '#64748B',
        tabBarStyle: { backgroundColor: '#FFFFFF', borderTopColor: '#E2E8F0' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: fr ? 'Ordres' : 'Work Orders' }}
      />
      <Tabs.Screen
        name="scanner"
        options={{ title: fr ? 'Scanneur' : 'Scanner' }}
      />
      <Tabs.Screen
        name="stock"
        options={{ title: 'Stock' }}
      />
      <Tabs.Screen
        name="sync"
        options={{ title: fr ? 'Synchro' : 'Sync' }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: fr ? 'Profil' : 'Profile' }}
      />
    </Tabs>
  );
}
