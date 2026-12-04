import { ENV } from '@/config/env';
import { authorizedGoogleFetch, DriveApiError, moveDriveFileToFolder } from './driveApi';

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>,
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportTableToGoogleSheets(params: {
  title: string;
  headers: string[];
  rows: Array<Array<unknown>>;
  targetFolderId?: string;
}): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  if (!ENV.enableSheetsExport) {
    throw new Error(
      'Ekspor langsung ke Google Sheets dinonaktifkan (VITE_ENABLE_SHEETS_EXPORT=false). Gunakan Ekspor CSV yang dapat langsung dibuka di Google Sheets.',
    );
  }

  const createResp = await authorizedGoogleFetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: { title: params.title },
    }),
  });

  if (!createResp.ok) {
    const errText = await createResp.text().catch(() => '');
    throw new DriveApiError(
      `Gagal membuat Google Sheet (${createResp.status}): ${errText}`,
      createResp.status,
    );
  }

  const created = (await createResp.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
  };

  const values = [
    params.headers.map((h) => String(h)),
    ...params.rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : String(c)))),
  ];

  const updateResp = await authorizedGoogleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId,
    )}/values/A1:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values }),
    },
  );

  if (!updateResp.ok) {
    const errText = await updateResp.text().catch(() => '');
    throw new DriveApiError(
      `Sheet dibuat tetapi gagal mengisi baris (${updateResp.status}): ${errText}`,
      updateResp.status,
    );
  }

  if (params.targetFolderId) {
    await moveDriveFileToFolder(created.spreadsheetId, params.targetFolderId);
  }

  return created;
}
