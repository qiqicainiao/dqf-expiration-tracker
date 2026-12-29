/**
 * 用量标识（T4.1）：一个 id = 一次"主动计算"。
 * 同一个 id 刷新不重复计费，所以**刷新复用、每次真实计算轮换**。
 * 存 sessionStorage 而非 localStorage：关掉标签页就该换新的 ——
 * 跨标签页共享"一次计算"没有业务含义，还会让两个窗口互相吃掉对方的额度。
 *
 * 单一源：TrackerApp（React 岛）与 ChainPanel（#vr-recheck 入口）都必须用同一个 id，
 * 否则同一次会话会被服务端当成两个额度桶。
 */
const USAGE_KEY = 'dqf:usage-id';

function newUsageId(): string {
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

export function ensureUsageId(): string {
  try {
    let v = window.sessionStorage.getItem(USAGE_KEY);
    if (!v) {
      v = newUsageId();
      window.sessionStorage.setItem(USAGE_KEY, v);
    }
    return v;
  } catch {
    return '';
  }
}

export function rotateUsageId(): string {
  try {
    const v = newUsageId();
    window.sessionStorage.setItem(USAGE_KEY, v);
    return v;
  } catch {
    return '';
  }
}
