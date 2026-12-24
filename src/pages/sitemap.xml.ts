import type { APIRoute } from 'astro';
import { footerLinks, getGuides } from '../content/siteNavigation';

export const GET: APIRoute = async ({ site }) => {
  const guides = await getGuides();
  const pages = [
    ...[...footerLinks.map(({ href }) => href), '/usd/', '/otros/', '/calculadora/']
      .map((href) => ({ href, lastmod: undefined })),
    ...guides.map(({ id, data }) => ({
      href: `/guias/${id}/`,
      lastmod: data.updatedDate.toISOString().slice(0, 10),
    })),
  ];
  const urls = pages.map(({ href, lastmod }) => {
    const url = new URL(href, site).href.replaceAll('&', '&amp;');
    return `  <url><loc>${url}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
