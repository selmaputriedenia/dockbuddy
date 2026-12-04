import { describe, expect, it, vi } from 'vitest';
import { mergeEntityFields, resolveCollectionMerge } from '@/repositories/conflictResolver';
import { EntitySaveQueue, SaveConflictError } from '@/repositories/saveQueue';
import {
  createSoftLockPayload,
  InMemorySoftLockBackend,
  isLockedByOther,
  isLockExpired,
} from '@/repositories/softLock';

describe('Konsistensi Data & Edit Bersamaan', () => {
  it('1. Menggabungkan dua perubahan pada field berbeda secara otomatis', () => {
    const base = {
      id: 'task-c',
      revision: 1,
      updatedAt: '2026-12-04T10:00:00.000Z',
      updatedBy: 'a1',
      title: 'Preparasi reseptor (receptor.pdbqt)',
      status: 'Belum mulai',
      dueDate: '2026-12-10',
      expectedOutput: 'receptor.pdbqt di 02_protein',
    };

    // Anggota 1 mengubah status
    const local = {
      ...base,
      revision: 2,
      updatedAt: '2026-12-04T10:05:00.000Z',
      updatedBy: 'a1',
      status: 'Dikerjakan',
    };

    // Anggota 2 mengubah dueDate & expectedOutput
    const remote = {
      ...base,
      revision: 2,
      updatedAt: '2026-12-04T10:04:00.000Z',
      updatedBy: 'a2',
      dueDate: '2026-12-12',
      expectedOutput: 'receptor.pdbqt + log validasi',
    };

    const result = mergeEntityFields(base, local, remote, {
      actorId: 'a1',
      resolveSameFieldByLatestTimestamp: true,
    });

    expect(result.kind).toBe('merged');
    if (result.kind === 'merged') {
      expect(result.merged.status).toBe('Dikerjakan');
      expect(result.merged.dueDate).toBe('2026-12-12');
      expect(result.merged.expectedOutput).toBe('receptor.pdbqt + log validasi');
      expect(result.merged.revision).toBe(3);
      expect(result.mergedFieldsFromLocal).toContain('status');
      expect(result.mergedFieldsFromRemote).toEqual(['dueDate', 'expectedOutput']);
    }
  });

  it('2. Mendeteksi konflik pada field sama dan memenangkan updatedAt terbaru bila diizinkan', () => {
    const base = {
      id: 'task-e',
      revision: 1,
      updatedAt: '2026-12-04T10:00:00.000Z',
      updatedBy: 'a1',
      title: 'Prediksi kantong & grid box',
      status: 'Dikerjakan',
    };

    const local = {
      ...base,
      revision: 2,
      updatedAt: '2026-12-04T10:05:00.000Z',
      updatedBy: 'a1',
      status: 'Menunggu review',
    };

    const remoteSameTimestamp = {
      ...base,
      revision: 2,
      updatedAt: '2026-12-04T10:05:00.000Z',
      updatedBy: 'a3',
      status: 'Belum mulai',
    };

    // Timestamp identik / mode manual -> muncul konflik field sama
    const conflictRes = mergeEntityFields(base, local, remoteSameTimestamp, {
      actorId: 'a1',
      resolveSameFieldByLatestTimestamp: true,
    });
    expect(conflictRes.kind).toBe('conflict');
    if (conflictRes.kind === 'conflict') {
      expect(conflictRes.conflictingFields).toHaveLength(1);
      expect(conflictRes.conflictingFields[0].field).toBe('status');
    }

    // Jika updatedAt berbeda dan resolveSameFieldByLatestTimestamp aktif -> updatedAt terbaru menang
    const remoteNewer = {
      ...base,
      revision: 2,
      updatedAt: '2026-12-04T10:08:00.000Z',
      updatedBy: 'a3',
      status: 'Selesai',
    };
    const timestampWin = mergeEntityFields(base, local, remoteNewer, {
      actorId: 'a1',
      resolveSameFieldByLatestTimestamp: true,
    });
    expect(timestampWin.kind).toBe('merged');
    if (timestampWin.kind === 'merged') {
      expect(timestampWin.merged.status).toBe('Selesai');
      expect(timestampWin.autoResolvedByTimestampFields).toContain('status');
    }

    // Juga cek resolveCollectionMerge menghasilkan CollectionConflict ketika mode manual
    const colConflict = resolveCollectionMerge(
      'tasks.json',
      { schemaVersion: 1, updatedAt: base.updatedAt, revision: 1, updatedBy: 'a1', data: [base as never] },
      { schemaVersion: 1, updatedAt: local.updatedAt, revision: 2, updatedBy: 'a1', data: [local as never] },
      { schemaVersion: 1, updatedAt: remoteSameTimestamp.updatedAt, revision: 2, updatedBy: 'a3', data: [remoteSameTimestamp as never] },
      remoteSameTimestamp.updatedAt,
      'a1',
      { resolveSameFieldByLatestTimestamp: false },
    );
    expect(colConflict.kind).toBe('conflict');
  });

  it('3. Mengabaikan soft lock yang sudah kedaluwarsa dan memblokir saat lock masih aktif', async () => {
    const now = Date.UTC(2026, 11, 4, 12, 0, 0);
    const activeLock = createSoftLockPayload('task_c', 'a2', 'Raka Pratama', now, 120_000);

    expect(isLockExpired(activeLock, now + 60_000)).toBe(false);
    expect(isLockedByOther(activeLock, 'a1', now + 60_000)).toBe(true);
    expect(isLockedByOther(activeLock, 'a2', now + 60_000)).toBe(false);

    // Setelah > 2 menit -> lock kedaluwarsa dan otomatis diabaikan
    expect(isLockExpired(activeLock, now + 125_000)).toBe(true);
    expect(isLockedByOther(activeLock, 'a1', now + 125_000)).toBe(false);

    // Backend lock juga membersihkan lock kedaluwarsa saat dibaca
    const backend = new InMemorySoftLockBackend();
    const expiredLock = createSoftLockPayload('task_e', 'a2', 'Raka', Date.now() - 180_000, 60_000);
    await backend.writeLock(expiredLock);
    expect(await backend.readLock('task_e')).toBeNull();
  });

  it('4. Antrean simpan melakukan debounce, menjaga 1 operasi per entitas, dan retry exponential backoff saat gagal jaringan', async () => {
    vi.useFakeTimers();
    const queue = new EntitySaveQueue({
      debounceMs: 1000,
      baseBackoffMs: 500,
      maxBackoffMs: 4000,
      maxRetries: 3,
    });

    let attempts = 0;
    const savedPayloads: string[] = [];

    const executor = vi.fn(async (payload: { value: string }) => {
      attempts += 1;
      if (attempts <= 2) {
        throw new Error('Network error: offline');
      }
      savedPayloads.push(payload.value);
    });

    // Dua edit cepat pada entitas yang sama di-debounce menjadi 1 eksekusi dengan payload terbaru
    const p1 = queue.enqueue('task_f', { value: 'draft-1' }, executor);
    const p2 = queue.enqueue('task_f', { value: 'draft-2' }, executor);

    expect(queue.getPendingPayload<{ value: string }>('task_f')?.value).toBe('draft-2');

    // Lewati debounce 1000ms -> percobaan 1 gagal
    await vi.advanceTimersByTimeAsync(1000);
    expect(attempts).toBe(1);
    expect(queue.getSnapshot().retryingKeys).toContain('task_f');
    expect(queue.getPendingPayload<{ value: string }>('task_f')?.value).toBe('draft-2');

    // Backoff pertama 500ms -> percobaan 2 gagal
    await vi.advanceTimersByTimeAsync(500);
    expect(attempts).toBe(2);

    // Backoff kedua 1000ms (exponential) -> percobaan 3 berhasil!
    await vi.advanceTimersByTimeAsync(1000);
    await Promise.all([p1, p2]);

    expect(attempts).toBe(3);
    expect(savedPayloads).toEqual(['draft-2']);
    expect(queue.getSnapshot().pendingKeys).toHaveLength(0);

    vi.useRealTimers();
  });

  it('5. Konflik dihentikan untuk ditangani pengguna, bukan dicoba ulang sebagai kegagalan jaringan', async () => {
    vi.useFakeTimers();
    const queue = new EntitySaveQueue({ debounceMs: 100, baseBackoffMs: 100 });
    const executor = vi.fn(async () => {
      throw new SaveConflictError();
    });

    const save = queue.enqueue('task_conflict', { value: 'draft' }, executor);
    const rejection = expect(save).rejects.toBeInstanceOf(SaveConflictError);
    await vi.advanceTimersByTimeAsync(100);
    await rejection;

    expect(executor).toHaveBeenCalledTimes(1);
    expect(queue.getSnapshot().pendingKeys).toEqual([]);
    expect(queue.getSnapshot().retryingKeys).toEqual([]);
    vi.useRealTimers();
  });
});
