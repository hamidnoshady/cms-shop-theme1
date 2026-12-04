import crypto from 'node:crypto';
import type { CheckoutOrder } from './eshobe-types';

const lexRoot = (children: unknown[], direction: 'rtl' | 'ltr' = 'rtl') => ({
  root: { type: 'root', direction, children },
});
const lexP = (text: string, direction: 'rtl' | 'ltr' = 'rtl') => ({
  type: 'paragraph',
  direction,
  children: [{ type: 'text', text, format: 0 }],
});
const lexH = (tag: string, text: string, direction: 'rtl' | 'ltr' = 'rtl') => ({
  type: 'heading',
  tag,
  direction,
  children: [{ type: 'text', text, format: 0 }],
});

export const SUPPORTED_BLOCKS = [
  'heroSlider',
  'brandCategories',
  'filterBoxes',
  'popularStyles',
  'trustSection',
  'content',
  'productCarousel',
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

export function getUpstreamCmsConfig() {
  return {
    url: (process.env.ESHOBE_CMS_URL || '').trim().replace(/\/+$/, ''),
    host: (process.env.ESHOBE_CMS_HOST || process.env.ESHOBE_SITE_DOMAIN || '').trim(),
    apiKey: (process.env.ESHOBE_API_KEY || '').trim(),
    siteDomain: (process.env.ESHOBE_SITE_DOMAIN || '').trim(),
  };
}

const DRAFT_SCOPED_COLLECTIONS = ['/api/pages', '/api/products', '/api/posts'];

export async function proxyToEshobeCms(req: Request, pathnameWithSearch: string): Promise<Response | null> {
  const { url, host, apiKey, siteDomain } = getUpstreamCmsConfig();
  if (!url) return null;

  const target = new URL(pathnameWithSearch, url);

  // Per Eshobe CMS THEME_API.md: a site API key can read drafts, so public reads
  // against draft-enabled collections must filter published records explicitly.
  if (
    apiKey &&
    req.method === 'GET' &&
    DRAFT_SCOPED_COLLECTIONS.some((prefix) => target.pathname === prefix) &&
    !target.searchParams.has('where[_status][equals]')
  ) {
    target.searchParams.set('where[_status][equals]', 'published');
  }

  const headers: Record<string, string> = {
    Accept: req.headers.get('accept') || 'application/json',
  };

  if (apiKey) {
    // Deployed theme uses Bearer site API key with the CMS's own Host so Traefik/Coolify
    // routes to the CMS instead of looping back into the theme container.
    headers.Authorization = `Bearer ${apiKey}`;
    if (siteDomain) {
      headers['X-Forwarded-Host'] = siteDomain;
    }
  } else if (host) {
    // Local dev against eshobe-cms without a site API key uses explicit tenant Host header.
    headers.Host = host;
  }

  const ct = req.headers.get('content-type');
  if (ct) headers['Content-Type'] = ct;

  const init: RequestInit = {
    method: req.method,
    headers,
    cache: 'no-store',
    redirect: 'manual',
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = await req.arrayBuffer();
  }

  const upstream = await fetch(target.toString(), init);
  const body = await upstream.arrayBuffer();
  const outHeaders = new Headers();
  const resType = upstream.headers.get('content-type');
  if (resType) outHeaders.set('Content-Type', resType);
  const location = upstream.headers.get('location');
  if (location) outHeaders.set('Location', location);
  const cacheControl = upstream.headers.get('cache-control');
  outHeaders.set('Cache-Control', cacheControl || 'no-store');

  return new Response(body, {
    status: upstream.status,
    headers: outHeaders,
  });
}

export function getMockDescriptor(locale = 'fa') {
  const isEn = /^en/i.test(locale);
  const name = isEn ? 'Eshobe Store' : 'فروشگاه اشوبه';
  const tagline = isEn
    ? 'Curated timepieces, handcrafted leather & signature gifts — powered by Eshobe CMS.'
    : 'مجموعه‌ای منتخب از ساعت‌ها، چرم دست‌دوز و هدایای اصیل با تجربه خرید تمیز، سریع و یکپارچه با Eshobe CMS.';
  return {
    contractVersion: 1,
    name,
    description: tagline,
    domain: 'shop.localhost',
    type: 'store',
    status: 'active',
    availableLocales: ['fa', 'en'],
    defaultLocale: 'fa',
    blocks: SUPPORTED_BLOCKS,
    branding: {
      displayName: name,
      displayNameFa: 'فروشگاه اشوبه',
      shortName: isEn ? 'Eshobe' : 'اشوبه',
      tagline,
      primaryLogo: null,
      compactLogo: null,
      homeLogo: null,
      lightLogo: null,
      darkLogo: null,
      favicon: null,
      socialImage: null,
    },
    topbar: isEn
      ? ['Authenticity Guarantee', 'Fast Dispatch', 'Secure Checkout', 'Pre-Purchase Support']
      : ['ضمانت اصالت کالا', 'ارسال سریع', 'پرداخت امن', 'پشتیبانی قبل از خرید'],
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
      soft: '#F9F8F5',
      border: '#E5E0D8',
      radius: 'lg',
      lineHeight: 1.9,
    },
    themeRuntime: {
      theme: { key: 'cms-shop-theme1' },
      package: { key: 'cms-shop-theme1' },
      settingsVersion: 1,
      settings: {
        fontSizeTitle: { desktop: 44, tablet: 36, mobile: 28, unit: 'px' },
        fontSizeBody: { desktop: 15, tablet: 15, mobile: 14, unit: 'px' },
        showTopbar: true,
        topbarAnnouncement: '',
        stickyHeader: true,
        productsPerRow: '3',
        showTrustSeals: true,
        footerGuaranteeText: '',
        enableMotion: true,
        heroAutoplayMs: 5000,
      },
      bindings: {
        homePage: 'home',
        aboutPage: 'about',
        contactPage: 'contact',
      },
    },
    media: {
      basePath: '/images',
      origin: '',
    },
  };
}

