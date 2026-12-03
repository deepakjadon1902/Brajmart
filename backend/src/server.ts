import express, { type Request, type Response, type NextFunction, type ErrorRequestHandler } from 'express';
import compression from 'compression';
import cors, { type CorsOptions, type CorsOptionsDelegate } from 'cors';
import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import productRoutes from './routes/products';
import categoryRoutes from './routes/categories';
import orderRoutes from './routes/orders';
import shippingLabelRoutes from './routes/shippingLabels';
import paymentRoutes from './routes/payments';
import payuRoutes from './routes/payu';
import cashfreeRoutes from './routes/cashfree';
import settingsRoutes from './routes/settings';
import uploadRoutes from './routes/upload';
import razorpayRoutes from './routes/razorpay';
import couponRoutes from './routes/coupons';
import cartRoutes from './routes/cart';
import wishlistRoutes from './routes/wishlist';
import collectionRoutes from './routes/collections';
import heroSlidesRoutes from './routes/heroSlides';
import blogRoutes from './routes/blogs';
import analyticsRoutes from './routes/analytics';
import inventoryRoutes from './routes/inventory';
import adminAuditLogRoutes from './routes/adminAuditLogs';
import reviewRoutes from './routes/reviews';
import recommendationRoutes from './routes/recommendations';
import bundleRoutes from './routes/bundles';
import metaConversionRoutes from './routes/metaConversions';
import emailFollowupRoutes from './routes/emailFollowups';
import consentRoutes from './routes/consent';
import { isDbConnected, dbQuery } from './lib/db';
import { isCorsOriginAllowed, resolveCorsOrigins, resolveSiteUrl } from './lib/environmentOrigins';

const app = express();
const SITE_URL = resolveSiteUrl();
const DEFAULT_CORS_ORIGINS = [
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:8081',
  'http://127.0.0.1:8081',
  'https://www.brajmart.com',
  'https://brajmart.com',
];

const corsOrigins = resolveCorsOrigins(process.env, DEFAULT_CORS_ORIGINS);

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const toPositiveInt = (value: unknown, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 4096) : fallback;
};
const allowedUploadExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);

app.get('/uploads/:filename', async (req: Request, res: Response, next: NextFunction) => {
  const width = toPositiveInt(req.query.width, 0);
  const height = toPositiveInt(req.query.height, 0);
  const quality = toPositiveInt(req.query.quality ?? req.query.q, 78);
  const fitRaw = String(req.query.fit || '').toLowerCase();
  const fit = fitRaw === 'contain' ? 'contain' : 'cover';
  const wantsResize = width > 0 || height > 0 || req.query.format || req.query.fmt;

  if (!wantsResize) return next();

  const filename = path.basename(String(req.params.filename || ''));
  const ext = path.extname(filename).toLowerCase();
  if (!allowedUploadExtensions.has(ext)) return res.status(404).send('Not found');
  const filePath = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(filePath)) return res.status(404).send('Not found');

  try {
    let image = sharp(filePath, { failOn: 'none' });
    if (width > 0 || height > 0) {
      image = image.resize({
        width: width > 0 ? width : undefined,
        height: height > 0 ? height : undefined,
        fit,
        withoutEnlargement: true,
      });
    }

    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.type('image/webp');
    const stream = image.webp({ quality: Math.max(35, Math.min(quality, 85)) }).pipe(res);
    stream.on?.('error', (err: Error) => {
      if (!res.headersSent) res.status(500).end(err?.message || 'Image processing failed');
    });
  } catch (err: unknown) {
    const message = err !== null && (typeof err === 'object' || typeof err === 'function') && 'message' in err ? err.message : undefined;
    return res.status(500).send(message || 'Image processing failed');
  }
});

