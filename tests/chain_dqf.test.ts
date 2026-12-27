import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildDqfChainInput, restoreDqfSnapshot, type DqfChainState } from '../src/lib/chain/dqf';
import { SITE_ID, type DriverRecord } from '../src/lib/storage/schema';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DQF chain safety projection', () => {
  it('contains only rule/status/window facts and never driver source values', () => {
    const driver: DriverRecord = {
      uuid: 'raw-driver-uuid',
      timestamp: '2026-01-01T00:00:00.000Z',
      schemaVersion: 2,
      siteId: SITE_ID,
      label: 'Raw Driver Name',
      isCdlDriver: true,
      documents: {
        medical: {
          uuid: 'raw-document-uuid',
          timestamp: '2026-01-01T00:00:00.000Z',
          schemaVersion: 2,
          siteId: SITE_ID,
          type: 'medical',
          expiresOn: '2027-01-01',
        },
      },
    };
    const input = buildDqfChainInput([driver], '2026-12-15');
    expect(input.driver_count).toBe(1);
    expect(input.items.find((item) => item.rule_id === 'medical_certificate')).toEqual({
      rule_id: 'medical_certificate',
      status: 'due_30',
      due_window: '0_30',
      estimated: false,
    });
    const encoded = JSON.stringify(input);
    for (const raw of ['Raw Driver Name', 'raw-driver-uuid', 'raw-document-uuid', '2027-01-01']) {
      expect(encoded).not.toContain(raw);
    }
  });
});

describe('DQF chain snapshot restore', () => {
  it('reads chain_state from data.object.payload in the real object envelope', async () => {
    const chainState: DqfChainState = {
      version: 1,
      driver_count: 0,
      items: [],
      status_counts: { overdue: 0, due_30: 0, due_60: 0, ok: 0, unknown: 0, one_time: 0 },
      next_due_window: 'none',
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      async json() {
        return {
          code: 0,
          data: {
            payload: { chain_state: { ...chainState, driver_count: 99 } },
            object: { payload: { chain_state: chainState } },
          },
        };
      },
    });
    vi.stubGlobal('fetch', fetchMock);

    const scopeKey = 'a'.repeat(32);
    await expect(restoreDqfSnapshot(scopeKey)).resolves.toEqual(chainState);
    expect(fetchMock).toHaveBeenCalledWith(
      `/bff/dqf-tracker/object/get?kind=dqf_contract&scope_key=${scopeKey}`,
      expect.objectContaining({ credentials: 'same-origin', cache: 'no-store' }),
    );
  });
});
