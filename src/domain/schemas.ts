import { z } from 'zod';

export function createEnvelopeSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    schemaVersion: z.number().int().positive(),
    updatedAt: z.string(),
    revision: z.number().int().nonnegative(),
    updatedBy: z.string(),
    data: dataSchema,
  });
}

export const SoftLockSchema = z.object({
  entityKey: z.string(),
  userId: z.string(),
  userName: z.string(),
  acquiredAt: z.string(),
  expiresAt: z.string(),
});

export const CollectionIndexSchema = z.object({
  schemaVersion: z.number().int().positive(),
  updatedAt: z.string(),
  orderedIds: z.array(z.string()),
  fileMap: z.record(z.string(), z.string()),
});

export const SubfolderMapSchema = z.object({
  '01_literatur': z.string(),
  '02_protein': z.string(),
  '03_ligan': z.string(),
  '04_binding_site': z.string(),
  '05_docking': z.string(),
  '06_analisis': z.string(),
  '07_laporan': z.string(),
  _dockbuddy_data: z.string(),
});

export const ProjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string(),
  pdbReference: z.string(),
  rootFolderId: z.string(),
  rootFolderName: z.string(),
  subfolderIds: SubfolderMapSchema,
  currentPhase: z.number().int().min(1).max(4),
  startDate: z.string(),
  targetEndDate: z.string(),
  createdAt: z.string(),
});

export const MemberRoleCodeSchema = z.enum(['Anggota 1', 'Anggota 2', 'Anggota 3']);
export const MemberIdSchema = z.enum(['a1', 'a2', 'a3']);

export const MemberSchema = z.object({
  id: MemberIdSchema,
  roleCode: MemberRoleCodeSchema,
  name: z.string(),
  email: z.string().email().or(z.literal('')),
  focusArea: z.string(),
  isOwner: z.boolean(),
  reviewsMemberId: MemberIdSchema,
  colorToken: z.enum(['sky', 'violet', 'emerald']),
  updatedAt: z.string(),
});

export const RaciValueSchema = z.enum(['R', 'S', 'K', '-']);
export const TaskStatusSchema = z.enum([
  'Belum mulai',
  'Dikerjakan',
  'Menunggu review',
  'Selesai',
]);

export const TaskChecklistItemSchema = z.object({
  id: z.string(),
  text: z.string(),
  done: z.boolean(),
});

export const TaskCommentSchema = z.object({
  id: z.string(),
  authorId: MemberIdSchema,
  text: z.string(),
  createdAt: z.string(),
});

export const TaskSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  code: z.string(),
  title: z.string(),
  phase: z.number().int().min(1).max(4),
  laneOwner: MemberIdSchema,
  raci: z.object({
    a1: RaciValueSchema,
    a2: RaciValueSchema,
    a3: RaciValueSchema,
  }),
  status: TaskStatusSchema,
  dependsOn: z.array(z.string()),
  checklist: z.array(TaskChecklistItemSchema),
  expectedOutput: z.string(),
  doneCriteria: z.string(),
  dueDate: z.string(),
  driveFileIds: z.array(z.string()),
  comments: z.array(TaskCommentSchema),
  updatedAt: z.string(),
});

export const ReviewSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  submittedBy: MemberIdSchema,
  reviewerId: MemberIdSchema,
  status: z.enum(['Menunggu', 'Disetujui', 'Perlu Revisi']),
  notes: z.string(),
  createdAt: z.string(),
  decidedAt: z.string().nullable(),
  updatedAt: z.string(),
});

export const HandoffSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  code: z.string(),
  title: z.string(),
  fromMemberId: MemberIdSchema,
  toMemberId: MemberIdSchema,
  relatedTaskId: z.string(),
  artifactFileIds: z.array(z.string()),
  summary: z.string(),
  verificationChecklist: z.array(TaskChecklistItemSchema),
  status: z.enum(['Menunggu', 'Diterima', 'Ditolak']),
  notes: z.string(),
  createdAt: z.string(),
  acceptedAt: z.string().nullable(),
  updatedAt: z.string(),
});

export const FileIndexItemSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  driveFileId: z.string(),
  name: z.string(),
  folderKey: z.enum([
    '01_literatur',
    '02_protein',
    '03_ligan',
    '04_binding_site',
    '05_docking',
    '06_analisis',
    '07_laporan',
  ]),
  mimeType: z.string(),
  sizeBytes: z.number().nonnegative(),
  linkedTaskIds: z.array(z.string()),
  tags: z.array(z.string()),
  uploadedBy: MemberIdSchema,
  webViewLink: z.string(),
  notes: z.string(),
  updatedAt: z.string(),
});

export const DocIndexItemSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  googleDocId: z.string(),
  title: z.string(),
  category: z.enum(['Notulen', 'Protokol', 'Catatan Analisis', 'Draft Laporan']),
  linkedTaskId: z.string().nullable(),
  webViewLink: z.string(),
  lastSyncedSummary: z.string().optional(),
  createdBy: MemberIdSchema,
  updatedAt: z.string(),
});

export const LogEntrySchema = z.object({
  id: z.string(),
  type: z.enum(['Keputusan Ilmiah', 'Review', 'Handoff', 'Sistem']),
  title: z.string(),
  rationale: z.string(),
  impactedTaskIds: z.array(z.string()),
  actorId: MemberIdSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ToolVersionSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  toolName: z.string(),
  version: z.string(),
  environment: z.string(),
  verifiedBy: MemberIdSchema,
  notes: z.string(),
  updatedAt: z.string(),
});

