import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import DriverResultCard from '../src/components/tool/DriverResultCard';
import { shouldCompleteRun } from '../src/lib/telemetry/run-gate';
import type { ExpiryItem } from '../src/lib/calc/expiry';
// 源码原文（Vite `?raw`）：形状锁要读的字面量，不经过 Node fs，也不需要 @types/node。
import cardSrc from '../src/components/tool/DriverCard.tsx?raw';
import resultSrc from '../src/components/tool/DriverResultCard.tsx?raw';

// React 19 需要这个标记才允许在测试里手动 flush effect。
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeItem(id = 'mvr'): ExpiryItem {
  return {
    ruleId: id,
    docType: 'mvr',
    label: 'MVR pull',
    dueOn: '2027-01-01',
    status: 'ok',
    daysRemaining: 200,
    estimated: false,
    citation: '49 CFR 391.25',
    hasInput: true,
    recurring: true,
    periodLabel: '12 months',
    note: '',
  };
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function mount(props: Parameters<typeof DriverResultCard>[0]) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root?.render(createElement(DriverResultCard, props));
  });
}

afterEach(() => {
  if (root) {
    act(() => root?.unmount());
    root = null;
  }
  host?.remove();
  host = null;
});

describe('shouldCompleteRun — 「没有结果可看」不算完成', () => {
  it('0 条结果不计完成', () => {
    expect(shouldCompleteRun(0)).toBe(false);
  });

  it('1 条及以上计完成', () => {
    expect(shouldCompleteRun(1)).toBe(true);
    expect(shouldCompleteRun(6)).toBe(true);
  });

  it('非数值或负数不计完成', () => {
    expect(shouldCompleteRun(Number.NaN)).toBe(false);
    expect(shouldCompleteRun(-1)).toBe(false);
    expect(shouldCompleteRun(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe('ok 的触发点 = 结果卡渲染之后', () => {
  it('renderTicket 递增且结果卡有内容时才回调（effect 在 commit 后跑）', () => {
    let calls = 0;
    mount({
      items: [makeItem()],
      driverName: 'Driver 1',
      renderTicket: 1,
      onResultRendered: () => {
        calls += 1;
      },
    });
    expect(calls).toBe(1);
  });

  it('没有提交（renderTicket=0）不回调 —— 光渲染不算一次使用', () => {
    let calls = 0;
    mount({
      items: [makeItem()],
      driverName: 'Driver 1',
      onResultRendered: () => {
        calls += 1;
      },
    });
    expect(calls).toBe(0);
  });

  it('提交了但没有可算的结果条目不回调 —— 保存成功 ≠ 拿到结果', () => {
    let calls = 0;
    mount({
      items: [],
      driverName: 'Driver 1',
      renderTicket: 1,
      onResultRendered: () => {
        calls += 1;
      },
    });
    expect(calls).toBe(0);
  });

  it('每次提交各自计一次（ticket 1→2 会再回调一次）', () => {
    let calls = 0;
    const props = {
      items: [makeItem()],
      driverName: 'Driver 1',
      onResultRendered: () => {
        calls += 1;
      },
    };
    mount({ ...props, renderTicket: 1 });
    expect(calls).toBe(1);
    act(() => root?.render(createElement(DriverResultCard, { ...props, renderTicket: 2 })));
    expect(calls).toBe(2);
  });

  it('items 自己变化不会回调 —— 300ms 自动保存不算一次使用', () => {
    let calls = 0;
    const base = {
      driverName: 'Driver 1',
      renderTicket: 1,
      onResultRendered: () => {
        calls += 1;
      },
    };
    mount({ ...base, items: [makeItem()] });
    expect(calls).toBe(1);
    // 同一 ticket（没有新的提交），只换 items：不重复发。
    act(() =>
      root?.render(createElement(DriverResultCard, { ...base, items: [makeItem(), makeItem('cdl')] })),
    );
    expect(calls).toBe(1);
  });
});

describe('源码形状：完成事件不许回到「保存成功」那一刻', () => {
  // 只截到函数自己的收尾 `\n  };`，不靠正则猜嵌套。
  function fnBody(src: string, name: string): string {
    const start = src.indexOf(`const ${name} =`);
    expect(start, `${name} 必须存在`).toBeGreaterThan(-1);
    const end = src.indexOf('\n  };', start);
    expect(end, `${name} 必须能截到收尾`).toBeGreaterThan(start);
    return src.slice(start, end);
  }

  it('handleSubmit 先防重再发 run_start —— 双击不产生两条 run_start', () => {
    const body = fnBody(cardSrc, 'handleSubmit');
    const guard = body.indexOf('submittingRef.current');
    const runCall = body.indexOf("window.VR.run('dqf-tracker')");
    expect(guard, '必须先判断 submittingRef').toBeGreaterThan(-1);
    expect(runCall, 'run_start 只能在防重判断之后发').toBeGreaterThan(guard);
    expect(body).toMatch(/event\.preventDefault\(\)/);
    // 提交按钮在这一次使用结束前必须是 disabled，不能只靠事件里的 ref 兜底。
    expect(cardSrc).toMatch(/disabled=\{submitting\}/);
  });

  it('非草稿路径把 ok 交给结果卡，草稿路径在卸载前收尾', () => {
    const body = fnBody(cardSrc, 'handleSubmit');
    expect(body).toMatch(/pendingRunRef\.current\s*=\s*run;/);
    expect(body).toMatch(/setResultTicket\(\(ticket\)\s*=>\s*ticket\s*\+\s*1\)/);
    expect(body).toMatch(/run\.fail\(/);
    // 草稿卡保存后会被父组件卸载，结果卡不再跑 effect，必须在 return 前配对 run_done。
    expect(body).toMatch(/run\.ok\(\);\s*releaseSubmit\(\);/);
  });

  it('上一次 run 没有收尾时，新提交前先结算，避免孤儿 run_start', () => {
    const body = fnBody(cardSrc, 'handleSubmit');
    const settle = body.indexOf('settlePending()');
    const runCall = body.indexOf("window.VR.run('dqf-tracker')");
    expect(settle, '必须先结算旧句柄').toBeGreaterThan(-1);
    expect(runCall, '结算后才能开新 run').toBeGreaterThan(settle);
  });

  it('ok 只在结果卡渲染后发，而且它取的是暂存句柄', () => {
    const body = fnBody(cardSrc, 'handleResultRendered');
    expect(body).toMatch(/pendingRunRef\.current/);
    expect(body).toMatch(/\.ok\(\)/);
    expect(body).toMatch(/releaseSubmit\(\)/);
  });

  it('DriverResultCard 的 ok 回调在 useEffect 内，且只认 renderTicket', () => {
    expect(resultSrc).toMatch(/onResultRendered\?\.\(\)/);
    expect(resultSrc).toMatch(/shouldCompleteRun\(items\.length\)/);
    // 依赖数组不能塞 items：塞了就等于「打字」也算完成。
    expect(resultSrc).toMatch(/\},\s*\[renderTicket\]\);/);
  });
});
