import {
  APPEND_ONLY_FOLDERS,
  COLLECTION_FILES,
  createAppendOnlyFileName,
  DATA_FOLDER_NAME,
  ENTITY_COLLECTION_FOLDERS,
  getEntityFileName,
  INDEX_FILE_NAME,
  LOCKS_FOLDER_NAME,
  PROJECT_SUBFOLDERS,
  type CollectionFileName,
} from '@/config/driveStructure';
import { CollectionIndexSchema, CollectionSchemas, SoftLockSchema } from '@/domain/schemas';
import type { CollectionIndex, CollectionMap, ProjectData, SoftLock } from '@/domain/types';
import { getActiveAccessToken, refreshAccessTokenSilent } from './googleAuth';

export interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  headRevisionId?: string;
  size?: string;
  webViewLink?: string;
  parents?: string[];
}

export class DriveApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'DriveApiError';
  }
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(concurrency, items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex++;
        results[index] = await mapper(items[index]);
      }
    }),
  );

  return results;
}

export async function authorizedGoogleFetch(
  url: string,
  init: RequestInit = {},
  retryOnUnauthorized = true,
): Promise<Response> {
  const token = getActiveAccessToken();
  if (!token) {
    throw new DriveApiError('Sesi Google tidak ditemukan atau telah kedaluwarsa.', 401);
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(url, { ...init, headers });
  if (response.status === 401 && retryOnUnauthorized) {
    const refreshed = await refreshAccessTokenSilent();
    const retryHeaders = new Headers(init.headers);
    retryHeaders.set('Authorization', `Bearer ${refreshed.accessToken}`);
    return fetch(url, { ...init, headers: retryHeaders });
  }
  return response;
}

async function parseDriveJsonOrThrow<T>(resp: Response, context: string): Promise<T> {
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new DriveApiError(`${context} (${resp.status}): ${errText || resp.statusText}`, resp.status);
  }
  return (await resp.json()) as T;
}

export function extractFolderIdFromInput(input: string): string {
  const trimmed = input.trim();
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch?.[1]) return folderMatch[1];
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch?.[1]) return idParamMatch[1];
  return trimmed;
}

export async function createDriveFolder(name: string, parentId?: string): Promise<DriveFileMeta> {
  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    body.parents = [parentId];
  }

  const resp = await authorizedGoogleFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  return parseDriveJsonOrThrow<DriveFileMeta>(resp, `Gagal membuat folder ${name}`);
}

export async function shareFolderWithWriter(folderId: string, email: string): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail) return;
  const resp = await authorizedGoogleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}/permissions?sendNotificationEmail=true`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'writer',
        type: 'user',
        emailAddress: cleanEmail,
      }),
    },
  );
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new DriveApiError(
      `Gagal membagikan folder ke ${cleanEmail} (${resp.status}): ${errText}`,
      resp.status,
    );
  }
}

export async function listFolderChildren(folderId: string): Promise<DriveFileMeta[]> {
  const fields =
    'nextPageToken,files(id,name,mimeType,modifiedTime,headRevisionId,size,webViewLink,parents)';
  const files: DriveFileMeta[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields,
      pageSize: '1000',
      includeItemsFromAllDrives: 'true',
      supportsAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const resp = await authorizedGoogleFetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    );
    const data = await parseDriveJsonOrThrow<{
      files: DriveFileMeta[];
      nextPageToken?: string;
    }>(resp, 'Gagal membaca isi folder Drive');
    files.push(...(data.files ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);

  return files;
}

export async function getFileMetadata(fileId: string): Promise<DriveFileMeta> {
  const fields = encodeURIComponent(
    'id,name,mimeType,modifiedTime,headRevisionId,size,webViewLink,parents',
  );
  const resp = await authorizedGoogleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=${fields}&supportsAllDrives=true`,
  );
  return parseDriveJsonOrThrow<DriveFileMeta>(resp, 'Gagal mengambil metadata berkas Drive');
}

