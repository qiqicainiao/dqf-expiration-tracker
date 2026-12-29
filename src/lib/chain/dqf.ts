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
const OBJECT_KIND = 'dqf_contract';

/** BFF 错误：`code` 是后端契约里的字符串码（INVALID_PARAM / QUOTA_BLOCKED …），不是自造文案。 */
export class DqfBffError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number) {
    super(code);
    this.name = 'DqfBffError';
    this.code = code;
    this.status = status;
  }
}

/** 成功恒为 int 0；失败是字符串码（`Response::json` 的信封）。 */
async function readBff<T>(response: Response): Promise<T> {
  const envelope = (await response.json().catch(() => null)) as
    | { code?: number | string; data?: T }
    | null;
  if (!response.ok || envelope === null) {
    const code = envelope && typeof envelope.code === 'string' ? envelope.code : `HTTP_${response.status}`;
    throw new DqfBffError(code, response.status);
  }
  return envelope.data as T;
}

/** 历史列表只读元数据（后端 listMeta 不 JOIN payload），字段与 `ObjectStore::listMeta` 同形。 */
export interface DqfSnapshotMeta {
  id: number;
  kind: string;
  scope_key: string;
  schema_version: number;
  retention_days: number;
  updated_at: string;
  created_at: string;
}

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

/**
 * 读一份服务端快照（`GET /bff/<site>/object/get?kind=&scope_key=`）。
 * 404 = 这份快照不存在/已过期，返回 null；其余失败抛 `DqfBffError`（别把网络错当"没有快照"）。
 */
export async function fetchDqfSnapshot(scopeKey: string): Promise<DqfChainState | null> {
  if (!/^[a-f0-9]{32}$/.test(scopeKey)) return null;
  const query = new URLSearchParams({ kind: OBJECT_KIND, scope_key: scopeKey });
  const response = await fetch(`/bff/${SITE_ID}/object/get?${query.toString()}`, {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (response.status === 404) return null;
  const data = await readBff<{ object?: { payload?: { chain_state?: DqfChainState } } }>(response);
  return data?.object?.payload?.chain_state ?? null;
}

/** 开机恢复：失败静默（页面照常可用），错误只在这里被吞掉。 */
export async function restoreDqfSnapshot(scopeKey: string): Promise<DqfChainState | null> {
  try {
    return await fetchDqfSnapshot(scopeKey);
  } catch {
    return null;
  }
}

/** 历史/续跑入口的数据源：当前身份名下的全部 `dqf_contract` 快照（按 updated_at 倒序）。 */
export async function listDqfSnapshots(): Promise<DqfSnapshotMeta[]> {
  const query = new URLSearchParams({ kind: OBJECT_KIND });
  const response = await fetch(`/bff/${SITE_ID}/object/get?${query.toString()}`, {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const data = await readBff<{ objects?: DqfSnapshotMeta[] }>(response);
  return Array.isArray(data?.objects) ? data.objects : [];
}

export interface DqfSubscription {
  id: number;
  channel: string;
  scope_key: string;
  status: string;
  freq_cap_per_day: number;
  unsub_token: string;
}

/** 订阅到期提醒（`POST /bff/<site>/notify/subscribe`）：通道只能用站点声明的 email。 */
export async function subscribeDqfReminder(
  target: string,
  scopeKey: string,
): Promise<{ subscription: DqfSubscription; created: boolean; reactivated: boolean }> {
  const response = await fetch(`/bff/${SITE_ID}/notify/subscribe`, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'email', target, scope_key: scopeKey }),
  });
  return readBff<{ subscription: DqfSubscription; created: boolean; reactivated: boolean }>(response);
}

/** 退订（`POST /bff/<site>/notify/unsubscribe`）：凭据是订阅时下发的 32 位 token。 */
export async function unsubscribeDqfReminder(
  token: string,
): Promise<{ unsubscribed: boolean; channel: string; scope_key: string; status: string }> {
  const response = await fetch(`/bff/${SITE_ID}/notify/unsubscribe`, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  return readBff<{ unsubscribed: boolean; channel: string; scope_key: string; status: string }>(response);
}

export interface DqfRecheckResult {
  scopeKey: string | null;
  chainState: DqfChainState | null;
  charged: boolean;
  plan: string;
}

/**
 * 复检（`chain.loop.recheck_step=gate_and_snapshot`）：把同一份派生事实重新交给 `/check`。
 * `scope_key` 由服务端按 chain_state 指纹重算 —— 这里如实返回新值，前端自己比对"是不是同一把钥匙"。
 * 403 抛 `DqfBffError('QUOTA_BLOCKED')`，付费墙由 `paywall-403.js` 画，本函数不改 UI。
 */
export async function recheckDqfSnapshot(
  input: DqfChainInput,
  usageId: string,
): Promise<DqfRecheckResult> {
  const response = await fetch(`/bff/${SITE_ID}/check`, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(usageId ? { 'X-Usage-Id': usageId, 'X-Session-Id': usageId } : {}),
    },
    body: JSON.stringify({ site_id: SITE_ID, chain_state: input }),
  });
  const data = await readBff<{
    scope_key?: string;
    chain_state?: DqfChainState;
    charged?: boolean;
    plan?: string;
  }>(response);
  return {
    scopeKey: data?.scope_key ?? null,
    chainState: data?.chain_state ?? null,
    charged: data?.charged === true,
    plan: data?.plan ?? 'free',
  };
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
    // 交付失败是 BFF 信封（`{code,msg,trace_id,data}`），不是文件字节 —— 别把错误体当 JSON 存盘。
    const envelope = await response.json().catch(() => null) as { code?: string } | null;
    throw new DqfBffError(typeof envelope?.code === 'string' ? envelope.code : `HTTP_${response.status}`, response.status);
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
