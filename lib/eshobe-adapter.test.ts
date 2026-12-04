import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptLayout,
  adaptProduct,
  adaptSiteBootstrap,
  buildProductSearchParams,
  buildThemeCss,
  dirFor,
  formatPrice,
  isLiveDescriptor,
  lexicalToHtml,
  readableOn,
  themeToCssVars,
} from './eshobe-adapter';
import { createMockOrder, getMockDescriptor, getMockPages, RAW_PRODUCTS } from './eshobe-mock';

test('isLiveDescriptor identifies contractVersion 1 Payload descriptors', () => {
  assert.equal(isLiveDescriptor(getMockDescriptor('fa')), true);
  assert.equal(isLiveDescriptor({ store: { name: 'legacy' } }), false);
});

test('formatPrice preserves integer amounts without conversion and dirFor resolves RTL/LTR', () => {
  assert.equal(formatPrice(398000, 'IRT', 'en'), '398,000 Toman');
  assert.match(formatPrice(398000, 'IRT', 'fa'), /تومان/);
  assert.equal(formatPrice(49, 'USD', 'en'), '$49');
  assert.equal(dirFor('fa'), 'rtl');
  assert.equal(dirFor('ar-AE'), 'rtl');
  assert.equal(dirFor('en-US'), 'ltr');
});

test('themeToCssVars maps Eshobe tokens to shadcn CSS variables without undefined entries', () => {
  const vars = themeToCssVars({
    primary: '#141619',
    accent: '#B48327',
    radius: 'lg',
  });
  assert.equal(vars['--primary'], '#141619');
  assert.equal(vars['--brand-accent'], '#B48327');
  assert.equal(vars['--radius'], '1.125rem');
  assert.equal('--background' in vars, false);
});

test('adaptProduct keeps integer prices untouched, computes inStock, discountPercent, and variants', () => {
  const trackedOut = adaptProduct(
    { id: '1', title: 'Item', price: 120000, trackInventory: true, inventory: 0 },
    { currency: 'IRT' },
  );
  assert.equal(trackedOut.inStock, false);
  assert.equal(trackedOut.price, 120000);

  const untracked = adaptProduct(
    {
      id: '2',
      title: 'Watch',
      price: 4000000,
      compareAtPrice: 5000000,
      trackInventory: false,
      inventory: 0,
      variants: [{ id: 'v1', label: 'مشکی', colorHex: '#111827', priceDelta: 0 }],
    },
    { currency: 'IRT' },
  );
  assert.equal(untracked.inStock, true);
  assert.equal(untracked.price, 4000000);
  assert.equal(untracked.discountPercent, 20);
  assert.equal(untracked.variants?.length, 1);
  assert.equal(untracked.variants?.[0].colorHex, '#111827');
});

test('lexicalToHtml serializes headings, marks, links, and escapes unsafe markup', () => {
  const html = lexicalToHtml({
    root: {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: '<script>alert(1)</script>', format: 1 },
          ],
        },
      ],
    },
  });
  assert.equal(html.includes('<script>'), false);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<strong>/);
});

test('adaptLayout maps seeded home, about, and contact CMS blocks and records unknown blocks', () => {
  const pages = getMockPages('fa');
  const home = pages.find((p) => p.slug === 'home')!;
  const res = adaptLayout(
    [...home.layout, { id: 'x', blockType: 'futureBlock' }],
    home.hero as Record<string, unknown>,
  );
  assert.equal(res.blocks[0].type, 'heroSlider');
  assert.ok(res.blocks.some((b) => b.type === 'brandCategories'));
  assert.ok(res.blocks.some((b) => b.type === 'productCarousel'));
  assert.ok(res.blocks.some((b) => b.type === 'filterBoxes'));
  assert.ok(res.blocks.some((b) => b.type === 'popularStyles'));
  assert.ok(res.blocks.some((b) => b.type === 'trustSection'));
  assert.deepEqual(res.unsupportedBlocks, ['futureBlock']);
});

test('buildProductSearchParams produces Payload 3 where[...] query strings', () => {
  const q = buildProductSearchParams({
    locale: 'fa',
    search: 'زعفران',
    limit: 8,
  });
  assert.equal(q.get('where[or][0][title][like]'), 'زعفران');
  assert.equal(q.get('where[or][1][summary][like]'), 'زعفران');
  assert.equal(q.get('limit'), '8');
});

