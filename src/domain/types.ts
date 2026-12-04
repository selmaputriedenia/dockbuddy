import type { z } from 'zod';
import {
  AlignmentSchema,
  CollectionIndexSchema,
  CollectionSchemas,
  DeliverableSchema,
  DockingResultSchema,
  DocIndexItemSchema,
  FileIndexItemSchema,
  HandoffSchema,
  InteractionSchema,
  LigandSchema,
  LogEntrySchema,
  MemberIdSchema,
  MemberSchema,
  NotificationSchema,
  PocketSchema,
  ProjectSchema,
  QcItemSchema,
  ReviewSchema,
  RiskSchema,
  SoftLockSchema,
  TaskSchema,
  TaskStatusSchema,
  ToolVersionSchema,
} from './schemas';

export type MemberId = z.infer<typeof MemberIdSchema>;
export type ProjectData = z.infer<typeof ProjectSchema>;
export type Member = z.infer<typeof MemberSchema>;
export type Task = z.infer<typeof TaskSchema>;
export type TaskStatus = z.infer<typeof TaskStatusSchema>;
export type Review = z.infer<typeof ReviewSchema>;
export type Handoff = z.infer<typeof HandoffSchema>;
export type FileIndexItem = z.infer<typeof FileIndexItemSchema>;
export type DocIndexItem = z.infer<typeof DocIndexItemSchema>;
export type LogEntry = z.infer<typeof LogEntrySchema>;
export type ToolVersion = z.infer<typeof ToolVersionSchema>;
export type RiskItem = z.infer<typeof RiskSchema>;
export type Ligand = z.infer<typeof LigandSchema>;
export type Pocket = z.infer<typeof PocketSchema>;
export type DockingResult = z.infer<typeof DockingResultSchema>;
export type InteractionItem = z.infer<typeof InteractionSchema>;
export type AlignmentItem = z.infer<typeof AlignmentSchema>;
export type QcItem = z.infer<typeof QcItemSchema>;
export type Deliverable = z.infer<typeof DeliverableSchema>;
export type NotificationItem = z.infer<typeof NotificationSchema>;
export type SoftLock = z.infer<typeof SoftLockSchema>;
export type CollectionIndex = z.infer<typeof CollectionIndexSchema>;

export type CollectionMap = {
  'project.json': z.infer<(typeof CollectionSchemas)['project.json']>;
  'members.json': z.infer<(typeof CollectionSchemas)['members.json']>;
  'tasks.json': z.infer<(typeof CollectionSchemas)['tasks.json']>;
  'reviews.json': z.infer<(typeof CollectionSchemas)['reviews.json']>;
  'handoffs.json': z.infer<(typeof CollectionSchemas)['handoffs.json']>;
  'files_index.json': z.infer<(typeof CollectionSchemas)['files_index.json']>;
  'docs_index.json': z.infer<(typeof CollectionSchemas)['docs_index.json']>;
  'log.json': z.infer<(typeof CollectionSchemas)['log.json']>;
  'tool_versions.json': z.infer<(typeof CollectionSchemas)['tool_versions.json']>;
  'risks.json': z.infer<(typeof CollectionSchemas)['risks.json']>;
  'ligands.json': z.infer<(typeof CollectionSchemas)['ligands.json']>;
  'pockets.json': z.infer<(typeof CollectionSchemas)['pockets.json']>;
  'docking_results.json': z.infer<(typeof CollectionSchemas)['docking_results.json']>;
  'interactions.json': z.infer<(typeof CollectionSchemas)['interactions.json']>;
  'alignment.json': z.infer<(typeof CollectionSchemas)['alignment.json']>;
  'qc.json': z.infer<(typeof CollectionSchemas)['qc.json']>;
  'deliverables.json': z.infer<(typeof CollectionSchemas)['deliverables.json']>;
  'notifications.json': z.infer<(typeof CollectionSchemas)['notifications.json']>;
};

export interface JsonEnvelope<T> {
  schemaVersion: number;
  updatedAt: string;
  revision: number;
  updatedBy: string;
  data: T;
}
