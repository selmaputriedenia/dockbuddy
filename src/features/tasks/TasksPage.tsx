import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  GripVertical,
  Kanban,
  Lock,
  Search,
  ShieldCheck,
  Table2,
  Users,
} from 'lucide-react';
import { MemberMascot } from '@/components/visual/Mascots';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getDesignatedReviewers, getTaskLockStatus } from '@/domain/rules';
import type { Task, TaskStatus } from '@/domain/types';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import { cn, formatDateId } from '@/lib/utils';
import { useProjectStore } from '@/stores/useProjectStore';

const COLUMNS: Array<{
  status: TaskStatus;
  headerGrad: string;
  dropRing: string;
}> = [
  { status: 'Belum mulai', headerGrad: 'from-slate-500 to-slate-600', dropRing: 'ring-slate-400' },
  { status: 'Dikerjakan', headerGrad: 'from-sky-500 to-cyan-500', dropRing: 'ring-sky-400' },
  { status: 'Menunggu review', headerGrad: 'from-amber-500 to-pink-500', dropRing: 'ring-amber-400' },
  { status: 'Selesai', headerGrad: 'from-emerald-500 to-teal-500', dropRing: 'ring-emerald-400' },
];

export function TasksPage() {
  const { collections, moveTaskStatus } = useProjectStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);
  const [ruleError, setRuleError] = useState<string | null>(null);

  if (!collections) return null;
  const tasks = collections['tasks.json'].data;
  const members = collections['members.json'].data;

  const filteredTasks = tasks.filter(
    (t) =>
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.code.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleDropToColumn = async (targetStatus: TaskStatus) => {
    setDragOverCol(null);
    if (!draggedTaskId) return;
    const taskId = draggedTaskId;
    setDraggedTaskId(null);
    setRuleError(null);
    const res = await moveTaskStatus(taskId, targetStatus);
    if (!res.ok && res.error) {
      setRuleError(res.error);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Tugas Proyek &amp; Matriks R / S / K
          </h2>
          <p className="text-sm text-slate-600">
            Seret kartu antar kolom atau klik tugas untuk checklist, komentar, dan persetujuan K.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode/judul tugas..."
            className="rounded-2xl bg-white pl-9"
          />
        </div>
      </div>

      {ruleError && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border-2 border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{ruleError}</span>
          </div>
          <button
            type="button"
            onClick={() => setRuleError(null)}
            className="font-bold text-rose-600 hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      <Tabs defaultValue="kanban" className="w-full">
        <TabsList className="max-w-full overflow-x-auto rounded-2xl border bg-white p-1.5 shadow-sm">
          <TabsTrigger value="kanban" className="shrink-0 gap-2 rounded-xl">
            <Kanban className="h-4 w-4" />
            Kanban Drag &amp; Drop
          </TabsTrigger>
          <TabsTrigger value="tabel" className="shrink-0 gap-2 rounded-xl">
            <Table2 className="h-4 w-4" />
            Tabel Tugas
          </TabsTrigger>
          <TabsTrigger value="raci" className="shrink-0 gap-2 rounded-xl">
            <Users className="h-4 w-4" />
            Matriks R / S / K
          </TabsTrigger>
        </TabsList>

        {/* KANBAN VIEW */}
        <TabsContent value="kanban">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col.status);
              const isDropTarget = dragOverCol === col.status;

              return (
                <div
                  key={col.status}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(col.status);
                  }}
                  onDragLeave={() => setDragOverCol(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleDropToColumn(col.status);
                  }}
                  className={cn(
                    'flex min-h-[380px] flex-col rounded-3xl border bg-white/80 p-3 transition-all',
                    isDropTarget && `ring-4 ${col.dropRing} bg-teal-50/40`,
                  )}
                >
                  <div
                    className={cn(
                      'mb-3 flex items-center justify-between rounded-2xl bg-gradient-to-r px-3.5 py-2 text-white shadow-sm',
                      col.headerGrad,
                    )}
                  >
                    <span className="text-xs font-extrabold">{col.status}</span>
                    <span className="rounded-full bg-white/25 px-2 py-0.5 text-[11px] font-bold">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2.5">
                    {colTasks.map((task) => {
                      const { locked } = getTaskLockStatus(task, tasks);
                      const doneChecklist = task.checklist.filter((c) => c.done).length;
                      const reviewers = getDesignatedReviewers(task, members);

                      return (
                        <div
                          key={task.id}
                          draggable={!locked}
                          onDragStart={() => setDraggedTaskId(task.id)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverCol(null);
                          }}
                          onClick={() => setSelectedTask(task)}
                          className={cn(
                            'group cursor-pointer rounded-2xl border-2 bg-white p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md',
                            locked && 'opacity-80 bg-slate-50/80 border-slate-200',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {!locked && (
                                <GripVertical className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-500" />
                              )}
                              <Badge variant="default" className="font-mono text-[10px]">
                                {task.code}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                T{task.phase}
                              </Badge>
                            </div>

                            {locked ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600"
                                title="Menunggu tugas prasyarat selesai"
                              >
                                <Lock className="h-3 w-3" />
                                Terkunci
                              </span>
                            ) : task.status === 'Selesai' ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : null}
                          </div>

                          <p className="mt-2 text-xs font-extrabold leading-snug text-slate-900">
                            {task.title}
                          </p>

                          <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                            <div className="flex items-center gap-1.5">
                              <MemberMascot memberId={task.laneOwner} size={28} />
                              <span className="text-[10px] font-bold text-slate-600">
                                {task.laneOwner.toUpperCase()}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold">
                                ✓ {doneChecklist}/{task.checklist.length}
                              </span>
                              <span
                                className="rounded-md bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800"
                                title="Peninjau (K)"
                              >
                                K:{reviewers.map((r) => r.toUpperCase()).join('/')}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {colTasks.length === 0 && (
                      <div className="flex h-28 items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 text-xs text-slate-400">
                        Kosong · Seret tugas ke sini
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        {/* TABLE VIEW */}
        <TabsContent value="tabel">
          <Card className="rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gradient-to-r from-teal-50 to-sky-50 text-slate-700 border-b">
                  <tr>
                    <th className="p-3.5 font-bold">Kode</th>
                    <th className="p-3.5 font-bold">Tugas</th>
                    <th className="p-3.5 font-bold">Tahap</th>
                    <th className="p-3.5 font-bold">Penanggung Jawab</th>
                    <th className="p-3.5 font-bold">Status</th>
                    <th className="p-3.5 font-bold">Tenggat</th>
                    <th className="p-3.5 font-bold">Prasyarat</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-white">
                  {filteredTasks.map((t) => {
                    const { locked, blockingTasks } = getTaskLockStatus(t, tasks);
                    const owner = members.find((m) => m.id === t.laneOwner);
                    return (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className="cursor-pointer hover:bg-teal-50/40 transition-colors"
                      >
                        <td className="p-3.5 font-mono font-bold text-teal-700">{t.code}</td>
                        <td className="p-3.5 font-bold text-slate-900">{t.title}</td>
                        <td className="p-3.5">Tahap {t.phase}</td>
                        <td className="p-3.5">
                          <div className="flex items-center gap-2">
                            <MemberMascot memberId={t.laneOwner} size={26} />
                            <span>{owner?.name}</span>
                          </div>
                        </td>
                        <td className="p-3.5">
                          <Badge
                            variant={
                              t.status === 'Selesai'
                                ? 'success'
                                : t.status === 'Menunggu review'
                                  ? 'warning'
                                  : t.status === 'Dikerjakan'
                                    ? 'info'
                                    : 'secondary'
                            }
                          >
                            {t.status}
                          </Badge>
                        </td>
                        <td className="p-3.5 text-slate-500">{formatDateId(t.dueDate)}</td>
                        <td className="p-3.5">
                          {locked ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                              <Lock className="h-3.5 w-3.5" />
                              {blockingTasks.map((b) => b.code).join(', ')}
                            </span>
                          ) : (
                            <span className="text-emerald-600 font-semibold">Siap</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* RACI MATRIX VIEW */}
        <TabsContent value="raci">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ShieldCheck className="h-5 w-5 text-teal-600" />
                Matriks R / S / K (R = Penanggung Jawab, S = Membantu, K = Meninjau)
              </CardTitle>
              <CardDescription>
                Tugas tidak bisa diselesaikan sebelum disetujui oleh anggota berperan K. Penulis
                (R) dilarang menyetujui tugasnya sendiri.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b bg-slate-50">
                    <th className="p-3 font-bold">Kode &amp; Tugas</th>
                    {members.map((m) => (
                      <th key={m.id} className="p-3 text-center font-bold">
                        <div className="flex flex-col items-center gap-1">
                          <MemberMascot memberId={m.id} size={34} />
                          <span>{m.roleCode}</span>
                          <span className="text-[10px] font-normal text-slate-500">{m.name}</span>
                        </div>
                      </th>
                    ))}
                    <th className="p-3 text-center font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredTasks.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTask(t)}
                      className="cursor-pointer hover:bg-teal-50/40"
                    >
                      <td className="p-3">
                        <span className="mr-2 font-mono font-bold text-teal-700">{t.code}</span>
                        <span className="font-semibold text-slate-900">{t.title}</span>
                      </td>
                      {(['a1', 'a2', 'a3'] as const).map((mid) => {
                        const val = t.raci[mid];
                        const pill =
                          val === 'R'
                            ? 'bg-sky-500 text-white'
                            : val === 'K'
                              ? 'bg-amber-400 text-amber-950'
                              : val === 'S'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-400';
                        return (
                          <td key={mid} className="p-3 text-center">
                            <span
                              className={cn(
                                'inline-flex h-7 w-7 items-center justify-center rounded-full font-extrabold',
                                pill,
                              )}
                            >
                              {val}
                            </span>
                          </td>
                        );
                      })}
                      <td className="p-3 text-center">
                        <Badge
                          variant={
                            t.status === 'Selesai'
                              ? 'success'
                              : t.status === 'Menunggu review'
                                ? 'warning'
                                : 'secondary'
                          }
                        >
                          {t.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <TaskDetailDialog
        task={selectedTask}
        open={Boolean(selectedTask)}
        onOpenChange={(o) => {
          if (!o) setSelectedTask(null);
        }}
      />
    </motion.div>
  );
}
