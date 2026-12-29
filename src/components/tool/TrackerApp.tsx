import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../../styles/tool.css';
import { computeDriverExpiries } from '../../lib/calc/expiry';
import { isValidDateOnly, todayDateOnly } from '../../lib/calc/date';
import {
  SCHEMA_VERSION,
  SITE_ID,
  createUuid,
  type AuditLogEntry,
  type DocumentDates,
  type DocType,
  type DriverRecord,
  type TrackerStoreV2,
} from '../../lib/storage/schema';
import {
  STORAGE_KEY,
  buildExport,
  clearStore,
  createDebouncedSaver,
  createStore,
  downloadJson,
  downloadText,
  isStorageAvailable,
  loadStore,
  onStorageChange,
  saveStore,
} from '../../lib/storage/store';
import { RULES_VERSION, siteConfig } from '../../lib/site';
import { clearPlanCurrent, syncPlanFromDrivers } from '../../lib/storage/plan';
import { clearLocalIdentity } from '../../lib/storage/identity';
import { trackPlanEvent } from '../../lib/telemetry/plan-events';
import { appendAuditLog, diffDrivers, summarizeImport } from '../../lib/storage/audit-log';
import { buildCsvTemplate } from '../../lib/storage/import-export';
import {
  buildDqfChainInput,
  readDqfScope,
  restoreDqfSnapshot,
  saveDqfScope,
  type DqfChainInput,
  type DqfChainState,
} from '../../lib/chain/dqf';
import { ensureUsageId, rotateUsageId } from '../../lib/chain/usage';
import DriverCard from './DriverCard';
import EmptyState from './EmptyState';
import FleetSummary from './FleetSummary';
import DataToolbar from './DataToolbar';
import ImportDialog from './ImportDialog';
import ClearConfirmDialog from './ClearConfirmDialog';
import ExpiryAlertPanel from './ExpiryAlertPanel';
import AuditLogPanel from './AuditLogPanel';

interface BannerState {
  kind: 'info' | 'danger';
  text: string;
  raw?: string;
  canRetry?: boolean;
  canReload?: boolean;
}

interface ToastState {
  message: string;
  undo?: () => void;
}

interface PrefillResult {
  driver: DriverRecord | null;
  invalidCount: number;
}

const PREFILL_FIELDS: {
  param: string;
  docType: DocType;
  field: 'expiresOn' | 'lastPulledOn' | 'completedOn' | 'verifiedOn';
}[] = [
  { param: 'medical', docType: 'medical', field: 'expiresOn' },
  { param: 'mvr', docType: 'mvr', field: 'lastPulledOn' },
  { param: 'cdl', docType: 'cdl', field: 'expiresOn' },
  { param: 'annual', docType: 'annual_review', field: 'completedOn' },
  { param: 'road', docType: 'road_test', field: 'completedOn' },
  { param: 'ev', docType: 'employment_verification', field: 'verifiedOn' },
];

// F2-7：长尾页 CTA 的预填参数，只认白名单值，绝不创建司机或自动保存。
const PREFILL_DOC_TYPE_LABELS: Record<string, string> = {
  cdl: 'CDL expiration',
  mvr: 'MVR pull',
  medical: 'Medical certificate',
};

const PREFILL_BUCKET_LABELS: Record<string, string> = {
  '30': 'due within 30 days',
  '60': 'due within 60 days',
  overdue: 'already overdue',
};

/** V2：静态预填页（pathname）优先于 ?query。 */
function mergedPrefillParams(search: string): URLSearchParams {
  const params = new URLSearchParams(search);
  if (typeof document === 'undefined') return params;
  try {
    const el = document.getElementById('vr-prefill-data');
    const pathPrefill = el ? JSON.parse(el.textContent || '{}') : {};
    Object.keys(pathPrefill).forEach((key) => {
      if (pathPrefill[key] != null && pathPrefill[key] !== '') params.set(key, String(pathPrefill[key]));
    });
  } catch {
    /* 预填数据损坏时静默降级为 query */
  }
  return params;
}

function buildPrefillNote(search: string): string {
  const params = mergedPrefillParams(search);
  const docType = (params.get('doc_type') ?? '').toLowerCase();
  const bucket = (params.get('bucket') ?? '').toLowerCase();
  const docLabel = PREFILL_DOC_TYPE_LABELS[docType];
  const bucketLabel = PREFILL_BUCKET_LABELS[bucket];

  if (!docLabel && !bucketLabel) return '';

  const parts: string[] = [];
  if (docLabel) parts.push(`the ${docLabel} document`);
  if (bucketLabel) parts.push(`items ${bucketLabel}`);
  return `Opened from a guide link about ${parts.join(' and ')}. Nothing is saved until you add a driver — every document type and status is still listed.`;
}

