import { DOC_TYPES } from '../rules/dqf';
import {
  AUDIT_LOG_LIMIT,
  createUuid,
  type AuditLogChange,
  type AuditLogEntry,
  type AuditLogKind,
  type DriverRecord,
  type TrackedDateField,
} from './schema';

// F3-6 功能⑥：历史更新日志。只记录本地数据的变化（司机增删 / 日期变化 / 文件导入），
// 与现有数据同级别的本地隐私面；不上报、不离开浏览器。

const TRACKED_FIELDS: TrackedDateField[] = [
  'issuedOn',
  'expiresOn',
  'lastPulledOn',
  'completedOn',
  'verifiedOn',
];

function labelOf(driver: DriverRecord): string {
  return driver.label.trim() || 'Unnamed driver';
}

function normalize(value: string | undefined): string | null {
  return value && value.trim() ? value : null;
}

function makeEntry(
  kind: AuditLogKind,
  driver: DriverRecord,
  now: string,
  summary: string,
): AuditLogEntry {
  return {
    uuid: createUuid(),
    timestamp: now,
    kind,
    driverUuid: driver.uuid,
    driverLabel: labelOf(driver),
    summary,
  };
}

function diffDriverDates(before: DriverRecord, after: DriverRecord): AuditLogChange[] {
  const changes: AuditLogChange[] = [];
  for (const docType of DOC_TYPES) {
    const beforeDoc = before.documents[docType];
    const afterDoc = after.documents[docType];
    for (const field of TRACKED_FIELDS) {
      const from = normalize(beforeDoc?.[field]);
      const to = normalize(afterDoc?.[field]);
      if (from !== to) changes.push({ docType, field, from, to });
    }
  }
  return changes;
}

/**
 * 以上次成功保存的 drivers 为基准计算变化。
 * 基准必须是 saved 快照而非当前渲染值（debounce 后二者相等会导致空 diff）。
 */
export function diffDrivers(
  prev: DriverRecord[],
  next: DriverRecord[],
  now: string,
): AuditLogEntry[] {
  const entries: AuditLogEntry[] = [];
  const prevById = new Map(prev.map((driver) => [driver.uuid, driver]));
  const nextById = new Map(next.map((driver) => [driver.uuid, driver]));

  for (const driver of next) {
    if (!prevById.has(driver.uuid)) {
      entries.push(makeEntry('driver_added', driver, now, `Added ${labelOf(driver)}.`));
    }
  }

  for (const driver of prev) {
    if (!nextById.has(driver.uuid)) {
      entries.push(makeEntry('driver_removed', driver, now, `Removed ${labelOf(driver)}.`));
    }
  }

  for (const driver of next) {
    const before = prevById.get(driver.uuid);
    if (!before) continue;
    const changes = diffDriverDates(before, driver);
    if (changes.length > 0) {
      entries.push({
        ...makeEntry(
          'dates_changed',
          driver,
          now,
          `Updated ${changes.length} date${changes.length === 1 ? '' : 's'} for ${labelOf(driver)}.`,
        ),
        changes,
      });
    }
  }

  return entries;
}

/** 文件导入只记一条汇总，不做逐字段 diff（避免一次导入刷几十条日志）。 */
export function summarizeImport(driverCount: number, now: string): AuditLogEntry {
  return {
    uuid: createUuid(),
    timestamp: now,
    kind: 'imported',
    summary: `Imported ${driverCount} driver${driverCount === 1 ? '' : 's'} from a file.`,
  };
}

/** 新条目置前（时间倒序），超出上限丢弃最旧条目。空追加返回原数组。 */
export function appendAuditLog(
  log: AuditLogEntry[],
  entries: AuditLogEntry[],
  limit: number = AUDIT_LOG_LIMIT,
): AuditLogEntry[] {
  if (entries.length === 0) return log;
  return [...entries, ...log].slice(0, limit);
}
