import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Download,
  FlaskConical,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type {
  AlignmentItem,
  DockingResult,
  InteractionItem,
  Ligand,
  Pocket,
} from '@/domain/types';
import { exportRowsToCsv, exportTableToGoogleSheets } from '@/services/csvAndSheetsExport';
import { ENV } from '@/config/env';
import { useProjectStore } from '@/stores/useProjectStore';

export function ScienceDataPage() {
  const { collections, activeMemberId, saveCollection } = useProjectStore();
  const [notice, setNotice] = useState<string | null>(null);

  // Form states: Ligand
  const [ligName, setLigName] = useState('');
  const [ligCid, setLigCid] = useState('');
  const [ligSmiles, setLigSmiles] = useState('');
  const [ligMw, setLigMw] = useState('350');
  const [ligLogP, setLigLogP] = useState('2.5');
  const [ligNeg, setLigNeg] = useState(false);

  // Form states: Pocket
  const [pktName, setPktName] = useState('Pocket 1 (ABD1)');
  const [pktChain, setPktChain] = useState('A');
  const [pktMethod, setPktMethod] = useState('FPocket');
  const [pktCx, setPktCx] = useState('12.4');
  const [pktCy, setPktCy] = useState('-8.2');
  const [pktCz, setPktCz] = useState('24.1');
  const [pktSize, setPktSize] = useState('22');
  const [pktScore, setPktScore] = useState('0.82');
  const [pktResidues, setPktResidues] = useState('TRP45, LEU52, ARG98');

  // Form states: Docking Result
  const [dockLigId, setDockLigId] = useState('');
  const [dockPktId, setDockPktId] = useState('');
  const [dockSeed, setDockSeed] = useState('42');
  const [dockExh, setDockExh] = useState('16');
  const [dockAff, setDockAff] = useState('-7.8');
  const [dockRmsd, setDockRmsd] = useState('0.0');

  // Form states: Interaction PLIP
  const [intDockId, setIntDockId] = useState('');
  const [intType, setIntType] = useState<InteractionItem['interactionType']>('Hydrogen Bond');
  const [intResName, setIntResName] = useState('ARG');
  const [intResNum, setIntResNum] = useState('98');
  const [intChain, setIntChain] = useState('A');
  const [intDist, setIntDist] = useState('2.9');

  // Form states: Alignment
  const [alnRegion, setAlnRegion] = useState('ABD1 (CH1-CH2)');
  const [alnHuman, setAlnHuman] = useState('15-246');
  const [alnDog, setAlnDog] = useState('15-246');
  const [alnIdPct, setAlnIdPct] = useState('98.2');
  const [alnSimPct, setAlnSimPct] = useState('99.1');
  const [alnRes, setAlnRes] = useState('TRP45, LEU52, ARG98');

  if (!collections) return null;

  const project = collections['project.json'].data;
  const ligands = collections['ligands.json'].data;
  const pockets = collections['pockets.json'].data;
  const dockingResults = collections['docking_results.json'].data;
  const interactions = collections['interactions.json'].data;
  const alignments = collections['alignment.json'].data;

  const notify = (msg: string) => {
    setNotice(msg);
  };

  const handleLoadSampleData = async () => {
    const now = new Date().toISOString();
    const sampleLigands: Ligand[] = [
      {
        id: 'lig-s1',
        revision: 1,
        updatedBy: activeMemberId,
        name: 'Kandidat Ligan A (Flavonoid)',
        pubchemCid: '5280343',
        smiles: 'O=c1c(O)c(-c2ccc(O)c(O)c2)oc2cc(O)cc(O)c12',
        isNegativeControl: false,
        mw: 302.24,
        logP: 1.54,
        hbd: 5,
        hba: 7,
        lipinskiPass: true,
        pdbqtFileId: null,
        status: 'Siap Docking',
        notes: 'Contoh data uji untuk grafik & tabel.',
        updatedAt: now,
      },
      {
        id: 'lig-s2',
        revision: 1,
        updatedBy: activeMemberId,
        name: 'Kandidat Ligan B (Polifenol)',
        pubchemCid: '969516',
        smiles: 'COc1cc(/C=C/C(=O)CC(=O)/C=C/c2ccc(O)c(OC)c2)ccc1O',
        isNegativeControl: false,
        mw: 368.38,
        logP: 3.2,
        hbd: 2,
        hba: 6,
        lipinskiPass: true,
        pdbqtFileId: null,
        status: 'Siap Docking',
        notes: 'Contoh data uji.',
        updatedAt: now,
      },
      {
        id: 'lig-neg',
        revision: 1,
        updatedBy: activeMemberId,
        name: 'Kontrol Negatif (Dekoy)',
        pubchemCid: '702',
        smiles: 'CCO',
        isNegativeControl: true,
        mw: 180.16,
        logP: 0.4,
        hbd: 1,
        hba: 2,
        lipinskiPass: true,
        pdbqtFileId: null,
        status: 'Siap Docking',
        notes: 'Kontrol negatif pembanding.',
        updatedAt: now,
      },
    ];

    const samplePockets: Pocket[] = [
      {
        id: 'pkt-s1',
        revision: 1,
        updatedBy: activeMemberId,
        name: 'Kantong Utama ABD1',
        chain: 'A',
        method: 'FPocket + DoGSite',
        centerX: 14.2,
        centerY: -6.8,
        centerZ: 22.5,
        sizeX: 22,
        sizeY: 22,
        sizeZ: 22,
        druggabilityScore: 0.84,
        keyResidues: ['TRP45', 'LEU52', 'ARG98', 'TYR112'],
        status: 'Tervalidasi',
        updatedAt: now,
      },
    ];

    const sampleDocking: DockingResult[] = [
      {
        id: 'dock-s1',
        revision: 1,
        updatedBy: activeMemberId,
        ligandId: 'lig-s1',
        pocketId: 'pkt-s1',
        seed: 42,
        exhaustiveness: 16,
        bestAffinityKcalMol: -8.6,
        rmsdLb: 0,
        rmsdUb: 0,
        outputFileId: null,
        logFileId: null,
        status: 'Valid',
        updatedAt: now,
      },
      {
        id: 'dock-s2',
        revision: 1,
        updatedBy: activeMemberId,
        ligandId: 'lig-s2',
        pocketId: 'pkt-s1',
        seed: 42,
        exhaustiveness: 16,
        bestAffinityKcalMol: -7.9,
        rmsdLb: 0,
        rmsdUb: 0,
        outputFileId: null,
        logFileId: null,
        status: 'Valid',
        updatedAt: now,
      },
      {
        id: 'dock-s3',
        revision: 1,
        updatedBy: activeMemberId,
        ligandId: 'lig-neg',
        pocketId: 'pkt-s1',
        seed: 42,
        exhaustiveness: 16,
        bestAffinityKcalMol: -4.1,
        rmsdLb: 0,
        rmsdUb: 0,
        outputFileId: null,
        logFileId: null,
        status: 'Valid',
        updatedAt: now,
      },
    ];

    const sampleInteractions: InteractionItem[] = [
      {
        id: 'int-s1',
        revision: 1,
        updatedBy: activeMemberId,
        dockingResultId: 'dock-s1',
        interactionType: 'Hydrogen Bond',
        residueName: 'ARG',
        residueNumber: 98,
        chain: 'A',
        distanceAngstrom: 2.8,
        figureFileId: null,
        notes: 'Ikatan hidrogen kuat pada residu lestari',
        updatedAt: now,
      },
      {
        id: 'int-s2',
        revision: 1,
        updatedBy: activeMemberId,
        dockingResultId: 'dock-s1',
        interactionType: 'Hydrophobic',
        residueName: 'TRP',
        residueNumber: 45,
        chain: 'A',
        distanceAngstrom: 3.6,
        figureFileId: null,
        notes: 'Kontak hidrofobik cincin aromatik',
        updatedAt: now,
      },
    ];

    await saveCollection('ligands.json', sampleLigands);
    await saveCollection('pockets.json', samplePockets);
    await saveCollection('docking_results.json', sampleDocking);
    await saveCollection('interactions.json', sampleInteractions);
    notify('Contoh data ilmiah berhasil dimuat! Anda bisa langsung melihat grafik & menguji ekspor CSV.');
  };

  const handleAddLigand = async (e: React.FormEvent) => {
    e.preventDefault();
    const mw = Number(ligMw) || 0;
    const logP = Number(ligLogP) || 0;
    const item: Ligand = {
      id: `lig-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      name: ligName.trim(),
      pubchemCid: ligCid.trim(),
      smiles: ligSmiles.trim(),
      isNegativeControl: ligNeg,
      mw,
      logP,
      hbd: 2,
      hba: 5,
      lipinskiPass: mw <= 500 && logP <= 5,
      pdbqtFileId: null,
      status: 'Siap Docking',
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('ligands.json', [item, ...ligands]);
    setLigName('');
    setLigCid('');
    setLigSmiles('');
    notify(`Ligan "${item.name}" ditambahkan.`);
  };

  const handleAddPocket = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = Number(pktSize) || 20;
    const item: Pocket = {
      id: `pkt-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      name: pktName.trim(),
      chain: pktChain.trim() || 'A',
      method: pktMethod.trim(),
      centerX: Number(pktCx) || 0,
      centerY: Number(pktCy) || 0,
      centerZ: Number(pktCz) || 0,
      sizeX: s,
      sizeY: s,
      sizeZ: s,
      druggabilityScore: Number(pktScore) || 0,
      keyResidues: pktResidues
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean),
      status: 'Kandidat',
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('pockets.json', [item, ...pockets]);
    notify(`Kantong "${item.name}" ditambahkan.`);
  };

  const handleAddDocking = async (e: React.FormEvent) => {
    e.preventDefault();
    const ligId = dockLigId || ligands[0]?.id;
    const pktId = dockPktId || pockets[0]?.id;
    if (!ligId || !pktId) return;
    const item: DockingResult = {
      id: `dock-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      ligandId: ligId,
      pocketId: pktId,
      seed: Number(dockSeed) || 42,
      exhaustiveness: Number(dockExh) || 16,
      bestAffinityKcalMol: Number(dockAff) || 0,
      rmsdLb: Number(dockRmsd) || 0,
      rmsdUb: Number(dockRmsd) || 0,
      outputFileId: null,
      logFileId: null,
      status: 'Valid',
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('docking_results.json', [item, ...dockingResults]);
    notify('Hasil docking berhasil disimpan!');
  };

  const handleAddInteraction = async (e: React.FormEvent) => {
    e.preventDefault();
    const did = intDockId || dockingResults[0]?.id;
    if (!did) return;
    const item: InteractionItem = {
      id: `int-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      dockingResultId: did,
      interactionType: intType,
      residueName: intResName.trim().toUpperCase(),
      residueNumber: Number(intResNum) || 0,
      chain: intChain.trim() || 'A',
      distanceAngstrom: Number(intDist) || 0,
      figureFileId: null,
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('interactions.json', [item, ...interactions]);
    notify('Interaksi PLIP ditambahkan.');
  };

  const handleAddAlignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const item: AlignmentItem = {
      id: `aln-${Date.now()}`,
      revision: 1,
      updatedBy: activeMemberId,
      regionName: alnRegion.trim(),
      humanRange: alnHuman.trim(),
      dogRange: alnDog.trim(),
      identityPercent: Number(alnIdPct) || 0,
      similarityPercent: Number(alnSimPct) || 0,
      conservedKeyResidues: alnRes
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean),
      notes: '',
      sourceFileId: null,
      updatedAt: new Date().toISOString(),
    };
    await saveCollection('alignment.json', [item, ...alignments]);
    notify('Data alignment ditambahkan.');
  };

  const dockingChartData = dockingResults.map((d) => {
    const lig = ligands.find((l) => l.id === d.ligandId);
    return {
      name: lig ? `${lig.name.slice(0, 18)} (s${d.seed})` : d.ligandId,
      affinityAbs: Math.abs(d.bestAffinityKcalMol),
      affinityRaw: d.bestAffinityKcalMol,
    };
  });

  const interactionCounts = (
    ['Hydrogen Bond', 'Hydrophobic', 'Pi-Stacking', 'Salt Bridge', 'Lainnya'] as const
  ).map((type) => ({
    type,
    jumlah: interactions.filter((i) => i.interactionType === type).length,
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Data Ilmiah &amp; Visualisasi Grafik
          </h2>
          <p className="text-sm text-slate-600">
            Kelola tabel Ligan, Kantong 1DXX, Hasil Docking AutoDock Vina, Interaksi PLIP, dan
            Alignment.
          </p>
        </div>

        <Button
          variant="outline"
          className="rounded-2xl border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
          onClick={() => void handleLoadSampleData()}
        >
          <Sparkles className="h-4 w-4 text-indigo-600" />
          Muat Contoh Data Uji
        </Button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <Tabs defaultValue="ligan" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 rounded-2xl bg-white p-1.5 border shadow-sm">
          <TabsTrigger value="ligan" className="rounded-xl">
            Ligan ({ligands.length})
          </TabsTrigger>
          <TabsTrigger value="kantong" className="rounded-xl">
            Kantong &amp; Grid ({pockets.length})
          </TabsTrigger>
          <TabsTrigger value="docking" className="rounded-xl">
            Hasil Docking ({dockingResults.length})
          </TabsTrigger>
          <TabsTrigger value="plip" className="rounded-xl">
            Interaksi PLIP ({interactions.length})
          </TabsTrigger>
          <TabsTrigger value="alignment" className="rounded-xl">
            Alignment ({alignments.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: LIGAN */}
        <TabsContent value="ligan" className="space-y-4">
          <Card className="rounded-3xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Tambah Ligan / Kontrol Negatif</CardTitle>
                <CardDescription>Parameter fisikokimia &amp; status Lipinski</CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl"
                onClick={() =>
                  exportRowsToCsv(
                    'dockbuddy-ligands.csv',
                    ['Nama', 'PubChem CID', 'Kontrol Negatif', 'MW', 'LogP', 'Lipinski', 'SMILES'],
                    ligands.map((l) => [
                      l.name,
                      l.pubchemCid,
                      l.isNegativeControl ? 'Ya' : 'Tidak',
                      l.mw,
                      l.logP,
                      l.lipinskiPass ? 'Lolos' : 'Tidak',
                      l.smiles,
                    ]),
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                Ekspor CSV
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddLigand} className="grid gap-2.5 md:grid-cols-6">
                <Input
                  className="rounded-xl md:col-span-2"
                  value={ligName}
                  onChange={(e) => setLigName(e.target.value)}
                  placeholder="Nama ligan"
                  required
                />
                <Input
                  className="rounded-xl"
                  value={ligCid}
                  onChange={(e) => setLigCid(e.target.value)}
                  placeholder="PubChem CID"
                />
                <Input
                  className="rounded-xl"
                  type="number"
                  step="0.01"
                  value={ligMw}
                  onChange={(e) => setLigMw(e.target.value)}
                  placeholder="MW"
                />
                <Input
                  className="rounded-xl"
                  type="number"
                  step="0.01"
                  value={ligLogP}
                  onChange={(e) => setLigLogP(e.target.value)}
                  placeholder="LogP"
                />
                <label className="flex items-center gap-2 rounded-xl border px-3 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={ligNeg}
                    onChange={(e) => setLigNeg(e.target.checked)}
                    className="accent-rose-600"
                  />
                  Kontrol Negatif
                </label>
                <Input
                  className="rounded-xl md:col-span-5"
                  value={ligSmiles}
                  onChange={(e) => setLigSmiles(e.target.value)}
                  placeholder="SMILES (opsional)"
                />
                <Button type="submit" className="rounded-xl">
                  <Plus className="h-4 w-4" />
                  Tambah
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-violet-50 border-b">
                  <tr>
                    <th className="p-3 font-bold">Nama Ligan</th>
                    <th className="p-3 font-bold">CID</th>
                    <th className="p-3 font-bold">MW</th>
                    <th className="p-3 font-bold">LogP</th>
                    <th className="p-3 font-bold">Lipinski</th>
                    <th className="p-3 font-bold">Jenis</th>
                    <th className="p-3 font-bold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-white">
                  {ligands.map((l) => (
                    <tr key={l.id}>
                      <td className="p-3 font-bold">{l.name}</td>
                      <td className="p-3 font-mono">{l.pubchemCid || '—'}</td>
                      <td className="p-3">{l.mw}</td>
                      <td className="p-3">{l.logP}</td>
                      <td className="p-3">
                        <Badge variant={l.lipinskiPass ? 'success' : 'warning'}>
                          {l.lipinskiPass ? 'Lolos' : 'Pelanggaran'}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge variant={l.isNegativeControl ? 'danger' : 'violet'}>
                          {l.isNegativeControl ? 'Kontrol Negatif' : 'Kandidat'}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() =>
                            void saveCollection(
                              'ligands.json',
                              ligands.filter((x) => x.id !== l.id),
                            )
                          }
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 2: KANTONG & GRID BOX */}
        <TabsContent value="kantong" className="space-y-4">
          <Card className="rounded-3xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Koordinat Kantong Ikatan &amp; Grid Box (1DXX)</CardTitle>
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl"
                onClick={() =>
                  exportRowsToCsv(
                    'dockbuddy-pockets.csv',
                    ['Nama', 'Rantai', 'Metode', 'Center X/Y/Z', 'Size X/Y/Z', 'Skor', 'Residu Kunci'],
                    pockets.map((p) => [
                      p.name,
                      p.chain,
                      p.method,
                      `${p.centerX}, ${p.centerY}, ${p.centerZ}`,
                      `${p.sizeX}x${p.sizeY}x${p.sizeZ}`,
                      p.druggabilityScore,
                      p.keyResidues.join('; '),
                    ]),
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                Ekspor CSV
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddPocket} className="grid gap-2.5 md:grid-cols-6">
                <Input
                  className="rounded-xl md:col-span-2"
                  value={pktName}
                  onChange={(e) => setPktName(e.target.value)}
                  placeholder="Nama kantong"
                  required
                />
                <Input
                  className="rounded-xl"
                  value={pktChain}
                  onChange={(e) => setPktChain(e.target.value)}
                  placeholder="Rantai"
                />
                <Input
                  className="rounded-xl"
                  value={pktMethod}
                  onChange={(e) => setPktMethod(e.target.value)}
                  placeholder="Metode"
                />
                <Input
                  className="rounded-xl"
                  value={pktScore}
                  onChange={(e) => setPktScore(e.target.value)}
                  placeholder="Skor"
                />
                <Input
                  className="rounded-xl"
                  value={pktSize}
                  onChange={(e) => setPktSize(e.target.value)}
                  placeholder="Size (A)"
                />
                <Input
                  className="rounded-xl"
                  value={pktCx}
                  onChange={(e) => setPktCx(e.target.value)}
                  placeholder="Center X"
                />
                <Input
                  className="rounded-xl"
                  value={pktCy}
                  onChange={(e) => setPktCy(e.target.value)}
                  placeholder="Center Y"
                />
                <Input
                  className="rounded-xl"
                  value={pktCz}
                  onChange={(e) => setPktCz(e.target.value)}
                  placeholder="Center Z"
                />
                <Input
                  className="rounded-xl md:col-span-2"
                  value={pktResidues}
                  onChange={(e) => setPktResidues(e.target.value)}
                  placeholder="Residu kunci (pisah koma)"
                />
                <Button type="submit" className="rounded-xl">
                  <Plus className="h-4 w-4" />
                  Tambah
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sky-50 border-b">
                  <tr>
                    <th className="p-3 font-bold">Nama</th>
                    <th className="p-3 font-bold">Rantai</th>
                    <th className="p-3 font-bold">Center (X, Y, Z)</th>
                    <th className="p-3 font-bold">Size (Å)</th>
                    <th className="p-3 font-bold">Skor</th>
                    <th className="p-3 font-bold">Residu Kunci</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-white">
                  {pockets.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-bold">{p.name}</td>
                      <td className="p-3">{p.chain}</td>
                      <td className="p-3 font-mono">
                        {p.centerX}, {p.centerY}, {p.centerZ}
                      </td>
                      <td className="p-3 font-mono">
                        {p.sizeX} × {p.sizeY} × {p.sizeZ}
                      </td>
                      <td className="p-3 font-bold text-teal-700">{p.druggabilityScore}</td>
                      <td className="p-3">{p.keyResidues.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 3: HASIL DOCKING + RECHARTS */}
        <TabsContent value="docking" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="rounded-3xl lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FlaskConical className="h-4 w-4 text-teal-600" />
                  Input Hasil AutoDock Vina
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddDocking} className="space-y-2.5">
                  <select
                    value={dockLigId || ligands[0]?.id || ''}
                    onChange={(e) => setDockLigId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-input bg-white px-3 text-xs"
                  >
                    {ligands.length === 0 ? (
                      <option value="">(Tambahkan ligan dahulu)</option>
                    ) : (
                      ligands.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))
                    )}
                  </select>
                  <select
                    value={dockPktId || pockets[0]?.id || ''}
                    onChange={(e) => setDockPktId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-input bg-white px-3 text-xs"
                  >
                    {pockets.length === 0 ? (
                      <option value="">(Tambahkan kantong dahulu)</option>
                    ) : (
                      pockets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))
                    )}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      className="rounded-xl"
                      type="number"
                      value={dockSeed}
                      onChange={(e) => setDockSeed(e.target.value)}
                      placeholder="Seed"
                    />
                    <Input
                      className="rounded-xl"
                      type="number"
                      value={dockExh}
                      onChange={(e) => setDockExh(e.target.value)}
                      placeholder="Exhaustiveness"
                    />
                    <Input
                      className="rounded-xl"
                      type="number"
                      step="0.1"
                      value={dockAff}
                      onChange={(e) => setDockAff(e.target.value)}
                      placeholder="Afinitas (kcal/mol)"
                    />
                    <Input
                      className="rounded-xl"
                      type="number"
                      step="0.01"
                      value={dockRmsd}
                      onChange={(e) => setDockRmsd(e.target.value)}
                      placeholder="RMSD lb"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full rounded-xl"
                    disabled={ligands.length === 0 || pockets.length === 0}
                  >
                    <Plus className="h-4 w-4" />
                    Simpan Hasil Docking
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="rounded-3xl lg:col-span-3">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    Grafik Kekuatan Afinitas Ikatan (|-kcal/mol|)
                  </CardTitle>
                  <CardDescription>Semakin tinggi batang grafik = energi ikatan makin kuat</CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() =>
                      exportRowsToCsv(
                        'dockbuddy-hasil-docking.csv',
                        ['Ligan', 'Kantong', 'Seed', 'Exhaustiveness', 'Afinitas (kcal/mol)', 'RMSD lb'],
                        dockingResults.map((d) => [
                          ligands.find((l) => l.id === d.ligandId)?.name || d.ligandId,
                          pockets.find((p) => p.id === d.pocketId)?.name || d.pocketId,
                          d.seed,
                          d.exhaustiveness,
                          d.bestAffinityKcalMol,
                          d.rmsdLb,
                        ]),
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </Button>
                  {ENV.enableSheetsExport && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl"
                      onClick={async () => {
                        const res = await exportTableToGoogleSheets({
                          title: 'DockBuddy - Hasil Docking 1DXX',
                          headers: ['Ligan', 'Kantong', 'Seed', 'Afinitas (kcal/mol)'],
                          rows: dockingResults.map((d) => [
                            ligands.find((l) => l.id === d.ligandId)?.name || d.ligandId,
                            pockets.find((p) => p.id === d.pocketId)?.name || d.pocketId,
                            d.seed,
                            d.bestAffinityKcalMol,
                          ]),
                          targetFolderId: project.subfolderIds['06_analisis'],
                        });
                        notify(`Diekspor ke Google Sheets: ${res.spreadsheetUrl}`);
                      }}
                    >
                      Sheets
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="h-64">
                {dockingChartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Tambahkan data docking atau klik "Muat Contoh Data Uji" untuk melihat grafik.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dockingChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip
                        formatter={(_v, _n, props) => [
                          `${props?.payload?.affinityRaw} kcal/mol`,
                          'Binding Affinity',
                        ]}
                      />
                      <Bar dataKey="affinityAbs" fill="#14b8a6" radius={[10, 10, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 4: INTERAKSI PLIP */}
        <TabsContent value="plip" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="rounded-3xl lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Tambah Interaksi PLIP</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddInteraction} className="space-y-2.5">
                  <select
                    value={intDockId || dockingResults[0]?.id || ''}
                    onChange={(e) => setIntDockId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-input bg-white px-3 text-xs"
                  >
                    {dockingResults.length === 0 ? (
                      <option value="">(Tambahkan hasil docking dahulu)</option>
                    ) : (
                      dockingResults.map((d) => {
                        const l = ligands.find((x) => x.id === d.ligandId);
                        return (
                          <option key={d.id} value={d.id}>
                            {l?.name || d.ligandId} ({d.bestAffinityKcalMol} kcal/mol)
                          </option>
                        );
                      })
                    )}
                  </select>
                  <select
                    value={intType}
                    onChange={(e) =>
                      setIntType(e.target.value as InteractionItem['interactionType'])
                    }
                    className="h-9 w-full rounded-xl border border-input bg-white px-3 text-xs"
                  >
                    <option value="Hydrogen Bond">Hydrogen Bond</option>
                    <option value="Hydrophobic">Hydrophobic</option>
                    <option value="Pi-Stacking">Pi-Stacking</option>
                    <option value="Salt Bridge">Salt Bridge</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      className="rounded-xl"
                      value={intResName}
                      onChange={(e) => setIntResName(e.target.value)}
                      placeholder="Residu (ARG)"
                    />
                    <Input
                      className="rounded-xl"
                      type="number"
                      value={intResNum}
                      onChange={(e) => setIntResNum(e.target.value)}
                      placeholder="No."
                    />
                    <Input
                      className="rounded-xl"
                      type="number"
                      step="0.1"
                      value={intDist}
                      onChange={(e) => setIntDist(e.target.value)}
                      placeholder="Jarak (A)"
                    />
                  </div>
                  <Input
                    className="rounded-xl"
                    value={intChain}
                    onChange={(e) => setIntChain(e.target.value)}
                    placeholder="Rantai (A)"
                  />
                  <Button
                    type="submit"
                    className="w-full rounded-xl"
                    disabled={dockingResults.length === 0}
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Interaksi
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="rounded-3xl lg:col-span-3">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Distribusi Jenis Interaksi PLIP</CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() =>
                    exportRowsToCsv(
                      'dockbuddy-interaksi-plip.csv',
                      ['Jenis', 'Residu', 'Nomor', 'Rantai', 'Jarak (A)'],
                      interactions.map((i) => [
                        i.interactionType,
                        i.residueName,
                        i.residueNumber,
                        i.chain,
                        i.distanceAngstrom,
                      ]),
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </Button>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={interactionCounts}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="jumlah" fill="#8b5cf6" radius={[10, 10, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 5: ALIGNMENT */}
        <TabsContent value="alignment" className="space-y-4">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="text-base">Sekuens Alignment Manusia vs Anjing (1DXX)</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddAlignment} className="grid gap-2.5 md:grid-cols-6">
                <Input
                  className="rounded-xl md:col-span-2"
                  value={alnRegion}
                  onChange={(e) => setAlnRegion(e.target.value)}
                  placeholder="Domain / Region"
                  required
                />
                <Input
                  className="rounded-xl"
                  value={alnHuman}
                  onChange={(e) => setAlnHuman(e.target.value)}
                  placeholder="Rentang Manusia"
                />
                <Input
                  className="rounded-xl"
                  value={alnDog}
                  onChange={(e) => setAlnDog(e.target.value)}
                  placeholder="Rentang Anjing"
                />
                <Input
                  className="rounded-xl"
                  value={alnIdPct}
                  onChange={(e) => setAlnIdPct(e.target.value)}
                  placeholder="% Identitas"
                />
                <Input
                  className="rounded-xl"
                  value={alnSimPct}
                  onChange={(e) => setAlnSimPct(e.target.value)}
                  placeholder="% Similaritas"
                />
                <Input
                  className="rounded-xl md:col-span-5"
                  value={alnRes}
                  onChange={(e) => setAlnRes(e.target.value)}
                  placeholder="Residu lestari (pisah koma)"
                />
                <Button type="submit" className="rounded-xl">
                  <Plus className="h-4 w-4" />
                  Tambah
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-emerald-50 border-b">
                  <tr>
                    <th className="p-3 font-bold">Region</th>
                    <th className="p-3 font-bold">Manusia</th>
                    <th className="p-3 font-bold">Anjing</th>
                    <th className="p-3 font-bold">Identitas</th>
                    <th className="p-3 font-bold">Similaritas</th>
                    <th className="p-3 font-bold">Residu Lestari</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-white">
                  {alignments.map((a) => (
                    <tr key={a.id}>
                      <td className="p-3 font-bold">{a.regionName}</td>
                      <td className="p-3 font-mono">{a.humanRange}</td>
                      <td className="p-3 font-mono">{a.dogRange}</td>
                      <td className="p-3 font-bold text-emerald-700">{a.identityPercent}%</td>
                      <td className="p-3">{a.similarityPercent}%</td>
                      <td className="p-3">{a.conservedKeyResidues.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}
