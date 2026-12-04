import { create } from 'zustand';
import {
  COLLECTION_FILES,
  DEFAULT_ROOT_FOLDER_NAME,
  LAST_FOLDER_STORAGE_KEY,
  type CollectionFileName,
} from '@/config/driveStructure';
import { buildInitialSeedCollections } from '@/config/seedData';
import { canMemberApproveTask, getDesignatedReviewers, validateStatusMove } from '@/domain/rules';
import type {
  CollectionMap,
  Handoff,
  LogEntry,
  Member,
  MemberId,
  NotificationItem,
  Review,
  TaskStatus,
} from '@/domain/types';
import { launchMiniConfetti, launchStageCelebration } from '@/utils/confetti';
import {
  createProjectDriveStructure,
  extractFolderIdFromInput,
  loadExistingProjectFromDrive,
  shareFolderWithWriter,
} from '@/services/driveApi';
import type { CollectionConflict } from '@/repositories/conflictResolver';
import { driveSyncManager } from '@/repositories/driveSyncManager';
import type { DriveProjectLayout } from '@/services/driveApi';

export type SyncIndicatorStatus = 'tersimpan' | 'menyimpan' | 'konflik' | 'offline';

export interface CreateProjectInput {
  rootFolderName: string;
  ownerMemberId: MemberId;
  ownerName: string;
  ownerEmail: string;
  member2Name: string;
  member2Email: string;
  member3Name: string;
  member3Email: string;
}

