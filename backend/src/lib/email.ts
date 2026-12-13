import nodemailer from 'nodemailer';
import { dbQuery, isDbConnected } from './db';
import { buildOrderInvoicePdf, orderInvoiceFilename } from './orderInvoice';
import { loadInvoicePayments, resolveInvoiceOrderSkus } from './orderInvoiceExport';

let cachedTransporter: nodemailer.Transporter | null = null;
let verifiedOnce = false;

const getResendConfig = () => {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@brajmart.com';
  return { apiKey, from };
};

const asNumber = (value: any, fallback: number) => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const shouldRetryWithAltPort = (err: any) => {
  const code = String(err?.code || '').toUpperCase();
  const message = String(err?.message || '').toLowerCase();
  return (
    code === 'ETIMEDOUT' ||
    code === 'ESOCKET' ||
    code === 'ECONNRESET' ||
    code === 'ECONNREFUSED' ||
    message.includes('timeout') ||
    message.includes('timed out') ||
    message.includes('econnreset') ||
    message.includes('econnrefused')
  );
};

const createTransporter = (opts: { host: string; port: number; user: string; pass: string }) => {
  const secure = opts.port === 465;
  const rejectUnauthorizedEnv = process.env.SMTP_TLS_REJECT_UNAUTHORIZED;
  const rejectUnauthorized = rejectUnauthorizedEnv === undefined ? true : !(String(rejectUnauthorizedEnv).toLowerCase() === 'false' || String(rejectUnauthorizedEnv) === '0');

  return nodemailer.createTransport({
    host: opts.host,
    port: opts.port,
    secure,
    auth: { user: opts.user, pass: opts.pass },
    requireTLS: !secure, // for 587 (STARTTLS)
    connectionTimeout: asNumber(process.env.SMTP_CONNECTION_TIMEOUT_MS, 15_000),
    greetingTimeout: asNumber(process.env.SMTP_GREETING_TIMEOUT_MS, 15_000),
    socketTimeout: asNumber(process.env.SMTP_SOCKET_TIMEOUT_MS, 20_000),
    tls: {
      servername: opts.host,
      rejectUnauthorized,
    },
  });
};

const getTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) return null;

  if (cachedTransporter) return cachedTransporter;

  cachedTransporter = createTransporter({ host, port, user, pass });
  return cachedTransporter;
};

export type SendEmailOptions = {
  idempotencyKey?: string;
  suppressRecipientLog?: boolean;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
};

export class EmailProviderResponseError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'EmailProviderResponseError';
  }
}

const sendViaResend = async (to: string, subject: string, html: string, idempotencyKey?: string, attachments?: SendEmailOptions['attachments']) => {
  const { apiKey, from } = getResendConfig();
  if (!apiKey) throw new Error('Resend not configured');

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from,
      to,
      subject,
      html,
      attachments: attachments?.map((attachment) => ({
        filename: attachment.filename,
        content: attachment.content.toString('base64'),
      })),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data?.message === 'string' ? data.message : `Resend request failed (${res.status})`;
    throw new EmailProviderResponseError(msg, res.status);
  }
};

export const sendEmail = async (to: string, subject: string, html: string, options: SendEmailOptions = {}) => {
  const fromAddress = process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@brajmart.com';
  const from = `BrajMart <${fromAddress}>`;

  // Prefer HTTPS-based email providers in production since many hosts block outbound SMTP ports.
  const preferProvider = String(process.env.EMAIL_PROVIDER || '').toLowerCase();
  if (preferProvider === 'resend' || process.env.RESEND_API_KEY) {
    await sendViaResend(to, subject, html, options.idempotencyKey, options.attachments);
    console.log('Email sent (resend)', options.suppressRecipientLog ? { subject } : { to, subject });
    return;
  }

  if (options.idempotencyKey) {
    throw new Error('Idempotent email delivery requires the Resend provider');
  }

  const transporter = getTransporter();
  if (!transporter) {
    throw new Error('SMTP not configured');
  }
  try {
    if (!verifiedOnce) {
      await transporter.verify();
      verifiedOnce = true;
    }
    await transporter.sendMail({
      from, to, subject, html,
      attachments: options.attachments?.map(({ filename, content, contentType }) => ({ filename, content, contentType })),
    });
    console.log('Email sent', { to, subject });
  } catch (err) {
    // Render/Cloud hosts often block port 465; if it times out, retry on 587 automatically.
    try {
      const host = process.env.SMTP_HOST;
      const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      if (host && user && pass && shouldRetryWithAltPort(err)) {
        const altPort = port === 465 ? 587 : 465;
        const alt = createTransporter({ host, port: altPort, user, pass });
        await alt.verify();
        await alt.sendMail({
          from, to, subject, html,
          attachments: options.attachments?.map(({ filename, content, contentType }) => ({ filename, content, contentType })),
        });
        cachedTransporter = alt;
        verifiedOnce = true;
        console.log('Email sent (retry)', { to, subject, port: altPort });
        return;
      }
    } catch (retryErr) {
      console.error('Email retry failed', retryErr);
    }

    console.error('Email send failed', err);
    throw err;
  }
};

