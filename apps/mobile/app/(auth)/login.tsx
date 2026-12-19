import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiRequest } from '../../src/api/client';
import { getTranslations } from '../../src/i18n';
import { homeRouteForRole, type SessionUser, useAuthStore } from '../../src/store/auth.store';

interface AuthResponse {
  accessToken: string;
  user: SessionUser;
}

export default function LoginScreen() {
  const router = useRouter();
  const locale = useAuthStore((s) => s.locale);
  const setLocale = useAuthStore((s) => s.setLocale);
  const setSession = useAuthStore((s) => s.setSession);
  const t = getTranslations(locale);

  const [mode, setMode] = useState<'resident' | 'staff'>('resident');
  const [orgSlug, setOrgSlug] = useState('sunrise-hostel');
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function handleRequestOtp() {
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{ expiresAt: string; debugCode?: string }>('/auth/otp/request', {
        method: 'POST',
        body: { orgSlug, phone },
      });
      setStatusMsg(res.debugCode ? `Dev OTP: ${res.debugCode}` : 'OTP sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request OTP');
    }
  }

  async function handleVerifyOtp() {
    setError(null);
    try {
      const res = await apiRequest<AuthResponse>('/auth/otp/verify', {
        method: 'POST',
        body: { orgSlug, phone, code: otp, locale },
      });
      setSession(res.accessToken, res.user);
      router.replace(homeRouteForRole(res.user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify OTP');
    }
  }

  async function handleStaffLogin() {
    setError(null);
    try {
      const res = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { orgSlug, email, password },
      });
      setSession(res.accessToken, res.user);
      router.replace(homeRouteForRole(res.user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign in');
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.langRow}>
        <Pressable
          onPress={() => setLocale('en')}
          style={[styles.langBtn, locale === 'en' && styles.langBtnActive]}
        >
          <Text style={styles.langText}>{t.common.english}</Text>
        </Pressable>
        <Pressable
          onPress={() => setLocale('hi')}
          style={[styles.langBtn, locale === 'hi' && styles.langBtnActive]}
        >
          <Text style={styles.langText}>{t.common.hindi}</Text>
        </Pressable>
      </View>

      <Text style={styles.title}>{t.auth.title}</Text>
      <Text style={styles.subtitle}>{t.tagline}</Text>

      <View style={styles.tabRow}>
        <Pressable
          onPress={() => setMode('resident')}
          style={[styles.tab, mode === 'resident' && styles.tabActive]}
        >
          <Text style={styles.tabText}>{t.auth.residentTab}</Text>
        </Pressable>
        <Pressable
          onPress={() => setMode('staff')}
          style={[styles.tab, mode === 'staff' && styles.tabActive]}
        >
          <Text style={styles.tabText}>{t.auth.staffTab}</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>{t.auth.orgSlugLabel}</Text>
      <TextInput
        style={styles.input}
        value={orgSlug}
        onChangeText={setOrgSlug}
        autoCapitalize="none"
      />

      {mode === 'resident' ? (
        <>
          <Text style={styles.label}>{t.auth.phoneLabel}</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <Pressable style={styles.secondaryBtn} onPress={handleRequestOtp}>
            <Text style={styles.secondaryBtnText}>{t.auth.requestOtp}</Text>
          </Pressable>
          <Text style={styles.label}>{t.auth.otpLabel}</Text>
          <TextInput
            style={styles.input}
            value={otp}
            onChangeText={setOtp}
            keyboardType="number-pad"
          />
          <Pressable style={styles.primaryBtn} onPress={handleVerifyOtp}>
            <Text style={styles.primaryBtnText}>{t.auth.verifyOtp}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.label}>{t.auth.emailLabel}</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.label}>{t.auth.passwordLabel}</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Pressable style={styles.primaryBtn} onPress={handleStaffLogin}>
            <Text style={styles.primaryBtnText}>{t.auth.signIn}</Text>
          </Pressable>
        </>
      )}

      {statusMsg ? <Text style={styles.status}>{statusMsg}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#F8FAFC' },
  langRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginBottom: 16 },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  langBtnActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  langText: { color: '#334155', fontSize: 13 },
  title: { fontSize: 24, fontWeight: '700', color: '#0F172A' },
  subtitle: { fontSize: 14, color: '#475569', marginTop: 4, marginBottom: 20 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  tab: { flex: 1, padding: 10, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center' },
  tabActive: { backgroundColor: '#0F766E' },
  tabText: { fontWeight: '600', color: '#0F172A' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 4, marginTop: 8 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
  },
  primaryBtn: {
    backgroundColor: '#0F766E',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: '#E2E8F0',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryBtnText: { color: '#0F172A', fontWeight: '600' },
  status: { marginTop: 12, color: '#0F766E', fontWeight: '600' },
  error: { marginTop: 12, color: '#B91C1C', fontWeight: '600' },
});
