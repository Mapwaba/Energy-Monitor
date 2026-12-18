import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocale } from '../../src/i18n/LocaleContext';
import { isValidCiReference } from '../../src/services/scanner/camera';
import { STITCH_COLORS } from '../../src/theme/stitchTokens';

const SAMPLE_CIS: Record<string, { name: string; pillar: string; site: string; status: string }> = {
  '00000000042': {
    name: 'OLT Huawei MA5800-X7',
    pillar: 'Fibre Optics',
    site: 'Dakar Plateau — Node N14',
    status: 'IN_SERVICE',
  },
  '00000000108': {
    name: 'Rectifier Delta 48V 100A',
    pillar: 'BTS Networks',
    site: 'Pikine — Tower PK-08',
    status: 'MAINTENANCE',
  },
};

export default function ScannerScreen() {
  const { locale } = useLocale();
  const fr = locale === 'fr';
  const [ciRef, setCiRef] = useState('00000000042');
  const [cameraNotice, setCameraNotice] = useState(false);
  const [lookupState, setLookupState] = useState<
    | { type: 'idle' }
    | { type: 'invalid' }
    | { type: 'not_found'; ref: string }
    | { type: 'found'; ref: string; asset: { name: string; pillar: string; site: string; status: string } }
  >({ type: 'idle' });

  const handleLookup = () => {
    const trimmed = ciRef.trim();
    if (!isValidCiReference(trimmed)) {
      setLookupState({ type: 'invalid' });
      return;
    }
    const found = SAMPLE_CIS[trimmed];
    if (!found) {
      setLookupState({ type: 'not_found', ref: trimmed });
      return;
    }
    setLookupState({ type: 'found', ref: trimmed, asset: found });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.viewfinder}>
        <View style={styles.reticle}>
          <Text style={{ fontSize: 34, color: '#93C5FD', fontWeight: '700' }}>⌖</Text>
        </View>
        <Text style={styles.vfTitle}>
          {fr ? 'Viseur Scanneur CI / Code-barres' : 'CI / Barcode Scanner Frame'}
        </Text>
        <Pressable style={styles.camBtn} onPress={() => setCameraNotice(true)}>
          <Text style={{ fontSize: 14, color: STITCH_COLORS.onPrimary }}>📷</Text>
          <Text style={styles.camBtnText}>
            {fr ? 'Activer caméra (aperçu)' : 'Activate Camera (Preview)'}
          </Text>
        </Pressable>
        {cameraNotice && (
          <Text style={styles.camNotice}>
            {fr
              ? 'Limitation démo : le matériel caméra natif (expo-camera) n’est pas encore connecté.'
              : 'Demo limitation: native camera hardware (expo-camera) is not yet wired.'}
          </Text>
        )}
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
          placeholder="00000000042"
        />
        <Pressable style={styles.lookupBtn} onPress={handleLookup}>
          <Text style={styles.lookupBtnText}>
            {fr ? 'Rechercher actif (échantillon)' : 'Lookup Sample Asset'}
          </Text>
        </Pressable>

        {lookupState.type === 'invalid' && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {fr
                ? 'Référence invalide : exactement 11 chiffres requis (^[0-9]{11}$).'
                : 'Invalid reference: exactly 11 decimal digits required (^[0-9]{11}$).'}
            </Text>
          </View>
        )}

        {lookupState.type === 'not_found' && (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>
              {fr
                ? `CI ${lookupState.ref} introuvable dans les données de démonstration (essayez 00000000042 ou 00000000108).`
                : `CI ${lookupState.ref} not found in sample data (try 00000000042 or 00000000108).`}
            </Text>
          </View>
        )}

        {lookupState.type === 'found' && (
          <View style={styles.successBox}>
            <Text style={styles.successTitle}>
              CI {lookupState.ref} • {lookupState.asset.name}
            </Text>
            <Text style={styles.successMeta}>
              {lookupState.asset.pillar} • {lookupState.asset.site}
            </Text>
            <Text style={styles.successStatus}>{lookupState.asset.status}</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, backgroundColor: STITCH_COLORS.background, flexGrow: 1 },
  viewfinder: {
    backgroundColor: STITCH_COLORS.primary,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  reticle: {
    width: 96,
    height: 96,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: STITCH_COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  vfTitle: { color: STITCH_COLORS.onPrimary, fontSize: 15, fontWeight: '700' },
  camBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: STITCH_COLORS.primaryContainer,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  camBtnText: { color: STITCH_COLORS.onPrimary, fontSize: 12, fontWeight: '600' },
  camNotice: { color: '#FDE68A', fontSize: 11, textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: STITCH_COLORS.surfaceLowest,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    gap: 10,
  },
  label: { fontSize: 12, fontWeight: '600', color: STITCH_COLORS.onSurfaceVariant },
  input: {
    borderWidth: 1,
    borderColor: STITCH_COLORS.outlineVariant,
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: STITCH_COLORS.onSurface,
  },
  lookupBtn: {
    backgroundColor: STITCH_COLORS.secondary,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  lookupBtnText: { color: STITCH_COLORS.onSecondary, fontSize: 14, fontWeight: '600' },
  errorBox: { backgroundColor: STITCH_COLORS.errorContainer, padding: 10, borderRadius: 8 },
  errorText: { color: STITCH_COLORS.onErrorContainer, fontSize: 12, fontWeight: '600' },
  warnBox: { backgroundColor: STITCH_COLORS.warningContainer, padding: 10, borderRadius: 8 },
  warnText: { color: STITCH_COLORS.onWarningContainer, fontSize: 12, fontWeight: '500' },
  successBox: { backgroundColor: STITCH_COLORS.successContainer, padding: 12, borderRadius: 8, gap: 4 },
  successTitle: { color: STITCH_COLORS.onSuccessContainer, fontSize: 14, fontWeight: '700' },
  successMeta: { color: STITCH_COLORS.onSuccessContainer, fontSize: 12 },
  successStatus: { color: STITCH_COLORS.success, fontSize: 11, fontWeight: '700' },
});
