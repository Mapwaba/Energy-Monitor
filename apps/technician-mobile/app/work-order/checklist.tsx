import React, { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';

export default function WorkOrderChecklistScreen() {
  const router = useRouter();
  const { locale } = useLocale();
  const fr = locale === 'fr';
  const [checked, setChecked] = useState<Record<string, boolean>>({ s1: true, s2: false });

  const steps = [
    { id: 's1', fr: 'Vérifier EPI et consignation sécurité', en: 'Verify PPE & safety isolation' },
    { id: 's2', fr: 'Mesure OTDR et photo coffret', en: 'OTDR measurement & cabinet photo' },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>{fr ? '← Retour' : '← Back'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>WO-2026-0412</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>
          {fr ? 'Contrôle & Preuves Terrain' : 'Checklist & Field Evidence'}
        </Text>
        <Text style={styles.policy}>
          {fr
            ? 'Horodatage GPS limité aux heures de service autorisées.'
            : 'GPS timestamping restricted to authorised working hours.'}
        </Text>

        {steps.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => setChecked((prev) => ({ ...prev, [s.id]: !prev[s.id] }))}
            style={styles.stepCard}
          >
            <Text style={styles.stepText}>
              {checked[s.id] ? '☑ ' : '☐ '}
              {fr ? s.fr : s.en}
            </Text>
          </Pressable>
        ))}

        <Pressable style={styles.nextBtn} onPress={() => router.push('/work-order/sign-off')}>
          <Text style={styles.nextBtnText}>
            {fr ? 'Continuer vers Signature Client' : 'Proceed to Customer Sign-Off'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F9FB' },
  header: { backgroundColor: '#00142F', padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  back: { color: '#93C5FD', fontSize: 14, fontWeight: '600' },
  headerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  container: { padding: 16, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  policy: { fontSize: 12, color: '#1E40AF', backgroundColor: '#EFF6FF', padding: 10, borderRadius: 8 },
  stepCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  stepText: { fontSize: 14, color: '#0F172A', fontWeight: '500' },
  nextBtn: { backgroundColor: '#1D4ED8', paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  nextBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
