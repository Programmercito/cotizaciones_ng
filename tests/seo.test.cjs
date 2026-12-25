const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const origin = 'https://dolarbolivia.org';
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');
const sections = ['usd', 'otros', 'calculadora'];
const infoPages = () => [...read('docs', 'sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((match) => new URL(match[1]).pathname.slice(1).replace(/\/$/, ''))
  .filter((name) => name && !sections.includes(name));
const readInfo = (page) => read('docs', ...page.split('/'), 'index.html');
const guideNames = () => infoPages()
  .filter((name) => name.startsWith('guias/'))
  .map((name) => name.slice('guias/'.length));

test('build publishes the current Astro pages and assets to docs', () => {
  const files = fs.readdirSync(path.join(root, 'dist'), { recursive: true })
    .filter((name) => name !== 'data.json' && fs.statSync(path.join(root, 'dist', name)).isFile());
  assert.ok(files.length > 0);
  for (const name of files) {
    assert.deepEqual(fs.readFileSync(path.join(root, 'docs', name)), fs.readFileSync(path.join(root, 'dist', name)), name);
  }
});

test('sitemap lists each indexable page once with its canonical URL', () => {
  const sitemap = read('docs', 'sitemap.xml');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const pages = fs.readdirSync(path.join(root, 'docs'), { recursive: true })
    .filter((name) => path.basename(name) === 'index.html' && name !== 'index.html')
    .map((name) => path.dirname(name).split(path.sep).join('/'))
    .map((name) => `${origin}/${name}/`);

  assert.deepEqual(new Set(urls), new Set([`${origin}/`, ...pages]));
  assert.equal(urls.length, new Set(urls).size);
  assert.match(read('public', 'robots.txt'), /Sitemap: https:\/\/dolarbolivia\.org\/sitemap\.xml/);

  for (const url of urls) {
    const relative = new URL(url).pathname.slice(1);
    const html = relative ? readInfo(relative) : read('docs', 'index.html');
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), url);
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /<meta name="description"\s+content="[^"]+">/);
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/i);
  }
});

test('no legacy HTML redirect stubs are published', () => {
  for (const page of infoPages()) {
    assert.equal(fs.existsSync(path.join(root, 'docs', ...`${page}.html`.split('/'))), false, page);
  }
});

test('every page has consistent navigation and sitemap pages are reachable from home', () => {
  const paths = ['/', ...infoPages().map((page) => `/${page}/`)];
  const menuPaths = [
    '/', '/guias/', '/preguntas-frecuentes/', '/contact/',
    '/about/', '/privacy-policy/', '/terms-of-service/',
  ];
  const links = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)]
    .map((match) => new URL(match[1], origin))
    .filter((url) => url.origin === origin)
    .map((url) => url.pathname);
  const home = read('docs', 'index.html');
  const homeMenu = home
    .match(/<nav class="footer__legal"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(homeMenu, 'home navigation');
  assert.deepEqual(links(homeMenu[1]), menuPaths);

  const pages = new Map([['/', `${home}\n${homeMenu[1]}`]]);
  let sharedHeader;
  let sharedFooter;
  for (const pathname of paths.filter((value) => value !== '/')) {
    const html = readInfo(pathname.slice(1));
    const header = html.match(/<header class="header glass-panel site-header">([\s\S]*?)<\/header>/);
    const footer = html.match(/<footer class="footer site-footer">([\s\S]*?)<\/footer>/);
    assert.ok(header, `header missing: ${pathname}`);
    assert.ok(footer, `footer missing: ${pathname}`);
    sharedHeader ??= header[0];
    sharedFooter ??= footer[0];
    assert.equal(header[0], sharedHeader, `inconsistent header: ${pathname}`);
    assert.equal(footer[0], sharedFooter, `inconsistent footer: ${pathname}`);
    assert.ok(html.indexOf(header[0]) < html.indexOf('<h1>'), pathname);
    assert.ok(html.indexOf(footer[0]) > html.indexOf('<h1>'), pathname);
    assert.ok(links(header[1]).includes('/'), pathname);
    const menu = footer[1].match(/<nav class="footer__legal" aria-label="Información legal">([\s\S]*?)<\/nav>/);
    assert.ok(menu, `footer navigation missing: ${pathname}`);
    assert.deepEqual(links(menu[1]), menuPaths, pathname);
    pages.set(pathname, html);
  }

  const visited = new Set();
  const pending = ['/'];
  while (pending.length) {
    const pathname = pending.shift();
    if (visited.has(pathname)) continue;
    visited.add(pathname);
    for (const target of links(pages.get(pathname))) {
      if (pages.has(target) && !visited.has(target)) pending.push(target);
    }
  }
  assert.deepEqual(new Set(paths.filter((pathname) => !visited.has(pathname))), new Set());
});

