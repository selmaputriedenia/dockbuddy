import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  FolderGit2,
  FolderPlus,
  FolderSearch,
  HardDrive,
  Link2,
  Loader2,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { DockyMascot, MemberMascot, SparkleStars } from '@/components/visual/Mascots';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DEFAULT_ROOT_FOLDER_NAME, PROJECT_SUBFOLDERS } from '@/config/driveStructure';
import { hasGoogleOAuthConfigured, hasGooglePickerApiKeyConfigured } from '@/config/env';
import type { MemberId } from '@/domain/types';
import { pickDriveFolder } from '@/services/pickerApi';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProjectStore } from '@/stores/useProjectStore';

export function OnboardingScreen() {
  const { session, isDemoMode, isAuthenticating, authError, signIn, signInDemo, signOut } =
    useAuthStore();
  const {
    status: projectStatus,
    errorMessage: projectError,
    lastSavedFolderId,
    createDriveProject,
    joinDriveProject,
    createDemoProject,
  } = useProjectStore();

  const [rootFolderName, setRootFolderName] = useState(DEFAULT_ROOT_FOLDER_NAME);
  const [member1Name, setMember1Name] = useState('Anggota 1');
  const [member1Email, setMember1Email] = useState('');
  const [ownerMemberId, setOwnerMemberId] = useState<MemberId>('a1');
  const [member2Name, setMember2Name] = useState('Anggota 2');
  const [member2Email, setMember2Email] = useState('');
  const [member3Name, setMember3Name] = useState('Anggota 3');
  const [member3Email, setMember3Email] = useState('');
  const [folderLinkInput, setFolderLinkInput] = useState(lastSavedFolderId || '');
  const [pickerError, setPickerError] = useState<string | null>(null);

  useEffect(() => {
    if (lastSavedFolderId && !folderLinkInput) {
      setFolderLinkInput(lastSavedFolderId);
    }
  }, [lastSavedFolderId, folderLinkInput]);

  const oauthConfigured = hasGoogleOAuthConfigured();
  const pickerConfigured = hasGooglePickerApiKeyConfigured();
  const isBusy = projectStatus === 'loading';
  const isFileOrigin = window.location.protocol === 'file:';
  const canUseGoogleOAuth = oauthConfigured && !isFileOrigin;

  const handleOwnerChange = (memberId: MemberId) => {
    setOwnerMemberId(memberId);
    if (memberId === 'a1') {
      setMember1Name('Anggota 1');
      setMember1Email('');
    } else if (memberId === 'a2') {
      setMember2Name('Anggota 2');
      setMember2Email('');
    } else {
      setMember3Name('Anggota 3');
      setMember3Email('');
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      rootFolderName,
      ownerMemberId,
      members: {
        a1:
          ownerMemberId === 'a1'
            ? {
                name: session?.userName || 'Anggota 1',
                email: session?.userEmail || '',
              }
            : { name: member1Name.trim() || 'Anggota 1', email: member1Email.trim() },
        a2:
          ownerMemberId === 'a2'
            ? {
                name: session?.userName || 'Anggota 2',
                email: session?.userEmail || '',
              }
            : { name: member2Name.trim() || 'Anggota 2', email: member2Email.trim() },
        a3:
          ownerMemberId === 'a3'
            ? {
                name: session?.userName || 'Anggota 3',
                email: session?.userEmail || '',
              }
            : { name: member3Name.trim() || 'Anggota 3', email: member3Email.trim() },
      },
    };
    if (isDemoMode) {
      createDemoProject(payload);
      return;
    }
    await createDriveProject(payload);
  };

  const handleJoinProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) {
      createDemoProject({
        rootFolderName: DEFAULT_ROOT_FOLDER_NAME,
        ownerMemberId: 'a1',
        members: {
          a1: { name: 'Nadia Putri', email: 'nadia.a1@kelompok9.ac.id' },
          a2: { name: 'Raka Pratama', email: 'raka.a2@kelompok9.ac.id' },
          a3: { name: 'Sinta Dewi', email: 'sinta.a3@kelompok9.ac.id' },
        },
      });
      return;
    }
    await joinDriveProject(folderLinkInput, session?.userEmail);
  };

  const handleOpenPicker = async () => {
    setPickerError(null);
    try {
      const picked = await pickDriveFolder();
      if (picked) {
        setFolderLinkInput(picked.id);
        await joinDriveProject(picked.id, session?.userEmail);
      }
    } catch (err) {
      setPickerError(err instanceof Error ? err.message : 'Gagal membuka Google Picker.');
    }
  };

  return (
    <div className="min-h-screen px-4 py-8 md:py-12">
      <div className="mx-auto max-w-5xl space-y-7">
        {/* Cheerful Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl border-2 border-white/60 bg-gradient-to-r from-teal-500 via-cyan-500 to-violet-500 p-6 text-white shadow-xl shadow-teal-500/15 md:p-8"
        >
          <SparkleStars />
          <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <div className="shrink-0">
                <DockyMascot size={88} />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">
                    DockBuddy
                  </h1>
                  <span className="rounded-full bg-white/25 px-3 py-0.5 text-xs font-bold backdrop-blur">
                    PDB 1DXX
                  </span>
                  <span className="rounded-full bg-amber-300 px-3 py-0.5 text-xs font-extrabold text-amber-950 shadow-sm">
                    AutoDock Vina
                  </span>
                </div>
                <p className="max-w-2xl text-sm text-white/95 md:text-base">
                  Hai! Aku <strong>Docky</strong> 👋 Teman lab ceria buat tim 3 mahasiswa — pantau
                  progres docking Microdystrophin, serah terima berkas, dan catatan riset di Drive!
                </p>
              </div>
            </div>

            {session && (
              <div className="flex items-center gap-3 self-start rounded-2xl bg-white/15 px-4 py-2.5 backdrop-blur-md md:self-center">
                <div className="text-left md:text-right">
                  <p className="text-xs font-bold text-white">{session.userName}</p>
                  <p className="text-[11px] text-teal-100">{session.userEmail}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={signOut}
                  className="text-white hover:bg-white/20 hover:text-white rounded-xl"
                  title="Keluar sesi"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </motion.div>

        {!session ? (
          <div className="space-y-6">
            <Card className="rounded-3xl border-2 border-teal-100 bg-white/90 shadow-md shadow-teal-900/5">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-xl text-slate-900">
                    Yuk masuk dulu sebelum mulai riset!
                  </CardTitle>
                  {isFileOrigin ? (
                    <Badge variant="warning">Login Google perlu localhost / HTTPS</Badge>
                  ) : oauthConfigured ? (
                    <Badge variant="success">Google Siap Dipakai</Badge>
                  ) : (
                    <Badge variant="warning">Belum Pakai Client ID</Badge>
                  )}
                </div>
                <CardDescription className="text-sm">
                  {isFileOrigin
                    ? 'Halaman ini dibuka langsung dari file. Mode Pratinjau bisa digunakan, tetapi login dan penyimpanan Google Drive perlu localhost atau URL HTTPS yang diizinkan.'
                    : 'Pilih akun Google Anda supaya seluruh berkas proyek tersimpan rapi di Google Drive kelompok, atau coba dulu lewat Mode Pratinjau.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {authError && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    size="lg"
                    className="h-12 flex-1 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 text-base font-semibold shadow-md shadow-teal-600/20 hover:from-teal-700 hover:to-emerald-700"
                    onClick={signIn}
                    disabled={isAuthenticating || !canUseGoogleOAuth}
                  >
                    {isAuthenticating ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <HardDrive className="h-5 w-5" />
                    )}
                    Masuk dengan Akun Google
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-12 flex-1 rounded-2xl border-2 border-amber-200 bg-amber-50/70 text-base font-semibold text-amber-900 hover:bg-amber-100/70"
                    onClick={signInDemo}
                  >
                    <Sparkles className="h-5 w-5 text-amber-500" />
                    Coba Mode Pratinjau
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 3 Cheerful Feature Pill Cards with Cute Mascots */}
            <div className="grid gap-4 md:grid-cols-3">
              <motion.div
                whileHover={{ y: -4 }}
                className="rounded-3xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 to-cyan-50 p-5 space-y-2.5 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <MemberMascot memberId="a1" size={54} />
                  <div>
                    <Badge variant="info">Anggota 1</Badge>
                    <h3 className="mt-1 font-extrabold text-sky-950">Protein &amp; Kantong</h3>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-sky-800">
                  Evaluasi 1DXX, preparasi reseptor, serta prediksi kantong &amp; grid box jadi
                  terstruktur.
                </p>
              </motion.div>

              <motion.div
                whileHover={{ y: -4 }}
                className="rounded-3xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-fuchsia-50 p-5 space-y-2.5 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <MemberMascot memberId="a2" size={54} />
                  <div>
                    <Badge variant="violet">Anggota 2</Badge>
                    <h3 className="mt-1 font-extrabold text-violet-950">Ligan &amp; Docking</h3>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-violet-800">
                  Seleksi ligan, kontrol negatif, uji 1IEP, dan catat hasil docking AutoDock Vina
                  tanpa tercecer.
                </p>
              </motion.div>

              <motion.div
                whileHover={{ y: -4 }}
                className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-5 space-y-2.5 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <MemberMascot memberId="a3" size={54} />
                  <div>
                    <Badge variant="success">Anggota 3</Badge>
                    <h3 className="mt-1 font-extrabold text-emerald-950">Analisis &amp; QC</h3>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-emerald-800">
                  Analisis PLIP, review silang R/S/K, checklist kendali mutu, dan rangkum laporan di
                  Google Docs.
                </p>
              </motion.div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {isDemoMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <span>
                  Sedang di <strong>Mode Pratinjau Lokal</strong> — bebas klik dan eksplorasi tanpa
                  mengubah Google Drive asli.
                </span>
                <Badge variant="warning">Mode Pratinjau</Badge>
              </div>
            )}

            {lastSavedFolderId && !isDemoMode && (
              <Card className="rounded-3xl border-2 border-teal-200 bg-gradient-to-r from-teal-50 to-emerald-50">
                <CardContent className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600 text-white">
                      <FolderGit2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-teal-950">
                        Lanjutkan Project Terakhir Anda
                      </p>
                      <p className="text-xs text-teal-700">
                        Folder Drive: <code className="font-mono">{lastSavedFolderId}</code>
                      </p>
                    </div>
                  </div>
                  <Button
                    size="lg"
                    className="rounded-2xl"
                    disabled={isBusy}
                    onClick={() => joinDriveProject(lastSavedFolderId, session.userEmail)}
                  >
                    {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Buka Project Sekarang
                  </Button>
                </CardContent>
              </Card>
            )}

            {(projectError || pickerError) && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{projectError || pickerError}</span>
              </div>
            )}

            <Tabs defaultValue="buat" className="w-full">
              <TabsList className="grid w-full max-w-md grid-cols-2 rounded-2xl bg-white p-1.5 shadow-sm border">
                <TabsTrigger value="buat" className="gap-2 rounded-xl">
                  <FolderPlus className="h-4 w-4" />
                  Buat Project Baru
                </TabsTrigger>
                <TabsTrigger value="gabung" className="gap-2 rounded-xl">
                  <FolderSearch className="h-4 w-4" />
                  Gabung Project Teman
                </TabsTrigger>
              </TabsList>

              <TabsContent value="buat">
                <div className="grid gap-6 md:grid-cols-5">
                  <Card className="md:col-span-3 rounded-3xl">
                    <CardHeader>
                      <CardTitle className="text-lg">Atur Tim &amp; Folder Kerja</CardTitle>
                      <CardDescription>
                        Cukup isi nama dan email rekan satu tim — folder Drive &amp; daftar tugas
                        otomatis disiapkan!
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={handleCreateProject} className="space-y-4">
                        <div className="space-y-1.5 rounded-2xl border border-teal-200 bg-teal-50/70 p-4">
                          <label htmlFor="owner-member" className="text-xs font-bold text-teal-950">
                            Pemilik Workspace
                          </label>
                          <select
                            id="owner-member"
                            value={ownerMemberId}
                            onChange={(e) => handleOwnerChange(e.target.value as MemberId)}
                            className="h-10 w-full rounded-xl border border-teal-200 bg-white px-3 text-sm text-slate-800"
                          >
                            <option value="a1">Anggota 1 · Protein &amp; Binding Site</option>
                            <option value="a2">Anggota 2 · Ligan &amp; Docking</option>
                            <option value="a3">Anggota 3 · Analisis, QC &amp; Laporan</option>
                          </select>
                          <p className="text-[11px] text-teal-800">
                            Akun yang login otomatis menjadi anggota terpilih. Isi email anggota
                            lainnya; pemilik proyek tidak mengubah pembagian tugas R/S/K.
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-700">
                            Nama Folder Utama di Drive
                          </label>
                          <Input
                            className="rounded-xl"
                            value={rootFolderName}
                            onChange={(e) => setRootFolderName(e.target.value)}
                            placeholder="PBL_Kelompok9"
                            required
                          />
                        </div>

                        <div className="grid gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:grid-cols-2">
                          <div className="sm:col-span-2 flex items-center justify-between">
                            <span className="text-xs font-bold text-sky-900">
                              Anggota 1 · Protein &amp; Binding Site
                            </span>
                            <Badge variant={ownerMemberId === 'a1' ? 'info' : 'outline'}>
                              {ownerMemberId === 'a1' ? 'Pemilik' : 'Anggota'}
                            </Badge>
                          </div>
                          <Input
                            className="rounded-xl bg-white"
                            value={
                              ownerMemberId === 'a1'
                                ? session?.userName || 'Anggota 1'
                                : member1Name
                            }
                            onChange={(e) => setMember1Name(e.target.value)}
                            placeholder="Nama Anggota 1"
                            disabled={ownerMemberId === 'a1'}
                            required
                          />
                          <Input
                            className="rounded-xl bg-white/70"
                            type="email"
                            value={ownerMemberId === 'a1' ? session?.userEmail || '' : member1Email}
                            onChange={(e) => setMember1Email(e.target.value)}
                            placeholder="email.anggota1@gmail.com"
                            disabled={ownerMemberId === 'a1'}
                          />
                        </div>

                        <div className="grid gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 p-4 sm:grid-cols-2">
                          <div className="sm:col-span-2 flex items-center justify-between">
                            <span className="text-xs font-bold text-violet-900">
                              Anggota 2 · Ligan &amp; Docking
                            </span>
                            <Badge variant={ownerMemberId === 'a2' ? 'info' : 'violet'}>
                              {ownerMemberId === 'a2' ? 'Pemilik' : 'Editor Drive'}
                            </Badge>
                          </div>
                          <Input
                            className="rounded-xl bg-white"
                            value={
                              ownerMemberId === 'a2'
                                ? session?.userName || 'Anggota 2'
                                : member2Name
                            }
                            onChange={(e) => setMember2Name(e.target.value)}
                            placeholder="Nama Anggota 2"
                            disabled={ownerMemberId === 'a2'}
                            required
                          />
                          <Input
                            className={
                              ownerMemberId === 'a2'
                                ? 'rounded-xl bg-white/70'
                                : 'rounded-xl bg-white'
                            }
                            type="email"
                            value={ownerMemberId === 'a2' ? session?.userEmail || '' : member2Email}
                            onChange={(e) => setMember2Email(e.target.value)}
                            placeholder="email.anggota2@gmail.com"
                            disabled={ownerMemberId === 'a2'}
                          />
                        </div>

                        <div className="grid gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:grid-cols-2">
                          <div className="sm:col-span-2 flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-900">
                              Anggota 3 · Analisis, QC &amp; Laporan
                            </span>
                            <Badge variant={ownerMemberId === 'a3' ? 'info' : 'success'}>
                              {ownerMemberId === 'a3' ? 'Pemilik' : 'Editor Drive'}
                            </Badge>
                          </div>
                          <Input
                            className="rounded-xl bg-white"
                            value={
                              ownerMemberId === 'a3'
                                ? session?.userName || 'Anggota 3'
                                : member3Name
                            }
                            onChange={(e) => setMember3Name(e.target.value)}
                            placeholder="Nama Anggota 3"
                            disabled={ownerMemberId === 'a3'}
                            required
                          />
                          <Input
                            className={
                              ownerMemberId === 'a3'
                                ? 'rounded-xl bg-white/70'
                                : 'rounded-xl bg-white'
                            }
                            type="email"
                            value={ownerMemberId === 'a3' ? session?.userEmail || '' : member3Email}
                            onChange={(e) => setMember3Email(e.target.value)}
                            placeholder="email.anggota3@gmail.com"
                            disabled={ownerMemberId === 'a3'}
                          />
                        </div>

                        <Button
                          type="submit"
                          size="lg"
                          className="h-12 w-full rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 text-base font-semibold shadow-md shadow-teal-600/20"
                          disabled={isBusy}
                        >
                          {isBusy ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Sedang Menyiapkan Folder di Drive...
                            </>
                          ) : (
                            <>
                              <FolderPlus className="h-5 w-5" />
                              {isDemoMode
                                ? 'Mulai Workspace Demo'
                                : 'Buat Folder & Mulai Sekarang'}
                            </>
                          )}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>

                  <Card className="md:col-span-2 rounded-3xl bg-gradient-to-b from-white to-teal-50/40">
                    <CardHeader>
                      <CardTitle className="text-base">Yang Otomatis Disiapkan</CardTitle>
                      <CardDescription>
                        7 folder rapi + penyimpanan data tim di <code className="font-mono">{rootFolderName}</code>:
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                      {PROJECT_SUBFOLDERS.map((sf) => (
                        <div
                          key={sf.key}
                          className="w-full rounded-xl border bg-white px-3 py-2 text-xs shadow-sm"
                        >
                          <span className="font-mono font-bold text-teal-700">{sf.label}</span>
                          <p className="text-[11px] text-slate-500">{sf.description}</p>
                        </div>
                      ))}
                      <div className="w-full rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs">
                        <span className="font-mono font-bold text-teal-800">_dockbuddy_data</span>
                        <p className="text-[11px] text-teal-700">
                          Database JSON kolaborasi (18 berkas terpisah)
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="gabung">
                <Card className="rounded-3xl">
                  <CardHeader>
                    <CardTitle>Gabung ke Folder Project Teman</CardTitle>
                    <CardDescription>
                      Sudah dibagikan folder <code className="font-mono">PBL_Kelompok9</code> oleh
                      pemilik? Tinggal pilih foldernya atau tempel tautannya di bawah!
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-xl"
                        disabled={isBusy || isDemoMode || !pickerConfigured}
                        onClick={handleOpenPicker}
                      >
                        <FolderSearch className="h-4 w-4" />
                        Pilih Lewat Google Picker
                      </Button>
                      {!pickerConfigured && !isDemoMode && (
                        <span className="text-xs text-slate-500">
                          Atau langsung tempel tautan folder Google Drive di bawah ini.
                        </span>
                      )}
                    </div>

                    <form onSubmit={handleJoinProject} className="space-y-3">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Link2 className="h-3.5 w-3.5" />
                        Tautan Folder Google Drive atau ID Folder
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          className="rounded-xl"
                          value={folderLinkInput}
                          onChange={(e) => setFolderLinkInput(e.target.value)}
                          placeholder="https://drive.google.com/drive/folders/..."
                          required={!isDemoMode}
                        />
                        <Button type="submit" className="rounded-xl" disabled={isBusy}>
                          {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                          {isDemoMode ? 'Gabung Demo' : 'Gabung Sekarang'}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </div>
    </div>
  );
}
