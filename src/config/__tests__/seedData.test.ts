import { describe, expect, it } from 'vitest';
import { buildInitialSeedCollections } from '@/config/seedData';

describe('Seed project', () => {
  it('menetapkan pemilik workspace ke anggota yang dipilih tanpa mengubah peran tugas', () => {
    const collections = buildInitialSeedCollections({
      rootFolderId: 'drive-root',
      rootFolderName: 'DockBuddy test',
      subfolderIds: {
        '01_literatur': 'folder-1',
        '02_protein': 'folder-2',
        '03_ligan': 'folder-3',
        '04_binding_site': 'folder-4',
        '05_docking': 'folder-5',
        '06_analisis': 'folder-6',
        '07_laporan': 'folder-7',
        _dockbuddy_data: 'folder-data',
      },
      ownerMemberId: 'a3',
      ownerName: 'Anggota Satu',
      ownerEmail: 'satu@example.com',
      member2Name: 'Anggota Dua',
      member2Email: 'dua@example.com',
      member3Name: 'Anggota Tiga',
      member3Email: 'tiga@example.com',
    });

    expect(collections['members.json'].data.filter((member) => member.isOwner).map((m) => m.id))
      .toEqual(['a3']);
    expect(collections['tasks.json'].data.find((task) => task.id === 'task-a')?.raci).toEqual({
      a1: 'S',
      a2: 'S',
      a3: 'R',
    });
  });
});
