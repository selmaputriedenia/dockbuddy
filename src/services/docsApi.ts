import type { DocIndexItem } from '@/domain/types';
import { authorizedGoogleFetch, DriveApiError, moveDriveFileToFolder } from './driveApi';

interface DocsApiDocument {
  documentId: string;
  title: string;
  body?: {
    content?: Array<{
      paragraph?: {
        elements?: Array<{
          textRun?: { content?: string };
        }>;
      };
    }>;
  };
}

function buildDocTemplateText(
  category: DocIndexItem['category'],
  title: string,
  projectTitle: string,
): string {
  const today = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  switch (category) {
    case 'Notulen':
      return (
        `${title}\nProyek: ${projectTitle}\nTanggal: ${today}\n\n` +
        `1. Peserta Rapat (Anggota 1 / 2 / 3)\n- \n\n` +
        `2. Agenda & Pembahasan\n- \n\n` +
        `3. Keputusan Penting\n- \n\n` +
        `4. Tindak Lanjut & Tenggat\n- \n`
      );
    case 'Protokol':
      return (
        `${title}\nProyek: ${projectTitle}\nTanggal: ${today}\n\n` +
        `1. Tujuan Prosedur\n- \n\n` +
        `2. Perangkat Lunak & Versi\n- \n\n` +
        `3. Parameter Kunci (PDB 1DXX / Grid Box / AutoDock Vina)\n- \n\n` +
        `4. Langkah Eksekusi\n1. \n2. \n\n` +
        `5. Kriteria Kendali Mutu (QC)\n- \n`
      );
    case 'Catatan Analisis':
      return (
        `${title}\nProyek: ${projectTitle}\nTanggal: ${today}\n\n` +
        `1. Ringkasan Pose & Afinitas (kcal/mol)\n- \n\n` +
        `2. Profil Interaksi PLIP (H-Bond, Hidrofobik, Pi-Stacking)\n- \n\n` +
        `3. Perbandingan Terhadap Kontrol Negatif\n- \n\n` +
        `4. Kesimpulan Sementara\n- \n`
      );
    case 'Draft Laporan':
      return (
        `${title}\n${projectTitle}\nTanggal: ${today}\n\n` +
        `BAB I. PENDAHULUAN\nLatar belakang Duchenne Muscular Dystrophy (DMD) dan domain microdystrophin (PDB 1DXX)...\n\n` +
        `BAB II. METODE IN SILICO\nPreparasi reseptor, seleksi ligan & kontrol negatif, prediksi kantong, validasi 1IEP, AutoDock Vina, dan PLIP...\n\n` +
        `BAB III. HASIL & PEMBAHASAN\n\n` +
        `BAB IV. KESIMPULAN\n`
      );
  }
}

export async function createGoogleDocWithTemplate(params: {
  title: string;
  category: DocIndexItem['category'];
  targetFolderId: string;
  projectTitle: string;
}): Promise<{ googleDocId: string; webViewLink: string; summary: string }> {
  const createResp = await authorizedGoogleFetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: params.title }),
  });

  if (!createResp.ok) {
    const errText = await createResp.text().catch(() => '');
    throw new DriveApiError(
      `Gagal membuat Google Doc (${createResp.status}): ${errText}`,
      createResp.status,
    );
  }

  const doc = (await createResp.json()) as DocsApiDocument;
  const starterText = buildDocTemplateText(params.category, params.title, params.projectTitle);

  const updateResp = await authorizedGoogleFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(doc.documentId)}:batchUpdate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: starterText,
            },
          },
        ],
      }),
    },
  );

  if (!updateResp.ok) {
    const errText = await updateResp.text().catch(() => '');
    throw new DriveApiError(
      `Dokumen dibuat tetapi gagal mengisi template (${updateResp.status}): ${errText}`,
      updateResp.status,
    );
  }

  let webViewLink = `https://docs.google.com/document/d/${doc.documentId}/edit`;
  if (params.targetFolderId) {
    const moved = await moveDriveFileToFolder(doc.documentId, params.targetFolderId);
    if (moved.webViewLink) {
      webViewLink = moved.webViewLink;
    }
  }

  return {
    googleDocId: doc.documentId,
    webViewLink,
    summary: `Google Doc "${params.title}" (${params.category}) — teks lengkap tersimpan di Google Docs.`,
  };
}

export async function fetchGoogleDocSummary(googleDocId: string): Promise<string> {
  const resp = await authorizedGoogleFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(googleDocId)}`,
  );
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new DriveApiError(
      `Gagal membaca Google Doc (${resp.status}): ${errText}`,
      resp.status,
    );
  }
  const doc = (await resp.json()) as DocsApiDocument;
  const parts: string[] = [];
  for (const block of doc.body?.content ?? []) {
    for (const el of block.paragraph?.elements ?? []) {
      if (el.textRun?.content) {
        parts.push(el.textRun.content);
      }
    }
  }
  const text = parts.join('').trim();
  return text ? text.slice(0, 500) : '(Dokumen masih kosong)';
}