test('information pages share the dashboard branding and saved theme', () => {
  const home = read('docs', 'index.html');
  for (const page of infoPages()) {
    const html = readInfo(page);
    for (const shared of ['header__logo', 'header__title', 'header__subtitle', 'footer__divider-icon', 'footer__brand-link']) {
      assert.ok(home.includes(`class="${shared}"`), shared);
      assert.ok(html.includes(`class="${shared}"`), `${page}: ${shared}`);
    }
    assert.match(html, /classList\.toggle\('theme-light', localStorage\.getItem\('theme'\) === 'light'\)/);
    assert.match(html, /class="header__left" href="\/" aria-label="Cotizaciones Bolivia, inicio"/);
    assert.doesNotMatch(html, /class="site-header__link"|Ver cotizaciones/);
  }
});

test('all pages share the scroll-to-top button instead of an inline return-home link', () => {
  const pages = ['', 'usd', 'otros', 'calculadora', ...infoPages()];
  for (const page of pages) {
    const html = page ? readInfo(page) : read('docs', 'index.html');
    assert.doesNotMatch(html, /Volver al inicio|class="back"/, page || '/');
    assert.equal((html.match(/<button\b[^>]*\bid="scroll-top"/g) || []).length, 1, page || '/');
    assert.match(html, /<button\b[^>]*aria-label="Volver arriba"[^>]*tabindex="-1"/, page || '/');
  }
});

