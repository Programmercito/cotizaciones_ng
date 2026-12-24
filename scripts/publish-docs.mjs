import { access, cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve('dist');
const destination = path.resolve('docs');
const preserved = new Set(['data.json', 'CNAME', '.nojekyll']);
await access(path.join(destination, 'data.json'));
await mkdir(destination, { recursive: true });
for (const entry of await readdir(destination)) {
  if (!preserved.has(entry)) {
    await rm(path.join(destination, entry), { recursive: true, force: true });
  }
}
await cp(source, destination, {
  recursive: true,
  filter: (file) => path.relative(source, file) !== 'data.json',
});
console.info('Sitio generado en docs; data.json del backend conservado.');
