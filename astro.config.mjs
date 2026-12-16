import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { cpSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// CF Pages 的 Functions 目录是「构建输出目录/functions」。仓库根的 functions/ 必须在这里
// 合并进 dist，否则线上会出现「静态资源已是新版、代理仍是旧版」：X-Usage-Id 被旧白名单丢掉，
// 额度永远只计 1 次，limit:3 与 403 付费墙再次变成不可达状态。
// 放在 Astro 钩子而不是 npm script，是为了不管 CF 面板用 `npm run build` 还是直接 `astro build`
// 都会产出 dist/functions，少一条静默失效路径。
const mergePageFunctions = {
  name: 'merge-page-functions',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const src = fileURLToPath(new URL('./functions', import.meta.url));
      if (!existsSync(src)) return;
      cpSync(src, fileURLToPath(new URL('./functions', dir)), { recursive: true });
    },
  },
};

export default defineConfig({
  site: 'https://dqfsuite.com',
  output: 'static',
  integrations: [react(), mergePageFunctions],
  build: {
    format: 'directory',
  },

  vite: {
    server: {
      proxy: {
        '/bff': process.env.BFF_PROXY_TARGET || 'http://127.0.0.1:8090',
      },
    },
  },
});
