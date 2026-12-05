import {
  APPEND_ONLY_FOLDERS,
  createAppendOnlyFileName,
  ENTITY_COLLECTION_FOLDERS,
  getEntityFileName,
  INDEX_FILE_NAME,
  type CollectionFileName,
} from '@/config/driveStructure';
import { CollectionSchemas } from '@/domain/schemas';
import type { CollectionIndex, CollectionMap, Member, MemberId, SoftLock } from '@/domain/types';
import {
  compactAppendOnlyDriveFolder,
  createJsonFileInFolder,
  deleteDriveSoftLock,
  getFileMetadata,
  listFolderChildren,
  readAppendOnlyDriveFolder,
  readDriveSoftLock,
  readJsonFile,
  readOrRebuildEntityFolder,
  trashDriveFile,
  updateJsonFile,
  writeDriveSoftLock,
  type DriveProjectLayout,
} from '@/services/driveApi';
import {
  mergeEntityFields,
  resolveCollectionMerge,
  type CollectionConflict,
} from './conflictResolver';
import { loadSnapshotFromCache, saveSnapshotToCache } from './indexedDbCache';
import { EntitySaveQueue, SaveConflictError } from './saveQueue';
import {
  createSoftLockPayload,
  InMemorySoftLockBackend,
  isLockExpired,
} from './softLock';

export type SyncState = 'tersimpan' | 'menyimpan' | 'konflik' | 'offline';

export interface RepositoryEvent {
  type: 'sync_state' | 'remote_updated' | 'conflict' | 'error' | 'merged_notice';
  syncState?: SyncState;
  collections?: Partial<CollectionMap>;
  modifiedTimes?: Partial<Record<CollectionFileName, string>>;
  conflict?: CollectionConflict;
  message?: string;
  updatedByName?: string;
}

export interface CollectionRepository {
  load: <K extends CollectionFileName>(fileName: K) => Promise<CollectionMap[K]>;
  save: <K extends CollectionFileName>(
    fileName: K,
    nextData: CollectionMap[K]['data'],
    actorId: MemberId,
  ) => Promise<{ status: 'saved' | 'queued' | 'conflict'; envelope?: CollectionMap[K] }>;
  subscribe: (listener: (event: RepositoryEvent) => void) => () => void;
}

const POLL_INTERVAL_MS = 20_000;

export class DriveSyncManager implements CollectionRepository {
  private listeners = new Set<(event: RepositoryEvent) => void>();
  private pollTimer: number | null = null;
  private isDemoMode = false;
  private rootFolderId = '';
  private collections: CollectionMap | null = null;
  private layout: DriveProjectLayout = {
    dataFolderId: '',
    locksFolderId: '',
    collectionFolderIds: {},
    collectionFileIds: {},
    entityFileIds: {},
    entityModifiedTimes: {},
    indexFileIds: {},
    modifiedTimes: {},
  };
  private saveQueue = new EntitySaveQueue({ debounceMs: 1200, baseBackoffMs: 1000, maxRetries: 5 });
  private demoLockBackend = new InMemorySoftLockBackend();
  private lockFileIds = new Map<string, string>();
  private lastKnownCollectionData = new Map<CollectionFileName, unknown>();

  constructor() {
    this.saveQueue.subscribe((snap) => {
      if (snap.retryingKeys.length > 0) {
        this.emit({
          type: 'sync_state',
          syncState: 'offline',
          message: snap.lastError || 'Gagal menghubungi Drive, mencoba ulang otomatis...',
        });
      } else if (snap.inFlightKeys.length > 0 || snap.pendingKeys.length > 0) {
        this.emit({ type: 'sync_state', syncState: 'menyimpan' });
      }
    });
  }

