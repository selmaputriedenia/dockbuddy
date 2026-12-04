import { create } from 'zustand';
import {
  clearGoogleSession,
  loadStoredSession,
  refreshAccessTokenSilent,
  signInWithGoogle,
  type AuthSession,
} from '@/services/googleAuth';

interface AuthState {
  session: AuthSession | null;
  isDemoMode: boolean;
  isAuthenticating: boolean;
  authError: string | null;
  restoreSession: () => void;
  signIn: () => Promise<void>;
  signInDemo: () => void;
  refreshSilent: () => Promise<void>;
  signOut: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  isDemoMode: false,
  isAuthenticating: false,
  authError: null,

  restoreSession: () => {
    const existing = loadStoredSession();
    if (existing) {
      set({ session: existing, isDemoMode: false });
    }
  },

  signIn: async () => {
    set({ isAuthenticating: true, authError: null });
    try {
      const session = await signInWithGoogle();
      set({ session, isDemoMode: false, isAuthenticating: false });
    } catch (err) {
      set({
        isAuthenticating: false,
        authError: err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.',
      });
    }
  },

  signInDemo: () => {
    set({
      session: {
        accessToken: 'demo-token',
        expiresAt: Date.now() + 86_400_000,
        userName: 'Nadia Putri (Mode Pratinjau)',
        userEmail: 'nadia.a1@kelompok9.ac.id',
      },
      isDemoMode: true,
      authError: null,
    });
  },

  refreshSilent: async () => {
    const updated = await refreshAccessTokenSilent();
    set({ session: updated });
  },

  signOut: () => {
    clearGoogleSession();
    set({ session: null, isDemoMode: false, authError: null });
  },

  clearError: () => set({ authError: null }),
}));
