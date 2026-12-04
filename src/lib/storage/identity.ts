/**
 * F3-0 identity：local_uuid 一次生成、永不轮换；上报只用 subject_ref。
 * 清空本地数据时由 handleClear 调用 clearLocalIdentity()，旧 subject_ref 随即失效。
 */

import { createUuid } from './schema';

export const LOCAL_UUID_KEY = 'dqf_tracker_local_uuid';

export function getLocalUuid(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(LOCAL_UUID_KEY);
    if (existing) return existing;
    const uuid = createUuid();
    window.localStorage.setItem(LOCAL_UUID_KEY, uuid);
    return uuid;
  } catch {
    return '';
  }
}

export function clearLocalIdentity(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCAL_UUID_KEY);
  } catch {
    /* 存储不可用时忽略 */
  }
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** 上报用匿名标识：local_uuid 的 SHA-256 前 16 hex；非安全上下文返回空串。 */
export async function getSubjectRef(): Promise<string> {
  const uuid = getLocalUuid();
  if (!uuid) return '';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uuid));
      return toHex(digest).slice(0, 16);
    }
  } catch {
    /* 降级到下面 */
  }
  return '';
}