function buildPrefillDriver(search: string): PrefillResult {
  const params = mergedPrefillParams(search);
  const now = new Date().toISOString();
  const documents: Partial<Record<DocType, DocumentDates>> = {};
  let invalidCount = 0;
  let validCount = 0;

  for (const { param, docType, field } of PREFILL_FIELDS) {
    if (!params.has(param)) continue;
    const value = (params.get(param) ?? '').trim();
    if (!isValidDateOnly(value)) {
      invalidCount += 1;
      continue;
    }
    documents[docType] = {
      uuid: createUuid(),
      timestamp: now,
      schemaVersion: SCHEMA_VERSION,
      siteId: SITE_ID,
      type: docType,
      [field]: value,
    } as DocumentDates;
    validCount += 1;
  }

  if (validCount === 0) {
    return { driver: null, invalidCount };
  }

  return {
    driver: {
      uuid: createUuid(),
      timestamp: now,
      schemaVersion: SCHEMA_VERSION,
      siteId: SITE_ID,
      label: '',
      isCdlDriver: true,
      documents,
    },
    invalidCount,
  };
}

function driverLabel(driver: DriverRecord, index: number): string {
  return driver.label.trim() || `Driver ${index + 1}`;
}

/**
 * 链体验状态机（单一源 public/assets/js/chain-ui.js，站点不得手改副本）。
 *
 * 派生状态的失败 / 空 / 限流 / 额度用完 / 需登录这五种可见状态只由 chainUI 渲染
 * （宿主 #vr-state-host，样式由脚本运行时注入）。chain-ui.js 未加载（CSP、旧缓存、
 * 脚本被拦）时 chainSet() 返回 false，调用方回退到原有 banner 文案 —— 可降级，
 * 绝不因为状态卡片渲染失败而中断记录流程。
 */
interface ChainUi {
  get(): string;
  set(state: string, payload?: Record<string, unknown>): void;
  reset(): void;
}

const CHAIN_COPY = {
  failed: {
    title: 'The expiration status could not be refreshed',
    text: 'Your saved drivers and dates are still in this browser. Retry the check when you are ready, or keep editing — the tracker derives the due dates from what you enter.',
  },
  empty: {
    title: 'No due dates derived yet',
    text: 'This driver has no document dates to work from. Enter a medical card, MVR pull, CDL or annual review date and the tracker shows when each item comes due.',
  },
  rate_limit: {
    title: 'Too many checks in a short time',
    text: 'The check service is throttling requests from this device. Wait a moment, then retry.',
  },
  quota: {
    title: 'Free checks used up for today',
    text: 'This device has used its free daily checks. A paid plan removes the daily cap and keeps your saved drivers here.',
  },
  blocked: {
    title: 'Sign-in required',
    text: 'Another check needs a signed-in account before it can run. Sign in, then retry — your saved dates stay in this browser.',
  },
  resumed: {
    title: 'Saved expiration snapshot restored',
    text: 'Showing the derived status the server kept for this file. Recheck for fresh due windows.',
  },
};

const CHAIN_ACTIONS: Record<string, { label: string; action: string; primary?: boolean }[]> = {
  failed: [{ label: 'Retry', action: 'retry', primary: true }],
  rate_limit: [{ label: 'Retry', action: 'retry', primary: true }],
  empty: [{ label: 'Add a document date', action: 'modify', primary: true }],
  quota: [{ label: 'Compare plans', action: 'upgrade', primary: true }],
  blocked: [{ label: 'Sign in', action: 'signin', primary: true }],
};

/** /check 的 HTTP 状态 → 契约状态。403 的付费墙仍由 paywall-403.js 画，这里只补状态文案。 */
function chainStateForStatus(status: number): 'failed' | 'rate_limit' | 'quota' | 'blocked' {
  if (status === 429) return 'rate_limit';
  if (status === 401) return 'blocked';
  if (status === 403) return 'quota';
  return 'failed';
}

let chainUiInstance: ChainUi | null = null;
let chainActionHandler: ((action: string) => void) | null = null;

