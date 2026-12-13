import { access, cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve('dist');
const destination = path.resolve('docs');
await access(path.join(destination, 'data.json'));
await mkdir(destination, { recursive: true });
await cp(source, destination, {
  recursive: true,
  filter: (file) => path.relative(source, file) !== 'data.json',
});
