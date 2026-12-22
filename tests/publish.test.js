import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/publish-docs.mjs', import.meta.url));

test('publication copies the site without overwriting the backend JSON', (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'cotizaciones-publish-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(path.join(directory, 'dist'));
  mkdirSync(path.join(directory, 'docs'));
  writeFileSync(path.join(directory, 'dist', 'index.html'), 'Astro');
  writeFileSync(path.join(directory, 'dist', 'data.json'), 'development');
  writeFileSync(path.join(directory, 'docs', 'data.json'), 'backend');
  writeFileSync(path.join(directory, 'docs', 'CNAME'), 'dolarbolivia.org');
  writeFileSync(path.join(directory, 'docs', 'about.html'), 'stale redirect stub');
  const result = spawnSync(process.execPath, [script], { cwd: directory, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(path.join(directory, 'docs', 'index.html'), 'utf8'), 'Astro');
  assert.equal(readFileSync(path.join(directory, 'docs', 'data.json'), 'utf8'), 'backend');
  assert.equal(readFileSync(path.join(directory, 'docs', 'CNAME'), 'utf8'), 'dolarbolivia.org');
  assert.equal(existsSync(path.join(directory, 'docs', 'about.html')), false);
});