function chainUi(): ChainUi | null {
  if (chainUiInstance) return chainUiInstance;
  const factory = (window as Window & {
    VRChainUI?: { create?: (options: Record<string, unknown>) => ChainUi };
  }).VRChainUI;
  if (!factory || typeof factory.create !== 'function') return null;
  try {
    chainUiInstance = factory.create({
      host: '#vr-state-host',
      copy: CHAIN_COPY,
      onAction: (action: string) => {
        if (chainActionHandler) chainActionHandler(action);
      },
    });
  } catch {
    chainUiInstance = null;
  }
  return chainUiInstance;
}

/** 渲染一个链状态；返回 true 表示已由 chainUI 接管，调用方不要再写原有状态文案。 */
function chainSet(state: string, payload: Record<string, unknown> = {}): boolean {
  const ui = chainUi();
  if (!ui) return false;
  try {
    ui.set(state, Object.assign({ actions: CHAIN_ACTIONS[state] ?? [] }, payload));
  } catch {
    return false;
  }
  return true;
}

/** 只有当前状态仍是 state 时才收起卡片，避免把别处刚设置的状态清掉。 */
function chainResetIf(state: string): void {
  const ui = chainUiInstance;
  if (!ui || ui.get() !== state) return;
  try {
    ui.reset();
  } catch {
    /* 状态重置失败不影响主流程 */
  }
}

/**
 * 用量标识（T4.1）：一个 id = 一次"主动计算"。
 * 实现搬进 `lib/chain/usage`，因为 `#vr-recheck` 入口在 React 岛外也要用同一把钥匙。
 */

