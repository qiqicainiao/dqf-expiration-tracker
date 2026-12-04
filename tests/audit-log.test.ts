// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { appendAuditLog, diffDrivers, summarizeImport } from '../src/lib/storage/audit-log';
import {
  AUDIT_LOG_LIMIT,
  SITE_ID,
  type AuditLogEntry,
  type DriverRecord,
} from '../src/lib/storage/schema';

const NOW = '2026-12-03T10:00:00.000Z';

function makeDriver(uuid: string, label: string, expiresOn?: string): DriverRecord {
  return {
    uuid,
    timestamp: '2026-01-01T00:00:00.000Z',
    schemaVersion: 2,
    siteId: SITE_ID,
    label,
    isCdlDriver: true,
    documents: expiresOn
      ? {
          medical: {
            uuid: `doc-${uuid}`,
            timestamp: '2026-01-01T00:00:00.000Z',
            schemaVersion: 2,
            siteId: SITE_ID,
            type: 'medical',
            expiresOn,
          },
        }
      : {},
  };
}

describe('diffDrivers', () => {
  it('records an added driver with a label snapshot', () => {
    const entries = diffDrivers([], [makeDriver('d1', 'Driver One', '2027-01-01')], NOW);
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe('driver_added');
    expect(entries[0].driverUuid).toBe('d1');
    expect(entries[0].driverLabel).toBe('Driver One');
    expect(entries[0].summary).toContain('Added Driver One');
    expect(entries[0].timestamp).toBe(NOW);
  });

  it('records a removed driver even though it no longer exists in next', () => {
    const entries = diffDrivers([makeDriver('d1', 'Driver One', '2027-01-01')], [], NOW);
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe('driver_removed');
    expect(entries[0].driverLabel).toBe('Driver One');
  });

  it('returns nothing when nothing changed', () => {
    const before = [makeDriver('d1', 'Driver One', '2027-01-01')];
    const after = [makeDriver('d1', 'Driver One', '2027-01-01')];
    expect(diffDrivers(before, after, NOW)).toEqual([]);
  });

  it('records a single date change with from/to', () => {
    const entries = diffDrivers(
      [makeDriver('d1', 'Driver One', '2027-01-01')],
      [makeDriver('d1', 'Driver One', '2028-02-02')],
      NOW,
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe('dates_changed');
    expect(entries[0].changes).toEqual([
      { docType: 'medical', field: 'expiresOn', from: '2027-01-01', to: '2028-02-02' },
    ]);
  });

  it('groups multiple changed documents into one entry per driver', () => {
    const before = makeDriver('d1', 'Driver One', '2027-01-01');
    const after = makeDriver('d1', 'Driver One', '2028-02-02');
    after.documents.mvr = {
      uuid: 'doc-mvr',
      timestamp: NOW,
      schemaVersion: 2,
      siteId: SITE_ID,
      type: 'mvr',
      lastPulledOn: '2026-11-01',
    };
    const entries = diffDrivers([before], [after], NOW);
    expect(entries).toHaveLength(1);
    expect(entries[0].changes).toHaveLength(2);
    expect(entries[0].summary).toContain('2 dates');
  });

  it('records a cleared date as a change to null', () => {
    const entries = diffDrivers(
      [makeDriver('d1', 'Driver One', '2027-01-01')],
      [makeDriver('d1', 'Driver One')],
      NOW,
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].changes).toEqual([
      { docType: 'medical', field: 'expiresOn', from: '2027-01-01', to: null },
    ]);
  });

  it('produces no fake added entry after an undo (saved baseline restored)', () => {
    const saved = [makeDriver('d1', 'Driver One', '2027-01-01')];
    const restored = [makeDriver('d1', 'Driver One', '2027-01-01')];
    expect(diffDrivers(saved, restored, NOW)).toEqual([]);
  });

  it('ignores label-only changes to avoid noise', () => {
    expect(
      diffDrivers(
        [makeDriver('d1', 'Driver One', '2027-01-01')],
        [makeDriver('d1', 'Renamed', '2027-01-01')],
        NOW,
      ),
    ).toEqual([]);
  });

  it('falls back to Unnamed driver for empty labels', () => {
    const entries = diffDrivers([], [makeDriver('d1', '  ', '2027-01-01')], NOW);
    expect(entries[0].driverLabel).toBe('Unnamed driver');
  });
});

describe('summarizeImport', () => {
  it('records a single summary entry without per-field diffs', () => {
    const entry = summarizeImport(3, NOW);
    expect(entry.kind).toBe('imported');
    expect(entry.summary).toContain('3 drivers');
    expect(entry.changes).toBeUndefined();
    expect(entry.driverUuid).toBeUndefined();
  });

  it('uses singular wording for one driver', () => {
    expect(summarizeImport(1, NOW).summary).toContain('1 driver from a file');
  });
});

describe('appendAuditLog', () => {
  const entry = (uuid: string): AuditLogEntry => ({
    uuid,
    timestamp: NOW,
    kind: 'imported',
    summary: `Entry ${uuid}`,
  });

  it('prepends new entries newest-first', () => {
    const log = [entry('old')];
    const next = appendAuditLog(log, [entry('new1'), entry('new2')]);
    expect(next.map((item) => item.uuid)).toEqual(['new1', 'new2', 'old']);
  });

  it('returns the original array when there is nothing to append', () => {
    const log = [entry('old')];
    expect(appendAuditLog(log, [])).toBe(log);
  });

  it('caps the log at the limit and drops the oldest entries', () => {
    const log = Array.from({ length: AUDIT_LOG_LIMIT }, (_, index) => entry(`old-${index}`));
    const next = appendAuditLog(log, [entry('new1'), entry('new2')]);
    expect(next).toHaveLength(AUDIT_LOG_LIMIT);
    expect(next[0].uuid).toBe('new1');
    expect(next[1].uuid).toBe('new2');
    expect(next.some((item) => item.uuid === `old-${AUDIT_LOG_LIMIT - 1}`)).toBe(false);
  });
});
