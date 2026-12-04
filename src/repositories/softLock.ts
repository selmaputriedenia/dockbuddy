import { SoftLockSchema } from '@/domain/schemas';
import type { SoftLock } from '@/domain/types';

export const SOFT_LOCK_TTL_MS = 2 * 60 * 1000; // 2 menit
export const SOFT_LOCK_RENEW_INTERVAL_MS = 30 * 1000; // 30 detik

export function createSoftLockPayload(
  entityKey: string,
  userId: string,
  userName: string,
  nowMs = Date.now(),
  ttlMs = SOFT_LOCK_TTL_MS,
): SoftLock {
  return SoftLockSchema.parse({
    entityKey,
    userId,
    userName,
    acquiredAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + ttlMs).toISOString(),
  });
}

export function isLockExpired(lock: SoftLock | null | undefined, nowMs = Date.now()): boolean {
  if (!lock) return true;
  const expiresMs = Date.parse(lock.expiresAt);
  if (Number.isNaN(expiresMs)) return true;
  return expiresMs <= nowMs;
}

export function isLockedByOther(
  lock: SoftLock | null | undefined,
  currentUserId: string,
  nowMs = Date.now(),
): boolean {
  if (!lock) return false;
  if (isLockExpired(lock, nowMs)) return false;
  return lock.userId !== currentUserId;
}

export interface SoftLockBackend {
  readLock: (entityKey: string) => Promise<SoftLock | null>;
  writeLock: (lock: SoftLock) => Promise<void>;
  deleteLock: (entityKey: string) => Promise<void>;
}

export class InMemorySoftLockBackend implements SoftLockBackend {
  private locks = new Map<string, SoftLock>();

  async readLock(entityKey: string): Promise<SoftLock | null> {
    const lock = this.locks.get(entityKey) ?? null;
    if (lock && isLockExpired(lock)) {
      this.locks.delete(entityKey);
      return null;
    }
    return lock;
  }

  async writeLock(lock: SoftLock): Promise<void> {
    this.locks.set(lock.entityKey, lock);
  }

  async deleteLock(entityKey: string): Promise<void> {
    this.locks.delete(entityKey);
  }
}
