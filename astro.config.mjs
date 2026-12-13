import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://dolarbolivia.org',
  output: 'static',
  build: { format: 'directory' },
  compressHTML: false,
});
