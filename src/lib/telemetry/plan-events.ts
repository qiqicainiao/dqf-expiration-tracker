/**
 * F3-0 plan_* 埋点开关：S1 批复前一律不发。
 * 批复后把 PLAN_EVENTS_ENABLED 置 true，并由平台注入 window.__vrTrackEvent。
 */

export const PLAN_EVENTS_ENABLED = false;

export type PlanEventName = 'plan_save' | 'plan_revise' | 'plan_compare';

declare global {
  interface Window {
    __vrTrackEvent?: (name: string, props: Record<string, unknown>) => void;
  }
}

export function trackPlanEvent(name: PlanEventName, props: Record<string, unknown> = {}): boolean {
  if (!PLAN_EVENTS_ENABLED) return false;
  try {
    if (typeof window !== 'undefined' && typeof window.__vrTrackEvent === 'function') {
      window.__vrTrackEvent(name, props);
      return true;
    }
  } catch {
    /* 埋点失败不影响业务 */
  }
  return false;
}