  configure(params: {
    isDemoMode: boolean;
    rootFolderId: string;
    collections: CollectionMap;
    layout: DriveProjectLayout;
  }): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.saveQueue.clearAll();
    this.lockFileIds.clear();
    this.isDemoMode = params.isDemoMode;
    this.rootFolderId = params.rootFolderId;
    this.collections = params.collections;
    this.layout = {
      dataFolderId: params.layout.dataFolderId,
      locksFolderId: params.layout.locksFolderId,
      collectionFolderIds: { ...params.layout.collectionFolderIds },
      collectionFileIds: { ...params.layout.collectionFileIds },
      entityFileIds: { ...params.layout.entityFileIds },
      entityModifiedTimes: { ...params.layout.entityModifiedTimes },
      indexFileIds: { ...params.layout.indexFileIds },
      modifiedTimes: { ...params.layout.modifiedTimes },
      appendFileModifiedTimes: params.layout.appendFileModifiedTimes
        ? Object.fromEntries(
            Object.entries(params.layout.appendFileModifiedTimes).map(([fileName, fileTimes]) => [
              fileName,
              { ...fileTimes },
            ]),
          )
        : undefined,
    };

    for (const [k, v] of Object.entries(params.collections)) {
      this.lastKnownCollectionData.set(k as CollectionFileName, structuredClone(v.data));
    }

