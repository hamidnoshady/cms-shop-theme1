import type { Metadata } from 'next';
import { resolveMediaUrl } from './eshobe-adapter';
import type { AdaptedProduct, AdaptedSite, CmsBlock, SeoMeta } from './eshobe-types';

const DEFAULT_ORIGIN = 'http://localhost:3000';

export interface OriginResolutionInput {
  publicOrigin?: string | null;
  appUrl?: string | null;
  forwardedHost?: string | null;
  forwardedProto?: string | null;
  host?: string | null;
  siteHost?: string | null;
}

function normalizeOriginCandidate(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

function isLocalHostname(host: string): boolean {
  const bare = host.split(':')[0].toLowerCase();
  return (
    bare === 'localhost' ||
    bare === '127.0.0.1' ||
    bare === '0.0.0.0' ||
    bare.endsWith('.localhost') ||
    bare.endsWith('.local')
  );
}

/**
 * Resolves the canonical public origin for metadataBase, canonical URLs,
 * OpenGraph URLs, sitemap.xml, and robots.txt. Never throws.
 */
export function resolveSiteOrigin(input: OriginResolutionInput = {}): string {
  const direct =
    normalizeOriginCandidate(input.publicOrigin) ||
    normalizeOriginCandidate(input.appUrl);
  if (direct) return direct;

  const rawHeaderHost = (input.forwardedHost || input.host || '').split(',')[0].trim();
  if (rawHeaderHost && !rawHeaderHost.startsWith('0.0.0.0')) {
    const rawProto = (input.forwardedProto || '').split(',')[0].trim().toLowerCase();
    const proto =
      rawProto === 'http' || rawProto === 'https'
        ? rawProto
        : isLocalHostname(rawHeaderHost)
          ? 'http'
          : 'https';
    const fromHeader = normalizeOriginCandidate(`${proto}://${rawHeaderHost}`);
    if (fromHeader) return fromHeader;
  }

  const rawSiteHost = (input.siteHost || '').trim();
  if (rawSiteHost) {
    const proto = isLocalHostname(rawSiteHost) ? 'http' : 'https';
    const fromSite = normalizeOriginCandidate(`${proto}://${rawSiteHost}`);
    if (fromSite) return fromSite;
  }

  return DEFAULT_ORIGIN;
}

export function toAbsoluteUrl(origin: string, pathOrUrl?: string | null): string {
  const safeOrigin = normalizeOriginCandidate(origin) || DEFAULT_ORIGIN;
  if (!pathOrUrl) return safeOrigin;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return safeOrigin;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('//')) {
    const proto = safeOrigin.startsWith('http://') ? 'http:' : 'https:';
    return `${proto}${trimmed}`;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${safeOrigin}${normalizedPath}`;
}

export function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function clampMetaDescription(raw?: string | null, maxLen = 160): string {
  const clean = stripHtml(String(raw || ''));
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[\s،,.;:!?-]+$/, '')}…`;
}

export function extractDocSeo(
  doc: Record<string, unknown> | null | undefined,
  mediaOrigin = '',
): SeoMeta | undefined {
  if (!doc || typeof doc !== 'object') return undefined;
  const rawMeta =
    (doc.meta && typeof doc.meta === 'object' ? (doc.meta as Record<string, unknown>) : null) ||
    (doc.seo && typeof doc.seo === 'object' ? (doc.seo as Record<string, unknown>) : null);

  if (!rawMeta) return undefined;

  const title = typeof rawMeta.title === 'string' && rawMeta.title.trim() ? rawMeta.title.trim() : undefined;
  const description =
    typeof rawMeta.description === 'string' && rawMeta.description.trim()
      ? clampMetaDescription(rawMeta.description)
      : undefined;
  const image = resolveMediaUrl(rawMeta.image || rawMeta.ogImage, mediaOrigin);
  const noIndex = Boolean(rawMeta.noIndex || rawMeta.noindex);
  const keywords = Array.isArray(rawMeta.keywords)
    ? rawMeta.keywords.map(String).filter(Boolean)
    : typeof rawMeta.keywords === 'string' && rawMeta.keywords.trim()
      ? rawMeta.keywords
          .split(/[,،]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;

  if (!title && !description && !image && !noIndex && (!keywords || keywords.length === 0)) {
    return undefined;
  }

  return { title, description, image, noIndex, keywords };
}

export function localeToOgLocale(locale?: string): string {
  const base = String(locale || 'fa')
    .split(/[-_]/)[0]
    .toLowerCase();
  if (base === 'fa') return 'fa_IR';
  if (base === 'en') return 'en_US';
  if (base === 'ar') return 'ar_SA';
  return base;
}

export function localeToHrefLang(locale?: string): string {
  const base = String(locale || 'fa')
    .split(/[-_]/)[0]
    .toLowerCase();
  if (base === 'fa') return 'fa-IR';
  if (base === 'en') return 'en-US';
  if (base === 'ar') return 'ar';
  return base;
}

/**
 * Schema.org Offer.priceCurrency requires ISO 4217 currency codes.
 * Storefront display keeps integer IRT untouched per Eshobe THEME_API.md,
 * while structured data converts IRT (Toman) -> IRR (Rial, *10) so Google
 * Rich Results never rejects the currency code.
 */
export function toSchemaPrice(
  amount: number,
  currency = 'IRT',
): { price: string; priceCurrency: string } {
  const code = String(currency || 'IRT').toUpperCase();
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  if (code === 'IRT') {
    return { price: String(safeAmount * 10), priceCurrency: 'IRR' };
  }
  return { price: String(safeAmount), priceCurrency: code };
}

/**
 * Safely serializes JSON-LD for embedding inside <script type="application/ld+json">.
 * Escapes HTML-sensitive characters so untrusted CMS strings cannot break out of the script tag.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function defaultSocialImageUrl(site: AdaptedSite, origin: string): string {
  if (site.branding.socialImage?.src) {
    return toAbsoluteUrl(origin, site.branding.socialImage.src);
  }
  if (site.branding.primaryLogo?.src) {
    return toAbsoluteUrl(origin, site.branding.primaryLogo.src);
  }
  return toAbsoluteUrl(origin, '/images/hero-watches.png');
}

function buildRobots(isSuspended: boolean, noIndex?: boolean): Metadata['robots'] {
  // A showcase deployment is a public demo even when the page's own SEO says
  // indexable; the page-level metadata must not override the demo boundary.
  if (isSuspended || noIndex || process.env.ESHOBE_SHOWCASE === 'true') {
    return {
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    };
  }
  return {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  };
}

export function buildRootSiteMetadata(site: AdaptedSite, origin: string): Metadata {
  const brandName = site.branding.displayName || site.store.name || 'Eshobe Store';
  const isEn = /^en/i.test(site.locale);
  const tagline = clampMetaDescription(
    site.branding.tagline ||
      site.store.description ||
      (isEn
        ? 'Shop curated timepieces, handcrafted leather, and signature gifts with authenticity guarantee and fast delivery.'
        : 'خرید آنلاین ساعت‌های اصیل، چرم دست‌دوز و هدایای منتخب با ضمانت اصالت کالا و ارسال سریع.'),
  );
  const defaultTitle = isEn
    ? `${brandName} – Curated Online Store`
    : `${brandName} – خرید آنلاین ساعت، چرم و هدایای اصیل`;

  const isSuspended = Boolean(site.status && site.status !== 'active');
  const ogImage = defaultSocialImageUrl(site, origin);
  const ogLocale = localeToOgLocale(site.locale);
  const alternateLocales = (site.availableLocales || [])
    .filter((l) => l !== site.locale)
    .map(localeToOgLocale);

  return {
    metadataBase: new URL(resolveSiteOrigin({ publicOrigin: origin })),
    title: {
      default: defaultTitle,
      template: `%s | ${brandName}`,
    },
    description: tagline,
    applicationName: brandName,
    alternates: {
      canonical: toAbsoluteUrl(origin, '/'),
    },
    robots: buildRobots(isSuspended),
    icons: site.branding.favicon?.src
      ? { icon: site.branding.favicon.src, apple: site.branding.favicon.src }
      : undefined,
    openGraph: {
      type: 'website',
      url: toAbsoluteUrl(origin, '/'),
      siteName: brandName,
      title: defaultTitle,
      description: tagline,
      locale: ogLocale,
      alternateLocale: alternateLocales.length > 0 ? alternateLocales : undefined,
      images: [{ url: ogImage, alt: site.branding.socialImage?.alt || brandName }],
    },
    twitter: {
      card: 'summary_large_image',
      title: defaultTitle,
      description: tagline,
      images: [ogImage],
    },
  };
}

export function buildCmsPageMetadata(opts: {
  site: AdaptedSite;
  origin: string;
  pathname: string;
  fallbackTitle: string;
  fallbackDescription?: string;
  pageSeo?: SeoMeta;
  noIndex?: boolean;
}): Metadata {
  const { site, origin, pathname, fallbackTitle, fallbackDescription, pageSeo, noIndex } = opts;
  const brandName = site.branding.displayName || site.store.name || 'Eshobe Store';
  const isSuspended = Boolean(site.status && site.status !== 'active');
  const title = pageSeo?.title || fallbackTitle;
  const description = clampMetaDescription(
    pageSeo?.description || fallbackDescription || site.branding.tagline || site.store.description,
  );
  const canonical = toAbsoluteUrl(origin, pathname);
  const imageUrl = pageSeo?.image?.src
    ? toAbsoluteUrl(origin, pageSeo.image.src)
    : defaultSocialImageUrl(site, origin);
  const imageAlt = pageSeo?.image?.alt || title;
  const fullOgTitle = pathname === '/' ? title : `${title} | ${brandName}`;

  return {
    title: pathname === '/' ? { absolute: title } : title,
    description,
    keywords: pageSeo?.keywords,
    alternates: { canonical },
    robots: buildRobots(isSuspended, noIndex || pageSeo?.noIndex),
    openGraph: {
      type: 'website',
      url: canonical,
      siteName: brandName,
      locale: localeToOgLocale(site.locale),
      title: fullOgTitle,
      description,
      images: [{ url: imageUrl, alt: imageAlt }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullOgTitle,
      description,
      images: [imageUrl],
    },
  };
}

export function buildShopMetadata(opts: {
  site: AdaptedSite;
  origin: string;
  canonicalPath?: string;
}): Metadata {
  const { site, origin, canonicalPath = '/shop' } = opts;
  const isEn = /^en/i.test(site.locale);
  const brandName = site.branding.displayName || site.store.name || 'Eshobe Store';
  const title = isEn ? 'Shop & Product Catalog' : 'فروشگاه و کاتالوگ محصولات';
  const description = isEn
    ? `Browse all authentic watches, handcrafted leather goods, fragrances, and gift sets at ${brandName} with instant search and smart filters.`
    : `مشاهده و خرید همه محصولات ${brandName} شامل ساعت مچی، چرم دست‌دوز، عطر و پک‌های هدیه با فیلتر قیمت، برند و ضمانت اصالت کالا.`;

  return buildCmsPageMetadata({
    site,
    origin,
    pathname: canonicalPath,
    fallbackTitle: title,
    fallbackDescription: description,
  });
}

export function buildProductMetadata(opts: {
  site: AdaptedSite;
  origin: string;
  product: AdaptedProduct | null;
  slug: string;
}): Metadata {
  const { site, origin, product, slug } = opts;
  const isEn = /^en/i.test(site.locale);
  const brandName = site.branding.displayName || site.store.name || 'Eshobe Store';
  const isSuspended = Boolean(site.status && site.status !== 'active');
  const canonical = toAbsoluteUrl(origin, `/products/${encodeURIComponent(product?.slug || slug)}`);

  if (!product) {
    return {
      title: isEn ? 'Product Not Found' : 'محصول یافت نشد',
      description: isEn
        ? `The requested product is unavailable at ${brandName}.`
        : `محصول درخواستی در ${brandName} یافت نشد.`,
      robots: { index: false, follow: false },
    };
  }

  const title = product.seo?.title || product.title;
  const fallbackDesc = [
    product.description,
    product.brand ? (isEn ? `Brand: ${product.brand}` : `برند: ${product.brand}`) : '',
    product.guarantee || '',
  ]
    .filter(Boolean)
    .join(' — ');
  const description = clampMetaDescription(
    product.seo?.description || fallbackDesc || site.store.description,
  );
  const imageSrc =
    product.seo?.image?.src || product.image?.src || product.gallery[0]?.src || undefined;
  const imageUrl = imageSrc ? toAbsoluteUrl(origin, imageSrc) : defaultSocialImageUrl(site, origin);
  const imageAlt = product.seo?.image?.alt || product.image?.alt || product.title;
  const ogTitle = `${title} | ${brandName}`;

  return {
    title,
    description,
    keywords: product.seo?.keywords,
    alternates: { canonical },
    robots: buildRobots(isSuspended, product.seo?.noIndex),
    openGraph: {
      type: 'website',
      url: canonical,
      siteName: brandName,
      locale: localeToOgLocale(site.locale),
      title: ogTitle,
      description,
      images: [{ url: imageUrl, alt: imageAlt }],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description,
      images: [imageUrl],
    },
  };
}

export function buildPrivateRouteMetadata(opts: {
  site: AdaptedSite;
  origin: string;
  pathname: string;
  title: string;
  description: string;
}): Metadata {
  const { site, origin, pathname, title, description } = opts;
  return {
    title,
    description: clampMetaDescription(description),
    alternates: { canonical: toAbsoluteUrl(origin, pathname) },
    robots: {
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    },
  };
}

export function buildStoreOrganizationJsonLd(site: AdaptedSite, origin: string) {
  const brandName = site.branding.displayName || site.store.name || 'Eshobe Store';
  const url = toAbsoluteUrl(origin, '/');
  const logo = site.branding.primaryLogo?.src
    ? toAbsoluteUrl(origin, site.branding.primaryLogo.src)
    : undefined;
  const image = defaultSocialImageUrl(site, origin);
  const schemaCurrency =
    String(site.store.currency || 'IRT').toUpperCase() === 'IRT'
      ? 'IRR'
      : String(site.store.currency || 'IRR').toUpperCase();

  return {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: brandName,
    url,
    description: clampMetaDescription(site.branding.tagline || site.store.description),
    image,
    ...(logo ? { logo } : {}),
    currenciesAccepted: schemaCurrency,
  };
}

export function buildWebSiteJsonLd(site: AdaptedSite, origin: string) {
  const brandName = site.branding.displayName || site.store.name || 'Eshobe Store';
  const url = toAbsoluteUrl(origin, '/');

  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: brandName,
    url,
    inLanguage: localeToHrefLang(site.locale),
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${toAbsoluteUrl(origin, '/shop')}?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildProductJsonLd(
  product: AdaptedProduct,
  site: AdaptedSite,
  origin: string,
) {
  const url = toAbsoluteUrl(origin, `/products/${encodeURIComponent(product.slug)}`);
  const images = (product.gallery.length > 0 ? product.gallery : product.image ? [product.image] : [])
    .map((m) => toAbsoluteUrl(origin, m.src));
  const { price, priceCurrency } = toSchemaPrice(product.price, product.currency);
  const sellerName = site.branding.displayName || site.store.name || 'Eshobe Store';

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: clampMetaDescription(product.description, 320),
    url,
    ...(images.length > 0 ? { image: images } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    ...(product.category ? { category: product.category } : {}),
    offers: {
      '@type': 'Offer',
      url,
      price,
      priceCurrency,
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: sellerName,
      },
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
  origin: string,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(origin, item.path),
    })),
  };
}

export function buildItemListJsonLd(
  products: AdaptedProduct[],
  origin: string,
  name: string,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: products.length,
    itemListElement: products.slice(0, 24).map((p, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      url: toAbsoluteUrl(origin, `/products/${encodeURIComponent(p.slug)}`),
      name: p.title,
    })),
  };
}

export function buildFaqJsonLd(blocks: CmsBlock[]) {
  const faqEntities: Array<{
    '@type': 'Question';
    name: string;
    acceptedAnswer: { '@type': 'Answer'; text: string };
  }> = [];

  for (const block of blocks) {
    if (block.type !== 'faq') continue;
    for (const item of block.items) {
      const q = item.question.trim();
      const a = stripHtml(item.answerHtml);
      if (q && a) {
        faqEntities.push({
          '@type': 'Question',
          name: q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: a,
          },
        });
      }
    }
  }

  if (faqEntities.length === 0) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqEntities,
  };
}

export function buildWebPageJsonLd(opts: {
  type?: 'WebPage' | 'AboutPage' | 'ContactPage' | 'CollectionPage';
  title: string;
  description?: string;
  pathname: string;
  site: AdaptedSite;
  origin: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': opts.type || 'WebPage',
    name: opts.title,
    description: clampMetaDescription(
      opts.description || opts.site.branding.tagline || opts.site.store.description,
    ),
    url: toAbsoluteUrl(opts.origin, opts.pathname),
    inLanguage: localeToHrefLang(opts.site.locale),
    isPartOf: {
      '@type': 'WebSite',
      name: opts.site.branding.displayName || opts.site.store.name,
      url: toAbsoluteUrl(opts.origin, '/'),
    },
  };
}
