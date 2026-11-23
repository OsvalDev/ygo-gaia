# ADR 0006: Hosting on Cloudflare Pages + R2

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-23

## Context

Free hosting is required. Card images are the heavy asset (thousands of files) and bandwidth could be significant.

## Decision

Host the static app on **Cloudflare Pages** and card data and images on **Cloudflare R2** behind a custom or `r2.dev` domain with long-lived cache headers.

## Consequences

- (+) Free tier with unlimited bandwidth on Pages, 10 GB storage on R2 and no egress fees.
- (+) Preview deployments per PR.
- (−) Vendor coupling to Cloudflare; mitigated because artifacts are plain static files.
- Free-tier limits must be re-checked periodically.

## Alternatives considered

- **Vercel Hobby:** non-commercial only and bandwidth caps.
- **Netlify:** bandwidth caps on the free plan.
- **GitHub Pages:** size and bandwidth limits unsuitable for images.