const escapeHtml = (value: any) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const resolveAssetUrl = (value?: string) => {
  const url = String(value || '').trim();
  if (!url) return '';
  if (/^(https?:|data:)/i.test(url)) return url;
  const base = String(process.env.PUBLIC_APP_URL || process.env.FRONTEND_URL || process.env.APP_URL || '').replace(/\/$/, '');
  return base ? `${base}${url.startsWith('/') ? url : `/${url}`}` : '';
};

const getEmailBrand = async () => {
  const fallback = {
    storeName: 'BrajMart',
    tagline: 'Authentic Vrindavan Products',
    storeAddress: 'Keshav Kunj, Near ISKCON Vrindavan, Mathura, UP 281121, India',
    storeEmail: process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || '',
    storePhone: '+91 9634359003',
    storeLogo: resolveAssetUrl(process.env.STORE_LOGO_URL || process.env.COMPANY_LOGO_URL || ''),
  };

  if (!isDbConnected()) return fallback;

  try {
    const rows = await dbQuery<any>('SELECT store_name, tagline, store_address, store_email, store_phone, store_logo FROM settings LIMIT 1');
    const row = rows?.[0];
    if (!row) return fallback;
    return {
      storeName: row.store_name || fallback.storeName,
      tagline: row.tagline || fallback.tagline,
      storeAddress: row.store_address || fallback.storeAddress,
      storeEmail: row.store_email || fallback.storeEmail,
      storePhone: row.store_phone || fallback.storePhone,
      storeLogo: resolveAssetUrl(row.store_logo) || fallback.storeLogo,
    };
  } catch {
    return fallback;
  }
};

const brandWrapper = async (title: string, body: string, options: { compactInvoice?: boolean; hideFooter?: boolean; hideTitle?: boolean } = {}) => {
  const brand = await getEmailBrand();
  const logoHtml = brand.storeLogo
    ? `<img src="${escapeHtml(brand.storeLogo)}" alt="${escapeHtml(brand.storeName)}" style="height:${options.compactInvoice ? '70px' : '46px'};width:auto;max-width:180px;object-fit:contain;display:block;" />`
    : '';
  const brandHeader = options.compactInvoice
    ? `<div style="display:flex;align-items:center;gap:14px;">
        ${logoHtml || `<div style="font-size:24px;font-weight:800;letter-spacing:.2px;">${escapeHtml(brand.storeName)}</div>`}
        <div>
          <div style="font-size:24px;font-weight:800;letter-spacing:.2px;">${escapeHtml(brand.storeName || 'BrajMart')}</div>
          <div style="font-size:12px;opacity:.85;">${escapeHtml(brand.tagline)}</div>
        </div>
      </div>`
    : `${logoHtml || `<div style="font-size:18px;font-weight:700;letter-spacing:.2px;">${escapeHtml(brand.storeName)}</div>`}
       <div style="font-size:12px;opacity:.85;margin-top:8px;">${escapeHtml(brand.tagline)}</div>`;
  const footerHtml = options.hideFooter ? '' : `
      <div style="padding:14px 24px;border-top:1px solid #f0e6d6;color:#8a7b6a;font-size:12px;line-height:1.6;">
        <strong>Need</strong>
        ${brand.storePhone ? `<br/>Phone: ${escapeHtml(brand.storePhone)}` : ''}
        ${brand.storeAddress ? `<br/>${escapeHtml(brand.storeAddress)}` : ''}
        <br/><br/>This is an automated email. Please do not reply.
        <br/>For any queries or assistance, email support@brajmart.com or call/WhatsApp +91 9634359003 for faster support.
      </div>`;

  return `
  <div style="background:#f7f4ef;padding:${options.compactInvoice ? '10px' : '24px'};font-family:Arial,sans-serif;">
    <div style="max-width:${options.compactInvoice ? '760px' : '620px'};margin:0 auto;background:#ffffff;border-radius:${options.compactInvoice ? '8px' : '16px'};border:1px solid #eadfce;overflow:hidden;">
      <div style="background:linear-gradient(90deg,#d8b24d,#c58f1f);padding:${options.compactInvoice ? '12px 18px' : '18px 24px'};color:#3b1c12;">
        ${brandHeader}
      </div>
      <div style="padding:${options.compactInvoice ? '16px 18px' : '24px'};">
        ${options.hideTitle ? '' : `<h2 style="margin:0 0 12px;font-size:20px;color:#3b1c12;">${escapeHtml(title)}</h2>`}
        <div style="color:#4b3f32;font-size:${options.compactInvoice ? '12px' : '14px'};line-height:${options.compactInvoice ? '1.45' : '1.6'};">
          ${body}
        </div>
      </div>
      ${footerHtml}
    </div>
  </div>
`;
};

