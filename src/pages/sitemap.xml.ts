import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

// F2-4: dqf sitemap is generated so tools + blog are always covered.
// Spec: absolute URLs from Astro.site; lastmod from dateModified (build date fallback);
// no priority/changefreq; noindex entries excluded.
export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL('https://dqfsuite.com');
  const buildDate = new Date().toISOString().slice(0, 10);

  const tools = await getCollection('tools', ({ data }) => !data.noindex);
  const blog = await getCollection('blog', ({ data }) => !data.noindex);
  const faq = await getCollection('faq', ({ data }) => !data.noindex);
  const toolbox = await getCollection('toolbox', ({ data }) => !data.noindex);

  const staticPages = [
    { path: '/', lastmod: buildDate },
    { path: '/tools/', lastmod: buildDate },
    { path: '/toolbox/', lastmod: buildDate },
    { path: '/faq/', lastmod: buildDate },
    { path: '/privacy/', lastmod: '2026-11-13' },
    { path: '/terms/', lastmod: '2026-11-13' },
    { path: '/pricing/', lastmod: '2026-11-26' },
    { path: '/refund/', lastmod: '2026-11-26' },
  ];

  const contentPages = [
    ...tools.map((entry) => ({
      path: `/tools/${entry.id}/`,
      lastmod: (entry.data.dateModified ?? entry.data.datePublished ?? new Date(buildDate)).toISOString().slice(0, 10),
    })),
    ...blog.map((entry) => ({
      path: `/blog/${entry.id}/`,
      lastmod: (entry.data.dateModified ?? entry.data.datePublished).toISOString().slice(0, 10),
    })),
    ...faq.map((entry) => ({
      path: `/faq/${entry.id}/`,
      lastmod: (entry.data.dateModified ?? entry.data.datePublished ?? new Date(buildDate)).toISOString().slice(0, 10),
    })),
    ...toolbox.map((entry) => ({
      path: `/toolbox/${entry.id}/`,
      lastmod: (entry.data.dateModified ?? entry.data.datePublished ?? new Date(buildDate)).toISOString().slice(0, 10),
    })),
  ];

  const seen = new Set<string>();
  const urls = [...staticPages, ...contentPages].filter((page) => {
    if (seen.has(page.path)) return false;
    seen.add(page.path);
    return true;
  });

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (page) => `  <url>
    <loc>${new URL(page.path, origin).toString()}</loc>
    <lastmod>${page.lastmod}</lastmod>
  </url>`,
  )
  .join('\n')}
</urlset>
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