    void this.persistCache();
    this.startPolling();
  }

  stop(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.saveQueue.clearAll();
  }

  subscribe(listener: (event: RepositoryEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: RepositoryEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private async persistCache(): Promise<void> {
    if (!this.collections || !this.rootFolderId) return;
    await saveSnapshotToCache({
      projectKey: this.rootFolderId,
      collections: this.collections,
      collectionFileIds: this.layout.collectionFileIds,
      modifiedTimes: this.layout.modifiedTimes,
      cachedAt: new Date().toISOString(),
      layout: this.layout,
    });
  }

  async tryLoadCachedSnapshot(projectKey: string) {
    return loadSnapshotFromCache(projectKey);
  }

  async load<K extends CollectionFileName>(fileName: K): Promise<CollectionMap[K]> {
    if (!this.collections) {
      throw new Error('Koleksi proyek belum dimuat.');
    }
    if (this.isDemoMode) {
      return this.collections[fileName];
    }

    const folderId = this.layout.collectionFolderIds[fileName];
    if (ENTITY_COLLECTION_FOLDERS[fileName] && folderId) {
      const loaded = await readOrRebuildEntityFolder(folderId, fileName);
      Object.assign(this.layout.entityFileIds, loaded.entityFileIds);
      Object.assign(this.layout.entityModifiedTimes, loaded.entityModifiedTimes);
      if (loaded.indexFileId) this.layout.indexFileIds[fileName] = loaded.indexFileId;
      this.layout.modifiedTimes[fileName] = loaded.latestModifiedTime;
      const env = CollectionSchemas[fileName].parse({
        schemaVersion: 1,
        updatedAt: loaded.latestModifiedTime,
        revision: this.collections[fileName].revision + 1,
        updatedBy: 'a1',
        data: loaded.items,
      }) as CollectionMap[K];
      (this.collections as Record<string, unknown>)[fileName] = env;
      this.lastKnownCollectionData.set(fileName, structuredClone(env.data));
      await this.persistCache();
      return env;
    }

    if (APPEND_ONLY_FOLDERS[fileName] && folderId) {
      const loaded = await readAppendOnlyDriveFolder(folderId);
      this.layout.modifiedTimes[fileName] = loaded.latestModifiedTime;
      const env = CollectionSchemas[fileName].parse({
        schemaVersion: 1,
        updatedAt: loaded.latestModifiedTime,
        revision: this.collections[fileName].revision + 1,
        updatedBy: 'a1',
        data: loaded.items,
      }) as CollectionMap[K];
      (this.collections as Record<string, unknown>)[fileName] = env;
      this.layout.appendFileModifiedTimes = {
        ...this.layout.appendFileModifiedTimes,
        [fileName]: loaded.fileModifiedTimes,
      };
      this.lastKnownCollectionData.set(fileName, structuredClone(env.data));
      await this.persistCache();
      return env;
    }

    const fileId = this.layout.collectionFileIds[fileName];
    if (!fileId) return this.collections[fileName];
    const meta = await getFileMetadata(fileId);
    const raw = await readJsonFile<unknown>(fileId);
    const parsed = CollectionSchemas[fileName].parse(raw) as CollectionMap[K];
    (this.collections as Record<string, unknown>)[fileName] = parsed;
    this.lastKnownCollectionData.set(fileName, structuredClone(parsed.data));
    if (meta.modifiedTime) this.layout.modifiedTimes[fileName] = meta.modifiedTime;
    await this.persistCache();
    return parsed;
  }

  async save<K extends CollectionFileName>(
    fileName: K,
    nextData: CollectionMap[K]['data'],
    actorId: MemberId,
  ): Promise<{ status: 'saved' | 'queued' | 'conflict'; envelope?: CollectionMap[K] }> {
    if (!this.collections) {
      throw new Error('Koleksi proyek belum dimuat.');
    }

    const prevEnvelope = this.collections[fileName];
    const baseData = (this.lastKnownCollectionData.get(fileName) ??
      prevEnvelope.data) as CollectionMap[K]['data'];
    const now = new Date().toISOString();

    const nextEnvelope = CollectionSchemas[fileName].parse({
      schemaVersion: prevEnvelope.schemaVersion,
      updatedAt: now,
      revision: prevEnvelope.revision + 1,
      updatedBy: actorId,
      data: nextData,
    }) as CollectionMap[K];

    // Update optimistik di memori + IndexedDB
    (this.collections as Record<string, unknown>)[fileName] = nextEnvelope;
    await this.persistCache();

    if (this.isDemoMode) {
      this.lastKnownCollectionData.set(fileName, structuredClone(nextData));
      this.emit({ type: 'sync_state', syncState: 'tersimpan' });
      return { status: 'saved', envelope: nextEnvelope };
    }

    // Masukkan ke antrean simpan ter-debounce (1.2s) & serial per koleksi/entitas
    this.emit({ type: 'sync_state', syncState: 'menyimpan' });
    void this.saveQueue
      .enqueue(fileName, { baseData, nextEnvelope, actorId }, async (payload) => {
        await this.persistCollectionToDrive(
          fileName,
          payload.baseData,
          payload.nextEnvelope,
          payload.actorId,
        );
      })
      .catch(() => undefined);

    return { status: 'queued', envelope: nextEnvelope };
  }

  private async persistCollectionToDrive<K extends CollectionFileName>(
    fileName: K,
    baseData: CollectionMap[K]['data'],
    nextEnvelope: CollectionMap[K],
    actorId: MemberId,
  ): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Perangkat sedang offline.');
    }

    const folderId = this.layout.collectionFolderIds[fileName];

    // 1. Append-only folder: tulis event baru sebagai file baru (tidak pernah menimpa)
    if (APPEND_ONLY_FOLDERS[fileName] && folderId) {
      const prevIds = new Set(
        ((baseData as Array<{ id: string }>) || []).map((item) => item.id),
      );
      const nextItems = (nextEnvelope.data as Array<Record<string, unknown>>) || [];
      const newlyAdded = nextItems.filter((item) => !prevIds.has(String(item.id)));

      for (const item of newlyAdded) {
        const evName = createAppendOnlyFileName(actorId);
        const created = await createJsonFileInFolder(folderId, evName, item);
        const fileTimes = this.layout.appendFileModifiedTimes?.[fileName] ?? {};
        this.layout.appendFileModifiedTimes = {
          ...this.layout.appendFileModifiedTimes,
          [fileName]: {
            ...fileTimes,
            [created.id]: created.modifiedTime || new Date().toISOString(),
          },
        };
      }

      // Update status read pada notifications jika ada item lama yang berubah status read
      if (fileName === 'notifications.json' && newlyAdded.length === 0) {
        await compactAppendOnlyDriveFolder(folderId, actorId).catch(() => {});
        if (this.layout.appendFileModifiedTimes) {
          delete this.layout.appendFileModifiedTimes[fileName];
        }
      }

      this.lastKnownCollectionData.set(fileName, structuredClone(nextEnvelope.data));
      this.layout.modifiedTimes[fileName] = new Date().toISOString();
      await this.persistCache();
      this.emit({ type: 'sync_state', syncState: 'tersimpan' });
      return;
    }

    // 2. Folder per-entitas: simpan hanya entitas yang berubah/ditambah/dihapus + perbarui _index.json
    if (ENTITY_COLLECTION_FOLDERS[fileName] && folderId) {
      const baseArr = (baseData as Array<Record<string, unknown>>) || [];
      const nextArr = (nextEnvelope.data as Array<Record<string, unknown>>) || [];
      const baseMap = new Map(baseArr.map((item) => [String(item.id), item]));
      const nextMap = new Map(nextArr.map((item) => [String(item.id), item]));

      const fileMap: Record<string, string> = {};
      const orderedIds: string[] = [];

      for (const item of nextArr) {
        const id = String(item.id);
        orderedIds.push(id);
        const key = `${fileName}:${id}`;
        const itemFileName = getEntityFileName(fileName, {
          id,
          code: typeof item.code === 'string' ? item.code : undefined,
        });
        fileMap[id] = itemFileName;

        const prevItem = baseMap.get(id);
        const changed = JSON.stringify(prevItem) !== JSON.stringify(item);
        const existingDriveId = this.layout.entityFileIds[key];

        if (!existingDriveId) {
          const created = await createJsonFileInFolder(folderId, itemFileName, item);
          this.layout.entityFileIds[key] = created.id;
          this.layout.entityModifiedTimes[key] = created.modifiedTime || new Date().toISOString();
        } else if (changed) {
          const remoteMeta = await getFileMetadata(existingDriveId);
          const knownMod = this.layout.entityModifiedTimes[key];
          let itemToWrite = item;

          if (knownMod && remoteMeta.modifiedTime && remoteMeta.modifiedTime !== knownMod && prevItem) {
            const remoteItem = await readJsonFile<Record<string, unknown>>(existingDriveId);
            const mergeRes = mergeEntityFields(prevItem, item, remoteItem, {
              actorId,
              resolveSameFieldByLatestTimestamp: true,
            });
            if (mergeRes.kind === 'conflict') {
              const conflict: CollectionConflict<K> = {
                fileName,
                localEnvelope: nextEnvelope,
                remoteEnvelope: {
                  ...nextEnvelope,
                  data: nextArr.map((x) => (String(x.id) === id ? remoteItem : x)),
                } as CollectionMap[K],
                remoteModifiedTime: remoteMeta.modifiedTime,
                conflictingItems: [
                  {
                    id,
                    label: String(item.title || item.name || item.code || id),
                    localUpdatedAt: String(item.updatedAt || nextEnvelope.updatedAt),
                    remoteUpdatedAt: String(remoteItem.updatedAt || remoteMeta.modifiedTime),
                    localPreview: item,
                    remotePreview: remoteItem,
                    conflictingFields: mergeRes.conflictingFields,
                  },
                ],
              };
              this.emit({ type: 'sync_state', syncState: 'konflik', conflict });
              this.emit({ type: 'conflict', conflict });
              throw new SaveConflictError();
            }
            itemToWrite = mergeRes.merged;
            this.emit({
              type: 'merged_notice',
              message: `Perubahan berbeda pada "${String(item.title || item.name || id)}" digabungkan otomatis.`,
            });
          }

          const updatedMeta = await updateJsonFile(existingDriveId, itemToWrite);
          this.layout.entityModifiedTimes[key] =
            updatedMeta.modifiedTime || new Date().toISOString();
        }
      }

      // Hapus entitas yang dibuang
      for (const oldId of baseMap.keys()) {
        if (!nextMap.has(oldId)) {
          const key = `${fileName}:${oldId}`;
          const oldDriveId = this.layout.entityFileIds[key];
          if (oldDriveId) {
            await trashDriveFile(oldDriveId).catch(() => {});
            delete this.layout.entityFileIds[key];
            delete this.layout.entityModifiedTimes[key];
          }
        }
      }

      // Perbarui file indeks ringan
      const idxPayload: CollectionIndex = {
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        orderedIds,
        fileMap,
      };
      if (this.layout.indexFileIds[fileName]) {
        await updateJsonFile(this.layout.indexFileIds[fileName]!, idxPayload);
      } else {
        const createdIdx = await createJsonFileInFolder(folderId, INDEX_FILE_NAME, idxPayload);
        this.layout.indexFileIds[fileName] = createdIdx.id;
      }

      this.lastKnownCollectionData.set(fileName, structuredClone(nextEnvelope.data));
      this.layout.modifiedTimes[fileName] = new Date().toISOString();
      await this.persistCache();
      this.emit({ type: 'sync_state', syncState: 'tersimpan' });
      return;
    }

    // 3. Singleton / fallback flat file (project.json, members.json)
    const fileId = this.layout.collectionFileIds[fileName];
    if (!fileId) {
      throw new Error(`File ID untuk ${fileName} tidak ditemukan.`);
    }

    const remoteMeta = await getFileMetadata(fileId);
    const knownModified = this.layout.modifiedTimes[fileName];
    let payloadToSave = nextEnvelope;

    if (knownModified && remoteMeta.modifiedTime && remoteMeta.modifiedTime !== knownModified) {
      const rawRemote = await readJsonFile<unknown>(fileId);
      const remoteEnvelope = CollectionSchemas[fileName].parse(rawRemote) as CollectionMap[K];
      const baseEnvelope: CollectionMap[K] = {
        ...nextEnvelope,
        revision: Math.max(0, remoteEnvelope.revision - 1),
        data: baseData,
      };
      const mergeOutcome = resolveCollectionMerge(
        fileName,
        baseEnvelope,
        nextEnvelope,
        remoteEnvelope,
        remoteMeta.modifiedTime,
        actorId,
        { resolveSameFieldByLatestTimestamp: true },
      );

      if (mergeOutcome.kind === 'conflict') {
        this.emit({ type: 'sync_state', syncState: 'konflik', conflict: mergeOutcome.conflict });
        this.emit({ type: 'conflict', conflict: mergeOutcome.conflict });
        throw new SaveConflictError();
      }

      payloadToSave = mergeOutcome.envelope;
      this.emit({ type: 'merged_notice', message: mergeOutcome.note });
    }

    const updatedMeta = await updateJsonFile(fileId, payloadToSave);
    if (this.collections) {
      (this.collections as Record<string, unknown>)[fileName] = payloadToSave;
    }
    this.lastKnownCollectionData.set(fileName, structuredClone(payloadToSave.data));
    this.layout.modifiedTimes[fileName] = updatedMeta.modifiedTime || new Date().toISOString();
    await this.persistCache();

    this.emit({
      type: 'sync_state',
      syncState: 'tersimpan',
      collections: { [fileName]: payloadToSave } as Partial<CollectionMap>,
      modifiedTimes: { [fileName]: this.layout.modifiedTimes[fileName] },
    });
  }

  async resolveConflictChoice<K extends CollectionFileName>(
    conflict: CollectionConflict<K>,
    choice: 'local' | 'remote' | 'custom',
    actorId: MemberId,
    customData?: CollectionMap[K]['data'],
  ): Promise<CollectionMap[K]> {
    const chosenData =
      choice === 'local'
        ? conflict.localEnvelope.data
        : choice === 'remote'
          ? conflict.remoteEnvelope.data
          : customData ?? conflict.localEnvelope.data;

    const resolvedEnvelope = CollectionSchemas[conflict.fileName].parse({
      schemaVersion: conflict.remoteEnvelope.schemaVersion,
      updatedAt: new Date().toISOString(),
      revision: conflict.remoteEnvelope.revision + 1,
      updatedBy: actorId,
      data: chosenData,
    }) as CollectionMap[K];

    if (this.collections) {
      (this.collections as Record<string, unknown>)[conflict.fileName] = resolvedEnvelope;
    }

    if (!this.isDemoMode) {
      const baseData = (this.lastKnownCollectionData.get(conflict.fileName) ??
        conflict.remoteEnvelope.data) as CollectionMap[K]['data'];
      await this.persistCollectionToDrive(conflict.fileName, baseData, resolvedEnvelope, actorId);
    }

    this.lastKnownCollectionData.set(conflict.fileName, structuredClone(chosenData));
    await this.persistCache();
    this.emit({
      type: 'sync_state',
      syncState: 'tersimpan',
      collections: { [conflict.fileName]: resolvedEnvelope } as Partial<CollectionMap>,
    });

    return resolvedEnvelope;
  }

  // --- SOFT LOCKS (locks/<entitas>.json) ---

  async readEntityLock(entityKey: string): Promise<SoftLock | null> {
    if (this.isDemoMode || !this.layout.locksFolderId) {
      return this.demoLockBackend.readLock(entityKey);
    }
    const res = await readDriveSoftLock(this.layout.locksFolderId, entityKey);
    if (res.fileId) this.lockFileIds.set(entityKey, res.fileId);
    if (res.lock && isLockExpired(res.lock)) {
      return null;
    }
    return res.lock;
  }

  async acquireOrRenewEntityLock(
    entityKey: string,
    userId: string,
    userName: string,
  ): Promise<SoftLock> {
    const lock = createSoftLockPayload(entityKey, userId, userName);
    if (this.isDemoMode || !this.layout.locksFolderId) {
      await this.demoLockBackend.writeLock(lock);
      return lock;
    }
    const existing = await readDriveSoftLock(this.layout.locksFolderId, entityKey);
    if (existing.lock && !isLockExpired(existing.lock) && existing.lock.userId !== userId) {
      throw new EntityLockError(existing.lock.userName);
    }
    const existingId = existing.fileId ?? this.lockFileIds.get(entityKey);
    const fileId = await writeDriveSoftLock(this.layout.locksFolderId, lock, existingId);
    this.lockFileIds.set(entityKey, fileId);
    const verified = await readDriveSoftLock(this.layout.locksFolderId, entityKey);
    if (verified.lock && verified.lock.userId !== userId) {
      throw new EntityLockError(verified.lock.userName);
    }
    return lock;
  }

  async releaseEntityLock(entityKey: string, userId?: string): Promise<void> {
    if (this.isDemoMode || !this.layout.locksFolderId) {
      const current = await this.demoLockBackend.readLock(entityKey);
      if (!userId || current?.userId === userId) {
        await this.demoLockBackend.deleteLock(entityKey);
      }
      return;
    }
    const existing = await readDriveSoftLock(this.layout.locksFolderId, entityKey);
    if (userId && existing.lock?.userId !== userId) return;
    const existingId = existing.fileId ?? this.lockFileIds.get(entityKey);
    await deleteDriveSoftLock(this.layout.locksFolderId, entityKey, existingId);
    this.lockFileIds.delete(entityKey);
  }

  // --- COMPACTION APPEND-ONLY (oleh Pemilik) ---

  async compactAppendOnlyCollections(actorId: MemberId): Promise<number> {
    if (this.isDemoMode) return 0;
    let totalCompacted = 0;
    for (const fileName of Object.keys(APPEND_ONLY_FOLDERS) as CollectionFileName[]) {
      const folderId = this.layout.collectionFolderIds[fileName];
      if (!folderId) continue;
      const res = await compactAppendOnlyDriveFolder(folderId, actorId);
      totalCompacted += res.compactedCount;
      if (res.compactedCount > 0 && this.layout.appendFileModifiedTimes) {
        delete this.layout.appendFileModifiedTimes[fileName];
      }
    }
    if (totalCompacted > 0) await this.persistCache();
    return totalCompacted;
  }

  async flushPendingQueue(): Promise<void> {
    if (this.isDemoMode) return;
    await this.saveQueue.flushAll();
  }

  async pollForRemoteChanges(): Promise<void> {
    if (this.isDemoMode || !this.layout.dataFolderId || !this.collections) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.emit({ type: 'sync_state', syncState: 'offline' });
      return;
    }

    await this.flushPendingQueue();

    try {
      const rootChildren = await listFolderChildren(this.layout.dataFolderId);
      const changedCollections: Partial<CollectionMap> = {};
      const updatedTimes: Partial<Record<CollectionFileName, string>> = {};
      let hasAnyUpdate = false;
      let lastActorId: string | null = null;
      const pendingKeys = new Set(this.saveQueue.getSnapshot().pendingKeys);

      for (const meta of rootChildren) {
        // Cek folder per-entitas & append-only
        const matchingCollection = (
          Object.entries(ENTITY_COLLECTION_FOLDERS).find(([, f]) => f === meta.name)?.[0] ??
          Object.entries(APPEND_ONLY_FOLDERS).find(([, f]) => f === meta.name)?.[0] ??
          (meta.name in CollectionSchemas ? meta.name : undefined)
        ) as CollectionFileName | undefined;

        if (!matchingCollection || pendingKeys.has(matchingCollection)) continue;

        if (ENTITY_COLLECTION_FOLDERS[matchingCollection]) {
          const children = await listFolderChildren(meta.id);
          const newest = children.reduce(
            (max, c) => (c.modifiedTime && c.modifiedTime > max ? c.modifiedTime : max),
            '',
          );
          if (newest && newest !== this.layout.modifiedTimes[matchingCollection]) {
            const reloaded = await this.load(matchingCollection);
            (changedCollections as Record<string, unknown>)[matchingCollection] = reloaded;
            updatedTimes[matchingCollection] = newest;
            hasAnyUpdate = true;
            const latestItem = (reloaded.data as Array<{ updatedBy?: string }>)[0];
            if (latestItem?.updatedBy) lastActorId = latestItem.updatedBy;
          }
        } else if (APPEND_ONLY_FOLDERS[matchingCollection]) {
          const children = await listFolderChildren(meta.id);
          const newest = children.reduce(
            (max, c) => (c.modifiedTime && c.modifiedTime > max ? c.modifiedTime : max),
            '',
          );
          if (newest && newest !== this.layout.modifiedTimes[matchingCollection]) {
            const reloaded = await this.load(matchingCollection);
            (changedCollections as Record<string, unknown>)[matchingCollection] = reloaded;
            updatedTimes[matchingCollection] = newest;
            hasAnyUpdate = true;
          }
        } else if (meta.modifiedTime && meta.modifiedTime !== this.layout.modifiedTimes[matchingCollection]) {
          const raw = await readJsonFile<unknown>(meta.id);
          const validated = CollectionSchemas[matchingCollection].parse(raw);
          (this.collections as Record<string, unknown>)[matchingCollection] = validated;
          (changedCollections as Record<string, unknown>)[matchingCollection] = validated;
          this.layout.modifiedTimes[matchingCollection] = meta.modifiedTime;
          updatedTimes[matchingCollection] = meta.modifiedTime;
          hasAnyUpdate = true;
          lastActorId = validated.updatedBy;
        }
      }

      if (hasAnyUpdate) {
        await this.persistCache();
        const members: Member[] = this.collections['members.json'].data;
        const actorName =
          members.find((m) => m.id === lastActorId)?.name || 'rekan tim';
        this.emit({
          type: 'remote_updated',
          collections: changedCollections,
          modifiedTimes: updatedTimes,
          updatedByName: actorName,
          message: `Diperbarui oleh ${actorName}`,
        });
      }
    } catch {
      // Polling ringan gagal sesekali tidak mengganggu UI
    }
  }

  private startPolling(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
    }
    if (this.isDemoMode || !this.layout.dataFolderId) return;

    this.pollTimer = window.setInterval(() => {
      void this.pollForRemoteChanges();
    }, POLL_INTERVAL_MS);
  }
}

export const driveSyncManager = new DriveSyncManager();

export class EntityLockError extends Error {
  constructor(public readonly lockedByName: string) {
    super(`${lockedByName} sedang mengedit entitas ini.`);
    this.name = 'EntityLockError';
  }
}
