import { useEffect, useState } from 'react';
import { driveSyncManager, EntityLockError } from '@/repositories/driveSyncManager';
import { isLockedByOther, SOFT_LOCK_RENEW_INTERVAL_MS } from '@/repositories/softLock';
import { useProjectStore } from '@/stores/useProjectStore';

export function useEntitySoftLock(entityKey: string | null): {
  isReadOnly: boolean;
  lockedByName: string | null;
  isChecking: boolean;
  lockError: string | null;
} {
  const { collections, activeMemberId } = useProjectStore();
  const [lockState, setLockState] = useState<{
    entityKey: string | null;
    lockedByName: string | null;
    error: string | null;
    checking: boolean;
  }>({ entityKey: null, lockedByName: null, error: null, checking: false });

  const members = collections?.['members.json'].data ?? [];
  const activeMember = members.find((m) => m.id === activeMemberId);
  const myName = activeMember?.name || activeMemberId;

  useEffect(() => {
    if (!entityKey) {
      setLockState({ entityKey: null, lockedByName: null, error: null, checking: false });
      return;
    }

    let cancelled = false;
    let acquiredByMe = false;
    let renewTimer: number | null = null;
    setLockState({ entityKey, lockedByName: null, error: null, checking: true });

    const renewLock = async () => {
      try {
        const renewed = await driveSyncManager.acquireOrRenewEntityLock(entityKey, activeMemberId, myName);
        if (!cancelled) {
          acquiredByMe = true;
          setLockState({
            entityKey,
            lockedByName: null,
            error: null,
            checking: false,
          });
        }
        return renewed;
      } catch (err) {
        if (!cancelled) {
          setLockState({
            entityKey,
            lockedByName: err instanceof EntityLockError ? err.lockedByName : null,
            error:
              err instanceof EntityLockError
                ? null
                : 'Tidak dapat memastikan kunci edit. Muat ulang atau coba lagi sebelum mengedit.',
            checking: false,
          });
        }
        return null;
      }
    };

    async function initLock() {
      if (!entityKey) return;
      try {
        const existing = await driveSyncManager.readEntityLock(entityKey);
        if (cancelled) return;
        if (existing && isLockedByOther(existing, activeMemberId)) {
          setLockState({ entityKey, lockedByName: existing.userName, error: null, checking: false });
          return;
        }
        await renewLock();
        renewTimer = window.setInterval(() => {
          void renewLock();
        }, SOFT_LOCK_RENEW_INTERVAL_MS);
      } catch (err) {
        if (!cancelled) {
          setLockState({
            entityKey,
            lockedByName: err instanceof EntityLockError ? err.lockedByName : null,
            error:
              err instanceof EntityLockError
                ? null
                : 'Tidak dapat memeriksa kunci edit. Muat ulang atau coba lagi sebelum mengedit.',
            checking: false,
          });
        }
      }
    }

    void initLock();

    return () => {
      cancelled = true;
      if (renewTimer !== null) window.clearInterval(renewTimer);
      if (acquiredByMe && entityKey) {
        void driveSyncManager.releaseEntityLock(entityKey, activeMemberId);
      }
    };
  }, [entityKey, activeMemberId, myName]);

  const isChecking = Boolean(entityKey) && (lockState.entityKey !== entityKey || lockState.checking);
  const lockedByName = lockState.entityKey === entityKey ? lockState.lockedByName : null;
  const lockError = lockState.entityKey === entityKey ? lockState.error : null;

  return {
    isReadOnly: isChecking || Boolean(lockedByName) || Boolean(lockError),
    lockedByName,
    isChecking,
    lockError,
  };
}
