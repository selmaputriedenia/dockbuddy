export const DEFAULT_ROOT_FOLDER_NAME = 'PBL_Kelompok9';
export const DATA_FOLDER_NAME = '_dockbuddy_data';

export const PROJECT_SUBFOLDERS = [
  { key: '01_literatur', label: '01_literatur', description: 'Jurnal rujukan, kurasi domain MD1 & DMD' },
  { key: '02_protein', label: '02_protein', description: 'Struktur 1DXX, alignment, receptor.pdbqt' },
  { key: '03_ligan', label: '03_ligan', description: 'Kandidat ligan, kontrol negatif, ligan.pdbqt' },
  { key: '04_binding_site', label: '04_binding_site', description: 'Prediksi kantong & koordinat grid box' },
  { key: '05_docking', label: '05_docking', description: 'Konfigurasi Vina, log, output pose .pdbqt' },
  { key: '06_analisis', label: '06_analisis', description: 'Hasil PLIP, visualisasi PyMOL/ChimeraX' },
  { key: '07_laporan', label: '07_laporan', description: 'Gambar render akhir, tabel, laporan & slide' },
] as const;

export type SubfolderKey = (typeof PROJECT_SUBFOLDERS)[number]['key'];

export const COLLECTION_FILES = [
  'project.json',
  'members.json',
  'tasks.json',
  'reviews.json',
  'handoffs.json',
  'files_index.json',
  'docs_index.json',
  'log.json',
  'tool_versions.json',
  'risks.json',
  'ligands.json',
  'pockets.json',
  'docking_results.json',
  'interactions.json',
  'alignment.json',
  'qc.json',
  'deliverables.json',
  'notifications.json',
] as const;

export type CollectionFileName = (typeof COLLECTION_FILES)[number];

/**
 * Pemetaan folder penyimpanan per-entitas di dalam `_dockbuddy_data/`
 * agar edit bersamaan pada entitas berbeda tidak saling menimpa.
 */
export const ENTITY_COLLECTION_FOLDERS: Record<string, string> = {
  'tasks.json': 'tasks',
  'handoffs.json': 'handoffs',
  'files_index.json': 'files_index',
  'docs_index.json': 'docs_index',
  'tool_versions.json': 'tool_versions',
  'risks.json': 'risks',
  'ligands.json': 'ligands',
  'pockets.json': 'pockets',
  'docking_results.json': 'dockingResults',
  'interactions.json': 'interactions',
  'alignment.json': 'alignment',
  'qc.json': 'qc',
  'deliverables.json': 'deliverables',
};

export const APPEND_ONLY_FOLDERS: Record<string, string> = {
  'log.json': 'log',
  'notifications.json': 'notifications',
  'reviews.json': 'reviews',
};

export const LOCKS_FOLDER_NAME = 'locks';
export const INDEX_FILE_NAME = '_index.json';

export function sanitizeFilePart(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

export function getEntityFileName(
  collectionFile: CollectionFileName,
  entity: { id: string; code?: string },
): string {
  if (collectionFile === 'tasks.json') {
    const suffix = sanitizeFilePart(entity.id.replace(/^task-/, '') || entity.code || entity.id);
    return `task_${suffix}.json`;
  }
  return `${sanitizeFilePart(entity.id)}.json`;
}

export function createAppendOnlyFileName(userId: string): string {
  const ts = Date.now();
  const rand = Math.random().toString(36).slice(2, 8);
  return `${ts}_${sanitizeFilePart(userId)}_${rand}.json`;
}

export const LAST_FOLDER_STORAGE_KEY = 'dockbuddy_last_project_folder_id';
export const TOKEN_SESSION_STORAGE_KEY = 'dockbuddy_gis_session';
