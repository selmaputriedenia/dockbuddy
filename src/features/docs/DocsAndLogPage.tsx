import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  BookText,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  History,
  Loader2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { MemberMascot } from '@/components/visual/Mascots';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { DocIndexItem, LogEntry } from '@/domain/types';
import { formatDateTimeId } from '@/lib/utils';
import { createGoogleDocWithTemplate, fetchGoogleDocSummary } from '@/services/docsApi';
import { useProjectStore } from '@/stores/useProjectStore';

export function DocsAndLogPage() {
  const { collections, activeMemberId, isDemoProject, saveCollection } = useProjectStore();

  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocIndexItem['category']>('Notulen');
  const [docTaskId, setDocTaskId] = useState('');

  const [logTitle, setLogTitle] = useState('');
  const [logRationale, setLogRationale] = useState('');
  const [logTaskId, setLogTaskId] = useState('');
  const [logFilter, setLogFilter] = useState<'Semua' | LogEntry['type']>('Semua');

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!collections) return null;

  const project = collections['project.json'].data;
  const docs = collections['docs_index.json'].data;
  const logs = collections['log.json'].data;
  const tasks = collections['tasks.json'].data;
  const members = collections['members.json'].data;

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    setBusy(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const now = new Date().toISOString();
      const targetFolderKey =
        docCategory === 'Draft Laporan'
          ? '07_laporan'
          : docCategory === 'Catatan Analisis'
            ? '06_analisis'
            : '01_literatur';

      let created: { googleDocId: string; webViewLink: string; summary: string };

      if (isDemoProject) {
        created = {
          googleDocId: `demo-doc-${Date.now()}`,
          webViewLink: 'https://docs.google.com/document/u/0/',
          summary: `Template ${docCategory} dibuat di Mode Pratinjau untuk "${docTitle.trim()}".`,
        };
      } else {
        created = await createGoogleDocWithTemplate({
          title: docTitle.trim(),
          category: docCategory,
          targetFolderId: project.subfolderIds[targetFolderKey] || project.rootFolderId,
          projectTitle: project.title,
        });
      }

      const newDoc: DocIndexItem = {
        id: `doc-${Date.now()}`,
        revision: 1,
        updatedBy: activeMemberId,
        googleDocId: created.googleDocId,
        title: docTitle.trim(),
        category: docCategory,
        linkedTaskId: docTaskId || null,
        webViewLink: created.webViewLink,
        lastSyncedSummary: created.summary,
        createdBy: activeMemberId,
        updatedAt: now,
      };

      await saveCollection('docs_index.json', [newDoc, ...docs]);
      setDocTitle('');
      setNotice(`Google Doc "${newDoc.title}" berhasil dibuat dengan template ${docCategory}!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat Google Doc.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshDocSummary = async (docItem: DocIndexItem) => {
    if (isDemoProject || docItem.googleDocId.startsWith('demo-')) {
      setNotice('Ringkasan dokumen demo sudah paling baru.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const summary = await fetchGoogleDocSummary(docItem.googleDocId);
      const updated = docs.map((d) =>
        d.id === docItem.id
          ? { ...d, lastSyncedSummary: summary, updatedAt: new Date().toISOString() }
          : d,
      );
      await saveCollection('docs_index.json', updated);
      setNotice(`Ringkasan "${docItem.title}" berhasil diperbarui dari Google Docs!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca isi Google Doc.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDecisionLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTitle.trim() || !logRationale.trim()) return;
    const now = new Date().toISOString();
    const newEntry: LogEntry = {
      id: `log-${Date.now()}`,
      type: 'Keputusan Ilmiah',
      title: logTitle.trim(),
      rationale: logRationale.trim(),
      impactedTaskIds: logTaskId ? [logTaskId] : [],
      actorId: activeMemberId,
      createdAt: now,
      updatedAt: now,
    };
    await saveCollection('log.json', [newEntry, ...logs]);
    setLogTitle('');
    setLogRationale('');
    setNotice('Keputusan ilmiah berhasil dicatat ke Log!');
  };

  const filteredLogs =
    logFilter === 'Semua' ? logs : logs.filter((l) => l.type === logFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Catatan Google Docs &amp; Log Keputusan Ilmiah
        </h2>
        <p className="text-sm text-slate-600">
          Buat dokumen kolaboratif langsung via Google Docs API v1 dan catat alasan di balik
          keputusan ilmiah tim.
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <Tabs defaultValue="docs" className="w-full">
        <TabsList className="rounded-2xl bg-white p-1.5 border shadow-sm">
          <TabsTrigger value="docs" className="gap-2 rounded-xl">
            <BookText className="h-4 w-4" />
            Google Docs ({docs.length})
          </TabsTrigger>
          <TabsTrigger value="log" className="gap-2 rounded-xl">
            <History className="h-4 w-4" />
            Log Keputusan ({logs.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB GOOGLE DOCS */}
        <TabsContent value="docs" className="space-y-5">
          <Card className="rounded-3xl border-2 border-rose-200 bg-gradient-to-r from-rose-50/70 via-white to-pink-50/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FilePlus2 className="h-4 w-4 text-rose-600" />
                Buat Google Doc Baru dengan Template
              </CardTitle>
              <CardDescription>
                Dokumen otomatis terisi struktur template sesuai kategori dan masuk ke folder
                proyek Anda.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateDoc} className="grid gap-3 md:grid-cols-4">
                <Input
                  className="rounded-xl bg-white md:col-span-2"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Judul dokumen (mis. Protokol Pemilihan Rantai 1DXX)"
                  required
                />
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as DocIndexItem['category'])}
                  className="h-9 rounded-xl border border-input bg-white px-3 text-xs"
                >
                  <option value="Notulen">Notulen</option>
                  <option value="Protokol">Protokol</option>
                  <option value="Catatan Analisis">Catatan Analisis</option>
                  <option value="Draft Laporan">Draft Laporan</option>
                </select>
                <select
                  value={docTaskId}
                  onChange={(e) => setDocTaskId(e.target.value)}
                  className="h-9 rounded-xl border border-input bg-white px-3 text-xs"
                >
                  <option value="">Tautkan tugas (opsional)</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.title}
                    </option>
                  ))}
                </select>
                <Button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 md:col-span-4 sm:w-fit"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FilePlus2 className="h-4 w-4" />
                  )}
                  Buat Google Doc
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {docs.length === 0 ? (
              <Card className="rounded-3xl md:col-span-2">
                <CardContent className="py-10 text-center text-xs text-slate-400">
                  Belum ada Google Docs yang dibuat dari DockBuddy.
                </CardContent>
              </Card>
            ) : (
              docs.map((doc) => {
                const author = members.find((m) => m.id === doc.createdBy);
                const linkedTask = tasks.find((t) => t.id === doc.linkedTaskId);
                return (
                  <Card key={doc.id} className="rounded-3xl">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="violet">{doc.category}</Badge>
                        {linkedTask && (
                          <Badge variant="info" className="font-mono text-[10px]">
                            {linkedTask.code}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="pt-1 text-base">{doc.title}</CardTitle>
                      <CardDescription className="text-xs">
                        Dibuat oleh {author?.name || doc.createdBy} · {formatDateTimeId(doc.updatedAt)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="rounded-2xl bg-slate-50 p-3 text-xs text-slate-600 leading-relaxed">
                        {doc.lastSyncedSummary || 'Belum ada ringkasan isi.'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" className="rounded-xl">
                          <a href={doc.webViewLink} target="_blank" rel="noreferrer">
                            <ExternalLink className="h-3.5 w-3.5" />
                            Buka di Google Docs
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl"
                          disabled={busy}
                          onClick={() => void handleRefreshDocSummary(doc)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Baca Ringkasan Terbaru
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* TAB LOG KEPUTUSAN */}
        <TabsContent value="log" className="space-y-5">
          <Card className="rounded-3xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50/60 via-white to-sky-50/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-indigo-600" />
                Catat Keputusan Ilmiah Baru
              </CardTitle>
              <CardDescription>
                Misalnya: alasan memilih rantai A pada PDB 1DXX, alasan eliminasi ligan tertentu, atau
                penentuan ukuran grid box.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddDecisionLog} className="space-y-3">
                <div className="grid gap-3 md:grid-cols-3">
                  <Input
                    className="rounded-xl bg-white md:col-span-2"
                    value={logTitle}
                    onChange={(e) => setLogTitle(e.target.value)}
                    placeholder="Judul keputusan (mis. Pemilihan Rantai A pada 1DXX)"
                    required
                  />
                  <select
                    value={logTaskId}
                    onChange={(e) => setLogTaskId(e.target.value)}
                    className="h-9 rounded-xl border border-input bg-white px-3 text-xs"
                  >
                    <option value="">Tugas terdampak (opsional)</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} — {t.title}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={logRationale}
                  onChange={(e) => setLogRationale(e.target.value)}
                  placeholder="Rasional / alasan ilmiah keputusan ini..."
                  className="w-full rounded-xl border border-input bg-white p-2.5 text-sm"
                  required
                />
                <Button type="submit" className="rounded-xl">
                  Simpan ke Log Keputusan
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            {(['Semua', 'Keputusan Ilmiah', 'Review', 'Handoff', 'Sistem'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setLogFilter(type)}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                  logFilter === type
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white border text-slate-600 hover:bg-indigo-50'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredLogs.map((entry) => {
              const actor = members.find((m) => m.id === entry.actorId);
              return (
                <Card key={entry.id} className="rounded-2xl">
                  <CardContent className="flex items-start gap-3 p-4">
                    <MemberMascot memberId={entry.actorId} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              entry.type === 'Keputusan Ilmiah'
                                ? 'info'
                                : entry.type === 'Review'
                                  ? 'warning'
                                  : entry.type === 'Handoff'
                                    ? 'violet'
                                    : 'secondary'
                            }
                          >
                            {entry.type}
                          </Badge>
                          <p className="text-sm font-extrabold text-slate-900">{entry.title}</p>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {actor?.name} · {formatDateTimeId(entry.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{entry.rationale}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}
