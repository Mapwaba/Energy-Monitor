import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocale } from '../../src/i18n/LocaleContext';
import { useDemoStore } from '../../src/data/demoStore';
import { STITCH_COLORS } from '../../src/theme/stitchTokens';

export default function StockScreen() {
  const { locale } = useLocale();
  const { stock, stockHistory, recordStockTx } = useDemoStore();
  const fr = locale === 'fr';
  const [selectedSku, setSelectedSku] = useState(stock[0]?.sku ?? 'SKU-FO-24C');
  const [qty, setQty] = useState(10);
  const [pendingType, setPendingType] = useState<'ISSUE' | 'RETURN' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeItem = stock.find((s) => s.sku === selectedSku) ?? stock[0];

  const confirmTx = () => {
    if (!pendingType || !activeItem) return;
    recordStockTx(activeItem.sku, pendingType, qty);
    setFeedback(
      fr
        ? `Mouvement démo enregistré localement (${pendingType} ${qty} ${activeItem.uom}) — non transmis au serveur.`
        : `Local demo movement recorded (${pendingType} ${qty} ${activeItem.uom}) — not submitted to backend.`
    );
    setPendingType(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.skuTabs}>
        {stock.map((item) => (
          <Pressable
            key={item.sku}
            onPress={() => {
              setSelectedSku(item.sku);
              setPendingType(null);
            }}
            style={[styles.skuPill, selectedSku === item.sku && styles.skuPillActive]}
          >
            <Text style={[styles.skuPillText, selectedSku === item.sku && styles.skuPillTextActive]}>
              {item.sku}
            </Text>
          </Pressable>
        ))}
      </View>

      {activeItem && (
        <View style={styles.card}>
          <Text style={styles.name}>{fr ? activeItem.nameFr : activeItem.nameEn}</Text>
          <Text style={styles.meta}>
            {fr ? 'Lot' : 'Batch'}: {activeItem.batch} • {fr ? 'Disponible' : 'Available'}:{' '}
            <Text style={styles.avail}>{activeItem.available} {activeItem.uom}</Text>
          </Text>

          <View style={styles.stepper}>
            <Pressable style={styles.stepBtn} onPress={() => setQty((q) => Math.max(1, q - 5))}>
              <Text style={styles.stepText}>-5</Text>
            </Pressable>
            <Text style={styles.qty}>{qty} {activeItem.uom}</Text>
            <Pressable style={styles.stepBtn} onPress={() => setQty((q) => q + 5)}>
              <Text style={styles.stepText}>+5</Text>
            </Pressable>
          </View>

          <View style={styles.actionRow}>
            <Pressable style={styles.issueBtn} onPress={() => setPendingType('ISSUE')}>
              <Text style={styles.actionText}>{fr ? 'Sortie' : 'Issue'}</Text>
            </Pressable>
            <Pressable style={styles.returnBtn} onPress={() => setPendingType('RETURN')}>
              <Text style={styles.returnText}>{fr ? 'Retour' : 'Return'}</Text>
            </Pressable>
          </View>

          {pendingType && (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>
                {fr
                  ? `Confirmer ${pendingType} de ${qty} ${activeItem.uom} ?`
                  : `Confirm ${pendingType} of ${qty} ${activeItem.uom}?`}
              </Text>
              <Pressable style={styles.confirmBtn} onPress={confirmTx}>
                <Text style={styles.confirmBtnText}>{fr ? 'Confirmer (Démo)' : 'Confirm (Demo)'}</Text>
              </Pressable>
            </View>
          )}

          {feedback && <Text style={styles.feedback}>{feedback}</Text>}
        </View>
      )}

      <Text style={styles.sectionTitle}>{fr ? 'Historique (échantillon)' : 'Transaction History (Sample)'}</Text>
      {stockHistory.map((tx) => (
        <View key={tx.id} style={styles.txRow}>
          <Text style={styles.txSku}>{tx.sku} • {tx.type}</Text>
          <Text style={styles.txQty}>{tx.qty} {tx.uom} ({tx.at})</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: STITCH_COLORS.background, flexGrow: 1 },
  skuTabs: { flexDirection: 'row', gap: 8 },
  skuPill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: STITCH_COLORS.surfaceContainer },
  skuPillActive: { backgroundColor: STITCH_COLORS.primary },
  skuPillText: { fontSize: 12, fontWeight: '600', color: STITCH_COLORS.onSurfaceVariant },
  skuPillTextActive: { color: STITCH_COLORS.onPrimary },
  card: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    gap: 12,
  },
  name: { fontSize: 16, fontWeight: '700', color: STITCH_COLORS.onSurface },
  meta: { fontSize: 13, color: STITCH_COLORS.onSurfaceVariant },
  avail: { fontWeight: '700', color: STITCH_COLORS.secondary },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepBtn: { backgroundColor: STITCH_COLORS.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  stepText: { color: '#FFFFFF', fontWeight: '700' },
  qty: { fontSize: 18, fontWeight: '700', color: STITCH_COLORS.secondary },
  actionRow: { flexDirection: 'row', gap: 10 },
  issueBtn: { flex: 1, backgroundColor: STITCH_COLORS.secondary, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  actionText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  returnBtn: { flex: 1, backgroundColor: STITCH_COLORS.surfaceLow, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  returnText: { color: STITCH_COLORS.onSurface, fontWeight: '600', fontSize: 13 },
  confirmBox: { backgroundColor: STITCH_COLORS.warningContainer, padding: 12, borderRadius: 8, gap: 8 },
  confirmTitle: { color: STITCH_COLORS.onWarningContainer, fontSize: 12, fontWeight: '700' },
  confirmBtn: { backgroundColor: STITCH_COLORS.primary, paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  confirmBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  feedback: { fontSize: 12, color: STITCH_COLORS.success, fontWeight: '600' },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: STITCH_COLORS.onSurface, marginTop: 4 },
  txRow: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  txSku: { fontSize: 12, fontWeight: '600', color: STITCH_COLORS.onSurface },
  txQty: { fontSize: 12, color: STITCH_COLORS.onSurfaceVariant },
});
