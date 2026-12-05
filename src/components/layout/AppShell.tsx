import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BookText,
  CheckSquare,
  ClipboardCheck,
  Cloud,
  CloudOff,
  FolderOpen,
  GitPullRequestArrow,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Settings,
  Sparkles,
  TableProperties,
} from 'lucide-react';
import { ConflictDialog } from '@/components/sync/ConflictDialog';
import { DockyMascot, MemberMascot } from '@/components/visual/Mascots';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatDateTimeId } from '@/lib/utils';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProjectStore } from '@/stores/useProjectStore';
import type { MemberId } from '@/domain/types';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, activeGrad: 'from-teal-500 to-emerald-500' },
  { to: '/tugas', label: 'Tugas & R/S/K', icon: CheckSquare, activeGrad: 'from-sky-500 to-cyan-500' },
  { to: '/handoff', label: 'Handoff & Review', icon: GitPullRequestArrow, activeGrad: 'from-violet-500 to-fuchsia-500' },
  { to: '/berkas', label: 'Berkas Drive', icon: FolderOpen, activeGrad: 'from-amber-500 to-orange-500' },
  { to: '/catatan', label: 'Google Docs & Log', icon: BookText, activeGrad: 'from-rose-500 to-pink-500' },
  { to: '/data-ilmiah', label: 'Data Ilmiah', icon: TableProperties, activeGrad: 'from-indigo-500 to-blue-500' },
  { to: '/qc-risiko', label: 'QC, Risiko & Luaran', icon: ClipboardCheck, activeGrad: 'from-emerald-500 to-teal-500' },
  { to: '/pengaturan', label: 'Pengaturan & Tim', icon: Settings, activeGrad: 'from-slate-600 to-slate-800' },
];

