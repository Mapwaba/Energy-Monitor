import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';
import { useDemoStore, type WorkOrderStatus } from '../../src/data/demoStore';
import { STITCH_COLORS } from '../../src/theme/stitchTokens';

type FilterKey = 'ALL' | WorkOrderStatus;

export default function OrdersScreen() {
  const router = useRouter();
  const { locale } = useLocale();
  const { workOrders } = useDemoStore();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const fr = locale === 'fr';
  const [filter, setFilter] = useState<FilterKey>('ALL');

  const filtered = useMemo(() => {
    if (filter === 'ALL') return workOrders;
    return workOrders.filter((w) => w.status === filter);
  }, [workOrders, filter]);

  const filters: { key: FilterKey; labelFr: string; labelEn: string }[] = [
    { key: 'ALL', labelFr: 'Tous', labelEn: 'All' },
    { key: 'ASSIGNED', labelFr: 'Assignés', labelEn: 'Assigned' },
    { key: 'IN_PROGRESS', labelFr: 'En cours', labelEn: 'In Progress' },
    { key: 'COMPLETED', labelFr: 'Clôturés', labelEn: 'Completed' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.filterRow}>
        {filters.map((f) => (
          <Pressable
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.filterPill, filter === f.key && styles.filterPillActive]}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
              {fr ? f.labelFr : f.labelEn}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.grid, isTablet && styles.gridTablet]}>
        {filtered.map((wo) => (
          <Pressable
            key={wo.id}
            style={[styles.card, isTablet && styles.cardTablet]}
            onPress={() => router.push(`/work-order/details?id=${wo.id}`)}
          >
            <View style={styles.cardTop}>
              <Text style={styles.woRef}>{wo.reference}</Text>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor:
                      wo.status === 'COMPLETED'
                        ? STITCH_COLORS.successContainer
                        : wo.status === 'IN_PROGRESS'
                          ? '#EFF6FF'
                          : STITCH_COLORS.warningContainer,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    {
                      color:
                        wo.status === 'COMPLETED'
                          ? STITCH_COLORS.onSuccessContainer
                          : wo.status === 'IN_PROGRESS'
                            ? STITCH_COLORS.secondary
                            : STITCH_COLORS.onWarningContainer,
                    },
                  ]}
                >
                  {wo.status.replace('_', ' ')}
                </Text>
              </View>
            </View>

            <Text style={styles.title}>{fr ? wo.titleFr : wo.titleEn}</Text>

            <View style={styles.metaRow}>
              <Text style={{ fontSize: 12, color: STITCH_COLORS.onSurfaceVariant }}>🏢</Text>
              <Text style={styles.metaText}>{wo.customer} • {wo.site}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={{ fontSize: 12, color: STITCH_COLORS.onSurfaceVariant }}>📍</Text>
              <Text style={styles.metaText}>{wo.location}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={{ fontSize: 12, color: STITCH_COLORS.onSurfaceVariant }}>◷</Text>
              <Text style={styles.metaText}>
                {wo.priority} • SLA {wo.slaTime}
              </Text>
            </View>

            <View style={styles.actions}>
              <Pressable
                style={styles.primaryBtn}
                onPress={() => router.push(`/work-order/details?id=${wo.id}`)}
              >
                <Text style={styles.primaryBtnText}>
                  {fr ? 'Ouvrir détails' : 'Open Details'}
                </Text>
              </Pressable>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => router.push('/work-order/checklist')}
              >
                <Text style={styles.secondaryBtnText}>
                  {fr ? 'Contrôle' : 'Checklist'} ({wo.checklistDone}/{wo.checklistTotal})
                </Text>
              </Pressable>
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, backgroundColor: STITCH_COLORS.background, flexGrow: 1 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: STITCH_COLORS.surfaceContainer,
  },
  filterPillActive: { backgroundColor: STITCH_COLORS.primary },
  filterText: { fontSize: 12, fontWeight: '600', color: STITCH_COLORS.onSurfaceVariant },
  filterTextActive: { color: STITCH_COLORS.onPrimary },
  grid: { gap: 12 },
  gridTablet: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    gap: 6,
  },
  cardTablet: { width: '48.5%' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  woRef: { fontSize: 12, fontWeight: '700', color: STITCH_COLORS.secondary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: '700' },
  title: { fontSize: 15, fontWeight: '700', color: STITCH_COLORS.onSurface, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 12, color: STITCH_COLORS.onSurfaceVariant, flex: 1 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  primaryBtn: {
    flex: 1,
    backgroundColor: STITCH_COLORS.secondary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryBtnText: { color: STITCH_COLORS.onSecondary, fontSize: 12, fontWeight: '600' },
  secondaryBtn: {
    flex: 1,
    backgroundColor: STITCH_COLORS.surfaceLow,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  secondaryBtnText: { color: STITCH_COLORS.onSurface, fontSize: 12, fontWeight: '600' },
});
