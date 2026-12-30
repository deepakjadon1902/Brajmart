# BrajMart Master Brief — Implementation Report

Date: 2026-12-30

## Executive summary

Implemented the requested inventory-authority, storefront navigation, homepage, hero, cart, bundle, and catalog-refresh changes across the existing React/Vite frontend and Express/MySQL backend.

The central inventory rule is now server-owned:

`manual_stock_override = 0` → unavailable regardless of positive stock; `NULL` → automatic availability from `stock_quantity - reserved_quantity`; archived products and invalid inventory are always unavailable.

The manual restriction blocks new reservations, direct order pricing, product purchase actions, and bundle exposure. A previously valid reservation is not invalidated solely because an administrator later applies the manual restriction; its sale conversion still follows the reserved-order lifecycle and actual quantity checks.

## Implemented changes

### Inventory and checkout authority

- Added the shared resolver in `backend/src/lib/inventoryAvailability.ts`.
- Added additive schema migration `backend/sql/migrate_global_inventory_availability.sql`.
- Added startup migration definitions in `backend/src/lib/migrations.ts` and updated the Hostinger schema reference.
- Added nullable `manual_stock_override`, inventory audit timestamp, and actor fields to products.
- Preserved legacy `in_stock = 0` values as manual out-of-stock during migration; positive legacy values remain automatic unless explicitly overridden.
- Unified product reads, inventory adjustments, product corrections, reservations, releases, sales, direct order pricing, and bundle eligibility around the resolver.
- Inventory changes are transactional and write inventory audit records; catalog revision/SSE events are emitted after committed changes.
- Public bundles are returned only when every component is currently purchasable. Public bundle responses are now `no-store` because component availability is live inventory data.

### Real-time catalog consistency

- Added a monotonic catalog revision to the existing `/api/products/events` SSE stream.
- Product list caching now includes the catalog revision, so inventory changes cannot reuse an old list-cache entry.
- Storefront catalog listeners already refresh connected product data; cart validation now reacts to those catalog updates.
- Cart drawer and cart page visibly block or route unavailable items to review instead of allowing checkout to continue.

### Storefront and navigation

- Homepage heading is now exactly: `Shop Devotional Products for Daily Bhakti`.
- Removed the supporting paragraph and the full Shop by Purpose section.
- Removed the mobile category grid while retaining the desktop category navigation.
- Rebuilt the mobile hamburger drawer as an accessible, scroll-locked panel with dynamic categories/subcategories, Home, Shop All Products, Braj Yatra, tracking, wishlist, cart, blog, account, login, signup, and logout actions.
- Added Escape handling, overlay close behavior, close-button focus, and focus restoration for the mobile drawer.

### Hero and admin API support

- Added `displayMode` (`dynamic` or `image_only`) and `textTheme` (`light` or `dark`) to hero schema, API mapping, and frontend state.
- The hero renderer supports image-only slides, theme-aware contrast, readable overlays, and solid high-contrast buttons; the image remains a link to the product collection.
- Existing slides default safely to dynamic/light behavior.

The existing `AdminHero.tsx` file contains invalid non-UTF-8 bytes, so its form controls were not rewritten in this pass. The backend/API and storefront renderer are ready for those fields; assigning image-only/dark-text values can be done through the hero API or after normalizing that file’s encoding.

## Verification

- Backend typecheck: passed.
- Backend build: passed.
- Targeted backend regressions: 14 passed, 0 failed.
- Frontend typecheck: passed.
- Frontend production build/prerender: passed; 423 public routes prerendered.
- Frontend test suite: 25 files, 207 tests passed.
- Full backend suite: 368 tests passed, 0 failed.
- Repository-wide frontend lint still reports pre-existing legacy violations (`any`, empty interfaces, and hook warnings) in unrelated files. The changed-feature lint subset only reported existing `any` violations in `api.ts` and `heroStore.ts`.

The additive migration was applied successfully to the database configured by the local backend during the catalog incident fix. Any separate production/staging database must still be checked and migrated through the project’s normal explicit deployment process before enabling the new code there.

## Deployment notes

1. Review and apply `backend/sql/migrate_global_inventory_availability.sql` with the production database owner.
2. Deploy the backend and frontend together so the API fields and storefront behavior are compatible.
3. Verify one product in each state: manual out-of-stock with positive stock, cleared override with positive stock, zero sellable quantity, and archived.
4. Verify a connected browser receives the catalog SSE event and that an unavailable cart item cannot reach checkout.
5. Do not remove the new columns during rollback until the deployed application has been rolled back to code that no longer references them.