export function AppShell() {
  const navigate = useNavigate();
  const { isDemoMode, signOut } = useAuthStore();
  const {
    collections,
    syncStatus,
    syncMessage,
    toastMessage,
    activeMemberId,
    setActiveMemberId,
    disconnectProject,
    warnings,
    syncNow,
    dismissToast,
    markAllNotificationsRead,
  } = useProjectStore();

  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => dismissToast(), 4500);
    return () => window.clearTimeout(t);
  }, [toastMessage, dismissToast]);

  const project = collections?.['project.json'].data;
  const members = collections?.['members.json'].data ?? [];
  const activeMember = members.find((m) => m.id === activeMemberId) ?? members[0];
  const notifications = collections?.['notifications.json'].data ?? [];
  const myUnreadNotifs = notifications.filter(
    (n) => n.recipientMemberId === activeMemberId && !n.read,
  );
  const myNotifs = notifications.filter((n) => n.recipientMemberId === activeMemberId).slice(0, 6);

  const memberAvatarStyle =
    activeMember?.colorToken === 'sky'
      ? 'bg-gradient-to-br from-sky-50 to-cyan-50 text-sky-900 border-sky-200'
      : activeMember?.colorToken === 'violet'
        ? 'bg-gradient-to-br from-violet-50 to-fuchsia-50 text-violet-900 border-violet-200'
        : 'bg-gradient-to-br from-emerald-50 to-teal-50 text-emerald-900 border-emerald-200';

  const syncBadge = () => {
    switch (syncStatus) {
      case 'tersimpan':
        return (
          <Badge variant="success" className="gap-1.5 rounded-full px-3 py-1">
            <Cloud className="h-3.5 w-3.5" />
            Tersimpan Aman
          </Badge>
        );
      case 'menyimpan':
        return (
          <Badge variant="info" className="gap-1.5 rounded-full px-3 py-1">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            Menyimpan...
          </Badge>
        );
      case 'konflik':
        return (
          <Badge variant="warning" className="gap-1.5 rounded-full px-3 py-1">
            <AlertTriangle className="h-3.5 w-3.5" />
            Ada Perubahan Teman
          </Badge>
        );
      case 'offline':
        return (
          <Badge variant="danger" className="gap-1.5 rounded-full px-3 py-1">
            <CloudOff className="h-3.5 w-3.5" />
            Mode Offline / Cache
          </Badge>
        );
    }
  };

  return (
    <div className="min-h-screen flex text-slate-900">
      <ConflictDialog />

      <aside className="hidden w-64 shrink-0 flex-col border-r border-teal-100/80 bg-white/90 backdrop-blur lg:flex">
        <div className="flex items-center gap-2.5 border-b border-teal-100/70 px-4 py-3.5">
          <DockyMascot size={46} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold tracking-tight text-slate-900">DockBuddy</span>
              <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                {project?.pdbReference || '1DXX'}
              </Badge>
            </div>
            <p className="truncate text-[11px] font-semibold text-teal-700">
              {project?.rootFolderName || 'PBL_Kelompok9'}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all',
                    isActive
                      ? `bg-gradient-to-r ${item.activeGrad} text-white shadow-md`
                      : 'text-slate-600 hover:bg-teal-50/70 hover:text-teal-900',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-teal-100/70 p-4 space-y-3">
          <div className={cn('rounded-2xl border-2 p-3', memberAvatarStyle)}>
            <div className="flex items-center gap-2.5">
              <MemberMascot memberId={activeMemberId} size={44} />
              <div className="min-w-0">
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-extrabold">
                  {activeMember?.roleCode}
                </span>
                <p className="mt-0.5 truncate text-sm font-extrabold">
                  {activeMember?.name || 'Anggota 1'}
                </p>
                <p className="truncate text-[10px] opacity-80">{activeMember?.focusArea}</p>
              </div>
            </div>

            {isDemoMode && (
              <div className="mt-2.5 flex gap-1.5">
                {(['a1', 'a2', 'a3'] as MemberId[]).map((id, idx) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveMemberId(id)}
                    className={cn(
                      'flex-1 rounded-xl border py-1 text-[11px] font-bold transition-all',
                      activeMemberId === id
                        ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                        : 'border-white/70 bg-white/80 text-slate-700 hover:bg-white',
                    )}
                  >
                    A{idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start rounded-xl text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
            onClick={() => {
              disconnectProject();
              signOut();
            }}
          >
            <LogOut className="h-4 w-4" />
            Keluar / Ganti Project
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-teal-100/80 bg-white/80 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden font-extrabold text-teal-700">DockBuddy</span>
            <div className="hidden sm:flex items-center gap-2 text-sm text-slate-700">
              <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
              <span className="truncate font-bold">
                Semangat risetnya, {activeMember?.name?.split(' ')[0] || 'Tim'}!
              </span>
              <span className="hidden xl:inline text-xs text-slate-400">
                · Microdystrophin 1DXX
              </span>
            </div>
          </div>

          <div className="relative flex items-center gap-2.5 shrink-0">
            {isDemoMode && (
              <Badge variant="warning" className="rounded-full">
                Mode Pratinjau
              </Badge>
            )}

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border bg-white text-slate-700 hover:bg-amber-50 transition-colors"
              title="Notifikasi tim"
            >
              <Bell className="h-4 w-4" />
              {myUnreadNotifs.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white animate-bounce">
                  {myUnreadNotifs.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border bg-white p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800">
                    Notifikasi ({myUnreadNotifs.length} baru)
                  </span>
                  {myUnreadNotifs.length > 0 && (
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-teal-700 hover:underline"
                      onClick={() => void markAllNotificationsRead()}
                    >
                      Tandai dibaca
                    </button>
                  )}
                </div>
                {myNotifs.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    Belum ada notifikasi baru.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {myNotifs.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate(n.targetRoute);
                        }}
                        className={cn(
                          'w-full rounded-xl border p-2.5 text-left text-xs transition-colors',
                          n.read ? 'bg-slate-50 text-slate-600' : 'border-amber-200 bg-amber-50/70 text-slate-900 font-medium',
                        )}
                      >
                        <p>{n.message}</p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatDateTimeId(n.createdAt)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => void syncNow()}
              title="Klik untuk sinkronkan dengan Google Drive sekarang"
              className="transition-transform active:scale-95"
            >
              {syncBadge()}
            </button>
          </div>
        </header>

        <nav
          aria-label="Navigasi utama"
          className="flex snap-x gap-1.5 overflow-x-auto overscroll-x-contain border-b bg-white/90 px-3 py-2 lg:hidden"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-10 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors',
                  isActive
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-teal-50',
                )
              }
            >
              <item.icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="min-w-0 flex-1 p-3 sm:p-4 lg:p-6">
          {syncMessage && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
              <span>{syncMessage}</span>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <p className="font-bold">Catatan Izin Drive:</p>
              <ul className="mt-1 list-disc pl-4">
                {warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border-2 border-teal-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 shadow-xl">
          <Sparkles className="h-4 w-4 text-teal-600 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={dismissToast}
            className="text-slate-400 hover:text-slate-700"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
