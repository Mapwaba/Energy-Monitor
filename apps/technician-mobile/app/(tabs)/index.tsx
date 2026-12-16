import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';

type ViewState = 'ready' | 'loading' | 'empty' | 'error' | 'offline';

const SAMPLE_WOS = [
  {
    id: 'WO-2026-0412',
    titleFr: 'Vérification soudure OTDR — Artère Plateau B2',
    titleEn: 'OTDR splice verification — Plateau Trunk B2',
    site: 'Dakar Plateau — Node N14',
    sla: '16:00',
  },
  {
    id: 'WO-2026-0413',
    titleFr: 'Réalignement azimut antenne BTS Secteur 2',
    titleEn: 'BTS Sector 2 antenna azimuth realignment',
    site: 'Pikine — Tower PK-08',
    sla: '18:30',
  },
];

export default function WorkOrdersTab() {
  const router = useRouter();
  const { locale } = useLocale();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const fr = locale === 'fr';
  const [viewState, setViewState] = useState<ViewState>('ready');

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.stateBar}>
        {(['ready', 'loading', 'empty', 'error', 'offline'] as ViewState[]).map((s) => (
          <Pressable
            key={s}
            onPress={() => setViewState(s)}
            style={[styles.pill, viewState === s && styles.pillActive]}
          >
            <Text style={[styles.pillText, viewState === s && styles.pillTextActive]}>
              {s.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>

      {viewState === 'offline' && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            {fr
              ? 'Mode hors-ligne : données locales affichées (aucune suppression silencieuse).'
              : 'Offline mode: showing cached local records (no silent deletion).'}
          </Text>
        </View>
      )}

      {viewState === 'loading' && (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#1D4ED8" />
          <Text style={styles.muted}>{fr ? 'Chargement...' : 'Loading...'}</Text>
        </View>
      )}

      {viewState === 'empty' && (
        <View style={styles.centerBox}>
          <Text style={styles.muted}>
            {fr ? 'Aucun ordre de travail assigné.' : 'No work orders assigned.'}
          </Text>
        </View>
      )}

      {viewState === 'error' && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            {fr
              ? 'Impossible de rafraîchir les ordres de travail.'
              : 'Unable to refresh work orders.'}
          </Text>
        </View>
      )}

      {(viewState === 'ready' || viewState === 'offline') && (
        <View style={[styles.grid, isTablet && styles.gridTablet]}>
          {SAMPLE_WOS.map((wo) => (
            <View key={wo.id} style={[styles.card, isTablet && styles.cardTablet]}>
              <Text style={styles.woId}>{wo.id}</Text>
              <Text style={styles.woTitle}>{fr ? wo.titleFr : wo.titleEn}</Text>
              <Text style={styles.woMeta}>
                {wo.site} • SLA {wo.sla}
              </Text>
              <View style={styles.actions}>
                <Pressable
                  style={styles.btnPrimary}
                  onPress={() => router.push('/work-order/checklist')}
                >
                  <Text style={styles.btnPrimaryText}>
                    {fr ? 'Contrôle & Preuves' : 'Checklist & Evidence'}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.btnSecondary}
                  onPress={() => router.push('/work-order/sign-off')}
                >
                  <Text style={styles.btnSecondaryText}>
                    {fr ? 'Rapport & Signature' : 'Report & Sign-Off'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#F7F9FB', flexGrow: 1 },
  stateBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#E2E8F0' },
  pillActive: { backgroundColor: '#00142F' },
  pillText: { fontSize: 11, fontWeight: '600', color: '#334155' },
  pillTextActive: { color: '#FFFFFF' },
  offlineBanner: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A', borderWidth: 1, borderRadius: 10, padding: 12 },
  offlineText: { color: '#92400E', fontSize: 12, fontWeight: '500' },
  centerBox: { padding: 32, alignItems: 'center', gap: 8 },
  muted: { color: '#64748B', fontSize: 14 },
  errorBox: { backgroundColor: '#FEF2F2', borderRadius: 10, padding: 16 },
  errorText: { color: '#B91C1C', fontSize: 13, fontWeight: '500' },
  grid: { gap: 12 },
  gridTablet: { flexDirection: 'row', flexWrap: 'wrap' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTablet: { width: '48.5%' },
  woId: { fontSize: 12, fontWeight: '700', color: '#1D4ED8', marginBottom: 4 },
  woTitle: { fontSize: 16, fontWeight: '600', color: '#0F172A', marginBottom: 4 },
  woMeta: { fontSize: 12, color: '#64748B', marginBottom: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btnPrimary: { backgroundColor: '#1D4ED8', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  btnPrimaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  btnSecondary: { backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  btnSecondaryText: { color: '#0F172A', fontSize: 12, fontWeight: '600' },
});
