# BrajMart Final Technical Release Blockers

**Status:** No deployment authorized or performed. This list distinguishes engineering work from access and owner decisions. No item is cleared by the fact that local tests pass.

| Blocker / open risk | Required next action | Owner / dependency | Type |
|---|---|---|---|
| Production deployment SHA and ID unavailable | In authorized Vercel read-only view, record deployment ID, Production target, commit SHA, build time and status; compare with the approved release commit. | Vercel project owner | Credentials / access |
| Production browser QA unavailable | Run the checklist in `final-production-browser-qa.md` from a browser with production access; capture console, network, viewport and image results. | QA / browser access | Browser access |
| Current Vercel env/build differences unverified | Confirm deployment settings and that build catalog API target is approved non-production; do not expose values. | Vercel and API owners | Credentials / owner confirmation |
| 142 product content and claim-review rows | Verify against supplier/business evidence and record decisions in the authorized catalog process. | Catalog/business owners | Business approval |
| Two duplicate SKU pairs | Assign correct unique business identifiers using source records; validate downstream catalog/analytics effects. | Catalog owner | Business approval; possible code/data follow-up |
| 34 products lack stable variant IDs/direct variant URLs | Decide variant model and provide authoritative IDs/relationships before any schema/feed expansion. | Catalog owner / product engineering | Business approval and later code |
| Three empty and ten low-inventory categories | Confirm current counts and whether to retain, fill, consolidate, redirect or change indexing. No automatic action taken. | Merchandising owner | Business approval |
| Public origin, authenticity, purity, business-scale, delivery, returns and support claims | Verify the evidence and operational/policy capacity in `final-business-owner-verification-queue.md`. | Business, legal, operations | Business approval |
| Local browser preview had four React #421 hydration errors | Reproduce on an approved, API-backed staging environment and trace the remaining client hydration mismatch before declaring browser QA clean. | Frontend engineering / QA | Code investigation |
| Local preview API GETs returned 500 and image/font hosts were blocked | Retest with approved staging API and reachable asset hosts; local-preview failures are not production findings. | QA / staging owner | Environment access |
| CSS budget warning remains | Decide on budget scope or reduce verified unused CSS with visual regression coverage. Current total is 179,822 B vs historical 155,000 B reference; no budget failure. | Frontend owner | Code/budget decision |
| Repository lint baseline is 225 errors / 28 warnings | Address in scoped follow-up by file and owner; touched critical files have 0 errors, 14 dependency warnings. | Engineering | Code work |
| Field performance evidence unavailable | Collect approved production/staging field data (LCP, CLS, INP) by device/route; local lab measurements cannot establish user experience. | Analytics/QA owner | Analytics access |
| Analytics and Google account state not verified | Authorized owner to validate GA4 event receipt, Search Console property/index coverage and Merchant Center diagnostics. No URLs/feed were submitted. | Account owners | Credentials / owner action |
| Consent withdrawal propagation and payment coverage | Phase 10 records server-side consent-withdrawal propagation and Cashfree/COD verified-purchase coverage as open design decisions. Address only through separate privacy/payment review and regression tests. | Privacy/backend/payments owners | Owner decision and code work |
| No explicit release approval | After evidence and blockers are resolved, obtain explicit deployment authorization through the normal release process. | Release owner | Approval |

## Current verdict

**PARTIALLY COMPLETE.** Safe local verification and fixes are complete. The remaining blockers require production access, staging/browser verification, engineering follow-up, or business-owner evidence/approval. Do not treat this document as deployment authorization.
