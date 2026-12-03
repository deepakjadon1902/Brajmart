# BrajMart Final Performance Audit

**Date:** 3 December 2026  
**Scope:** Current local production build, repeated client build, local Playwright lab snapshots and historical baseline. No field data or production performance was available.

## Build artifact measurements

| Metric | Earlier reference | Current local result | Change/interpretation |
|---|---:|---:|---|
| Main JS entry, raw | 342,899 B (Phase 2) | 263,776 B | −79,123 B (−23.1%) versus that reference. |
| Main JS entry, gzip | — | 86,672 B | Current performance-budget report. |
| Initial CSS, raw | 178,887 B earlier CSS figure (scope differed) | 156,396 B | Initial CSS is below the 160,000 B initial budget. |
| Deferred festival CSS, raw | Not separately measured | 23,426 B | Loaded as a deferred CSS artifact. |
| Total CSS, raw | 178,887 B | 179,822 B | +935 B (+0.52%); historical 155,000 B reference still exceeded. |
| Total CSS, gzip | — | 32,629 B | Includes initial and deferred CSS. |
| Home HTML, gzip | — | 50,588 B | Budget pass; 60 product cards; estimated DOM 3,339. |
| Cart drawer JS | — | 6,473 B | Under the 8,000 B budget. |

Main JS file: `index-EtW2wk6l.js`, SHA-256 `20c834d1e08fc7709fcd8a7e5cc89197708bfec00d394f75a23eba4c8fd2b0e5`. Initial CSS: `index-BeJrINUP.css`, SHA-256 `e45fd97036c90b5195c1df3cee611c2c8062275f9a153c160c077c064648d9b5`. Deferred festival CSS: `festival-DKvSWVqU.css`, SHA-256 `835d961433a5ba3ad194875fa2461048f4f85621388b5454f443a4e1f830615f`.

The budget verifier reported zero failures and one total-CSS warning. No arbitrary CSS removal was made to hide that warning. The 92 JS assets total 1,334,701 raw bytes; that includes lazy route chunks and is not an initial-page transfer estimate.

## Reproducibility

Two independent client builds from the same source completed with Vite to isolated output directories. Both produced 107 files with identical relative paths and SHA-256 hashes (0 differences). This verifies deterministic client artifact generation for this local environment and catalog snapshot. It does not guarantee identical Vercel output if build environment, API snapshot, dependency installation or build-time variables differ.

## Local lab metrics

The Phase 9 performance audit against local preview (`127.0.0.1:4175`) reported:

| Route | HTTP | TTFB | FCP | LCP | CLS |
|---|---:|---:|---:|---:|---:|
| Home | 200 | 38 ms | 516 ms | 752 ms | 0.0076 |
| `/category/books` | 200 | 27 ms | 216 ms | 432 ms | 0.0032 |
| Representative product | 200 | 13 ms | 284 ms | 960 ms | 0 |
| Blog article | 200 | 13 ms | 180 ms | 180 ms | 0 |

Repeated local CLS diagnostics after the tablet hero adjustment measured 0 on three homepage and three category runs, with no horizontal overflow. An earlier Phase 10 local result measured category CLS 0.1236; another audit run measured 0.1381. Differences across runs and scripts make the latest measurements directional laboratory evidence, not a field-performance claim. INP was unavailable. There is no current production CrUX or RUM evidence.

## API, image and font limitations

The local Vite preview had no configured preview API proxy. Its local API GETs returned 500, and network restrictions prevented remote image and font hosts from loading. As a result:

- The local page snapshots do not represent API-backed catalog rendering or production service health.
- Image loading, image dimensions and font-loading shifts were not validated against their real hosts.
- The observed network failures and browser console errors must not be attributed to the live site.
- The production browser and live performance comparison could not run due `net::ERR_NETWORK_ACCESS_DENIED`.

## Safe follow-up

1. Run the same browser and Web Vitals checks against an owner-approved staging environment with its API and asset hosts reachable.
2. Collect field LCP, CLS and INP by device and route group before prioritizing further optimization.
3. Inspect the 23,426-byte deferred festival CSS chunk’s actual usage and loading path; reduce only if coverage identifies unused rules and visual regression checks remain clean.
4. Re-run deterministic build comparison after dependency lockfile, build environment or API snapshot changes.
5. Treat the CSS warning as open until the project owner chooses a defensible budget or code-level reduction.
