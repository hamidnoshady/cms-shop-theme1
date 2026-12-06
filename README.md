# cms-shop-theme1

This repository contains **two independent themes**. They share a name and a design language,
not a build or a release train:

| Theme | Path | Built by | Released as |
| --- | --- | --- | --- |
| **Bizamiz CMS storefront** (Next.js 16, React 19) | `app/`, `components/`, `lib/`, `eshobe.theme.json`, `Dockerfile` | `.github/workflows/ci-ghcr.yml` | GHCR image + CMS artifact registration |
| **WordPress/WooCommerce theme** (PHP) | root `*.php`, `woocommerce/`, `blocks/`, `assets/` | `.github/workflows/release.yml` (ZIP) and `asset-check.yml` | GitHub Release ZIP |

## CMS storefront (the deployable theme)

- Contract and guides: <https://github.com/hamidnoshady/eshobe-cms/blob/main/docs/themes/README.md>
- Retail profile (cart, checkout, shipping, receipts): <https://github.com/hamidnoshady/eshobe-cms/blob/main/docs/themes/shop.md>
- Manifest and settings: <https://github.com/hamidnoshady/eshobe-cms/blob/main/docs/themes/manifest-and-settings.md>
- Docker/GHCR/artifact flow: <https://github.com/hamidnoshady/eshobe-cms/blob/main/docs/themes/docker-and-ci.md>

```bash
npm ci            # or npm install until a package-lock.json is committed
cp .env.example .env
npm run dev       # http://localhost:3000; without ESHOBE_CMS_URL the built-in mock is used
DOCKER_BUILD=1 npm run build
```

The manifest declares `siteTypes: ["store"]` and `showcase.dataset: "retail"`; the shared
retail demo dataset lives in the CMS repository. A showcase deployment
(`ESHOBE_SHOWCASE=true`) is read-only: it shows a demo badge, sends `noindex`, and disables
cart checkout and buy-now.

## WordPress theme

A lightweight Underscores-inspired WordPress/WooCommerce starter theme prepared for Gutenberg and Persian RTL stores.

## Font placement
Put Peyda font files here:

`wp-content/themes/eshobe-ecommerce-wp-theme/assets/fonts/peyda/`

Expected files:

- PeydaWeb-Regular.woff2
- PeydaWeb-Medium.woff2
- PeydaWeb-SemiBold.woff2
- PeydaWeb-Bold.woff2
- PeydaWeb-ExtraBold.woff2

## Company pages (About Us / Contact Us)

The theme ships a Gutenberg block family for building "درباره ما" and
"تماس با ما" pages entirely inside the block editor, fully styled by the
theme design system (tokens, gold-underline section headers, soft-shadow
cards, decorative motifs, RTL, Vazirmatn):

| Block | Purpose |
| --- | --- |
| `wm/page-hero` | Page header with eyebrow badge, H1, subtitle, optional image + breadcrumb |
| `wm/about-story` | Two-column brand story (text + image, side switchable, badge overlay) |
| `wm/stats-row` + `wm/stat-item` | Key numbers with animated counters (Persian-locale formatting) |
| `wm/feature-cards` + `wm/feature-card` | Value/benefit cards with a built-in SVG icon set (2–4 columns) |
| `wm/team-grid` + `wm/team-member` | Team members with photo, role, bio and social links |
| `wm/contact-cards` + `wm/contact-card` | Contact channel cards (`tel:` / `mailto:` links supported) |
| `wm/contact-form` | Secure AJAX contact form (nonce + honeypot + per-IP rate limit); messages are emailed **and** archived under «پیام‌های تماس» in wp-admin; no-JS fallback via admin-post.php |
| `wm/map-embed` | Google/Neshan/Balad map iframe in a themed frame (https-only, sandboxed) |
| `wm/faq` + `wm/faq-item` | Accessible `<details>` accordion FAQ |
| `wm/cta-banner` | Dark closing CTA banner reusing the `.wm-home-button` design-system buttons |

Quick start:

1. Create a page and assign the **«صفحه شرکتی (درباره ما / تماس با ما)»**
   template (or just use the default template — assets load automatically on
   any page containing these blocks).
2. In the editor, insert the ready-made pattern **«صفحه درباره ما (کامل)»**
   or **«صفحه تماس با ما (کامل)»** from the «قالب» pattern category, then
   edit each section via its block sidebar controls.

All blocks are dynamic (server-rendered via `blocks/*/render.php`) with
ServerSideRender previews in the editor, matching the architecture of the
existing homepage blocks. Front-end CSS/JS
(`assets/css/pages/company.css`, `assets/js/company.js`) only enqueue on
pages that actually contain a company block.

## Product shortcodes

- `[product_intro_block]`
- `[product_specs_block]`
- `[product_purchase_block]`

The theme also includes a WooCommerce `single-product.php` template using these components directly.