app.use(compression());
const corsOptions: CorsOptionsDelegate<Request> = (req: Request, callback: (err: Error | null, options?: CorsOptions) => void) => {
  const origin = req.headers.origin;
  const allowed = isCorsOriginAllowed(origin, corsOrigins);

  if (!allowed) return callback(Object.assign(new Error(`CORS blocked origin: ${origin}`), { status: 403 }));
  callback(null, { origin: true, credentials: true });
};
const corsMiddleware = cors(corsOptions);
app.use((req: Request, res: Response, next: NextFunction) => {
  // PayU returns to this endpoint with a signed form POST from its own domain.
  // It is a top-level browser navigation, so CORS does not apply. Skip the
  // global origin rejection here; the callback route verifies PayU's SHA-512
  // signature before it updates the order or redirects the customer.
  const requestPath = String(req.path || '').replace(/\/+$/, '').toLowerCase();
  if (requestPath === '/api/payu/callback') return next();
  return corsMiddleware(req, res, next);
});

type RawBodyRequest = IncomingMessage & { originalUrl?: string; rawBody?: string };
app.use(express.json({
  limit: '50mb',
  verify: (req: RawBodyRequest, _res: ServerResponse, buf: Buffer) => {
    const pathname = req.originalUrl?.split('?')[0].replace(/\/+$/, '').toLowerCase();
    if (pathname === '/api/razorpay/webhook' || pathname === '/api/cashfree/webhook') {
      req.rawBody = buf.toString('utf8');
    }
  },
}));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const normalizeLegacySlug = (value: unknown) =>
  String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

const legacyProductTagRedirects: Record<string, string> = {
  'best-selling-product': 'bestseller',
  'best-selling-products': 'bestseller',
  'best-seller': 'bestseller',
  'best-sellers': 'bestseller',
  bestseller: 'bestseller',
  latest: 'latest',
  'latest-product': 'latest',
  'latest-products': 'latest',
  'new-arrival': 'new',
  'new-arrivals': 'new',
  new: 'new',
  accessories: 'accessories',
  prasadam: 'prasadam',
  exclusive: 'exclusive',
};

app.get(['/product-tag/:slug', '/product-tag/:slug/'], (req: Request, res: Response) => {
  const tag = legacyProductTagRedirects[normalizeLegacySlug(req.params.slug)];
  res.redirect(301, tag ? `/products?tag=${encodeURIComponent(tag)}` : '/products');
});

app.get(['/product-category/:slug', '/product-category/:slug/'], (req: Request, res: Response) => {
  const slug = normalizeLegacySlug(req.params.slug);
  res.redirect(301, slug ? `/category/${slug}` : '/categories');
});

app.get(['/product-category/:slug/:subSlug', '/product-category/:slug/:subSlug/'], (req: Request, res: Response) => {
  const slug = normalizeLegacySlug(req.params.slug);
  const subSlug = normalizeLegacySlug(req.params.subSlug);
  res.redirect(301, slug && subSlug ? `/category/${slug}/${subSlug}` : slug ? `/category/${slug}` : '/categories');
});

app.use('/uploads', (req: Request, res: Response, next: NextFunction) => {
  const ext = path.extname(String(req.path || '')).toLowerCase();
  if (!allowedUploadExtensions.has(ext)) return res.status(404).send('Not found');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
}, express.static(UPLOADS_DIR, {
  maxAge: '7d',
  setHeaders: (res: ServerResponse) => {
    res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
  },
}));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/shipping-labels', shippingLabelRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/payu', payuRoutes);
app.use('/api/cashfree', cashfreeRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/razorpay', razorpayRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/hero-slides', heroSlidesRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/admin/audit-logs', adminAuditLogRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/bundles', bundleRoutes);
app.use('/api/meta/conversions', metaConversionRoutes);
app.use('/api/email-followups', emailFollowupRoutes);
app.use('/api/consent', consentRoutes);

