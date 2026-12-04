import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Clock, Lock, Sparkles } from 'lucide-react';
import { MemberMascot } from '@/components/visual/Mascots';
import { getTaskLockStatus } from '@/domain/rules';
import type { Member, MemberId, Task } from '@/domain/types';
import { cn } from '@/lib/utils';

interface SwimlaneDiagramProps {
  tasks: Task[];
  members: Member[];
  onSelectTask: (task: Task) => void;
}

const LANE_CONFIG: Array<{
  memberId: MemberId;
  bg: string;
  border: string;
  badge: string;
  nodeIds: string[];
}> = [
  {
    memberId: 'a1',
    bg: 'from-sky-50 via-cyan-50/70 to-white',
    border: 'border-sky-200',
    badge: 'bg-sky-500 text-white',
    nodeIds: ['task-b1', 'task-b2', 'task-c', 'task-e'],
  },
  {
    memberId: 'a2',
    bg: 'from-violet-50 via-fuchsia-50/70 to-white',
    border: 'border-violet-200',
    badge: 'bg-violet-500 text-white',
    nodeIds: ['task-ad', 'task-d', 'task-fh', 'task-f'],
  },
  {
    memberId: 'a3',
    bg: 'from-emerald-50 via-teal-50/70 to-white',
    border: 'border-emerald-200',
    badge: 'bg-emerald-500 text-white',
    nodeIds: ['task-a', 'task-g', 'task-h', 'task-i'],
  },
];

const HANDOFF_FLOW_STEPS = [
  { label: 'A/B Sekuens & 1DXX', from: 'A3/A1', color: 'bg-sky-100 text-sky-800 border-sky-200' },
  { label: 'C Preparasi Reseptor || D Ligan', from: 'A1 || A2', color: 'bg-violet-100 text-violet-800 border-violet-200' },
  { label: 'E Kantong & Grid Box', from: 'A1 → A2', color: 'bg-pink-100 text-pink-800 border-pink-200' },
  { label: 'F Docking Vina', from: 'A2 → A3', color: 'bg-amber-100 text-amber-900 border-amber-200' },
  { label: 'G Analisis PLIP', from: 'A3', color: 'bg-teal-100 text-teal-800 border-teal-200' },
  { label: 'H/I QC & Laporan', from: 'A3 (Review A1/A2)', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
];

export function SwimlaneDiagram({ tasks, members, onSelectTask }: SwimlaneDiagramProps) {
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  const getNodeStyle = (task: Task, locked: boolean) => {
    if (task.status === 'Selesai') {
      return 'border-emerald-400 bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20';
    }
    if (task.status === 'Menunggu review') {
      return 'border-amber-300 bg-gradient-to-br from-amber-50 to-orange-100 text-amber-950 shadow-sm ring-2 ring-amber-300/60';
    }
    if (task.status === 'Dikerjakan') {
      return 'border-sky-400 bg-gradient-to-br from-sky-50 to-indigo-100 text-sky-950 shadow-sm ring-2 ring-sky-400/50';
    }
    if (locked) {
      return 'border-slate-200 bg-slate-100/80 text-slate-500 opacity-85';
    }
    return 'border-slate-200 bg-white text-slate-800 hover:border-teal-300';
  };

  return (
    <div className="space-y-4">
      {/* Jalur Panah Estafet Ringkas */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-teal-100 bg-white/80 p-3">
        <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold text-teal-800">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          Estafet Handoff:
        </span>
        {HANDOFF_FLOW_STEPS.map((step, idx) => (
          <div key={step.label} className="flex items-center gap-1.5">
            <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-bold', step.color)}>
              {step.label}
            </span>
            {idx < HANDOFF_FLOW_STEPS.length - 1 && (
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            )}
          </div>
        ))}
      </div>

      {/* 3 Swimlanes */}
      <div className="space-y-3">
        {LANE_CONFIG.map((lane) => {
          const member = members.find((m) => m.id === lane.memberId);
          return (
            <div
              key={lane.memberId}
              className={cn(
                'rounded-3xl border bg-gradient-to-r p-4 shadow-sm',
                lane.bg,
                lane.border,
              )}
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="flex items-center gap-3 lg:w-56 shrink-0">
                  <MemberMascot memberId={lane.memberId} size={48} />
                  <div className="min-w-0">
                    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', lane.badge)}>
                      {member?.roleCode}
                    </span>
                    <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900">
                      {member?.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-600">{member?.focusArea}</p>
                  </div>
                </div>

                <div className="grid flex-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                  {lane.nodeIds.map((taskId, idx) => {
                    const task = taskMap.get(taskId);
                    if (!task) return null;
                    const { locked } = getTaskLockStatus(task, tasks);
                    const isPulsing =
                      task.status === 'Dikerjakan' || task.status === 'Menunggu review';

                    return (
                      <div key={task.id} className="flex items-center gap-1.5">
                        <motion.button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          whileHover={{ y: -3, scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          animate={isPulsing ? { scale: [1, 1.02, 1] } : undefined}
                          transition={
                            isPulsing
                              ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                              : undefined
                          }
                          className={cn(
                            'w-full rounded-2xl border p-3 text-left transition-all',
                            getNodeStyle(task, locked),
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={cn(
                                'rounded-lg px-1.5 py-0.5 font-mono text-[10px] font-extrabold',
                                task.status === 'Selesai'
                                  ? 'bg-white/25 text-white'
                                  : 'bg-slate-900/10 text-slate-800',
                              )}
                            >
                              {task.code}
                            </span>
                            {task.status === 'Selesai' ? (
                              <CheckCircle2 className="h-4 w-4 text-white" />
                            ) : locked ? (
                              <Lock className="h-3.5 w-3.5 text-slate-400" />
                            ) : isPulsing ? (
                              <Clock className="h-3.5 w-3.5 animate-pulse" />
                            ) : null}
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs font-bold leading-snug">
                            {task.title}
                          </p>
                          <p
                            className={cn(
                              'mt-1 text-[10px] font-semibold',
                              task.status === 'Selesai' ? 'text-emerald-50' : 'text-slate-500',
                            )}
                          >
                            {locked && task.status === 'Belum mulai' ? 'Terkunci' : task.status}
                          </p>
                        </motion.button>
                        {idx < lane.nodeIds.length - 1 && (
                          <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-300 xl:block" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
