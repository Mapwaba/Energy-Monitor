import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocale } from '../../src/i18n/LocaleContext';

export default function ScannerTab() {
  const { locale } = useLocale();
  const fr = locale === 'fr';
  const [ciRef, setCiRef] = useState('00000000042');
  const [result, setResult] = useState<string | null>(null);

  const handleLookup = () => {
    if (!/^[0-9]{11}$/.test(ciRef.trim())) {
      setResult(
        fr
          ? 'Erreur : la référence CI doit contenir exactement 11 chiffres.'
          : 'Error: CI reference must be exactly 11 digits.'
      );
      return;
    }
    setResult(
      fr
        ? `CI ${ciRef} • OLT Huawei MA5800 (aperçu local)`
        : `CI ${ciRef} • OLT Huawei MA5800 (local preview)`
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.viewfinder}>
        <Text style={styles.vfTitle}>
          {fr ? 'Viseur Caméra QR / Code-barres' : 'QR / Barcode Camera Viewfinder'}
        </Text>
        <Text style={styles.vfSub}>
          {fr
            ? 'Module natif expo-camera prêt pour la Phase B. NFC prévu ultérieurement.'
            : 'Native expo-camera module prepared for Phase B. NFC planned.'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>
          {fr ? 'Saisie manuelle référence CI (11 chiffres)' : 'Manual 11-digit CI Reference'}
        </Text>
        <TextInput
          style={styles.input}
          value={ciRef}
          onChangeText={setCiRef}
          keyboardType="numeric"
          maxLength={11}
        />
        <Pressable style={styles.btn} onPress={handleLookup}>
          <Text style={styles.btnText}>{fr ? 'Vérifier CI' : 'Lookup CI'}</Text>
        </Pressable>
        {result && <Text style={styles.result}>{result}</Text>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16, backgroundColor: '#F7F9FB', flexGrow: 1 },
  viewfinder: {
    height: 200,
    backgroundColor: '#00142F',
    borderRadius: 14,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  vfTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginBottom: 6 },
  vfSub: { color: '#94A3B8', fontSize: 12, textAlign: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  label: { fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  btn: { backgroundColor: '#1D4ED8', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  result: { marginTop: 12, fontSize: 13, color: '#0F172A', fontWeight: '500' },
});