interface RawProduct {
  id: string;
  slug: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  trackInventory: boolean;
  inventory: number;
  collection: string;
  brandSlug: string;
  categorySlug: string;
  styleTag: string;
  image: string;
  hoverImage?: string;
  gallery?: string[];
  variants?: Array<{ id: string; faLabel: string; enLabel: string; colorHex?: string; priceDelta?: number; inStock?: boolean }>;
  fa: {
    title: string;
    summary: string;
    brand: string;
    category: string;
    guarantee: string;
    specs: Array<{ label: string; value: string }>;
  };
  en: {
    title: string;
    summary: string;
    brand: string;
    category: string;
    guarantee: string;
    specs: Array<{ label: string; value: string }>;
  };
}

export const RAW_PRODUCTS: RawProduct[] = [
  {
    id: 'b22f93d2-85bc-4d22-8542-62b3f56a2003',
    slug: 'ساعت-مچی-کلاسیک',
    sku: 'ESH-101',
    price: 4280000,
    compareAtPrice: 4950000,
    trackInventory: true,
    inventory: 11,
    collection: 'recommended',
    brandSlug: 'citizen-studio',
    categorySlug: 'watches',
    styleTag: 'classic',
    image: '/images/product-classic-watch.jpg',
    hoverImage: '/images/hero-persian-craft.jpg',
    gallery: ['/images/hero-persian-craft.jpg', '/images/product-gift-box.jpg'],
    variants: [
      { id: 'ivory-brown', faLabel: 'صفحه عاجی / بند قهوه‌ای', enLabel: 'Ivory / Brown Strap', colorHex: '#6F4E37', inStock: true },
      { id: 'obsidian-black', faLabel: 'صفحه مشکی / بند مشکی', enLabel: 'Obsidian / Black Strap', colorHex: '#1F2937', priceDelta: 150000, inStock: true },
      { id: 'champagne-gold', faLabel: 'صفحه شامپاینی / قاب طلایی', enLabel: 'Champagne / Gold Case', colorHex: '#C89B3C', priceDelta: 290000, inStock: true },
    ],
    fa: {
      title: 'ساعت مچی کلاسیک صفحه عاجی سیتیزن استودیو',
      summary: 'صفحه مینیمال مینایی، شیشه یاقوت ضدخش و بند چرم طبیعی دست‌دوز با ۲۴ ماه گارانتی رسمی.',
      brand: 'سیتیزن استودیو',
      category: 'ساعت مچی',
      guarantee: '۲۴ ماه گارانتی رسمی موتور و اصالت',
      specs: [
        { label: 'قطر قاب', value: '۴۰ میلی‌متر' },
        { label: 'جنس شیشه', value: 'یاقوت کبود ضدخش (Sapphire)' },
        { label: 'مقاومت در برابر آب', value: '۵ ATM (۵۰ متر)' },
        { label: 'بند', value: 'چرم طبیعی قهوه‌ای دست‌دوز' },
      ],
    },
    en: {
      title: 'Citizen Studio Ivory Dial Classic Watch',
      summary: 'Minimal enamel dial, scratch-resistant sapphire crystal, and hand-stitched full-grain leather strap.',
      brand: 'Citizen Studio',
      category: 'Watches',
      guarantee: '24-month official movement warranty',
      specs: [
        { label: 'Case Diameter', value: '40 mm' },
        { label: 'Crystal', value: 'Scratch-resistant Sapphire' },
        { label: 'Water Resistance', value: '5 ATM (50 m)' },
        { label: 'Strap', value: 'Hand-stitched dark brown leather' },
      ],
    },
  },
  {
    id: 'a41e82c1-74ab-4c11-9431-51a2e45f1002',
    slug: 'کیف-چرم-دستدوز',
    sku: 'ESH-102',
    price: 2450000,
    compareAtPrice: 2890000,
    trackInventory: true,
    inventory: 9,
    collection: 'recommended',
    brandSlug: 'tabriz-leather',
    categorySlug: 'leather',
    styleTag: 'formal',
    image: '/images/product-leather-bag.jpg',
    hoverImage: '/images/hero-persian-craft.jpg',
    gallery: ['/images/hero-persian-craft.jpg'],
    variants: [
      { id: 'cognac', faLabel: 'عسلی کنیاکی', enLabel: 'Cognac Tan', colorHex: '#9C5A2C', inStock: true },
      { id: 'espresso', faLabel: 'قهوه‌ای تیره', enLabel: 'Dark Espresso', colorHex: '#3E2723', inStock: true },
      { id: 'matte-black', faLabel: 'مشکی مات', enLabel: 'Matte Black', colorHex: '#18181B', inStock: true },
    ],
    fa: {
      title: 'کیف دوشی چرم طبیعی دست‌دوز تبریز',
      summary: 'چرم گاوی دباغی گیاهی با سگک برنجی مات و دوخت دستی دو سوزنه، مناسب استایل رسمی و روزمره.',
      brand: 'چرم تبریز',
      category: 'چرم و اکسسوری',
      guarantee: '۱۸ ماه گارانتی دوخت و اصالت چرم',
      specs: [
        { label: 'جنس بدنه', value: 'چرم تمام‌دانه گاوی دباغی گیاهی' },
        { label: 'یراق‌آلات', value: 'برنج مات ضدزنگ' },
        { label: 'ابعاد', value: '۲۸ × ۲۱ × ۹ سانتی‌متر' },
      ],
    },
    en: {
      title: 'Tabriz Hand-Stitched Leather Messenger Bag',
      summary: 'Vegetable-tanned full-grain cognac leather with brushed brass buckles and saddle stitching.',
      brand: 'Tabriz Leather',
      category: 'Leathercraft',
      guarantee: '18-month stitch & leather warranty',
      specs: [
        { label: 'Material', value: 'Full-grain vegetable-tanned leather' },
        { label: 'Hardware', value: 'Solid brushed brass' },
        { label: 'Dimensions', value: '28 × 21 × 9 cm' },
      ],
    },
  },
  {
    id: 'd33a04e3-96cd-4e33-7653-73c4a67b3004',
    slug: 'عطر-زعفران-صندل',
    sku: 'ESH-103',
    price: 3120000,
    compareAtPrice: 3650000,
    trackInventory: true,
    inventory: 12,
    collection: 'bestsellers',
    brandSlug: 'parseh-atelier',
    categorySlug: 'fragrance',
    styleTag: 'formal',
    image: '/images/product-saffron-perfume.jpg',
    hoverImage: '/images/product-saffron-tin.jpg',
    gallery: ['/images/product-saffron-tin.jpg'],
    variants: [
      { id: '100ml', faLabel: '۱۰۰ میلی‌لیتر', enLabel: '100 ml Eau de Parfum', colorHex: '#C89B3C', inStock: true },
      { id: '50ml', faLabel: '۵۰ میلی‌لیتر', enLabel: '50 ml Travel Edition', colorHex: '#9F7425', priceDelta: -950000, inStock: true },
    ],
    fa: {
      title: 'ادوپرفیوم زعفران و چوب صندل پارسه',
      summary: 'رایحه گرم و ماندگار با نت زعفران، هل سبز و درب تراش‌خورده از چوب گردو.',
      brand: 'آتلیه پارسه',
      category: 'عطر و رایحه',
      guarantee: 'پلمپ اصلی و ضمانت اصالت رایحه',
      specs: [
        { label: 'حجم', value: '۱۰۰ میلی‌لیتر' },
        { label: 'غلظت', value: 'Eau de Parfum' },
        { label: 'طبع', value: 'گرم و ادویه‌ای' },
      ],
    },
    en: {
      title: 'Parseh Saffron & Sandalwood Eau de Parfum',
      summary: 'Warm signature scent combining saffron threads, green cardamom, and carved walnut cap.',
      brand: 'Parseh Atelier',
      category: 'Fragrance',
      guarantee: 'Sealed studio edition',
      specs: [
        { label: 'Volume', value: '100 ml' },
        { label: 'Concentration', value: 'Eau de Parfum' },
        { label: 'Profile', value: 'Warm & Spicy' },
      ],
    },
  },
  {
    id: 'b77e4827-3a01-4277-3a97-1708ea0f7008',
    slug: 'ست-هدیه-گردو',
    sku: 'ESH-104',
    price: 2150000,
    compareAtPrice: 2490000,
    trackInventory: true,
    inventory: 14,
    collection: 'recommended',
    brandSlug: 'parseh-atelier',
    categorySlug: 'gift-sets',
    styleTag: 'gift',
    image: '/images/product-gift-box.jpg',
    hoverImage: '/images/product-saffron-tin.jpg',
    gallery: ['/images/product-saffron-tin.jpg', '/images/hero-persian-craft.jpg'],
    variants: [
      { id: 'walnut-classic', faLabel: 'جعبه گردو کلاسیک', enLabel: 'Classic Walnut Box', colorHex: '#5D4037', inStock: true },
      { id: 'walnut-engraved', faLabel: 'گردو با پلاک طلایی حک‌دار', enLabel: 'Engraved Brass Plaque', colorHex: '#C89B3C', priceDelta: 220000, inStock: true },
    ],
    fa: {
      title: 'جعبه هدیه مدیریتی چوب گردو و زعفران',
      summary: 'جعبه دست‌ساز چوب گردو شامل زعفران سرگل، چای بهاره لاهیجان و پیمانه برنجی.',
      brand: 'آتلیه پارسه',
      category: 'پک هدیه',
      guarantee: 'بسته‌بندی اختصاصی و ضمانت اصالت',
      specs: [
        { label: 'محتویات', value: 'زعفران ۴ گرم + چای ۲۵۰ گرم + پیمانه برنجی' },
        { label: 'جنس جعبه', value: 'چوب گردو با قفل برنجی' },
      ],
    },
    en: {
      title: 'Walnut Wood Executive Gift Box',
      summary: 'Handcrafted walnut box pairing saffron, loose-leaf tea, and solid brushed-brass scoop.',
      brand: 'Parseh Atelier',
      category: 'Gift Sets',
      guarantee: 'Presentation box & authenticity card',
      specs: [
        { label: 'Contents', value: '4g saffron + 250g tea + brass scoop' },
        { label: 'Box', value: 'Solid walnut wood with brass clasp' },
      ],
    },
  },
  {
    id: 'c10c1ab7-990d-4f39-a6c8-6eb112c9f8ef',
    slug: 'زعفران-سرگل',
    sku: 'ESH-105',
    price: 398000,
    compareAtPrice: 460000,
    trackInventory: true,
    inventory: 24,
    collection: 'bestsellers',
    brandSlug: 'ghaenat-gold',
    categorySlug: 'pantry',
    styleTag: 'gift',
    image: '/images/product-saffron-tin.jpg',
    hoverImage: '/images/product-gift-box.jpg',
    gallery: ['/images/product-gift-box.jpg'],
    variants: [
      { id: '4g-tin', faLabel: 'ظرف برنجی ۴ گرمی', enLabel: '4g Brass Tin', colorHex: '#C89B3C', inStock: true },
      { id: '8g-tin', faLabel: 'ظرف برنجی ۸ گرمی', enLabel: '8g Collector Tin', colorHex: '#9F7425', priceDelta: 360000, inStock: true },
    ],
    fa: {
      title: 'زعفران سرگل ممتاز قائنات ظرف برنجی',
      summary: 'بسته ۴ گرمی در ظرف فلزی درب برنجی، برداشت پاییزی با عطر و قدرت رنگ‌دهی بالا.',
      brand: 'طلای قائنات',
      category: 'خوراکی اصیل',
      guarantee: 'ضمانت خلوص آزمایشگاهی ISO',
      specs: [
        { label: 'وزن خالص', value: '۴ گرم' },
        { label: 'منطقه برداشت', value: 'قائنات، خراسان جنوبی' },
        { label: 'بسته‌بندی', value: 'ظرف ضد رطوبت با درب برنجی' },
      ],
    },
    en: {
      title: 'Ghaenat Premium Sargol Saffron Tin',
      summary: '4g autumn harvest packed in an airtight brushed-brass collector tin.',
      brand: 'Ghaenat Gold',
      category: 'Artisan Pantry',
      guarantee: 'Lab-verified ISO purity',
      specs: [
        { label: 'Net Weight', value: '4 grams' },
        { label: 'Origin', value: 'Ghaenat, South Khorasan' },
        { label: 'Packaging', value: 'Airtight brushed-brass tin' },
      ],
    },
  },
  {
    id: 'f55c26a5-18ef-4f55-7875-95e6c89d5006',
    slug: 'ساعت-اسپرت-کرنوگراف',
    sku: 'ESH-106',
    price: 5490000,
    compareAtPrice: 6200000,
    trackInventory: true,
    inventory: 7,
    collection: 'bestsellers',
    brandSlug: 'seiko-craft',
    categorySlug: 'watches',
    styleTag: 'sport',
    image: '/images/hero-persian-craft.jpg',
    hoverImage: '/images/product-classic-watch.jpg',
    gallery: ['/images/product-classic-watch.jpg'],
    variants: [
      { id: 'steel-navy', faLabel: 'استیل / صفحه سرمه‌ای', enLabel: 'Steel / Navy Dial', colorHex: '#1E3A5F', inStock: true },
      { id: 'steel-charcoal', faLabel: 'استیل / صفحه ذغالی', enLabel: 'Steel / Charcoal', colorHex: '#27272A', inStock: true },
    ],
    fa: {
      title: 'ساعت مچی کرنوگراف اسپرت سیکو کرفت',
      summary: 'طراحی مقاوم روزمره با قاب استیل ۳۱۶L، کرنوگراف دقیق و مقاومت ۱۰ ATM در برابر آب.',
      brand: 'سیکو کرفت',
      category: 'ساعت مچی',
      guarantee: '۲۴ ماه گارانتی بین‌المللی',
      specs: [
        { label: 'قطر قاب', value: '۴۲ میلی‌متر' },
        { label: 'موتور', value: 'کوارتز کرنوگراف ژاپنی' },
        { label: 'مقاومت آب', value: '۱۰ ATM' },
      ],
    },
    en: {
      title: 'Seiko Craft Sport Chronograph Watch',
      summary: 'Everyday precision chronograph with 316L steel case and 10 ATM water resistance.',
      brand: 'Seiko Craft',
      category: 'Watches',
      guarantee: '24-month international warranty',
      specs: [
        { label: 'Case Diameter', value: '42 mm' },
        { label: 'Movement', value: 'Japanese Quartz Chronograph' },
        { label: 'Water Resistance', value: '10 ATM' },
      ],
    },
  },
];

