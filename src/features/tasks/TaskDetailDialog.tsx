import { useState } from 'react';
import {
  AlertCircle,
  BookText,
  CheckCircle2,
  ExternalLink,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
} from 'lucide-react';
import { useEntitySoftLock } from '@/hooks/useEntitySoftLock';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { canMemberApproveTask, getDesignatedReviewers, getTaskLockStatus } from '@/domain/rules';
import type { Task, TaskStatus } from '@/domain/types';
import { cn, formatDateId, formatDateTimeId } from '@/lib/utils';
import { useProjectStore } from '@/stores/useProjectStore';

interface TaskDetailDialogProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ALL_STATUSES: TaskStatus[] = [
  'Belum mulai',
  'Dikerjakan',
  'Menunggu review',
  'Selesai',
];

export function TaskDetailDialog({ task, open, onOpenChange }: TaskDetailDialogProps) {
  const {
    collections,
    activeMemberId,
    moveTaskStatus,
    toggleTaskChecklist,
    addTaskComment,
    decideTaskReview,
  } = useProjectStore();

  const [commentText, setCommentText] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const softLock = useEntitySoftLock(open && task ? `task_${task.id}` : null);

  if (!task || !collections) return null;

  const tasks = collections['tasks.json'].data;
  const members = collections['members.json'].data;
  const files = collections['files_index.json'].data;
  const docs = collections['docs_index.json'].data;

  // Selalu ambil versi terbaru task dari store
  const liveTask = tasks.find((t) => t.id === task.id) ?? task;
  const lockStatus = getTaskLockStatus(liveTask, tasks);
  const designatedReviewers = getDesignatedReviewers(liveTask, members);
  const approvalCheck = canMemberApproveTask(liveTask, activeMemberId, members);
  const linkedFiles = files.filter((f) => liveTask.driveFileIds.includes(f.driveFileId));
  const linkedDocs = docs.filter((doc) => doc.linkedTaskId === liveTask.id);

  const handleStatusChange = async (next: TaskStatus) => {
    setActionError(null);
    const res = await moveTaskStatus(liveTask.id, next);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  };

  const handleReviewDecision = async (decision: 'Disetujui' | 'Perlu Revisi') => {
    setActionError(null);
    const res = await decideTaskReview(liveTask.id, decision, reviewNotes);
    if (!res.ok && res.error) {
      setActionError(res.error);
      return;
    }
    setReviewNotes('');
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    await addTaskComment(liveTask.id, commentText);
    setCommentText('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-3xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default" className="font-mono font-bold">
              {liveTask.code}
            </Badge>
            <Badge variant="info">Tahap {liveTask.phase}</Badge>
            <Badge variant="outline">Tenggat: {formatDateId(liveTask.dueDate)}</Badge>
          </div>
          <DialogTitle className="pt-1 text-xl">{liveTask.title}</DialogTitle>
          <DialogDescription>
            Output target: <strong>{liveTask.expectedOutput}</strong>
          </DialogDescription>
        </DialogHeader>

        {softLock.isChecking && (
          <div className="rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
            Memeriksa kunci edit...
          </div>
        )}

        {softLock.lockedByName && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <span className="flex items-center gap-2 font-bold">
              <UserCheck className="h-4 w-4 text-amber-600" />
              {softLock.lockedByName} sedang mengedit
            </span>
            <Badge variant="warning">Mode Baca Saja</Badge>
          </div>
        )}

        {softLock.lockError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {softLock.lockError}
          </div>
        )}

        {lockStatus.locked && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Tugas Terkunci oleh Dependensi</p>
              <p>
                Selesaikan dulu:{' '}
                {lockStatus.blockingTasks.map((b) => `${b.code} (${b.title})`).join(', ')}
              </p>
            </div>
          </div>
        )}

        {actionError && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Status switcher */}
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-slate-600">Status Tugas</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ALL_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                disabled={softLock.isReadOnly}
                onClick={() => void handleStatusChange(st)}
                className={cn(
                  'rounded-xl border px-3 py-2 text-xs font-bold transition-all disabled:opacity-50',
                  liveTask.status === st
                    ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-50 text-slate-700 hover:bg-teal-50',
                )}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Matriks R/S/K */}
        <div className="rounded-2xl border bg-slate-50/70 p-3.5 space-y-2">
          <p className="text-xs font-bold text-slate-700">Pembagian Peran R / S / K</p>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {members.map((m) => {
              const role = liveTask.raci[m.id];
              const badgeCls =
                role === 'R'
                  ? 'bg-sky-500 text-white'
                  : role === 'K'
                    ? 'bg-amber-400 text-amber-950'
                    : role === 'S'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-500';
              return (
                <div key={m.id} className="rounded-xl border bg-white p-2 text-center">
                  <p className="truncate font-semibold text-slate-700">{m.name}</p>
                  <span className={cn('mt-1 inline-block rounded-full px-2.5 py-0.5 font-bold', badgeCls)}>
                    {role === 'R'
                      ? 'R · Penanggung Jawab'
                      : role === 'K'
                        ? 'K · Peninjau'
                        : role === 'S'
                          ? 'S · Membantu'
                          : '—'}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500">
            Kriteria selesai: <strong>{liveTask.doneCriteria}</strong>
          </p>
        </div>

        {/* Panel Review K jika status Menunggu review */}
        {liveTask.status === 'Menunggu review' && (
          <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-amber-950">
                <ShieldCheck className="h-4 w-4 text-amber-600" />
                Verifikasi Peninjau (Peran K)
              </p>
              <Badge variant="warning">
                Peninjau:{' '}
                {designatedReviewers
                  .map((id) => members.find((m) => m.id === id)?.roleCode)
                  .join(', ')}
              </Badge>
            </div>

            {!approvalCheck.allowed ? (
              <p className="text-xs font-medium text-amber-800">{approvalCheck.reason}</p>
            ) : (
              <>
                <Input
                  className="rounded-xl bg-white"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  disabled={softLock.isReadOnly}
                  placeholder="Catatan review (opsional untuk setuju, wajib jelas jika revisi)..."
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={softLock.isReadOnly}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => void handleReviewDecision('Disetujui')}
                  >
                    <ThumbsUp className="h-4 w-4" />
                    Setujui &amp; Tandai Selesai
                  </Button>
                  <Button
                    size="sm"
                    disabled={softLock.isReadOnly}
                    variant="outline"
                    className="rounded-xl border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                    onClick={() => void handleReviewDecision('Perlu Revisi')}
                  >
                    <ThumbsDown className="h-4 w-4" />
                    Kembalikan untuk Revisi
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Sub-langkah checklist */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">Sub-langkah Checklist</p>
          <div className="space-y-1.5">
            {liveTask.checklist.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border bg-white px-3 py-2 text-xs hover:bg-teal-50/40"
              >
                <input
                  type="checkbox"
                  disabled={softLock.isReadOnly}
                  checked={item.done}
                  onChange={() => void toggleTaskChecklist(liveTask.id, item.id)}
                  className="h-4 w-4 accent-teal-600 rounded"
                />
                <span className={item.done ? 'line-through text-slate-400' : 'text-slate-800'}>
                  {item.text}
                </span>
                {item.done && <CheckCircle2 className="ml-auto h-3.5 w-3.5 text-emerald-500" />}
              </label>
            ))}
          </div>
        </div>

        {/* Berkas terkait */}
        {linkedFiles.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-slate-700">Berkas Drive Terkait</p>
            <div className="flex flex-wrap gap-2">
              {linkedFiles.map((f) => (
                <a
                  key={f.id}
                  href={f.webViewLink || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800 hover:underline"
                >
                  {f.name}
                </a>
              ))}
            </div>
          </div>
        )}

        {linkedDocs.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-slate-700">
              Catatan Google Docs Terkait ({linkedDocs.length})
            </p>
            <div className="space-y-2">
              {linkedDocs.map((doc) => (
                <a
                  key={doc.id}
                  href={doc.webViewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl border border-violet-200 bg-violet-50 px-3 py-2.5 hover:border-violet-300 hover:bg-violet-100/70"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <BookText className="h-4 w-4 shrink-0 text-violet-700" />
                      <span className="truncate text-xs font-semibold text-violet-900">
                        {doc.title}
                      </span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-violet-700" />
                  </span>
                  <span className="mt-1 block pl-6 text-[10px] font-medium text-violet-700">
                    {doc.category}
                  </span>
                  {doc.lastSyncedSummary && (
                    <span className="mt-1 block pl-6 text-[11px] leading-relaxed text-slate-600">
                      {doc.lastSyncedSummary}
                    </span>
                  )}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Komentar */}
        <div className="space-y-2.5 border-t pt-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <MessageSquare className="h-3.5 w-3.5 text-teal-600" />
            Diskusi &amp; Komentar ({liveTask.comments.length})
          </p>
          <div className="max-h-36 space-y-2 overflow-y-auto">
            {liveTask.comments.map((c) => {
              const author = members.find((m) => m.id === c.authorId);
              return (
                <div key={c.id} className="rounded-xl border bg-slate-50 px-3 py-2 text-xs">
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span className="font-bold text-slate-700">{author?.name || c.authorId}</span>
                    <span>{formatDateTimeId(c.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-slate-800">{c.text}</p>
                </div>
              );
            })}
          </div>
          <form onSubmit={handleAddComment} className="flex gap-2">
            <Input
              className="rounded-xl"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              disabled={softLock.isReadOnly}
              placeholder="Tulis komentar atau catatan progres..."
            />
            <Button type="submit" size="sm" disabled={softLock.isReadOnly} className="rounded-xl px-3">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
