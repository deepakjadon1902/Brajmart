export const SITE_URL = 'https://www.brajmart.com';
export const SITE_NAME = 'BrajMart';
export const DEFAULT_IMAGE = `${SITE_URL}/logo.png`;
export const DEFAULT_TITLE = 'BrajMart | Vrindavan Prasadam, Tulsi Mala & Devotional Products';
export const DEFAULT_DESCRIPTION =
  'Shop Vrindavan prasadam, Tulsi malas, puja items, spiritual books, deity shringar and other devotional products from BrajMart.';

export const absoluteUrl = (path = '/') => {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

export const getOrganizationSchema = (logo = DEFAULT_IMAGE) => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  legalName: 'BrajMart EcomTech LLP',
  url: SITE_URL,
  logo: absoluteUrl(logo),
  email: 'support@brajmart.com',
  contactPoint: {
    '@type': 'ContactPoint',
    telephone: '+91-9634359003',
    email: 'support@brajmart.com',
    contactType: 'customer service',
  },
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Keshav Kunj, Near ISKCON Raman Reti',
    addressLocality: 'Vrindavan',
    addressRegion: 'Uttar Pradesh',
    postalCode: '281121',
    addressCountry: 'IN',
  },
});

export const cleanMetaText = (value: string, maxLength = 160) => {
  const clean = String(value || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}...`;
};

export const safeJsonLd = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

export const breadcrumbSchema = (items: Array<{ name: string; path: string }>) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path),
  })),
});
