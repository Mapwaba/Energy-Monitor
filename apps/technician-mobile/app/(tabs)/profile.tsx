import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';

export default function ProfileTab() {
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const fr = locale === 'fr';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.name}>Moussa Diallo</Text>
        <Text style={styles.role}>
          {fr ? 'Technicien Senior • Fibre & BTS' : 'Senior Technician • Fibre & BTS'}
        </Text>
        <Text style={styles.policy}>
          {fr
            ? 'Politique GPS : suivi actif uniquement pendant les heures de service autorisées.'
            : 'GPS Policy: tracking active only during authorised working hours.'}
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

      <Pressable style={styles.signOutBtn} onPress={() => router.replace('/(auth)/sign-in')}>
        <Text style={styles.signOutText}>{fr ? 'Déconnexion' : 'Sign Out'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#F7F9FB', flexGrow: 1 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  name: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  role: { fontSize: 13, color: '#64748B', marginTop: 2, marginBottom: 10 },
  policy: { fontSize: 12, color: '#1E40AF', backgroundColor: '#EFF6FF', padding: 10, borderRadius: 8 },
  sectionTitle: { fontSize: 14, fontWeight: '600', color: '#0F172A', marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center' },
  btnActive: { backgroundColor: '#1D4ED8' },
  btnText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  btnTextActive: { color: '#FFFFFF' },
  signOutBtn: { backgroundColor: '#FEE2E2', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  signOutText: { color: '#B91C1C', fontSize: 14, fontWeight: '700' },
});
