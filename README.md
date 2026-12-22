# Cotizaciones Bolivia

Sitio estático en Astro para consultar cotizaciones en bolivianos del BCB y
Binance P2P. Conserva las guías HTML, la calculadora, los gráficos y los temas
claro y oscuro.

## Desarrollo

Requiere Node.js 22.23.4 o superior y npm 9.6.5 o superior.

```bash
npm install
npm run dev
```

Abrí la dirección que muestra Astro, normalmente `http://localhost:4321/`.
Para compilar y ejecutar las pruebas:

```bash
npm test
npm run build
npm run preview
```

## Datos y publicación

- JavaScript consulta `/data.json` al abrir el sitio y cada 60 segundos.
  Ante un error reintenta cada 10 segundos hasta cinco veces.
- En desarrollo y en `dist/` se usa el archivo de `public/data.json`.
- GitHub Pages publica `docs/`. El backend en Go actualiza
  `docs/data.json` independientemente; no lo reemplaces con el archivo de
  desarrollo.
- Para actualizar el sitio publicado sin modificar `docs/data.json`, ejecutá
  `npm run publish:docs`. El comando requiere que el JSON publicado ya exista.

Las rutas del tablero son `/`, `/usd`, `/otros` y `/calculadora`. Las guías y
otras páginas informativas están en `src/pages/` y usan URL sin `.html`, como
`/guias/`. No se publican archivos `.html` de redirección para las URL antiguas:
las rutas limpias se sirven directamente desde su carpeta `index.html`.
Las páginas informativas usan `src/layouts/InfoPage.astro` y comparten la
cabecera, el pie, la navegación y los colores del tablero. Conservan el tema
claro u oscuro elegido en el inicio.

Los metadatos de la portada están en `src/content/head.html`;
`public/robots.txt` y `public/sitemap.xml` mantienen las URL canónicas.
`npm run test:seo` comprueba las páginas y el build.

El backend que produce las cotizaciones está en
[Programmercito/cotizaciones](https://github.com/Programmercito/cotizaciones).
