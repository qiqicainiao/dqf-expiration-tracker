import { isValidDateOnly } from '../calc/date';
import { siteConfig } from '../site';
import { createStore } from './store';
import {
  createUuid,
  SCHEMA_VERSION,
  SITE_ID,
  TrackerStoreSchema,
  type DocType,
  type DocumentDates,
  type DriverRecord,
  type TrackedDateField,
  type TrackerStoreV2,
} from './schema';

// F3-6 功能⑧：CSV 批量导入。纯本地解析，不上传；不引第三方 CSV 库。
// JSON 导出已在 store.ts（buildExport / downloadJson），本模块只承担 CSV 侧。

const CSV_COLUMNS = [
  'label',
  'is_cdl',
  'medical_issued',
  'medical_expires',
  'mvr_last_pulled',
  'cdl_expires',
  'annual_review_completed',
  'road_test_completed',
  'employment_verified',
] as const;

type CsvColumn = (typeof CSV_COLUMNS)[number];

const DATE_COLUMNS: { column: CsvColumn; docType: DocType; field: TrackedDateField }[] = [
  { column: 'medical_issued', docType: 'medical', field: 'issuedOn' },
  { column: 'medical_expires', docType: 'medical', field: 'expiresOn' },
  { column: 'mvr_last_pulled', docType: 'mvr', field: 'lastPulledOn' },
  { column: 'cdl_expires', docType: 'cdl', field: 'expiresOn' },
  { column: 'annual_review_completed', docType: 'annual_review', field: 'completedOn' },
  { column: 'road_test_completed', docType: 'road_test', field: 'completedOn' },
  { column: 'employment_verified', docType: 'employment_verification', field: 'verifiedOn' },
];

/** 小型 CSV 行解析器：BOM / CRLF / 引号包裹 / "" 转义 / 空行跳过。 */
export function parseCsvRows(text: string): string[][] {
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  row.push(field);
  rows.push(row);
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

export type CsvImportResult =
  | { ok: true; store: TrackerStoreV2; warnings: string[] }
  | { ok: false; errors: string[] };

export function parseCsvDrivers(text: string): CsvImportResult {
  if (text.length > siteConfig.MAX_JSON_BYTES) {
    return { ok: false, errors: ['This file is larger than 256 KB.'] };
  }

  const rows = parseCsvRows(text);
  if (rows.length === 0) {
    return { ok: false, errors: ['This file is empty.'] };
  }

  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  if (!header.includes('label')) {
    return {
      ok: false,
      errors: [
        'The header row must include a "label" column. Download the CSV template for the expected format.',
      ],
    };
  }

  const warnings: string[] = [];
  const unknown = header.filter(
    (cell) => cell && !(CSV_COLUMNS as readonly string[]).includes(cell),
  );
  if (unknown.length > 0) {
    warnings.push(
      `Ignored unknown column${unknown.length === 1 ? '' : 's'}: ${unknown.join(', ')}.`,
    );
  }

  const dataRows = rows.slice(1);
  if (dataRows.length === 0) {
    return { ok: false, errors: ['The file has a header but no driver rows.'] };
  }
  if (dataRows.length > siteConfig.MAX_DRIVERS) {
    return {
      ok: false,
      errors: [
        `This file has ${dataRows.length} driver rows. The free version supports up to ${siteConfig.MAX_DRIVERS}.`,
      ],
    };
  }

  const errors: string[] = [];
  const drivers: DriverRecord[] = [];
  const timestamp = new Date().toISOString();

  for (const [index, cells] of dataRows.entries()) {
    const rowNumber = index + 2;
    const get = (column: CsvColumn): string => {
      const columnIndex = header.indexOf(column);
      return columnIndex < 0 ? '' : (cells[columnIndex] ?? '').trim();
    };

    const label = get('label');
    if (label.length > 30) {
      errors.push(`Row ${rowNumber}: label is longer than 30 characters.`);
      continue;
    }

    const isCdlRaw = get('is_cdl').toLowerCase();
    let isCdlDriver = true;
    if (isCdlRaw) {
      if (['true', 'yes', '1', 'y'].includes(isCdlRaw)) {
        isCdlDriver = true;
      } else if (['false', 'no', '0', 'n'].includes(isCdlRaw)) {
        isCdlDriver = false;
      } else {
        errors.push(`Row ${rowNumber}: is_cdl must be true or false (got "${isCdlRaw}").`);
        continue;
      }
    }

    const documents: Partial<Record<DocType, DocumentDates>> = {};
    let dateCount = 0;
    let rowInvalid = false;

    for (const { column, docType, field } of DATE_COLUMNS) {
      const value = get(column);
      if (!value) continue;
      if (!isValidDateOnly(value)) {
        errors.push(
          `Row ${rowNumber}: ${column} must be a valid YYYY-MM-DD date (got "${value}").`,
        );
        rowInvalid = true;
        break;
      }
      const existing = documents[docType];
      documents[docType] = {
        ...(existing ?? {
          uuid: createUuid(),
          timestamp,
          schemaVersion: SCHEMA_VERSION,
          siteId: SITE_ID,
          type: docType,
        }),
        [field]: value,
      } as DocumentDates;
      dateCount += 1;
    }

    if (rowInvalid) continue;
    if (dateCount === 0) {
      errors.push(`Row ${rowNumber}: add at least one date for this driver.`);
      continue;
    }

    drivers.push({
      uuid: createUuid(),
      timestamp,
      schemaVersion: SCHEMA_VERSION,
      siteId: SITE_ID,
      label,
      isCdlDriver,
      documents,
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  const store = createStore(drivers, 'import');
  const parsed = TrackerStoreSchema.safeParse(store);
  if (!parsed.success) {
    return { ok: false, errors: ['The parsed data did not match the tracker format.'] };
  }
  return { ok: true, store: parsed.data as TrackerStoreV2, warnings };
}

/** 模板：header + 一行 Example Driver 示例（导入前请替换或删除示例行）。 */
export function buildCsvTemplate(): string {
  const example =
    'Example Driver,true,2026-01-15,2028-01-15,2026-06-01,2029-03-01,2026-05-01,2025-09-01,2025-08-15';
  return `${CSV_COLUMNS.join(',')}\r\n${example}\r\n`;
}