type OrderItem = { name?: string; quantity?: number; price?: number };
type OrderAddress = { fullName?: string; mobile?: string; street?: string; city?: string; state?: string; pincode?: string };
type OrderPriceBreakdown = {
  itemsSubtotal?: number;
  shippingAmount?: number;
  packagingAmount?: number;
  packagingRate?: number;
  codAmount?: number;
  couponCode?: string;
  couponDiscount?: number;
  couponDetails?: any;
  codPincode?: string;
  codAvailable?: boolean;
  codMessage?: string;
  total?: number;
};

const formatMoney = (value?: number) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '';
  return `&#8377;${Number(value).toLocaleString('en-IN')}`;
};

const renderItemsTable = (items?: OrderItem[]) => {
  if (!Array.isArray(items) || items.length === 0) return '';
  const rows = items.map((item) => {
    const qty = Number(item.quantity || 0);
    const price = Number(item.price || 0);
    const subtotal = qty * price;
    return `
      <tr>
        <td style="padding:8px 6px;border-bottom:1px solid #efe6d6;">${escapeHtml(item.name || 'Item')}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #efe6d6;text-align:center;">${qty || 1}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #efe6d6;text-align:right;">${formatMoney(price)}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #efe6d6;text-align:right;">${formatMoney(subtotal)}</td>
      </tr>
    `;
  }).join('');

  return `
    <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:13px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:8px 6px;border-bottom:1px solid #dbcdb8;">Item</th>
          <th style="text-align:center;padding:8px 6px;border-bottom:1px solid #dbcdb8;">Qty</th>
          <th style="text-align:right;padding:8px 6px;border-bottom:1px solid #dbcdb8;">Price</th>
          <th style="text-align:right;padding:8px 6px;border-bottom:1px solid #dbcdb8;">Subtotal</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
};

const getPublicStoreUrl = () => {
  const configured = String(process.env.FRONTEND_URL || process.env.PUBLIC_APP_URL || process.env.SITE_URL || process.env.APP_URL || 'https://brajmart.com').trim();
  try {
    const url = new URL(configured);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return 'https://brajmart.com';
    return url.origin;
  } catch {
    return 'https://brajmart.com';
  }
};

export const sendCartReminderEmail = async (to: string, payload: {
  customerName: string;
  items: OrderItem[];
  itemsSubtotal: number;
  unsubscribeUrl: string;
  idempotencyKey: string;
}) => {
  const firstName = String(payload.customerName || '').trim().split(/\s+/)[0] || 'there';
  const html = await brandWrapper(
    'Your BrajMart cart is waiting',
    `<p>Namaste ${escapeHtml(firstName)},</p>
     <p>You left a few lovely items in your cart. We saved this summary to make it easy to pick up where you left off:</p>
     ${renderItemsTable(payload.items)}
     <p style="text-align:right;margin:12px 0 18px;"><strong>Current item subtotal: ${formatMoney(payload.itemsSubtotal)}</strong></p>
     <p>Prices and availability are confirmed again when you return to checkout. If you have already placed your order, please disregard this note.</p>
     <p><a href="${escapeHtml(`${getPublicStoreUrl()}/cart`)}" style="display:inline-block;padding:12px 18px;background:#c58f1f;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">Continue to your cart</a></p>
     <p style="margin-top:20px;font-size:12px;color:#74685a;">You received this one-time cart reminder because you asked BrajMart to send it during checkout. <a href="${escapeHtml(payload.unsubscribeUrl)}">Stop cart and offer emails</a>.</p>`
  );
  await sendEmail(to, 'A little reminder from BrajMart', html, {
    idempotencyKey: payload.idempotencyKey,
    suppressRecipientLog: true,
  });
};

type SavedReminderItem = OrderItem & {
  productId?: string; slug?: string; sku?: string;
  selectedSize?: string; selectedPieces?: string | number; selectedAttributes?: Record<string, string>;
};

export const sendSavedProductsReminderEmail = async (to: string, payload: {
  customerName: string;
  cartItems: SavedReminderItem[];
  favoriteItems: SavedReminderItem[];
  unsubscribeUrl: string;
  idempotencyKey: string;
}) => {
  const storeUrl = getPublicStoreUrl();
  const section = (title: string, items: SavedReminderItem[]) => {
    if (!items.length) return '';
    const subtotal = items.reduce((sum, item) => sum + Math.round(Number(item.price) * 100) * Number(item.quantity || 1), 0) / 100;
    const rows = items.map((item) => {
      const details = [item.sku ? `SKU: ${item.sku}` : '', item.selectedSize ? `Size: ${item.selectedSize}` : '',
        item.selectedPieces ? `Pieces: ${item.selectedPieces}` : '',
        ...Object.entries(item.selectedAttributes || {}).map(([name, value]) => `${name}: ${value}`)].filter(Boolean);
      const url = `${storeUrl}/product/${encodeURIComponent(item.slug || item.productId || '')}`;
      return `<tr><td style="padding:10px 6px;border-bottom:1px solid #efe6d6;">
        <a href="${escapeHtml(url)}">${escapeHtml(item.name || 'Product')}</a>
        ${details.length ? `<br><small>${escapeHtml(details.join(' · '))}</small>` : ''}</td>
        <td style="padding:10px 6px;text-align:center;">${Number(item.quantity || 1)}</td>
        <td style="padding:10px 6px;text-align:right;">${formatMoney(Number(item.price))}</td>
        <td style="padding:10px 6px;text-align:right;">${formatMoney(Math.round(Number(item.price) * 100) * Number(item.quantity || 1) / 100)}</td></tr>`;
    }).join('');
    return `<h3>${title}</h3><table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead><tr><th style="text-align:left;">Product</th><th>Qty</th><th>Current price</th><th>Subtotal</th></tr></thead><tbody>${rows}</tbody></table>
      <p style="text-align:right;"><strong>${title === 'Your cart' ? 'Cart item subtotal' : 'Favorites value (1 each)'}: ${formatMoney(subtotal)}</strong></p>`;
  };
  const firstName = String(payload.customerName || '').trim().split(/\s+/)[0] || 'there';
  const button = (path: string, label: string) => `<a href="${escapeHtml(`${storeUrl}${path}`)}" style="display:inline-block;margin:4px 8px 4px 0;padding:12px 18px;background:#c58f1f;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">${label}</a>`;
  const html = await brandWrapper('Your saved BrajMart products are waiting',
    `<p>Namaste ${escapeHtml(firstName)},</p><p>You saved these products for later. Ready to make them yours? Return to your cart to proceed with your order, or move your favorites into the cart when you are ready.</p>
    ${section('Your cart', payload.cartItems)}${section('Your favorites', payload.favoriteItems)}
    <p>These are current item prices. Shipping, packaging, COD charges and any discounts are calculated at checkout. Prices and availability may change. Unavailable products have been left out of this reminder.</p>
    <p>${payload.cartItems.length ? button('/cart', 'Proceed with your order') : ''}${payload.favoriteItems.length ? button('/wishlist', 'View your favorites') : ''}</p>
    <p>Use the same account or browser to view your saved items. You can also open each product above to add it to your cart.</p>
    <p style="margin-top:20px;font-size:12px;color:#74685a;">You requested a reminder about your cart and favorites. If you have already ordered, please disregard this note. <a href="${escapeHtml(payload.unsubscribeUrl)}">Stop optional BrajMart follow-ups</a>.</p>`);
  await sendEmail(to, 'Ready to order your saved BrajMart products?', html, { idempotencyKey: payload.idempotencyKey, suppressRecipientLog: true });
};

export const sendPendingPaymentReminderEmail = async (to: string, payload: {
  customerName: string;
  orderId: string;
  items: OrderItem[];
  amountDue: number;
  paymentUrl: string;
  unsubscribeUrl: string;
  idempotencyKey: string;
}) => {
  const firstName = String(payload.customerName || '').trim().split(/\s+/)[0] || 'there';
  const html = await brandWrapper(
    'Your BrajMart payment is waiting',
    `<p>Namaste ${escapeHtml(firstName)},</p>
     <p>It looks like payment for order <strong>#${escapeHtml(payload.orderId)}</strong> was not completed. Here is the order summary:</p>
     ${renderItemsTable(payload.items)}
     <p style="text-align:right;margin:12px 0 18px;"><strong>Amount due: ${formatMoney(payload.amountDue)}</strong></p>
     <p>When convenient, you can safely return to the payment page to check the status or try again. If you have already paid, please disregard this note.</p>
     <p><a href="${escapeHtml(payload.paymentUrl)}" style="display:inline-block;padding:12px 18px;background:#c58f1f;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">Review order and payment</a></p>
     <p style="margin-top:20px;font-size:12px;color:#74685a;">You received this reminder because you asked BrajMart to contact you if checkout was left unfinished. <a href="${escapeHtml(payload.unsubscribeUrl)}">Stop optional BrajMart follow-ups</a>.</p>`
  );
  await sendEmail(to, `Complete payment for BrajMart order #${payload.orderId}`, html, {
    idempotencyKey: payload.idempotencyKey,
    suppressRecipientLog: true,
  });
};

