/**
 * F3-0 方案对象（dqf-tracker）：驾驶员引用 + 分配人 + 质检里程碑 + 临时补位。
 *
 * 方案只保存引用与排期，不复制证件日期，避免与 dqf_tracker_v1 双写不一致。
 * 键位：dqf_tracker_plan_current（与既有 dqf_tracker_v1 同前缀）。
 */

import { SITE_ID, hasUnsafeKeys, type DriverRecord } from './schema';
import { isValidDateOnly } from '../calc/date';

export const PLAN_STORAGE_KEY = 'dqf_tracker_plan_current';
export const PLAN_SCHEMA_VERSION = 1 as const;

export type PlanSource = 'manual' | 'url_prefill' | 'import';

export interface PlanDriverRef {
  uuid: string;
  label: string;
  isCdlDriver: boolean;
}

export interface PlanQcMilestones {
  auditDueOn?: string;
  qcReviewOn?: string;
  readyForAuditOn?: string;
}

export interface PlanTempAssignment {
  driverUuid?: string;
  note: string;
  from?: string;
  to?: string;
}

export interface PlanCurrentV1 {
  schemaVersion: typeof PLAN_SCHEMA_VERSION;
  siteId: typeof SITE_ID;
  updatedAt: string;
  source: PlanSource;
  driverRefs: PlanDriverRef[];
  assignees: Record<string, string>;
  qcMilestones: PlanQcMilestones;
  temps: PlanTempAssignment[];
}

function cleanDate(value: unknown): string | undefined {
  return typeof value === 'string' && isValidDateOnly(value) ? value : undefined;
}

function sanitizeMilestones(raw: unknown): PlanQcMilestones {
  if (!raw || typeof raw !== 'object') return {};
  const source = raw as Record<string, unknown>;
  return {
    auditDueOn: cleanDate(source.auditDueOn),
    qcReviewOn: cleanDate(source.qcReviewOn),
    readyForAuditOn: cleanDate(source.readyForAuditOn),
  };
}

function sanitizeAssignees(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim().slice(0, 60);
    if (key && trimmed) out[key] = trimmed;
  }
  return out;
}

function sanitizeTemps(raw: unknown): PlanTempAssignment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 20)
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const temp = item as Record<string, unknown>;
      return {
        driverUuid: typeof temp.driverUuid === 'string' ? temp.driverUuid : undefined,
        note: typeof temp.note === 'string' ? temp.note.trim().slice(0, 200) : '',
        from: cleanDate(temp.from),
        to: cleanDate(temp.to),
      };
    })
    .filter((temp) => Boolean(temp.note || temp.from || temp.to));
}

function driverRefs(drivers: Pick<DriverRecord, 'uuid' | 'label' | 'isCdlDriver'>[]): PlanDriverRef[] {
  return drivers.slice(0, 5).map((driver) => ({
    uuid: driver.uuid,
    label: driver.label.slice(0, 30),
    isCdlDriver: Boolean(driver.isCdlDriver),
  }));
}

export function loadPlanCurrent(): PlanCurrentV1 | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      hasUnsafeKeys(parsed) ||
      (parsed as { schemaVersion?: unknown }).schemaVersion !== PLAN_SCHEMA_VERSION
    ) {
      return null;
    }
    const record = parsed as Partial<PlanCurrentV1>;
    return {
      schemaVersion: PLAN_SCHEMA_VERSION,
      siteId: SITE_ID,
      updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : new Date().toISOString(),
      source:
        record.source === 'import' || record.source === 'url_prefill' ? record.source : 'manual',
      driverRefs: Array.isArray(record.driverRefs)
        ? record.driverRefs
            .filter((ref) => ref && typeof ref === 'object' && typeof ref.uuid === 'string')
            .slice(0, 5)
            .map((ref) => ({
              uuid: ref.uuid,
              label: typeof ref.label === 'string' ? ref.label.slice(0, 30) : '',
              isCdlDriver: Boolean(ref.isCdlDriver),
            }))
        : [],
      assignees: sanitizeAssignees(record.assignees),
      qcMilestones: sanitizeMilestones(record.qcMilestones),
      temps: sanitizeTemps(record.temps),
    };
  } catch {
    return null;
  }
}

export function savePlanCurrent(plan: PlanCurrentV1): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

export function updatePlanCurrent(patch: Partial<Omit<PlanCurrentV1, 'schemaVersion' | 'siteId'>>): PlanCurrentV1 | null {
  const current = loadPlanCurrent();
  if (!current) return null;
  const next: PlanCurrentV1 = {
    ...current,
    ...patch,
    schemaVersion: PLAN_SCHEMA_VERSION,
    siteId: SITE_ID,
    updatedAt: new Date().toISOString(),
  };
  return savePlanCurrent(next) ? next : null;
}

/** 每次 tracker 保存成功后同步驾驶员引用；分配人 / 里程碑 / 临时补位保持不变。 */
export function syncPlanFromDrivers(
  drivers: Pick<DriverRecord, 'uuid' | 'label' | 'isCdlDriver'>[],
  source: PlanSource,
): PlanCurrentV1 | null {
  const previous = loadPlanCurrent();
  const next: PlanCurrentV1 = {
    schemaVersion: PLAN_SCHEMA_VERSION,
    siteId: SITE_ID,
    updatedAt: new Date().toISOString(),
    source,
    driverRefs: driverRefs(drivers),
    assignees: previous?.assignees ?? {},
    qcMilestones: previous?.qcMilestones ?? {},
    temps: previous?.temps ?? [],
  };
  return savePlanCurrent(next) ? next : null;
}

export function clearPlanCurrent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PLAN_STORAGE_KEY);
  } catch {
    /* 存储不可用时忽略 */
  }
}
