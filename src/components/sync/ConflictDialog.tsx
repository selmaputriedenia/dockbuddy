import { useState } from 'react';
import { AlertTriangle, Check, GitMerge, SlidersHorizontal, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { formatDateTimeId } from '@/lib/utils';
import { useProjectStore } from '@/stores/useProjectStore';

export function ConflictDialog() {
  const { activeConflict, resolveActiveConflict } = useProjectStore();
  const [manualMode, setManualMode] = useState(false);
  const [fieldChoices, setFieldChoices] = useState<Record<string, 'local' | 'remote'>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [resolutionError, setResolutionError] = useState<string | null>(null);

  if (!activeConflict) return null;

  const handleResolve = async (
    choice: 'local' | 'remote' | 'custom',
    customData?: unknown,
  ): Promise<boolean> => {
    setIsSaving(true);
    setResolutionError(null);
    try {
      await resolveActiveConflict(choice, customData);
      return true;
    } catch (err) {
      setResolutionError(
        err instanceof Error
          ? `Belum berhasil disimpan: ${err.message}`
          : 'Belum berhasil menyimpan penyelesaian konflik. Coba lagi.',
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyManualMerge = async () => {
    const localData = activeConflict.localEnvelope.data;
    const remoteData = activeConflict.remoteEnvelope.data;

    if (!Array.isArray(localData) || !Array.isArray(remoteData)) {
      const localObj = { ...(localData as Record<string, unknown>) };
      const remoteObj = remoteData as Record<string, unknown>;
      const firstItem = activeConflict.conflictingItems[0];
      for (const cf of firstItem?.conflictingFields ?? []) {
        const pick = fieldChoices[`${firstItem.id}:${cf.field}`] ?? 'local';
        if (pick === 'remote') {
          localObj[cf.field] = remoteObj[cf.field];
        }
      }
      if (await handleResolve('custom', localObj)) setManualMode(false);
      return;
    }

    const remoteMap = new Map(
      (remoteData as Array<Record<string, unknown>>).map((r) => [String(r.id), r]),
    );
    const conflictMap = new Map(
      activeConflict.conflictingItems.map((c) => [c.id, c]),
    );

    const mergedArr = (localData as Array<Record<string, unknown>>).map((item) => {
      const id = String(item.id);
      const cItem = conflictMap.get(id);
      const rItem = remoteMap.get(id);
      if (!cItem || !rItem) return item;

      const copy = { ...item };
      for (const cf of cItem.conflictingFields ?? []) {
        const pick = fieldChoices[`${id}:${cf.field}`] ?? 'local';
        if (pick === 'remote') {
          copy[cf.field] = rItem[cf.field];
        }
      }
      return copy;
    });

    if (await handleResolve('custom', mergedArr)) setManualMode(false);
  };

  return (
    <Dialog open={Boolean(activeConflict)} onOpenChange={() => {}}>
      <DialogContent className="max-w-2xl rounded-3xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>Ada perubahan dari teman!</DialogTitle>
              <DialogDescription>
                Rekan tim Anda baru saja menyimpan perubahan pada field yang sama di{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                  {activeConflict.fileName}
                </code>
                . Pilih cara penyelesaiannya:
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
          {activeConflict.conflictingItems.map((item) => (
            <div key={item.id} className="rounded-2xl border bg-slate-50/80 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900">{item.label}</span>
                <Badge variant="warning" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  Konflik Field
                </Badge>
              </div>

              {manualMode && item.conflictingFields && item.conflictingFields.length > 0 ? (
                <div className="space-y-2">
                  {item.conflictingFields.map((cf) => {
                    const key = `${item.id}:${cf.field}`;
                    const selected = fieldChoices[key] ?? 'local';
                    return (
                      <div key={key} className="rounded-xl border bg-white p-2.5 text-xs space-y-1.5">
                        <p className="font-mono font-bold text-slate-700">Field: {cf.field}</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-sky-200 bg-sky-50/70 p-2">
                            <input
                              type="radio"
                              name={key}
                              checked={selected === 'local'}
                              onChange={() =>
                                setFieldChoices((prev) => ({ ...prev, [key]: 'local' }))
                              }
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-sky-900">Versiku</p>
                              <p className="break-all font-mono text-[10px] text-slate-700">
                                {JSON.stringify(cf.localValue)}
                              </p>
                            </div>
                          </label>
                          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-2">
                            <input
                              type="radio"
                              name={key}
                              checked={selected === 'remote'}
                              onChange={() =>
                                setFieldChoices((prev) => ({ ...prev, [key]: 'remote' }))
                              }
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-emerald-900">Versi Teman</p>
                              <p className="break-all font-mono text-[10px] text-slate-700">
                                {JSON.stringify(cf.remoteValue)}
                              </p>
                            </div>
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5">
                    <p className="font-bold text-sky-900">Versiku</p>
                    <p className="text-[11px] text-sky-700 mb-1">
                      {formatDateTimeId(item.localUpdatedAt)}
                    </p>
                    <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-[10px] text-slate-700">
                      {JSON.stringify(item.localPreview, null, 2)}
                    </pre>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
                    <p className="font-bold text-emerald-900">Versi Teman (di Drive)</p>
                    <p className="text-[11px] text-emerald-700 mb-1">
                      {formatDateTimeId(item.remoteUpdatedAt)}
                    </p>
                    <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-[10px] text-slate-700">
                      {JSON.stringify(item.remotePreview, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {resolutionError && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {resolutionError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          {!manualMode ? (
            <>
              <Button
                disabled={isSaving}
                variant="outline"
                className="rounded-xl border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100"
                onClick={() => setManualMode(true)}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Gabung manual
              </Button>
              <Button
                disabled={isSaving}
                variant="outline"
                className="rounded-xl border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                onClick={() => void handleResolve('remote')}
              >
                <GitMerge className="h-4 w-4" />
                Pakai versi teman
              </Button>
              <Button className="rounded-xl" disabled={isSaving} onClick={() => void handleResolve('local')}>
                <Check className="h-4 w-4" />
                Pakai versiku
              </Button>
            </>
          ) : (
            <>
              <Button
                disabled={isSaving}
                variant="outline"
                className="rounded-xl"
                onClick={() => setManualMode(false)}
              >
                Kembali
              </Button>
              <Button className="rounded-xl" disabled={isSaving} onClick={() => void handleApplyManualMerge()}>
                <Check className="h-4 w-4" />
                {isSaving ? 'Menyimpan...' : 'Simpan Gabungan Manual'}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
