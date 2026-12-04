/**
 * Eshobe Payload CMS Storefront — dev server, eshobe-cms mock API & live proxy.
 *
 * Modes:
 *   1. Live proxy mode (ESHOBE_CMS_URL set):
 *      Forwards /api/* and /checkout/* directly to a running hamidnoshady/eshobe-cms
 *      instance with the configured ESHOBE_CMS_HOST Host header (solving browser
 *      forbidden-Host and CORS limitations).
 *   2. Built-in eshobe-cms Payload 3 mock mode (default when ESHOBE_CMS_URL is unset):
 *      Implements the real eshobe-cms REST contract so core/payload-adapter.js runs
 *      end-to-end:
 *        GET  /api/site              -> bootstrap descriptor (contractVersion: 1)
 *        GET  /api/pages             -> { docs, totalDocs } with all 14+ CMS blocks
 *        GET  /api/products          -> { docs, totalDocs } with Payload where[...] filters
 *        POST /api/checkout          -> { orderId, redirectUrl: null, confirmationUrl }
 *        GET  /checkout/:id          -> signed order receipt page
 *        POST /api/form-submissions  -> Payload Form Builder submission
 */

import http from 'node:http';
import crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

const UPSTREAM_CMS_URL = (process.env.ESHOBE_CMS_URL || '').trim().replace(/\/+$/, '');
const UPSTREAM_CMS_HOST = (process.env.ESHOBE_CMS_HOST || '').trim();

/* ------------------------------------------------------------------ *
 * Deterministic visual assets (clean, warm editorial product cards)
 * ------------------------------------------------------------------ */

