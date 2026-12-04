// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  buildCsvTemplate,
  parseCsvDrivers,
  parseCsvRows,
} from '../src/lib/storage/import-export';

const HEADER =
  'label,is_cdl,medical_issued,medical_expires,mvr_last_pulled,cdl_expires,annual_review_completed,road_test_completed,employment_verified';

function csvWith(rows: string[]): string {
  return [HEADER, ...rows].join('\n');
}

describe('parseCsvRows', () => {
  it('parses plain rows and skips empty lines', () => {
    expect(parseCsvRows('a,b\n\n1,2\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('handles quoted commas and escaped quotes', () => {
    expect(parseCsvRows('"Doe, John","say ""hi""",x')).toEqual([
      ['Doe, John', 'say "hi"', 'x'],
    ]);
  });

  it('handles CRLF and a UTF-8 BOM', () => {
    expect(parseCsvRows('﻿a,b\r\n1,2\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});

describe('parseCsvDrivers', () => {
  it('parses one driver and maps every date column', () => {
    const result = parseCsvDrivers(
      csvWith(['Driver One,true,2026-01-15,2028-01-15,2026-06-01,2029-03-01,2026-05-01,2025-09-01,2025-08-15']),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.store.drivers).toHaveLength(1);
      const driver = result.store.drivers[0];
      expect(driver.label).toBe('Driver One');
      expect(driver.isCdlDriver).toBe(true);
      expect(driver.schemaVersion).toBe(2);
      expect(driver.documents.medical?.issuedOn).toBe('2026-01-15');
      expect(driver.documents.medical?.expiresOn).toBe('2028-01-15');
      expect(driver.documents.mvr?.lastPulledOn).toBe('2026-06-01');
      expect(driver.documents.cdl?.expiresOn).toBe('2029-03-01');
      expect(driver.documents.annual_review?.completedOn).toBe('2026-05-01');
      expect(driver.documents.road_test?.completedOn).toBe('2025-09-01');
      expect(driver.documents.employment_verification?.verifiedOn).toBe('2025-08-15');
      expect(result.store.auditLog).toEqual([]);
      expect(result.warnings).toEqual([]);
    }
  });

  it('merges medical issue and expiry columns into one document', () => {
    const result = parseCsvDrivers(csvWith(['A,true,2026-01-15,2028-01-15,,,,,']));
    expect(result.ok).toBe(true);
    if (result.ok) {
      const docs = result.store.drivers[0].documents;
      expect(Object.keys(docs)).toEqual(['medical']);
    }
  });

  it('supports quoted labels containing commas', () => {
    const result = parseCsvDrivers(csvWith(['"Doe, John",true,,2028-01-15,,,,,']));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.store.drivers[0].label).toBe('Doe, John');
  });

  it('reports an invalid date with its row number', () => {
    const result = parseCsvDrivers(
      csvWith(['A,true,,2028-01-15,,,,,', 'B,true,,not-a-date,,,,,']),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toContain('Row 3');
      expect(result.errors[0]).toContain('medical_expires');
    }
  });

  it('rejects more than five driver rows', () => {
    const rows = Array.from({ length: 6 }, (_, index) => `D${index},true,,2028-01-15,,,,,`);
    const result = parseCsvDrivers(csvWith(rows));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('6 driver rows');
  });

  it('rejects a row without any dates', () => {
    const result = parseCsvDrivers(csvWith(['No Dates,true,,,,,,,']));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('Row 2');
  });

  it('accepts common is_cdl spellings and defaults to true when empty', () => {
    const result = parseCsvDrivers(
      csvWith([
        'A,false,,2028-01-15,,,,,',
        'B,no,,2028-01-15,,,,,',
        'C,0,,2028-01-15,,,,,',
        'D,,,2028-01-15,,,,,',
      ]),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.store.drivers.map((driver) => driver.isCdlDriver)).toEqual([
        false,
        false,
        false,
        true,
      ]);
    }
  });

  it('rejects an unrecognized is_cdl value', () => {
    const result = parseCsvDrivers(csvWith(['A,maybe,,2028-01-15,,,,,']));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('is_cdl');
  });

  it('warns about unknown columns but still imports', () => {
    const result = parseCsvDrivers(
      'label,nickname,medical_expires\nA,Trucker,2028-01-15',
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings[0]).toContain('nickname');
      expect(result.store.drivers[0].documents.medical?.expiresOn).toBe('2028-01-15');
    }
  });

  it('requires a label column in the header', () => {
    const result = parseCsvDrivers('name,medical_expires\nA,2028-01-15');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('label');
  });

  it('rejects an empty file', () => {
    const result = parseCsvDrivers('   \n  ');
    expect(result.ok).toBe(false);
  });

  it('rejects a label longer than 30 characters', () => {
    const result = parseCsvDrivers(csvWith([`${'x'.repeat(31)},true,,2028-01-15,,,,,`]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('30 characters');
  });

  it('parses its own template (round trip)', () => {
    const result = parseCsvDrivers(buildCsvTemplate());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.store.drivers).toHaveLength(1);
      expect(result.store.drivers[0].label).toBe('Example Driver');
    }
  });
});
