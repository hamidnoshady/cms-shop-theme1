# Running the theme against a local Payload CMS

This is the working setup for developing `payload-theme/` against a real
[`eshobe-cms`](https://github.com/hamidnoshady/eshobe-cms) instead of the mock
API in `server/index.mjs`. Two processes, two ports, one adapter between them.

```
┌──────────────────────────┐        ┌───────────────────────────────┐
│ payload-theme            │  fetch │ eshobe-cms (Payload 3 + Next)  │
│ node server/index.mjs    │───────▶│ pnpm dev                      │
│ http://localhost:4173    │  CORS  │ http://shop.localhost:3000    │
└──────────────────────────┘        └───────────────┬───────────────┘
        core/payload-adapter.js                     │
        translates the CMS's REST shape      Postgres (docker or local)
```

---

## 1. The CMS

```bash
cd eshobe-cms
docker compose up -d db          # or a local Postgres on 5432
cp .env.example .env             # then edit, see below
pnpm install
pnpm payload migrate
pnpm seed                        # creates acme/shop/studio.localhost with content
pnpm dev                         # http://localhost:3000
```

`.env` needs only four values for this, plus **one that is specific to attaching
a theme on another origin**:

```ini
DATABASE_URL=postgres://eshobe:eshobe@127.0.0.1:5432/eshobe
PAYLOAD_SECRET=<32+ chars>
NEXT_PUBLIC_SERVER_URL=http://localhost:3000
PREVIEW_SECRET=<anything>

# The theme is served from its own origin, and Payload's CORS list is explicit
# (`cors: true` is deliberately not used — see src/payload.config.ts).
API_CORS_ORIGINS=http://localhost:4173,http://127.0.0.1:4173
```

### Hosts entries

**The tenant is the `Host` header** — that is the platform's whole routing
contract. `localhost:3000` belongs to no site and answers `404 {"error":
"unknown-host"}`; the seeded store lives on `shop.localhost`.

- Linux/macOS: `echo '127.0.0.1 shop.localhost acme.localhost studio.localhost' | sudo tee -a /etc/hosts`
- Windows: `scripts/dev-hosts.ps1` in the CMS repo (Windows does not resolve
  `*.localhost` on its own).

Check it before starting the theme:

```bash
curl -s http://shop.localhost:3000/api/site | head -c 200
# {"availableLocales":["fa"],"blocks":["content",…],"contractVersion":1,…}
```

## 2. The theme

From the repository root (or inside `payload-theme/`):

```bash
npm run dev
# http://localhost:3000
```

You have **two ways** to connect to your live `hamidnoshady/eshobe-cms` backend:

1. **Direct browser `?base=` (cross-origin, requires `API_CORS_ORIGINS` + hosts entry):**
   ```
   http://localhost:3000/?base=http://shop.localhost:3001
   ```
2. **Built-in server proxy (zero CORS & no `/etc/hosts` required):**
   ```bash
   ESHOBE_CMS_URL=http://127.0.0.1:3001 ESHOBE_CMS_HOST=shop.localhost npm run dev
   ```
   All `/api/*` and `/checkout/*` requests are forwarded with `Host: shop.localhost`.

With no `?base=` and no `ESHOBE_CMS_URL`, the dev server runs a faithful local mock of the `eshobe-cms` Payload 3 contract (`contractVersion: 1`, `/api/site`, `/api/pages`, `/api/products`, `/api/checkout`, `/api/form-submissions`) so every adapter code path and block renderer works out of the box.

## 3. Supported `eshobe-cms` blocks

`core/payload-adapter.js` and `core/blocks.js` support all standard `eshobe-cms` blocks:
- `hero` (`highImpact`, `mediumImpact`, `lowImpact` with primary/secondary CTAs)
- `content` (single & multi-column Lexical rich text + column links)
- `productGrid` (`collection` and `selection` modes with compareAt sale prices)
- `features` (trust/highlights grid)
- `cta`, `faq`, `testimonials`, `pricing`, `team`, `gallery`, `logos`, `mediaBlock`, `contact`, `formBlock` (`POST /api/form-submissions`), and `archive`

Any future custom `blockType` not in `BLOCK_MAP` is safely skipped and reported in `unsupportedBlocks`.

## 4. Verifying the theme

```bash
npm test          # unit tests for payload-adapter, blocks, and theme helpers
npm run build     # syntax/module check across payload-theme/
```

