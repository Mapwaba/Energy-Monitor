import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocale } from '../../src/i18n/LocaleContext';

export default function SyncTab() {
  const { locale } = useLocale();
  const fr = locale === 'fr';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>
          {fr ? 'File de synchronisation hors-ligne' : 'Offline Sync Queue'}
        </Text>
        <Text style={styles.bannerSub}>
          {fr
            ? 'Aucune résolution silencieuse ni suppression automatique des actions en attente.'
            : 'No silent conflict resolution or automatic deletion of queued technician work.'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.itemTitle}>WO-2026-0412 • {fr ? 'Preuve photo' : 'Photo Evidence'}</Text>
        <Text style={styles.itemMeta}>
          {fr ? 'Statut : En attente (aperçu UI)' : 'Status: Pending Outbox (UI preview)'}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#F7F9FB', flexGrow: 1 },
  banner: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1, borderRadius: 12, padding: 16 },
  bannerTitle: { fontSize: 15, fontWeight: '700', color: '#1E3A8A', marginBottom: 4 },
  bannerSub: { fontSize: 12, color: '#1E40AF', lineHeight: 18 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  itemTitle: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  itemMeta: { fontSize: 12, color: '#64748B', marginTop: 4 },
});
