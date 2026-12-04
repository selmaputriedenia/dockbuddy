import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GitPullRequestArrow,
  Plus,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { MemberMascot } from '@/components/visual/Mascots';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { canMemberApproveTask, getDesignatedReviewers } from '@/domain/rules';
import type { MemberId } from '@/domain/types';
import { formatDateTimeId } from '@/lib/utils';
import { useProjectStore } from '@/stores/useProjectStore';

export function HandoffsPage() {
  const {
    collections,
    activeMemberId,
    decideTaskReview,
    createHandoff,
    toggleHandoffChecklist,
    decideHandoff,
  } = useProjectStore();

  const [reviewNoteMap, setReviewNoteMap] = useState<Record<string, string>>({});
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [showNewHandoff, setShowNewHandoff] = useState(false);
  const [hfCode, setHfCode] = useState('C → F');
  const [hfTitle, setHfTitle] = useState('Serah terima receptor.pdbqt bersih');
  const [hfTo, setHfTo] = useState<MemberId>('a2');
  const [hfTaskId, setHfTaskId] = useState('task-c');
  const [hfSummary, setHfSummary] = useState(
    'Struktur 1DXX rantai terpilih sudah dibersihkan dan dikonversi ke receptor.pdbqt di folder 02_protein.',
  );
  const [hfChecks, setHfChecks] = useState(
    'File receptor.pdbqt ada di 02_protein\nHidrogen polar & muatan sudah ditambahkan\nTidak ada molekul air tersisa',
  );
  const [handoffNotes, setHandoffNotes] = useState<Record<string, string>>({});

  if (!collections) return null;

  const tasks = collections['tasks.json'].data;
  const members = collections['members.json'].data;
  const handoffs = collections['handoffs.json'].data;
  const waitingReviewTasks = tasks.filter((t) => t.status === 'Menunggu review');

  const handleReviewAction = async (
    taskId: string,
    decision: 'Disetujui' | 'Perlu Revisi',
  ) => {
    setReviewError(null);
    const res = await decideTaskReview(taskId, decision, reviewNoteMap[taskId] || '');
    if (!res.ok && res.error) {
      setReviewError(res.error);
    }
  };

  const handleCreateHandoff = async (e: React.FormEvent) => {
    e.preventDefault();
    await createHandoff({
      code: hfCode,
      title: hfTitle,
      toMemberId: hfTo,
      relatedTaskId: hfTaskId,
      summary: hfSummary,
      verificationSteps: hfChecks.split('\n'),
    });
    setShowNewHandoff(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Serah Terima (Handoff) &amp; Antrean Review
          </h2>
          <p className="text-sm text-slate-600">
            Pastikan setiap artefak lolos pemeriksaan teman sebelum lanjut ke tahap berikutnya.
          </p>
        </div>

        <Button
          className="rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 shadow-md"
          onClick={() => setShowNewHandoff((v) => !v)}
        >
          <Plus className="h-4 w-4" />
          Kirim Handoff Baru
        </Button>
      </div>

      {showNewHandoff && (
        <Card className="rounded-3xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50/60">
          <CardHeader>
            <CardTitle className="text-lg">Formulir Kirim Handoff</CardTitle>
            <CardDescription>
              Serahkan hasil berkas (mis. `receptor.pdbqt`, grid box, atau output docking) ke
              rekan tim tujuan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateHandoff} className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Kode Estafet</label>
                <Input
                  className="rounded-xl bg-white"
                  value={hfCode}
                  onChange={(e) => setHfCode(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Penerima Handoff</label>
                <select
                  value={hfTo}
                  onChange={(e) => setHfTo(e.target.value as MemberId)}
                  className="h-9 w-full rounded-xl border border-input bg-white px-3 text-sm"
                >
                  {members
                    .filter((m) => m.id !== activeMemberId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.roleCode} — {m.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Judul Handoff</label>
                <Input
                  className="rounded-xl bg-white"
                  value={hfTitle}
                  onChange={(e) => setHfTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Tugas Terkait</label>
                <select
                  value={hfTaskId}
                  onChange={(e) => setHfTaskId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-input bg-white px-3 text-sm"
                >
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-bold text-slate-700">Ringkasan Artefak</label>
                <Input
                  className="rounded-xl bg-white"
                  value={hfSummary}
                  onChange={(e) => setHfSummary(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-bold text-slate-700">
                  Checklist Verifikasi (satu poin per baris)
                </label>
                <textarea
                  rows={3}
                  value={hfChecks}
                  onChange={(e) => setHfChecks(e.target.value)}
                  className="w-full rounded-xl border border-input bg-white p-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => setShowNewHandoff(false)}
                >
                  Batal
                </Button>
                <Button type="submit" className="rounded-xl">
                  <Send className="h-4 w-4" />
                  Kirim Sekarang
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {reviewError && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{reviewError}</span>
        </div>
      )}

      <Tabs defaultValue="review" className="w-full">
        <TabsList className="rounded-2xl bg-white p-1.5 border shadow-sm">
          <TabsTrigger value="review" className="gap-2 rounded-xl">
            <ShieldCheck className="h-4 w-4" />
            Antrean Review ({waitingReviewTasks.length})
          </TabsTrigger>
          <TabsTrigger value="handoff" className="gap-2 rounded-xl">
            <GitPullRequestArrow className="h-4 w-4" />
            Daftar Handoff ({handoffs.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="review" className="space-y-3">
          {waitingReviewTasks.length === 0 ? (
            <Card className="rounded-3xl">
              <CardContent className="py-10 text-center text-sm text-slate-500">
                Belum ada tugas berstatus <strong>Menunggu review</strong>. Pindahkan tugas ke
                kolom <em>Menunggu review</em> di halaman Tugas untuk mulai meninjau!
              </CardContent>
            </Card>
          ) : (
            waitingReviewTasks.map((task) => {
              const reviewers = getDesignatedReviewers(task, members);
              const canApprove = canMemberApproveTask(task, activeMemberId, members);
              return (
                <Card key={task.id} className="rounded-3xl border-2 border-amber-200 bg-amber-50/30">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <MemberMascot memberId={task.laneOwner} size={42} />
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant="default" className="font-mono">
                              {task.code}
                            </Badge>
                            <h3 className="font-extrabold text-slate-900">{task.title}</h3>
                          </div>
                          <p className="text-xs text-slate-600">
                            Output: {task.expectedOutput}
                          </p>
                        </div>
                      </div>
                      <Badge variant="warning">
                        Peninjau Wajib (K):{' '}
                        {reviewers
                          .map((id) => members.find((m) => m.id === id)?.name)
                          .join(' / ')}
                      </Badge>
                    </div>

                    {!canApprove.allowed ? (
                      <p className="rounded-xl bg-white px-3 py-2 text-xs font-medium text-amber-800 border border-amber-200">
                        {canApprove.reason}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          className="rounded-xl bg-white"
                          value={reviewNoteMap[task.id] || ''}
                          onChange={(e) =>
                            setReviewNoteMap((m) => ({ ...m, [task.id]: e.target.value }))
                          }
                          placeholder="Tambahkan catatan tinjauan..."
                        />
                        <Button
                          className="rounded-xl bg-emerald-600 hover:bg-emerald-700"
                          onClick={() => void handleReviewAction(task.id, 'Disetujui')}
                        >
                          <ThumbsUp className="h-4 w-4" />
                          Setujui
                        </Button>
                        <Button
                          variant="outline"
                          className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50"
                          onClick={() => void handleReviewAction(task.id, 'Perlu Revisi')}
                        >
                          <ThumbsDown className="h-4 w-4" />
                          Revisi
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="handoff" className="space-y-3">
          {handoffs.length === 0 ? (
            <Card className="rounded-3xl">
              <CardContent className="py-10 text-center text-sm text-slate-500">
                Belum ada riwayat handoff. Klik <strong>Kirim Handoff Baru</strong> di kanan atas
                untuk menyerahkan artefak ke anggota tim!
              </CardContent>
            </Card>
          ) : (
            handoffs.map((hf) => {
              const fromMember = members.find((m) => m.id === hf.fromMemberId);
              const toMember = members.find((m) => m.id === hf.toMemberId);
              return (
                <Card key={hf.id} className="rounded-3xl">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <MemberMascot memberId={hf.fromMemberId} size={38} />
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                        <MemberMascot memberId={hf.toMemberId} size={38} />
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant="violet">{hf.code}</Badge>
                            <h3 className="font-extrabold text-slate-900">{hf.title}</h3>
                          </div>
                          <p className="text-xs text-slate-500">
                            {fromMember?.name} → {toMember?.name} · {formatDateTimeId(hf.createdAt)}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          hf.status === 'Diterima'
                            ? 'success'
                            : hf.status === 'Ditolak'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {hf.status}
                      </Badge>
                    </div>

                    <p className="text-xs text-slate-700">{hf.summary}</p>

                    <div className="space-y-1.5">
                      {hf.verificationChecklist.map((chk) => (
                        <label
                          key={chk.id}
                          className="flex cursor-pointer items-center gap-2 rounded-xl border bg-slate-50/70 px-3 py-1.5 text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={chk.done}
                            onChange={() => void toggleHandoffChecklist(hf.id, chk.id)}
                            className="h-4 w-4 accent-teal-600"
                          />
                          <span className={chk.done ? 'line-through text-slate-400' : ''}>
                            {chk.text}
                          </span>
                          {chk.done && <CheckCircle2 className="ml-auto h-3.5 w-3.5 text-emerald-500" />}
                        </label>
                      ))}
                    </div>

                    {hf.status === 'Menunggu' && (
                      <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                        <Input
                          className="rounded-xl"
                          value={handoffNotes[hf.id] || ''}
                          onChange={(e) =>
                            setHandoffNotes((prev) => ({ ...prev, [hf.id]: e.target.value }))
                          }
                          placeholder="Catatan penerima handoff..."
                        />
                        <Button
                          className="rounded-xl bg-emerald-600 hover:bg-emerald-700"
                          onClick={() =>
                            void decideHandoff(hf.id, 'Diterima', handoffNotes[hf.id] || '')
                          }
                        >
                          Terima Handoff
                        </Button>
                        <Button
                          variant="outline"
                          className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50"
                          onClick={() =>
                            void decideHandoff(hf.id, 'Ditolak', handoffNotes[hf.id] || '')
                          }
                        >
                          Tolak / Lengkapi Dulu
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}