test('all pages load Analytics and AdSense once, directly from HTML', () => {
  const pages = ['', ...sections, ...infoPages()];
  for (const page of pages) {
    const html = page ? readInfo(page) : read('docs', 'index.html');
    assert.equal(html.match(/<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-[A-Z0-9]+"/g)?.length, 1, page || '/');
    assert.equal(html.match(/<script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-\d+"/g)?.length, 1, page || '/');
  }
});

test('static pages request the current stylesheet version', () => {
  const stylesheet = fs.readFileSync(path.join(root, 'public', 'assets', 'page.css'));
  const hash = crypto.createHash('sha256').update(stylesheet).digest('hex').slice(0, 12);
  const pages = infoPages();
  for (const page of pages) {
    assert.ok(readInfo(page).includes(`href="/assets/page.css?v=${hash}"`), page);
  }
});

test('migrated pages preserve spacing around inline links and emphasis', () => {
  const about = readInfo('about');
  const guide = readInfo('guias/como-leer-el-spread-compra-venta');
  assert.match(about, /es mantenido por\s+<a href="https:\/\/devcito\.org"/);
  assert.match(guide, /aproximadamente\s+<strong>4,17% del monto pagado<\/strong>/);
});

test('Astro home page renders the dashboard and valid site metadata', () => {
  const html = read('docs', 'index.html');
  assert.match(html, /<h1 class="header__title">Cotizaciones/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.doesNotMatch(html, /<app-root>/);
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  assert.ok(title.includes('Cotizaciones Bolivia'));
  assert.ok(html.includes(`<meta property="og:title" content="${title}">`));
  assert.ok(html.includes(`<meta name="twitter:title" content="${title}">`));
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const graph = JSON.parse(json)['@graph'];
  assert.ok(graph.some((item) => item['@type'] === 'WebSite' && item.url === `${origin}/`));
  assert.ok(graph.some((item) => item['@type'] === 'WebApplication' && item.url === `${origin}/`));
});

test('dashboard sections have their own title and description', () => {
  const meta = ['', ...sections].map((page) => {
    const html = read('docs', page, 'index.html');
    return [html.match(/<title>([^<]+)<\/title>/)[1], html.match(/<meta name="description"\s+content="([^"]+)"/)[1]];
  });
  assert.equal(new Set(meta.map(([title]) => title)).size, meta.length);
  assert.equal(new Set(meta.map(([, description]) => description)).size, meta.length);
});

test('every page carries the financial notice once', () => {
  for (const page of ['', ...sections, ...infoPages()]) {
    const html = page ? readInfo(page) : read('docs', 'index.html');
    assert.equal(html.match(/class="financial-notice/g)?.length, 1, page || '/');
  }
});

test('quote pages warn below the content, and guides end with a disclaimer and author bio', () => {
  for (const page of ['', ...sections]) {
    const html = read('docs', page, 'index.html');
    assert.ok(html.indexOf('class="financial-notice') > html.indexOf('id="content"'), page || '/');
  }
  for (const name of guideNames()) {
    const html = readInfo(`guias/${name}`);
    assert.match(html, /class="disclaimer"[\s\S]*?class="author-bio"/, name);
  }
});

test('guides have a share image and a large social card', () => {
  for (const name of guideNames()) {
    const html = readInfo(`guias/${name}`);
    assert.ok(html.includes(`<meta property="og:image" content="${origin}/og-image.png">`), name);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  }
  const image = fs.readFileSync(path.join(root, 'public', 'og-image.png'));
  const home = read('docs', 'index.html');
  assert.ok(home.includes(`<meta property="og:image:width" content="${image.readUInt32BE(16)}">`));
  assert.ok(home.includes(`<meta property="og:image:height" content="${image.readUInt32BE(20)}">`));
});

test('guide articles do not repeat substantial paragraphs', () => {
  const paragraphs = new Map();
  for (const name of guideNames()) {
    const html = readInfo(`guias/${name}`);
    const article = html.slice(html.indexOf('<h1>'), html.indexOf('<div class="disclaimer">'));
    for (const match of article.matchAll(/<p(?!\s+class="article-meta")[^>]*>([\s\S]*?)<\/p>/g)) {
      const text = match[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      if (text.length < 70) continue;
      assert.ok(!paragraphs.has(text), `${name} repeats a paragraph from ${paragraphs.get(text)}`);
      paragraphs.set(text, name);
    }
  }
});

test('guide structured data matches the visible article and navigation', () => {
  for (const name of guideNames()) {
    const html = readInfo(`guias/${name}`);
    const title = html.match(/<h1>([^<]+)<\/h1>/)[1];
    const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
    const graph = JSON.parse(json)['@graph'];
    const article = graph.find((item) => item['@type'] === 'Article');
    const breadcrumb = graph.find((item) => item['@type'] === 'BreadcrumbList');

    assert.equal(article.headline, title, name);
    assert.equal(article.mainEntityOfPage, `${origin}/guias/${name}/`, name);
    assert.ok(html.includes(`Por el ${article.author.name}`), name);
    assert.equal(article.author.url, `${origin}/about/`, name);
    assert.match(article.dateModified, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(html.includes(`<time datetime="${article.dateModified}">`), name);
    assert.ok(read('docs', 'sitemap.xml').includes(`<loc>${origin}/guias/${name}/</loc><lastmod>${article.dateModified}</lastmod>`), name);
    assert.deepEqual(breadcrumb.itemListElement.map((item) => item.position), [1, 2, 3], name);
    assert.deepEqual(breadcrumb.itemListElement.map((item) => item.name), ['Inicio', 'Guías', title], name);
    assert.equal(breadcrumb.itemListElement[0].item, `${origin}/`, name);
    assert.equal(breadcrumb.itemListElement[1].item, `${origin}/guias/`, name);
    assert.match(html, /<nav class="breadcrumbs"><a href="\/">Inicio<\/a> · <a href="\/guias\/">Guías<\/a><\/nav>/);
  }
});

test('Markdown blog entries generate articles, index cards, menu links and sitemap entries', () => {
  const names = fs.readdirSync(path.join(root, 'src', 'content', 'guias'), { recursive: true })
    .filter((name) => name.endsWith('.md'))
    .map((name) => name.slice(0, -3).split(path.sep).join('/'));
  assert.ok(names.length > 0);
  assert.deepEqual(new Set(guideNames()), new Set(names));
  const index = readInfo('guias');
  const cards = new Map([...index.matchAll(/<a class="guide-card" href="([^"]+)">([\s\S]*?)<\/a>/g)]
    .map((match) => [match[1], match[2]]));
  assert.equal(cards.size, names.length);
  const home = read('docs', 'index.html');
  const menu = home.match(/<aside\b[\s\S]*?<\/aside>/)[0];
  for (const name of names) {
    const href = `/guias/${name}/`;
    const html = readInfo(`guias/${name}`);
    const article = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
      ['@graph'].find((item) => item['@type'] === 'Article');
    assert.match(html, /<h2\b/);
    assert.ok(menu.includes(`href="${href}"`), name);
    const card = cards.get(href);
    assert.ok(card, name);
    assert.equal(typeof article.articleSection, 'string', name);
    assert.ok(card.includes(article.articleSection), name);
    assert.ok(card.includes(`<time datetime="${article.dateModified}">`), name);
  }
});

test('FAQ structured data matches the visible questions and answers', () => {
  const html = readInfo('preguntas-frecuentes');
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const faq = JSON.parse(json);
  const text = (value) => value.replace(/<[^>]*>/g, '').replace(/&#64;/g, '@').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const visible = [...html.matchAll(/<div class="faq-item">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>\s*<\/div>/g)];
  assert.equal(faq['@type'], 'FAQPage');
  assert.equal(faq.mainEntity.length, visible.length);
  for (const [index, item] of faq.mainEntity.entries()) {
    assert.equal(item.name, text(visible[index][1]));
    assert.equal(item.acceptedAnswer.text, text(visible[index][2]));
  }
});

test('AdSense publisher matches ads.txt', () => {
  const html = read('docs', 'index.html');
  const publisher = html.match(/adsbygoogle\.js\?client=ca-(pub-\d+)/)[1];
  assert.ok(read('public', 'ads.txt').split(/\r?\n/).some((line) =>
    line.trim() === `google.com, ${publisher}, DIRECT, f08c47fec0942fa0`));
  for (const name of guideNames()) {
    const guide = readInfo(`guias/${name}`);
    const scripts = [...guide.matchAll(/<script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-(pub-\d+)" crossorigin="anonymous"><\/script>/g)];
    assert.equal(scripts.length, 1, name);
    assert.equal(scripts[0][1], publisher, name);
  }
});

test('every published HTML page retains the AdSense verification tag', () => {
  for (const page of infoPages()) {
    assert.match(readInfo(page), /<meta name="google-adsense-account" content="ca-pub-\d+">/, page);
  }
});

test('built SEO files match their sources and the home bundle exists', () => {
  assert.equal(read('docs', 'robots.txt'), read('public', 'robots.txt'));
  assert.equal(read('docs', 'ads.txt'), read('public', 'ads.txt'));
  for (const page of infoPages()) assert.ok(fs.existsSync(path.join(root, 'docs', ...page.split('/'), 'index.html')), page);
  const published = read('docs', 'index.html');
  assert.match(published, /<base href="\/">/);
  assert.match(published, /<h1 class="header__title">Cotizaciones/);
  const bundle = published.match(/src="(\/_astro\/[^"]+\.js)"/)[1];
  assert.ok(fs.existsSync(path.join(root, 'docs', bundle.slice(1))), bundle);
  for (const section of ['usd', 'otros', 'calculadora']) {
    assert.ok(fs.existsSync(path.join(root, 'docs', section, 'index.html')), section);
  }
});