export const sendCouponOfferEmail = async (to: string, payload: {
  customerName: string;
  code: string;
  title?: string;
  description: string;
  validUntil?: string | null;
  unsubscribeUrl: string;
  idempotencyKey: string;
}) => {
  const firstName = String(payload.customerName || '').trim().split(/\s+/)[0] || 'there';
  const validUntilText = payload.validUntil
    ? new Date(payload.validUntil).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : '';
  const html = await brandWrapper(
    payload.title || 'A BrajMart offer for you',
    `<p>Namaste ${escapeHtml(firstName)},</p>
     <p>We have a new BrajMart offer we thought you might enjoy.</p>
     <div style="margin:16px 0;padding:16px;border:1px solid #eadfce;border-radius:10px;background:#fffaf2;">
       <p style="margin:0;font-size:18px;font-weight:800;color:#3b1c12;">${escapeHtml(payload.title || 'A special offer')}</p>
       <p style="margin:8px 0;">${escapeHtml(payload.description)}</p>
       <p style="margin:8px 0 0;">Use code <strong style="font-family:monospace;">${escapeHtml(payload.code)}</strong> at checkout.</p>
       ${validUntilText ? `<p style="margin:8px 0 0;font-size:12px;color:#74685a;">Offer ends ${escapeHtml(validUntilText)}.</p>` : ''}
     </div>
     <p><a href="${escapeHtml(`${getPublicStoreUrl()}/products`)}" style="display:inline-block;padding:12px 18px;background:#c58f1f;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">Explore BrajMart</a></p>
     <p style="margin-top:20px;font-size:12px;color:#74685a;">You are receiving offers because you opted in to BrajMart email updates. <a href="${escapeHtml(payload.unsubscribeUrl)}">Stop optional BrajMart follow-ups</a>.</p>`
  );
  await sendEmail(to, payload.title || 'A new offer from BrajMart', html, {
    idempotencyKey: payload.idempotencyKey,
    suppressRecipientLog: true,
  });
};

