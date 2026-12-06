import type { FileIndexItem, MemberId } from '@/domain/types';
import type { DriveFileMeta } from '@/services/driveApi';

export interface DiscoveredDriveFile extends DriveFileMeta {
  folderKey: string;
}

export function mergeDriveFileIndex(
  current: FileIndexItem[],
  discovered: DiscoveredDriveFile[],
  actorId: MemberId,
  now: string,
): { items: FileIndexItem[]; addedCount: number; updatedCount: number } {
  const itemsByDriveId = new Map(current.map((item) => [item.driveFileId, item]));
  const addedIds = new Set<string>();
  const updatedIds = new Set<string>();

  for (const file of discovered) {
    const previous = itemsByDriveId.get(file.id);
    if (!previous) {
      itemsByDriveId.set(file.id, {
        id: `file-${file.id}`,
        revision: 1,
        updatedBy: actorId,
        driveFileId: file.id,
        name: file.name,
        folderKey: file.folderKey,
        mimeType: file.mimeType,
        sizeBytes: Number(file.size || 0),
        linkedTaskIds: [],
        tags: [file.folderKey],
        uploadedBy: actorId,
        webViewLink: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
        notes: 'Disinkronkan dari Google Drive',
        updatedAt: file.modifiedTime || now,
      });
      addedIds.add(file.id);
      continue;
    }

    const refreshed: FileIndexItem = {
      ...previous,
      name: file.name,
      folderKey: file.folderKey,
      mimeType: file.mimeType,
      sizeBytes: Number(file.size ?? previous.sizeBytes),
      webViewLink:
        file.webViewLink ||
        previous.webViewLink ||
        `https://drive.google.com/file/d/${file.id}/view`,
      updatedAt: file.modifiedTime || previous.updatedAt,
    };
    const changed =
      refreshed.name !== previous.name ||
      refreshed.folderKey !== previous.folderKey ||
      refreshed.mimeType !== previous.mimeType ||
      refreshed.sizeBytes !== previous.sizeBytes ||
      refreshed.webViewLink !== previous.webViewLink ||
      refreshed.updatedAt !== previous.updatedAt;
    if (changed) {
      itemsByDriveId.set(file.id, { ...refreshed, revision: previous.revision + 1 });
      if (!addedIds.has(file.id)) updatedIds.add(file.id);
    }
  }

  return {
    items: [
      ...Array.from(addedIds, (id) => itemsByDriveId.get(id)!),
      ...current.map((item) => itemsByDriveId.get(item.driveFileId)!),
    ],
    addedCount: addedIds.size,
    updatedCount: updatedIds.size,
  };
}
