export interface SaveQueueOptions {
  debounceMs?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  maxRetries?: number;
}

export interface SaveQueueSnapshot {
  pendingKeys: string[];
  inFlightKeys: string[];
  retryingKeys: string[];
  lastError: string | null;
}

export class SaveConflictError extends Error {
  constructor() {
    super('Penyimpanan dihentikan karena ada konflik yang perlu diselesaikan.');
    this.name = 'SaveConflictError';
  }
}

interface EntityQueueEntry<T> {
  latestPayload: T;
  executor: (payload: T) => Promise<void>;
  debounceTimer: ReturnType<typeof setTimeout> | null;
  retryTimer: ReturnType<typeof setTimeout> | null;
  inFlight: boolean;
  needsRerun: boolean;
  retryAttempt: number;
  pendingResolvers: Array<{ resolve: () => void; reject: (err: unknown) => void }>;
}

/**
 * Antrean simpan per-entitas:
 * - Debounce 1-2 detik (default 1200ms)
 * - Hanya satu operasi simpan per entitas pada satu waktu
 * - Retry otomatis dengan exponential backoff saat gagal jaringan / token kedaluwarsa
 * - Perubahan terbaru tetap aman di memori sampai benar-benar tersimpan
 */
export class EntitySaveQueue {
  private entries = new Map<string, EntityQueueEntry<unknown>>();
  private listeners = new Set<(snap: SaveQueueSnapshot) => void>();
  private lastError: string | null = null;

  private readonly debounceMs: number;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;
  private readonly maxRetries: number;

  constructor(options: SaveQueueOptions = {}) {
    this.debounceMs = options.debounceMs ?? 1200;
    this.baseBackoffMs = options.baseBackoffMs ?? 1000;
    this.maxBackoffMs = options.maxBackoffMs ?? 16_000;
    this.maxRetries = options.maxRetries ?? 5;
  }

  subscribe(listener: (snap: SaveQueueSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSnapshot(): SaveQueueSnapshot {
    const pendingKeys: string[] = [];
    const inFlightKeys: string[] = [];
    const retryingKeys: string[] = [];
    for (const [key, entry] of this.entries.entries()) {
      pendingKeys.push(key);
      if (entry.inFlight) inFlightKeys.push(key);
      if (entry.retryAttempt > 0) retryingKeys.push(key);
    }
    return { pendingKeys, inFlightKeys, retryingKeys, lastError: this.lastError };
  }

  getPendingPayload<T>(entityKey: string): T | undefined {
    return this.entries.get(entityKey)?.latestPayload as T | undefined;
  }

  private notify(): void {
    const snap = this.getSnapshot();
    for (const l of this.listeners) l(snap);
  }

  enqueue<T>(
    entityKey: string,
    payload: T,
    executor: (payload: T) => Promise<void>,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const existing = this.entries.get(entityKey) as EntityQueueEntry<T> | undefined;

      if (existing) {
        existing.latestPayload = payload;
        existing.executor = executor;
        existing.retryAttempt = 0;
        existing.pendingResolvers.push({ resolve, reject });
        if (existing.retryTimer) {
          clearTimeout(existing.retryTimer);
          existing.retryTimer = null;
        }
        if (existing.debounceTimer) {
          clearTimeout(existing.debounceTimer);
          existing.debounceTimer = null;
        }
        if (existing.inFlight) {
          existing.needsRerun = true;
        } else {
          existing.debounceTimer = setTimeout(() => {
            existing.debounceTimer = null;
            void this.runEntitySave(entityKey);
          }, this.debounceMs);
        }
        this.notify();
        return;
      }

      const entry: EntityQueueEntry<T> = {
        latestPayload: payload,
        executor,
        debounceTimer: null,
        retryTimer: null,
        inFlight: false,
        needsRerun: false,
        retryAttempt: 0,
        pendingResolvers: [{ resolve, reject }],
      };

      entry.debounceTimer = setTimeout(() => {
        entry.debounceTimer = null;
        void this.runEntitySave(entityKey);
      }, this.debounceMs);

      this.entries.set(entityKey, entry as EntityQueueEntry<unknown>);
      this.notify();
    });
  }

  async flushEntity(entityKey: string): Promise<void> {
    const entry = this.entries.get(entityKey);
    if (!entry) return;
    if (entry.debounceTimer) {
      clearTimeout(entry.debounceTimer);
      entry.debounceTimer = null;
    }
    if (entry.retryTimer) {
      clearTimeout(entry.retryTimer);
      entry.retryTimer = null;
    }
    if (!entry.inFlight) {
      await this.runEntitySave(entityKey);
    }
  }

  async flushAll(): Promise<void> {
    for (const key of Array.from(this.entries.keys())) {
      await this.flushEntity(key);
    }
  }

  clearAll(): void {
    for (const entry of this.entries.values()) {
      if (entry.debounceTimer) clearTimeout(entry.debounceTimer);
      if (entry.retryTimer) clearTimeout(entry.retryTimer);
    }
    this.entries.clear();
    this.lastError = null;
    this.notify();
  }

  private async runEntitySave(entityKey: string): Promise<void> {
    const entry = this.entries.get(entityKey);
    if (!entry || entry.inFlight) return;

    entry.inFlight = true;
    entry.needsRerun = false;
    const payloadSnapshot = entry.latestPayload;
    const resolversSnapshot = [...entry.pendingResolvers];
    this.notify();

    try {
      await entry.executor(payloadSnapshot);
      this.lastError = null;

      // Jika ada edit baru selama inFlight, jalankan ulang dengan payload terbaru
      if (entry.needsRerun || entry.latestPayload !== payloadSnapshot) {
        entry.inFlight = false;
        entry.retryAttempt = 0;
        await this.runEntitySave(entityKey);
        return;
      }

      this.entries.delete(entityKey);
      for (const r of resolversSnapshot) r.resolve();
      this.notify();
    } catch (err) {
      entry.inFlight = false;
      if (err instanceof SaveConflictError) {
        this.entries.delete(entityKey);
        this.lastError = null;
        for (const resolver of entry.pendingResolvers) resolver.reject(err);
        this.notify();
        return;
      }

      this.lastError = err instanceof Error ? err.message : 'Gagal menyimpan entitas.';

      if (entry.retryAttempt < this.maxRetries) {
        const delayMs = Math.min(
          this.baseBackoffMs * Math.pow(2, entry.retryAttempt),
          this.maxBackoffMs,
        );
        entry.retryAttempt += 1;
        this.notify();
        entry.retryTimer = setTimeout(() => {
          entry.retryTimer = null;
          void this.runEntitySave(entityKey);
        }, delayMs);
      } else {
        // Tetap pertahankan latestPayload di memori untuk flush manual/online berikutnya
        this.notify();
        for (const r of resolversSnapshot) r.reject(err);
      }
    }
  }
}
