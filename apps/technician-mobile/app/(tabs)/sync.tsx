import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocale } from '../../src/i18n/LocaleContext';
import { useDemoStore } from '../../src/data/demoStore';
import { STITCH_COLORS } from '../../src/theme/stitchTokens';

export default function SyncScreen() {
  const { locale } = useLocale();
  const { syncItems, retrySyncItem, markConflictReviewed } = useDemoStore();
  const fr = locale === 'fr';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>
          {fr ? 'Synchronisation hors-ligne (Aperçu)' : 'Offline Synchronisation (Preview)'}
        </Text>
        <Text style={styles.bannerSub}>
          {fr
            ? 'Backend non connecté. Aucune suppression silencieuse des actions ou conflits.'
            : 'Backend not connected. Technician actions and conflicts are never silently deleted.'}
        </Text>
        <Text style={styles.lastSync}>
          {fr ? 'Dernière synchro (échantillon) : 08:30' : 'Last sync (sample): 08:30'}
        </Text>
      </View>

      {syncItems.map((item) => (
        <View key={item.id} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.ref}>{item.ref}</Text>
            <Text
              style={[
                styles.badge,
                {
                  color:
                    item.status === 'CONFLICT'
                      ? STITCH_COLORS.onErrorContainer
                      : item.status === 'FAILED'
                        ? STITCH_COLORS.onWarningContainer
                        : STITCH_COLORS.secondary,
                },
              ]}
            >
              {item.status}
            </Text>
          </View>
          <Text style={styles.title}>{fr ? item.actionFr : item.actionEn}</Text>
          <Text style={styles.detail}>{fr ? item.detailFr : item.detailEn}</Text>

          <View style={styles.actions}>
            {item.status === 'FAILED' && (
              <Pressable style={styles.btn} onPress={() => retrySyncItem(item.id)}>
                <Text style={styles.btnText}>{fr ? 'Réessayer' : 'Retry'}</Text>
              </Pressable>
            )}
            {item.status === 'CONFLICT' && (
              <Pressable style={styles.btn} onPress={() => markConflictReviewed(item.id)}>
                <Text style={styles.btnText}>
                  {fr ? 'Examiner conflit' : 'Review Conflict'}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: STITCH_COLORS.background, flexGrow: 1 },
  banner: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  bannerTitle: { fontSize: 15, fontWeight: '700', color: '#1E3A8A' },
  bannerSub: { fontSize: 12, color: '#1E40AF' },
  lastSync: { fontSize: 11, color: '#3B82F6', fontWeight: '600', marginTop: 4 },
  card: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    gap: 6,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  ref: { fontSize: 12, fontWeight: '700', color: STITCH_COLORS.secondary },
  badge: { fontSize: 11, fontWeight: '700' },
  title: { fontSize: 14, fontWeight: '600', color: STITCH_COLORS.onSurface },
  detail: { fontSize: 12, color: STITCH_COLORS.onSurfaceVariant },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  btn: { backgroundColor: STITCH_COLORS.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
});