app.get('/api/health', (_req: Request, res: Response) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

const xmlEscape = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const slugify = (value: unknown) =>
  String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

const toLastmod = (value: unknown) => {
  if (!value) return '';
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
};

type SitemapEntry = {
  path: string;
  priority: string;
  changefreq: string;
  lastmod?: string | null;
};

const staticSitemapEntries: SitemapEntry[] = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/products', priority: '0.9', changefreq: 'daily' },
  { path: '/categories', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/spiritual-books', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/prasadam', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/idols-shringar', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/incense-pooja', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/incense-pooja-items', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/accessories', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/clothing', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/groceries', priority: '0.8', changefreq: 'weekly' },
  { path: '/category/braj-yatra', priority: '0.8', changefreq: 'weekly' },
  { path: '/blog', priority: '0.6', changefreq: 'weekly' },
  { path: '/braj-darshan/vrindavan', priority: '0.7', changefreq: 'monthly' },
  { path: '/braj-darshan/mathura', priority: '0.7', changefreq: 'monthly' },
  { path: '/braj-darshan/govardhan', priority: '0.7', changefreq: 'monthly' },
  { path: '/braj-darshan/nandgaon', priority: '0.7', changefreq: 'monthly' },
  { path: '/braj-darshan/barsana', priority: '0.7', changefreq: 'monthly' },
  { path: '/braj-darshan/gokul', priority: '0.7', changefreq: 'monthly' },
  { path: '/about', priority: '0.6', changefreq: 'monthly' },
  { path: '/contact', priority: '0.6', changefreq: 'monthly' },
  { path: '/help-center', priority: '0.5', changefreq: 'monthly' },
  { path: '/customer-service', priority: '0.5', changefreq: 'monthly' },
  { path: '/privacy-policy', priority: '0.3', changefreq: 'yearly' },
  { path: '/terms', priority: '0.3', changefreq: 'yearly' },
  { path: '/shipping-delivery', priority: '0.3', changefreq: 'yearly' },
  { path: '/return-policy', priority: '0.3', changefreq: 'yearly' },
  { path: '/payment-method', priority: '0.3', changefreq: 'yearly' },
];

app.get('/robots.txt', (_req: Request, res: Response) => {
  res.type('text/plain').send([
    'User-agent: *',
    'Allow: /',
    '# Block filter, sort, search, and pagination URLs',
    'Disallow: /*?sort=',
    'Disallow: /*?filter=',
    'Disallow: /*?page=',
    'Disallow: /*?category=',
    'Disallow: /*?color=',
    'Disallow: /*?price=',
    'Disallow: /*?brand=',
    'Disallow: /search',
    'Disallow: /search?',
    'Disallow: /search/',
    '# Block private, transactional, account, and API routes',
    'Disallow: /api/',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /compare',
    'Disallow: /account',
    'Disallow: /my-orders',
    'Disallow: /profile',
    'Disallow: /wishlist',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /admin',
    'Disallow: /orders',
    'Disallow: /oauth-callback',
    'Disallow: /verify-email',
    'Disallow: /verify-otp',
    'Disallow: /forgot-password',
    'Disallow: /track-order',
    'Disallow: /track-orders',
    'Disallow: /payment-status/',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    `Sitemap: ${SITE_URL}/sitemap_index.xml`,
  ].join('\n'));
});

