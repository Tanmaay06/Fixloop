import { describe, expect, it } from 'vitest';
import { getTranslations } from './i18n/index.js';
import { homeRouteForRole, useAuthStore } from './store/auth.store.js';

describe('mobile foundations', () => {
  it('provides English and Hindi translations', () => {
    const en = getTranslations('en');
    const hi = getTranslations('hi');
    expect(en.appName).toBe('FixLoop');
    expect(hi.appName).toBe('FixLoop');
    expect(en.auth.requestOtp).toBe('Send OTP');
    expect(hi.auth.requestOtp).toContain('OTP');
  });

  it('maps roles to dedicated route groups and manages auth store', () => {
    expect(homeRouteForRole('resident')).toBe('/(resident)');
    expect(homeRouteForRole('technician')).toBe('/(technician)');
    expect(homeRouteForRole('manager')).toBe('/(manager)');
    expect(homeRouteForRole('admin')).toBe('/(manager)');

    useAuthStore.getState().setSession('token-123', {
      id: 'u1',
      orgId: 'o1',
      role: 'resident',
      name: 'Aarav',
      locale: 'hi',
    });

    expect(useAuthStore.getState().locale).toBe('hi');
    expect(useAuthStore.getState().accessToken).toBe('token-123');
    useAuthStore.getState().clearSession();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });
});
