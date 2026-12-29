/// <reference types="astro/client" />

import type { SiteConfig } from './lib/site';

declare global {
  interface Window {
    __SITE_CONFIG__?: Partial<SiteConfig>;

    VR: {
      run(site: string, inputKind?: string): {
        submit(): void;
        ok(): void;
        fail(errorCode?: 'input_invalid' | 'timeout' | 'upstream_5xx' | 'quota' | 'auth' | 'unknown'): void;
      };
      blocked(planGate?: string, quotaLeft?: number): void;
      setConsent(value: boolean): void;
      // EventSpec 1.2 侧证动作（SDK 3.3.0）：只记发生过一次，参数缺省用 site_id
      contextReused(tool?: string): boolean;
      exported(tool?: string): boolean;
      complianceSigned(tool?: string): boolean;
      officialSynced(tool?: string): boolean;
      batchStarted(tool?: string): boolean;
      debug(): { consentMode: 'granted' | 'denied' | 'unset' };
    };
  }
}

export {};
