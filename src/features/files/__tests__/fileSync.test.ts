import { describe, expect, it } from 'vitest';
import type { FileIndexItem } from '@/domain/types';
import { mergeDriveFileIndex } from '@/features/files/fileSync';

const existingFile: FileIndexItem = {
  id: 'file-drive-1',
  revision: 2,
  updatedBy: 'a1',
  driveFileId: 'drive-1',
  name: 'old-name.pdb',
  folderKey: '01_literatur',
  mimeType: 'application/octet-stream',
  sizeBytes: 10,
  linkedTaskIds: ['task-1'],
  tags: ['important'],
  uploadedBy: 'a2',
  webViewLink: 'https://drive.google.com/file/d/drive-1/view',
  notes: 'Keep this note',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('mergeDriveFileIndex', () => {
  it('updates files moved or changed in Drive without losing app metadata', () => {
    const result = mergeDriveFileIndex(
      [existingFile],
      [
        {
          id: 'drive-1',
          name: 'new-name.pdb',
          mimeType: 'application/x-pdb',
          size: '20',
          modifiedTime: '2026-02-01T00:00:00.000Z',
          folderKey: '02_protein',
        },
      ],
      'a3',
      '2026-03-01T00:00:00.000Z',
    );

    expect(result).toEqual({
      items: [
        {
          ...existingFile,
          revision: 3,
          name: 'new-name.pdb',
          folderKey: '02_protein',
          mimeType: 'application/x-pdb',
          sizeBytes: 20,
          updatedAt: '2026-02-01T00:00:00.000Z',
        },
      ],
      addedCount: 0,
      updatedCount: 1,
    });
  });

  it('adds newly discovered files while leaving unchanged files alone', () => {
    const result = mergeDriveFileIndex(
      [existingFile],
      [
        {
          id: 'drive-1',
          name: existingFile.name,
          mimeType: existingFile.mimeType,
          size: String(existingFile.sizeBytes),
          modifiedTime: existingFile.updatedAt,
          webViewLink: existingFile.webViewLink,
          folderKey: existingFile.folderKey,
        },
        {
          id: 'drive-2',
          name: 'new-file.dat',
          mimeType: 'application/octet-stream',
          size: '12',
          folderKey: 'new_folder',
        },
      ],
      'a1',
      '2026-03-01T00:00:00.000Z',
    );

    expect(result.addedCount).toBe(1);
    expect(result.updatedCount).toBe(0);
    expect(result.items[0]).toMatchObject({
      driveFileId: 'drive-2',
      name: 'new-file.dat',
      folderKey: 'new_folder',
    });
    expect(result.items[1]).toEqual(existingFile);
  });
});
