import React from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';
import { useDemoStore } from '../../src/data/demoStore';
import { STITCH_COLORS } from '../../src/theme/stitchTokens';

export default function WorkOrderDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { locale } = useLocale();
  const { workOrders } = useDemoStore();
  const fr = locale === 'fr';

  const wo = workOrders.find((w) => w.id === id) ?? workOrders[0];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={{ fontSize: 16, color: '#93C5FD' }}>←</Text>
          <Text style={styles.backText}>{fr ? 'Retour' : 'Back'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{wo.reference}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.pillar}>{fr ? wo.pillarFr : wo.pillarEn}</Text>
          <Text style={styles.title}>{fr ? wo.titleFr : wo.titleEn}</Text>
          <Text style={styles.meta}>{wo.customer} • {wo.site}</Text>
          <Text style={styles.meta}>{wo.location}</Text>
          <Text style={styles.sla}>SLA: {wo.slaTime} • {wo.priority}</Text>
        </View>

        <Pressable style={styles.primaryBtn} onPress={() => router.push('/work-order/checklist')}>
          <Text style={{ fontSize: 16, color: '#FFFFFF' }}>☑</Text>
          <Text style={styles.primaryText}>
            {fr ? 'Contrôle & Preuves Terrain' : 'Checklist & Field Evidence'}
          </Text>
        </Pressable>

        <Pressable style={styles.secondaryBtn} onPress={() => router.push('/work-order/sign-off')}>
          <Text style={{ fontSize: 16, color: STITCH_COLORS.onSurface }}>✎</Text>
          <Text style={styles.secondaryText}>
            {fr ? 'Rapport & Signature Client' : 'Report & Customer Sign-Off'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: STITCH_COLORS.background },
  header: {
    backgroundColor: STITCH_COLORS.primary,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backText: { color: '#93C5FD', fontSize: 14, fontWeight: '600' },
  headerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  container: { padding: 16, gap: 12 },
  card: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    gap: 6,
  },
  pillar: { fontSize: 12, fontWeight: '700', color: STITCH_COLORS.secondary },
  title: { fontSize: 18, fontWeight: '700', color: STITCH_COLORS.onSurface },
  meta: { fontSize: 13, color: STITCH_COLORS.onSurfaceVariant },
  sla: { fontSize: 12, fontWeight: '600', color: STITCH_COLORS.warning, marginTop: 4 },
  primaryBtn: {
    backgroundColor: STITCH_COLORS.secondary,
    borderRadius: 10,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  secondaryBtn: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    borderRadius: 10,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  secondaryText: { color: STITCH_COLORS.onSurface, fontSize: 14, fontWeight: '600' },
});