export async function createJsonFileInFolder(
  folderId: string,
  fileName: string,
  payload: unknown,
): Promise<DriveFileMeta> {
  const boundary = `dockbuddy_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const metadata = JSON.stringify({
    name: fileName,
    parents: [folderId],
    mimeType: 'application/json',
  });
  const content = JSON.stringify(payload, null, 2);

  const multipartBody =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${content}\r\n` +
    `--${boundary}--`;

  const resp = await authorizedGoogleFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );
  return parseDriveJsonOrThrow<DriveFileMeta>(resp, `Gagal membuat berkas ${fileName}`);
}

export async function readJsonFile<T>(fileId: string): Promise<T> {
  const resp = await authorizedGoogleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
  );
  return parseDriveJsonOrThrow<T>(resp, 'Gagal mengunduh isi JSON dari Drive');
}

export async function updateJsonFile(fileId: string, payload: unknown): Promise<DriveFileMeta> {
  const resp = await authorizedGoogleFetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,mimeType,modifiedTime,headRevisionId`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(payload, null, 2),
    },
  );
  return parseDriveJsonOrThrow<DriveFileMeta>(resp, 'Gagal memperbarui berkas JSON di Drive');
}

export async function uploadFileToDriveFolder(
  folderId: string,
  file: File,
): Promise<DriveFileMeta> {
  const metadata = {
    name: file.name,
    parents: [folderId],
    mimeType: file.type || 'application/octet-stream',
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' }),
  );
  form.append('file', file);

  const resp = await authorizedGoogleFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink,parents',
    {
      method: 'POST',
      body: form,
    },
  );
  return parseDriveJsonOrThrow<DriveFileMeta>(resp, `Gagal mengunggah berkas ${file.name}`);
}

export async function trashDriveFile(fileId: string): Promise<void> {
  const resp = await authorizedGoogleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    },
  );
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new DriveApiError(
      `Gagal memindahkan berkas ke sampah (${resp.status}): ${errText}`,
      resp.status,
    );
  }
}

export async function moveDriveFileToFolder(
  fileId: string,
  targetFolderId: string,
): Promise<DriveFileMeta> {
  const meta = await getFileMetadata(fileId);
  const previousParents = (meta.parents || []).join(',');
  const params = new URLSearchParams({
    addParents: targetFolderId,
    fields: 'id,name,mimeType,modifiedTime,webViewLink,parents',
  });
  if (previousParents) {
    params.set('removeParents', previousParents);
  }
  const resp = await authorizedGoogleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?${params.toString()}`,
    { method: 'PATCH' },
  );
  return parseDriveJsonOrThrow<DriveFileMeta>(resp, 'Gagal memindahkan berkas ke folder tujuan');
}

export interface DriveProjectLayout {
  dataFolderId: string;
  locksFolderId: string;
  collectionFolderIds: Partial<Record<CollectionFileName, string>>;
  collectionFileIds: Partial<Record<CollectionFileName, string>>;
  entityFileIds: Record<string, string>;
  entityModifiedTimes: Record<string, string>;
  indexFileIds: Partial<Record<CollectionFileName, string>>;
  modifiedTimes: Partial<Record<CollectionFileName, string>>;
  appendFileModifiedTimes?: Partial<Record<CollectionFileName, Record<string, string>>>;
}

export async function ensureChildFolder(parentId: string, folderName: string): Promise<DriveFileMeta> {
  const existing = (await listFolderChildren(parentId)).find(
    (c) => c.name === folderName && c.mimeType === 'application/vnd.google-apps.folder',
  );
  if (existing) return existing;
  return createDriveFolder(folderName, parentId);
}

