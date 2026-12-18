import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { useLocale } from '../../src/i18n/LocaleContext';
import { STITCH_COLORS } from '../../src/theme/stitchTokens';

function TabGlyph({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ fontSize: 18, color, fontWeight: '700' }}>{glyph}</Text>;
}

export default function TabsLayout() {
  const { locale } = useLocale();
  const fr = locale === 'fr';

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: STITCH_COLORS.primary },
        headerTintColor: STITCH_COLORS.onPrimary,
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        tabBarActiveTintColor: STITCH_COLORS.secondary,
        tabBarInactiveTintColor: STITCH_COLORS.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: STITCH_COLORS.surfaceLowest,
          borderTopColor: STITCH_COLORS.outlineVariant,
          height: 64,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: fr ? 'Accueil' : 'Home',
          tabBarAccessibilityLabel: fr ? 'Accueil' : 'Home',
          tabBarIcon: ({ color }) => <TabGlyph glyph="⌂" color={color} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: fr ? 'Ordres' : 'Orders',
          tabBarAccessibilityLabel: fr ? 'Ordres' : 'Orders',
          tabBarIcon: ({ color }) => <TabGlyph glyph="☰" color={color} />,
        }}
      />
      <Tabs.Screen
        name="scanner"
        options={{
          title: fr ? 'Scan' : 'Scanner',
          tabBarAccessibilityLabel: fr ? 'Scanneur' : 'Scanner',
          tabBarIcon: ({ color }) => <TabGlyph glyph="⌖" color={color} />,
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: 'Stock',
          tabBarAccessibilityLabel: 'Stock',
          tabBarIcon: ({ color }) => <TabGlyph glyph="◫" color={color} />,
        }}
      />
      <Tabs.Screen
        name="sync"
        options={{
          title: fr ? 'Synchro' : 'Sync',
          tabBarAccessibilityLabel: fr ? 'Synchronisation' : 'Sync',
          tabBarIcon: ({ color }) => <TabGlyph glyph="↻" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: fr ? 'Profil' : 'Profile',
          tabBarAccessibilityLabel: fr ? 'Profil' : 'Profile',
          tabBarIcon: ({ color }) => <TabGlyph glyph="◉" color={color} />,
        }}
      />
    </Tabs>
  );
}