const renderAddress = (label: string, addr?: OrderAddress) => {
  if (!addr) return '';
  const parts = [addr.street, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ');
  const hasAny = addr.fullName || addr.mobile || parts;
  if (!hasAny) return '';
  return `
    <p style="margin:8px 0 4px;"><strong>${label}</strong></p>
    <p style="margin:0;">${escapeHtml(addr.fullName || '')}${addr.mobile ? `, ${escapeHtml(addr.mobile)}` : ''}</p>
    ${parts ? `<p style="margin:2px 0 0;">${escapeHtml(parts)}</p>` : ''}
  `;
};

const normalizeAddress = (addr?: OrderAddress) =>
  [addr?.fullName, addr?.mobile, addr?.street, addr?.city, addr?.state, addr?.pincode]
    .map((value) => String(value || '').trim().toLowerCase())
    .filter(Boolean)
    .join('|');

const renderOrderDetails = (payload: {
  items?: OrderItem[];
  paymentMethod?: string;
  transactionId?: string;
  shippingAddress?: OrderAddress;
  billingAddress?: OrderAddress;
} & OrderPriceBreakdown, options: { compactInvoice?: boolean; hideTransactionId?: boolean; hideDuplicateBilling?: boolean } = {}) => {
  const itemsHtml = renderItemsTable(payload.items);
  const calculatedSubtotal = Array.isArray(payload.items)
    ? payload.items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0)
    : undefined;
  const subtotal = payload.itemsSubtotal ?? calculatedSubtotal;
  const hasExactBreakdown = payload.shippingAmount !== undefined || payload.packagingAmount !== undefined || payload.codAmount !== undefined;
  const codAmount = Number(payload.codAmount || 0);
  const legacyAdjustment = !hasExactBreakdown && payload.total !== undefined && subtotal !== undefined
    ? Math.max(0, Number(payload.total) - subtotal)
    : 0;
  const pricingHtml = payload.total !== undefined ? `
    <div style="margin:${options.compactInvoice ? '10px 0' : '14px 0'};padding:${options.compactInvoice ? '10px' : '14px'};background:#fffaf2;border:1px solid #eadfce;border-radius:8px;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:${options.compactInvoice ? '12px' : '14px'};color:#4b3f32;">
        <tr>
          <td style="padding:0 0 9px;">Product price</td>
          <td style="width:140px;padding:0 0 9px 32px;text-align:right;font-weight:700;white-space:nowrap;">${formatMoney(subtotal)}</td>
        </tr>
        ${hasExactBreakdown ? `
          <tr>
            <td style="padding:0 0 9px;">Packaging cost${payload.packagingRate ? ` (${Number(payload.packagingRate)}%)` : ''}</td>
            <td style="width:140px;padding:0 0 9px 32px;text-align:right;font-weight:700;white-space:nowrap;">${formatMoney(payload.packagingAmount || 0)}</td>
          </tr>
          <tr>
            <td style="padding:0 0 12px;">Shipping charge</td>
            <td style="width:140px;padding:0 0 12px 32px;text-align:right;font-weight:700;white-space:nowrap;">${Number(payload.shippingAmount || 0) === 0 ? 'FREE' : formatMoney(payload.shippingAmount)}</td>
          </tr>
          ${codAmount > 0 ? `
            <tr>
              <td style="padding:0 0 12px;">COD Handle Fee${payload.codPincode ? ` (${escapeHtml(payload.codPincode)})` : ''}</td>
              <td style="width:140px;padding:0 0 12px 32px;text-align:right;font-weight:700;white-space:nowrap;">${formatMoney(codAmount)}</td>
            </tr>
          ` : ''}
        ` : legacyAdjustment > 0 ? `
          <tr>
            <td style="padding:0 0 12px;">Packaging &amp; shipping</td>
            <td style="width:140px;padding:0 0 12px 32px;text-align:right;font-weight:700;white-space:nowrap;">${formatMoney(legacyAdjustment)}</td>
          </tr>` : ''}
        <tr>
          <td style="padding:12px 0 0;border-top:1px solid #dbcdb8;font-size:16px;font-weight:700;color:#3b1c12;">Order total</td>
          <td style="width:140px;padding:12px 0 0 32px;border-top:1px solid #dbcdb8;text-align:right;font-size:16px;font-weight:800;color:#3b1c12;white-space:nowrap;">${formatMoney(payload.total)}</td>
        </tr>
      </table>
    </div>` : '';
  const methodHtml = payload.paymentMethod ? `<p><strong>Payment Method:</strong> ${escapeHtml(payload.paymentMethod)}</p>` : '';
  const codHtml = payload.codMessage ? `<p><strong>COD:</strong> ${escapeHtml(payload.codMessage)}</p>` : '';
  const txnHtml = payload.transactionId && !options.hideTransactionId ? `<p><strong>Transaction ID:</strong> ${escapeHtml(payload.transactionId)}</p>` : '';
  const couponDiscount = Number(payload.couponDiscount || payload.couponDetails?.discountAmount || 0);
  const couponHtml = payload.couponCode || couponDiscount > 0 ? `
    <div style="margin:12px 0;padding:12px;background:#ecfdf5;border:1px solid #bbf7d0;border-radius:10px;color:#14532d;">
      <p style="margin:0;"><strong>Coupon:</strong> ${escapeHtml(payload.couponCode || payload.couponDetails?.code || '')}</p>
      ${couponDiscount > 0 ? `<p style="margin:5px 0 0;"><strong>Discount:</strong> -${formatMoney(couponDiscount)}</p>` : ''}
      ${payload.couponDetails?.description ? `<p style="margin:5px 0 0;">${escapeHtml(payload.couponDetails.description)}</p>` : ''}
    </div>` : '';
  const shipHtml = renderAddress('Shipping Address', payload.shippingAddress);
  const billHtml = options.hideDuplicateBilling && normalizeAddress(payload.shippingAddress) === normalizeAddress(payload.billingAddress)
    ? ''
    : renderAddress('Billing Address', payload.billingAddress);
  return `
    ${itemsHtml}
    ${pricingHtml}
    ${couponHtml}
    ${methodHtml}
    ${codHtml}
    ${txnHtml}
    ${shipHtml}
    ${billHtml}
  `;
};

