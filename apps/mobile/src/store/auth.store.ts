import type { SupportedLocale, UserRole } from '@fixloop/shared-types';
import { create } from 'zustand';

export interface SessionUser {
  id: string;
  orgId: string;
  role: UserRole;
  name: string;
  locale: SupportedLocale;
}

interface AuthState {
  accessToken: string | null;
  user: SessionUser | null;
  locale: SupportedLocale;
  setSession: (accessToken: string, user: SessionUser) => void;
  setLocale: (locale: SupportedLocale) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  locale: 'en',
  setSession: (accessToken, user) =>
    set({
      accessToken,
      user,
      locale: user.locale,
    }),
  setLocale: (locale) => set({ locale }),
  clearSession: () => set({ accessToken: null, user: null }),
}));

export function homeRouteForRole(role: UserRole): '/(resident)' | '/(technician)' | '/(manager)' {
  switch (role) {
    case 'resident':
      return '/(resident)';
    case 'technician':
      return '/(technician)';
    case 'manager':
    case 'admin':
      return '/(manager)';
  }
}