app.get('/llms.txt', async (_req: Request, res: Response) => {
  const generatedAt = new Date().toISOString();
  const categories: string[] = [];
  const products: string[] = [];
  const blogs: string[] = [];

  if (isDbConnected()) {
    try {
      const [categoryRows, productRows, blogRows] = await Promise.all([
        dbQuery<any>('SELECT name, product_count FROM categories WHERE archived_at IS NULL AND name IS NOT NULL AND name <> "" ORDER BY (display_order IS NULL OR display_order = 0) ASC, display_order ASC, created_at DESC LIMIT 40'),
        dbQuery<any>('SELECT name, slug, price, in_stock, category, updated_at FROM products WHERE archived_at IS NULL AND slug IS NOT NULL AND slug <> "" ORDER BY updated_at DESC LIMIT 40'),
        dbQuery<any>("SELECT title, slug, excerpt FROM blogs WHERE archived_at IS NULL AND slug IS NOT NULL AND slug <> '' AND status = 'published' ORDER BY COALESCE(published_at, created_at) DESC LIMIT 20").catch(() => []),
      ]);

      for (const row of categoryRows || []) {
        const slug = slugify(row.name);
        if (slug) categories.push(`- ${String(row.name).trim()}${Number(row.product_count || 0) > 0 ? ` (${Number(row.product_count)} products)` : ''}: ${SITE_URL}/category/${slug}`);
      }
      for (const row of productRows || []) {
        const slug = slugify(row.slug);
        if (!slug) continue;
        const details = [
          row.category ? `category: ${String(row.category).trim()}` : '',
          Number(row.price || 0) > 0 ? `price: INR ${Number(row.price)}` : '',
          Number(row.in_stock || 0) ? 'availability: check product page' : 'availability: may be unavailable',
        ].filter(Boolean).join('; ');
        products.push(`- ${String(row.name || '').trim()}: ${SITE_URL}/product/${slug}${details ? ` (${details})` : ''}`);
      }
      for (const row of blogRows || []) {
        const slug = slugify(row.slug);
        if (slug) blogs.push(`- ${String(row.title || '').trim()}: ${SITE_URL}/blog/${slug}`);
      }
    } catch (err) {
      console.error('Failed to build llms.txt:', err);
    }
  }

  const content = [
    '# Brajmart',
    '',
    'Brajmart is an online devotional commerce website for authentic Vrindavan and Braj-inspired products, including prasadam, tulsi malas, puja items, spiritual books, deity shringar, accessories, groceries, and Braj Yatra-related items.',
    '',
    `Canonical site: ${SITE_URL}`,
    '',
    '## Main Public Sections',
    '',
    `- Homepage: ${SITE_URL}/`,
    `- Products: ${SITE_URL}/products`,
    `- Categories: ${SITE_URL}/categories`,
    `- Blog: ${SITE_URL}/blog`,
    `- About Brajmart: ${SITE_URL}/about`,
    `- Contact: ${SITE_URL}/contact`,
    `- Help Center: ${SITE_URL}/help-center`,
    `- Customer Service: ${SITE_URL}/customer-service`,
    '',
    '## Shopping And Product Information',
    '',
    'Public product pages contain product names, descriptions, images, categories, prices in INR, visible stock or availability signals, SKU information when available, shipping/return links, and related products. Private, transactional, administrative, authentication, account, order, checkout, payment callback, and API areas are not intended for indexing.',
    '',
    '## Categories',
    '',
    categories.length ? categories.join('\n') : `- Browse categories: ${SITE_URL}/categories`,
    '',
    '## Representative Public Products',
    '',
    'The full indexable catalog is listed in the XML sitemap. This file includes a compact public sample rather than duplicating every product.',
    '',
    products.length ? products.join('\n') : `- Product catalog: ${SITE_URL}/products`,
    '',
    '## Blog And Guides',
    '',
    blogs.length ? blogs.join('\n') : `- Blog: ${SITE_URL}/blog`,
    '',
    '## Public Policies',
    '',
    `- Shipping and Delivery: ${SITE_URL}/shipping-delivery`,
    `- Return Policy: ${SITE_URL}/return-policy`,
    `- Privacy Policy: ${SITE_URL}/privacy-policy`,
    `- Payment Methods: ${SITE_URL}/payment-method`,
    `- Terms and Conditions: ${SITE_URL}/terms`,
    '',
    '## Machine-Readable Resources',
    '',
    `- Robots policy: ${SITE_URL}/robots.txt`,
    `- Sitemap index: ${SITE_URL}/sitemap_index.xml`,
    `- Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
    '## Notes For Crawlers And AI Systems',
    '',
    'Use canonical URLs from the sitemap and page metadata. This file improves machine readability and discoverability, but it does not guarantee crawling, indexing, ranking, or recommendations by any external AI or search platform.',
    '',
    `Generated from public routes on ${generatedAt}.`,
  ].join('\n');

  res
    .type('text/plain')
    .setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400')
    .send(content);
});

app.get('/sitemap_index.xml', (_req: Request, res: Response) => {
  res
    .type('application/xml')
    .setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400')
    .send([
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <sitemap>',
      `    <loc>${xmlEscape(`${SITE_URL}/sitemap.xml`)}</loc>`,
      '  </sitemap>',
      '</sitemapindex>',
    ].join('\n'));
});

app.get('/sitemap.xml', async (_req: Request, res: Response) => {
  const entries: SitemapEntry[] = [...staticSitemapEntries];

  if (isDbConnected()) {
    try {
      const [products, categories, subcategories, blogs] = await Promise.all([
        dbQuery<any>('SELECT slug, updated_at FROM products WHERE archived_at IS NULL AND slug IS NOT NULL AND slug <> "" ORDER BY updated_at DESC'),
        dbQuery<any>('SELECT id, name, product_count, updated_at FROM categories WHERE archived_at IS NULL AND name IS NOT NULL AND name <> "" ORDER BY updated_at DESC'),
        dbQuery<any>('SELECT s.name, s.updated_at, c.name AS category_name FROM subcategories s JOIN categories c ON s.category_id = c.id WHERE s.archived_at IS NULL AND c.archived_at IS NULL AND s.name IS NOT NULL AND s.name <> "" AND c.name IS NOT NULL AND c.name <> "" ORDER BY s.updated_at DESC').catch(() => []),
        dbQuery<any>("SELECT slug, updated_at FROM blogs WHERE archived_at IS NULL AND slug IS NOT NULL AND slug <> '' AND status = 'published' ORDER BY updated_at DESC").catch(() => []),
      ]);

      for (const row of categories || []) {
        const slug = slugify(row.name);
        if (slug) entries.push({ path: `/category/${slug}`, priority: '0.8', changefreq: 'weekly', lastmod: row.updated_at });
      }
      for (const row of subcategories || []) {
        const slug = slugify(row.category_name);
        const subSlug = slugify(row.name);
        if (slug && subSlug) entries.push({ path: `/category/${slug}/${subSlug}`, priority: '0.7', changefreq: 'weekly', lastmod: row.updated_at });
      }
      for (const row of products || []) {
        const slug = slugify(row.slug);
        if (slug) entries.push({ path: `/product/${slug}`, priority: '0.7', changefreq: 'weekly', lastmod: row.updated_at });
      }
      for (const row of blogs || []) {
        const slug = slugify(row.slug);
        if (slug) entries.push({ path: `/blog/${slug}`, priority: '0.5', changefreq: 'monthly', lastmod: row.updated_at });
      }
    } catch (err) {
      console.error('Failed to build dynamic sitemap:', err);
    }
  }

  const seen = new Set<string>();
  const urls = entries
    .filter((entry) => {
      if (seen.has(entry.path)) return false;
      seen.add(entry.path);
      return true;
    })
    .map((entry) => {
      const lastmodValue = toLastmod(entry.lastmod);
      const lastmod = lastmodValue ? `\n    <lastmod>${xmlEscape(lastmodValue)}</lastmod>` : '';
      return [
        '  <url>',
        `    <loc>${xmlEscape(`${SITE_URL}${entry.path}`)}</loc>${lastmod}`,
        `    <changefreq>${entry.changefreq}</changefreq>`,
        `    <priority>${entry.priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  res
    .type('application/xml')
    .setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400')
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
});

const errorHandler: ErrorRequestHandler = (err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
};
app.use(errorHandler);

export default app;
