const legacyPages = [
  'guias',
  'guias/dolar-oficial-vs-usdt',
  'guias/que-es-la-ufv',
  'guias/historia-del-tipo-de-cambio-en-bolivia',
  'guias/mercado-paralelo-del-dolar',
  'guias/que-es-usdt-y-sus-riesgos',
  'guias/como-leer-el-spread-compra-venta',
  'guias/oro-vs-dolares-para-ahorrar',
  'guias/ahorrar-en-bolivianos',
  'preguntas-frecuentes',
  'contact',
  'about',
  'privacy-policy',
  'terms-of-service',
];

export function getStaticPaths() {
  return legacyPages.map((legacy) => ({ params: { legacy } }));
}

export function GET({ params }) {
  const destination = `/${params.legacy}/`;
  return new Response(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0;url=${destination}">
  <link rel="canonical" href="https://dolarbolivia.org${destination}">
  <title>Redirigiendo</title>
</head>
<body><a href="${destination}">Ir a la página</a></body>
</html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
