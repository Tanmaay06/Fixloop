import { useRouter } from 'expo-router';
import { Pressable, SafeAreaView, StyleSheet, Text } from 'react-native';
import { getTranslations } from '../../src/i18n';
import { useAuthStore } from '../../src/store/auth.store';

export default function TechnicianHomeScreen() {
  const router = useRouter();
  const locale = useAuthStore((s) => s.locale);
  const clearSession = useAuthStore((s) => s.clearSession);
  const t = getTranslations(locale);

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>{t.roles.technicianTitle}</Text>
      <Text style={styles.subtitle}>{t.roles.technicianSubtitle}</Text>
      <Pressable
        style={styles.signOut}
        onPress={() => {
          clearSession();
          router.replace('/(auth)/login');
        }}
      >
        <Text style={styles.signOutText}>{t.common.signOut}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: '#F8FAFC' },
  title: { fontSize: 22, fontWeight: '700', color: '#0F172A' },
  subtitle: { fontSize: 15, color: '#475569', marginTop: 8 },
  signOut: {
    marginTop: 24,
    padding: 12,
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  signOutText: { fontWeight: '600', color: '#0F172A' },
});