function productSvg(title, subtitle, bg, accent) {
  const safeTitle = String(title).replace(/[<>&'"]/g, '').slice(0, 22);
  const safeSub = String(subtitle || '').replace(/[<>&'"]/g, '').slice(0, 24);
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='720' height='720' viewBox='0 0 720 720'>` +
    `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>` +
    `<stop offset='0%' stop-color='${bg}'/><stop offset='100%' stop-color='#EFECE6'/>` +
    `</linearGradient></defs>` +
    `<rect width='720' height='720' fill='url(#g)'/>` +
    `<circle cx='360' cy='310' r='178' fill='${accent}' fill-opacity='0.10'/>` +
    `<circle cx='360' cy='310' r='122' fill='none' stroke='${accent}' stroke-opacity='0.34' stroke-width='2.5'/>` +
    `<rect x='275' y='225' width='170' height='170' rx='36' fill='#FFFFFF' fill-opacity='0.78' stroke='${accent}' stroke-opacity='0.28' stroke-width='2'/>` +
    `<circle cx='360' cy='310' r='34' fill='${accent}' fill-opacity='0.25'/>` +
    `<text x='360' y='548' font-family='Vazirmatn, system-ui, sans-serif' font-weight='700' font-size='32' fill='#111827' text-anchor='middle'>${safeTitle}</text>` +
    `<text x='360' y='592' font-family='Vazirmatn, system-ui, sans-serif' font-size='21' fill='#6B7280' text-anchor='middle'>${safeSub}</text>` +
    `</svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

function heroSvg(title, accent = '#C89B3C') {
  const safeTitle = String(title).replace(/[<>&'"]/g, '').slice(0, 28);
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='960' height='720' viewBox='0 0 960 720'>` +
    `<defs><linearGradient id='hg' x1='0' y1='0' x2='1' y2='1'>` +
    `<stop offset='0%' stop-color='#F7F4EE'/><stop offset='100%' stop-color='#EAE3D5'/>` +
    `</linearGradient></defs>` +
    `<rect width='960' height='720' rx='36' fill='url(#hg)'/>` +
    `<circle cx='720' cy='180' r='220' fill='${accent}' fill-opacity='0.14'/>` +
    `<circle cx='240' cy='560' r='180' fill='#111827' fill-opacity='0.06'/>` +
    `<rect x='140' y='130' width='680' height='460' rx='32' fill='#FFFFFF' fill-opacity='0.82' stroke='#E5E0D8' stroke-width='2'/>` +
    `<rect x='210' y='200' width='240' height='320' rx='24' fill='#F6F5F2' stroke='${accent}' stroke-opacity='0.35' stroke-width='2'/>` +
    `<rect x='485' y='200' width='265' height='148' rx='22' fill='${accent}' fill-opacity='0.14'/>` +
    `<rect x='485' y='372' width='265' height='148' rx='22' fill='#111827' fill-opacity='0.07'/>` +
    `<text x='480' y='645' font-family='Vazirmatn, system-ui, sans-serif' font-weight='800' font-size='28' fill='#111827' text-anchor='middle'>${safeTitle}</text>` +
    `</svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

/* ------------------------------------------------------------------ *
 * Lexical rich-text builders
 * ------------------------------------------------------------------ */

const lexRoot = (children, direction = 'rtl') => ({ root: { type: 'root', direction, children } });
const lexP = (text, direction = 'rtl') => ({
  type: 'paragraph',
  direction,
  children: [{ type: 'text', text, format: 0 }],
});
const lexH = (tag, text, direction = 'rtl') => ({
  type: 'heading',
  tag,
  direction,
  children: [{ type: 'text', text, format: 0 }],
});

/* ------------------------------------------------------------------ *
 * Seeded eshobe-cms Payload 3 fixtures (fa + en)
 * ------------------------------------------------------------------ */

const SUPPORTED_BLOCKS = [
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
];

function getDescriptor(locale = 'fa') {
  const isEn = /^en/i.test(locale);
  return {
    contractVersion: 1,
    name: isEn ? 'Parseh Store' : 'فروشگاه پارسه',
    description: isEn
      ? 'Curated Persian craft & lifestyle storefront powered by Eshobe CMS.'
      : 'فروشگاه تخصصی کالاهای دست‌ساز و منتخب با ضمانت اصالت کالا و ارسال سریع.',
    domain: 'shop.localhost',
    type: 'store',
    status: 'active',
    availableLocales: ['fa', 'en'],
    defaultLocale: 'fa',
    blocks: SUPPORTED_BLOCKS,
    topbar: isEn
      ? ['Authenticity Guarantee', 'Same-Day Dispatch', 'Secure Bank Payment', 'Pre-Purchase Support']
      : ['ضمانت اصالت کالا', 'ارسال سریع همان روز', 'پرداخت امن', 'پشتیبانی قبل از خرید'],
    store: {
      currency: 'IRT',
      paymentProvider: 'bank',
    },
    theme: {
      primary: '#111827',
      accent: '#C89B3C',
      background: '#F6F5F2',
      foreground: '#1F2937',
      surface: '#FFFFFF',
      border: '#E5E0D8',
      lineHeight: 1.9,
      radius: 'lg',
    },
    media: {
      basePath: '/api/media/file',
      origin: '',
    },
  };
}

const RAW_PRODUCTS = [
  {
    id: 'c10c1ab7-990d-4f39-a6c8-6eb112c9f8ef',
    slug: 'زعفران-سرگل',
    sku: 'ESH-01',
    price: 398000,
    compareAtPrice: 460000,
    trackInventory: true,
    inventory: 18,
    collection: 'recommended',
    bg: '#FBF7EE',
    accent: '#B45309',
    fa: {
      title: 'زعفران سرگل ممتاز قائنات',
      summary: 'بستهٔ ۴ گرمی در ظرف خاتم، برداشت تازهٔ پاییزی با عطر و رنگ‌دهی بالا.',
      brand: 'مزرعه پارسه',
      category: 'خوراکی و اصیل',
      guarantee: 'ضمانت خلوص آزمایشگاهی',
      specs: [
        { label: 'وزن خالص', value: '۴ گرم' },
        { label: 'منطقه برداشت', value: 'قائنات، خراسان جنوبی' },
        { label: 'نوع بسته‌بندی', value: 'ظرف فلزی ضد رطوبت' },
      ],
    },
    en: {
      title: 'Ghaenat Premium Sargol Saffron',
      summary: '4g harvest pack in sealed collector tin with intense aroma and color.',
      brand: 'Parseh Harvest',
      category: 'Artisan Pantry',
      guarantee: 'Lab-verified purity',
      specs: [
        { label: 'Net Weight', value: '4 grams' },
        { label: 'Origin', value: 'Ghaenat, South Khorasan' },
        { label: 'Packaging', value: 'Airtight metal tin' },
      ],
    },
  },
  {
    id: 'a41e82c1-74ab-4c11-9431-51a2e45f1002',
    slug: 'کیف-چرم-دستدوز',
    sku: 'ESH-02',
    price: 2450000,
    compareAtPrice: 2890000,
    trackInventory: true,
    inventory: 9,
    collection: 'recommended',
    bg: '#F6F3EC',
    accent: '#9F7425',
    fa: {
      title: 'کیف دوشی چرم طبیعی دست‌دوز',
      summary: 'چرم گاوی دباغی گیاهی با یراق برنجی مات و دوخت دستی دو سوزنه.',
      brand: 'چرم تبریز',
      category: 'کیف و اکسسوری',
      guarantee: '۱۸ ماه گارانتی دوخت و چرم',
      specs: [
        { label: 'جنس', value: 'چرم طبیعی گاوی' },
        { label: 'رنگ‌بندی', value: 'عسلی، مشکی، سرمه‌ای' },
        { label: 'ابعاد', value: '۲۸ × ۲۱ × ۹ سانتی‌متر' },
      ],
    },
    en: {
      title: 'Hand-Stitched Full-Grain Leather Bag',
      summary: 'Vegetable-tanned leather messenger bag with brushed brass hardware.',
      brand: 'Tabriz Leather Co.',
      category: 'Bags & Accessories',
      guarantee: '18-month craftsmanship warranty',
      specs: [
        { label: 'Material', value: 'Full-grain leather' },
        { label: 'Colors', value: 'Cognac, Black, Navy' },
        { label: 'Dimensions', value: '28 × 21 × 9 cm' },
      ],
    },
  },
  {
    id: 'b22f93d2-85bc-4d22-8542-62b3f56a2003',
    slug: 'ساعت-مچی-کلاسیک',
    sku: 'ESH-03',
    price: 4280000,
    compareAtPrice: null,
    trackInventory: false,
    inventory: 0,
    collection: 'bestsellers',
    bg: '#F3F4F6',
    accent: '#1F2937',
    fa: {
      title: 'ساعت مچی کلاسیک بند چرمی',
      summary: 'صفحه مینیمال عاجی با شیشه یاقوت ضدخش و موتور دقیق ژاپنی.',
      brand: 'کلاسیک استودیو',
      category: 'ساعت و زیورآلات',
      guarantee: '۲۴ ماه گارانتی موتور',
      specs: [
        { label: 'قطر قاب', value: '۴۰ میلی‌متر' },
        { label: 'مقاومت در برابر آب', value: '۵ ATM' },
        { label: 'جنس بند', value: 'چرم طبیعی دست‌دوز' },
      ],
    },
    en: {
      title: 'Classic Dress Watch with Leather Strap',
      summary: 'Minimal ivory dial with sapphire crystal and precision movement.',
      brand: 'Classic Studio',
      category: 'Watches',
      guarantee: '24-month movement warranty',
      specs: [
        { label: 'Case Diameter', value: '40 mm' },
        { label: 'Water Resistance', value: '5 ATM' },
        { label: 'Strap', value: 'Hand-stitched leather' },
      ],
    },
  },
  {
    id: 'd33a04e3-96cd-4e33-7653-73c4a67b3004',
    slug: 'عطر-ادکلن-چوبی',
    sku: 'ESH-04',
    price: 3120000,
    compareAtPrice: 3500000,
    trackInventory: true,
    inventory: 12,
    collection: 'recommended',
    bg: '#F8F3EC',
    accent: '#C89B3C',
    fa: {
      title: 'ادوپرفیوم زعفران و چوب صندل',
      summary: 'رایحه گرم و ماندگار با نت آغازین زعفران، هل سبز و پایه چوب صندل.',
      brand: 'عطرستان پارسه',
      category: 'عطر و ادکلن',
      guarantee: 'تضمین اصالت و پلمپ شرکتی',
      specs: [
        { label: 'حجم', value: '۱۰۰ میلی‌لیتر' },
        { label: 'غلظت', value: 'Eau de Parfum' },
        { label: 'طبع', value: 'گرم و تند' },
      ],
    },
    en: {
      title: 'Saffron & Sandalwood Eau de Parfum',
      summary: 'Warm signature scent blending saffron threads, cardamom, and sandalwood.',
      brand: 'Parseh Parfums',
      category: 'Fragrance',
      guarantee: 'Sealed authentic bottle',
      specs: [
        { label: 'Volume', value: '100 ml' },
        { label: 'Concentration', value: 'Eau de Parfum' },
        { label: 'Profile', value: 'Warm & Spicy' },
      ],
    },
  },
  {
    id: 'e44b15f4-07de-4f44-6764-84d5b78c4005',
    slug: 'چای-بهاره-لاهیجان',
    sku: 'ESH-05',
    price: 285000,
    compareAtPrice: null,
    trackInventory: true,
    inventory: 34,
    collection: 'bestsellers',
    bg: '#F2F6F1',
    accent: '#166534',
    fa: {
      title: 'چای سرگل بهاره ارگانیک لاهیجان',
      summary: 'چین اول اردیبهشت بدون اسانس و رنگ افزوده، با طعم گس و طبیعی.',
      brand: 'باغستان گیلان',
      category: 'خوراکی و اصیل',
      guarantee: 'برداشت مستقیم از باغ',
      specs: [
        { label: 'وزن', value: '۵۰۰ گرم' },
        { label: 'چین برداشت', value: 'چین اول بهاره' },
        { label: 'زمان دم‌کشیدن', value: '۱۲ تا ۱۵ دقیقه' },
      ],
    },
    en: {
      title: 'Organic First-Flush Lahijan Tea',
      summary: 'Pure spring harvest loose-leaf black tea with zero artificial aromas.',
      brand: 'Gilan Tea Gardens',
      category: 'Artisan Pantry',
      guarantee: 'Direct estate harvest',
      specs: [
        { label: 'Net Weight', value: '500 grams' },
        { label: 'Harvest', value: 'Spring first flush' },
        { label: 'Steep Time', value: '12–15 minutes' },
      ],
    },
  },
  {
    id: 'f55c2605-18ef-4055-5875-95e6c89d5006',
    slug: 'کوله-پشتی-شهری',
    sku: 'ESH-06',
    price: 1680000,
    compareAtPrice: 1950000,
    trackInventory: true,
    inventory: 6,
    collection: 'bestsellers',
    bg: '#F4F5F7',
    accent: '#374151',
    fa: {
      title: 'کوله‌پشتی ضدآب روزمره و لپ‌تاپ',
      summary: 'پارچه برزنت موم‌دوزی شده، محفظه ضربه‌گیر لپ‌تاپ تا ۱۶ اینچ.',
      brand: 'استودیو سفر',
      category: 'کیف و اکسسوری',
      guarantee: '۱۲ ماه گارانتی زیپ و دوخت',
      specs: [
        { label: 'ظرفیت', value: '۲۲ لیتر' },
        { label: 'محفظه لپ‌تاپ', value: 'تا ۱۶ اینچ' },
        { label: 'ضدآب', value: 'مقاوم در برابر باران' },
      ],
    },
    en: {
      title: 'Weatherproof Everyday Laptop Backpack',
      summary: 'Waxed canvas commuter pack with padded 16-inch laptop compartment.',
      brand: 'Travel Studio',
      category: 'Bags & Accessories',
      guarantee: '12-month zipper & stitch warranty',
      specs: [
        { label: 'Capacity', value: '22 L' },
        { label: 'Laptop Sleeve', value: 'Up to 16 inch' },
        { label: 'Water Resistance', value: 'Rain-resistant waxed canvas' },
      ],
    },
  },
  {
    id: 'a66d3716-29f0-4166-4986-06f7d9ae6007',
    slug: 'دستبند-نقره-دستساز',
    sku: 'ESH-07',
    price: 1450000,
    compareAtPrice: null,
    trackInventory: true,
    inventory: 0,
    collection: 'bestsellers',
    bg: '#F7F5F2',
    accent: '#6B7280',
    fa: {
      title: 'دستبند نقره ۹۲۵ بافت دست‌ساز',
      summary: 'طراحی مینیمال با آبکاری رودیوم ضد حساسیت و جعبه هدیه مخمل.',
      brand: 'گالری زرین',
      category: 'ساعت و زیورآلات',
      guarantee: 'ضمانت عیار ۹۲۵',
      specs: [
        { label: 'عیار', value: 'نقره ۹۲۵ استرلینگ' },
        { label: 'وزن تقریبی', value: '۱۴ گرم' },
      ],
    },
    en: {
      title: 'Handwoven 925 Sterling Silver Bracelet',
      summary: 'Minimal rhodium-plated sterling silver cuff in velvet gift box.',
      brand: 'Zarrin Gallery',
      category: 'Watches',
      guarantee: 'Certified 925 silver',
      specs: [
        { label: 'Purity', value: '925 Sterling Silver' },
        { label: 'Approx Weight', value: '14 g' },
      ],
    },
  },
  {
    id: 'b77e4827-3a01-4277-3a97-1708ea0f7008',
    slug: 'ست-هدیه-لوکس',
    sku: 'ESH-08',
    price: 2150000,
    compareAtPrice: 2490000,
    trackInventory: true,
    inventory: 14,
    collection: 'recommended',
    bg: '#FAF6EE',
    accent: '#C89B3C',
    fa: {
      title: 'پک هدیه سازمانی زعفران و چای اصیل',
      summary: 'جعبه چوبی دست‌ساز شامل زعفران سرگل، چای بهاره و قاشق برنجی.',
      brand: 'مزرعه پارسه',
      category: 'پک هدیه',
      guarantee: 'بسته‌بندی اختصاصی هدیه',
      specs: [
        { label: 'محتویات', value: 'زعفران ۴ گرم + چای ۲۵۰ گرم + قاشق برنجی' },
        { label: 'جعبه', value: 'چوب گردو با قفل فلزی' },
      ],
    },
    en: {
      title: 'Signature Saffron & Tea Executive Gift Box',
      summary: 'Handcrafted walnut box pairing premium saffron, spring tea, and brass scoop.',
      brand: 'Parseh Harvest',
      category: 'Gift Sets',
      guarantee: 'Presentation gift box included',
      specs: [
        { label: 'Includes', value: '4g saffron + 250g tea + brass scoop' },
        { label: 'Box', value: 'Walnut wood with brass clasp' },
      ],
    },
  },
];

function serializeProductDoc(raw, locale = 'fa') {
  const isEn = /^en/i.test(locale);
  const loc = isEn ? raw.en : raw.fa;
  const imgSrc = productSvg(loc.title, loc.brand, raw.bg, raw.accent);
  const altImg = productSvg(loc.title, loc.category, '#EFECE6', raw.accent);
  return {
    id: raw.id,
    title: loc.title,
    slug: raw.slug,
    summary: loc.summary,
    price: raw.price,
    compareAtPrice: raw.compareAtPrice,
    sku: raw.sku,
    guarantee: loc.guarantee,
    brand: { title: loc.brand },
    category: { title: loc.category },
    trackInventory: raw.trackInventory,
    inventory: raw.inventory,
    collection: raw.collection,
    image: { url: imgSrc, alt: loc.title },
    gallery: [{ image: { url: altImg, alt: loc.title } }],
    specs: loc.specs,
    publishedAt: '2026-09-12T10:00:00.000Z',
    createdAt: '2026-09-12T10:00:00.000Z',
    _status: 'published',
  };
}

function getPages(locale = 'fa') {
  const isEn = /^en/i.test(locale);
  const dir = isEn ? 'ltr' : 'rtl';
  return [
    {
      id: 'page-home',
      slug: 'home',
      title: isEn ? 'Home' : 'خانه',
      hero: {
        type: 'highImpact',
        eyebrow: isEn ? 'Powered by Eshobe CMS' : 'فروشگاه متصل به Eshobe CMS',
        richText: lexRoot(
          [
            lexH('h1', isEn ? 'Curated Persian Craft, Delivered With Care' : 'کالاهای اصیل و دست‌ساز با تجربه خرید مدرن', dir),
            lexP(
              isEn
                ? 'Explore hand-selected saffron, vegetable-tanned leather goods, and gift boxes—managed directly from Payload CMS.'
                : 'مجموعه‌ای منتخب از محصولات چرم دست‌دوز، زعفران ممتاز و هدایای اصیل؛ مدیریت‌شده یکپارچه با Payload CMS.',
              dir,
            ),
          ],
          dir,
        ),
        media: { url: heroSvg(isEn ? 'Parseh Curated Collection' : 'مجموعه منتخب فروشگاه پارسه'), alt: isEn ? 'Featured collection' : 'مجموعه منتخب' },
        links: [
          { link: { type: 'custom', label: isEn ? 'Browse Catalogue' : 'مشاهده فروشگاه', url: '#/p/products' } },
          { link: { type: 'custom', label: isEn ? 'About Us' : 'داستان ما', url: '#/p/about' } },
        ],
      },
      layout: [
        {
          id: 'blk-rec',
          blockType: 'productGrid',
          heading: isEn ? 'Featured Picks' : 'پیشنهاد ویژه فروشگاه',
          intro: isEn ? 'Hand-picked products with special seasonal pricing.' : 'محصولات منتخب با تخفیف ویژه و ارسال همان روز.',
          populateBy: 'selection',
          limit: 4,
          products: RAW_PRODUCTS.filter((p) => p.collection === 'recommended').map((p) => ({ id: p.id })),
          viewAllUrl: '#/p/products',
        },
        {
          id: 'blk-features',
          blockType: 'features',
          heading: isEn ? 'Why Shop With Us' : 'چرا خرید از فروشگاه پارسه؟',
          intro: isEn ? 'Direct sourcing, transparent pricing, and reliable support.' : 'ضمانت اصالت و تجربه خرید شفاف در تمام مراحل سفارش.',
          items: isEn
            ? [
                { title: 'Verified Authenticity', description: 'Every item is sourced directly from certified workshops.' },
                { title: 'Fast Dispatch', description: 'Same-day processing and tracked nationwide shipping.' },
                { title: 'Direct Bank Checkout', description: 'Simple single-step ordering with instant signed receipt.' },
                { title: '7-Day Guarantee', description: 'Hassle-free returns within seven days of delivery.' },
              ]
            : [
                { title: 'ضمانت اصالت کالا', description: 'تأمین مستقیم از کارگاه‌ها و تولیدکنندگان معتبر داخلی.' },
                { title: 'ارسال سریع و منظم', description: 'پردازش همان روز کاری با بسته‌بندی ایمن و رهگیری لحظه‌ای.' },
                { title: 'ثبت سفارش بی‌دردسر', description: 'خرید مستقیم تک‌مرحله‌ای با رسید اختصاصی و شفاف.' },
                { title: '۷ روز ضمانت بازگشت', description: 'پشتیبانی پاسخگو و امکان بازگشت کالا در صورت عدم رضایت.' },
              ],
        },
        {
          id: 'blk-best',
          blockType: 'productGrid',
          heading: isEn ? 'Bestsellers' : 'پرفروش‌ترین محصولات',
          intro: isEn ? 'Most ordered items across our catalogue.' : 'محصولاتی که بیشترین رضایت خریداران را داشته‌اند.',
          populateBy: 'collection',
          limit: 8,
          products: [],
          viewAllUrl: '#/p/products',
        },
        {
          id: 'blk-testimonials',
          blockType: 'testimonials',
          heading: isEn ? 'Customer Reviews' : 'دیدگاه خریداران',
          intro: isEn ? 'Verified impressions from recent orders.' : 'تجربه واقعی مشتریانی که از فروشگاه پارسه خرید کرده‌اند.',
          items: isEn
            ? [
                { quote: 'The leather stitching and packaging exceeded expectations. Arrived in 24 hours.', author: 'Nima Rahimi', role: 'Tehran', rating: 5 },
                { quote: 'Ordered the executive gift box for our team—authentic aroma and refined presentation.', author: 'Sara Mohammadi', role: 'Shiraz', rating: 5 },
                { quote: 'Simple checkout without unnecessary registration hoops. Will order again.', author: 'Reza Karimi', role: 'Isfahan', rating: 5 },
              ]
            : [
                { quote: 'کیفیت دوخت کیف چرم و بسته‌بندی واقعاً فراتر از انتظار بود. کمتر از ۲۴ ساعت به دستم رسید.', author: 'نیما رحیمی', role: 'خریدار تاییدشده · تهران', rating: 5 },
                { quote: 'پک هدیه زعفران و چای را برای هدیه سازمانی سفارش دادیم؛ عطر بی‌نظیر و جعبه چوبی فوق‌العاده شیک داشت.', author: 'سارا محمدی', role: 'خریدار تاییدشده · شیراز', rating: 5 },
                { quote: 'فرآیند ثبت سفارش خیلی سریع و بدون پیچیدگی بود و رسید سفارش بلافاصله صادر شد.', author: 'رضا کریمی', role: 'خریدار تاییدشده · اصفهان', rating: 5 },
              ],
        },
        {
          id: 'blk-faq',
          blockType: 'faq',
          heading: isEn ? 'Frequently Asked Questions' : 'سوالات متداول',
          intro: isEn ? 'Quick answers on ordering, delivery, and guarantees.' : 'پاسخ سریع به پرسش‌های پرتکرار درباره ثبت سفارش و ارسال.',
          items: isEn
            ? [
                { question: 'How quickly are orders shipped?', answer: lexRoot([lexP('Orders placed before 2 PM are dispatched the same business day with tracking.', 'ltr')], 'ltr') },
                { question: 'Do products include an authenticity guarantee?', answer: lexRoot([lexP('Yes—every product ships with its workshop warranty and a 7-day return guarantee.', 'ltr')], 'ltr') },
                { question: 'Can I place wholesale or corporate gift orders?', answer: lexRoot([lexP('Yes! Visit our Contact page or Pricing plans to request custom corporate packaging.', 'ltr')], 'ltr') },
              ]
            : [
                { question: 'زمان ارسال سفارش‌ها چقدر است؟', answer: lexRoot([lexP('سفارش‌هایی که تا ساعت ۱۴ ثبت شوند در همان روز کاری پردازش و با پست پیشتاز یا پیک اختصاصی ارسال می‌شوند.', 'rtl')], 'rtl') },
                { question: 'آیا محصولات شامل ضمانت اصالت و بازگشت هستند؟', answer: lexRoot([lexP('بله، تمام کالاها با ضمانت اصالت و امکان بازگشت تا ۷ روز پس از تحویل عرضه می‌شوند.', 'rtl')], 'rtl') },
                { question: 'امکان ثبت سفارش سازمانی و عمده وجود دارد؟', answer: lexRoot([lexP('بله، از طریق صفحه «درباره ما» یا فرم صفحه «تماس با ما» می‌توانید درخواست بسته‌بندی اختصاصی ثبت کنید.', 'rtl')], 'rtl') },
              ],
        },
        {
          id: 'blk-cta',
          blockType: 'cta',
          eyebrow: isEn ? 'Corporate & Custom Orders' : 'سفارش اختصاصی و سازمانی',
          heading: isEn ? 'Need custom gift boxes or wholesale pricing?' : 'به دنبال پک هدیه سازمانی یا مشاوره خرید هستید؟',
          description: isEn
            ? 'Our team prepares tailored gift sets with custom engraving and same-week nationwide delivery.'
            : 'تیم فروش ما آماده طراحی پک‌های اختصاصی با حک لوگو و ارسال سراسری برای شرکت‌هاست.',
          links: [
            { link: { type: 'custom', label: isEn ? 'Contact Sales' : 'ارتباط با ما', url: '#/p/contact' } },
            { link: { type: 'custom', label: isEn ? 'View All Products' : 'مشاهده همه محصولات', url: '#/p/products' } },
          ],
        },
      ],
    },
    {
      id: 'page-products',
      slug: 'products',
      title: isEn ? 'Shop' : 'فروشگاه',
      hero: {
        type: 'lowImpact',
        richText: lexRoot(
          [
            lexH('h1', isEn ? 'Full Product Catalogue' : 'فهرست کامل محصولات فروشگاه', dir),
            lexP(
              isEn
                ? 'Published inventory synced from Payload CMS. Prices are formatted directly in site currency.'
                : 'تمامی محصولات منتشرشده در Eshobe CMS؛ برای مشاهده جزئیات یا خرید مستقیم روی هر کالا کلیک کنید.',
              dir,
            ),
          ],
          dir,
        ),
        links: [],
        media: null,
      },
      layout: [
        {
          id: 'blk-all-products',
          blockType: 'productGrid',
          heading: isEn ? 'All Published Products' : 'همه محصولات موجود',
          intro: '',
          populateBy: 'collection',
          limit: 12,
          products: [],
        },
        {
          id: 'blk-logos',
          blockType: 'logos',
          heading: isEn ? 'Partner Workshops' : 'کارگاه‌ها و برندهای همکار',
          items: isEn
            ? [
                { name: 'Parseh Harvest' },
                { name: 'Tabriz Leather Co.' },
                { name: 'Classic Studio' },
                { name: 'Gilan Tea Gardens' },
                { name: 'Zarrin Gallery' },
              ]
            : [
                { name: 'مزرعه پارسه' },
                { name: 'چرم تبریز' },
                { name: 'کلاسیک استودیو' },
                { name: 'باغستان گیلان' },
                { name: 'گالری زرین' },
              ],
        },
      ],
    },
    {
      id: 'page-about',
      slug: 'about',
      title: isEn ? 'About Us' : 'درباره ما',
      hero: {
        type: 'lowImpact',
        richText: lexRoot(
          [
            lexH('h1', isEn ? 'Craftsmanship & Story' : 'داستان فروشگاه پارسه', dir),
            lexP(
              isEn
                ? 'Connecting independent Iranian workshops with discerning shoppers through a fast, headless CMS storefront.'
                : 'پلی میان کارگاه‌های اصیل ایرانی و خریدارانی که به کیفیت ساخت، جزئیات و اصالت اهمیت می‌دهند.',
              dir,
            ),
          ],
          dir,
        ),
        links: [],
        media: null,
      },
      layout: [
        {
          id: 'blk-story',
          blockType: 'content',
          columns: [
            {
              size: 'half',
              richText: lexRoot(
                [
                  lexH('h2', isEn ? 'Our Philosophy' : 'فلسفه انتخاب ما', dir),
                  lexP(
                    isEn
                      ? 'Every product in our catalogue is evaluated in person for raw materials, durability, and ethical workshop standards before being published.'
                      : 'هر محصول پیش از انتشار در فروشگاه از نظر کیفیت مواد اولیه، دقت دوخت یا خلوص آزمایشگاهی به‌صورت مستقیم بررسی و تایید می‌شود.',
                    dir,
                  ),
                ],
                dir,
              ),
            },
            {
              size: 'half',
              richText: lexRoot(
                [
                  lexH('h2', isEn ? 'Built for Speed & Clarity' : 'تجربه خرید ساده و شفاف', dir),
                  lexP(
                    isEn
                      ? 'Powered by Eshobe CMS (Payload 3), our storefront adapts design tokens, locales, and page blocks dynamically with zero bloat.'
                      : 'این قالب به‌صورت کامل برای Eshobe CMS طراحی شده و تمام بلوک‌های صفحه، توکن‌های رنگ، زبان و محصولات را مستقیماً از پنل CMS می‌خواند.',
                    dir,
                  ),
                ],
                dir,
              ),
              enableLink: true,
              link: { type: 'custom', label: isEn ? 'Explore Products' : 'مشاهده محصولات', url: '#/p/products' },
            },
          ],
        },
        {
          id: 'blk-team',
          blockType: 'team',
          heading: isEn ? 'Meet the Team' : 'تیم ما',
          intro: isEn ? 'The people curating and supporting your orders.' : 'افرادی که در پشت‌صحنه کیفیت و ارسال سفارش‌ها را تضمین می‌کنند.',
          members: isEn
            ? [
                { name: 'Hamid Noshady', role: 'Founder & Product Curator', bio: 'Leads artisan partnerships and quality inspection across workshops.' },
                { name: 'Maryam Azizi', role: 'Customer Experience', bio: 'Oversees pre-purchase guidance, corporate gifting, and order care.' },
                { name: 'Kaveh Moradi', role: 'Operations & Logistics', bio: 'Coordinates protective packaging and same-day dispatch nationwide.' },
              ]
            : [
                { name: 'حمید نوشادی', role: 'بنیان‌گذار و مدیر محصول', bio: 'مسئول انتخاب کارگاه‌های همکار و نظارت مستقیم بر کیفیت کالاها.' },
                { name: 'مریم عزیزی', role: 'مدیر تجربه مشتری', bio: 'راهنمایی پیش از خرید، سفارش‌های سازمانی و پیگیری رضایت مشتریان.' },
                { name: 'کاوه مرادی', role: 'مدیر عملیات و ارسال', bio: 'مدیریت بسته‌بندی ایمن و هماهنگی ارسال همان روز به سراسر کشور.' },
              ],
        },
        {
          id: 'blk-pricing',
          blockType: 'pricing',
          heading: isEn ? 'Corporate Gift Tiers' : 'بسته‌های همکاری و هدیه سازمانی',
          intro: isEn ? 'Transparent per-box pricing for teams and events.' : 'تعرفه شفاف بسته‌های هدیه اختصاصی برای شرکت‌ها و رویدادها.',
          tiers: isEn
            ? [
                { name: 'Starter Pack', description: '10–25 custom gift boxes', price: 1450000, period: 'box', features: ['Saffron + Organic Tea', 'Branded ribbon card', 'Standard delivery'], ctaLabel: 'Request Quote', ctaHref: '#/p/contact' },
                { name: 'Executive', description: '25–100 walnut gift boxes', price: 2150000, period: 'box', badge: 'Most Popular', highlighted: true, features: ['Walnut wooden box', 'Laser-engraved logo', 'Priority courier dispatch'], ctaLabel: 'Order Executive', ctaHref: '#/p/contact' },
                { name: 'Bespoke', description: '100+ tailored collections', priceLabel: 'Custom', features: ['Custom leather + pantry mix', 'Dedicated account manager', 'Multi-address shipping'], ctaLabel: 'Contact Us', ctaHref: '#/p/contact' },
              ]
            : [
                { name: 'بسته پایه', description: '۱۰ تا ۲۵ عدد جعبه هدیه', price: 1450000, period: 'هر بسته', features: ['زعفران سرگل + چای بهاره', 'کارت تبریک اختصاصی', 'ارسال منظم شهری'], ctaLabel: 'درخواست پیش‌فاکتور', ctaHref: '#/p/contact' },
                { name: 'بسته مدیریتی', description: '۲۵ تا ۱۰۰ عدد جعبه چوبی گردو', price: 2150000, period: 'هر بسته', badge: 'محبوب‌ترین', highlighted: true, features: ['جعبه چوب گردو با قفل برنجی', 'حک لیزری لوگوی شرکت', 'ارسال سریع با پیک اختصاصی'], ctaLabel: 'سفارش بسته مدیریتی', ctaHref: '#/p/contact' },
                { name: 'سفارشی‌سازی کامل', description: 'بالای ۱۰۰ عدد برای رویدادها', priceLabel: 'توافقی', features: ['چیدمان ترکیبی چرم و خوراکی', 'مشاور اختصاصی هدیه', 'ارسال به آدرس‌های متعدد'], ctaLabel: 'گفتگو با تیم فروش', ctaHref: '#/p/contact' },
              ],
        },
        {
          id: 'blk-gallery',
          blockType: 'gallery',
          heading: isEn ? 'Inside the Studio' : 'گالری کارگاه و بسته‌بندی',
          columns: 3,
          images: [
            { image: { url: productSvg(isEn ? 'Leather Craft' : 'دوخت دستی چرم', 'Workshop', '#F6F3EC', '#9F7425') }, caption: isEn ? 'Vegetable-tanned leather bench' : 'میز کار چرم‌دوزی دستی' },
            { image: { url: productSvg(isEn ? 'Saffron Grading' : 'سورتینگ زعفران', 'Ghaenat', '#FBF7EE', '#B45309') }, caption: isEn ? 'Fresh autumn harvest grading' : 'سورتینگ زعفران برداشت تازه' },
            { image: { url: productSvg(isEn ? 'Gift Packaging' : 'بسته‌بندی هدیه', 'Studio', '#F2F6F1', '#166534') }, caption: isEn ? 'Protective walnut & linen wrap' : 'بسته‌بندی ایمن با جعبه چوبی' },
          ],
        },
      ],
    },
    {
      id: 'page-contact',
      slug: 'contact',
      title: isEn ? 'Contact' : 'تماس با ما',
      hero: {
        type: 'lowImpact',
        richText: lexRoot(
          [
            lexH('h1', isEn ? 'Get in Touch' : 'تماس با فروشگاه پارسه', dir),
            lexP(
              isEn
                ? 'Questions about an order, product specs, or corporate gifts? Send us a message below.'
                : 'سوالی درباره مشخصات محصول، پیگیری سفارش یا خرید سازمانی دارید؟ از راه‌های زیر با ما در ارتباط باشید.',
              dir,
            ),
          ],
          dir,
        ),
        links: [],
        media: null,
      },
      layout: [
        {
          id: 'blk-contact-info',
          blockType: 'contact',
          heading: isEn ? 'Direct Channels' : 'راه‌های ارتباطی',
          phone: '۰۲۱-۸۸۷۷۶۶۵۵',
          email: 'hello@parseh-store.ir',
          address: isEn ? 'Valiasr Ave, Tehran, Iran' : 'تهران، خیابان ولیعصر، پلاک ۴۲۸، واحد ۳',
          hours: isEn ? 'Sat – Thu, 9:00 – 18:00' : 'شنبه تا پنج‌شنبه، ۹ تا ۱۸',
        },
        {
          id: 'blk-contact-form',
          blockType: 'formBlock',
          enableIntro: true,
          introContent: lexRoot(
            [lexP(isEn ? 'Leave your details and our support team will reply shortly.' : 'پیام خود را بنویسید؛ همکاران ما در کمتر از یک روز کاری پاسخ می‌دهند.', dir)],
            dir,
          ),
          form: {
            id: 'contact-form',
            title: isEn ? 'Send a Message' : 'ارسال پیام مستقیم',
            submitButtonLabel: isEn ? 'Send Message' : 'ارسال پیام',
            confirmationMessage: lexRoot(
              [lexP(isEn ? 'Your message has been received. We will contact you shortly.' : 'پیام شما با موفقیت ثبت شد. به‌زودی با شما تماس می‌گیریم.', dir)],
              dir,
            ),
            fields: isEn
              ? [
                  { name: 'name', label: 'Full Name', blockType: 'text', required: true, width: 50, placeholder: 'Your name' },
                  { name: 'phone', label: 'Phone or Email', blockType: 'text', required: true, width: 50, placeholder: '0912... or email' },
                  { name: 'topic', label: 'Topic', blockType: 'select', required: false, width: 100, options: [{ label: 'Order Support', value: 'support' }, { label: 'Corporate Gifting', value: 'corporate' }, { label: 'General Inquiry', value: 'general' }] },
                  { name: 'message', label: 'Message', blockType: 'textarea', required: true, width: 100, placeholder: 'How can we help?' },
                ]
              : [
                  { name: 'name', label: 'نام و نام خانوادگی', blockType: 'text', required: true, width: 50, placeholder: 'مثلاً علی رضایی' },
                  { name: 'phone', label: 'شماره تماس یا ایمیل', blockType: 'text', required: true, width: 50, placeholder: '۰۹۱۲xxxxxxx' },
                  { name: 'topic', label: 'موضوع پیام', blockType: 'select', required: false, width: 100, options: [{ label: 'پشتیبانی و پیگیری سفارش', value: 'support' }, { label: 'سفارش سازمانی و عمده', value: 'corporate' }, { label: 'پرسش عمومی', value: 'general' }] },
                  { name: 'message', label: 'متن پیام', blockType: 'textarea', required: true, width: 100, placeholder: 'پیام خود را اینجا بنویسید…' },
                ],
          },
        },
      ],
    },
  ];
}

/* ------------------------------------------------------------------ *
 * In-memory stores for checkout orders + form submissions
 * ------------------------------------------------------------------ */

const ORDERS = new Map();
const RECENT_FINGERPRINTS = new Map();
const FORM_SUBMISSIONS = [];

/* ------------------------------------------------------------------ *
 * HTTP helpers
 * ------------------------------------------------------------------ */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Host',
  'Access-Control-Max-Age': '86400',
};

function sendJson(res, code, body) {
  const buf = Buffer.from(JSON.stringify(body));
  res.writeHead(code, {
    ...CORS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': buf.length,
    'Cache-Control': 'no-store',
  });
  res.end(buf);
}

function sendHtml(res, code, body) {
  const buf = Buffer.from(body);
  res.writeHead(code, {
    ...CORS,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': buf.length,
  });
  res.end(buf);
}

function sendRaw(res, code, buf, type) {
  res.writeHead(code, { ...CORS, 'Content-Type': type || 'application/octet-stream', 'Content-Length': buf.length });
  res.end(buf);
}

function requestBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => resolve(data));
    req.on('error', () => resolve(''));
  });
}

function escHtml(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ------------------------------------------------------------------ *
 * Optional reverse proxy to a live hamidnoshady/eshobe-cms instance
 * ------------------------------------------------------------------ */

async function proxyToCms(req, res, url) {
  const target = new URL(`${url.pathname}${url.search}`, UPSTREAM_CMS_URL);
  const headers = {
    Accept: req.headers.accept || 'application/json',
    Host: UPSTREAM_CMS_HOST || target.host,
  };
  if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
  const init = { method: req.method, headers, redirect: 'manual' };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = await requestBody(req);
  }
  const upstream = await fetch(target.toString(), init);
  const buf = Buffer.from(await upstream.arrayBuffer());
  const outHeaders = {
    ...CORS,
    'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream',
    'Content-Length': buf.length,
  };
  const loc = upstream.headers.get('location');
  if (loc) outHeaders.Location = loc;
  res.writeHead(upstream.status, outHeaders);
  res.end(buf);
}

/* ------------------------------------------------------------------ *
 * Payload 3 eshobe-cms mock API handlers
 * ------------------------------------------------------------------ */

function handleSite(req, res, url) {
  const locale = url.searchParams.get('locale') || 'fa';
  sendJson(res, 200, getDescriptor(locale));
}

function handlePages(req, res, url) {
  const q = url.searchParams;
  const locale = q.get('locale') || 'fa';
  const slugEq = q.get('where[slug][equals]');
  const limit = Math.max(1, Math.min(Number(q.get('limit') || 50) || 50, 100));

  let docs = getPages(locale);
  if (slugEq) {
    docs = docs.filter((p) => p.slug === slugEq);
  }
  const sliced = docs.slice(0, limit);
  sendJson(res, 200, { docs: sliced, totalDocs: docs.length, limit, page: 1, totalPages: 1 });
}

function handleProducts(req, res, url) {
  const q = url.searchParams;
  const locale = q.get('locale') || 'fa';
  const limit = Math.max(1, Math.min(Number(q.get('limit') || 12) || 12, 50));

  let list = RAW_PRODUCTS.map((r) => serializeProductDoc(r, locale));

  const idEq = q.get('where[id][equals]');
  const slugEq = q.get('where[slug][equals]');
  if (idEq) {
    list = list.filter((p) => p.id === idEq);
  } else if (slugEq) {
    list = list.filter((p) => p.slug === slugEq || p.id === slugEq);
  }

  // `where[or][i][id][equals]` (populateBy: selection)
  const orIds = [];
  for (const [k, v] of q.entries()) {
    if (/^where\[or\]\[\d+\]\[id\]\[equals\]$/.test(k) && v) orIds.push(v);
  }
  if (orIds.length) {
    const byId = new Map(list.map((p) => [p.id, p]));
    list = orIds.map((id) => byId.get(id)).filter(Boolean);
  }

  // `where[or][0][title][like]` / `[1][summary][like]`
  const likeQuery = (q.get('where[or][0][title][like]') || q.get('search') || '').trim().toLowerCase();
  if (likeQuery) {
    list = list.filter((p) =>
      [p.title, p.summary, p.brand?.title || '', p.category?.title || ''].join(' ').toLowerCase().includes(likeQuery),
    );
  }

  const collection = q.get('collection');
  if (collection) {
    const filtered = list.filter((p) => p.collection === collection);
    if (filtered.length) list = filtered;
  }

  const docs = list.slice(0, limit);
  sendJson(res, 200, { docs, totalDocs: list.length, limit, page: 1, totalPages: 1 });
}

function handleCheckout(req, res, body) {
  let parsed;
  try {
    parsed = JSON.parse(body || '{}');
  } catch {
    parsed = {};
  }

  if (parsed.company) {
    return sendJson(res, 400, { error: 'invalid_request', message: 'درخواست نامعتبر است.' });
  }
  if (!parsed.product) {
    return sendJson(res, 400, { error: 'product_required', message: 'محصول انتخاب نشده است.' });
  }
  if (!parsed.name || !parsed.phone) {
    return sendJson(res, 400, { error: 'fields_required', message: 'لطفاً نام و شماره تماس را وارد کنید.' });
  }

  const product = RAW_PRODUCTS.find((p) => p.id === parsed.product || p.slug === parsed.product);
  if (!product) {
    return sendJson(res, 404, { error: 'product_not_found', message: 'محصول مورد نظر یافت نشد.' });
  }

  const quantity = Math.max(1, Number(parsed.quantity) || 1);
  const fingerprint = `${product.id}:${quantity}:${String(parsed.phone).trim()}`;
  const prevTs = RECENT_FINGERPRINTS.get(fingerprint);
  if (prevTs && Date.now() - prevTs < 15 * 60 * 1000) {
    return sendJson(res, 409, {
      error: 'duplicate_order',
      message: 'سفارش مشابهی به‌تازگی با این شماره ثبت شده است. لطفاً ۱۵ دقیقه صبر کنید.',
    });
  }

  const orderId = crypto.randomUUID().slice(0, 8).toUpperCase();
  const token = crypto.randomBytes(6).toString('hex');
  ORDERS.set(orderId, {
    orderId,
    token,
    productTitle: product.fa.title,
    price: product.price,
    quantity,
    total: product.price * quantity,
    name: String(parsed.name).trim(),
    phone: String(parsed.phone).trim(),
    createdAt: new Date().toISOString(),
  });
  RECENT_FINGERPRINTS.set(fingerprint, Date.now());

  // Bank-provider eshobe-cms response: redirectUrl is null and confirmationUrl carries the signed receipt.
  return sendJson(res, 201, {
    orderId,
    status: 'pending',
    redirectUrl: null,
    confirmationUrl: `/checkout/${orderId}?r=${token}`,
  });
}

function handleFormSubmission(req, res, body) {
  let parsed;
  try {
    parsed = JSON.parse(body || '{}');
  } catch {
    parsed = {};
  }
  if (!parsed.form || !Array.isArray(parsed.submissionData) || !parsed.submissionData.length) {
    return sendJson(res, 400, { error: 'invalid_submission', message: 'اطلاعات فرم ناقص است.' });
  }
  const doc = {
    id: crypto.randomUUID(),
    form: parsed.form,
    submissionData: parsed.submissionData,
    createdAt: new Date().toISOString(),
  };
  FORM_SUBMISSIONS.push(doc);
  return sendJson(res, 201, { doc, message: 'پیام شما با موفقیت ثبت شد.' });
}

function renderReceiptHtml(order) {
  const totalStr = new Intl.NumberFormat('fa-IR').format(order ? order.total : 0);
  const qtyStr = new Intl.NumberFormat('fa-IR').format(order ? order.quantity : 1);
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>رسید سفارش — فروشگاه پارسه</title>
  <link rel="stylesheet" href="/styles/fonts.css">
  <style>
    body{font-family:'Vazirmatn',system-ui,sans-serif;background:#F6F5F2;color:#1F2937;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px;box-sizing:border-box}
    .card{background:#fff;border:1px solid #E5E0D8;border-radius:24px;max-width:520px;width:100%;padding:36px;box-shadow:0 18px 45px rgba(17,24,39,.08);text-align:center}
    .badge{display:inline-grid;place-items:center;width:56px;height:56px;border-radius:50%;background:#ECFDF3;color:#027A48;font-size:28px;font-weight:800;margin-bottom:14px}
    h1{font-size:24px;margin:0 0 8px;color:#111827}
    .sub{color:#6B7280;font-size:14px;margin:0 0 24px}
    .rows{display:grid;gap:10px;text-align:right;background:#F9F8F5;border:1px solid #E5E0D8;border-radius:16px;padding:16px 18px;margin-bottom:24px;font-size:14px}
    .row{display:flex;justify-content:space-between;gap:12px}
    .row span{color:#6B7280}
    .row strong{color:#111827}
    a.btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 26px;background:#111827;color:#fff;border-radius:12px;text-decoration:none;font-weight:800}
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">✓</div>
    <h1>سفارش شما با موفقیت ثبت شد</h1>
    <p class="sub">رسید سفارش شما صادر شد و همکاران ما جهت هماهنگی ارسال تماس می‌گیرند.</p>
    ${
      order
        ? `<div class="rows">
            <div class="row"><span>کد پیگیری</span><strong>${escHtml(order.orderId)}</strong></div>
            <div class="row"><span>نام خریدار</span><strong>${escHtml(order.name)}</strong></div>
            <div class="row"><span>محصول</span><strong>${escHtml(order.productTitle)}</strong></div>
            <div class="row"><span>تعداد</span><strong>${qtyStr}</strong></div>
            <div class="row"><span>مبلغ کل</span><strong><bdi>${totalStr}</bdi> تومان</strong></div>
          </div>`
        : ''
    }
    <a class="btn" href="/">بازگشت به فروشگاه</a>
  </div>
</body>
</html>`;
}

/* ------------------------------------------------------------------ *
 * Static file server
 * ------------------------------------------------------------------ */

function safePath(filePath) {
  const resolved = path.normalize(path.join(ROOT, filePath));
  return resolved.startsWith(ROOT) ? resolved : null;
}

async function serveStatic(req, res, url) {
  let filePath = decodeURIComponent(url.pathname);
  if (filePath === '/') filePath = '/index.html';
  const resolved = safePath(filePath);
  if (!resolved) return sendHtml(res, 403, 'Forbidden');

  let stat = null;
  try {
    stat = await fs.stat(resolved);
  } catch {
    stat = null;
  }
  if (stat && stat.isDirectory()) {
    try {
      const data = await fs.readFile(path.join(resolved, 'index.html'));
      return sendRaw(res, 200, data, MIME['.html']);
    } catch {
      return sendHtml(res, 404, 'Not Found');
    }
  }

  try {
    const data = await fs.readFile(resolved);
    return sendRaw(res, 200, data, MIME[path.extname(resolved)] || 'application/octet-stream');
  } catch {
    return sendHtml(res, 404, 'Not Found');
  }
}

/* ------------------------------------------------------------------ *
 * Router
 * ------------------------------------------------------------------ */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'shop.localhost'}`);
  try {
    if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      res.writeHead(204, CORS);
      return res.end();
    }

    // Proxy mode when ESHOBE_CMS_URL is configured
    if (
      UPSTREAM_CMS_URL &&
      (url.pathname.startsWith('/api/') || url.pathname.startsWith('/checkout/'))
    ) {
      return await proxyToCms(req, res, url);
    }

    if (url.pathname === '/api/site' && req.method === 'GET') {
      return handleSite(req, res, url);
    }
    if (url.pathname === '/api/pages' && req.method === 'GET') {
      return handlePages(req, res, url);
    }
    if (url.pathname === '/api/products' && req.method === 'GET') {
      return handleProducts(req, res, url);
    }
    if (url.pathname === '/api/checkout' && req.method === 'POST') {
      const body = await requestBody(req);
      return handleCheckout(req, res, body);
    }
    if (url.pathname === '/api/form-submissions' && req.method === 'POST') {
      const body = await requestBody(req);
      return handleFormSubmission(req, res, body);
    }
    const checkoutReceipt = url.pathname.match(/^\/checkout\/([^/]+)$/);
    if (checkoutReceipt && req.method === 'GET') {
      const order = ORDERS.get(checkoutReceipt[1]) || null;
      return sendHtml(res, 200, renderReceiptHtml(order));
    }
    if (url.pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'not_found', message: 'Endpoint not found' });
    }
    return serveStatic(req, res, url);
  } catch (err) {
    console.error('[server]', err);
    sendHtml(res, 500, 'Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Eshobe CMS storefront running at http://${HOST}:${PORT}/`);
  if (UPSTREAM_CMS_URL) {
    console.log(`Live eshobe-cms proxy -> ${UPSTREAM_CMS_URL} (Host: ${UPSTREAM_CMS_HOST || 'auto'})`);
  } else {
    console.log(`Built-in eshobe-cms Payload 3 API active (contractVersion: 1, Host: shop.localhost)`);
  }
});
