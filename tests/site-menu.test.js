import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const menuLinks = [
  '/',
  '/usd',
  '/otros',
  '/calculadora',
  '/guias/',
  '/guias/dolar-oficial-vs-usdt/',
  '/guias/que-es-la-ufv/',
  '/guias/historia-del-tipo-de-cambio-en-bolivia/',
  '/guias/mercado-paralelo-del-dolar/',
  '/guias/que-es-usdt-y-sus-riesgos/',
  '/guias/como-leer-el-spread-compra-venta/',
  '/guias/oro-vs-dolares-para-ahorrar/',
  '/guias/ahorrar-en-bolivianos/',
  '/guias/como-evitar-estafas-bancarias/',
  '/preguntas-frecuentes/',
  '/contact/',
  '/about/',
  '/privacy-policy/',
  '/terms-of-service/',
];

test('global menu keeps the complete categorized link catalog', () => {
  const home = read('dist/index.html');
  const panel = home.match(/<aside class="[^"]*site-menu__panel[^"]*"[^>]*>([\s\S]*?)<\/nav>/);

  assert.ok(panel, 'global menu panel');
  assert.equal((home.match(/<button\b[^>]*\bdata-site-menu-toggle\b/g) || []).length, 1);
  assert.match(home, /aria-expanded="false"/);
  assert.match(home, /aria-controls="site-menu-panel"/);
  assert.doesNotMatch(panel[0], /\bpopover=/);
  assert.match(panel[0], /aria-label="Menú del sitio"/);
  assert.match(panel[0], /Cotizaciones y herramientas/);
  assert.match(panel[0], /Guías/);
  assert.match(panel[0], /Ayuda e información/);
  assert.match(panel[0], /Legal/);
  const links = [...panel[0].matchAll(/<a href="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(links, menuLinks);
});

test('home menu does not move the quote controls or cards', () => {
  const home = read('dist/index.html');
  const header = home.indexOf('<header');
  const tabs = home.indexOf('aria-label="Navegación de secciones"');
  const usdCards = home.indexOf('id="usd-cards"');
  const otherCards = home.indexOf('id="other-cards"');
  const intro = home.indexOf('id="intro"');
  const footer = home.indexOf('<footer');

  assert.ok(header < tabs, 'header before quote navigation');
  assert.ok(tabs < usdCards, 'tabs before USD cards');
  assert.ok(usdCards < otherCards, 'USD cards before other quotes');
  assert.ok(otherCards < intro, 'quotes before editorial content');
  assert.ok(intro < footer, 'editorial content before footer');
});

test('every published information page uses the same global menu and scam guide is indexed', () => {
  const sitemap = read('dist/sitemap.xml');
  const guidePath = 'guias/como-evitar-estafas-bancarias';
  const pages = [...sitemap.matchAll(/<loc>https:\/\/dolarbolivia\.org\/([^<]*)<\/loc>/g)]
    .map((match) => match[1].replace(/\/$/, ''))
    .filter(Boolean);

  for (const page of pages) {
    const html = read(`dist/${page}/index.html`);
    assert.equal((html.match(/<button\b[^>]*\bdata-site-menu-toggle\b/g) || []).length, 1, page);
    assert.ok(html.includes('/guias/como-evitar-estafas-bancarias/'), page);
  }

  assert.ok(sitemap.includes('<lastmod>2026-12-24</lastmod>'));
  const guide = read(`dist/${guidePath}/index.html`);
  assert.match(guide, /<h1>Cómo evitar estafas bancarias y digitales en Bolivia<\/h1>/);
  assert.match(guide, /bloquealaestafa\.att\.gob\.bo/);
  assert.match(guide, /www\.asfi\.gob\.bo\/node\/1486/);
});
