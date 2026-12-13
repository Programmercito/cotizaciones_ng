import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://dolarbolivia.org',
  output: 'static',
  build: { format: 'preserve' },
  compressHTML: false,
});
