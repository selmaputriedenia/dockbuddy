import type { CollectionFileName } from '@/config/driveStructure';
import type { CollectionMap, JsonEnvelope } from '@/domain/types';

export interface EntityWithId {
  id: string;
  revision?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ConflictingFieldDetail {
  field: string;
  baseValue: unknown;
  localValue: unknown;
  remoteValue: unknown;
}

export interface ConflictItemDetail {
  id: string;
  label: string;
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  localPreview: unknown;
  remotePreview: unknown;
  conflictingFields?: ConflictingFieldDetail[];
}

export interface CollectionConflict<K extends CollectionFileName = CollectionFileName> {
  fileName: K;
  localEnvelope: CollectionMap[K];
  remoteEnvelope: CollectionMap[K];
  remoteModifiedTime: string;
  conflictingItems: ConflictItemDetail[];
}

export type FieldMergeResult<T> =
  | {
      kind: 'merged';
      merged: T;
      mergedFieldsFromLocal: string[];
      mergedFieldsFromRemote: string[];
      autoResolvedByTimestampFields: string[];
    }
  | {
      kind: 'conflict';
      conflictingFields: ConflictingFieldDetail[];
      partialMerged: T;
    };

export type MergeOutcome<K extends CollectionFileName> =
  | { kind: 'merged'; envelope: CollectionMap[K]; note: string }
  | { kind: 'conflict'; conflict: CollectionConflict<K> };

const META_FIELDS = new Set(['revision', 'updatedAt', 'updatedBy']);

function getItemLabel(item: Record<string, unknown>): string {
  const candidates = [item.title, item.name, item.criterion, item.toolName, item.code, item.id];
  const found = candidates.find((c) => typeof c === 'string' && c.trim().length > 0);
  return typeof found === 'string' ? found : String(item.id ?? 'Item');
}

function isEqualJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Penggabungan 3-arah per field untuk satu entitas.
 * - Field berbeda yang diubah oleh dua pengguna otomatis digabungkan.
 * - Field sama: jika `resolveSameFieldByLatestTimestamp` aktif dan `updatedAt` berbeda,
 *   nilai dengan `updatedAt` terbaru menang; jika tidak dapat digabung otomatis, kembalikan konflik.
 */
export function mergeEntityFields<T extends Record<string, unknown>>(
  baseEntity: T,
  localEntity: T,
  remoteEntity: T,
  options: {
    actorId: string;
    resolveSameFieldByLatestTimestamp?: boolean;
  },
): FieldMergeResult<T> {
  const allKeys = new Set<string>([
    ...Object.keys(baseEntity),
    ...Object.keys(localEntity),
    ...Object.keys(remoteEntity),
  ]);

  const merged: Record<string, unknown> = {};
  const mergedFieldsFromLocal: string[] = [];
  const mergedFieldsFromRemote: string[] = [];
  const autoResolvedByTimestampFields: string[] = [];
  const conflictingFields: ConflictingFieldDetail[] = [];

  const localTs = Date.parse(String(localEntity.updatedAt ?? '')) || 0;
  const remoteTs = Date.parse(String(remoteEntity.updatedAt ?? '')) || 0;

  for (const key of allKeys) {
    if (META_FIELDS.has(key)) continue;

    const baseVal = baseEntity[key];
    const localVal = localEntity[key];
    const remoteVal = remoteEntity[key];

    const localChanged = !isEqualJson(baseVal, localVal);
    const remoteChanged = !isEqualJson(baseVal, remoteVal);

    if (!localChanged && !remoteChanged) {
      merged[key] = remoteVal;
      continue;
    }

    if (localChanged && !remoteChanged) {
      merged[key] = localVal;
      mergedFieldsFromLocal.push(key);
      continue;
    }

    if (!localChanged && remoteChanged) {
      merged[key] = remoteVal;
      mergedFieldsFromRemote.push(key);
      continue;
    }

    if (isEqualJson(localVal, remoteVal)) {
      merged[key] = localVal;
      continue;
    }

    // Kedua sisi mengubah field yang sama dengan nilai berbeda
    if (options.resolveSameFieldByLatestTimestamp && localTs !== remoteTs) {
      merged[key] = localTs > remoteTs ? localVal : remoteVal;
      autoResolvedByTimestampFields.push(key);
      continue;
    }

    conflictingFields.push({
      field: key,
      baseValue: baseVal,
      localValue: localVal,
      remoteValue: remoteVal,
    });
    merged[key] = localVal;
  }

  const baseRev = Number(localEntity.revision ?? 1);
  const remoteRev = Number(remoteEntity.revision ?? 1);
  merged.revision = Math.max(baseRev, remoteRev) + 1;
  merged.updatedAt = new Date().toISOString();
  merged.updatedBy = options.actorId;

  if (conflictingFields.length > 0) {
    return {
      kind: 'conflict',
      conflictingFields,
      partialMerged: merged as T,
    };
  }

  return {
    kind: 'merged',
    merged: merged as T,
    mergedFieldsFromLocal,
    mergedFieldsFromRemote,
    autoResolvedByTimestampFields,
  };
}

/**
 * Penggabungan per-entitas dan per-field untuk seluruh koleksi.
 */
export function resolveCollectionMerge<K extends CollectionFileName>(
  fileName: K,
  baseEnvelope: CollectionMap[K],
  localEnvelope: CollectionMap[K],
  remoteEnvelope: CollectionMap[K],
  remoteModifiedTime: string,
  actorId: string,
  options?: { resolveSameFieldByLatestTimestamp?: boolean },
): MergeOutcome<K> {
  const baseData = baseEnvelope.data;
  const localData = localEnvelope.data;
  const remoteData = remoteEnvelope.data;

  if (!Array.isArray(localData) || !Array.isArray(remoteData) || !Array.isArray(baseData)) {
    const fieldMerge = mergeEntityFields(
      baseData as Record<string, unknown>,
      localData as Record<string, unknown>,
      remoteData as Record<string, unknown>,
      {
        actorId,
        resolveSameFieldByLatestTimestamp: options?.resolveSameFieldByLatestTimestamp,
      },
    );
    if (fieldMerge.kind === 'conflict') {
      return {
        kind: 'conflict',
        conflict: {
          fileName,
          localEnvelope,
          remoteEnvelope,
          remoteModifiedTime,
          conflictingItems: [
            {
              id: 'singleton',
              label: fileName,
              localUpdatedAt: localEnvelope.updatedAt,
              remoteUpdatedAt: remoteEnvelope.updatedAt,
              localPreview: localData,
              remotePreview: remoteData,
              conflictingFields: fieldMerge.conflictingFields,
            },
          ],
        },
      };
    }
    return {
      kind: 'merged',
      envelope: {
        ...localEnvelope,
        revision: Math.max(localEnvelope.revision, remoteEnvelope.revision) + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: actorId,
        data: fieldMerge.merged,
      } as CollectionMap[K],
      note: 'Perubahan berbeda pada field berhasil digabung otomatis.',
    };
  }

  const baseMap = new Map((baseData as EntityWithId[]).map((item) => [item.id, item]));
  const localMap = new Map((localData as EntityWithId[]).map((item) => [item.id, item]));
  const remoteMap = new Map((remoteData as EntityWithId[]).map((item) => [item.id, item]));

  const allIds = new Set<string>([
    ...baseMap.keys(),
    ...localMap.keys(),
    ...remoteMap.keys(),
  ]);

  const mergedItems: EntityWithId[] = [];
  const conflictingItems: ConflictItemDetail[] = [];

  for (const id of allIds) {
    const baseItem = baseMap.get(id);
    const localItem = localMap.get(id);
    const remoteItem = remoteMap.get(id);

    const localChanged = !isEqualJson(baseItem, localItem);
    const remoteChanged = !isEqualJson(baseItem, remoteItem);

    if (!localChanged && !remoteChanged) {
      if (remoteItem) mergedItems.push(remoteItem);
      continue;
    }

    if (localChanged && !remoteChanged) {
      if (localItem) mergedItems.push(localItem);
      continue;
    }

    if (!localChanged && remoteChanged) {
      if (remoteItem) mergedItems.push(remoteItem);
      continue;
    }

    if (isEqualJson(localItem, remoteItem)) {
      if (localItem) mergedItems.push(localItem);
      continue;
    }

    if (!baseItem || !localItem || !remoteItem) {
      conflictingItems.push({
        id,
        label: getItemLabel((localItem || remoteItem || {}) as unknown as Record<string, unknown>),
        localUpdatedAt: localItem?.updatedAt || localEnvelope.updatedAt,
        remoteUpdatedAt: remoteItem?.updatedAt || remoteEnvelope.updatedAt,
        localPreview: localItem ?? '(Dihapus di perangkat Anda)',
        remotePreview: remoteItem ?? '(Dihapus oleh teman)',
      });
      if (localItem) mergedItems.push(localItem);
      continue;
    }

    const fieldMerge = mergeEntityFields(
      baseItem as unknown as Record<string, unknown>,
      localItem as unknown as Record<string, unknown>,
      remoteItem as unknown as Record<string, unknown>,
      {
        actorId,
        resolveSameFieldByLatestTimestamp: options?.resolveSameFieldByLatestTimestamp,
      },
    );

    if (fieldMerge.kind === 'merged') {
      mergedItems.push(fieldMerge.merged as unknown as EntityWithId);
      continue;
    }

    conflictingItems.push({
      id,
      label: getItemLabel(localItem as unknown as Record<string, unknown>),
      localUpdatedAt: localItem.updatedAt || localEnvelope.updatedAt,
      remoteUpdatedAt: remoteItem.updatedAt || remoteEnvelope.updatedAt,
      localPreview: localItem,
      remotePreview: remoteItem,
      conflictingFields: fieldMerge.conflictingFields,
    });
    mergedItems.push(fieldMerge.partialMerged as unknown as EntityWithId);
  }

  if (conflictingItems.length > 0) {
    return {
      kind: 'conflict',
      conflict: {
        fileName,
        localEnvelope,
        remoteEnvelope,
        remoteModifiedTime,
        conflictingItems,
      },
    };
  }

  const nextEnvelope: JsonEnvelope<unknown> = {
    schemaVersion: localEnvelope.schemaVersion,
    updatedAt: new Date().toISOString(),
    revision: Math.max(localEnvelope.revision, remoteEnvelope.revision) + 1,
    updatedBy: actorId,
    data: mergedItems,
  };

  return {
    kind: 'merged',
    envelope: nextEnvelope as CollectionMap[K],
    note: 'Perubahan dari teman berhasil digabungkan otomatis per-field.',
  };
}
