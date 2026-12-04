import { ENV, GOOGLE_SCOPES, hasGoogleOAuthConfigured } from '@/config/env';
import { TOKEN_SESSION_STORAGE_KEY } from '@/config/driveStructure';
import type { GoogleTokenResponse } from '@/types/global';

export interface AuthSession {
  accessToken: string;
  expiresAt: number;
  userName: string;
  userEmail: string;
  userPicture?: string;
}

let inMemorySession: AuthSession | null = null;
let refreshInFlight: Promise<AuthSession> | null = null;

function saveSessionToSessionStorage(session: AuthSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(TOKEN_SESSION_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(TOKEN_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Abaikan jika sessionStorage dibatasi
  }
}

export function loadStoredSession(): AuthSession | null {
  if (inMemorySession && inMemorySession.expiresAt > Date.now() + 15_000) {
    return inMemorySession;
  }
  try {
    const raw = sessionStorage.getItem(TOKEN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed.accessToken && parsed.expiresAt > Date.now() + 15_000) {
      inMemorySession = parsed;
      return parsed;
    }
    sessionStorage.removeItem(TOKEN_SESSION_STORAGE_KEY);
  } catch {
    // Abaikan parse error
  }
  return null;
}

export function getActiveAccessToken(): string | null {
  const s = loadStoredSession();
  return s?.accessToken ?? null;
}

async function waitForGisLoaded(timeoutMs = 8000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (window.google?.accounts?.oauth2) return;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(
    'Skrip Google Identity Services gagal dimuat. Periksa koneksi internet atau pemblokir iklan.',
  );
}

async function fetchUserProfile(accessToken: string): Promise<{
  name: string;
  email: string;
  picture?: string;
}> {
  const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resp.ok) {
    const aboutResp = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)',
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (!aboutResp.ok) {
      throw new Error('Gagal mengambil profil pengguna Google.');
    }
    const aboutJson = (await aboutResp.json()) as {
      user?: { displayName?: string; emailAddress?: string; photoLink?: string };
    };
    return {
      name: aboutJson.user?.displayName ?? 'Pengguna Google',
      email: aboutJson.user?.emailAddress ?? '',
      picture: aboutJson.user?.photoLink,
    };
  }
  const json = (await resp.json()) as { name?: string; email?: string; picture?: string };
  return {
    name: json.name ?? json.email ?? 'Pengguna Google',
    email: json.email ?? '',
    picture: json.picture,
  };
}

function requestToken(promptMode: '' | 'consent' | 'select_account'): Promise<GoogleTokenResponse> {
  return new Promise((resolve, reject) => {
    if (!hasGoogleOAuthConfigured()) {
      reject(
        new Error(
          'VITE_GOOGLE_CLIENT_ID belum dikonfigurasi. Tambahkan Client ID pada file .env.local atau GitHub Actions Variables.',
        ),
      );
      return;
    }

    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google Identity Services belum siap.'));
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: ENV.googleClientId,
      scope: GOOGLE_SCOPES,
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        resolve(response);
      },
      error_callback: (err) => {
        reject(new Error(err.message || `Autentikasi Google dibatalkan (${err.type}).`));
      },
    });

    client.requestAccessToken({ prompt: promptMode });
  });
}

export async function signInWithGoogle(): Promise<AuthSession> {
  if (window.location.protocol === 'file:') {
    throw new Error(
      'Login Google tidak mendukung halaman yang dibuka langsung dari file. Jalankan npm run dev dan buka http://localhost:5173, atau gunakan URL HTTPS yang terdaftar di Google Cloud.',
    );
  }
  await waitForGisLoaded();
  const tokenResp = await requestToken('select_account');
  const profile = await fetchUserProfile(tokenResp.access_token);
  const session: AuthSession = {
    accessToken: tokenResp.access_token,
    expiresAt: Date.now() + (tokenResp.expires_in || 3600) * 1000,
    userName: profile.name,
    userEmail: profile.email,
    userPicture: profile.picture,
  };
  inMemorySession = session;
  saveSessionToSessionStorage(session);
  return session;
}

export async function refreshAccessTokenSilent(): Promise<AuthSession> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      await waitForGisLoaded();
      const tokenResp = await requestToken('');
      const existing = inMemorySession ?? loadStoredSession();
      const profile = existing
        ? {
            name: existing.userName,
            email: existing.userEmail,
            picture: existing.userPicture,
          }
        : await fetchUserProfile(tokenResp.access_token);

      const updated: AuthSession = {
        accessToken: tokenResp.access_token,
        expiresAt: Date.now() + (tokenResp.expires_in || 3600) * 1000,
        userName: profile.name,
        userEmail: profile.email,
        userPicture: profile.picture,
      };
      inMemorySession = updated;
      saveSessionToSessionStorage(updated);
      return updated;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export function clearGoogleSession(): void {
  const token = inMemorySession?.accessToken;
  inMemorySession = null;
  saveSessionToSessionStorage(null);
  if (token && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(token);
    } catch {
      // Abaikan kegagalan revoke
    }
  }
}
