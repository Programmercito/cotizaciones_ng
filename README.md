# Cotizaciones Bolivia

Sitio estático en Astro para consultar cotizaciones en bolivianos del BCB y
Binance P2P. Conserva las guías, la calculadora, los gráficos y los temas
claro y oscuro.

El menú lateral agrupa las herramientas, guías, ayuda y páginas legales. Permanece
cerrado hasta abrirlo desde el botón superior izquierdo, tanto en móvil como en escritorio. La
navegación queda fuera de la cabecera para evitar recortes y conserva las
cotizaciones como contenido principal.
Las páginas comparten el botón flotante para subir al principio; para cambiar
de sección se utiliza el menú lateral, sin un botón adicional de regreso en la cabecera.

## Desarrollo

Requiere Node.js 22.23.4 o superior y pnpm. No uses npm ni npx.

```bash
pnpm install
pnpm run dev
```

Abrí la dirección que muestra Astro, normalmente `http://localhost:4321/`.
Si agregás la configuración de una colección con el servidor ya iniciado,
reiniciá `pnpm run dev`. Las ediciones posteriores de sus artículos usan recarga automática.
Para compilar y ejecutar las pruebas:

```bash
pnpm test
pnpm run build
pnpm run preview
```

## Datos y publicación

- JavaScript consulta `/data.json` al abrir el sitio y cada 60 segundos.
  Ante un error reintenta cada 10 segundos hasta cinco veces.
- En desarrollo y en la compilación intermedia `dist/` se usa `public/data.json`.
- GitHub Pages publica `docs/`. El backend en Go actualiza
  `docs/data.json` independientemente; no lo reemplaces con el archivo de
  desarrollo.
- `pnpm run build` genera el sitio final en `docs/`, sin modificar `docs/data.json`.
  Usa `dist/` como paso intermedio para no borrar el JSON del backend al compilar.
  El comando requiere que el JSON publicado ya exista.
- `pnpm run publish:docs` se conserva como alias de `pnpm run build`.

Las rutas del tablero son `/`, `/usd`, `/otros` y `/calculadora`. Las páginas
informativas están en `src/pages/` y las guías en `src/content/guias/`.
Usan URL sin `.html`, como `/guias/`. No se publican archivos `.html` de redirección para las URL antiguas:
las rutas limpias se sirven directamente desde su carpeta `index.html`.
Las páginas informativas usan `src/layouts/InfoPage.astro` y comparten la
cabecera, el pie, la navegación y los colores del tablero. Conservan el tema
claro u oscuro elegido en el inicio.

Los metadatos de la portada están en `src/content/head.html`.
`public/robots.txt` apunta al sitemap generado por `src/pages/sitemap.xml.ts`;
las URL y fechas de las guías se obtienen de la colección.
`pnpm run test:seo` comprueba las páginas publicadas en `docs/` y el build.

## Publicar una guía en el blog

Las guías usan Content Collections de Astro, con un esquema validado en
`src/content.config.ts` y una plantilla común en `src/layouts/BlogPost.astro`.
Conservan `/guias/`, los enlaces anteriores, el menú y el estilo del sitio.
Las cotizaciones, la calculadora y las páginas institucionales no son entradas del blog.

Creá `src/content/guias/nombre-de-la-guia.md` con sus metadatos y contenido:

```markdown
---
title: "Título de la guía"
description: "Descripción para buscadores."
summary: "Resumen breve para el listado."
category: "Ahorro"
author: "equipo de Cotizaciones Bolivia"
pubDate: 2026-12-24
updatedDate: 2026-12-24
readingMinutes: 5
order: 10
---

Introducción de la guía.

## Primer consejo

Contenido en Markdown.
```

Al compilar, Astro genera `/guias/nombre-de-la-guia/` y agrega la entrada al
listado, al menú y al sitemap. `order` define su posición en el listado y el menú.
`navTitle`, `indexTitle` y `socialDescription` son opcionales para acortar el
título del menú, ajustar el título de la tarjeta y personalizar el resumen social.
`pubDate` es opcional: las guías anteriores conservan su fecha de actualización,
sin inventar una fecha de publicación.

Las guías migradas combinan Markdown con HTML para conservar tablas, avisos,
enlaces relacionados y las tarjetas de seguridad del celular.
Ejecutá `pnpm test` antes de publicar y usá `pnpm run build` para generar
el sitio publicado sin reemplazar los datos del backend.

El backend que produce las cotizaciones está en
[Programmercito/cotizaciones](https://github.com/Programmercito/cotizaciones).
