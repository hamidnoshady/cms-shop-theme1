import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptProduct, adaptSiteBootstrap } from './eshobe-adapter';
import { getMockDescriptor, getMockPages, RAW_PRODUCTS, serializeMockProduct } from './eshobe-mock';
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPrivateRouteMetadata,
  buildProductJsonLd,
  buildProductMetadata,
  buildRootSiteMetadata,
  buildStoreOrganizationJsonLd,
  buildWebSiteJsonLd,
  clampMetaDescription,
  extractDocSeo,
  resolveSiteOrigin,
  serializeJsonLd,
  toAbsoluteUrl,
  toSchemaPrice,
} from './eshobe-seo';

function makeSite(overrides: Record<string, unknown> = {}) {
  const descriptor = { ...getMockDescriptor('fa'), ...overrides };
  const pages = getMockPages('fa');
  const home = pages.find((p) => p.slug === 'home') || null;
  return adaptSiteBootstrap(
    descriptor as unknown as Record<string, unknown>,
    home as unknown as Record<string, unknown>,
    pages as unknown as Array<Record<string, unknown>>,
    { locale: 'fa', host: 'store.example.ir' },
  );
}

test('showcase deployments force noindex even when a page asks to index', () => {
  const site = makeSite();
  const previous = process.env.ESHOBE_SHOWCASE;
  process.env.ESHOBE_SHOWCASE = 'true';
  try {
    const metadata = buildRootSiteMetadata(site, 'https://store.example.ir');
    assert.equal((metadata.robots as { index?: boolean }).index, false);
    assert.equal((metadata.robots as { follow?: boolean }).follow, false);
  } finally {
    if (previous === undefined) delete process.env.ESHOBE_SHOWCASE;
    else process.env.ESHOBE_SHOWCASE = previous;
  }
});

test('resolveSiteOrigin follows priority order and handles malformed inputs safely', () => {
  assert.equal(
    resolveSiteOrigin({
      publicOrigin: 'https://shop.example.ir/',
      appUrl: 'https://ignored.example.com',
      host: 'localhost:3000',
    }),
    'https://shop.example.ir',
  );
  assert.equal(
    resolveSiteOrigin({
      forwardedProto: 'https',
      forwardedHost: 'brand.ir',
    }),
    'https://brand.ir',
  );
  assert.equal(
    resolveSiteOrigin({
      host: 'localhost:3000',
    }),
    'http://localhost:3000',
  );
  assert.equal(
    resolveSiteOrigin({
      publicOrigin: 'not a valid ::: url',
      siteHost: 'watches.ir',
    }),
    'https://watches.ir',
  );
  assert.equal(toAbsoluteUrl('https://brand.ir', '/products/watch'), 'https://brand.ir/products/watch');
  assert.equal(toAbsoluteUrl('https://brand.ir', 'https://cdn.brand.ir/a.jpg'), 'https://cdn.brand.ir/a.jpg');
});

test('clampMetaDescription strips HTML and trims cleanly within 160 chars', () => {
  const dirty = '<p><strong>ساعت کلاسیک</strong> با بدنه استیل ضدزنگ و ضمانت اصالت کالا.</p>';
  assert.equal(clampMetaDescription(dirty), 'ساعت کلاسیک با بدنه استیل ضدزنگ و ضمانت اصالت کالا.');

  const longText = 'word '.repeat(60);
  const clamped = clampMetaDescription(longText, 160);
  assert.ok(clamped.length <= 160);
  assert.ok(clamped.endsWith('…'));
});

test('toSchemaPrice maps IRT to ISO 4217 IRR * 10 and preserves standard currencies', () => {
  assert.deepEqual(toSchemaPrice(4500000, 'IRT'), { price: '45000000', priceCurrency: 'IRR' });
  assert.deepEqual(toSchemaPrice(950000, 'IRR'), { price: '950000', priceCurrency: 'IRR' });
  assert.deepEqual(toSchemaPrice(199, 'USD'), { price: '199', priceCurrency: 'USD' });
});

test('serializeJsonLd neutralizes script breakout sequences', () => {
  const json = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
  assert.equal(json.includes('</script>'), false);
  assert.match(json, /\\u003c\/script\\u003e/);
});

