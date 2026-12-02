"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const dbHelpers_1 = require("../lib/dbHelpers");
const email_1 = require("../lib/email");
const adminAudit_1 = require("../lib/adminAudit");
const cashfree_1 = require("../lib/cashfree");
const shippingFee_1 = require("../lib/shippingFee");
const router = (0, express_1.Router)();
const SETTINGS_CACHE_TTL_MS = 5 * 60000;
const SETTINGS_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=600';
let settingsCache = null;
const festivalThemes = ['none', 'diwali', 'holi'];
const isCashfreeAvailable = () => {
    try {
        (0, cashfree_1.resolveCashfreeConfig)();
        return true;
    }
    catch {
        return false;
    }
};
// Keep presentation preferences in the existing JSON column. No runtime DDL or
// database migration is needed, and announcement visibility is independent.
const readAnnouncement = (row) => {
    const value = (0, dbHelpers_1.parseJson)(row.announcement_bar, { enabled: true, messages: [] });
    return value && typeof value === 'object' && !Array.isArray(value) ? value : { enabled: true, messages: [] };
};
const mapSettingsRow = (row) => ({
    _id: String(row.id),
    storeName: row.store_name,
    tagline: row.tagline,
    currency: row.currency,
    freeShippingThreshold: Number(row.free_shipping_threshold ?? 299),
    shippingFee: (0, shippingFee_1.getShippingFee)(row.shipping_fee),
    storeEmail: row.store_email,
    storePhone: row.store_phone,
    storeAddress: row.store_address,
    packagingRate: Number(row.tax_rate ?? row.packaging_rate ?? 0),
    taxRate: Number(row.tax_rate ?? row.packaging_rate ?? 0),
    minOrderAmount: Number(row.min_order_amount ?? 0),
    maxOrderQuantity: Number(row.max_order_quantity ?? 0),
    deliveryEtaMinDays: Number(row.delivery_eta_min_days ?? 3),
    deliveryEtaMaxDays: Number(row.delivery_eta_max_days ?? 7),
    codEnabled: (0, dbHelpers_1.boolFromDb)(row.cod_enabled),
    codFee: Number(row.cod_fee ?? 40),
    upiEnabled: (0, dbHelpers_1.boolFromDb)(row.upi_enabled),
    cardEnabled: (0, dbHelpers_1.boolFromDb)(row.card_enabled),
    cashfreeEnabled: isCashfreeAvailable(),
    maintenanceMode: (0, dbHelpers_1.boolFromDb)(row.maintenance_mode),
    metaTitle: row.meta_title,
    metaDescription: row.meta_description,
    storeLogo: row.store_logo,
    favicon: row.favicon,
    socialLinks: (0, dbHelpers_1.parseJson)(row.social_links, { instagram: '', facebook: '', youtube: '', whatsapp: '' }),
    announcementBar: (0, dbHelpers_1.parseJson)(row.announcement_bar, { enabled: true, messages: [] }),
    festivalTheme: festivalThemes.includes(readAnnouncement(row).festivalTheme) ? readAnnouncement(row).festivalTheme : 'none',
    notifications: (0, dbHelpers_1.parseJson)(row.notifications, { orders: true, users: true, payments: true, stock: false }),
    heroBadges: (0, dbHelpers_1.parseJson)(row.hero_badges, ['🏛️ Temple Authenticated', '🌿 100% Organic', '🚚 Pan-India Delivery']),
    createdAt: (0, dbHelpers_1.toIsoString)(row.created_at),
    updatedAt: (0, dbHelpers_1.toIsoString)(row.updated_at),
});
const buildUpdate = (data, current) => {
    const fields = [];
    const values = [];
    const set = (column, value) => {
        fields.push(`${column} = ?`);
        values.push(value);
    };
    if (data.storeName !== undefined)
        set('store_name', data.storeName);
    if (data.tagline !== undefined)
        set('tagline', data.tagline);
    if (data.currency !== undefined)
        set('currency', data.currency);
    if (data.freeShippingThreshold !== undefined)
        set('free_shipping_threshold', data.freeShippingThreshold);
    if (data.shippingFee !== undefined)
        set('shipping_fee', data.shippingFee);
    if (data.storeEmail !== undefined)
        set('store_email', data.storeEmail);
    if (data.storePhone !== undefined)
        set('store_phone', data.storePhone);
    if (data.storeAddress !== undefined)
        set('store_address', data.storeAddress);
    const packagingRate = data.packagingRate ?? data.taxRate;
    if (packagingRate !== undefined) {
        set('packaging_rate', packagingRate);
        set('tax_rate', packagingRate);
    }
    if (data.minOrderAmount !== undefined)
        set('min_order_amount', data.minOrderAmount);
    if (data.maxOrderQuantity !== undefined)
        set('max_order_quantity', data.maxOrderQuantity);
    if (data.deliveryEtaMinDays !== undefined)
        set('delivery_eta_min_days', data.deliveryEtaMinDays);
    if (data.deliveryEtaMaxDays !== undefined)
        set('delivery_eta_max_days', data.deliveryEtaMaxDays);
    if (data.codEnabled !== undefined)
        set('cod_enabled', data.codEnabled ? 1 : 0);
    if (data.codFee !== undefined)
        set('cod_fee', Math.max(0, Number(data.codFee) || 0));
    if (data.upiEnabled !== undefined)
        set('upi_enabled', data.upiEnabled ? 1 : 0);
    if (data.cardEnabled !== undefined)
        set('card_enabled', data.cardEnabled ? 1 : 0);
    if (data.maintenanceMode !== undefined)
        set('maintenance_mode', data.maintenanceMode ? 1 : 0);
    if (data.metaTitle !== undefined)
        set('meta_title', data.metaTitle);
    if (data.metaDescription !== undefined)
        set('meta_description', data.metaDescription);
    if (data.storeLogo !== undefined)
        set('store_logo', data.storeLogo);
    if (data.favicon !== undefined)
        set('favicon', data.favicon);
    if (data.socialLinks !== undefined)
        set('social_links', JSON.stringify(data.socialLinks || {}));
    if (data.announcementBar !== undefined || data.festivalTheme !== undefined) {
        const previous = readAnnouncement(current);
        set('announcement_bar', JSON.stringify({
            ...previous,
            ...(data.announcementBar || {}),
            // Only the validated top-level preference can change the active festival.
            festivalTheme: data.festivalTheme ?? previous.festivalTheme ?? 'none',
        }));
    }
    if (data.notifications !== undefined)
        set('notifications', JSON.stringify(data.notifications || {}));
    if (data.heroBadges !== undefined)
        set('hero_badges', JSON.stringify(data.heroBadges || []));
    if (!fields.length)
        return null;
    fields.push('updated_at = NOW()');
    return { sql: fields.join(', '), values };
};
router.get('/', async (req, res) => {
    try {
        if (!(0, db_1.isDbConnected)())
            return res.status(503).json({ message: 'Database unavailable' });
        const fresh = req.query.fresh === '1';
        res.setHeader('Cache-Control', fresh ? 'no-store, max-age=0' : SETTINGS_CACHE_CONTROL);
        if (!fresh && settingsCache && (Date.now() - settingsCache.at) < SETTINGS_CACHE_TTL_MS) {
            return res.json(settingsCache.data);
        }
        let rows = await (0, db_1.dbQuery)('SELECT * FROM settings LIMIT 1');
        if (!rows[0]) {
            await (0, db_1.dbExecute)('INSERT INTO settings () VALUES ()');
            rows = await (0, db_1.dbQuery)('SELECT * FROM settings LIMIT 1');
        }
        const data = mapSettingsRow(rows[0]);
        settingsCache = { at: Date.now(), data };
        res.json(data);
    }
    catch (err) {
        res.status(500).json({ message: err.message });
    }
});
router.put('/', auth_1.auth, auth_1.adminOnly, async (req, res) => {
    try {
        const data = req.body || {};
        if (data.festivalTheme !== undefined && !festivalThemes.includes(data.festivalTheme)) {
            return res.status(400).json({ message: 'Festival theme must be none, diwali, or holi.' });
        }
        if (data.shippingFee !== undefined) {
            const amount = (0, shippingFee_1.parseShippingFee)(data.shippingFee);
            if (amount === undefined) {
                return res.status(400).json({ message: 'Enter a shipping fee from ₹0 to ₹9,99,99,999.99 with up to two decimal places.' });
            }
            data.shippingFee = amount;
        }
        if (!(0, db_1.isDbConnected)())
            return res.status(503).json({ message: 'Database unavailable' });
        let rows = await (0, db_1.dbQuery)('SELECT * FROM settings LIMIT 1');
        if (!rows[0]) {
            await (0, db_1.dbExecute)('INSERT INTO settings () VALUES ()');
            rows = await (0, db_1.dbQuery)('SELECT * FROM settings LIMIT 1');
        }
        const update = buildUpdate(data, rows[0]);
        if (update) {
            await (0, db_1.dbExecute)(`UPDATE settings SET ${update.sql} WHERE id = ?`, [...update.values, rows[0].id]);
        }
        const refreshed = await (0, db_1.dbQuery)('SELECT * FROM settings LIMIT 1');
        settingsCache = null;
        await (0, adminAudit_1.insertAdminAuditLog)(null, {
            req,
            action: 'SETTINGS_UPDATE',
            entityType: 'settings',
            entityId: rows[0].id,
            before: rows[0],
            after: refreshed[0],
            reason: 'Store settings updated',
        }).catch(() => { });
        res.json(mapSettingsRow(refreshed[0]));
    }
    catch (err) {
        res.status(500).json({ message: err.message });
    }
});
router.post('/test-email', auth_1.auth, auth_1.adminOnly, async (req, res) => {
    try {
        const to = String(req.body?.to || '').trim();
        if (!to)
            return res.status(400).json({ message: 'Recipient email is required' });
        await (0, email_1.sendEmail)(to, 'BrajMart SMTP Test', '<p>This is a test email from BrajMart. If you received this, SMTP is working.</p>');
        res.json({ message: 'Test email sent' });
    }
    catch (err) {
        res.status(500).json({ message: err.message || 'Failed to send test email' });
    }
});
exports.default = router;