export const sendOrderConfirmation = async (to: string, payload: { orderId: string; total: number; itemsCount: number; eta?: string; items?: OrderItem[]; paymentMethod?: string; shippingAddress?: OrderAddress; billingAddress?: OrderAddress } & OrderPriceBreakdown) => {
  const html = await brandWrapper(
    'Order Confirmed',
    `<p>Your order <strong>${escapeHtml(payload.orderId)}</strong> has been placed successfully.</p>
     <p>Items: ${payload.itemsCount}</p>
     ${payload.eta ? `<p><strong>Estimated delivery:</strong> ${escapeHtml(payload.eta)}</p>` : ''}
     ${renderOrderDetails({
       items: payload.items,
       total: payload.total,
       itemsSubtotal: payload.itemsSubtotal,
       shippingAmount: payload.shippingAmount,
       packagingAmount: payload.packagingAmount,
       packagingRate: payload.packagingRate,
       codAmount: payload.codAmount,
       codPincode: payload.codPincode,
       codAvailable: payload.codAvailable,
       codMessage: payload.codMessage,
       paymentMethod: payload.paymentMethod,
       shippingAddress: payload.shippingAddress,
       billingAddress: payload.billingAddress,
     })}`
  );
  await sendEmail(to, 'Your BrajMart Order Confirmation', html);
};