export default function TrackerApp() {
  const [drivers, setDrivers] = useState<DriverRecord[]>([]);
  const [draft, setDraft] = useState<DriverRecord | null>(null);
  const [booting, setBooting] = useState(true);
  const [today, setToday] = useState('');
  const [storageMode, setStorageMode] = useState<'ready' | 'memory'>('ready');
  const [banner, setBanner] = useState<BannerState | null>(null);
  // 降级文案：只有 chain-ui.js 不可用（CSP / 旧缓存 / 脚本被拦）时才渲染到 banner，
  // 可用时失败/限流/额度/需登录这些可见状态只由 chainUI 渲染。
  const [gateNotice, setGateNotice] = useState<string | null>(null);
  const [crossTab, setCrossTab] = useState(false);
  const [prefillInvalid, setPrefillInvalid] = useState(false);
  const [prefillNote, setPrefillNote] = useState('');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [savedRulesVersion, setSavedRulesVersion] = useState<string | null>(null);

  // S33（决策 15 的开卖前置）：P07 的 gate=before_compute 必须在算之前生效。
  // 本站计算全在前端，所以先问服务端 /check；放行才置 computeGateOk，两个计算 memo
  // 在放行前直接返回空 —— 不能"先算出来再藏起来"，那等于 gate 没接。
  // 403 由 S25 已落的 paywall-403.js 画付费墙（两个错误码分开），这里不改 UI。
  const [computeGateOk, setComputeGateOk] = useState(false);
  const [chainSnapshot, setChainSnapshot] = useState<DqfChainState | null>(null);
  // 计费点（T4.1，2026-12-16）：从"页面加载就扣一次"改成"每次主动计算扣一次"。
  //
  // 为什么必须改：按会话去重时，一个标签页一天只计 1 次，而真实用户一天通常只开一个
  // 标签页 —— `limit:3` 和 403 付费墙都成了**永远不可达**的状态（配置承诺了不存在的结果）。
  // 现在每次"真实计算"（加一个司机 / 导入 / 保存示例）换一个 `X-Usage-Id` 并问一次
  // `/check`；同一个 id 刷新页面不重复计费（服务端 quota_once 去重）。
  const gateSeq = useRef(0);
  // 每次闸门往返结束 +1：空态判定依赖它，才能在 running/result 收尾后重新落卡。
  const [gateTick, setGateTick] = useState(0);

  /** chainUI 接管失败态；不可用时回退到 banner 文案（403 另有 paywall-403.js 的付费墙，不重复叙述）。 */
  const reportGateFailure = useCallback((state: 'failed' | 'rate_limit' | 'quota' | 'blocked') => {
    if (chainSet(state)) {
      setGateNotice(null);
      return;
    }
    const fallback: Record<string, string> = {
      failed: 'The expiration check could not be completed. Your saved drivers are still here — check your connection and retry.',
      rate_limit: 'Too many checks in a short time. Wait a moment, then retry.',
      quota: '',
      blocked: 'Sign in to run another check — your saved dates stay in this browser.',
    };
    setGateNotice(fallback[state] || null);
  }, []);

  const requestGate = useCallback(async (usageId: string, chainInput?: DqfChainInput): Promise<boolean> => {
    if (typeof fetch !== 'function') return false;
    const seq = ++gateSeq.current;
    // 开始计算：只记录状态，不占位渲染（结果 DOM 仍由 React 负责），并撤下上一次的状态卡。
    chainSet('running', { render: false });
    try {
      const resp = await fetch(`/bff/${SITE_ID}/check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // 两个头都给：新后端认 X-Usage-Id，旧后端（未升级的站）仍按 X-Session-Id 去重。
          ...(usageId ? { 'X-Usage-Id': usageId, 'X-Session-Id': usageId } : {}),
        },
        credentials: 'same-origin',
        body: JSON.stringify({ site_id: SITE_ID, ...(chainInput ? { chain_state: chainInput } : {}) }),
      });
      // 连点两次时只认最后一次响应：旧响应晚到不该把已放行的闸门重新关上。
      if (seq !== gateSeq.current) return false;
      if (resp.ok) {
        const envelope = await resp.json() as {
          data?: { allowed?: boolean; chain_state?: DqfChainState; scope_key?: string };
        };
        const scopeKey = envelope.data?.scope_key ?? null;
        saveDqfScope(scopeKey);
        if (chainInput && envelope.data?.chain_state) setChainSnapshot(envelope.data.chain_state);
        const allowed = envelope.data?.allowed !== false;
        setComputeGateOk(allowed);
        setGateNotice(null);
        // 派生状态成功：只记录 result，不占位渲染。
        chainSet('result', { render: false });
        return allowed;
      }
      setComputeGateOk(false);
      reportGateFailure(chainStateForStatus(resp.status));
      return false;
    } catch {
      setComputeGateOk(false);
      reportGateFailure('failed');
      return false;
    } finally {
      // 一次闸门往返结束：让"派生状态为空"的判定在 running/result 收尾后重新落卡。
      setGateTick((tick) => tick + 1);
    }
  }, [reportGateFailure]);

  const driversRef = useRef<DriverRecord[]>([]);
  const draftRef = useRef<DriverRecord | null>(null);
  const auditLogRef = useRef<AuditLogEntry[]>([]);
  // F3-6：audit diff 的基准是上次成功保存的快照，而非当前渲染值（debounce 后二者相等会得到空 diff）。
  const savedDriversRef = useRef<DriverRecord[]>([]);
  const storageModeRef = useRef<'ready' | 'memory'>('ready');
  const saver = useMemo(() => createDebouncedSaver(300), []);
  const toastTimer = useRef<number | null>(null);
  const pendingDelete = useRef<{ driver: DriverRecord; index: number; timer: number } | null>(null);
  const skipFirstSave = useRef(true);
  const skipNextSave = useRef(false);

  useEffect(() => {
    driversRef.current = drivers;
  }, [drivers]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  }, []);

  /** chainUI 的 modify 动作：把焦点带回输入区（第一个日期输入框，没有就回到引导卡）。 */
  const focusFirstDateInput = useCallback(() => {
    const target =
      document.querySelector<HTMLElement>('#tracker input:not([type="hidden"]):not([disabled])')
      ?? document.querySelector<HTMLElement>('#tracker .empty-state .btn');
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    target.focus({ preventScroll: true });
  }, []);

  const persist = useCallback(
    (nextDrivers: DriverRecord[], source: 'manual' | 'url_prefill' | 'import' = 'manual') => {
      if (storageModeRef.current === 'memory') {
        setSaveState('error');
        return false;
      }
      const now = new Date().toISOString();
      const entries =
        source === 'import'
          ? [summarizeImport(nextDrivers.length, now)]
          : diffDrivers(savedDriversRef.current, nextDrivers, now);
      const nextAuditLog = appendAuditLog(auditLogRef.current, entries);
      const store = createStore(nextDrivers, source, nextAuditLog);
      const result = saveStore(store);
      if (result.ok) {
        savedDriversRef.current = nextDrivers;
        auditLogRef.current = nextAuditLog;
        setAuditLog(nextAuditLog);
        setSavedRulesVersion(RULES_VERSION);
        setSavedAt(store.updatedAt);
        setSaveState('saved');
        // F3-0: 每次保存同步方案对象（分配人/里程碑/临时补位保留）。
        syncPlanFromDrivers(nextDrivers, source);
        trackPlanEvent('plan_save', {
          site_id: SITE_ID,
          driver_count: nextDrivers.length,
          source,
        });
        return true;
      }
      storageModeRef.current = 'memory';
      setStorageMode('memory');
      setSaveState('error');
      setBanner({
        kind: 'danger',
        text: 'Your browser is blocking local storage. Data will be lost when you close this tab. Export a JSON backup.',
        canRetry: true,
      });
      return false;
    },
    [],
  );

  useEffect(() => {
    setToday(todayDateOnly());
    const result = loadStore();
    if (result.status === 'ok') {
      setDrivers(result.store.drivers);
      savedDriversRef.current = result.store.drivers;
      auditLogRef.current = result.store.auditLog;
      setAuditLog(result.store.auditLog);
      setSavedRulesVersion(result.store.rulesVersion);
      setSavedAt(result.store.meta?.lastSavedAt ?? result.store.updatedAt);
      setSaveState('saved');
    } else if (result.status === 'corrupted') {
      setBanner({
        kind: 'danger',
        text: result.message,
        raw: result.raw ?? undefined,
      });
    } else if (result.status === 'unavailable') {
      storageModeRef.current = 'memory';
      setStorageMode('memory');
      setSaveState('error');
      setBanner({
        kind: 'danger',
        text: 'Your browser is blocking local storage. Data will be lost when you close this tab. Export a JSON backup.',
        canRetry: true,
      });
    } else if (result.status === 'future_version') {
      setBanner({
        kind: 'danger',
        text: `${result.message} Reload the page after updating, or export the data from the newer version.`,
        canReload: true,
      });
    }

    setPrefillNote(buildPrefillNote(window.location.search));
    const prefill = buildPrefillDriver(window.location.search);
    if (prefill.invalidCount > 0) setPrefillInvalid(true);
    if (prefill.driver) {
      setDraft(prefill.driver);
    }

    const savedScope = readDqfScope();
    if (savedScope) {
      void restoreDqfSnapshot(savedScope).then((snapshot) => {
        if (snapshot) setChainSnapshot(snapshot);
      });
    }

    // 有"要算的东西"（已保存的司机 / URL 预填草稿）才在打开时问闸门：
    //   · 刷新复用同一个 usage id → 服务端去重，不重复扣（A2）；
    //   · 新标签页会拿一个新的 id → 第一次真实计算计 1 次（A1）。
    // 什么都没有时不问：用户还没算，问了等于白扣一次。
    if ((result.status === 'ok' && result.store.drivers.length > 0) || prefill.driver) {
      void requestGate(ensureUsageId());
    }

    setBooting(false);
  }, [requestGate]);

  useEffect(() => {
    if (booting) return;
    if (skipFirstSave.current) {
      skipFirstSave.current = false;
      return;
    }
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    if (storageModeRef.current === 'memory') {
      setSaveState('error');
      return;
    }
    if (pendingDelete.current) return;

    setSaveState('saving');
    saver.schedule(() => {
      persist(driversRef.current, 'manual');
    });
  }, [drivers, booting, persist, saver]);

  useEffect(() => {
    return onStorageChange((key) => {
      if (key !== STORAGE_KEY) return;
      setCrossTab(true);
    });
  }, []);

  // 能力入口（#vr-history 续跑 / #vr-recheck 复检）在 React 岛外：它们换了服务端快照后
  // 用这个事件回灌本岛状态，`Saved data` 面板里的条目数才不会停在上一份快照上。
  useEffect(() => {
    const onRestored = (event: Event) => {
      const detail = (event as CustomEvent<{ scopeKey?: string; chainState?: DqfChainState | null }>).detail;
      if (!detail || !detail.scopeKey) return;
      saveDqfScope(detail.scopeKey);
      if (detail.chainState) setChainSnapshot(detail.chainState);
    };
    document.addEventListener('dqf:snapshot-restored', onRestored);
    return () => document.removeEventListener('dqf:snapshot-restored', onRestored);
  }, []);

  useEffect(() => {
    return () => {
      saver.cancel();
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
      if (pendingDelete.current) window.clearTimeout(pendingDelete.current.timer);
    };
  }, [saver]);

  // chainUI 的动作接线：retry=重新问一次闸门（重新计算）、modify=聚焦输入、
  // upgrade=定价页、signin=登录。岛外的 ChainPanel 也有入口，这里只补状态卡上的按钮。
  useEffect(() => {
    chainActionHandler = (action: string) => {
      if (action === 'retry') {
        void requestGate(ensureUsageId());
        return;
      }
      if (action === 'modify') {
        focusFirstDateInput();
        return;
      }
      if (action === 'upgrade') {
        window.location.href = '/pricing';
        return;
      }
      if (action === 'signin') {
        const account = (window as Window & {
          VRAccount?: { openAuth?: (mode?: string) => void };
        }).VRAccount;
        if (account && typeof account.openAuth === 'function') {
          account.openAuth('login');
          return;
        }
        window.location.href = '/account';
      }
    };
    return () => {
      chainActionHandler = null;
    };
  }, [focusFirstDateInput, requestGate]);

  // 空结果只由 chainUI 渲染：闸门放行且有司机、但一条文档日期都没有 = 派生状态为空。
  // （没有任何司机时是首次使用的引导卡 EmptyState，属 idle，不是"空结果"，故意不接管；
  //  闸门未放行时是 failed/quota 态，也不该被空态覆盖。）
  const hasNothingToDerive = !booting && computeGateOk && drivers.length > 0 && drivers.every(
    (driver) => Object.keys(driver.documents).length === 0,
  ) && !draft;
  useEffect(() => {
    if (!hasNothingToDerive) {
      chainResetIf('empty');
      return;
    }
    chainSet('empty');
  }, [hasNothingToDerive, gateTick]);

  const handleDriverChange = useCallback((uuid: string, updated: DriverRecord) => {
    setDrivers((previous) =>
      previous.map((driver) => (driver.uuid === uuid ? { ...updated, uuid: driver.uuid } : driver)),
    );
  }, []);

  const addDriver = useCallback(() => {
    if (driversRef.current.length + (draftRef.current ? 1 : 0) >= siteConfig.MAX_DRIVERS) {
      return;
    }
    const now = new Date().toISOString();
    setDrivers((previous) => [
      ...previous,
      {
        uuid: createUuid(),
        timestamp: now,
        schemaVersion: SCHEMA_VERSION,
        siteId: SITE_ID,
        label: '',
        isCdlDriver: true,
        documents: {},
      },
    ]);
    // 新建一个司机 = 一次真实计算：换一个 usage id 并问一次闸门。
    // 第 4 次会拿到 403，paywall-403.js 负责把付费墙画出来（这里不改 UI）。
    void requestGate(rotateUsageId());
  }, [requestGate]);

  const removeDriver = useCallback(
    (uuid: string) => {
      const index = driversRef.current.findIndex((driver) => driver.uuid === uuid);
      if (index < 0) return;
      const driver = driversRef.current[index];
      if (pendingDelete.current) window.clearTimeout(pendingDelete.current.timer);

      setDrivers((previous) => previous.filter((item) => item.uuid !== uuid));
      const label = driverLabel(driver, index);

      const timer = window.setTimeout(() => {
        pendingDelete.current = null;
        persist(driversRef.current, 'manual');
      }, 5000);
      pendingDelete.current = { driver, index, timer };

      showToast(`${label} removed.`, () => {
        const pending = pendingDelete.current;
        if (!pending) return;
        window.clearTimeout(pending.timer);
        pendingDelete.current = null;
        setDrivers((previous) => {
          const next = [...previous];
          next.splice(Math.min(pending.index, next.length), 0, pending.driver);
          return next;
        });
        setToast(null);
        setSaveState('idle');
      });
    },
    [persist, showToast],
  );

  const handleSaveDraft = useCallback(
    (driver: DriverRecord) => {
      if (driversRef.current.length >= siteConfig.MAX_DRIVERS) {
        showToast('The free version supports up to 5 drivers. Remove a driver before saving this example.');
        return false;
      }
      const nextDrivers = [...driversRef.current, driver];
      driversRef.current = nextDrivers;
      setDrivers(nextDrivers);
      setDraft(null);
      setPrefillInvalid(false);
      showToast('Example dates saved in this browser.');
      // 保存示例 = 一次真实计算（与 addDriver 同一口径，换 id 再问闸门）。
      void requestGate(rotateUsageId());
      return true;
    },
    [requestGate, showToast],
  );

  const handleExport = useCallback(() => {
    const store = buildExport(createStore(driversRef.current, 'manual'));
    const filename = `dqf-tracker-backup-${todayDateOnly()}.json`;
    const ok = downloadJson(filename, store);
    showToast(
      ok ? 'JSON backup downloaded.' : 'Could not create the download. Try another browser.',
    );
  }, [showToast]);

  const handleDownloadTemplate = useCallback(() => {
    const ok = downloadText('dqf-tracker-template.csv', buildCsvTemplate(), 'text/csv');
    showToast(
      ok ? 'CSV template downloaded.' : 'Could not create the download. Try another browser.',
    );
  }, [showToast]);

  const handleImport = useCallback(
    (store: TrackerStoreV2) => {
      setDrivers(store.drivers);
      setDraft(null);
      setImportOpen(false);
      const ok = persist(store.drivers, 'import');
      showToast(
        ok
          ? `Imported ${store.drivers.length} driver${store.drivers.length === 1 ? '' : 's'}.`
          : 'Imported into memory only. Local storage is blocked.',
      );
      // 导入 = 一次真实计算（导入的司机马上要算到期日）：换 id 再问闸门。
      if (store.drivers.length > 1 && window.VR && typeof window.VR.batchStarted === 'function') { window.VR.batchStarted('dqf-tracker'); }
      if (store.drivers.length > 0) {
        void requestGate(rotateUsageId());
      }
    },
    [persist, requestGate, showToast],
  );

  const handleClear = useCallback(() => {
    saver.cancel();
    if (pendingDelete.current) {
      window.clearTimeout(pendingDelete.current.timer);
      pendingDelete.current = null;
    }
    skipNextSave.current = true;
    clearStore();
    // F3-0: 全量清除时方案与 local_uuid 一并失效（旧 subject_ref 不再可用）。
    clearPlanCurrent();
    clearLocalIdentity();
    savedDriversRef.current = [];
    auditLogRef.current = [];
    setAuditLog([]);
    setSavedRulesVersion(null);
    setDrivers([]);
    setDraft(null);
    setChainSnapshot(null);
    setClearOpen(false);
    setSavedAt(null);
    setSaveState('idle');
    setPrefillInvalid(false);
    showToast('All driver data deleted.');
  }, [saver, showToast]);

  const retryStorage = useCallback(() => {
    if (!isStorageAvailable()) {
      showToast('Local storage is still blocked by the browser.');
      return;
    }
    storageModeRef.current = 'ready';
    setStorageMode('ready');
    setBanner(null);
    const ok = persist(driversRef.current, 'manual');
    showToast(ok ? 'Saved in this browser.' : 'Storage is still blocked.');
  }, [persist, showToast]);

  const handleDownloadCorrupted = useCallback(() => {
    if (!banner?.raw) return;
    const ok = downloadText(`dqf-corrupted-${Date.now()}.json`, banner.raw);
    showToast(ok ? 'Saved data downloaded.' : 'Could not create the download.');
  }, [banner, showToast]);

  const driverResults = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeDriverExpiries>>();
    if (!computeGateOk || !today) return map;
    for (const driver of drivers) {
      map.set(driver.uuid, computeDriverExpiries(driver, today));
    }
    return map;
  }, [drivers, today, computeGateOk]);

  useEffect(() => {
    if (!computeGateOk || !today || drivers.length === 0 || driverResults.size === 0) return;
    const input = buildDqfChainInput(drivers, today);
    const timer = window.setTimeout(() => {
      // 同一 usage_id 由服务端 consumeOnce 去重；这里只同步计算后的安全派生状态。
      void requestGate(ensureUsageId(), input);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [computeGateOk, driverResults, drivers, requestGate, today]);

  const draftResults = useMemo(() => {
    if (!computeGateOk || !draft || !today) return [];
    return computeDriverExpiries(draft, today);
  }, [draft, today, computeGateOk]);

  const totalSlots = drivers.length + (draft ? 1 : 0);
  const atLimit = totalSlots >= siteConfig.MAX_DRIVERS;

  const saveStatusText = (() => {
    if (booting) return 'Loading saved data…';
    if (storageMode === 'memory') return 'Memory mode — not saved';
    if (saveState === 'saving') return 'Saving…';
    if (saveState === 'error') return 'Not saved — storage blocked';
    if (savedAt) {
      const time = new Date(savedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `Saved in this browser · ${time}`;
    }
    return 'Saved in this browser';
  })();

  const saveDotState =
    storageMode === 'memory' || saveState === 'error'
      ? 'error'
      : saveState === 'saving'
        ? 'saving'
        : 'saved';

  return (
    <section className="tracker-shell" id="tracker" aria-labelledby="tracker-title">
      <div className="tracker-head">
        <div>
          <h2 className="tracker-title" id="tracker-title">
            Your DQF working file
          </h2>
          <p className="tracker-subtitle">
            Up to 5 drivers. Partial dates are allowed. Nothing leaves this browser.
          </p>
        </div>
        <span className="save-indicator" role="status" aria-live="polite">
          <span className="save-dot" data-state={saveDotState} aria-hidden="true" />
          {saveStatusText}
        </span>
      </div>

      {prefillNote ? (
        <div className="banner banner--info" id="dqf-prefill-note" role="status">
          <p>{prefillNote}</p>
        </div>
      ) : null}

      {/* 降级提示：只有 chain-ui.js 没加载时才会出现；正常加载时这些状态由 #vr-state-host 渲染。 */}
      {gateNotice ? (
        <div className="banner banner--danger" role="alert">
          <p>{gateNotice}</p>
        </div>
      ) : null}

      {banner ? (
        <div className={`banner${banner.kind === 'danger' ? ' banner--danger' : ''}`} role="alert">
          <p>{banner.text}</p>
          <div className="banner-actions">
            {banner.raw ? (
              <button type="button" className="btn btn--ghost btn--small" onClick={handleDownloadCorrupted}>
                Download saved data
              </button>
            ) : null}
            {banner.canRetry ? (
              <button type="button" className="btn btn--ghost btn--small" onClick={retryStorage}>
                Retry saving
              </button>
            ) : null}
            {banner.canReload ? (
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => window.location.reload()}
              >
                Reload page
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {crossTab ? (
        <div className="banner banner--info" role="status">
          <p>This tracker was updated in another tab. Reload to see the latest data.</p>
          <div className="banner-actions">
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setCrossTab(false)}>
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      {prefillInvalid ? (
        <div className="banner banner--info" role="status">
          <p>Some example dates in this link were invalid and were ignored.</p>
          <div className="banner-actions">
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={() => setPrefillInvalid(false)}
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      {draft ? (
        <div className="banner banner--info" role="status">
          <p>Example dates loaded from the link — not saved yet.</p>
          <div className="banner-actions">
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={() => setDraft(null)}
            >
              Clear example
            </button>
          </div>
        </div>
      ) : null}

      {booting ? (
        <div className="tracker-loading" aria-hidden="true" />
      ) : (
        <>
          <ExpiryAlertPanel
            drivers={drivers}
            today={today}
            savedRulesVersion={savedRulesVersion}
            currentRulesVersion={RULES_VERSION}
          />
          {draft ? (
            <div className="driver-list">
              <DriverCard
                key={draft.uuid}
                driver={draft}
                index={0}
                items={draftResults}
                isDraft
                onChange={(updated) => setDraft(updated)}
                onSaveDraft={handleSaveDraft}
                onClearDraft={() => {
                  setDraft(null);
                  setPrefillInvalid(false);
                }}
              />
            </div>
          ) : null}

          {drivers.length === 0 && !draft ? (
            <EmptyState onAdd={addDriver} atLimit={atLimit} />
          ) : (
            <div className="driver-list">
              {drivers.map((driver, index) => (
                <DriverCard
                  key={driver.uuid}
                  driver={driver}
                  index={index + (draft ? 1 : 0)}
                  items={driverResults.get(driver.uuid) ?? []}
                  onChange={(updated) => handleDriverChange(driver.uuid, updated)}
                  onRemove={() => removeDriver(driver.uuid)}
                  onNotify={(message) => showToast(message)}
                />
              ))}
            </div>
          )}

          {drivers.length > 0 || draft ? (
            <div className="add-driver-row">
              <button type="button" className="btn btn--ghost" onClick={addDriver} disabled={atLimit}>
                Add another driver
              </button>
              <p className="note">
                {atLimit
                  ? 'The free version supports up to 5 drivers.'
                  : `${siteConfig.MAX_DRIVERS - totalSlots} of ${siteConfig.MAX_DRIVERS} driver slots available.`}
              </p>
            </div>
          ) : null}

          <FleetSummary drivers={drivers} today={today} />

          <DataToolbar
            driverCount={drivers.length}
            savedAt={savedAt}
            storageMode={storageMode}
            saveState={saveState}
            onExport={handleExport}
            onImport={() => setImportOpen(true)}
            onClear={() => setClearOpen(true)}
            onDownloadTemplate={handleDownloadTemplate}
            serverItemCount={chainSnapshot?.items.length ?? 0}
          />
          <AuditLogPanel entries={auditLog} />
        </>
      )}

      <ImportDialog
        open={importOpen}
        currentCount={drivers.length}
        onClose={() => setImportOpen(false)}
        onConfirm={handleImport}
      />
      <ClearConfirmDialog
        open={clearOpen}
        driverCount={drivers.length}
        onClose={() => setClearOpen(false)}
        onConfirm={handleClear}
        onBackup={handleExport}
      />

      <div className="toast-region" role="status" aria-live="polite">
        {toast ? (
          <div className="toast">
            <p>{toast.message}</p>
            {toast.undo ? (
              <button type="button" className="btn btn--small" onClick={toast.undo}>
                Undo
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
