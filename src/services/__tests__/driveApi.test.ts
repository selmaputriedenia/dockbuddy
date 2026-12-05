import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  APPEND_ONLY_FOLDERS,
  COLLECTION_FILES,
  DATA_FOLDER_NAME,
  ENTITY_COLLECTION_FOLDERS,
  getEntityFileName,
  INDEX_FILE_NAME,
  LOCKS_FOLDER_NAME,
  type CollectionFileName,
} from '@/config/driveStructure';
import { buildInitialSeedCollections } from '@/config/seedData';
import type { ProjectData } from '@/domain/types';
import {
  listFolderChildren,
  loadExistingProjectFromDrive,
  type DriveFileMeta,
  type DriveProjectLayout,
} from '@/services/driveApi';

vi.mock('@/services/googleAuth', () => ({
  getActiveAccessToken: () => 'test-token',
  refreshAccessTokenSilent: vi.fn(),
}));

const modifiedTime = '2026-12-06T00:00:00.000Z';
const cachedCollectionTime = '2026-12-06T00:01:00.000Z';

function makeMeta(id: string, name: string, mimeType = 'application/json'): DriveFileMeta {
  return { id, name, mimeType, modifiedTime };
}

describe('Drive project loading', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reuses unchanged cached collections without downloading their JSON files', async () => {
    const subfolderIds = {
      '01_literatur': 'sub-01',
      '02_protein': 'sub-02',
      '03_ligan': 'sub-03',
      '04_binding_site': 'sub-04',
      '05_docking': 'sub-05',
      '06_analisis': 'sub-06',
      '07_laporan': 'sub-07',
      _dockbuddy_data: 'data',
    } satisfies ProjectData['subfolderIds'];
    const collections = buildInitialSeedCollections({
      rootFolderId: 'root',
      rootFolderName: 'PBL_Kelompok9',
      subfolderIds,
      ownerMemberId: 'a1',
      members: {
        a1: { name: 'Anggota 1', email: 'a1@example.com' },
        a2: { name: 'Anggota 2', email: 'a2@example.com' },
        a3: { name: 'Anggota 3', email: 'a3@example.com' },
      },
    });

    const folderContents = new Map<string, DriveFileMeta[]>();
    const indexFiles = new Map<string, unknown>();
    const entityFiles = new Map<string, unknown>();
    const rootChildren = [
      makeMeta('data', DATA_FOLDER_NAME, 'application/vnd.google-apps.folder'),
    ];
    const dataChildren = [makeMeta('locks', LOCKS_FOLDER_NAME, 'application/vnd.google-apps.folder')];
    const collectionFileIds: Partial<Record<CollectionFileName, string>> = {};
    const modifiedTimes: Partial<Record<CollectionFileName, string>> = {};
    const layout: DriveProjectLayout = {
      dataFolderId: 'data',
      locksFolderId: 'locks',
      collectionFolderIds: {},
      collectionFileIds,
      entityFileIds: {},
      entityModifiedTimes: {},
      indexFileIds: {},
      modifiedTimes,
      appendFileModifiedTimes: {},
    };

    for (const fileName of COLLECTION_FILES) {
      const entityFolderName = ENTITY_COLLECTION_FOLDERS[fileName];
      const appendFolderName = APPEND_ONLY_FOLDERS[fileName];
      if (entityFolderName) {
        const folderId = `folder-${fileName}`;
        const items = collections[fileName].data as Array<Record<string, unknown>>;
        const orderedIds = items.map((item) => String(item.id));
        const fileMap: Record<string, string> = {};
        const files = [makeMeta(`index-${fileName}`, INDEX_FILE_NAME)];
        for (const item of items) {
          const id = String(item.id);
          const name = getEntityFileName(fileName, {
            id,
            code: typeof item.code === 'string' ? item.code : undefined,
          });
          const meta = makeMeta(`entity-${fileName}-${id}`, name);
          files.push(meta);
          entityFiles.set(meta.id, item);
          fileMap[id] = name;
          layout.entityFileIds[`${fileName}:${id}`] = meta.id;
          layout.entityModifiedTimes[`${fileName}:${id}`] = modifiedTime;
        }
        folderContents.set(folderId, files);
        indexFiles.set(`index-${fileName}`, {
          schemaVersion: 1,
          updatedAt: modifiedTime,
          orderedIds,
          fileMap,
        });
        dataChildren.push(
          makeMeta(folderId, entityFolderName, 'application/vnd.google-apps.folder'),
        );
        layout.collectionFolderIds[fileName] = folderId;
        layout.indexFileIds[fileName] = `index-${fileName}`;
        layout.modifiedTimes[fileName] = cachedCollectionTime;
        modifiedTimes[fileName] = cachedCollectionTime;
      } else if (appendFolderName) {
        const folderId = `folder-${fileName}`;
        const items = collections[fileName].data as Array<Record<string, unknown>>;
        const appendFileTimes: Record<string, string> = {};
        layout.appendFileModifiedTimes![fileName] = appendFileTimes;
        const files = items.map((_item, index) => {
          const meta = makeMeta(`event-${fileName}-${index}`, `${index}.json`);
          appendFileTimes[meta.id] = modifiedTime;
          return meta;
        });
        folderContents.set(folderId, files);
        dataChildren.push(
          makeMeta(folderId, appendFolderName, 'application/vnd.google-apps.folder'),
        );
        layout.collectionFolderIds[fileName] = folderId;
        layout.modifiedTimes[fileName] = modifiedTime;
        modifiedTimes[fileName] = modifiedTime;
      } else {
        const fileId = `file-${fileName}`;
        dataChildren.push(makeMeta(fileId, fileName));
        collectionFileIds[fileName] = fileId;
        modifiedTimes[fileName] = modifiedTime;
      }
    }

    folderContents.set('root', rootChildren);
    folderContents.set('data', dataChildren);
    const requests: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input));
        requests.push(url.href);
        if (url.searchParams.has('alt')) {
          const id = url.pathname.split('/').pop() || '';
          const contents = indexFiles.get(id) ?? entityFiles.get(id);
          return contents
            ? new Response(JSON.stringify(contents), { status: 200 })
            : new Response('Unexpected media request', { status: 404 });
        }
        const query = url.searchParams.get('q') || '';
        const parentId = query.match(/^'([^']+)' in parents/)?.[1] || '';
        return new Response(JSON.stringify({ files: folderContents.get(parentId) ?? [] }), {
          status: 200,
        });
      }),
    );

    const loaded = await loadExistingProjectFromDrive('root', {
      collections,
      collectionFileIds,
      modifiedTimes,
      layout: { ...layout, appendFileModifiedTimes: undefined },
    });

    expect(loaded.collections).toEqual(collections);
    expect(requests.filter((url) => url.includes('alt=media'))).toHaveLength(
      Object.keys(ENTITY_COLLECTION_FOLDERS).length,
    );
    expect(requests.some((url) => url.includes('entity-'))).toBe(false);
    expect(requests.some((url) => url.includes('event-'))).toBe(false);

    requests.length = 0;
    const taskFiles = folderContents.get('folder-tasks.json')!;
    const changedTaskFile = taskFiles.find((file) => file.name !== INDEX_FILE_NAME)!;
    const changedTaskId = String(
      (entityFiles.get(changedTaskFile.id) as Record<string, unknown>).id,
    );
    const changedTask = {
      ...(entityFiles.get(changedTaskFile.id) as Record<string, unknown>),
      id: changedTaskId,
      title: 'Remote update',
    };
    entityFiles.set(changedTaskFile.id, changedTask);
    changedTaskFile.modifiedTime = '2026-12-06T00:02:00.000Z';

    const refreshed = await loadExistingProjectFromDrive('root', {
      collections,
      collectionFileIds,
      modifiedTimes,
      layout,
    });

    expect(
      refreshed.collections['tasks.json'].data.find((task) => task.id === changedTaskId)?.title,
    ).toBe('Remote update');
    expect(requests.some((url) => url.includes(changedTaskFile.id))).toBe(true);
  });

  it('loads every page of folder metadata', async () => {
    const requestUrls: URL[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input));
        requestUrls.push(url);
        const page = url.searchParams.get('pageToken');
        const files = page
          ? [makeMeta('file-2', 'second.json')]
          : [makeMeta('file-1', 'first.json')];
        return new Response(
          JSON.stringify({
            files,
            ...(page ? {} : { nextPageToken: 'next-page' }),
          }),
          { status: 200 },
        );
      }),
    );

    const files = await listFolderChildren('folder-id');

    expect(files.map((file) => file.id)).toEqual(['file-1', 'file-2']);
    expect(requestUrls).toHaveLength(2);
    expect(requestUrls[1].searchParams.get('pageToken')).toBe('next-page');
  });
});
