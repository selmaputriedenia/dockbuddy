import type { Member, MemberId, Task, TaskStatus } from '@/domain/types';

export function getTaskLockStatus(
  task: Task,
  allTasks: Task[],
): { locked: boolean; blockingTasks: Task[] } {
  const taskMap = new Map(allTasks.map((t) => [t.id, t]));
  const blockingTasks: Task[] = [];
  for (const depId of task.dependsOn) {
    const dep = taskMap.get(depId);
    if (dep && dep.status !== 'Selesai') {
      blockingTasks.push(dep);
    }
  }
  return { locked: blockingTasks.length > 0, blockingTasks };
}

export function getDesignatedReviewers(task: Task, members: Member[]): MemberId[] {
  const explicitK = (['a1', 'a2', 'a3'] as MemberId[]).filter(
    (id) => task.raci[id] === 'K' && id !== task.laneOwner,
  );
  if (explicitK.length > 0) return explicitK;

  // Fallback ke rantai review: A3->A1, A1->A2, A2->A3
  const chainReviewer = members.find((m) => m.reviewsMemberId === task.laneOwner);
  return chainReviewer ? [chainReviewer.id] : [];
}

export function canMemberApproveTask(
  task: Task,
  actorId: MemberId,
  members: Member[],
): { allowed: boolean; reason: string } {
  if (task.raci[actorId] === 'R' || task.laneOwner === actorId) {
    return {
      allowed: false,
      reason: 'Penanggung jawab (R) tidak boleh menyetujui hasil tugasnya sendiri.',
    };
  }

  const designated = getDesignatedReviewers(task, members);
  if (!designated.includes(actorId)) {
    const names = designated
      .map((id) => members.find((m) => m.id === id)?.roleCode || id.toUpperCase())
      .join(' / ');
    return {
      allowed: false,
      reason: `Tugas ini wajib ditinjau oleh anggota berperan K (${names}).`,
    };
  }

  return { allowed: true, reason: 'Memenuhi syarat peninjau K.' };
}

export function validateStatusMove(
  task: Task,
  targetStatus: TaskStatus,
  allTasks: Task[],
  actorId: MemberId,
  members: Member[],
): { ok: boolean; error?: string } {
  if (task.status === targetStatus) return { ok: true };

  const lock = getTaskLockStatus(task, allTasks);
  if (lock.locked && targetStatus !== 'Belum mulai') {
    const names = lock.blockingTasks.map((b) => `${b.code} (${b.title})`).join(', ');
    return {
      ok: false,
      error: `Tugas masih terkunci! Selesaikan prasyarat terlebih dahulu: ${names}.`,
    };
  }

  if (targetStatus === 'Selesai') {
    if (task.status !== 'Menunggu review') {
      return {
        ok: false,
        error:
          'Tugas harus melalui tahap "Menunggu review" dan disetujui oleh anggota berperan K sebelum berstatus Selesai.',
      };
    }
    const approval = canMemberApproveTask(task, actorId, members);
    if (!approval.allowed) {
      return { ok: false, error: approval.reason };
    }
  }

  return { ok: true };
}
