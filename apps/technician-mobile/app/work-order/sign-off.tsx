import React, { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';

export default function WorkOrderSignOffScreen() {
  const router = useRouter();
  const { locale } = useLocale();
  const fr = locale === 'fr';
  const [customerName, setCustomerName] = useState('');
  const [signed, setSigned] = useState(false);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>{fr ? '← Retour' : '← Back'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>
          {fr ? 'Rapport & Signature' : 'Report & Sign-Off'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            {fr
              ? 'La signature capturée est en attente de validation superviseur (non approuvée légalement à ce stade).'
              : 'Captured signature is pending supervisor validation (not legally approved at this stage).'}
          </Text>
        </View>

        <Text style={styles.label}>{fr ? 'Nom du représentant client' : 'Customer Representative Name'}</Text>
        <TextInput
          style={styles.input}
          value={customerName}
          onChangeText={setCustomerName}
          placeholder={fr ? 'Nom complet' : 'Full name'}
        />

        <Pressable style={styles.sigPad} onPress={() => setSigned(true)}>
          <Text style={styles.sigText}>
            {signed
              ? fr ? '✓ Signature capturée (aperçu)' : '✓ Signature captured (preview)'
              : fr ? 'Appuyer pour simuler la zone de signature' : 'Tap to preview signature capture'}
          </Text>
        </Pressable>

        <Pressable style={styles.submitBtn} onPress={() => router.replace('/(tabs)')}>
          <Text style={styles.submitText}>
            {fr ? 'Enregistrer en file locale (aperçu)' : 'Queue Locally (UI Preview)'}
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
  notice: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A', borderWidth: 1, borderRadius: 10, padding: 12 },
  noticeText: { color: '#92400E', fontSize: 12, fontWeight: '500' },
  label: { fontSize: 12, fontWeight: '600', color: '#334155' },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 12, fontSize: 14 },
  sigPad: {
    height: 140,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sigText: { color: '#475569', fontSize: 13, fontWeight: '500' },
  submitBtn: { backgroundColor: '#1D4ED8', paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