export const RiskSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  title: z.string(),
  category: z.enum(['Teknis', 'Data/Biologi', 'Kolaborasi', 'Jadwal']),
  likelihood: z.enum(['Rendah', 'Sedang', 'Tinggi']),
  impact: z.enum(['Rendah', 'Sedang', 'Tinggi']),
  mitigation: z.string(),
  ownerId: MemberIdSchema,
  status: z.enum(['Aktif', 'Termitigasi', 'Terjadi']),
  updatedAt: z.string(),
});

export const LigandSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  name: z.string(),
  pubchemCid: z.string(),
  smiles: z.string(),
  isNegativeControl: z.boolean(),
  mw: z.number(),
  logP: z.number(),
  hbd: z.number().int(),
  hba: z.number().int(),
  lipinskiPass: z.boolean(),
  pdbqtFileId: z.string().nullable(),
  status: z.enum(['Kandidat', 'Siap Docking', 'Dieliminasi']),
  notes: z.string(),
  updatedAt: z.string(),
});

export const PocketSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  name: z.string(),
  chain: z.string(),
  method: z.string(),
  centerX: z.number(),
  centerY: z.number(),
  centerZ: z.number(),
  sizeX: z.number(),
  sizeY: z.number(),
  sizeZ: z.number(),
  druggabilityScore: z.number(),
  keyResidues: z.array(z.string()),
  status: z.enum(['Kandidat', 'Tervalidasi', 'Diarsipkan']),
  updatedAt: z.string(),
});

export const DockingResultSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  ligandId: z.string(),
  pocketId: z.string(),
  seed: z.number().int(),
  exhaustiveness: z.number().int(),
  bestAffinityKcalMol: z.number(),
  rmsdLb: z.number(),
  rmsdUb: z.number(),
  outputFileId: z.string().nullable(),
  logFileId: z.string().nullable(),
  status: z.enum(['Valid', 'Perlu Ulang', 'Ditolak']),
  updatedAt: z.string(),
});

export const InteractionSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  dockingResultId: z.string(),
  interactionType: z.enum([
    'Hydrogen Bond',
    'Hydrophobic',
    'Pi-Stacking',
    'Salt Bridge',
    'Lainnya',
  ]),
  residueName: z.string(),
  residueNumber: z.number().int(),
  chain: z.string(),
  distanceAngstrom: z.number(),
  figureFileId: z.string().nullable(),
  notes: z.string(),
  updatedAt: z.string(),
});

export const AlignmentSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  regionName: z.string(),
  humanRange: z.string(),
  dogRange: z.string(),
  identityPercent: z.number(),
  similarityPercent: z.number(),
  conservedKeyResidues: z.array(z.string()),
  notes: z.string(),
  sourceFileId: z.string().nullable(),
  updatedAt: z.string(),
});

export const QcItemSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  category: z.string(),
  criterion: z.string(),
  targetThreshold: z.string(),
  observedValue: z.string(),
  passed: z.boolean(),
  verifiedBy: MemberIdSchema.nullable(),
  taskId: z.string().nullable(),
  updatedAt: z.string(),
});

export const DeliverableSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(1),
  updatedBy: z.string().default('a1'),
  title: z.string(),
  type: z.enum(['Gambar Render', 'Tabel Data', 'Laporan Akhir', 'Presentasi']),
  folderKey: z.enum([
    '01_literatur',
    '02_protein',
    '03_ligan',
    '04_binding_site',
    '05_docking',
    '06_analisis',
    '07_laporan',
  ]),
  driveFileId: z.string().nullable(),
  googleDocId: z.string().nullable(),
  picMemberId: MemberIdSchema,
  status: z.enum(['Belum', 'Draft', 'Siap Review', 'Final']),
  updatedAt: z.string(),
});

export const NotificationSchema = z.object({
  id: z.string(),
  recipientMemberId: MemberIdSchema,
  type: z.enum(['review_request', 'review_result', 'handoff', 'comment', 'conflict']),
  message: z.string(),
  targetRoute: z.string(),
  read: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CollectionSchemas = {
  'project.json': createEnvelopeSchema(ProjectSchema),
  'members.json': createEnvelopeSchema(z.array(MemberSchema)),
  'tasks.json': createEnvelopeSchema(z.array(TaskSchema)),
  'reviews.json': createEnvelopeSchema(z.array(ReviewSchema)),
  'handoffs.json': createEnvelopeSchema(z.array(HandoffSchema)),
  'files_index.json': createEnvelopeSchema(z.array(FileIndexItemSchema)),
  'docs_index.json': createEnvelopeSchema(z.array(DocIndexItemSchema)),
  'log.json': createEnvelopeSchema(z.array(LogEntrySchema)),
  'tool_versions.json': createEnvelopeSchema(z.array(ToolVersionSchema)),
  'risks.json': createEnvelopeSchema(z.array(RiskSchema)),
  'ligands.json': createEnvelopeSchema(z.array(LigandSchema)),
  'pockets.json': createEnvelopeSchema(z.array(PocketSchema)),
  'docking_results.json': createEnvelopeSchema(z.array(DockingResultSchema)),
  'interactions.json': createEnvelopeSchema(z.array(InteractionSchema)),
  'alignment.json': createEnvelopeSchema(z.array(AlignmentSchema)),
  'qc.json': createEnvelopeSchema(z.array(QcItemSchema)),
  'deliverables.json': createEnvelopeSchema(z.array(DeliverableSchema)),
  'notifications.json': createEnvelopeSchema(z.array(NotificationSchema)),
} as const;