test('extractDocSeo reads Payload meta/seo fields and keywords cleanly', () => {
  const meta = extractDocSeo({
    meta: {
      title: 'عنوان سئو اختصاصی',
      description: 'توضیحات متا برای موتورهای جستجو',
      image: { url: '/api/media/file/og.jpg', alt: 'تصویر اشتراک' },
      noIndex: true,
      keywords: 'ساعت، چرم، هدیه',
    },
  });
  assert.equal(meta?.title, 'عنوان سئو اختصاصی');
  assert.equal(meta?.description, 'توضیحات متا برای موتورهای جستجو');
  assert.equal(meta?.image?.src, '/api/media/file/og.jpg');
  assert.equal(meta?.noIndex, true);
  assert.deepEqual(meta?.keywords, ['ساعت', 'چرم', 'هدیه']);
});

test('buildRootSiteMetadata emits canonical, OpenGraph, Twitter card, and suspended noindex', () => {
  const activeSite = makeSite();
  const meta = buildRootSiteMetadata(activeSite, 'https://store.example.ir');
  assert.equal(meta.metadataBase?.toString(), 'https://store.example.ir/');
  assert.equal(meta.alternates?.canonical, 'https://store.example.ir/');
  assert.equal((meta.twitter as { card?: string })?.card, 'summary_large_image');
  assert.equal((meta.openGraph as { locale?: string })?.locale, 'fa_IR');
  assert.equal((meta.robots as { index?: boolean })?.index, true);

  const suspendedSite = makeSite({ status: 'suspended' });
  const suspendedMeta = buildRootSiteMetadata(suspendedSite, 'https://store.example.ir');
  assert.equal((suspendedMeta.robots as { index?: boolean })?.index, false);
});

test('buildProductMetadata and buildProductJsonLd produce complete e-commerce SEO output', () => {
  const site = makeSite();
  const raw = serializeMockProduct(RAW_PRODUCTS[0], 'fa') as unknown as Record<string, unknown>;
  const product = adaptProduct(
    {
      ...raw,
      meta: {
        title: 'خرید ساعت کلاسیک اورجینال',
        description: 'بررسی مشخصات و خرید ساعت مچی کلاسیک با ضمانت اصالت.',
      },
    },
    { currency: 'IRT' },
  );

  const meta = buildProductMetadata({
    site,
    origin: 'https://store.example.ir',
    product,
    slug: product.slug,
  });
  assert.equal(meta.title, 'خرید ساعت کلاسیک اورجینال');
  assert.match(String(meta.alternates?.canonical), /^https:\/\/store\.example\.ir\/products\//);
  assert.equal((meta.twitter as { card?: string })?.card, 'summary_large_image');

  const ld = buildProductJsonLd(product, site, 'https://store.example.ir');
  assert.equal(ld['@type'], 'Product');
  assert.equal(ld.offers.priceCurrency, 'IRR');
  assert.equal(ld.offers.price, String(product.price * 10));
  assert.equal(ld.offers.availability, 'https://schema.org/InStock');
  assert.equal(ld.brand?.name, product.brand);

  const privateMeta = buildPrivateRouteMetadata({
    site,
    origin: 'https://store.example.ir',
    pathname: '/cart',
    title: 'سبد خرید',
    description: 'سبد خرید شما',
  });
  assert.equal((privateMeta.robots as { index?: boolean })?.index, false);
});

test('Store, WebSite SearchAction, BreadcrumbList, and FAQPage JSON-LD builders are valid', () => {
  const site = makeSite();
  const storeLd = buildStoreOrganizationJsonLd(site, 'https://store.example.ir');
  assert.equal(storeLd['@type'], 'Store');
  assert.equal(storeLd.currenciesAccepted, 'IRR');

  const webSiteLd = buildWebSiteJsonLd(site, 'https://store.example.ir');
  assert.equal(webSiteLd['@type'], 'WebSite');
  assert.equal(
    webSiteLd.potentialAction.target.urlTemplate,
    'https://store.example.ir/shop?q={search_term_string}',
  );

  const crumbLd = buildBreadcrumbJsonLd(
    [
      { name: 'خانه', path: '/' },
      { name: 'فروشگاه', path: '/shop' },
    ],
    'https://store.example.ir',
  );
  assert.equal(crumbLd.itemListElement.length, 2);
  assert.equal(crumbLd.itemListElement[1].position, 2);
  assert.equal(crumbLd.itemListElement[1].item, 'https://store.example.ir/shop');

  const faqLd = buildFaqJsonLd([
    {
      id: 'faq-1',
      type: 'faq',
      heading: 'سوالات متداول',
      items: [{ question: 'آیا کالا اصل است؟', answerHtml: '<p>بله، با ضمانت اصالت.</p>' }],
    },
  ]);
  assert.equal(faqLd?.['@type'], 'FAQPage');
  assert.equal(faqLd?.mainEntity[0].acceptedAnswer.text, 'بله، با ضمانت اصالت.');
});
