import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

const CHUNK_RELOAD_KEY = 'dockbuddy_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 60_000;

function isChunkLoadError(error: Error): boolean {
  return /failed to fetch dynamically imported module|importing a module script failed|loading chunk .* failed|chunkloaderror/i.test(
    error.message,
  );
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, _errorInfo: ErrorInfo): void {
    if (!isChunkLoadError(error)) return;

    try {
      const lastReloadAt = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
      if (Date.now() - lastReloadAt < CHUNK_RELOAD_COOLDOWN_MS) return;
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      window.location.reload();
    } catch {
      // The visible error screen remains available when session storage is blocked.
    }
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main
        className="flex min-h-screen items-center justify-center px-4 py-10"
        role="alert"
      >
        <section className="w-full max-w-xl rounded-3xl border border-rose-200 bg-white/95 p-6 shadow-xl">
          <h1 className="text-xl font-extrabold text-slate-900">Halaman gagal dimuat</h1>
          <p className="mt-2 text-sm text-slate-600">
            Muat ulang aplikasi. Jika masalah berlanjut, salin pesan di bawah untuk membantu
            pemeriksaan.
          </p>
          <pre className="mt-4 max-h-40 overflow-auto rounded-xl bg-slate-100 p-3 text-xs text-rose-800">
            {this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
          >
            Muat ulang aplikasi
          </button>
        </section>
      </main>
    );
  }
}
