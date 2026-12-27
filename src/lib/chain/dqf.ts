import { computeDriverExpiries, type ExpiryStatus } from '../calc/expiry';
import type { DriverRecord } from '../storage/schema';

export type DqfDueWindow = 'overdue' | '0_30' | '31_60' | '61_plus' | 'none';

export interface DqfChainInput {
  driver_count: number;
  items: Array<{
    rule_id: string;
    status: ExpiryStatus;
    due_window: DqfDueWindow;
    estimated: boolean;
  }>;
}

export interface DqfChainState extends DqfChainInput {
  version: 1;
  status_counts: Record<ExpiryStatus, number>;
  next_due_window: DqfDueWindow;
}

export interface GateResult {
  ok: boolean;
  chainState: DqfChainState | null;
  scopeKey: string | null;
}

const SCOPE_KEY = 'dqf:chain-scope:v1';
const SITE_ID = 'dqf-tracker';

export function buildDqfChainInput(drivers: DriverRecord[], today: string): DqfChainInput {
  const items: DqfChainInput['items'] = [];
  for (const driver of drivers) {
    for (const item of computeDriverExpiries(driver, today)) {
      let dueWindow: DqfDueWindow = 'none';
      if (item.status === 'overdue') dueWindow = 'overdue';
      else if (item.status === 'due_30') dueWindow = '0_30';
      else if (item.status === 'due_60') dueWindow = '31_60';
      else if (item.status === 'ok' && item.daysRemaining !== null) dueWindow = '61_plus';
      items.push({
        rule_id: item.ruleId,
        status: item.status,
        due_window: dueWindow,
        estimated: item.estimated,
      });
    }
  }
  return { driver_count: drivers.length, items };
}

export function readDqfScope(): string | null {
  try {
    return window.sessionStorage.getItem(SCOPE_KEY);
  } catch {
    return null;
  }
}

export function saveDqfScope(scopeKey: string | null): void {
  if (!scopeKey || !/^[a-f0-9]{32}$/.test(scopeKey)) return;
  try {
    window.sessionStorage.setItem(SCOPE_KEY, scopeKey);
  } catch { /* session-only recovery is optional when storage is blocked */ }
}

export async function restoreDqfSnapshot(scopeKey: string): Promise<DqfChainState | null> {
  if (!/^[a-f0-9]{32}$/.test(scopeKey)) return null;
  try {
    const query = new URLSearchParams({ kind: 'dqf_contract', scope_key: scopeKey });
    const response = await fetch(`/bff/${SITE_ID}/object/get?${query.toString()}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const envelope = await response.json() as { data?: { object?: { payload?: { chain_state?: DqfChainState } } } };
    return envelope.data?.object?.payload?.chain_state ?? null;
  } catch {
    return null;
  }
}

export async function downloadDqfSnapshot(kind: 'json' | 'csv', scopeKey: string): Promise<void> {
  const response = await fetch(`/bff/${SITE_ID}/deliver`, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: '*/*' },
    body: JSON.stringify({ kind, object_kind: 'dqf_contract', scope_key: scopeKey }),
  });
  if (!response.ok) {
    const envelope = await response.json().catch(() => null) as { error?: { code?: string } } | null;
    throw new Error(envelope?.error?.code ?? `DELIVER_${response.status}`);
  }
  const blob = await response.blob();
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = `dqf-derived-status.${kind}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
}
