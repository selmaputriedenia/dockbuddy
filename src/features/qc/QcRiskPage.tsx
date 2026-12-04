import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Plus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Deliverable, QcItem, RiskItem, ToolVersion } from '@/domain/types';
import { launchMiniConfetti } from '@/utils/confetti';
import { useProjectStore } from '@/stores/useProjectStore';

export function QcRiskPage() {
  const { collections, activeMemberId, saveCollection } = useProjectStore();

  // QC form
  const [qcCat, setQcCat] = useState('Validasi Metode');
  const [qcCrit, setQcCrit] = useState('');
  const [qcTarget, setQcTarget] = useState('');

  // Risk form
  const [riskTitle, setRiskTitle] = useState('');
  const [riskCat, setRiskCat] = useState<RiskItem['category']>('Teknis');
  const [riskMitigation, setRiskMitigation] = useState('');

  // Tool version form
  const [toolName, setToolName] = useState('');
  const [toolVer, setToolVer] = useState('');
  const [toolEnv, setToolEnv] = useState('WSL2 Ubuntu 22.04');

  // Deliverable form
  const [delivTitle, setDelivTitle] = useState('');
  const [delivType, setDelivType] = useState<Deliverable['type']>('Gambar Render');

  if (!collections) return null;

  const qcItems = collections['qc.json'].data;
  const risks = collections['risks.json'].data;
  const tools = collections['tool_versions.json'].data;
  const deliverables = collections['deliverables.json'].data;
  const members = collections['members.json'].data;

  const qcPassedCount = qcItems.filter((q) => q.passed).length;

  const handleToggleQc = async (item: QcItem) => {
    const now = new Date().toISOString();
    const updated = qcItems.map((q) =>
      q.id === item.id
        ? {
            ...q,
            passed: !q.passed,
            verifiedBy: !q.passed ? activeMemberId : null,
            updatedAt: now,
          }
        : q,
    );
    await saveCollection('qc.json', updated);
    if (!item.passed) launchMiniConfetti();
  };

  const handleUpdateQcObserved = async (id: string, val: string) => {
    const now = new Date().toISOString();
    await saveCollection(
      'qc.json',
      qcItems.map((q) => (q.id === id ? { ...q, observedValue: val, updatedAt: now } : q)),
    );
  };

  const handleAddQc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qcCrit.trim()) return;
    const item: QcItem = {
      id: `qc-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      category: qcCat.trim() || 'Umum',
      criterion: qcCrit.trim(),
      targetThreshold: qcTarget.trim() || 'Terpenuhi',
      observedValue: 'Belum diisi',
      passed: false,
      verifiedBy: null,
      taskId: null,
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('qc.json', [...qcItems, item]);
    setQcCrit('');
    setQcTarget('');
  };

  const handleAddRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!riskTitle.trim()) return;
    const item: RiskItem = {
      id: `risk-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      title: riskTitle.trim(),
      category: riskCat,
      likelihood: 'Sedang',
      impact: 'Sedang',
      mitigation: riskMitigation.trim() || 'Dipantau berkala oleh tim.',
      ownerId: activeMemberId,
      status: 'Aktif',
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('risks.json', [item, ...risks]);
    setRiskTitle('');
    setRiskMitigation('');
  };

  const handleAddTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toolName.trim() || !toolVer.trim()) return;
    const item: ToolVersion = {
      id: `tv-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      toolName: toolName.trim(),
      version: toolVer.trim(),
      environment: toolEnv.trim(),
      verifiedBy: activeMemberId,
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('tool_versions.json', [...tools, item]);
    setToolName('');
    setToolVer('');
  };

  const handleAddDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delivTitle.trim()) return;
    const item: Deliverable = {
      id: `deliv-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      title: delivTitle.trim(),
      type: delivType,
      folderKey: '07_laporan',
      driveFileId: null,
      googleDocId: null,
      picMemberId: activeMemberId,
      status: 'Belum',
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('deliverables.json', [...deliverables, item]);
    setDelivTitle('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Kendali Mutu (QC), Risiko, Versi Tools &amp; Luaran
        </h2>
        <p className="text-sm text-slate-600">
          Jaga kualitas ilmiah (validasi 1IEP), mitigasi risiko, reprodusibilitas software, dan
          kelengkapan luaran akhir.
        </p>
      </div>

      <Tabs defaultValue="qc" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 rounded-2xl bg-white p-1.5 border shadow-sm">
          <TabsTrigger value="qc" className="gap-1.5 rounded-xl">
            <ClipboardCheck className="h-4 w-4" />
            Checklist QC ({qcPassedCount}/{qcItems.length})
          </TabsTrigger>
          <TabsTrigger value="risiko" className="gap-1.5 rounded-xl">
            <AlertTriangle className="h-4 w-4" />
            Risiko ({risks.length})
          </TabsTrigger>
          <TabsTrigger value="tools" className="gap-1.5 rounded-xl">
            <Cpu className="h-4 w-4" />
            Versi Tools ({tools.length})
          </TabsTrigger>
          <TabsTrigger value="luaran" className="gap-1.5 rounded-xl">
            <Award className="h-4 w-4" />
            Luaran ({deliverables.length})
          </TabsTrigger>
        </TabsList>

        {/* QC TAB */}
        <TabsContent value="qc" className="space-y-4">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="text-base">Tambah Kriteria Kendali Mutu</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddQc} className="grid gap-2.5 md:grid-cols-4">
                <Input
                  className="rounded-xl"
                  value={qcCat}
                  onChange={(e) => setQcCat(e.target.value)}
                  placeholder="Kategori"
                />
                <Input
                  className="rounded-xl md:col-span-2"
                  value={qcCrit}
                  onChange={(e) => setQcCrit(e.target.value)}
                  placeholder="Kriteria QC (mis. Semua pose memiliki RMSD konsisten)"
                  required
                />
                <div className="flex gap-2">
                  <Input
                    className="rounded-xl"
                    value={qcTarget}
                    onChange={(e) => setQcTarget(e.target.value)}
                    placeholder="Ambang batas"
                  />
                  <Button type="submit" className="rounded-xl shrink-0">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-2.5">
            {qcItems.map((q) => {
              const verifier = members.find((m) => m.id === q.verifiedBy);
              return (
                <Card
                  key={q.id}
                  className={`rounded-2xl border-2 ${
                    q.passed ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200'
                  }`}
                >
                  <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={q.passed ? 'success' : 'warning'}>{q.category}</Badge>
                        <span className="text-xs font-mono text-slate-500">
                          Target: {q.targetThreshold}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{q.criterion}</p>
                      {verifier && (
                        <p className="text-[11px] text-emerald-700 font-semibold">
                          Diverifikasi oleh {verifier.name}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Input
                        className="w-48 rounded-xl bg-white text-xs"
                        value={q.observedValue}
                        onChange={(e) => void handleUpdateQcObserved(q.id, e.target.value)}
                        placeholder="Nilai hasil uji..."
                      />
                      <Button
                        size="sm"
                        variant={q.passed ? 'default' : 'outline'}
                        className="rounded-xl"
                        onClick={() => void handleToggleQc(q)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {q.passed ? 'Lulus QC' : 'Tandai Lulus'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* RISIKO TAB */}
        <TabsContent value="risiko" className="space-y-4">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="text-base">Tambah Risiko Proyek</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddRisk} className="grid gap-2.5 md:grid-cols-4">
                <Input
                  className="rounded-xl md:col-span-2"
                  value={riskTitle}
                  onChange={(e) => setRiskTitle(e.target.value)}
                  placeholder="Deskripsi risiko"
                  required
                />
                <select
                  value={riskCat}
                  onChange={(e) => setRiskCat(e.target.value as RiskItem['category'])}
                  className="h-9 rounded-xl border border-input bg-white px-3 text-xs"
                >
                  <option value="Teknis">Teknis</option>
                  <option value="Data/Biologi">Data/Biologi</option>
                  <option value="Kolaborasi">Kolaborasi</option>
                  <option value="Jadwal">Jadwal</option>
                </select>
                <Button type="submit" className="rounded-xl">
                  <Plus className="h-4 w-4" />
                  Tambah Risiko
                </Button>
                <Input
                  className="rounded-xl md:col-span-4"
                  value={riskMitigation}
                  onChange={(e) => setRiskMitigation(e.target.value)}
                  placeholder="Rencana mitigasi..."
                />
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {risks.map((r) => (
              <Card key={r.id} className="rounded-2xl">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">{r.category}</Badge>
                    <select
                      value={r.status}
                      onChange={(e) =>
                        void saveCollection(
                          'risks.json',
                          risks.map((x) =>
                            x.id === r.id
                              ? {
                                  ...x,
                                  status: e.target.value as RiskItem['status'],
                                  updatedAt: new Date().toISOString(),
                                }
                              : x,
                          ),
                        )
                      }
                      className="rounded-full border bg-slate-50 px-2.5 py-0.5 text-xs font-bold"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Termitigasi">Termitigasi</option>
                      <option value="Terjadi">Terjadi</option>
                    </select>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{r.title}</p>
                  <p className="text-xs text-slate-600">Mitigasi: {r.mitigation}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* TOOLS TAB */}
        <TabsContent value="tools" className="space-y-4">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="text-base">Catat Versi Perangkat Lunak</CardTitle>
              <CardDescription>Penting untuk reprodusibilitas metode AutoDock Vina</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddTool} className="grid gap-2.5 md:grid-cols-4">
                <Input
                  className="rounded-xl"
                  value={toolName}
                  onChange={(e) => setToolName(e.target.value)}
                  placeholder="Nama tool (mis. OpenBabel)"
                  required
                />
                <Input
                  className="rounded-xl"
                  value={toolVer}
                  onChange={(e) => setToolVer(e.target.value)}
                  placeholder="Versi (mis. 3.1.1)"
                  required
                />
                <Input
                  className="rounded-xl"
                  value={toolEnv}
                  onChange={(e) => setToolEnv(e.target.value)}
                  placeholder="Lingkungan (WSL2 / Windows)"
                />
                <Button type="submit" className="rounded-xl">
                  <Plus className="h-4 w-4" />
                  Tambah Tool
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {tools.map((t) => (
              <Card key={t.id} className="rounded-2xl">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-bold text-slate-900">{t.toolName}</p>
                    <p className="text-xs text-slate-500">{t.environment}</p>
                  </div>
                  <Badge variant="info" className="font-mono">
                    v{t.version}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* DELIVERABLES TAB */}
        <TabsContent value="luaran" className="space-y-4">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="text-base">Tambah Luaran (Deliverable) Proyek</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddDeliverable} className="grid gap-2.5 md:grid-cols-4">
                <Input
                  className="rounded-xl md:col-span-2"
                  value={delivTitle}
                  onChange={(e) => setDelivTitle(e.target.value)}
                  placeholder="Nama luaran akhir"
                  required
                />
                <select
                  value={delivType}
                  onChange={(e) => setDelivType(e.target.value as Deliverable['type'])}
                  className="h-9 rounded-xl border border-input bg-white px-3 text-xs"
                >
                  <option value="Gambar Render">Gambar Render</option>
                  <option value="Tabel Data">Tabel Data</option>
                  <option value="Laporan Akhir">Laporan Akhir</option>
                  <option value="Presentasi">Presentasi</option>
                </select>
                <Button type="submit" className="rounded-xl">
                  <Plus className="h-4 w-4" />
                  Tambah Luaran
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-2.5">
            {deliverables.map((d) => {
              const pic = members.find((m) => m.id === d.picMemberId);
              return (
                <Card key={d.id} className="rounded-2xl">
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="violet">{d.type}</Badge>
                        <p className="font-bold text-slate-900">{d.title}</p>
                      </div>
                      <p className="text-xs text-slate-500">
                        PIC: {pic?.name || d.picMemberId} · Folder: {d.folderKey}
                      </p>
                    </div>
                    <select
                      value={d.status}
                      onChange={(e) => {
                        const next = e.target.value as Deliverable['status'];
                        void saveCollection(
                          'deliverables.json',
                          deliverables.map((x) =>
                            x.id === d.id
                              ? { ...x, status: next, updatedAt: new Date().toISOString() }
                              : x,
                          ),
                        );
                        if (next === 'Final') launchMiniConfetti();
                      }}
                      className="rounded-xl border bg-white px-3 py-1.5 text-xs font-bold"
                    >
                      <option value="Belum">Belum</option>
                      <option value="Draft">Draft</option>
                      <option value="Siap Review">Siap Review</option>
                      <option value="Final">Final</option>
                    </select>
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
