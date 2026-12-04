import { ENV, hasGooglePickerApiKeyConfigured } from '@/config/env';
import { getActiveAccessToken } from './googleAuth';
import type {} from '@/types/global';

function loadPickerApi(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.picker) {
      resolve();
      return;
    }
    if (!window.gapi) {
      reject(new Error('Skrip Google API (gapi) belum dimuat.'));
      return;
    }
    window.gapi.load('picker', () => resolve());
  });
}

export async function pickDriveFolder(): Promise<{ id: string; name: string } | null> {
  if (!hasGooglePickerApiKeyConfigured()) {
    throw new Error(
      'VITE_GOOGLE_API_KEY belum dikonfigurasi. Anda tetap dapat menempelkan tautan atau ID folder Google Drive secara manual.',
    );
  }
  const token = getActiveAccessToken();
  if (!token) {
    throw new Error('Silakan login dengan Google terlebih dahulu.');
  }

  await loadPickerApi();
  const pickerApi = window.google?.picker;
  if (!pickerApi) {
    throw new Error('Google Picker API tidak tersedia.');
  }

  return new Promise((resolve) => {
    const view = new pickerApi.DocsView(pickerApi.ViewId.FOLDERS)
      .setIncludeFolders(true)
      .setSelectFolderEnabled(true);

    const picker = new pickerApi.PickerBuilder()
      .addView(view)
      .enableFeature(pickerApi.Feature.SUPPORT_DRIVES)
      .setOAuthToken(token)
      .setDeveloperKey(ENV.googleApiKey)
      .setTitle('Pilih Folder Root Project DockBuddy (mis. PBL_Kelompok9)')
      .setCallback((data) => {
        if (data.action === pickerApi.Action.PICKED && data.docs?.[0]) {
          resolve({ id: data.docs[0].id, name: data.docs[0].name });
        } else if (data.action === pickerApi.Action.CANCEL) {
          resolve(null);
        }
      })
      .build();

    picker.setVisible(true);
  });
}