export function serializeMockProduct(raw: RawProduct, locale = 'fa') {
  const isEn = /^en/i.test(locale);
  const loc = isEn ? raw.en : raw.fa;
  return {
    id: raw.id,
    title: loc.title,
    slug: raw.slug,
    summary: loc.summary,
    price: raw.price,
    compareAtPrice: raw.compareAtPrice,
    sku: raw.sku,
    guarantee: loc.guarantee,
    brand: { title: loc.brand, slug: raw.brandSlug },
    category: { title: loc.category, slug: raw.categorySlug },
    styleTag: raw.styleTag,
    trackInventory: raw.trackInventory,
    inventory: raw.inventory,
    collection: raw.collection,
    image: { url: raw.image, alt: loc.title },
    hoverImage: raw.hoverImage ? { url: raw.hoverImage, alt: loc.title } : undefined,
    gallery: (raw.gallery || []).map((url) => ({ image: { url, alt: loc.title } })),
    specs: loc.specs,
    variants: (raw.variants || []).map((v) => ({
      id: v.id,
      label: isEn ? v.enLabel : v.faLabel,
      colorHex: v.colorHex,
      priceDelta: v.priceDelta || 0,
      inStock: v.inStock ?? true,
    })),
    publishedAt: '2026-09-12T10:00:00.000Z',
    _status: 'published',
  };
}