export async function readOrRebuildEntityFolder(
  folderId: string,
  collectionFile: CollectionFileName,
): Promise<{
  items: Array<Record<string, unknown>>;
  entityFileIds: Record<string, string>;
  entityModifiedTimes: Record<string, string>;
  indexFileId?: string;
  latestModifiedTime: string;
}> {
  const children = await listFolderChildren(folderId);
  const indexMeta = children.find((c) => c.name === INDEX_FILE_NAME);
  const entityFiles = children.filter(
    (c) => c.name.endsWith('.json') && c.name !== INDEX_FILE_NAME,
  );

  const [entityItems, parsedIndex] = await Promise.all([
    mapWithConcurrency(entityFiles, 8, async (meta) => ({
      meta,
      raw: (await readJsonFile<Record<string, unknown>>(meta.id)) ?? {},
    })),
    (async () => {
      if (!indexMeta) return null;
      try {
        const rawIdx = await readJsonFile<unknown>(indexMeta.id);
        return CollectionIndexSchema.parse(rawIdx);
      } catch {
        return null;
      }
    })(),
  ]);

  const itemsById = new Map<string, Record<string, unknown>>();
  const entityFileIds: Record<string, string> = {};
  const entityModifiedTimes: Record<string, string> = {};
  const fileMap: Record<string, string> = {};
  let latestModifiedTime = '';

  for (const { meta, raw } of entityItems) {
    const id = String(raw.id || meta.name.replace(/\.json$/, ''));
    const key = `${collectionFile}:${id}`;
    itemsById.set(id, { ...raw, id });
    entityFileIds[key] = meta.id;
    entityModifiedTimes[key] = meta.modifiedTime || '';
    fileMap[id] = meta.name;
    if (meta.modifiedTime && meta.modifiedTime > latestModifiedTime) {
      latestModifiedTime = meta.modifiedTime;
    }
  }

  const orderedIds: string[] = [];
  const seen = new Set<string>();
  if (parsedIndex) {
    for (const id of parsedIndex.orderedIds) {
      if (itemsById.has(id) && !seen.has(id)) {
        orderedIds.push(id);
        seen.add(id);
      }
    }
  }
  for (const id of itemsById.keys()) {
    if (!seen.has(id)) {
      orderedIds.push(id);
      seen.add(id);
    }
  }

  // Bangun ulang _index.json jika hilang atau tidak sinkron dengan isi folder
  const indexOutOfSync =
    !parsedIndex ||
    parsedIndex.orderedIds.length !== orderedIds.length ||
    orderedIds.some((id, idx) => parsedIndex!.orderedIds[idx] !== id);

  let finalIndexFileId = indexMeta?.id;
  if (indexOutOfSync) {
    const rebuiltIndex: CollectionIndex = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      orderedIds,
      fileMap,
    };
    if (indexMeta) {
      await updateJsonFile(indexMeta.id, rebuiltIndex);
    } else {
      const createdIdx = await createJsonFileInFolder(folderId, INDEX_FILE_NAME, rebuiltIndex);
      finalIndexFileId = createdIdx.id;
    }
  }

  return {
    items: orderedIds.map((id) => itemsById.get(id)!),
    entityFileIds,
    entityModifiedTimes,
    indexFileId: finalIndexFileId,
    latestModifiedTime: latestModifiedTime || new Date().toISOString(),
  };
}

export async function readAppendOnlyDriveFolder(folderId: string): Promise<{
  items: Array<Record<string, unknown>>;
  latestModifiedTime: string;
  fileModifiedTimes: Record<string, string>;
}> {
  const children = await listFolderChildren(folderId);
  const eventFiles = children.filter((c) => c.name.endsWith('.json'));
  const combined: Array<Record<string, unknown>> = [];
  const fileModifiedTimes: Record<string, string> = {};
  let latestModifiedTime = '';
  for (const meta of eventFiles) {
    fileModifiedTimes[meta.id] = meta.modifiedTime || '';
  }

  const eventItems = await mapWithConcurrency(eventFiles, 8, async (meta) => ({
    meta,
    raw: await readJsonFile<unknown>(meta.id),
  }));
  for (const { meta, raw } of eventItems) {
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (item && typeof item === 'object') combined.push(item as Record<string, unknown>);
      }
    } else if (raw && typeof raw === 'object') {
      combined.push(raw as Record<string, unknown>);
    }
    if (meta.modifiedTime && meta.modifiedTime > latestModifiedTime) {
      latestModifiedTime = meta.modifiedTime;
    }
  }

  combined.sort((a, b) =>
    String(b.createdAt || b.updatedAt || '').localeCompare(
      String(a.createdAt || a.updatedAt || ''),
    ),
  );

  return {
    items: combined,
    latestModifiedTime: latestModifiedTime || new Date().toISOString(),
    fileModifiedTimes,
  };
}

