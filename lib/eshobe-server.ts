import { cookies, headers } from 'next/headers';
import {
  adaptLayout,
  adaptProduct,
  adaptSiteBootstrap,
  normalizeCmsHref,
} from './eshobe-adapter';
import {
  getMockDescriptor,
  getMockPages,
  getUpstreamCmsConfig,
  RAW_PRODUCTS,
  serializeMockProduct,
} from './eshobe-mock';
import { extractDocSeo, resolveSiteOrigin } from './eshobe-seo';
import type { AdaptedProduct, AdaptedSite, CmsBlock, NavItem, SeoMeta } from './eshobe-types';

export interface ServerPageData {
  title: string;
  slug: string;
  updatedAt?: string;
  seo?: SeoMeta;
  blocks: CmsBlock[];
}

export interface SitemapSourceData {
  pages: Array<{ slug: string; updatedAt?: string; noIndex?: boolean }>;
  products: Array<{ slug: string; updatedAt?: string; noIndex?: boolean }>;
}

export async function getServerRequestedLocale(): Promise<string | undefined> {
  try {
    const jar = await cookies();
    return jar.get('eshobe_locale')?.value?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function getServerRequestOrigin(siteHost?: string): Promise<string> {
  let forwardedHost: string | null = null;
  let forwardedProto: string | null = null;
  let host: string | null = null;
  try {
    const h = await headers();
    forwardedHost = h.get('x-forwarded-host');
    forwardedProto = h.get('x-forwarded-proto');
    host = h.get('host');
  } catch {
    // Non-request context fallback
  }
  return resolveSiteOrigin({
    publicOrigin: process.env.ESHOBE_PUBLIC_ORIGIN,
    appUrl: process.env.APP_URL,
    forwardedHost,
    forwardedProto,
    host,
    siteHost: siteHost || process.env.ESHOBE_SITE_DOMAIN,
  });
}

async function fetchCmsJson<T>(pathnameWithSearch: string): Promise<T | null> {
  const { url, host, apiKey, siteDomain } = getUpstreamCmsConfig();
  if (!url) return null;

  const target = new URL(pathnameWithSearch, url);
  if (
    apiKey &&
    ['/api/pages', '/api/products', '/api/posts'].includes(target.pathname) &&
    !target.searchParams.has('where[_status][equals]')
  ) {
    target.searchParams.set('where[_status][equals]', 'published');
  }

  const reqHeaders: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) {
    reqHeaders.Authorization = `Bearer ${apiKey}`;
    if (siteDomain) reqHeaders['X-Forwarded-Host'] = siteDomain;
  } else if (host) {
    reqHeaders.Host = host;
  }

  try {
    const res = await fetch(target.toString(), {
      headers: reqHeaders,
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function mapMenuDocToNavItems(menuDoc: Record<string, unknown> | undefined): NavItem[] {
  if (!menuDoc) return [];
  const rawItems = Array.isArray(menuDoc.items) ? menuDoc.items : [];
  const out: NavItem[] = [];
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const link = (item.link && typeof item.link === 'object'
      ? item.link
      : item) as Record<string, unknown>;
    const label = String(item.label || link.label || '').trim();
    if (!label) continue;
    let href = '';
    if (typeof link.url === 'string' && link.url.trim()) {
      href = link.url.trim();
    } else if (link.reference && typeof link.reference === 'object') {
      const ref = link.reference as Record<string, unknown>;
      const val = ref.value as Record<string, unknown> | undefined;
      const slug = String(val?.slug || '').trim();
      const relationTo = String(ref.relationTo || 'pages');
      if (slug) {
        if (relationTo === 'products') href = `/products/${encodeURIComponent(slug)}`;
        else if (slug === 'home') href = '/';
        else if (slug === 'products') href = '/shop';
        else href = `/p/${encodeURIComponent(slug)}`;
      }
    }
    if (!href) continue;
    const normalized = normalizeCmsHref(href);
    out.push({
      label,
      href: normalized,
      hasMegaMenu: normalized === '/shop' || normalized === '/products',
    });
  }
  return out;
}

function pickBoundPage(
  pages: Array<Record<string, unknown>>,
  binding: unknown,
  fallbackSlug: string,
): Record<string, unknown> | null {
  if (binding) {
    const boundId =
      typeof binding === 'string' || typeof binding === 'number'
        ? String(binding)
        : typeof binding === 'object' && binding !== null
          ? String(
              (binding as Record<string, unknown>).id ||
                (binding as Record<string, unknown>).slug ||
                '',
            )
          : '';
    if (boundId) {
      const byBinding = pages.find(
        (p) => String(p.id || '') === boundId || String(p.slug || '') === boundId,
      );
      if (byBinding) return byBinding;
    }
  }
  return pages.find((p) => String(p.slug || '') === fallbackSlug) || null;
}

async function fetchMenusForLocation(
  descriptor: Record<string, unknown>,
  locale: string,
): Promise<{ headerNav?: NavItem[]; footerNav?: NavItem[] }> {
  const menusMeta = descriptor.menus as
    | { items?: Array<{ slug?: string; location?: string; locations?: string[] }> }
    | undefined;
  const items = Array.isArray(menusMeta?.items) ? menusMeta.items : [];
  if (items.length === 0) return {};

  const findSlug = (loc: string) =>
    items.find(
      (m) =>
        m.location === loc ||
        (Array.isArray(m.locations) && m.locations.includes(loc)),
    )?.slug;

  const headerSlug = findSlug('header');
  const footerSlug = findSlug('footer');

  const [headerRes, footerRes] = await Promise.all([
    headerSlug
      ? fetchCmsJson<{ docs?: Array<Record<string, unknown>> }>(
          `/api/menus?where[and][0][slug][equals]=${encodeURIComponent(headerSlug)}&where[and][1][isActive][equals]=true&locale=${encodeURIComponent(locale)}&depth=1&limit=1`,
        )
      : Promise.resolve(null),
    footerSlug
      ? fetchCmsJson<{ docs?: Array<Record<string, unknown>> }>(
          `/api/menus?where[and][0][slug][equals]=${encodeURIComponent(footerSlug)}&where[and][1][isActive][equals]=true&locale=${encodeURIComponent(locale)}&depth=1&limit=1`,
        )
      : Promise.resolve(null),
  ]);

  return {
    headerNav: mapMenuDocToNavItems(headerRes?.docs?.[0]),
    footerNav: mapMenuDocToNavItems(footerRes?.docs?.[0]),
  };
}

export async function getServerInitialSite(requestedLocale?: string): Promise<AdaptedSite> {
  const envDefaultLocale = (process.env.ESHOBE_DEFAULT_LOCALE || 'fa').trim() || 'fa';
  const liveDescriptor = await fetchCmsJson<Record<string, unknown>>('/api/site');

  if (liveDescriptor) {
    const available = Array.isArray(liveDescriptor.availableLocales)
      ? liveDescriptor.availableLocales.map(String)
      : [String(liveDescriptor.defaultLocale || envDefaultLocale)];
    const defaultLocale = String(liveDescriptor.defaultLocale || envDefaultLocale);
    const locale =
      requestedLocale && available.includes(requestedLocale)
        ? requestedLocale
        : defaultLocale;

    const [pagesJson, menus] = await Promise.all([
      fetchCmsJson<{ docs?: Array<Record<string, unknown>> }>(
        `/api/pages?locale=${encodeURIComponent(locale)}&limit=50&depth=2`,
      ),
      fetchMenusForLocation(liveDescriptor, locale),
    ]);

    const pages = Array.isArray(pagesJson?.docs) ? pagesJson.docs : [];
    const runtime = (liveDescriptor.themeRuntime || {}) as Record<string, unknown>;
    const bindings = (runtime.bindings || {}) as Record<string, unknown>;
    const homePage = pickBoundPage(pages, bindings.homePage, 'home') || pages[0] || null;

    // Keep media same-origin via /api/[...path] proxy so private/internal CMS media always loads cleanly.
    const patchedDescriptor: Record<string, unknown> = {
      ...liveDescriptor,
      media: {
        ...((liveDescriptor.media as Record<string, unknown>) || {}),
        origin: '',
      },
    };

    return adaptSiteBootstrap(patchedDescriptor, homePage, pages, {
      locale,
      host: String(liveDescriptor.domain || process.env.ESHOBE_SITE_DOMAIN || 'shop.localhost'),
      headerNav: menus.headerNav,
      footerNav: menus.footerNav,
    });
  }

  const locale = requestedLocale || envDefaultLocale;
  const descriptor = getMockDescriptor(locale);
  const pages = getMockPages(locale);
  const homePage = pages.find((p) => p.slug === 'home') || pages[0] || null;
  return adaptSiteBootstrap(
    descriptor as unknown as Record<string, unknown>,
    homePage as unknown as Record<string, unknown>,
    pages as unknown as Array<Record<string, unknown>>,
    { locale, host: process.env.ESHOBE_SITE_DOMAIN || 'shop.localhost' },
  );
}

export async function getServerInitialProducts(
  locale = 'fa',
  currency = 'IRT',
): Promise<AdaptedProduct[]> {
  const live = await fetchCmsJson<{ docs?: Array<Record<string, unknown>> }>(
    `/api/products?locale=${encodeURIComponent(locale)}&limit=24&depth=1&sort=-createdAt`,
  );
  if (live && Array.isArray(live.docs)) {
    return live.docs.map((doc) => adaptProduct(doc, { currency, mediaOrigin: '' }));
  }

  return RAW_PRODUCTS.map((raw) =>
    adaptProduct(serializeMockProduct(raw, locale) as unknown as Record<string, unknown>, {
      currency,
      mediaOrigin: '',
    }),
  );
}

export async function getServerInitialPage(
  slug: string,
  locale = 'fa',
): Promise<ServerPageData | null> {
  const live = await fetchCmsJson<{ docs?: Array<Record<string, unknown>> }>(
    `/api/pages?locale=${encodeURIComponent(locale)}&where[slug][equals]=${encodeURIComponent(slug)}&depth=2&limit=1`,
  );
  if (live && Array.isArray(live.docs)) {
    const page = live.docs[0];
    if (!page) return null;
    const { blocks } = adaptLayout(
      Array.isArray(page.layout) ? (page.layout as unknown[]) : [],
      (page.hero as Record<string, unknown>) || null,
      { mediaOrigin: '' },
    );
    return {
      title: String(page.title || slug),
      slug: String(page.slug || slug),
      updatedAt: page.updatedAt ? String(page.updatedAt) : undefined,
      seo: extractDocSeo(page, ''),
      blocks,
    };
  }

  const pages = getMockPages(locale);
  const page = pages.find((p) => p.slug === slug);
  if (!page) return null;
  const { blocks } = adaptLayout(
    Array.isArray(page.layout) ? (page.layout as unknown[]) : [],
    (page.hero as unknown as Record<string, unknown>) || null,
    { mediaOrigin: '' },
  );
  return {
    title: String(page.title || slug),
    slug: String(page.slug || slug),
    seo: extractDocSeo(page as unknown as Record<string, unknown>, ''),
    blocks,
  };
}

export async function getServerInitialProduct(
  key: string,
  locale = 'fa',
  currency = 'IRT',
): Promise<AdaptedProduct | null> {
  const decoded = decodeURIComponent(key);
  const live = await fetchCmsJson<{ docs?: Array<Record<string, unknown>> }>(
    `/api/products?locale=${encodeURIComponent(locale)}&where[slug][equals]=${encodeURIComponent(decoded)}&depth=1&limit=1`,
  );
  if (live && Array.isArray(live.docs)) {
    const doc = live.docs[0];
    if (doc) return adaptProduct(doc, { currency, mediaOrigin: '' });
    return null;
  }

  const raw = RAW_PRODUCTS.find((p) => p.slug === decoded || p.id === decoded);
  if (!raw) return null;
  return adaptProduct(serializeMockProduct(raw, locale) as unknown as Record<string, unknown>, {
    currency,
    mediaOrigin: '',
  });
}

export async function getServerSitemapData(locale = 'fa'): Promise<SitemapSourceData> {
  const [livePages, liveProducts] = await Promise.all([
    fetchCmsJson<{ docs?: Array<Record<string, unknown>> }>(
      `/api/pages?locale=${encodeURIComponent(locale)}&limit=200&depth=0`,
    ),
    fetchCmsJson<{ docs?: Array<Record<string, unknown>> }>(
      `/api/products?locale=${encodeURIComponent(locale)}&limit=500&depth=0`,
    ),
  ]);

  const pages =
    livePages && Array.isArray(livePages.docs)
      ? livePages.docs
          .filter((d) => typeof d.slug === 'string' && d.slug.trim())
          .map((d) => ({
            slug: String(d.slug),
            updatedAt: d.updatedAt ? String(d.updatedAt) : undefined,
            noIndex: extractDocSeo(d, '')?.noIndex,
          }))
      : getMockPages(locale).map((p) => ({
          slug: p.slug,
          updatedAt: undefined,
          noIndex: false,
        }));

  const products =
    liveProducts && Array.isArray(liveProducts.docs)
      ? liveProducts.docs
          .filter((d) => typeof d.slug === 'string' && d.slug.trim())
          .map((d) => ({
            slug: String(d.slug),
            updatedAt: d.updatedAt ? String(d.updatedAt) : undefined,
            noIndex: extractDocSeo(d, '')?.noIndex,
          }))
      : RAW_PRODUCTS.map((p) => ({
          slug: p.slug,
          updatedAt: undefined,
          noIndex: false,
        }));

  return { pages, products };
}
