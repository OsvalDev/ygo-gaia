# ADR 0006: Hosting on Cloudflare Pages + R2

- **Status:** Accepted
- **Owner:** OsvalDev
- **Created:** 2026-11-23
- **Last updated:** 2026-11-30

## Context

Free hosting is required. Card images are the heavy asset (thousands of files) and bandwidth could be significant.

## Decision

Host the static app on **Cloudflare Pages** and card data and images on **Cloudflare R2**. Start with the free `*.pages.dev` and `*.r2.dev` domains, keeping asset base URLs, R2 CORS rules (including dynamic `*.pages.dev` preview origins) and Pages CSP headers configurable via environment variables so a custom domain can be attached later with zero code changes.

## Consequences

- (+) Free tier with unlimited bandwidth on Pages, 10 GB storage on R2 and no egress fees.
- (+) Preview deployments per PR.
- (−) `r2.dev` is rate-limited by Cloudflare and R2 free tier caps Class A operations (1M/month); mitigated by maintaining an `images-index.json` manifest to avoid full bucket listings and being ready to switch to a custom domain if traffic grows.
- (−) Vendor coupling to Cloudflare; mitigated because artifacts are plain static files.
- Free-tier limits must be re-checked periodically.

## Alternatives considered

- **Vercel Hobby:** non-commercial only and bandwidth caps.
- **Netlify:** bandwidth caps on the free plan.
- **GitHub Pages:** size and bandwidth limits unsuitable for images.
