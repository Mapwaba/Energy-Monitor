import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';
import { STITCH_COLORS } from '../../src/theme/stitchTokens';

export default function ProfileScreen() {
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const fr = locale === 'fr';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.name}>Moussa Diallo</Text>
        <Text style={styles.role}>
          {fr ? 'Technicien Senior • Équipe Fibre & BTS' : 'Senior Technician • Fibre & BTS Team'}
        </Text>
        <Text style={styles.shift}>
          {fr ? 'Service : Lun–Ven 07:30 – 17:30' : 'Shift: Mon–Fri 07:30 – 17:30'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {fr ? 'Politique GPS' : 'GPS Working-Hours Policy'}
        </Text>
        <Text style={styles.policyText}>
          {fr
            ? 'Collecte GPS restreinte aux heures de service autorisées uniquement.'
            : 'GPS collection restricted to authorised working hours only.'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{fr ? 'Langue / Language' : 'Language / Langue'}</Text>
        <View style={styles.row}>
          <Pressable
            onPress={() => setLocale('fr')}
            style={[styles.btn, fr && styles.btnActive]}
          >
            <Text style={[styles.btnText, fr && styles.btnTextActive]}>Français</Text>
          </Pressable>
          <Pressable
            onPress={() => setLocale('en')}
            style={[styles.btn, !fr && styles.btnActive]}
          >
            <Text style={[styles.btnText, !fr && styles.btnTextActive]}>English</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{fr ? 'Application' : 'Application Info'}</Text>
        <Text style={styles.meta}>KingField-360 Technician v0.5 • Expo SDK 58 (Demo Preview)</Text>
      </View>

      <Pressable style={styles.signOutBtn} onPress={() => router.replace('/(auth)/sign-in')}>
        <Text style={styles.signOutText}>{fr ? 'Déconnexion' : 'Sign Out'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: STITCH_COLORS.background, flexGrow: 1 },
  hero: { backgroundColor: STITCH_COLORS.primary, borderRadius: 14, padding: 18, gap: 4 },
  name: { fontSize: 19, fontWeight: '700', color: '#FFFFFF' },
  role: { fontSize: 13, color: STITCH_COLORS.onPrimaryContainer },
  shift: { fontSize: 12, color: '#93C5FD', marginTop: 4 },
  card: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    gap: 8,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: STITCH_COLORS.onSurface },
  policyText: { fontSize: 12, color: STITCH_COLORS.onSurfaceVariant },
  meta: { fontSize: 12, color: STITCH_COLORS.onSurfaceVariant },
  row: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: STITCH_COLORS.surfaceLow, alignItems: 'center' },
  btnActive: { backgroundColor: STITCH_COLORS.secondary },
  btnText: { fontSize: 13, fontWeight: '600', color: STITCH_COLORS.onSurface },
  btnTextActive: { color: '#FFFFFF' },
  signOutBtn: { backgroundColor: STITCH_COLORS.errorContainer, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  signOutText: { color: STITCH_COLORS.onErrorContainer, fontSize: 14, fontWeight: '700' },
});
