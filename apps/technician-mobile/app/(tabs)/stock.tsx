import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocale } from '../../src/i18n/LocaleContext';

export default function StockTab() {
  const { locale } = useLocale();
  const fr = locale === 'fr';
  const [qty, setQty] = useState(25);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sku}>SKU-FO-24C • {fr ? 'Câble Fibre Optique 24FO' : '24-Core Fibre Cable'}</Text>
        <Text style={styles.meta}>
          {fr ? 'Lot #LOT-2026-08 • Unité : mètre (m)' : 'Batch #LOT-2026-08 • Unit: meter (m)'}
        </Text>
        <View style={styles.stepper}>
          <Pressable style={styles.stepBtn} onPress={() => setQty((q) => Math.max(0, q - 5))}>
            <Text style={styles.stepText}>-5</Text>
          </Pressable>
          <Text style={styles.qty}>{qty} m</Text>
          <Pressable style={styles.stepBtn} onPress={() => setQty((q) => q + 5)}>
            <Text style={styles.stepText}>+5</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#F7F9FB', flexGrow: 1 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  sku: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  meta: { fontSize: 12, color: '#64748B', marginBottom: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepBtn: { backgroundColor: '#00142F', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  stepText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  qty: { fontSize: 18, fontWeight: '700', color: '#1D4ED8' },
});