export const buildPaymentReceiptHtml = async (payload: { orderId: string; amount: number; paymentId: string; invoiceNumber?: number | string; orderDate?: string; paidAt?: string; eta?: string; details?: ({ items?: OrderItem[]; paymentMethod?: string; transactionId?: string; shippingAddress?: OrderAddress; billingAddress?: OrderAddress } & OrderPriceBreakdown) }) => {
  const invoiceNumber = payload.invoiceNumber ? String(payload.invoiceNumber) : payload.orderId;
  const paidAt = payload.paidAt || new Date().toISOString();
  return brandWrapper(
    'Invoice',
    `<div style="display:flex;justify-content:space-between;gap:14px;align-items:flex-start;margin-bottom:12px;">
       <div>
         <p style="margin:0;color:#8a6d4e;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;">Invoice</p>
         <p style="margin:3px 0 0;font-size:22px;font-weight:800;color:#3b1c12;">#${escapeHtml(invoiceNumber)}</p>
       </div>
       <div style="text-align:right;font-size:11px;color:#6f6254;">
         <p style="margin:0;"><strong>Order:</strong> ${escapeHtml(payload.orderId)}</p>
         ${payload.orderDate ? `<p style="margin:3px 0 0;"><strong>Order date:</strong> ${escapeHtml(new Date(payload.orderDate).toLocaleDateString('en-IN'))}</p>` : ''}
         <p style="margin:3px 0 0;"><strong>Paid:</strong> ${escapeHtml(new Date(paidAt).toLocaleDateString('en-IN'))}</p>
       </div>
     </div>
     ${payload.details ? renderOrderDetails(
       { ...payload.details, transactionId: payload.paymentId },
       { compactInvoice: true, hideTransactionId: true, hideDuplicateBilling: true }
     ) : ''}`,
    { compactInvoice: true, hideFooter: false, hideTitle: true }
  );
};

export const sendPaymentReceipt = async (to: string, payload: { orderId: string; amount: number; paymentId: string; invoiceNumber?: number | string; orderDate?: string; paidAt?: string; eta?: string; details?: ({ items?: OrderItem[]; paymentMethod?: string; transactionId?: string; shippingAddress?: OrderAddress; billingAddress?: OrderAddress } & OrderPriceBreakdown) }) => {
  const invoiceNumber = payload.invoiceNumber ? String(payload.invoiceNumber) : payload.orderId;
  const html = await buildPaymentReceiptHtml(payload);
  if (!isDbConnected()) throw new Error('Cannot attach order invoice while the database is unavailable');
  const orderRows = await dbQuery<any>('SELECT * FROM orders WHERE id = ? LIMIT 1', [payload.orderId]);
  const orderRow = orderRows[0];
  if (!orderRow) throw new Error(`Cannot attach invoice: order ${payload.orderId} was not found`);
  const [invoiceOrder] = await resolveInvoiceOrderSkus([orderRow]);
  const invoicePayments = await loadInvoicePayments([orderRow.id]);
  const savedPayment = invoicePayments.get(String(orderRow.id));
  const invoicePdf = await buildOrderInvoicePdf(invoiceOrder, {
    transactionId: savedPayment?.transactionId || payload.paymentId,
    method: savedPayment?.method || payload.details?.paymentMethod || orderRow.payment_method,
  });
  const filename = orderInvoiceFilename(orderRow.id, orderRow);
  await sendEmail(to, `BrajMart Invoice #${invoiceNumber}`, html, {
    attachments: [{ filename, content: invoicePdf, contentType: 'application/pdf' }],
  });
};

export const sendPaymentFailed = async (to: string, payload: { orderId: string; amount: number; paymentId?: string; eta?: string; details?: ({ items?: OrderItem[]; paymentMethod?: string; transactionId?: string; shippingAddress?: OrderAddress; billingAddress?: OrderAddress } & OrderPriceBreakdown) }) => {
  const html = await brandWrapper(
    'Payment Failed',
    `<p>Your payment for Order <strong>${escapeHtml(payload.orderId)}</strong> could not be completed.</p>
     <p>Amount: &#8377;${payload.amount}</p>
     ${payload.paymentId ? `<p>Payment ID: ${escapeHtml(payload.paymentId)}</p>` : ''}
     ${payload.eta ? `<p><strong>Estimated delivery:</strong> ${escapeHtml(payload.eta)}</p>` : ''}
     <p>Please try again or choose another payment method.</p>
     ${payload.details ? renderOrderDetails(payload.details) : ''}`
  );
  await sendEmail(to, 'BrajMart Payment Failed', html);
};

export const sendCheckoutExpired = async (to: string, payload: { orderId: string; amount: number }) => {
  const html = await brandWrapper(
    'Checkout expired',
    `<p>The payment window for order <strong>#${escapeHtml(payload.orderId)}</strong> (${formatMoney(payload.amount)}) expired. Cashfree recorded no payment attempt, so this order was cancelled.</p>
     <p>If your account was debited, please contact support before trying again. Otherwise, you can <a href="${escapeHtml(getPublicStoreUrl())}/checkout">return to checkout</a> to place a new order.</p>`
  );
  await sendEmail(to, `BrajMart checkout expired for order #${payload.orderId}`, html);
};

