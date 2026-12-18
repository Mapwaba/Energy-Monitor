import React, { useState } from 'react';
import {
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLocale } from '../../src/i18n/LocaleContext';

export default function SignInScreen() {
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const fr = locale === 'fr';

  const [email, setEmail] = useState('m.diallo@kingtech-energie.sn');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = () => {
    if (!email.trim() || !password.trim()) {
      setError(
        fr
          ? 'Veuillez saisir votre identifiant et mot de passe.'
          : 'Please enter your email and password.'
      );
      return;
    }
    setError(null);
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.container, isTablet && styles.containerTablet]}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Image
                source={require('../../assets/kingtech-logo.jpg')}
                style={{ width: 42, height: 42, borderRadius: 8 }}
                resizeMode="cover"
              />
              <View>
                <Text style={styles.brand}>KingField-360</Text>
                <Text style={styles.subBrand}>KingTech Energie SARL</Text>
              </View>
            </View>
            <View style={styles.langSwitch}>
              <Pressable
                onPress={() => setLocale('fr')}
                style={[styles.langBtn, fr && styles.langBtnActive]}
              >
                <Text style={[styles.langText, fr && styles.langTextActive]}>FR</Text>
              </Pressable>
              <Pressable
                onPress={() => setLocale('en')}
                style={[styles.langBtn, !fr && styles.langBtnActive]}
              >
                <Text style={[styles.langText, !fr && styles.langTextActive]}>EN</Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.title}>
            {fr ? 'Connexion Technicien' : 'Technician Sign-In'}
          </Text>
          <Text style={styles.desc}>
            {fr
              ? 'Authentification requise en ligne. Aucun code PIN hors-ligne ne crée de session.'
              : 'Online authentication required. No offline PIN creates a new authenticated session.'}
          </Text>

          <View style={styles.deviceBox}>
            <Text style={styles.deviceLabel}>
              {fr ? 'Identifiant appareil (informatif uniquement)' : 'Device ID (informational only)'}
            </Text>
            <Text style={styles.deviceValue}>KT-RUGGED-0412 • {fr ? 'Appairage non vérifié' : 'Pairing unverified'}</Text>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>{fr ? 'E-mail professionnel' : 'Work Email'}</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.label}>{fr ? 'Mot de passe' : 'Password'}</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
          />

          <Pressable style={styles.primaryBtn} onPress={handleSignIn}>
            <Text style={styles.primaryBtnText}>
              {fr ? 'Connexion (aperçu)' : 'Sign In (Preview)'}
            </Text>
          </Pressable>

          <View style={styles.demoBox}>
            <Text style={styles.demoTitle}>
              {fr ? 'MODE APERÇU DÉMO (UI locale uniquement)' : 'DEMO PREVIEW MODE (Local UI Only)'}
            </Text>
            <Text style={styles.demoDesc}>
              {fr
                ? 'Session de démonstration sans authentification réelle ni jeton de sécurité.'
                : 'Demonstration session only — no real authentication or security session is created.'}
            </Text>
            <Pressable style={styles.demoBtn} onPress={() => router.replace('/(tabs)')}>
              <Text style={styles.demoBtnText}>
                {fr ? 'Entrer en mode démo' : 'Enter Demo Preview'}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#00142F' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  containerTablet: { alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  brand: { fontSize: 18, fontWeight: '700', color: '#00142F' },
  subBrand: { fontSize: 12, color: '#64748B' },
  langSwitch: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 8, padding: 3, gap: 4 },
  langBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  langBtnActive: { backgroundColor: '#00142F' },
  langText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  langTextActive: { color: '#FFFFFF' },
  title: { fontSize: 22, fontWeight: '700', color: '#0F172A', marginBottom: 6 },
  desc: { fontSize: 13, color: '#475569', marginBottom: 16, lineHeight: 18 },
  deviceBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  deviceLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  deviceValue: { fontSize: 13, color: '#0F172A', fontWeight: '600', marginTop: 2 },
  errorBox: { backgroundColor: '#FEF2F2', borderRadius: 8, padding: 10, marginBottom: 12 },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '500' },
  label: { fontSize: 12, fontWeight: '600', color: '#334155', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    marginBottom: 14,
    color: '#0F172A',
  },
  primaryBtn: {
    backgroundColor: '#1D4ED8',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  demoBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  demoTitle: { fontSize: 11, fontWeight: '700', color: '#92400E', marginBottom: 4 },
  demoDesc: { fontSize: 12, color: '#78350F', marginBottom: 10, lineHeight: 16 },
  demoBtn: {
    backgroundColor: '#00142F',
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
  },
  demoBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
});
