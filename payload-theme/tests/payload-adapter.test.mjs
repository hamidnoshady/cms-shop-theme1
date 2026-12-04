/**
 * Unit tests for the live Payload CMS (`hamidnoshady/eshobe-cms`) adapter,
 * block renderers, and core helpers.
 *
 * Run with:
 *   node --test payload-theme/tests/*.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  adaptLayout,
  adaptProduct,
  adaptSite,
  adaptTheme,
  isPayloadDescriptor,
  mediaSrc,
  payloadRequest,
  reset,
  richTextToHtml,
  unsupportedBlocks,
} from '../core/payload-adapter.js';
import { renderBlocks } from '../core/blocks.js';
import { buildThemeCssString, dirFor, formatPrice } from '../core/theme.js';

const DESCRIPTOR = {
  availableLocales: ['fa', 'en'],
  blocks: [
    'content',
    'productGrid',
    'features',
    'cta',
    'faq',
    'testimonials',
    'pricing',
    'team',
    'gallery',
    'logos',
    'mediaBlock',
    'contact',
    'formBlock',
    'archive',
  ],
  contractVersion: 1,
  defaultLocale: 'fa',
  domain: 'shop.localhost',
  media: { basePath: '/api/media/file', origin: 'http://shop.localhost:3000' },
  name: 'فروشگاه پارسه',
  store: { currency: 'IRT', paymentProvider: 'bank' },
  theme: {
    accent: '#b45309',
    background: '#ffffff',
    foreground: '#0a0a0a',
    lineHeight: 1.8,
    primary: '#166534',
    radius: 'md',
  },
  type: 'store',
};

const richText = (children) => ({ root: { type: 'root', direction: 'rtl', children } });
const paragraph = (text) => ({ type: 'paragraph', direction: 'rtl', children: [{ type: 'text', text, format: 0 }] });

test('a live CMS descriptor is told apart from the legacy mock contract', () => {
  assert.equal(isPayloadDescriptor(DESCRIPTOR), true);
  assert.equal(isPayloadDescriptor({ blocks: [{ type: 'hero' }], store: {} }), false);
  assert.equal(isPayloadDescriptor(null), false);
});

test('design tokens map onto the theme token names without emitting undefined values', () => {
  const theme = adaptTheme(DESCRIPTOR.theme);
  assert.equal(theme.colors.primary, '#166534');
  assert.equal(theme.colors.accent, '#b45309');
  assert.equal(theme.colors.text, '#0a0a0a');
  assert.equal(theme.font.lineHeightBody, 1.8);
  assert.equal(theme.layout.globalRadius, 16);
  assert.match(theme.colors.accentDark, /^#[0-9a-f]{6}$/);
  assert.notEqual(theme.colors.accentDark, theme.colors.accent);

  const css = buildThemeCssString(theme);
  assert.equal(css.includes('undefined'), false);
  assert.match(css, /--wm-color-primary:#166534;/);
});

test('formatPrice never converts amounts and dirFor picks RTL/LTR accurately', () => {
  const formatted = formatPrice(198000, 'IRT', 'fa');
  assert.match(formatted, /۱۹۸٬۰۰۰/);
  assert.match(formatted, /تومان/);
  assert.equal(dirFor('fa'), 'rtl');
  assert.equal(dirFor('en'), 'ltr');
});

test('a product keeps its price untouched and adapts gallery, brand, category, and specs', () => {
  const product = adaptProduct(
    {
      id: 'c10c1ab7-990d-4f39-a6c8-6eb112c9f8ef',
      title: 'زعفران سرگل',
      slug: 'زعفران-سرگل',
      summary: 'بستهٔ ۴ گرمی.',
      price: 198000,
      compareAtPrice: 260000,
      trackInventory: false,
      image: { url: '/api/media/file/saffron.png', alt: 'زعفران' },
      gallery: [{ image: { url: '/api/media/file/saffron-2.png' } }],
      brand: { title: 'مزرعه پارسه' },
      category: { title: 'خوراکی' },
      specs: [{ label: 'وزن', value: '۴ گرم' }],
    },
    DESCRIPTOR,
  );
  assert.equal(product.price, 198000);
  assert.equal(product.compareAtPrice, 260000);
  assert.equal(product.currency, 'IRT');
  assert.equal(product.url, '/products/زعفران-سرگل');
  assert.equal(product.inStock, true);
  assert.equal(product.badge, 'تخفیف ویژه');
  assert.equal(product.brand, 'مزرعه پارسه');
  assert.equal(product.category, 'خوراکی');
  assert.equal(product.gallery.length, 1);
  assert.equal(product.gallery[0].src, 'http://shop.localhost:3000/api/media/file/saffron-2.png');
  assert.deepEqual(product.specs, [{ label: 'وزن', value: '۴ گرم' }]);
});

test('inventory decides stock only when the row tracks it', () => {
  const base = { id: 'x', title: 'کالا', slug: 'kala', price: 1000 };
  assert.equal(adaptProduct({ ...base, trackInventory: true, inventory: 0 }, DESCRIPTOR).inStock, false);
  assert.equal(adaptProduct({ ...base, trackInventory: true, inventory: 3 }, DESCRIPTOR).inStock, true);
  assert.equal(adaptProduct({ ...base, trackInventory: false, inventory: 0 }, DESCRIPTOR).inStock, true);
});

test('a relative upload URL is resolved against the descriptor media origin', () => {
  assert.equal(
    mediaSrc({ url: '/api/media/file/saffron.png' }, DESCRIPTOR),
    'http://shop.localhost:3000/api/media/file/saffron.png',
  );
  assert.equal(mediaSrc({ url: 'https://cdn.example/x.png' }, DESCRIPTOR), 'https://cdn.example/x.png');
  assert.equal(mediaSrc(null, DESCRIPTOR), '');
});

test('lexical rich text renders headings, inline marks, links, and escapes unsafe markup', () => {
  const html = richTextToHtml(
    richText([
      { type: 'heading', tag: 'h2', children: [{ type: 'text', text: 'عنوان', format: 0 }] },
      paragraph('متن ساده'),
      { type: 'paragraph', children: [{ type: 'text', text: 'پررنگ', format: 1 }] },
      {
        type: 'link',
        fields: { url: '/products/x', newTab: false },
        children: [{ type: 'text', text: 'پیوند', format: 0 }],
      },
    ]),
  );
  assert.match(html, /<h2>عنوان<\/h2>/);
  assert.match(html, /<p>متن ساده<\/p>/);
  assert.match(html, /<strong>پررنگ<\/strong>/);
  assert.match(html, /<a href="\/products\/x">پیوند<\/a>/);

  const safe = richTextToHtml(richText([paragraph('<img src=x onerror=alert(1)>')]));
  assert.equal(safe.includes('<img'), false);
  assert.match(safe, /&lt;img/);
});

test('adaptLayout maps all 14+ eshobe-cms blocks and renders valid HTML without crashes', () => {
  const page = {
    title: 'صفحه جامع',
    hero: {
      type: 'highImpact',
      richText: richText([
        { type: 'heading', tag: 'h1', children: [{ type: 'text', text: 'تیتر اصلی', format: 0 }] },
        paragraph('زیرعنوان فروشگاه پارسه'),
      ]),
      links: [{ link: { type: 'custom', label: 'مشاهده', url: '#/p/products' } }],
      media: { url: '/api/media/file/hero.png' },
    },
    layout: [
      { id: 'b1', blockType: 'content', columns: [{ size: 'half', richText: richText([paragraph('ستون اول')]) }, { size: 'half', richText: richText([paragraph('ستون دوم')]) }] },
      { id: 'b2', blockType: 'productGrid', populateBy: 'selection', limit: 4, products: [{ id: 'p1' }, 'p2'] },
      { id: 'b3', blockType: 'features', heading: 'ویژگی‌ها', items: [{ title: 'ارسال سریع', description: 'همان روز کاری.' }] },
      { id: 'b4', blockType: 'cta', heading: 'سفارش سازمانی', description: 'تخفیف عمده', links: [{ link: { type: 'custom', label: 'تماس', url: '#/p/contact' } }] },
      { id: 'b5', blockType: 'faq', heading: 'سوالات', items: [{ question: 'ارسال چقدر است؟', answer: richText([paragraph('یک روز کاری')]) }] },
      { id: 'b6', blockType: 'testimonials', heading: 'نظرات', items: [{ quote: 'عالی بود', author: 'نیما', role: 'تهران', rating: 5 }] },
      { id: 'b7', blockType: 'pricing', heading: 'تعرفه', tiers: [{ name: 'پایه', price: 1450000, period: 'ماه', features: ['پشتیبانی'] }] },
      { id: 'b8', blockType: 'team', heading: 'تیم', members: [{ name: 'مریم', role: 'مدیر' }] },
      { id: 'b9', blockType: 'gallery', heading: 'گالری', images: [{ image: { url: '/api/media/file/g1.png' }, caption: 'تصویر ۱' }] },
      { id: 'b10', blockType: 'logos', heading: 'برندها', items: [{ name: 'پارسه' }] },
      { id: 'b11', blockType: 'mediaBlock', media: { url: '/api/media/file/banner.png' }, caption: 'توضیح تصویر' },
      { id: 'b12', blockType: 'contact', heading: 'تماس', phone: '021-1234', email: 'a@b.ir' },
      {
        id: 'b13',
        blockType: 'formBlock',
        form: { id: 'f1', title: 'فرم تماس', fields: [{ name: 'name', label: 'نام', blockType: 'text', required: true }] },
      },
      {
        id: 'b14',
        blockType: 'archive',
        relationTo: 'posts',
        heading: 'بلاگ',
        populatedDocs: [{ value: { id: 'post1', title: 'راهنمای خرید چرم', slug: 'leather-guide', summary: 'نکات نگهداری' } }],
      },
    ],
  };

  const blocks = adaptLayout(page, DESCRIPTOR);
  assert.deepEqual(
    blocks.map((b) => b.type),
    [
      'hero',
      'richText',
      'productGrid',
      'trust',
      'cta',
      'faq',
      'testimonials',
      'pricing',
      'team',
      'gallery',
      'logos',
      'mediaBlock',
      'contact',
      'formBlock',
      'archive',
    ],
  );
  assert.deepEqual(blocks[2].products, ['p1', 'p2']);
  assert.equal(unsupportedBlocks.length, 0);

  const html = renderBlocks({
    site: { host: 'shop.localhost', base: '', store: { currency: 'IRT', name: 'فروشگاه پارسه' }, blocks },
    locale: 'fa',
  });
  assert.match(html, /تیتر اصلی/);
  assert.match(html, /wm-cms-faq__item/);
  assert.match(html, /wm-cms-testimonial/);
  assert.match(html, /wm-cms-pricing__card/);
  assert.match(html, /wm-cms-team__card/);
  assert.match(html, /wm-cms-gallery__item/);
  assert.match(html, /wm-cms-logos__item/);
  assert.match(html, /wm-cms-media__figure/);
  assert.match(html, /wm-cms-contact__card/);
  assert.match(html, /data-cms-form="f1"/);
  assert.match(html, /راهنمای خرید چرم/);
});

test('unknown future block types are dropped cleanly and recorded in unsupportedBlocks', () => {
  const blocks = adaptLayout({ layout: [{ id: 'x', blockType: 'unknownFutureWidget' }] }, DESCRIPTOR);
  assert.deepEqual(blocks, []);
  assert.deepEqual(unsupportedBlocks, ['unknownFutureWidget']);
});

test('payloadRequest translates checkout confirmationUrl and product search queries', async () => {
  reset();
  const seen = [];
  const fakeFetch = async (url, opts) => {
    seen.push({ url, method: opts?.method || 'GET' });
    if (url.startsWith('/api/pages')) {
      return new Response(JSON.stringify({ docs: [{ slug: 'home', title: 'خانه', layout: [] }] }));
    }
    if (url.startsWith('/api/products')) {
      return new Response(
        JSON.stringify({
          docs: [{ id: 'p-1', title: 'زعفران', slug: 'saffron', price: 198000 }],
          totalDocs: 1,
        }),
      );
    }
    if (url.startsWith('/api/checkout')) {
      return new Response(
        JSON.stringify({ orderId: 'ORD1', redirectUrl: null, confirmationUrl: '/checkout/ORD1?r=abc' }),
        { status: 201 },
      );
    }
    return new Response('{}', { status: 404 });
  };

  await adaptSite(DESCRIPTOR, { host: 'shop.localhost', base: 'http://shop.localhost:3000', fetchApi: fakeFetch });

  const prodRes = await payloadRequest('/api/products?search=%D8%B2%D8%B9%D9%81%D8%B1%D8%A7%D9%86&limit=8', {
    host: 'shop.localhost',
    base: 'http://shop.localhost:3000',
  }, { fetchApi: fakeFetch });
  const prodJson = await prodRes.json();
  assert.equal(prodJson.products.length, 1);
  assert.equal(prodJson.products[0].price, 198000);

  const chkRes = await payloadRequest(
    '/api/checkout',
    { method: 'POST', host: 'shop.localhost', base: 'http://shop.localhost:3000', body: { product: 'p-1', name: 'علی', phone: '09120000000' } },
    { fetchApi: fakeFetch },
  );
  const chkJson = await chkRes.json();
  assert.equal(chkJson.redirectUrl, 'http://shop.localhost:3000/checkout/ORD1?r=abc');
  reset();
});
