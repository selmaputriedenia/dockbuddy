import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Save,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { COLLECTION_FILES } from '@/config/driveStructure';
import type { Member } from '@/domain/types';
import { formatDateTimeId } from '@/lib/utils';
import {
  exportCollectionsToZip,
  importCollectionsFromZip,
  triggerBlobDownload,
} from '@/services/backupZip';
import { useProjectStore } from '@/stores/useProjectStore';

export function SettingsPage() {
  const {
    collections,
    activeMemberId,
    isDemoProject,
    lastSyncedAt,
    syncNow,
    compactOwnerLogs,
    updateMembersAndShare,
    importAllCollections,
    triggerDemoConflictSimulation,
  } = useProjectStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [draftMembers, setDraftMembers] = useState<Member[]>(
    () => collections?.['members.json'].data ?? [],
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!collections) return null;
  const project = collections['project.json'].data;
  const activeMember = collections['members.json'].data.find((m) => m.id === activeMemberId);

  const handleCompactLogs = async () => {
    setBusy(true);
    setStatusNotice(null);
    setErrorNotice(null);
    try {
      const compacted = await compactOwnerLogs();
      setStatusNotice(
        compacted > 0
          ? `Pemadatan selesai: ${compacted} file log/notifikasi/review digabung menjadi ringkasan padat.`
          : 'Belum ada file append-only yang perlu dipadatkan.',
      );
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Gagal memadatkan log.');
    } finally {
      setBusy(false);
    }
  };

  const handleMemberChange = (id: Member['id'], field: 'name' | 'email', value: string) => {
    setDraftMembers((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, [field]: value, updatedAt: new Date().toISOString() } : m,
      ),
    );
  };

  const handleOwnerChange = (id: Member['id']) => {
    setDraftMembers((prev) =>
      prev.map((member) => ({
        ...member,
        isOwner: member.id === id,
        updatedAt: new Date().toISOString(),
      })),
    );
  };

  const handleSaveMembers = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusNotice(null);
    setErrorNotice(null);
    try {
      const ownerId = draftMembers.find((member) => member.isOwner)?.id ?? 'a1';
      const normalizedMembers = draftMembers.map((member) => ({
        ...member,
        isOwner: member.id === ownerId,
      }));
      const shareWarnings = await updateMembersAndShare(normalizedMembers);
      setDraftMembers(normalizedMembers);
      setStatusNotice(
        shareWarnings.length > 0
          ? `Data anggota tersimpan, namun ada catatan izin Drive: ${shareWarnings.join('; ')}`
          : 'Data anggota tim berhasil diperbarui dan dibagikan!',
      );
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Gagal memperbarui anggota.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportZip = async () => {
    setBusy(true);
    setStatusNotice(null);
    setErrorNotice(null);
    try {
      const blob = await exportCollectionsToZip(collections, project.rootFolderName);
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      triggerBlobDownload(blob, `dockbuddy-cadangan-${stamp}.zip`);
      setStatusNotice('Cadangan seluruh 18 file JSON berhasil diunduh sebagai ZIP.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Gagal mengekspor ZIP.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusNotice(null);
    setErrorNotice(null);
    try {
      const imported = await importCollectionsFromZip(file);
      await importAllCollections(imported);
      setDraftMembers(imported['members.json'].data);
      setStatusNotice('Cadangan ZIP tervalidasi Zod dan berhasil dipulihkan ke workspace!');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Gagal mengimpor file ZIP.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Pengaturan Tim, Sinkronisasi &amp; Cadangan
        </h2>
        <p className="text-sm text-slate-600">
          Ganti nama/email anggota tim, cek kesehatan 18 berkas JSON di Drive, dan simpan cadangan
          ZIP.
        </p>
      </div>

      {statusNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Form Ganti Anggota */}
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5 text-teal-600" />
              Kelola &amp; Ganti Anggota Tim
            </CardTitle>
            <CardDescription>
              Ubah nama/email anggota dan pilih pemilik workspace. Pemilik aplikasi bisa berbeda
              dari pemilik folder Google Drive.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveMembers} className="space-y-4">
              <div className="space-y-1.5 rounded-2xl border border-teal-200 bg-teal-50/70 p-3.5">
                <label htmlFor="settings-owner" className="text-xs font-bold text-teal-950">
                  Pemilik Workspace
                </label>
                <select
                  id="settings-owner"
                  value={draftMembers.find((member) => member.isOwner)?.id ?? 'a1'}
                  onChange={(e) => handleOwnerChange(e.target.value as Member['id'])}
                  disabled={busy}
                  className="h-10 w-full rounded-xl border border-teal-200 bg-white px-3 text-sm text-slate-800 disabled:opacity-50"
                >
                  {draftMembers.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.roleCode} · {member.name}
                    </option>
                  ))}
                </select>
              </div>

              {draftMembers.map((member) => {
                const boxColor =
                  member.colorToken === 'sky'
                    ? 'border-sky-200 bg-sky-50/70'
                    : member.colorToken === 'violet'
                      ? 'border-violet-200 bg-violet-50/70'
                      : 'border-emerald-200 bg-emerald-50/70';

                return (
                  <div key={member.id} className={`rounded-2xl border p-3.5 space-y-2 ${boxColor}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">
                        {member.roleCode} · {member.focusArea}
                      </span>
                      {member.isOwner && <Badge variant="info">Pemilik</Badge>}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        className="rounded-xl bg-white"
                        value={member.name}
                        onChange={(e) => handleMemberChange(member.id, 'name', e.target.value)}
                        placeholder="Nama anggota"
                        required
                      />
                      <Input
                        className="rounded-xl bg-white"
                        type="email"
                        value={member.email}
                        onChange={(e) => handleMemberChange(member.id, 'email', e.target.value)}
                        placeholder="email@gmail.com"
                      />
                    </div>
                  </div>
                );
              })}

              <Button type="submit" disabled={busy} className="w-full rounded-2xl">
                <Save className="h-4 w-4" />
                Simpan Perubahan Anggota
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Cadangan ZIP & Sinkronisasi */}
        <div className="space-y-6">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Download className="h-5 w-5 text-teal-600" />
                Ekspor &amp; Impor Cadangan (ZIP)
              </CardTitle>
              <CardDescription>
                Unduh seluruh 18 file JSON dalam satu arsip ZIP, atau pulihkan dari cadangan dengan
                validasi skema Zod otomatis.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button
                type="button"
                onClick={handleExportZip}
                disabled={busy}
                className="rounded-2xl"
              >
                <Download className="h-4 w-4" />
                Ekspor Cadangan (.zip)
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                className="rounded-2xl"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                Impor Cadangan (.zip)
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip"
                className="hidden"
                onChange={handleImportZip}
              />
            </CardContent>
          </Card>

          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <RefreshCw className="h-5 w-5 text-teal-600" />
                Sinkronisasi &amp; Uji Konflik
              </CardTitle>
              <CardDescription>
                Polling Drive otomatis berjalan setiap 20 detik. Terakhir sinkron:{' '}
                <strong>{formatDateTimeId(lastSyncedAt)}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                className="rounded-2xl"
                onClick={() => void syncNow()}
                disabled={isDemoProject}
              >
                <RefreshCw className="h-4 w-4" />
                Sinkronkan Sekarang
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-2xl border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
                onClick={triggerDemoConflictSimulation}
              >
                <Sparkles className="h-4 w-4 text-amber-600" />
                Simulasi Dialog Konflik
              </Button>
              {activeMember?.isOwner && (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-2xl border-violet-200 bg-violet-50 text-violet-900 hover:bg-violet-100"
                  onClick={() => void handleCompactLogs()}
                  disabled={busy || isDemoProject}
                >
                  Padatkan Log Append-Only
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Ringkasan 18 File JSON */}
      <Card className="rounded-3xl">
        <CardHeader>
          <CardTitle className="text-base">Status 18 Koleksi JSON (`_dockbuddy_data`)</CardTitle>
          <CardDescription>
            Setiap koleksi memiliki nomor revisi terpisah untuk mencegah konflik antar anggota.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
          {COLLECTION_FILES.map((fileName) => {
            const env = collections[fileName];
            const countLabel = Array.isArray(env.data) ? `${env.data.length} item` : 'Objek tunggal';
            return (
              <div
                key={fileName}
                className="flex items-center justify-between rounded-2xl border bg-slate-50/70 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono font-bold text-slate-800">{fileName}</p>
                  <p className="text-[11px] text-slate-500">{countLabel}</p>
                </div>
                <Badge variant="default" className="shrink-0">
                  rev #{env.revision}
                </Badge>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </motion.div>
  );
}
