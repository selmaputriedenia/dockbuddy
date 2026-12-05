import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  GitPullRequestArrow,
  Layers,
  Sparkles,
} from 'lucide-react';
import { DockyMascot, MemberMascot, SparkleStars } from '@/components/visual/Mascots';
import { ProgressRing } from '@/components/visual/ProgressRing';
import { SwimlaneDiagram } from '@/components/visual/SwimlaneDiagram';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Task } from '@/domain/types';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import { formatDateTimeId } from '@/lib/utils';
import { useProjectStore } from '@/stores/useProjectStore';

const PHASE_META = [
  { phase: 1, title: 'Tahap 1 · Kurasi & Sekuens', bar: 'from-sky-400 to-cyan-500' },
  { phase: 2, title: 'Tahap 2 · Preparasi & Kantong', bar: 'from-violet-400 to-fuchsia-500' },
  { phase: 3, title: 'Tahap 3 · Docking & PLIP', bar: 'from-amber-400 to-orange-500' },
  { phase: 4, title: 'Tahap 4 · QC & Laporan Akhir', bar: 'from-emerald-400 to-teal-500' },
];

export function DashboardPage() {
  const { collections } = useProjectStore();
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  if (!collections) return null;

  const project = collections['project.json'].data;
  const members = collections['members.json'].data;
  const tasks = collections['tasks.json'].data;
  const handoffs = collections['handoffs.json'].data;
  const risks = collections['risks.json'].data;
  const logs = collections['log.json'].data;

  const completedCount = tasks.filter((t) => t.status === 'Selesai').length;
  const inProgressCount = tasks.filter((t) => t.status === 'Dikerjakan').length;
  const waitingReviewCount = tasks.filter((t) => t.status === 'Menunggu review').length;
  const pendingHandoffsCount = handoffs.filter((h) => h.status === 'Menunggu').length;
  const activeRisksCount = risks.filter((r) => r.status === 'Aktif').length;
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Colorful Hero Banner with Docky Mascot & Progress Ring */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-white/70 bg-gradient-to-r from-teal-500 via-cyan-500 to-violet-500 p-6 text-white shadow-xl shadow-teal-500/15">
        <SparkleStars />
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <DockyMascot size={96} />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/25 px-3 py-0.5 text-xs font-bold backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                  {project.rootFolderName}
                </span>
                <span className="rounded-full bg-amber-300 px-3 py-0.5 text-xs font-extrabold text-amber-950">
                  PDB {project.pdbReference}
                </span>
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">
                Dashboard Kolaborasi Tim
              </h2>
              <p className="max-w-xl text-sm text-white/95">{project.subtitle}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  asChild
                  size="sm"
                  className="rounded-2xl bg-white text-teal-800 hover:bg-teal-50 font-bold shadow-sm"
                >
                  <Link to="/tugas">
                    Buka Papan Tugas
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="rounded-2xl bg-white/20 text-white hover:bg-white/30 font-bold backdrop-blur"
                >
                  <Link to="/handoff">Cek Handoff &amp; Review</Link>
                </Button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-5 self-start rounded-3xl bg-white/15 px-5 py-3 backdrop-blur-md lg:self-center">
            <ProgressRing percent={progressPct} label="Progres Total" />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-white">
                {completedCount}/{tasks.length} Tugas Selesai
              </p>
              <p className="text-white/85">{inProgressCount} sedang dikerjakan</p>
              <p className="text-amber-200 font-semibold">{waitingReviewCount} menunggu review</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <motion.div whileHover={{ y: -3 }}>
          <Card className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-white to-emerald-50">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between font-bold text-emerald-800">
                <span>Tugas Selesai</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
              </CardDescription>
              <CardTitle className="text-3xl font-extrabold text-emerald-950">
                {completedCount}/{tasks.length}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-emerald-700">{inProgressCount} tugas sedang berjalan</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div whileHover={{ y: -3 }}>
          <Card className="rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-white to-amber-50">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between font-bold text-amber-800">
                <span>Menunggu Review</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-400 text-amber-950 shadow-sm">
                  <Clock className="h-4 w-4" />
                </span>
              </CardDescription>
              <CardTitle className="text-3xl font-extrabold text-amber-950">
                {waitingReviewCount}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-amber-700">Wajib disetujui anggota berperan K</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div whileHover={{ y: -3 }}>
          <Card className="rounded-3xl border-2 border-sky-200 bg-gradient-to-br from-white to-sky-50">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between font-bold text-sky-800">
                <span>Handoff Menunggu</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sky-500 text-white shadow-sm">
                  <GitPullRequestArrow className="h-4 w-4" />
                </span>
              </CardDescription>
              <CardTitle className="text-3xl font-extrabold text-sky-950">
                {pendingHandoffsCount}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-sky-700">Estafet berkas antar A1 ↔ A2 ↔ A3</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div whileHover={{ y: -3 }}>
          <Card className="rounded-3xl border-2 border-rose-200 bg-gradient-to-br from-white to-rose-50">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center justify-between font-bold text-rose-800">
                <span>Risiko Aktif</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-500 text-white shadow-sm">
                  <AlertTriangle className="h-4 w-4" />
                </span>
              </CardDescription>
              <CardTitle className="text-3xl font-extrabold text-rose-950">
                {activeRisksCount}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-rose-700">Dari total {risks.length} risiko terpantau</p>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Interactive 3-Lane Swimlane */}
      <Card className="rounded-3xl border-2 border-teal-100/80 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-amber-500" />
            Alur Visual 3 Jalur (Klik node tugas untuk detail)
          </CardTitle>
          <CardDescription>
            Node berdenyut menandakan tugas sedang dikerjakan atau menunggu review. Saat 1 tahap
            selesai 100%, konfeti perayaan akan muncul!
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SwimlaneDiagram
            tasks={tasks}
            members={members}
            onSelectTask={(t) => setSelectedTask(t)}
          />
        </CardContent>
      </Card>

      {/* Progres Per Tahap (1-4) & Per Anggota */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0 rounded-3xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Layers className="h-5 w-5 text-violet-600" />
              Progres Per Tahap (Tahap 1–4)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {PHASE_META.map((pm) => {
              const phaseTasks = tasks.filter((t) => t.phase === pm.phase);
              const done = phaseTasks.filter((t) => t.status === 'Selesai').length;
              const pct = phaseTasks.length > 0 ? Math.round((done / phaseTasks.length) * 100) : 0;
              return (
                <div key={pm.phase} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-800">{pm.title}</span>
                    <span className="text-slate-600">
                      {done}/{phaseTasks.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(pct, 4)}%` }}
                      transition={{ duration: 0.7 }}
                      className={`h-full rounded-full bg-gradient-to-r ${pm.bar}`}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-3xl">
          <CardHeader>
            <CardTitle className="text-lg">Progres Per Anggota Tim</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {members.map((m) => {
              const owned = tasks.filter((t) => t.raci[m.id] === 'R');
              const done = owned.filter((t) => t.status === 'Selesai').length;
              const pct = owned.length > 0 ? Math.round((done / owned.length) * 100) : 0;
              const barColor =
                m.colorToken === 'sky'
                  ? 'from-sky-400 to-cyan-500'
                  : m.colorToken === 'violet'
                    ? 'from-violet-400 to-pink-500'
                    : 'from-emerald-400 to-teal-500';
              return (
                <div
                  key={m.id}
                  className="flex items-center gap-3 rounded-2xl border bg-slate-50/70 p-3"
                >
                  <MemberMascot memberId={m.id} size={46} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-extrabold text-slate-900">
                        {m.name} ({m.roleCode})
                      </span>
                      <span className="font-bold text-slate-600">
                        {done}/{owned.length} tugas
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${barColor}`}
                        style={{ width: `${Math.max(pct, 5)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Feed Aktivitas */}
      <Card className="rounded-3xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Activity className="h-5 w-5 text-teal-600" />
            Feed Aktivitas Terbaru
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {logs.slice(0, 6).map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col justify-between gap-1 rounded-2xl border bg-white px-4 py-3 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-[10px]">
                    {entry.type}
                  </Badge>
                  <p className="text-sm font-bold text-slate-900">{entry.title}</p>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{entry.rationale}</p>
              </div>
              <span className="shrink-0 text-xs font-medium text-slate-400">
                {formatDateTimeId(entry.createdAt)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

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