export function getMockPages(locale = 'fa') {
  const isEn = /^en/i.test(locale);
  const dir: 'rtl' | 'ltr' = isEn ? 'ltr' : 'rtl';
  return [
    {
      id: 'page-home',
      slug: 'home',
      title: isEn ? 'Home' : 'خانه',
      hero: { type: 'none' },
      layout: [
        {
          id: 'blk-hero-slider',
          blockType: 'heroSlider',
          autoplayMs: 5500,
          slides: [
            {
              id: 'slide-1',
              eyebrow: isEn ? 'Eshobe Curated Edition' : 'مجموعه ویژه اشوبه',
              title: isEn
                ? 'Selected Timepieces & Goods for Today’s Style'
                : 'ساعت‌ها و کالاهای منتخب برای استایل امروز',
              subtitle: isEn
                ? 'A minimal curated collection of classic watches, handcrafted leather, and artisanal gifts with a clean, fast shopping experience.'
                : 'مجموعه‌ای مینیمال از ساعت‌های کلاسیک، چرم دست‌دوز و هدایای اصیل با تجربه خرید تمیز و سریع.',
              image: { url: '/images/product-classic-watch.jpg', alt: isEn ? 'Classic Ivory Watch' : 'ساعت مچی کلاسیک صفحه عاجی' },
              primaryCta: { label: isEn ? 'Browse Shop' : 'مشاهده فروشگاه', href: '/shop' },
              secondaryCta: { label: isEn ? 'Bestsellers' : 'پرفروش‌ها', href: '#wm-home-bestsellers' },
            },
            {
              id: 'slide-2',
              eyebrow: isEn ? 'Tabriz Leathercraft' : 'چرم طبیعی دست‌دوز',
              title: isEn
                ? 'Vegetable-Tanned Leather Built to Last Years'
                : 'کیف‌های چرم طبیعی با دوخت دستی ماندگار',
              subtitle: isEn
                ? 'Solid brushed brass hardware and double-needle saddle stitching, backed by an 18-month workshop warranty.'
                : 'یراق‌آلات برنجی مات و دوخت دستی دو سوزنه همراه با ۱۸ ماه گارانتی معتبر کارگاه.',
              image: { url: '/images/product-leather-bag.jpg', alt: isEn ? 'Hand-stitched leather bag' : 'کیف چرم طبیعی دست‌دوز' },
              primaryCta: { label: isEn ? 'Shop Leather' : 'مشاهده چرم و اکسسوری', href: '/shop?category=leather' },
              secondaryCta: { label: isEn ? 'Special Offers' : 'تخفیف‌های ویژه', href: '/shop?on_sale=1' },
            },
            {
              id: 'slide-3',
              eyebrow: isEn ? 'Executive Gifting' : 'هدیه مدیریتی و سازمانی',
              title: isEn
                ? 'Walnut Gift Boxes & Ghaenat Sargol Saffron'
                : 'پک‌های هدیه چوب گردو و زعفران ممتاز قائنات',
              subtitle: isEn
                ? 'Ready-to-gift walnut presentation boxes with custom engraving and same-day dispatch.'
                : 'بسته‌بندی اختصاصی چوب گردو با امکان حک لیزری و ارسال سریع به سراسر کشور.',
              image: { url: '/images/product-gift-box.jpg', alt: isEn ? 'Walnut Gift Box' : 'جعبه هدیه چوب گردو' },
              primaryCta: { label: isEn ? 'View Gift Sets' : 'مشاهده پک‌های هدیه', href: '/shop?category=gift-sets' },
              secondaryCta: { label: isEn ? 'Corporate Orders' : 'سفارش سازمانی', href: '/about' },
            },
          ],
        },
        {
          id: 'blk-brands',
          blockType: 'brandCategories',
          heading: isEn ? 'Popular Brands' : 'برندهای محبوب',
          subtitle: isEn
            ? 'Quick selection from our most-visited store brands'
            : 'انتخاب سریع بر اساس برندهای پربازدید فروشگاه',
          items: [
            {
              name: isEn ? 'Citizen Studio' : 'سیتیزن استودیو',
              slug: 'citizen-studio',
              count: 14,
              subtitle: isEn ? 'Classic & Sapphire' : 'ساعت‌های کلاسیک و یاقوتی',
              image: { url: '/images/product-classic-watch.jpg', alt: 'Citizen Studio' },
              href: '/shop?brand=citizen-studio',
            },
            {
              name: isEn ? 'Tabriz Leather' : 'چرم تبریز',
              slug: 'tabriz-leather',
              count: 9,
              subtitle: isEn ? 'Full-grain hand-stitched' : 'چرم طبیعی دست‌دوز',
              image: { url: '/images/product-leather-bag.jpg', alt: 'Tabriz Leather' },
              href: '/shop?brand=tabriz-leather',
            },
            {
              name: isEn ? 'Parseh Atelier' : 'آتلیه پارسه',
              slug: 'parseh-atelier',
              count: 18,
              subtitle: isEn ? 'Fragrance & Gift Boxes' : 'عطر و پک‌های هدیه',
              image: { url: '/images/product-gift-box.jpg', alt: 'Parseh Atelier' },
              href: '/shop?brand=parseh-atelier',
            },
            {
              name: isEn ? 'Seiko Craft' : 'سیکو کرفت',
              slug: 'seiko-craft',
              count: 11,
              subtitle: isEn ? 'Sport Chronographs' : 'کرنوگراف و اسپرت',
              image: { url: '/images/hero-persian-craft.jpg', alt: 'Seiko Craft' },
              href: '/shop?brand=seiko-craft',
            },
          ],
        },
        {
          id: 'blk-recommended',
          blockType: 'productCarousel',
          variant: 'recommended',
          heading: isEn ? 'Recommended for You' : 'پیشنهاد ما',
          intro: isEn
            ? 'Hand-picked pieces with verified authenticity and warranty.'
            : 'محصولات منتخب فروشگاه با ضمانت اصالت و ارسال سریع.',
          populateBy: 'selection',
          limit: 6,
          products: RAW_PRODUCTS.map((p) => ({ id: p.id })),
          viewAllUrl: '/shop',
        },
        {
          id: 'blk-filter-boxes',
          blockType: 'filterBoxes',
          heading: isEn ? 'Quick Shopping Paths' : 'مسیر خرید سریع',
          subtitle: isEn
            ? 'Jump straight to curated price ranges and occasions.'
            : 'بر اساس بودجه یا مناسبت، سریع‌تر به انتخاب دقیق برسید.',
          layout: 'cards_3',
          items: [
            {
              title: isEn ? 'Under 2.5M Toman' : 'تا ۲.۵ میلیون تومان',
              subtitle: isEn ? 'Smart, practical everyday picks' : 'شروع اقتصادی و کاربردی برای خرید مطمئن',
              badge: isEn ? 'Budget Pick' : 'انتخاب اقتصادی',
              buttonText: isEn ? 'Explore' : 'مشاهده',
              href: '/shop?max_price=2500000',
              style: 'dark_card',
              image: { url: '/images/product-saffron-tin.jpg', alt: 'Budget picks' },
            },
            {
              title: isEn ? 'Classic & Minimal' : 'کلاسیک و مینیمال',
              subtitle: isEn ? 'Timeless design for every occasion' : 'طراحی ساده، ماندگار و همیشه قابل استفاده',
              badge: isEn ? 'Signature' : 'استایل ماندگار',
              buttonText: isEn ? 'Explore' : 'مشاهده',
              href: '/shop?style=classic',
              style: 'light_card',
              image: { url: '/images/product-classic-watch.jpg', alt: 'Classic style' },
            },
            {
              title: isEn ? 'Curated Gifts' : 'انتخاب هدیه',
              subtitle: isEn ? 'Safe, memorable gifts in walnut boxes' : 'انتخاب‌های امن و شیک برای مناسبت‌ها',
              badge: isEn ? 'Gift Ready' : 'بسته‌بندی هدیه',
              buttonText: isEn ? 'Explore' : 'مشاهده',
              href: '/shop?category=gift-sets',
              style: 'dark_card',
              image: { url: '/images/product-gift-box.jpg', alt: 'Gift sets' },
            },
          ],
        },
        {
          id: 'blk-bestsellers',
          blockType: 'productCarousel',
          variant: 'bestsellers',
          heading: isEn ? 'Bestsellers' : 'پرفروش‌ها',
          intro: isEn
            ? 'Most popular products chosen by our customers.'
            : 'محبوب‌ترین کالاهایی که بیشترین استقبال خریداران را داشته‌اند.',
          populateBy: 'selection',
          limit: 6,
          products: [...RAW_PRODUCTS].reverse().map((p) => ({ id: p.id })),
          viewAllUrl: '/shop?sort=popular',
        },
        {
          id: 'blk-discounts',
          blockType: 'productCarousel',
          variant: 'discounts',
          heading: isEn ? 'Special Discounted Offers' : 'پیشنهادهای تخفیف‌دار',
          intro: isEn
            ? 'Items currently available at reduced seasonal pricing.'
            : 'محصولاتی که همین حالا با قیمت کمتر و تخفیف ویژه در دسترس‌اند.',
          populateBy: 'selection',
          limit: 6,
          products: RAW_PRODUCTS.filter((p) => p.compareAtPrice && p.compareAtPrice > p.price).map((p) => ({ id: p.id })),
          viewAllUrl: '/shop?on_sale=1',
        },
        {
          id: 'blk-popular-styles',
          blockType: 'popularStyles',
          heading: isEn ? 'Popular Styles' : 'سبک‌های محبوب',
          subtitle: isEn
            ? 'Choose by design language and everyday occasion.'
            : 'بر اساس زبان طراحی و موقعیت استفاده انتخاب کنید.',
          items: [
            {
              title: isEn ? 'Classic' : 'کلاسیک',
              subtitle: isEn ? 'Clean, timeless, and versatile' : 'ساده، ماندگار و همیشه قابل استفاده',
              href: '/shop?style=classic',
              image: { url: '/images/product-classic-watch.jpg', alt: 'Classic' },
            },
            {
              title: isEn ? 'Sport' : 'اسپرت',
              subtitle: isEn ? 'Built for active everyday wear' : 'برای استفاده روزمره و استایل فعال',
              href: '/shop?style=sport',
              image: { url: '/images/hero-persian-craft.jpg', alt: 'Sport' },
            },
            {
              title: isEn ? 'Formal' : 'رسمی',
              subtitle: isEn ? 'Tailored for work and evenings' : 'هماهنگ با استایل کاری و مهمانی',
              href: '/shop?style=formal',
              image: { url: '/images/product-leather-bag.jpg', alt: 'Formal' },
            },
            {
              title: isEn ? 'Gift Editions' : 'هدیه و پک ویژه',
              subtitle: isEn ? 'Ready-to-present signature boxes' : 'پک‌های آماده با بسته‌بندی اختصاصی',
              href: '/shop?style=gift',
              image: { url: '/images/product-gift-box.jpg', alt: 'Gift Editions' },
            },
          ],
        },
        {
          id: 'blk-trust',
          blockType: 'trustSection',
          items: isEn
            ? [
                { icon: 'shield', title: 'Authenticity Guarantee', text: 'Verified selection from trusted workshops & brands' },
                { icon: 'truck', title: 'Fast Dispatch', text: 'Organized packing and same-day national shipping' },
                { icon: 'credit-card', title: 'Secure Checkout', text: 'Clean, fast checkout with verifiable order receipt' },
                { icon: 'headphones', title: 'Purchase Support', text: 'Personal guidance before making your final pick' },
              ]
            : [
                { icon: 'shield', title: 'ضمانت اصالت کالا', text: 'انتخاب مطمئن از محصولات معتبر و تاییدشده' },
                { icon: 'truck', title: 'ارسال سریع', text: 'پردازش و ارسال منظم سفارش‌ها در کمترین زمان' },
                { icon: 'credit-card', title: 'پرداخت امن', text: 'خرید امن با تجربه ساده و رسید رسمی پیگیری' },
                { icon: 'headphones', title: 'پشتیبانی خرید', text: 'راهنمایی تخصصی پیش از انتخاب نهایی شما' },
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
            lexH('h1', isEn ? 'Store Catalogue' : 'فروشگاه محصولات', dir),
            lexP(
              isEn
                ? 'Browse all published products synced with Eshobe CMS. Filter by category, brand, price, or stock.'
                : 'تمامی محصولات فروشگاه با اتصال مستقیم به Eshobe CMS؛ بر اساس دسته‌بندی، برند یا قیمت فیلتر کنید.',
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
          heading: isEn ? 'All Products' : 'همه محصولات',
          populateBy: 'collection',
          limit: 12,
          products: [],
          showSearch: true,
        },
      ],
    },
    {
      id: 'page-about',
      slug: 'about',
      title: isEn ? 'About' : 'درباره ما',
      hero: {
        type: 'lowImpact',
        richText: lexRoot(
          [
            lexH('h1', isEn ? 'About Eshobe Store' : 'درباره فروشگاه اشوبه', dir),
            lexP(
              isEn
                ? 'Combining original Persian craft and refined watches with a fast Payload CMS 3 storefront.'
                : 'ترکیبی از ساعت‌های منتخب، چرم دست‌دوز و تجربه خرید مدرن با مدیریت یکپارچه Eshobe CMS.',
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
                  lexH('h2', isEn ? 'Curated Quality Standard' : 'استاندارد انتخاب کالا', dir),
                  lexP(
                    isEn
                      ? 'Every timepiece, leather bag, and gift box is inspected for finishing, warranty validity, and packaging before listing.'
                      : 'هر ساعت، کیف چرم و جعبه هدیه پیش از عرضه از نظر اصالت، کیفیت ساخت و ضمانت‌نامه به‌دقت بررسی می‌شود.',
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
                  lexH('h2', isEn ? 'Built for Eshobe CMS' : 'طراحی‌شده برای Eshobe CMS', dir),
                  lexP(
                    isEn
                      ? 'Faithful to the original eshobe-ecommerce theme design, rebuilt with shadcn/ui components, GSAP animations, and live Payload CMS APIs.'
                      : 'وفادار به طراحی و امکانات قالب اصلی eshobe-ecommerce، بازسازی‌شده با کامپوننت‌های shadcn/ui، انیمیشن‌های GSAP و APIهای Eshobe CMS.',
                    dir,
                  ),
                ],
                dir,
              ),
              enableLink: true,
              link: { type: 'custom', label: isEn ? 'Visit Shop' : 'مشاهده فروشگاه', url: '/shop' },
            },
          ],
        },
        {
          id: 'blk-team',
          blockType: 'team',
          heading: isEn ? 'Our Team' : 'تیم فروشگاه',
          intro: isEn ? 'The people behind product curation and customer care.' : 'افرادی که اصالت، بسته‌بندی و پشتیبانی سفارش شما را تضمین می‌کنند.',
          members: isEn
            ? [
                { name: 'Hamid Noshady', role: 'Founder & Curator', bio: 'Leads brand partnerships and quality inspection.' },
                { name: 'Maryam Azizi', role: 'Customer Experience', bio: 'Pre-purchase guidance and corporate gift orders.' },
                { name: 'Kaveh Moradi', role: 'Dispatch & Operations', bio: 'Same-day fulfillment and protective packaging.' },
              ]
            : [
                { name: 'حمید نوشادی', role: 'بنیان‌گذار و مدیر محصول', bio: 'مسئول انتخاب برندها و نظارت بر اصالت کالاها.' },
                { name: 'مریم عزیزی', role: 'پشتیبانی و تجربه مشتری', bio: 'مشاوره قبل از خرید و مدیریت سفارش‌های هدیه.' },
                { name: 'کاوه مرادی', role: 'مدیر ارسال و عملیات', bio: 'بسته‌بندی ایمن و هماهنگی ارسال سریع سراسری.' },
              ],
        },
        {
          id: 'blk-faq',
          blockType: 'faq',
          heading: isEn ? 'Frequently Asked Questions' : 'پرسش‌های متداول',
          intro: isEn ? 'Answers about authenticity, warranty, and returns.' : 'پاسخ سریع درباره اصالت، گارانتی و شرایط بازگشت کالا.',
          items: isEn
            ? [
                { question: 'How is product authenticity guaranteed?', answer: lexRoot([lexP('Every order ships with a stamped authenticity card and official workshop/brand warranty.', 'ltr')], 'ltr') },
                { question: 'Can I return an order within 7 days?', answer: lexRoot([lexP('Yes — unused items in original packaging are eligible for a 7-day return or exchange.', 'ltr')], 'ltr') },
              ]
            : [
                { question: 'اصالت کالاها چگونه تضمین می‌شود؟', answer: lexRoot([lexP('تمامی کالاها همراه با کارت ضمانت اصالت و گارانتی معتبر ارسال می‌شوند.', 'rtl')], 'rtl') },
                { question: 'شرایط ضمانت ۷ روزه بازگشت چیست؟', answer: lexRoot([lexP('تا ۷ روز پس از تحویل سفارش، در صورت حفظ بسته‌بندی اولیه امکان تعویض یا بازگشت کالا وجود دارد.', 'rtl')], 'rtl') },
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
            lexH('h1', isEn ? 'Contact & Support' : 'تماس با پشتیبانی', dir),
            lexP(
              isEn
                ? 'Need pre-purchase guidance or help tracking your order? Reach out directly.'
                : 'برای مشاوره پیش از خرید، پیگیری سفارش یا سفارش سازمانی با ما در تماس باشید.',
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
          email: 'support@eshobe.ir',
          address: isEn ? 'Valiasr Ave, No. 428, Tehran' : 'تهران، خیابان ولیعصر، پلاک ۴۲۸، واحد ۳',
          hours: isEn ? 'Sat – Thu, 9:00 – 18:00' : 'شنبه تا پنج‌شنبه، ۹ تا ۱۸',
        },
        {
          id: 'blk-contact-form',
          blockType: 'formBlock',
          enableIntro: true,
          introContent: lexRoot(
            [lexP(isEn ? 'Send us a message and our advisors will respond within one business day.' : 'پیام خود را ثبت کنید؛ کارشناسان ما در کمتر از یک روز کاری پاسخ می‌دهند.', dir)],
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
                  { name: 'name', label: 'Full Name', blockType: 'text', required: true, width: 50, placeholder: 'Your full name' },
                  { name: 'phone', label: 'Phone or Email', blockType: 'text', required: true, width: 50, placeholder: '0912... or email' },
                  { name: 'topic', label: 'Topic', blockType: 'select', required: false, width: 100, options: [{ label: 'Pre-purchase Advice', value: 'advice' }, { label: 'Order Support', value: 'support' }, { label: 'Corporate Orders', value: 'corporate' }] },
                  { name: 'message', label: 'Message', blockType: 'textarea', required: true, width: 100, placeholder: 'How can we help?' },
                ]
              : [
                  { name: 'name', label: 'نام و نام خانوادگی', blockType: 'text', required: true, width: 50, placeholder: 'مثلاً علی رضایی' },
                  { name: 'phone', label: 'شماره تماس یا ایمیل', blockType: 'text', required: true, width: 50, placeholder: '۰۹۱۲xxxxxxx' },
                  { name: 'topic', label: 'موضوع پیام', blockType: 'select', required: false, width: 100, options: [{ label: 'مشاوره قبل از خرید', value: 'advice' }, { label: 'پیگیری سفارش', value: 'support' }, { label: 'سفارش سازمانی', value: 'corporate' }] },
                  { name: 'message', label: 'متن پیام', blockType: 'textarea', required: true, width: 100, placeholder: 'پیام خود را بنویسید…' },
                ],
          },
        },
      ],
    },
  ];
}

const globalStore = globalThis as unknown as {
  __eshobeOrders?: Map<string, CheckoutOrder>;
  __eshobeFingerprints?: Map<string, number>;
  __eshobeSubmissions?: Array<Record<string, unknown>>;
};

export const ORDERS = (globalStore.__eshobeOrders ??= new Map<string, CheckoutOrder>());
const FINGERPRINTS = (globalStore.__eshobeFingerprints ??= new Map<string, number>());
export const FORM_SUBMISSIONS = (globalStore.__eshobeSubmissions ??= []);

export function createMockOrder(payload: Record<string, unknown>): {
  status: number;
  body: Record<string, unknown>;
} {
  if (payload.company) {
    return { status: 400, body: { error: 'invalid_request', message: 'درخواست نامعتبر است.' } };
  }
  const productKey = String(payload.product || '').trim();
  if (!productKey) {
    return { status: 400, body: { error: 'product_required', message: 'محصول انتخاب نشده است.' } };
  }
  const customer = (payload.customer || {}) as Record<string, unknown>;
  const customerName = String(customer.name || '').trim();
  const customerPhone = String(customer.phone || '').trim();
  if (!customerName || !customerPhone) {
    return { status: 400, body: { error: 'customer_required', message: 'لطفاً نام و شماره تماس را وارد کنید.' } };
  }

  const locale = String(payload.locale || 'fa');
  const raw = RAW_PRODUCTS.find((p) => p.id === productKey || p.slug === productKey);
  if (!raw) {
    return { status: 404, body: { error: 'product_not_found', message: 'محصول مورد نظر یافت نشد.' } };
  }
  if (raw.trackInventory && raw.inventory <= 0) {
    return { status: 409, body: { error: 'out_of_stock', message: 'موجودی این کالا به پایان رسیده است.' } };
  }

  const quantity = Math.max(1, Math.min(20, Math.round(Number(payload.quantity || 1))));
  const fingerprint = `${raw.id}:${customerPhone}:${quantity}`;
  const prevTs = FINGERPRINTS.get(fingerprint);
  if (prevTs && Date.now() - prevTs < 15_000) {
    return {
      status: 429,
      body: { error: 'duplicate_order', message: 'این سفارش دقایقی پیش ثبت شده است.' },
    };
  }
  FINGERPRINTS.set(fingerprint, Date.now());

  const orderId = crypto.randomBytes(4).toString('hex').toUpperCase();
  const receiptToken = crypto.randomBytes(6).toString('hex');
  const confirmationUrl = `/checkout/${orderId}?r=${receiptToken}`;
  const loc = /^en/i.test(locale) ? raw.en : raw.fa;

  const order: CheckoutOrder = {
    orderId,
    receiptToken,
    confirmationUrl,
    customerName,
    customerPhone,
    customerNote: customer.note ? String(customer.note).trim() : undefined,
    productId: raw.id,
    productTitle: loc.title,
    quantity,
    unitPrice: raw.price,
    totalAmount: raw.price * quantity,
    currency: 'IRT',
    locale,
    createdAt: new Date().toISOString(),
  };
  ORDERS.set(orderId, order);

  return {
    status: 200,
    body: {
      orderId,
      redirectUrl: null,
      confirmationUrl,
      order,
    },
  };
}
