import JSZip from 'jszip';
import { COLLECTION_FILES, type CollectionFileName } from '@/config/driveStructure';
import { CollectionSchemas } from '@/domain/schemas';
import type { CollectionMap } from '@/domain/types';

export async function exportCollectionsToZip(
  collections: CollectionMap,
  projectName = 'dockbuddy',
): Promise<Blob> {
  const zip = new JSZip();
  const folder = zip.folder('_dockbuddy_data');
  if (!folder) {
    throw new Error('Gagal membuat direktori cadangan ZIP.');
  }

  for (const fileName of COLLECTION_FILES) {
    const validated = CollectionSchemas[fileName].parse(collections[fileName]);
    folder.file(fileName, JSON.stringify(validated, null, 2));
  }

  folder.file(
    'backup_manifest.json',
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        project: projectName,
        filesCount: COLLECTION_FILES.length,
      },
      null,
      2,
    ),
  );

  return zip.generateAsync({ type: 'blob' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function importCollectionsFromZip(file: File): Promise<CollectionMap> {
  const zip = await JSZip.loadAsync(file);
  const loaded = {} as CollectionMap;

  for (const fileName of COLLECTION_FILES) {
    const entry =
      zip.file(`_dockbuddy_data/${fileName}`) ??
      zip.file(fileName) ??
      zip.file(new RegExp(`(^|/)${fileName.replace('.', '\\.')}$`))[0];

    if (!entry) {
      throw new Error(`Berkas "${fileName}" tidak ditemukan di dalam arsip ZIP.`);
    }

    const text = await entry.async('string');
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      throw new Error(`Format JSON pada "${fileName}" tidak valid.`);
    }

    try {
      const validated = CollectionSchemas[fileName].parse(parsedJson);
      (loaded as Record<CollectionFileName, unknown>)[fileName] = validated;
    } catch (err) {
      throw new Error(
        `Validasi skema Zod gagal pada "${fileName}": ${
          err instanceof Error ? err.message : 'Skema tidak cocok'
        }`,
      );
    }
  }

  return loaded;
}
