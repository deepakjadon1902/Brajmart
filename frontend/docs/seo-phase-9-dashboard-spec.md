# Phase 9 growth dashboard specification

## Implemented page

- Source: `src/pages/admin/AdminGrowthDashboard.tsx`.
- Route: `/admin/growth`, nested under the existing `AdminLayout` route in `src/App.tsx`.
- Navigation: “Growth readiness” item in `src/pages/admin/AdminLayout.tsx`.
- Run locally: start the existing frontend development server, authenticate through the existing admin login, then open `/admin/growth`.
- Validate: `npm run typecheck`, the frontend test suite, and the production build. The page has no API calls or data mutation. Its authentication is inherited unchanged from the existing admin route.

## Sections and current data state

1. Integration readiness: GA4, Search Console, Merchant Center, and Core Web Vitals status. Only code/readiness facts are shown; connected account metrics remain unavailable.
2. Data freshness: explicit empty state (“no imported data”), source and reporting-period status, no fabricated date or values.
3. Commerce analytics: points administrators to the existing order analytics page and distinguishes order database reporting from GA4 acquisition/funnel reporting.

## Data sources and proposed model

No connected-account data model or importer exists in Phase 9. A future normalized report row should include `source`, `property_id`/account alias (non-secret internal identifier), `report_type`, `dimension_set`, `dimensions`, `metric_values`, `period_start`, `period_end`, `source_data_through`, `imported_at`, `source_file_hash`, and `verification_status`. Store imports in a restricted backend reporting schema or approved analytics warehouse, not in the public frontend bundle. Preserve raw source files separately under approved retention controls.

## Import requirements before reporting

- Accept only documented Search Console/GA4/Merchant Center export formats and version the parser.
- Validate required headers, date/timezone semantics, finite non-negative metric values where applicable, valid currency, and dimensional consistency.
- Reject or quarantine duplicate keys based on source + report type + dimension set + dimensions + period. Preserve source and import timestamp for repeatability.
- Reject customer name, email, phone, address, order ID, payment credentials, and other PII unless a separately approved need and privacy design exists. Phase 9 does not implement upload or storage.
- Mark manual imports as manual; show source date, import time, reporting period, dimensions, and verification status on every chart/table.

## Access, refresh, and security

- Keep the page nested under the current authenticated admin route. Do not add a public API or relax admin authorization.
- Do not expose OAuth secrets, API secrets, GA4 Measurement Protocol secrets, access tokens, customer data, or vendor account credentials in browser code.
- Manual export refresh should be weekly at minimum; automated API refresh should run daily with retries, quotas, audit records, and a visible last-success timestamp only after owner authorization.
- Keep the existing `/admin/analytics` order reporting separate from imported GA4/Search Console data. Do not imply that the sources share attribution or counting rules.

## Empty-state and validation requirements

When no data is connected, show “Not connected” or “No imported data,” with required owner action. Never display zero for an unavailable metric. Tests should assert unauthenticated users are redirected by the existing layout and that empty states contain no fabricated values. No import workflow is currently available to validate.
