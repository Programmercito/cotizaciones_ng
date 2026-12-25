import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../src/scripts/consent.js', import.meta.url), 'utf8');

function setup({ choice = null, legacyChoice = null, analyticsPage = true, storageFails = false, askConsent = true } = {}) {
  const listeners = {};
  const buttons = Object.fromEntries(['granted', 'denied'].map((value) => [value, {
    dataset: { consent: value },
    addEventListener: (_, listener) => { listeners[value] = listener; },
    focus() {},
  }]));
  const error = { hidden: true };
  const banner = {
    hidden: true,
    dataset: { analyticsPage: String(analyticsPage), askConsent: String(askConsent) },
    querySelector: (selector) => selector === '.consent-banner__error' ? error : buttons.denied,
    querySelectorAll: () => Object.values(buttons),
  };
  const settings = { hidden: true, addEventListener: (_, listener) => { listeners.settings = listener; } };
  const scripts = [];
  let stored = choice;
  let reloads = 0;
  const document = {
    querySelector: (selector) => selector === '#analytics-consent' ? banner :
      selector === '[data-consent-adsense]' ? { src: 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9676834375313066' } : settings,
    createElement: () => ({ addEventListener() {} }),
    head: { appendChild: (element) => scripts.push(element) },
  };
  const window = {
    addEventListener: (_, listener) => { listeners.storage = listener; },
    location: { reload: () => { reloads++; } },
  };
  const localStorage = {
    getItem: (key) => { if (storageFails) throw new Error('blocked'); return key === 'analytics-consent' ? legacyChoice : stored; },
    setItem: (_, value) => { if (storageFails) throw new Error('blocked'); stored = value; },
  };
  runInNewContext(script, { document, window, localStorage, console: { error() {} } });
  return { banner, error, settings, scripts, listeners, window, getChoice: () => stored, getReloads: () => reloads };
}

test('Analytics and AdSense load only after acceptance, including on later visits', () => {
  const first = setup();
  assert.equal(first.banner.hidden, false);
  assert.equal(first.scripts.length, 0);
  first.listeners.denied();
  assert.equal(first.getChoice(), 'denied');
  assert.equal(first.scripts.length, 0);
  first.listeners.settings();
  first.listeners.granted();
  assert.equal(first.getChoice(), 'granted');
  assert.match(first.scripts[0].src, /^https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=/);
  assert.match(first.scripts[1].src, /^https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=/);
  assert.equal(first.scripts[1].crossOrigin, 'anonymous');
  assert.equal(first.scripts.length, 2);
  assert.equal(setup({ choice: 'denied' }).scripts.length, 0);
  assert.equal(setup({ legacyChoice: 'granted' }).scripts.length, 0);
  assert.equal(setup({ choice: 'granted' }).scripts.length, 2);
  const info = setup({ choice: 'granted', analyticsPage: false });
  assert.equal(info.scripts.length, 1);
  assert.match(info.scripts[0].src, /adsbygoogle\.js/);
});

test('with the banner turned off, the script neither asks nor injects duplicate tags', () => {
  for (const options of [{ choice: 'granted' }, { choice: 'denied' }, { storageFails: true }]) {
    const page = setup({ ...options, askConsent: false });
    assert.equal(page.banner.hidden, true);
    assert.equal(page.settings.hidden, true);
    assert.equal(page.scripts.length, 0);
  }
});

test('revoking consent stops both services by reloading, including across tabs', () => {
  const page = setup({ choice: 'granted' });
  page.listeners.settings();
  page.listeners.denied();
  assert.equal(page.window['ga-disable-G-WG7WJG9NE3'], true);
  assert.equal(page.getReloads(), 1);
  const otherTab = setup({ choice: 'granted' });
  otherTab.listeners.storage({ key: 'cookies-consent-v2', newValue: 'denied' });
  assert.equal(otherTab.window['ga-disable-G-WG7WJG9NE3'], true);
  assert.equal(otherTab.getReloads(), 1);
  const info = setup({ choice: 'granted', analyticsPage: false });
  info.listeners.denied();
  assert.equal(info.getReloads(), 1);
});

test('storage errors do not enable Analytics and are shown to the visitor', () => {
  const page = setup({ storageFails: true });
  assert.equal(page.banner.hidden, false);
  assert.equal(page.error.hidden, false);
  page.listeners.granted();
  assert.equal(page.scripts.length, 0);
  assert.equal(page.error.hidden, false);
});
