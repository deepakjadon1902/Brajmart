# BrajMart Final Deployment Identity Report

**Review date:** 2026-12-03  
**Deployment identity verdict: UNCONFIRMED**

## Evidence

- The last read-only production check observed the BrajMart site and representative routes serving through Vercel. Public HTTP success confirms availability at that time, not the Vercel deployment state or source revision.
- Public responses did not expose a deployment ID or production Git commit. The Vercel request trace header is a request identifier, not a release identifier.
- The local Vercel CLI is unavailable, and no authorized Vercel account connector or deployment metadata is connected.
- Local branch is `main` at starting HEAD `fed49bcc81efb04d748921aa19df94f72a0239cc`. The new analytics changes are currently uncommitted, so there is no intended release commit SHA for those changes yet.
- The existing `frontend/.vercel/output/builds.json` is a local build-output artifact with `BUILD_UTILS_SPAWN_3221226505`. It is not production deployment metadata and does not prove the live deployment failed.

The previous production fingerprint check recorded these public assets on 2026-12-03:

| Asset | Production fingerprint | Existing local `frontend/dist` fingerprint |
|---|---|---|
| JavaScript entry | `index-CP50OqFQ.js`, 265,118 bytes, SHA-256 `b36f6d3ae7e5345116deb3e40cfc08da26404173b3fb8158201e831ca0668ee3` | `index-w4ru714s.js`, 263,774 bytes, SHA-256 `a93d208b34377fa6186bf038f258768a5aa1ce95dcce479000b4d79ddd365d18` |
| CSS entry | `index-BeJrINUP.css`, 156,396 bytes, SHA-256 `e45fd97036c90b5195c1df3cee611c2c8062275f9a153c160c077c064648d9b5` | `index-DTkUChm4.css`, 156,330 bytes, SHA-256 `24c59574e24898a2568072f4625f98ffa626fed2e7650e1ce2801be886af505b` |

Both production assets returned HTTP 200. Hash differences do not prove a mismatch because the existing local dist was not rebuilt for this check and may not represent the release source. Asset hashes cannot identify the backend commit containing the GA4 purchase correction.

## Exact owner action required

1. An authorized project user should open Vercel Dashboard > BrajMart project > **Deployments**.
2. Select the deployment marked **Current** for the Production environment and record its deployment ID/URL, status, creation time, branch, and Git commit SHA shown in its source details.
3. Compare that production SHA with the approved release commit from the repository. The prior local correction was present in commit `6729402ce74e6261851be86f39d0e6746419fc78`; the current local HEAD before this task's uncommitted changes was `fed49bcc81efb04d748921aa19df94f72a0239cc`.
4. The Cashfree/COD analytics changes in this task are not committed and must not be treated as the intended deployment SHA. After code review and an explicitly authorized release, use the new commit SHA for comparison.
5. Share only the public deployment URL/ID and commit SHA needed for verification. Do not share Vercel tokens, environment variables, or credentials.

No deployment or Vercel configuration was changed. A production source match cannot be claimed until the dashboard's deployment SHA is available.
