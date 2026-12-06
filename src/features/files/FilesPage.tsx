import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { DATA_FOLDER_NAME, PROJECT_SUBFOLDERS } from '@/config/driveStructure';
import type { FileIndexItem } from '@/domain/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn, formatDateTimeId } from '@/lib/utils';
import {
  listFolderChildren,
  trashDriveFile,
  uploadFileToDriveFolder,
  type DriveFileMeta,
} from '@/services/driveApi';
import { useProjectStore } from '@/stores/useProjectStore';
import { mergeDriveFileIndex, type DiscoveredDriveFile } from './fileSync';

interface ProjectFolder {
  key: string;
  label: string;
  id: string;
  description?: string;
}

function mapProjectFolders(children: DriveFileMeta[]): ProjectFolder[] {
  const folders = children.filter(
    (child) =>
      child.mimeType === 'application/vnd.google-apps.folder' &&
      child.name !== DATA_FOLDER_NAME,
  );
  const knownFolders = PROJECT_SUBFOLDERS.flatMap((known) => {
    const folder = folders.find((child) => child.name === known.label);
    return folder
      ? [{ key: known.key, label: known.label, id: folder.id, description: known.description }]
      : [];
  });
  const knownNames = new Set<string>(PROJECT_SUBFOLDERS.map((folder) => folder.label));
  const additionalFolders = folders
    .filter((folder) => !knownNames.has(folder.name))
    .map((folder) => ({
      key: folder.name,
      label: folder.name,
      id: folder.id,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return [...knownFolders, ...additionalFolders];
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FilesPage() {
  const { collections, activeMemberId, isDemoProject, saveCollection } = useProjectStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeFolder, setActiveFolder] = useState('01_literatur');
  const [driveFolders, setDriveFolders] = useState<ProjectFolder[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaskToLink, setSelectedTaskToLink] = useState<string>('');
  const [noteInput, setNoteInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const project = collections?.['project.json'].data;

  useEffect(() => {
    if (!project) return;
    if (isDemoProject) {
      setDriveFolders(
        PROJECT_SUBFOLDERS.map((folder) => ({
          key: folder.key,
          label: folder.label,
          id: project.subfolderIds[folder.key],
          description: folder.description,
        })),
      );
      return;
    }

    let active = true;
    void listFolderChildren(project.rootFolderId)
      .then((children) => {
        if (!active) return;
        const folders = mapProjectFolders(children);
        setDriveFolders(folders);
        setActiveFolder((current) =>
          folders.some((folder) => folder.key === current) ? current : folders[0]?.key || '',
        );
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca folder proyek di Drive.');
        }
      });

    return () => {
      active = false;
    };
  }, [project?.rootFolderId, isDemoProject]);

  if (!collections || !project) return null;

  const files = collections['files_index.json'].data;
  const tasks = collections['tasks.json'].data;
  const members = collections['members.json'].data;

  const folderFiles = files.filter(
    (f) =>
      f.folderKey === activeFolder &&
      (f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.notes.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;
    setBusy(true);
    setNotice(null);
    setErrorMsg(null);

    try {
      const targetFolder = driveFolders.find((folder) => folder.key === activeFolder);
      if (!isDemoProject && !targetFolder) {
        throw new Error('Folder tujuan tidak ditemukan di dalam folder proyek.');
      }
      const targetFolderId = targetFolder?.id || project.subfolderIds['01_literatur'];
      const now = new Date().toISOString();
      const addedItems: FileIndexItem[] = [];

      for (const file of Array.from(picked)) {
        if (isDemoProject) {
          const blobUrl = URL.createObjectURL(file);
          addedItems.push({
            id: `file-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
            revision: 1,
            updatedBy: activeMemberId,
            driveFileId: `demo-file-${Date.now()}-${file.name}`,
            name: file.name,
            folderKey: activeFolder,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            linkedTaskIds: selectedTaskToLink ? [selectedTaskToLink] : [],
            tags: [activeFolder],
            uploadedBy: activeMemberId,
            webViewLink: blobUrl,
            notes: noteInput.trim(),
            updatedAt: now,
          });
        } else {
          const uploaded = await uploadFileToDriveFolder(targetFolderId, file);
          addedItems.push({
            id: `file-${uploaded.id}`,
            revision: 1,
            updatedBy: activeMemberId,
            driveFileId: uploaded.id,
            name: uploaded.name,
            folderKey: activeFolder,
            mimeType: uploaded.mimeType,
            sizeBytes: Number(uploaded.size || file.size || 0),
            linkedTaskIds: selectedTaskToLink ? [selectedTaskToLink] : [],
            tags: [activeFolder],
            uploadedBy: activeMemberId,
            webViewLink:
              uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
            notes: noteInput.trim(),
            updatedAt: uploaded.modifiedTime || now,
          });
        }
      }

      const nextFiles = [...addedItems, ...files];
      await saveCollection('files_index.json', nextFiles);

      if (selectedTaskToLink) {
        const addedDriveIds = addedItems.map((i) => i.driveFileId);
        const updatedTasks = tasks.map((t) =>
          t.id === selectedTaskToLink
            ? {
                ...t,
                driveFileIds: Array.from(new Set([...t.driveFileIds, ...addedDriveIds])),
                updatedAt: now,
              }
            : t,
        );
        await saveCollection('tasks.json', updatedTasks);
      }

      setNoteInput('');
      setNotice(`${addedItems.length} berkas berhasil diunggah ke ${activeFolder}!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleSyncFromDrive = async () => {
    if (isDemoProject) {
      setNotice('Di Mode Pratinjau, indeks berkas tersimpan langsung secara lokal.');
      return;
    }
    setBusy(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const now = new Date().toISOString();
      const rootChildren = await listFolderChildren(project.rootFolderId);
      const folders = mapProjectFolders(rootChildren);
      const discoveredFiles = (
        await Promise.all(
          folders.map(async (folder) =>
            (await listFolderChildren(folder.id))
              .filter((child) => child.mimeType !== 'application/vnd.google-apps.folder')
              .map((child): DiscoveredDriveFile => ({ ...child, folderKey: folder.key })),
          ),
        )
      ).flat();
      const merged = mergeDriveFileIndex(files, discoveredFiles, activeMemberId, now);
      setDriveFolders(folders);
      setActiveFolder((current) =>
        folders.some((folder) => folder.key === current) ? current : folders[0]?.key || '',
      );

      if (merged.addedCount > 0 || merged.updatedCount > 0) {
        await saveCollection('files_index.json', merged.items);
      }
      setNotice(
        `Sinkronisasi selesai dari ${folders.length} folder: ${merged.addedCount} berkas baru, ${merged.updatedCount} berkas diperbarui.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyinkronkan isi folder Drive.');
    } finally {
      setBusy(false);
    }
  };

  const handleLinkTask = async (fileItem: FileIndexItem, taskId: string) => {
    if (!taskId) return;
    const now = new Date().toISOString();
    const nextFiles = files.map((f) =>
      f.id === fileItem.id
        ? {
            ...f,
            linkedTaskIds: Array.from(new Set([...f.linkedTaskIds, taskId])),
            updatedAt: now,
          }
        : f,
    );
    await saveCollection('files_index.json', nextFiles);

    const nextTasks = tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            driveFileIds: Array.from(new Set([...t.driveFileIds, fileItem.driveFileId])),
            updatedAt: now,
          }
        : t,
    );
    await saveCollection('tasks.json', nextTasks);
    setNotice(`Berkas "${fileItem.name}" berhasil ditautkan ke tugas.`);
  };

  const handleRemoveFile = async (fileItem: FileIndexItem) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      if (!isDemoProject && !fileItem.driveFileId.startsWith('demo-')) {
        await trashDriveFile(fileItem.driveFileId);
      }
      const nextFiles = files.filter((f) => f.id !== fileItem.id);
      await saveCollection('files_index.json', nextFiles);
      setNotice(`Berkas "${fileItem.name}" dihapus dari daftar.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus berkas.');
    } finally {
      setBusy(false);
    }
  };

  const currentFolderMeta = driveFolders.find((folder) => folder.key === activeFolder);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            File Manager Google Drive
          </h2>
          <p className="text-sm text-slate-600">
            Unggah berkas `.pdb`, `.pdbqt`, log Vina, gambar render, dan tautkan ke tugas proyek.
          </p>
        </div>

        <Button
          variant="outline"
          className="rounded-2xl bg-white"
          onClick={() => void handleSyncFromDrive()}
          disabled={busy}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Sinkronkan Indeks Drive
        </Button>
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

      {/* Project folder pills */}
      <div className="flex flex-wrap gap-2">
        {driveFolders.map((folder) => {
          const count = files.filter((f) => f.folderKey === folder.key).length;
          const active = activeFolder === folder.key;
          return (
            <button
              key={folder.key}
              type="button"
              onClick={() => setActiveFolder(folder.key)}
              className={cn(
                'flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all',
                active
                  ? 'border-amber-400 bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-md'
                  : 'bg-white text-slate-700 hover:bg-amber-50',
              )}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="font-mono">{folder.label}</span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px]',
                  active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600',
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Upload Box */}
      <Card className="rounded-3xl border-2 border-amber-200 bg-gradient-to-r from-amber-50/70 via-white to-orange-50/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Upload className="h-4 w-4 text-orange-600" />
            Unggah ke <span className="font-mono text-orange-700">{activeFolder}</span>
          </CardTitle>
          <CardDescription>{currentFolderMeta?.description}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <Input
            className="rounded-xl bg-white"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Catatan singkat berkas (opsional)..."
          />
          <select
            value={selectedTaskToLink}
            onChange={(e) => setSelectedTaskToLink(e.target.value)}
            className="h-9 rounded-xl border border-input bg-white px-3 text-xs"
          >
            <option value="">Tautkan ke tugas (opsional)...</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code} — {t.title}
              </option>
            ))}
          </select>
          <Button
            type="button"
            disabled={busy}
            className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
            onClick={() => fileInputRef.current?.click()}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Pilih &amp; Unggah Berkas
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleUploadFiles}
          />
        </CardContent>
      </Card>

      {/* File List */}
      <Card className="rounded-3xl">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">
              Daftar Berkas di <span className="font-mono">{activeFolder}</span>
            </CardTitle>
            <CardDescription>{folderFiles.length} berkas terindeks</CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="rounded-2xl pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama berkas..."
            />
          </div>
        </CardHeader>
        <CardContent>
          {folderFiles.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
              Belum ada berkas di folder <strong>{activeFolder}</strong>. Unggah berkas atau klik{' '}
              <em>Sinkronkan Indeks Drive</em>.
            </div>
          ) : (
            <div className="space-y-2.5">
              {folderFiles.map((item) => {
                const uploader = members.find((m) => m.id === item.uploadedBy);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border bg-slate-50/70 p-3.5 md:flex-row md:items-center"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm font-extrabold text-slate-900">
                          {item.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span>{formatBytes(item.sizeBytes)}</span>
                          <span>·</span>
                          <span>Oleh {uploader?.name || item.uploadedBy}</span>
                          <span>·</span>
                          <span>{formatDateTimeId(item.updatedAt)}</span>
                        </div>
                        {item.notes && (
                          <p className="text-xs text-slate-600">{item.notes}</p>
                        )}
                        {item.linkedTaskIds.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {item.linkedTaskIds.map((tid) => {
                              const t = tasks.find((tk) => tk.id === tid);
                              return (
                                <Badge key={tid} variant="info" className="text-[10px]">
                                  <Link2 className="mr-1 h-2.5 w-2.5" />
                                  {t ? `${t.code} ${t.title.slice(0, 22)}…` : tid}
                                </Badge>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            void handleLinkTask(item, e.target.value);
                            e.target.value = '';
                          }
                        }}
                        className="h-8 rounded-xl border bg-white px-2 text-xs"
                      >
                        <option value="">+ Tautkan Tugas</option>
                        {tasks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.code} — {t.title.slice(0, 24)}
                          </option>
                        ))}
                      </select>

                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="rounded-xl bg-white"
                      >
                        <a href={item.webViewLink} target="_blank" rel="noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                          Buka
                        </a>
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        className="rounded-xl text-rose-600 hover:bg-rose-50"
                        onClick={() => void handleRemoveFile(item)}
                        title="Hapus berkas"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