test('createMockOrder validates honeypot, required fields, and creates verifiable receipt', () => {
  const honeypot = createMockOrder({ company: 'spam-bot', product: RAW_PRODUCTS[0].id });
  assert.equal(honeypot.status, 400);

  const missing = createMockOrder({ product: RAW_PRODUCTS[0].id, customer: { name: '' } });
  assert.equal(missing.status, 400);

  const ok = createMockOrder({
    product: RAW_PRODUCTS[0].id,
    quantity: 2,
    customer: { name: 'علی رضایی', phone: '09120001122' },
    locale: 'fa',
  });
  assert.equal(ok.status, 200);
  assert.match(String(ok.body.confirmationUrl), /^\/checkout\/[A-F0-9]+\?r=/);
});

test('eshobe.theme.json conforms to Eshobe CMS v1 manifest contract', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const raw = readFileSync(join(process.cwd(), 'eshobe.theme.json'), 'utf8');
  assert.ok(Buffer.byteLength(raw, 'utf8') <= 65536, 'Manifest must stay under 64 KiB');

  const manifest = JSON.parse(raw) as Record<string, unknown>;
  assert.equal(manifest.key, 'cms-shop-theme1');
  assert.equal(manifest.contractVersion, 1);
  assert.equal(manifest.proxiesApi, true);
  assert.deepEqual(manifest.siteTypes, ['store']);
  assert.deepEqual(manifest.locales, ['fa', 'en']);

  const build = manifest.build as Record<string, unknown>;
  assert.equal(build.buildPack, 'dockerfile');
  assert.equal(build.dockerfileLocation, '/Dockerfile');
  assert.equal(build.port, 3000);
  assert.equal(build.healthCheckPath, '/api/health');
  assert.equal(build.isStatic, false);

  const deployment = manifest.deployment as Record<string, unknown>;
  assert.equal(deployment.strategy, 'registry_image');
  assert.equal(deployment.registryProvider, 'ghcr');
  assert.equal(deployment.registryImageRepository, 'ghcr.io/hamidnoshady/cms-shop-theme1');
  assert.equal(deployment.registryVisibility, 'public');

  const design = manifest.design as Record<string, unknown>;
  assert.match(String(design.primary), /^#[0-9a-fA-F]{6}$/);
  assert.match(String(design.accent), /^#[0-9a-fA-F]{6}$/);
  assert.match(String(design.background), /^#[0-9a-fA-F]{6}$/);
  assert.match(String(design.foreground), /^#[0-9a-fA-F]{6}$/);
  assert.ok(['none', 'sm', 'md', 'lg'].includes(String(design.radius)));
  assert.ok(Number(design.lineHeight) >= 1.4 && Number(design.lineHeight) <= 2.4);

  const envList = manifest.env as Array<Record<string, unknown>>;
  const envKeys = new Set(envList.map((e) => e.key));
  for (const requiredKey of ['ESHOBE_CMS_URL', 'ESHOBE_SITE_DOMAIN', 'ESHOBE_API_KEY', 'ESHOBE_REVALIDATE_SECRET']) {
    assert.ok(envKeys.has(requiredKey), `Missing platform env declaration: ${requiredKey}`);
  }
  for (const item of envList) {
    assert.equal(item.source, 'platform');
  }

  const allowedCategories = new Set(['typography', 'colors', 'layout', 'navigation', 'motion', 'advanced']);
  const settings = manifest.settings as Record<string, Record<string, unknown>>;
  for (const [k, def] of Object.entries(settings)) {
    assert.ok(allowedCategories.has(String(def.category)), `Invalid category for ${k}`);
    if (def.type === 'responsiveFontSize') {
      assert.equal(def.unit, 'px');
      const d = def.default as Record<string, number>;
      assert.equal(typeof d.desktop, 'number');
    }
    if (def.type === 'select') {
      const opts = def.options as Array<{ value: string }>;
      assert.ok(Array.isArray(opts) && opts.length > 0, `Select ${k} needs options`);
      assert.ok(opts.some((o) => o.value === def.default), `Default for ${k} must exist in options`);
    }
  }
});

test('buildThemeCss emits safe hex tokens, WCAG contrast, lineHeight, and responsive px media queries', () => {
  assert.equal(readableOn('#111827'), '#FFFFFF');
  assert.equal(readableOn('#F6F5F2'), '#111827');

  const css = buildThemeCss(
    {
      primary: '#0F766E',
      accent: '#E11D48',
      background: '#FFFFFF',
      foreground: 'red; } body { display: none', // malicious injection must be dropped
      radius: 'md',
      lineHeight: 2.1,
    },
    {
      fontSizeTitle: {
        desktop: 48,
        tablet: 38,
        mobile: 30,
        unit: 'px',
        locales: { fa: { desktop: 46, tablet: 34, mobile: 26 } },
      },
      fontSizeBody: { desktop: 16, tablet: 15, mobile: 14, unit: 'px' },
    },
  );

  assert.match(css, /--primary:#0F766E;/);
  assert.match(css, /--brand-accent:#E11D48;/);
  assert.match(css, /--brand-accent-dark:#[0-9a-f]{6};/);
  assert.match(css, /--line-height:2\.1;/);
  assert.match(css, /--radius:0\.75rem;/);
  assert.equal(css.includes('display: none'), false);
  assert.match(css, /--font-size-title:48px;/);
  assert.match(css, /@media \(max-width:1023px\)\{:root\{--font-size-title:38px;\}\}/);
  assert.match(css, /@media \(max-width:767px\)\{:root\{--font-size-title:30px;\}\}/);
  assert.match(css, /:root\[lang="fa"\]\{--font-size-title:46px;\}/);
  assert.match(css, /--font-size-body:16px;/);
});

test('adaptSiteBootstrap applies live CMS branding, themeRuntime settings, menus, and suspended status', () => {
  const adapted = adaptSiteBootstrap(
    {
      contractVersion: 1,
      status: 'suspended',
      name: 'Fallback Name',
      domain: 'brand.ir',
      defaultLocale: 'fa',
      availableLocales: ['fa', 'en'],
      branding: {
        displayName: 'گالری زرین',
        shortName: 'زرین',
        tagline: 'جواهرات و ساعت‌های کلکسیونی',
        primaryLogo: { url: '/api/media/file/logo.svg', alt: 'گالری زرین' },
        favicon: { url: '/api/media/file/favicon.png', alt: '' },
      },
      store: { currency: 'IRT', paymentProvider: 'zarinpal' },
      theme: { primary: '#1E3A8A', accent: '#D97706', radius: 'sm', lineHeight: 1.75 },
      themeRuntime: {
        settings: {
          showTopbar: false,
          topbarAnnouncement: 'ارسال رایگان بالای ۳ میلیون',
          stickyHeader: false,
          productsPerRow: '4',
          showTrustSeals: false,
          footerGuaranteeText: 'گارانتی ۲۴ ماهه شرکتی',
          enableMotion: false,
          heroAutoplayMs: 0,
        },
        bindings: { homePage: 'custom-home' },
      },
    },
    null,
    [],
    {
      locale: 'fa',
      headerNav: [{ label: 'کلکسیون جدید', href: '/shop', hasMegaMenu: true }],
      footerNav: [{ label: 'قوانین', href: '/p/terms' }],
    },
  );

  assert.equal(adapted.status, 'suspended');
  assert.equal(adapted.branding.displayName, 'گالری زرین');
  assert.equal(adapted.branding.primaryLogo?.src, '/api/media/file/logo.svg');
  assert.equal(adapted.branding.favicon?.src, '/api/media/file/favicon.png');
  assert.equal(adapted.store.name, 'گالری زرین');
  assert.equal(adapted.store.footer.title, 'گالری زرین');
  assert.equal(adapted.store.footer.guarantee, 'گارانتی ۲۴ ماهه شرکتی');
  assert.deepEqual(adapted.store.topbar, ['ارسال رایگان بالای ۳ میلیون']);
  assert.equal(adapted.store.nav[0].label, 'کلکسیون جدید');
  assert.equal(adapted.store.footer.links[0].label, 'قوانین');
  assert.equal(adapted.settings.showTopbar, false);
  assert.equal(adapted.settings.stickyHeader, false);
  assert.equal(adapted.settings.productsPerRow, '4');
  assert.equal(adapted.settings.showTrustSeals, false);
  assert.equal(adapted.settings.enableMotion, false);
  assert.equal(adapted.settings.heroAutoplayMs, 0);
  assert.equal(adapted.bindings.homePage, 'custom-home');
});