export async function compactAppendOnlyDriveFolder(
  folderId: string,
  actorId: string,
): Promise<{ compactedCount: number; newFileId: string | null }> {
  const children = await listFolderChildren(folderId);
  const eventFiles = children.filter((c) => c.name.endsWith('.json'));
  if (eventFiles.length <= 1) {
    return { compactedCount: 0, newFileId: null };
  }

  const byId = new Map<string, Record<string, unknown>>();
  for (const meta of eventFiles) {
    const raw = await readJsonFile<unknown>(meta.id);
    const list = Array.isArray(raw) ? raw : [raw];
    for (const entry of list) {
      if (entry && typeof entry === 'object' && 'id' in entry) {
        const rec = entry as Record<string, unknown>;
        byId.set(String(rec.id), rec);
      }
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) =>
    String(b.createdAt || b.updatedAt || '').localeCompare(
      String(a.createdAt || a.updatedAt || ''),
    ),
  );

  const compactedName = `compacted_${Date.now()}_${actorId}.json`;
  const created = await createJsonFileInFolder(folderId, compactedName, merged);

  for (const oldMeta of eventFiles) {
    await trashDriveFile(oldMeta.id);
  }

  return { compactedCount: eventFiles.length, newFileId: created.id };
}

export async function readDriveSoftLock(
  locksFolderId: string,
  entityKey: string,
): Promise<{ lock: SoftLock | null; fileId: string | null }> {
  const fileName = `${entityKey.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
  const children = await listFolderChildren(locksFolderId);
  const meta = children.find((c) => c.name === fileName);
  if (!meta) return { lock: null, fileId: null };
  try {
    const raw = await readJsonFile<unknown>(meta.id);
    return { lock: SoftLockSchema.parse(raw), fileId: meta.id };
  } catch {
    return { lock: null, fileId: meta.id };
  }
}

export async function writeDriveSoftLock(
  locksFolderId: string,
  lock: SoftLock,
  existingFileId?: string | null,
): Promise<string> {
  const fileName = `${lock.entityKey.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
  if (existingFileId) {
    await updateJsonFile(existingFileId, lock);
    return existingFileId;
  }
  const existing = (await listFolderChildren(locksFolderId)).find((c) => c.name === fileName);
  if (existing) {
    await updateJsonFile(existing.id, lock);
    return existing.id;
  }
  const created = await createJsonFileInFolder(locksFolderId, fileName, lock);
  return created.id;
}

export async function deleteDriveSoftLock(
  locksFolderId: string,
  entityKey: string,
  existingFileId?: string | null,
): Promise<void> {
  if (existingFileId) {
    await trashDriveFile(existingFileId).catch(() => {});
    return;
  }
  const fileName = `${entityKey.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
  const existing = (await listFolderChildren(locksFolderId)).find((c) => c.name === fileName);
  if (existing) {
    await trashDriveFile(existing.id).catch(() => {});
  }
}

export async function createProjectDriveStructure(
  rootFolderName: string,
  memberEmails: string[],
  buildSeeds: (subfolderIds: ProjectData['subfolderIds'], rootFolderId: string) => CollectionMap,
): Promise<{
  rootFolder: DriveFileMeta;
  subfolderIds: ProjectData['subfolderIds'];
  collections: CollectionMap;
  layout: DriveProjectLayout;
  sharingWarnings: string[];
}> {
  const rootFolder = await createDriveFolder(rootFolderName);

  const subfolderEntries = await Promise.all(
    PROJECT_SUBFOLDERS.map(async (sf) => {
      const created = await createDriveFolder(sf.label, rootFolder.id);
      return [sf.key, created.id] as const;
    }),
  );
  const dataFolder = await createDriveFolder(DATA_FOLDER_NAME, rootFolder.id);
  const locksFolder = await createDriveFolder(LOCKS_FOLDER_NAME, dataFolder.id);

  const subfolderIds = {
    ...Object.fromEntries(subfolderEntries),
    _dockbuddy_data: dataFolder.id,
  } as ProjectData['subfolderIds'];

  const collections = buildSeeds(subfolderIds, rootFolder.id);
  const layout: DriveProjectLayout = {
    dataFolderId: dataFolder.id,
    locksFolderId: locksFolder.id,
    collectionFolderIds: {},
    collectionFileIds: {},
    entityFileIds: {},
    entityModifiedTimes: {},
    indexFileIds: {},
    modifiedTimes: {},
  };

  for (const fileName of COLLECTION_FILES) {
    const validated = CollectionSchemas[fileName].parse(collections[fileName]);
    const entityFolderName = ENTITY_COLLECTION_FOLDERS[fileName];
    const appendFolderName = APPEND_ONLY_FOLDERS[fileName];

    if (entityFolderName) {
      const sub = await createDriveFolder(entityFolderName, dataFolder.id);
      layout.collectionFolderIds[fileName] = sub.id;
      const items = validated.data as Array<{ id: string; code?: string }>;
      const fileMap: Record<string, string> = {};
      const orderedIds: string[] = [];

      for (const item of items) {
        const itemFileName = getEntityFileName(fileName, item);
        const createdMeta = await createJsonFileInFolder(sub.id, itemFileName, item);
        const key = `${fileName}:${item.id}`;
        layout.entityFileIds[key] = createdMeta.id;
        layout.entityModifiedTimes[key] = createdMeta.modifiedTime || new Date().toISOString();
        fileMap[item.id] = itemFileName;
        orderedIds.push(item.id);
      }

      const idxMeta = await createJsonFileInFolder(sub.id, INDEX_FILE_NAME, {
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        orderedIds,
        fileMap,
      });
      layout.indexFileIds[fileName] = idxMeta.id;
      layout.modifiedTimes[fileName] = idxMeta.modifiedTime || new Date().toISOString();
    } else if (appendFolderName) {
      const sub = await createDriveFolder(appendFolderName, dataFolder.id);
      layout.collectionFolderIds[fileName] = sub.id;
      const events = validated.data as Array<Record<string, unknown>>;
      for (const ev of events) {
        const actor = String(ev.actorId || ev.submittedBy || ev.recipientMemberId || 'a1');
        const evFileName = createAppendOnlyFileName(actor);
        await createJsonFileInFolder(sub.id, evFileName, ev);
      }
      layout.modifiedTimes[fileName] = new Date().toISOString();
    } else {
      const meta = await createJsonFileInFolder(dataFolder.id, fileName, validated);
      layout.collectionFileIds[fileName] = meta.id;
      layout.modifiedTimes[fileName] = meta.modifiedTime || new Date().toISOString();
    }
  }

  const sharingWarnings: string[] = [];
  for (const email of memberEmails) {
    if (!email.trim()) continue;
    try {
      await shareFolderWithWriter(rootFolder.id, email);
    } catch (err) {
      sharingWarnings.push(
        err instanceof Error ? err.message : `Gagal membagikan folder ke ${email}`,
      );
    }
  }

  return {
    rootFolder,
    subfolderIds,
    collections,
    layout,
    sharingWarnings,
  };
}

export async function loadExistingProjectFromDrive(
  rootFolderId: string,
  cached?: {
    collections: CollectionMap;
    collectionFileIds: Partial<Record<CollectionFileName, string>>;
    modifiedTimes: Partial<Record<CollectionFileName, string>>;
    layout?: DriveProjectLayout;
  },
): Promise<{
  collections: CollectionMap;
  layout: DriveProjectLayout;
}> {
  const children = await listFolderChildren(rootFolderId);
  const dataFolder = children.find(
    (c) =>
      c.name === DATA_FOLDER_NAME &&
      c.mimeType === 'application/vnd.google-apps.folder',
  );
  if (!dataFolder) {
    throw new Error(
      `Folder "${DATA_FOLDER_NAME}" tidak ditemukan di dalam folder proyek yang dipilih.`,
    );
  }

  const dataChildren = await listFolderChildren(dataFolder.id);
  const byName = new Map(dataChildren.map((f) => [f.name, f]));
  const locksFolder =
    dataChildren.find(
      (child) =>
        child.name === LOCKS_FOLDER_NAME &&
        child.mimeType === 'application/vnd.google-apps.folder',
    ) ?? (await createDriveFolder(LOCKS_FOLDER_NAME, dataFolder.id));

  const collections = {} as CollectionMap;
  const layout: DriveProjectLayout = {
    dataFolderId: dataFolder.id,
    locksFolderId: locksFolder.id,
    collectionFolderIds: {},
    collectionFileIds: {},
    entityFileIds: {},
    entityModifiedTimes: {},
    indexFileIds: {},
    modifiedTimes: {},
    appendFileModifiedTimes: {},
  };

  const now = new Date().toISOString();

  await mapWithConcurrency(COLLECTION_FILES, cached ? 12 : 6, async (fileName) => {
    const entityFolderName = ENTITY_COLLECTION_FOLDERS[fileName];
    const appendFolderName = APPEND_ONLY_FOLDERS[fileName];
    const subFolderMeta = entityFolderName
      ? byName.get(entityFolderName)
      : appendFolderName
        ? byName.get(appendFolderName)
        : undefined;

    if (entityFolderName && subFolderMeta) {
      layout.collectionFolderIds[fileName] = subFolderMeta.id;
      const cachedEnvelope = cached
        ? CollectionSchemas[fileName].safeParse(cached.collections[fileName])
        : null;
      if (cached && cachedEnvelope?.success) {
        const folderChildren = await listFolderChildren(subFolderMeta.id);
        const indexMeta = folderChildren.find((child) => child.name === INDEX_FILE_NAME);
        const entityFiles = folderChildren.filter(
          (child) => child.name.endsWith('.json') && child.name !== INDEX_FILE_NAME,
        );
        const entityFilesByName = new Map(entityFiles.map((child) => [child.name, child]));
        if (indexMeta) {
          const rawIndex = await readJsonFile<unknown>(indexMeta.id);
          const parsedIndex = CollectionIndexSchema.safeParse(rawIndex);
          const cachedItems = cachedEnvelope.data.data as Array<{ id: string }>;
          const latestModifiedTime = entityFiles.reduce(
            (latest, child) =>
              child.modifiedTime && child.modifiedTime > latest ? child.modifiedTime : latest,
            '',
          );
          const cachedIds = cachedItems.map((item) => item.id);
          const indexedIds = parsedIndex.success ? parsedIndex.data.orderedIds : [];
          const cachedEntityTimesAvailable =
            !!cached.layout &&
            cachedIds.every((id) =>
              Object.prototype.hasOwnProperty.call(
                cached.layout!.entityModifiedTimes,
                `${fileName}:${id}`,
              ),
            );
          const entityTimesUnchanged =
            parsedIndex.success &&
            cachedEntityTimesAvailable &&
            cachedIds.every(
              (id) =>
                cached.layout!.entityModifiedTimes[`${fileName}:${id}`] ===
                (entityFilesByName.get(parsedIndex.data.fileMap[id])?.modifiedTime || ''),
            );
          const matchesCachedItems =
            parsedIndex.success &&
            indexedIds.length === cachedItems.length &&
            new Set(cachedIds).size === cachedIds.length &&
            new Set(indexedIds).size === indexedIds.length &&
            entityFiles.length === cachedItems.length &&
            Object.keys(parsedIndex.data.fileMap).length === cachedItems.length &&
            indexedIds.every(
              (id, index) =>
                id === cachedIds[index] &&
                entityFilesByName.has(parsedIndex.data.fileMap[id]),
            ) &&
            entityFilesByName.size === entityFiles.length &&
            (entityFiles.length === 0 ||
              (cachedEntityTimesAvailable
                ? entityTimesUnchanged
                : latestModifiedTime === cached.modifiedTimes[fileName]));

          if (matchesCachedItems && parsedIndex.success) {
            let entityMapMatches = true;
            for (const id of parsedIndex.data.orderedIds) {
              const meta = entityFilesByName.get(parsedIndex.data.fileMap[id]);
              if (!meta) {
                entityMapMatches = false;
                break;
              }
              const key = `${fileName}:${id}`;
              const cachedFileId = cached.layout?.entityFileIds[key];
              const cachedModifiedTime = cached.layout?.entityModifiedTimes[key];
              if (
                (cachedFileId && cachedFileId !== meta.id) ||
                (cachedModifiedTime && cachedModifiedTime !== (meta.modifiedTime || ''))
              ) {
                entityMapMatches = false;
                break;
              }
              layout.entityFileIds[key] = meta.id;
              layout.entityModifiedTimes[key] = meta.modifiedTime || '';
            }

            if (entityMapMatches) {
              layout.indexFileIds[fileName] = indexMeta.id;
              layout.modifiedTimes[fileName] =
                latestModifiedTime || cached.modifiedTimes[fileName] || now;
              (collections as Record<string, unknown>)[fileName] = cachedEnvelope.data;
              return;
            }
          }
        }
      }

      const loaded = await readOrRebuildEntityFolder(subFolderMeta.id, fileName);
      Object.assign(layout.entityFileIds, loaded.entityFileIds);
      Object.assign(layout.entityModifiedTimes, loaded.entityModifiedTimes);
      if (loaded.indexFileId) layout.indexFileIds[fileName] = loaded.indexFileId;
      layout.modifiedTimes[fileName] = loaded.latestModifiedTime;
      const envelope = CollectionSchemas[fileName].parse({
        schemaVersion: 1,
        updatedAt: loaded.latestModifiedTime || now,
        revision: 1,
        updatedBy: 'a1',
        data: loaded.items,
      });
      (collections as Record<string, unknown>)[fileName] = envelope;
      return;
    }

    if (appendFolderName && subFolderMeta) {
      layout.collectionFolderIds[fileName] = subFolderMeta.id;
      const cachedEnvelope = cached
        ? CollectionSchemas[fileName].safeParse(cached.collections[fileName])
        : null;
      if (cached && cachedEnvelope?.success) {
        const eventChildren = (await listFolderChildren(subFolderMeta.id)).filter((child) =>
          child.name.endsWith('.json'),
        );
        const cachedFiles = cached.layout?.appendFileModifiedTimes?.[fileName];
        const currentFileTimes = Object.fromEntries(
          eventChildren.map((child) => [child.id, child.modifiedTime || '']),
        );
        const latestModifiedTime = eventChildren.reduce(
          (latest, child) =>
            child.modifiedTime && child.modifiedTime > latest ? child.modifiedTime : latest,
          '',
        );
        const cachedItemCount = (cachedEnvelope.data.data as unknown[]).length;
        const filesUnchanged = cachedFiles
          ? eventChildren.length === Object.keys(cachedFiles).length &&
            eventChildren.every(
              (child) => cachedFiles[child.id] === (child.modifiedTime || ''),
            )
          : eventChildren.length === cachedItemCount &&
            !eventChildren.some((child) => child.name.startsWith('compacted_')) &&
            (eventChildren.length === 0 ||
              latestModifiedTime === cached.modifiedTimes[fileName]);
        if (filesUnchanged) {
          layout.appendFileModifiedTimes![fileName] = currentFileTimes;
          layout.modifiedTimes[fileName] =
            latestModifiedTime || cached.modifiedTimes[fileName] || now;
          (collections as Record<string, unknown>)[fileName] = cachedEnvelope.data;
          return;
        }
      }

      const loaded = await readAppendOnlyDriveFolder(subFolderMeta.id);
      layout.appendFileModifiedTimes![fileName] = loaded.fileModifiedTimes;
      layout.modifiedTimes[fileName] = loaded.latestModifiedTime;
      const envelope = CollectionSchemas[fileName].parse({
        schemaVersion: 1,
        updatedAt: loaded.latestModifiedTime || now,
        revision: 1,
        updatedBy: 'a1',
        data: loaded.items,
      });
      (collections as Record<string, unknown>)[fileName] = envelope;
      return;
    }

    // Fallback: file datar lama (atau singleton project.json / members.json)
    const meta = byName.get(fileName);
    if (!meta) {
      throw new Error(`Berkas wajib "${fileName}" belum ada di folder ${DATA_FOLDER_NAME}.`);
    }
    const cachedEnvelope = cached
      ? CollectionSchemas[fileName].safeParse(cached.collections[fileName])
      : null;
    if (
      cached &&
      cachedEnvelope?.success &&
      cached.collectionFileIds[fileName] === meta.id &&
      !!meta.modifiedTime &&
      cached.modifiedTimes[fileName] === meta.modifiedTime
    ) {
      (collections as Record<string, unknown>)[fileName] = cachedEnvelope.data;
      layout.collectionFileIds[fileName] = meta.id;
      layout.modifiedTimes[fileName] = meta.modifiedTime || now;
      return;
    }

    const raw = await readJsonFile<unknown>(meta.id);
    const parsed = CollectionSchemas[fileName].parse(raw);
    (collections as Record<string, unknown>)[fileName] = parsed;
    layout.collectionFileIds[fileName] = meta.id;
    layout.modifiedTimes[fileName] = meta.modifiedTime || now;
  });

  return { collections, layout };
}