interface ProjectState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  syncStatus: SyncIndicatorStatus;
  syncMessage: string | null;
  toastMessage: string | null;
  lastSyncedAt: string | null;
  activeConflict: CollectionConflict | null;
  errorMessage: string | null;
  warnings: string[];
  collections: CollectionMap | null;
  collectionFileIds: Partial<Record<CollectionFileName, string>>;
  modifiedTimes: Partial<Record<CollectionFileName, string>>;
  activeMemberId: MemberId;
  lastSavedFolderId: string | null;
  isDemoProject: boolean;

  initLastFolderId: () => void;
  createDriveProject: (input: CreateProjectInput) => Promise<void>;
  joinDriveProject: (folderInput: string, userEmail?: string) => Promise<void>;
  createDemoProject: (input: CreateProjectInput) => void;
  saveCollection: <K extends CollectionFileName>(
    fileName: K,
    nextData: CollectionMap[K]['data'],
  ) => Promise<void>;
  updateMembersAndShare: (updatedMembers: Member[]) => Promise<string[]>;
  importAllCollections: (imported: CollectionMap) => Promise<void>;
  syncNow: () => Promise<void>;
  compactOwnerLogs: () => Promise<number>;
  dismissToast: () => void;
  resolveActiveConflict: (
    choice: 'local' | 'remote' | 'custom',
    customData?: unknown,
  ) => Promise<void>;
  triggerDemoConflictSimulation: () => void;
  moveTaskStatus: (
    taskId: string,
    targetStatus: TaskStatus,
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleTaskChecklist: (taskId: string, itemId: string) => Promise<void>;
  addTaskComment: (taskId: string, text: string) => Promise<void>;
  decideTaskReview: (
    taskId: string,
    decision: 'Disetujui' | 'Perlu Revisi',
    notes: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  createHandoff: (input: {
    code: string;
    title: string;
    toMemberId: MemberId;
    relatedTaskId: string;
    summary: string;
    verificationSteps: string[];
  }) => Promise<void>;
  decideHandoff: (
    handoffId: string,
    decision: 'Diterima' | 'Ditolak',
    notes: string,
  ) => Promise<void>;
  toggleHandoffChecklist: (handoffId: string, itemId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  setActiveMemberId: (id: MemberId) => void;
  disconnectProject: () => void;
  clearError: () => void;
}

let unsubscribeRepo: (() => void) | null = null;

function resolveMemberIdByEmail(collections: CollectionMap, userEmail?: string): MemberId {
  const ownerId = collections['members.json'].data.find((m) => m.isOwner)?.id ?? 'a1';
  if (!userEmail) return ownerId;
  const normalized = userEmail.trim().toLowerCase();
  const match = collections['members.json'].data.find(
    (m) => m.email.trim().toLowerCase() === normalized,
  );
  return match?.id ?? 'a1';
}

function attachSyncManager(
  set: (partial: Partial<ProjectState> | ((s: ProjectState) => Partial<ProjectState>)) => void,
  params: {
    isDemoMode: boolean;
    rootFolderId: string;
    collections: CollectionMap;
    layout: DriveProjectLayout;
  },
) {
  if (unsubscribeRepo) {
    unsubscribeRepo();
  }
  driveSyncManager.configure(params);
  unsubscribeRepo = driveSyncManager.subscribe((event) => {
    if (event.type === 'sync_state') {
      set((state) => ({
        syncStatus: event.syncState ?? state.syncStatus,
        syncMessage: event.message ?? (event.syncState === 'tersimpan' ? null : state.syncMessage),
        lastSyncedAt: event.syncState === 'tersimpan' ? new Date().toISOString() : state.lastSyncedAt,
        collections:
          event.collections && state.collections
            ? ({ ...state.collections, ...event.collections } as CollectionMap)
            : state.collections,
      }));
    } else if (event.type === 'remote_updated' && event.collections) {
      set((state) => ({
        collections: state.collections
          ? ({ ...state.collections, ...event.collections } as CollectionMap)
          : state.collections,
        modifiedTimes: event.modifiedTimes
          ? { ...state.modifiedTimes, ...event.modifiedTimes }
          : state.modifiedTimes,
        lastSyncedAt: new Date().toISOString(),
        toastMessage: event.message || 'Diperbarui oleh rekan tim',
      }));
    } else if (event.type === 'conflict' && event.conflict) {
      set({
        syncStatus: 'konflik',
        activeConflict: event.conflict,
      });
    } else if (event.type === 'merged_notice' && event.message) {
      set({ toastMessage: event.message });
    }
  });
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  status: 'idle',
  syncStatus: 'tersimpan',
  syncMessage: null,
  toastMessage: null,
  lastSyncedAt: null,
  activeConflict: null,
  errorMessage: null,
  warnings: [],
  collections: null,
  collectionFileIds: {},
  modifiedTimes: {},
  activeMemberId: 'a1',
  lastSavedFolderId: null,
  isDemoProject: false,

  initLastFolderId: () => {
    try {
      const saved = localStorage.getItem(LAST_FOLDER_STORAGE_KEY);
      set({ lastSavedFolderId: saved });
    } catch {
      // Abaikan
    }
  },

  createDriveProject: async (input) => {
    set({ status: 'loading', syncStatus: 'menyimpan', errorMessage: null, warnings: [] });
    try {
      const folderName = input.rootFolderName.trim() || DEFAULT_ROOT_FOLDER_NAME;
      const result = await createProjectDriveStructure(
        folderName,
        [input.member2Email, input.member3Email],
        (subfolderIds, rootFolderId) =>
          buildInitialSeedCollections({
            rootFolderId,
            rootFolderName: folderName,
            subfolderIds,
            ownerMemberId: input.ownerMemberId,
            ownerName: input.ownerName,
            ownerEmail: input.ownerEmail,
            member2Name: input.member2Name,
            member2Email: input.member2Email,
            member3Name: input.member3Name,
            member3Email: input.member3Email,
          }),
      );

      try {
        localStorage.setItem(LAST_FOLDER_STORAGE_KEY, result.rootFolder.id);
      } catch {
        // Abaikan
      }

      attachSyncManager(set, {
        isDemoMode: false,
        rootFolderId: result.rootFolder.id,
        collections: result.collections,
        layout: result.layout,
      });

      set({
        status: 'ready',
        syncStatus: 'tersimpan',
        lastSyncedAt: new Date().toISOString(),
        collections: result.collections,
        collectionFileIds: result.layout.collectionFileIds,
        modifiedTimes: result.layout.modifiedTimes,
        activeMemberId: resolveMemberIdByEmail(result.collections, input.ownerEmail),
        lastSavedFolderId: result.rootFolder.id,
        warnings: result.sharingWarnings,
        isDemoProject: false,
      });
    } catch (err) {
      set({
        status: 'error',
        syncStatus: 'offline',
        errorMessage:
          err instanceof Error ? err.message : 'Gagal membuat struktur project di Google Drive.',
      });
    }
  },

  joinDriveProject: async (folderInput, userEmail) => {
    set({ status: 'loading', syncStatus: 'menyimpan', errorMessage: null, warnings: [] });
    const folderId = extractFolderIdFromInput(folderInput);
    try {
      if (!folderId) {
        throw new Error('Masukkan ID atau tautan folder Google Drive yang valid.');
      }

      const loaded = await loadExistingProjectFromDrive(folderId);
      try {
        localStorage.setItem(LAST_FOLDER_STORAGE_KEY, folderId);
      } catch {
        // Abaikan
      }

      attachSyncManager(set, {
        isDemoMode: false,
        rootFolderId: folderId,
        collections: loaded.collections,
        layout: loaded.layout,
      });

      set({
        status: 'ready',
        syncStatus: 'tersimpan',
        lastSyncedAt: new Date().toISOString(),
        collections: loaded.collections,
        collectionFileIds: loaded.layout.collectionFileIds,
        modifiedTimes: loaded.layout.modifiedTimes,
        activeMemberId: resolveMemberIdByEmail(loaded.collections, userEmail),
        lastSavedFolderId: folderId,
        isDemoProject: false,
      });
    } catch (err) {
      const cached = folderId ? await driveSyncManager.tryLoadCachedSnapshot(folderId) : null;
      if (cached) {
        const dataFolderId = cached.collections['project.json'].data.subfolderIds._dockbuddy_data;
        attachSyncManager(set, {
          isDemoMode: false,
          rootFolderId: folderId,
          collections: cached.collections,
          layout: {
            dataFolderId,
            locksFolderId: '',
            collectionFolderIds: {},
            collectionFileIds: cached.collectionFileIds,
            entityFileIds: {},
            entityModifiedTimes: {},
            indexFileIds: {},
            modifiedTimes: cached.modifiedTimes,
          },
        });
        set({
          status: 'ready',
          syncStatus: 'offline',
          syncMessage: `Memuat cadangan lokal IndexedDB (terakhir: ${cached.cachedAt}).`,
          collections: cached.collections,
          collectionFileIds: cached.collectionFileIds,
          modifiedTimes: cached.modifiedTimes,
          activeMemberId: resolveMemberIdByEmail(cached.collections, userEmail),
          lastSavedFolderId: folderId,
          isDemoProject: false,
        });
        return;
      }

      set({
        status: 'error',
        syncStatus: 'offline',
        errorMessage:
          err instanceof Error ? err.message : 'Gagal bergabung ke folder project di Drive.',
      });
    }
  },

  createDemoProject: (input) => {
    const subfolderIds = {
      '01_literatur': 'demo-01',
      '02_protein': 'demo-02',
      '03_ligan': 'demo-03',
      '04_binding_site': 'demo-04',
      '05_docking': 'demo-05',
      '06_analisis': 'demo-06',
      '07_laporan': 'demo-07',
      _dockbuddy_data: 'demo-data',
    };
    const collections = buildInitialSeedCollections({
      rootFolderId: 'demo-root-pbl9',
      rootFolderName: input.rootFolderName.trim() || DEFAULT_ROOT_FOLDER_NAME,
      subfolderIds,
      ownerMemberId: input.ownerMemberId,
      ownerName: input.ownerName || 'Nadia Putri',
      ownerEmail: input.ownerEmail || 'nadia.a1@kelompok9.ac.id',
      member2Name: input.member2Name || 'Raka Pratama',
      member2Email: input.member2Email || 'raka.a2@kelompok9.ac.id',
      member3Name: input.member3Name || 'Sinta Dewi',
      member3Email: input.member3Email || 'sinta.a3@kelompok9.ac.id',
    });

    attachSyncManager(set, {
      isDemoMode: true,
      rootFolderId: 'demo-root-pbl9',
      collections,
      layout: {
        dataFolderId: 'demo-data',
        locksFolderId: 'demo-locks',
        collectionFolderIds: {},
        collectionFileIds: {},
        entityFileIds: {},
        entityModifiedTimes: {},
        indexFileIds: {},
        modifiedTimes: {},
      },
    });

    set({
      status: 'ready',
      syncStatus: 'tersimpan',
      lastSyncedAt: new Date().toISOString(),
      errorMessage: null,
      warnings: [],
      collections,
      collectionFileIds: {},
      modifiedTimes: {},
      activeMemberId: resolveMemberIdByEmail(collections, input.ownerEmail),
      isDemoProject: true,
    });
  },

  saveCollection: async (fileName, nextData) => {
    const { collections, activeMemberId } = get();
    if (!collections) return;

    const prevEnvelope = collections[fileName];
    const optimisticEnvelope = {
      ...prevEnvelope,
      updatedAt: new Date().toISOString(),
      revision: prevEnvelope.revision + 1,
      updatedBy: activeMemberId,
      data: nextData,
    };

    set((state) => ({
      syncStatus: 'menyimpan',
      collections: state.collections
        ? ({ ...state.collections, [fileName]: optimisticEnvelope } as CollectionMap)
        : state.collections,
    }));

    const res = await driveSyncManager.save(fileName, nextData, activeMemberId);
    if (res.status === 'saved' && res.envelope) {
      set((state) => ({
        syncStatus: 'tersimpan',
        lastSyncedAt: new Date().toISOString(),
        collections: state.collections
          ? ({ ...state.collections, [fileName]: res.envelope } as CollectionMap)
          : state.collections,
      }));
    }
  },

  updateMembersAndShare: async (updatedMembers) => {
    const { collections, isDemoProject } = get();
    if (!collections) return [];
    const oldMembers = collections['members.json'].data;
    const rootFolderId = collections['project.json'].data.rootFolderId;

    await get().saveCollection('members.json', updatedMembers);

    const warnings: string[] = [];
    if (!isDemoProject && rootFolderId) {
      for (const member of updatedMembers) {
        const old = oldMembers.find((m) => m.id === member.id);
        if (member.email.trim() && member.email.trim() !== old?.email.trim()) {
          try {
            await shareFolderWithWriter(rootFolderId, member.email.trim());
          } catch (err) {
            warnings.push(
              err instanceof Error ? err.message : `Gagal membagikan folder ke ${member.email}`,
            );
          }
        }
      }
    }
    return warnings;
  },

  importAllCollections: async (imported) => {
    const { collections } = get();
    if (!collections) return;
    // Pertahankan folder ID Drive yang aktif agar koneksi folder proyek tidak putus
    const currentProject = collections['project.json'].data;
    const mergedProject = {
      ...imported['project.json'].data,
      rootFolderId: currentProject.rootFolderId,
      rootFolderName: currentProject.rootFolderName,
      subfolderIds: currentProject.subfolderIds,
    };

    await get().saveCollection('project.json', mergedProject);
    for (const fileName of COLLECTION_FILES) {
      if (fileName === 'project.json') continue;
      await get().saveCollection(fileName, imported[fileName].data);
    }
  },

  syncNow: async () => {
    await driveSyncManager.pollForRemoteChanges();
    set({ lastSyncedAt: new Date().toISOString() });
  },

  compactOwnerLogs: async () => {
    const { activeMemberId, collections } = get();
    const me = collections?.['members.json'].data.find((m) => m.id === activeMemberId);
    if (!me?.isOwner) {
      throw new Error('Hanya pemilik proyek yang dapat melakukan pemadatan (compaction) log.');
    }
    return driveSyncManager.compactAppendOnlyCollections(activeMemberId);
  },

  dismissToast: () => set({ toastMessage: null }),

  resolveActiveConflict: async (choice, customData) => {
    const { activeConflict, activeMemberId } = get();
    if (!activeConflict) return;
    const resolved = await driveSyncManager.resolveConflictChoice(
      activeConflict,
      choice,
      activeMemberId,
      customData as never,
    );
    set((state) => ({
      activeConflict: null,
      syncStatus: 'tersimpan',
      lastSyncedAt: new Date().toISOString(),
      syncMessage: 'Konflik berhasil diselesaikan.',
      collections: state.collections
        ? ({ ...state.collections, [activeConflict.fileName]: resolved } as CollectionMap)
        : state.collections,
    }));
  },

  triggerDemoConflictSimulation: () => {
    const { collections } = get();
    if (!collections) return;
    const tasksEnv = collections['tasks.json'];
    const firstTask = tasksEnv.data[0];
    if (!firstTask) return;

    const remoteTasks = tasksEnv.data.map((t, i) =>
      i === 0
        ? {
            ...t,
            status: 'Menunggu review' as const,
            updatedAt: new Date(Date.now() + 5000).toISOString(),
          }
        : t,
    );
    const localTasks = tasksEnv.data.map((t, i) =>
      i === 0
        ? {
            ...t,
            status: 'Dikerjakan' as const,
            expectedOutput: `${t.expectedOutput} (revisi lokal)`,
            updatedAt: new Date(Date.now() + 9000).toISOString(),
          }
        : t,
    );

    set({
      syncStatus: 'konflik',
      activeConflict: {
        fileName: 'tasks.json',
        localEnvelope: {
          ...tasksEnv,
          revision: tasksEnv.revision + 1,
          updatedBy: 'a1',
          data: localTasks,
        },
        remoteEnvelope: {
          ...tasksEnv,
          revision: tasksEnv.revision + 1,
          updatedBy: 'a2',
          data: remoteTasks,
        },
        remoteModifiedTime: new Date().toISOString(),
        conflictingItems: [
          {
            id: firstTask.id,
            label: `${firstTask.code} — ${firstTask.title}`,
            localUpdatedAt: new Date().toISOString(),
            remoteUpdatedAt: new Date().toISOString(),
            localPreview: localTasks[0],
            remotePreview: remoteTasks[0],
            conflictingFields: [
              {
                field: 'status',
                baseValue: firstTask.status,
                localValue: localTasks[0].status,
                remoteValue: remoteTasks[0].status,
              },
              {
                field: 'expectedOutput',
                baseValue: firstTask.expectedOutput,
                localValue: localTasks[0].expectedOutput,
                remoteValue: remoteTasks[0].expectedOutput,
              },
            ],
          },
        ],
      },
    });
  },

  setActiveMemberId: (id) => set({ activeMemberId: id }),

  moveTaskStatus: async (taskId, targetStatus) => {
    const { collections, activeMemberId, saveCollection } = get();
    if (!collections) return { ok: false, error: 'Proyek belum dimuat.' };

    const tasks = collections['tasks.json'].data;
    const members = collections['members.json'].data;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return { ok: false, error: 'Tugas tidak ditemukan.' };

    const check = validateStatusMove(task, targetStatus, tasks, activeMemberId, members);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const now = new Date().toISOString();
    const updatedTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, status: targetStatus, updatedAt: now } : t,
    );
    await saveCollection('tasks.json', updatedTasks);

    const actor = members.find((m) => m.id === activeMemberId);
    const logs = collections['log.json'].data;
    const newLog: LogEntry = {
      id: `log-${Date.now()}`,
      type: targetStatus === 'Menunggu review' ? 'Review' : 'Sistem',
      title: `Status tugas ${task.code} diubah ke "${targetStatus}"`,
      rationale: `${actor?.name || activeMemberId} memindahkan "${task.title}" dari "${task.status}" ke "${targetStatus}".`,
      impactedTaskIds: [taskId],
      actorId: activeMemberId,
      createdAt: now,
      updatedAt: now,
    };
    await saveCollection('log.json', [newLog, ...logs]);

    if (targetStatus === 'Menunggu review') {
      const reviewers = getDesignatedReviewers(task, members);
      const reviews = collections['reviews.json'].data;
      const newReviews: Review[] = reviewers.map((revId) => ({
        id: `rev-${Date.now()}-${revId}`,
        taskId,
        submittedBy: activeMemberId,
        reviewerId: revId,
        status: 'Menunggu',
        notes: 'Diajukan untuk ditinjau sesuai rantai R/S/K.',
        createdAt: now,
        decidedAt: null,
        updatedAt: now,
      }));
      await saveCollection('reviews.json', [...newReviews, ...reviews]);

      const notifications = collections['notifications.json'].data;
      const newNotifs: NotificationItem[] = reviewers.map((revId) => ({
        id: `notif-${Date.now()}-${revId}`,
        recipientMemberId: revId,
        type: 'review_request',
        message: `${actor?.name || activeMemberId} meminta review untuk tugas ${task.code} (${task.title}).`,
        targetRoute: '/handoff',
        read: false,
        createdAt: now,
        updatedAt: now,
      }));
      await saveCollection('notifications.json', [...newNotifs, ...notifications]);
    }

    return { ok: true };
  },

  toggleTaskChecklist: async (taskId, itemId) => {
    const { collections, saveCollection } = get();
    if (!collections) return;
    const now = new Date().toISOString();
    const updatedTasks = collections['tasks.json'].data.map((t) => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        updatedAt: now,
        checklist: t.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
      };
    });
    await saveCollection('tasks.json', updatedTasks);
  },

  addTaskComment: async (taskId, text) => {
    const { collections, activeMemberId, saveCollection } = get();
    if (!collections || !text.trim()) return;
    const now = new Date().toISOString();
    const updatedTasks = collections['tasks.json'].data.map((t) => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        updatedAt: now,
        comments: [
          ...t.comments,
          {
            id: `cmt-${Date.now()}`,
            authorId: activeMemberId,
            text: text.trim(),
            createdAt: now,
          },
        ],
      };
    });
    await saveCollection('tasks.json', updatedTasks);
  },

  decideTaskReview: async (taskId, decision, notes) => {
    const { collections, activeMemberId, saveCollection } = get();
    if (!collections) return { ok: false, error: 'Proyek belum dimuat.' };
    const tasks = collections['tasks.json'].data;
    const members = collections['members.json'].data;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return { ok: false, error: 'Tugas tidak ditemukan.' };

    const check = canMemberApproveTask(task, activeMemberId, members);
    if (!check.allowed) {
      return { ok: false, error: check.reason };
    }

    const now = new Date().toISOString();
    const nextStatus: TaskStatus = decision === 'Disetujui' ? 'Selesai' : 'Dikerjakan';
    const prevPhaseTasks = tasks.filter((t) => t.phase === task.phase);
    const updatedTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, status: nextStatus, updatedAt: now } : t,
    );
    await saveCollection('tasks.json', updatedTasks);

    const updatedReviews = collections['reviews.json'].data.map((r) =>
      r.taskId === taskId && r.status === 'Menunggu'
        ? { ...r, status: decision, notes: notes.trim() || r.notes, decidedAt: now, updatedAt: now }
        : r,
    );
    await saveCollection('reviews.json', updatedReviews);

    const actor = members.find((m) => m.id === activeMemberId);
    const newLog: LogEntry = {
      id: `log-${Date.now()}`,
      type: 'Review',
      title: `Review ${task.code}: ${decision}`,
      rationale: `${actor?.name || activeMemberId} menyatakan "${decision}" untuk "${task.title}". Catatan: ${notes.trim() || '-'}`,
      impactedTaskIds: [taskId],
      actorId: activeMemberId,
      createdAt: now,
      updatedAt: now,
    };
    await saveCollection('log.json', [newLog, ...collections['log.json'].data]);

    const notif: NotificationItem = {
      id: `notif-${Date.now()}`,
      recipientMemberId: task.laneOwner,
      type: 'review_result',
      message: `${actor?.name || activeMemberId} memberikan hasil review "${decision}" pada tugas ${task.code}.`,
      targetRoute: '/tugas',
      read: false,
      createdAt: now,
      updatedAt: now,
    };
    await saveCollection('notifications.json', [notif, ...collections['notifications.json'].data]);

    if (decision === 'Disetujui') {
      const phaseAfter = updatedTasks.filter((t) => t.phase === task.phase);
      const justCompletedStage =
        prevPhaseTasks.some((t) => t.status !== 'Selesai') &&
        phaseAfter.every((t) => t.status === 'Selesai');
      if (justCompletedStage) {
        launchStageCelebration();
      } else {
        launchMiniConfetti();
      }
    }

    return { ok: true };
  },

  createHandoff: async (input) => {
    const { collections, activeMemberId, saveCollection } = get();
    if (!collections) return;
    const now = new Date().toISOString();
    const members = collections['members.json'].data;
    const sender = members.find((m) => m.id === activeMemberId);

    const newHandoff: Handoff = {
      id: `hoff-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      code: input.code.trim() || 'HF',
      title: input.title.trim(),
      fromMemberId: activeMemberId,
      toMemberId: input.toMemberId,
      relatedTaskId: input.relatedTaskId,
      artifactFileIds: [],
      summary: input.summary.trim(),
      verificationChecklist: input.verificationSteps
        .filter((s) => s.trim().length > 0)
        .map((s, idx) => ({ id: `hvc-${Date.now()}-${idx}`, text: s.trim(), done: false })),
      status: 'Menunggu',
      notes: '',
      createdAt: now,
      acceptedAt: null,
      updatedAt: now,
    };

    await saveCollection('handoffs.json', [newHandoff, ...collections['handoffs.json'].data]);

    const notif: NotificationItem = {
      id: `notif-${Date.now()}`,
      recipientMemberId: input.toMemberId,
      type: 'handoff',
      message: `${sender?.name || activeMemberId} mengirim handoff "${newHandoff.title}" untuk Anda periksa.`,
      targetRoute: '/handoff',
      read: false,
      createdAt: now,
      updatedAt: now,
    };
    await saveCollection('notifications.json', [notif, ...collections['notifications.json'].data]);

    const log: LogEntry = {
      id: `log-${Date.now()}`,
      type: 'Handoff',
      title: `Handoff dikirim: ${newHandoff.title}`,
      rationale: `${sender?.name || activeMemberId} menyerahkan artefak tahap ${newHandoff.code}.`,
      impactedTaskIds: input.relatedTaskId ? [input.relatedTaskId] : [],
      actorId: activeMemberId,
      createdAt: now,
      updatedAt: now,
    };
    await saveCollection('log.json', [log, ...collections['log.json'].data]);
  },

  toggleHandoffChecklist: async (handoffId, itemId) => {
    const { collections, saveCollection } = get();
    if (!collections) return;
    const now = new Date().toISOString();
    const updated = collections['handoffs.json'].data.map((h) =>
      h.id === handoffId
        ? {
            ...h,
            updatedAt: now,
            verificationChecklist: h.verificationChecklist.map((c) =>
              c.id === itemId ? { ...c, done: !c.done } : c,
            ),
          }
        : h,
    );
    await saveCollection('handoffs.json', updated);
  },

  decideHandoff: async (handoffId, decision, notes) => {
    const { collections, activeMemberId, saveCollection } = get();
    if (!collections) return;
    const now = new Date().toISOString();
    const members = collections['members.json'].data;
    const actor = members.find((m) => m.id === activeMemberId);
    const target = collections['handoffs.json'].data.find((h) => h.id === handoffId);
    if (!target) return;

    const updated = collections['handoffs.json'].data.map((h) =>
      h.id === handoffId
        ? {
            ...h,
            status: decision,
            notes: notes.trim() || h.notes,
            acceptedAt: decision === 'Diterima' ? now : h.acceptedAt,
            updatedAt: now,
          }
        : h,
    );
    await saveCollection('handoffs.json', updated);

    const log: LogEntry = {
      id: `log-${Date.now()}`,
      type: 'Handoff',
      title: `Handoff ${decision}: ${target.title}`,
      rationale: `${actor?.name || activeMemberId} menandai handoff sebagai ${decision}. Catatan: ${notes.trim() || '-'}`,
      impactedTaskIds: target.relatedTaskId ? [target.relatedTaskId] : [],
      actorId: activeMemberId,
      createdAt: now,
      updatedAt: now,
    };
    await saveCollection('log.json', [log, ...collections['log.json'].data]);

    if (decision === 'Diterima') {
      launchMiniConfetti();
    }
  },

  markAllNotificationsRead: async () => {
    const { collections, activeMemberId, saveCollection } = get();
    if (!collections) return;
    const now = new Date().toISOString();
    const updated = collections['notifications.json'].data.map((n) =>
      n.recipientMemberId === activeMemberId ? { ...n, read: true, updatedAt: now } : n,
    );
    await saveCollection('notifications.json', updated);
  },

  disconnectProject: () => {
    driveSyncManager.stop();
    if (unsubscribeRepo) {
      unsubscribeRepo();
      unsubscribeRepo = null;
    }
    set({
      status: 'idle',
      collections: null,
      collectionFileIds: {},
      modifiedTimes: {},
      activeConflict: null,
      errorMessage: null,
      warnings: [],
    });
  },

  clearError: () => set({ errorMessage: null }),
}));
