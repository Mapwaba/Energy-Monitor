import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';
import { useDemoStore } from '../../src/data/demoStore';
import { STITCH_COLORS } from '../../src/theme/stitchTokens';

export default function HomeDashboardScreen() {
  const router = useRouter();
  const { locale } = useLocale();
  const { workOrders, syncItems } = useDemoStore();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const fr = locale === 'fr';

  const assignedCount = workOrders.filter((w) => w.status === 'ASSIGNED').length;
  const inProgressCount = workOrders.filter((w) => w.status === 'IN_PROGRESS').length;
  const completedCount = workOrders.filter((w) => w.status === 'COMPLETED').length;
  const urgentWo = workOrders.find((w) => w.priority === 'URGENT' && w.status !== 'COMPLETED');
  const pendingSyncCount = syncItems.length;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Technician Greeting & Shift Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <Image
            source={require('../../assets/kingtech-logo.jpg')}
            style={{ width: 44, height: 44, borderRadius: 10 }}
            resizeMode="cover"
          />
          <View style={styles.heroTextWrap}>
            <Text style={styles.greeting}>
              {fr ? 'Bonjour, Moussa Diallo' : 'Hello, Moussa Diallo'}
            </Text>
            <Text style={styles.shiftText}>
              {fr
                ? 'Équipe Fibre & BTS • Service 07:30 – 17:30'
                : 'Fibre & BTS Team • Shift 07:30 – 17:30'}
            </Text>
          </View>
          <Pressable style={styles.syncPill} onPress={() => router.push('/(tabs)/sync')}>
            <Text style={{ fontSize: 13, color: STITCH_COLORS.onWarningContainer }}>☁</Text>
            <Text style={styles.syncPillText}>
              {pendingSyncCount} {fr ? 'en attente' : 'queued'}
            </Text>
          </Pressable>
        </View>
        <Text style={styles.demoNotice}>
          {fr
            ? 'Mode Aperçu Démo • Données locales simulées (aucune connexion API)'
            : 'Demo Preview Mode • Simulated local data (no live API connection)'}
        </Text>
      </View>

      {/* KPI Grid */}
      <View style={[styles.kpiGrid, isTablet && styles.kpiGridTablet]}>
        <Pressable style={[styles.kpiCard, isTablet && styles.kpiCardTablet]} onPress={() => router.push('/(tabs)/orders')}>
          <Text style={{ fontSize: 18, color: STITCH_COLORS.secondary }}>☰</Text>
          <Text style={styles.kpiVal}>{workOrders.length}</Text>
          <Text style={styles.kpiLabel}>{fr ? 'Assignés aujourd’hui' : 'Assigned Today'}</Text>
        </Pressable>

        <Pressable style={[styles.kpiCard, isTablet && styles.kpiCardTablet]} onPress={() => router.push('/(tabs)/orders')}>
          <Text style={{ fontSize: 18, color: STITCH_COLORS.secondary }}>▶</Text>
          <Text style={[styles.kpiVal, { color: STITCH_COLORS.secondary }]}>{inProgressCount}</Text>
          <Text style={styles.kpiLabel}>{fr ? 'En cours' : 'In Progress'}</Text>
        </Pressable>

        <Pressable style={[styles.kpiCard, isTablet && styles.kpiCardTablet]} onPress={() => router.push('/(tabs)/orders')}>
          <Text style={{ fontSize: 18, color: STITCH_COLORS.warning }}>◷</Text>
          <Text style={[styles.kpiVal, { color: STITCH_COLORS.warning }]}>{assignedCount}</Text>
          <Text style={styles.kpiLabel}>{fr ? 'En attente' : 'Pending'}</Text>
        </Pressable>

        <Pressable style={[styles.kpiCard, isTablet && styles.kpiCardTablet]} onPress={() => router.push('/(tabs)/orders')}>
          <Text style={{ fontSize: 18, color: STITCH_COLORS.success }}>✓</Text>
          <Text style={[styles.kpiVal, { color: STITCH_COLORS.success }]}>{completedCount}</Text>
          <Text style={styles.kpiLabel}>{fr ? 'Clôturés' : 'Completed'}</Text>
        </Pressable>
      </View>

      {/* Urgent SLA Card */}
      {urgentWo && (
        <Pressable
          style={styles.urgentCard}
          onPress={() => router.push(`/work-order/details?id=${urgentWo.id}`)}
        >
          <View style={styles.urgentHeader}>
            <View style={styles.urgentBadge}>
              <Text style={{ fontSize: 13, color: STITCH_COLORS.onErrorContainer }}>!</Text>
              <Text style={styles.urgentBadgeText}>
                {fr ? 'SLA PRIORITAIRE' : 'URGENT SLA'} • {urgentWo.slaTime}
              </Text>
            </View>
            <Text style={styles.woRef}>{urgentWo.reference}</Text>
          </View>
          <Text style={styles.urgentTitle}>{fr ? urgentWo.titleFr : urgentWo.titleEn}</Text>
          <Text style={styles.urgentMeta}>{urgentWo.customer} • {urgentWo.site}</Text>
        </Pressable>
      )}

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>{fr ? 'Accès rapide' : 'Quick Actions'}</Text>
      <View style={styles.quickRow}>
        <Pressable style={styles.quickBtn} onPress={() => router.push('/(tabs)/scanner')}>
          <Text style={{ fontSize: 20, color: STITCH_COLORS.onPrimary }}>⌖</Text>
          <Text style={styles.quickLabel}>{fr ? 'Scanneur CI' : 'CI Scanner'}</Text>
        </Pressable>
        <Pressable style={styles.quickBtn} onPress={() => router.push('/(tabs)/orders')}>
          <Text style={{ fontSize: 20, color: STITCH_COLORS.onPrimary }}>☰</Text>
          <Text style={styles.quickLabel}>{fr ? 'Ordres' : 'Orders'}</Text>
        </Pressable>
        <Pressable style={styles.quickBtn} onPress={() => router.push('/(tabs)/stock')}>
          <Text style={{ fontSize: 20, color: STITCH_COLORS.onPrimary }}>◫</Text>
          <Text style={styles.quickLabel}>Stock</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, backgroundColor: STITCH_COLORS.background, flexGrow: 1 },
  heroCard: {
    backgroundColor: STITCH_COLORS.primary,
    borderRadius: 14,
    padding: 18,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  heroTextWrap: { flex: 1 },
  greeting: { color: STITCH_COLORS.onPrimary, fontSize: 19, fontWeight: '700' },
  shiftText: { color: STITCH_COLORS.onPrimaryContainer, fontSize: 12, marginTop: 4 },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: STITCH_COLORS.warningContainer,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  syncPillText: { color: STITCH_COLORS.onWarningContainer, fontSize: 11, fontWeight: '700' },
  demoNotice: { color: '#93C5FD', fontSize: 11, marginTop: 12 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiGridTablet: { flexWrap: 'nowrap' },
  kpiCard: {
    width: '48%',
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    gap: 4,
  },
  kpiCardTablet: { flex: 1, width: 'auto' },
  kpiVal: { fontSize: 22, fontWeight: '700', color: STITCH_COLORS.onSurface },
  kpiLabel: { fontSize: 12, color: STITCH_COLORS.onSurfaceVariant, fontWeight: '500' },
  urgentCard: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: STITCH_COLORS.error,
  },
  urgentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: STITCH_COLORS.errorContainer,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  urgentBadgeText: { color: STITCH_COLORS.onErrorContainer, fontSize: 11, fontWeight: '700' },
  woRef: { fontSize: 12, fontWeight: '700', color: STITCH_COLORS.secondary },
  urgentTitle: { fontSize: 15, fontWeight: '600', color: STITCH_COLORS.onSurface, marginBottom: 4 },
  urgentMeta: { fontSize: 12, color: STITCH_COLORS.onSurfaceVariant },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: STITCH_COLORS.onSurface, marginTop: 4 },
  quickRow: { flexDirection: 'row', gap: 10 },
  quickBtn: {
    flex: 1,
    backgroundColor: STITCH_COLORS.primaryContainer,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 6,
  },
  quickLabel: { color: STITCH_COLORS.onPrimary, fontSize: 12, fontWeight: '600' },
});
