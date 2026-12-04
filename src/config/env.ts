export const ENV = {
  googleClientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '',
  googleApiKey: (import.meta.env.VITE_GOOGLE_API_KEY as string | undefined)?.trim() ?? '',
  enableSheetsExport: import.meta.env.VITE_ENABLE_SHEETS_EXPORT === 'true',
};

export function hasGoogleOAuthConfigured(): boolean {
  return (
    Boolean(ENV.googleClientId) &&
    !ENV.googleClientId.includes('your-oauth-client-id')
  );
}

export function hasGooglePickerApiKeyConfigured(): boolean {
  return (
    Boolean(ENV.googleApiKey) &&
    !ENV.googleApiKey.includes('your-restricted-browser-api-key')
  );
}

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/documents',
  ...(ENV.enableSheetsExport ? ['https://www.googleapis.com/auth/spreadsheets'] : []),
].join(' ');