export const sendAdminPaymentNotice = async (payload: { status: 'paid' | 'failed' | 'expired'; orderId: string; amount: number; paymentId?: string; method: string; customerEmail?: string }) => {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_FROM || process.env.SMTP_USER;
  if (!adminEmail) return;
  const expired = payload.status === 'expired';
  const html = await brandWrapper(
    expired ? 'Checkout expired' : payload.status === 'paid' ? 'Payment Received' : 'Payment Failed',
    `<p><strong>Status:</strong> ${payload.status.toUpperCase()}</p>
     ${expired ? '<p>Cashfree recorded no payment attempt before the checkout expired.</p>' : ''}
     <p><strong>Order ID:</strong> ${escapeHtml(payload.orderId)}</p>
     <p><strong>Amount:</strong> &#8377;${payload.amount}</p>
     <p><strong>Method:</strong> ${escapeHtml(payload.method)}</p>
     ${payload.paymentId ? `<p><strong>Payment ID:</strong> ${escapeHtml(payload.paymentId)}</p>` : ''}
     ${payload.customerEmail ? `<p><strong>Customer:</strong> ${escapeHtml(payload.customerEmail)}</p>` : ''}`
  );
  const subject = expired ? 'Checkout expired' : payload.status === 'paid' ? 'Payment Success' : 'Payment Failed';
  await sendEmail(adminEmail, `${subject} - ${payload.orderId}`, html);
};

export const sendShippingUpdate = async (to: string, payload: { orderId: string; status: string; trackingId?: string; eta?: string; details?: ({ items?: OrderItem[]; paymentMethod?: string; transactionId?: string; shippingAddress?: OrderAddress; billingAddress?: OrderAddress } & OrderPriceBreakdown) }) => {
  const frontendUrl = String(process.env.FRONTEND_URL || process.env.PUBLIC_APP_URL || process.env.APP_URL || '').replace(/\/$/, '');
  const trackingUrl = payload.trackingId && frontendUrl
    ? `${frontendUrl}/track-order?orderId=${encodeURIComponent(payload.trackingId)}`
    : '';
  const html = await brandWrapper(
    'Shipping Update',
    `<p>Your order <strong>${escapeHtml(payload.orderId)}</strong> status is now <strong>${escapeHtml(payload.status)}</strong>.</p>
     ${payload.trackingId ? `<p>Tracking ID: ${escapeHtml(payload.trackingId)}</p>` : ''}
     ${trackingUrl ? `<p><a href="${trackingUrl}" style="display:inline-block;padding:10px 16px;background:#c58f1f;color:#fff;text-decoration:none;border-radius:8px;">Track your order</a></p>` : ''}
     ${payload.eta ? `<p><strong>Estimated delivery:</strong> ${escapeHtml(payload.eta)}</p>` : ''}
     ${payload.details ? renderOrderDetails(payload.details) : ''}`
  );
  await sendEmail(to, 'BrajMart Shipping Update', html);
};

export const sendVerifyEmail = async (to: string, payload: { link: string }) => {
  const html = await brandWrapper(
    'Verify Your Email',
    `<p>Thanks for creating your BrajMart account.</p>
     <p>Please verify your email address by clicking the button below:</p>
     <p><a href="${payload.link}" style="display:inline-block;padding:10px 16px;background:#c58f1f;color:#fff;text-decoration:none;border-radius:8px;">Verify Email</a></p>
     <p>If the button does not work, copy and paste this link:</p>
     <p style="word-break:break-all;">${payload.link}</p>`
  );
  await sendEmail(to, 'Verify your BrajMart email', html);
};

export const sendVerifyOtp = async (to: string, payload: { otp: string; minutes: number }) => {
  const html = await brandWrapper(
    'Your Verification Code',
    `<p>Use the verification code below to complete your sign up.</p>
     <p style="font-size:22px;letter-spacing:4px;font-weight:700;color:#3b1c12;">${payload.otp}</p>
     <p>This code expires in ${payload.minutes} minutes.</p>`
  );
  await sendEmail(to, 'Your BrajMart verification code', html);
};

export const sendPasswordResetOtp = async (to: string, payload: { otp: string; minutes: number }) => {
  const html = await brandWrapper(
    'Password Reset Code',
    `<p>Use the code below to sign in and reset your password.</p>
     <p style="font-size:22px;letter-spacing:4px;font-weight:700;color:#3b1c12;">${payload.otp}</p>
     <p>This code expires in ${payload.minutes} minutes.</p>
     <p>If you didn’t request this, you can ignore this email.</p>`
  );
  await sendEmail(to, 'Your BrajMart password reset code', html);
};
