import { getCollection } from 'astro:content';

export type SiteLink = {
  href: string;
  label: string;
};

export type SiteLinkGroup = {
  label: string;
  links: SiteLink[];
};

export async function getGuides() {
  const guides = await getCollection('guides');
  if (guides.length === 0) {
    throw new Error('La colección de guías está vacía. Revisá src/content/guias y reiniciá Astro si cambiaste su configuración.');
  }
  return guides.sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}

export async function getNavigationGroups(): Promise<SiteLinkGroup[]> {
  const guides = await getGuides();
  return [
    {
      label: 'Cotizaciones y herramientas',
      links: [
        { href: '/', label: 'Inicio' },
        { href: '/usd', label: 'Dólar oficial y USDT' },
        { href: '/otros', label: 'Oro, plata, euro y UFV' },
        { href: '/calculadora', label: 'Calculadora' },
      ],
    },
    {
      label: 'Guías',
      links: [
        { href: '/guias/', label: 'Todas las guías' },
        ...guides.map(({ id, data }) => ({
          href: `/guias/${id}/`,
          label: data.navTitle ?? data.title,
        })),
      ],
    },
    {
      label: 'Ayuda e información',
      links: [
        { href: '/preguntas-frecuentes/', label: 'Preguntas frecuentes' },
        { href: '/contact/', label: 'Contacto' },
        { href: '/about/', label: 'Sobre el sitio' },
      ],
    },
    {
      label: 'Legal',
      links: [
        { href: '/privacy-policy/', label: 'Política de Privacidad' },
        { href: '/terms-of-service/', label: 'Términos y Condiciones' },
      ],
    },
  ];
}

export const footerLinks: SiteLink[] = [
  { href: '/', label: 'Inicio' },
  { href: '/guias/', label: 'Guías' },
  { href: '/preguntas-frecuentes/', label: 'Preguntas frecuentes' },
  { href: '/contact/', label: 'Contacto' },
  { href: '/about/', label: 'Sobre nosotros' },
  { href: '/privacy-policy/', label: 'Política de Privacidad' },
  { href: '/terms-of-service/', label: 'Términos y Condiciones' },
];
