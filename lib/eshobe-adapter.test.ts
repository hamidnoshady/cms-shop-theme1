import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptLayout,
  adaptProduct,
  buildProductSearchParams,
  dirFor,
  formatPrice,
  isLiveDescriptor,
  lexicalToHtml,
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
