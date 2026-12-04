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
      members: {
        a1: { name: 'Anggota Satu', email: 'satu@example.com' },
        a2: { name: 'Anggota Dua', email: 'dua@example.com' },
        a3: { name: 'Anggota Tiga', email: 'tiga@example.com' },
      },
    });

    expect(collections['members.json'].data.filter((member) => member.isOwner).map((m) => m.id))
      .toEqual(['a3']);
    expect(collections['members.json'].data.map(({ id, email }) => [id, email])).toEqual([
      ['a1', 'satu@example.com'],
      ['a2', 'dua@example.com'],
      ['a3', 'tiga@example.com'],
    ]);
    expect(collections['tasks.json'].data.find((task) => task.id === 'task-a')?.raci).toEqual({
      a1: 'S',
      a2: 'S',
      a3: 'R',
    });
  });
});
