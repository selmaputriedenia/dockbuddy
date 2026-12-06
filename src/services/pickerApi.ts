import { ENV, hasGooglePickerApiKeyConfigured } from '@/config/env';
import { getActiveAccessToken } from './googleAuth';
import type {} from '@/types/global';

let pickerScriptPromise: Promise<void> | null = null;

function loadPickerScript(): Promise<void> {
  if (window.gapi) return Promise.resolve();
  if (pickerScriptPromise) return pickerScriptPromise;

  pickerScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;

    const timeoutId = window.setTimeout(() => {
      script.remove();
      pickerScriptPromise = null;
      reject(new Error('Google API gagal dimuat dalam batas waktu.'));
    }, 8000);

    script.onload = () => {
      window.clearTimeout(timeoutId);
      if (window.gapi) {
        resolve();
      } else {
        pickerScriptPromise = null;
        reject(new Error('Skrip Google API dimuat tetapi tidak tersedia.'));
      }
    };
    script.onerror = () => {
      window.clearTimeout(timeoutId);
      script.remove();
      pickerScriptPromise = null;
      reject(new Error('Skrip Google API gagal dimuat. Periksa koneksi internet.'));
    };

    document.head.appendChild(script);
  });

  return pickerScriptPromise;
}

function loadPickerApi(): Promise<void> {
  if (window.google?.picker) return Promise.resolve();

  return loadPickerScript().then(
    () =>
      new Promise<void>((resolve, reject) => {
        const gapi = window.gapi;
        if (!gapi) {
          reject(new Error('Skrip Google API (gapi) belum dimuat.'));
          return;
        }
        const timeoutId = window.setTimeout(
          () => reject(new Error('Google Picker API gagal dimuat dalam batas waktu.')),
          8000,
        );
        gapi.load('picker', () => {
          window.clearTimeout(timeoutId);
          if (window.google?.picker) {
            resolve();
          } else {
            reject(new Error('Google Picker API gagal dimuat.'));
          }
        });
      }),
  );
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
