import {
  adaptLayout,
  adaptProduct,
  adaptSiteBootstrap,
  buildProductSearchParams,
} from './eshobe-adapter';
import type { AdaptedProduct, AdaptedSite, CmsBlock } from './eshobe-types';
import type {
  ShippingCartItem,
  ShippingQuoteResponse,
  ShippingRegionProvince,
} from './eshobe-shipping';

export interface CmsClientOpts {
  base?: string;
  host?: string;
  locale?: string;
}

function buildUrl(path: string, base = ''): string {
  const cleanBase = base.trim().replace(/\/+$/, '');
  return cleanBase ? `${cleanBase}${path}` : path;
}

export async function fetchSiteBootstrap(opts: CmsClientOpts = {}): Promise<AdaptedSite> {
  const locale = opts.locale || 'fa';
  const base = opts.base || '';
  const siteRes = await fetch(
    buildUrl(`/api/site?locale=${encodeURIComponent(locale)}`, base),
    { cache: 'no-store' },
  );
  if (!siteRes.ok) throw new Error(`GET /api/site failed (${siteRes.status})`);
  const descriptor = (await siteRes.json()) as Record<string, unknown>;

  const pagesRes = await fetch(
    buildUrl(`/api/pages?locale=${encodeURIComponent(locale)}&limit=50&depth=2`, base),
    { cache: 'no-store' },
  );
  const pagesJson = pagesRes.ok
    ? ((await pagesRes.json()) as { docs?: Array<Record<string, unknown>> })
    : { docs: [] };
  const pages = Array.isArray(pagesJson.docs) ? pagesJson.docs : [];
  const runtime = (descriptor.themeRuntime || {}) as Record<string, unknown>;
  const bindings = (runtime.bindings || {}) as Record<string, unknown>;
  const homeBinding = bindings.homePage;
  const boundHomeId =
    typeof homeBinding === 'string' || typeof homeBinding === 'number'
      ? String(homeBinding)
      : homeBinding && typeof homeBinding === 'object'
        ? String(
            (homeBinding as Record<string, unknown>).id ||
              (homeBinding as Record<string, unknown>).slug ||
              '',
          )
        : '';
  const homePage =
    (boundHomeId
      ? pages.find(
          (p) => String(p.id || '') === boundHomeId || String(p.slug || '') === boundHomeId,
        )
      : null) ||
    pages.find((p) => p.slug === 'home') ||
    pages[0] ||
    null;

  return adaptSiteBootstrap(descriptor, homePage, pages, {
    host: opts.host,
    base,
    locale,
  });
}

export async function fetchPageBySlug(
  slug: string,
  opts: CmsClientOpts & { mediaOrigin?: string } = {},
): Promise<{ title: string; blocks: CmsBlock[] } | null> {
  const locale = opts.locale || 'fa';
  const base = opts.base || '';
  const q = new URLSearchParams({
    locale,
    'where[slug][equals]': slug,
    limit: '1',
  });
  const res = await fetch(buildUrl(`/api/pages?${q.toString()}`, base), { cache: 'no-store' });
  if (!res.ok) return null;
  const json = (await res.json()) as { docs?: Array<Record<string, unknown>> };
  const page = Array.isArray(json.docs) ? json.docs[0] : null;
  if (!page) return null;

  const { blocks } = adaptLayout(
    Array.isArray(page.layout) ? (page.layout as unknown[]) : [],
    (page.hero as Record<string, unknown>) || null,
    { mediaOrigin: opts.mediaOrigin || base },
  );
  return { title: String(page.title || slug), blocks };
}

export async function fetchProducts(opts: {
  base?: string;
  locale?: string;
  currency?: string;
  mediaOrigin?: string;
  search?: string;
  ids?: string[];
  limit?: number;
}): Promise<AdaptedProduct[]> {
  const params = buildProductSearchParams({
    locale: opts.locale || 'fa',
    search: opts.search,
    ids: opts.ids,
    limit: opts.limit || 12,
  });
  const res = await fetch(buildUrl(`/api/products?${params.toString()}`, opts.base || ''), {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`GET /api/products failed (${res.status})`);
  const json = (await res.json()) as { docs?: Array<Record<string, unknown>> };
  const docs = Array.isArray(json.docs) ? json.docs : [];
  return docs.map((d) =>
    adaptProduct(d, {
      currency: opts.currency || 'IRT',
      mediaOrigin: opts.mediaOrigin || opts.base || '',
    }),
  );
}

export async function fetchProductByKey(
  key: string,
  opts: { base?: string; locale?: string; currency?: string; mediaOrigin?: string },
): Promise<AdaptedProduct | null> {
  const decoded = decodeURIComponent(key);
  const bySlug = buildProductSearchParams({
    locale: opts.locale || 'fa',
    slug: decoded,
    limit: 1,
  });
  const res = await fetch(buildUrl(`/api/products?${bySlug.toString()}`, opts.base || ''), {
    cache: 'no-store',
  });
  if (res.ok) {
    const json = (await res.json()) as { docs?: Array<Record<string, unknown>> };
    const doc = Array.isArray(json.docs) ? json.docs[0] : null;
    if (doc) {
      return adaptProduct(doc, {
        currency: opts.currency || 'IRT',
        mediaOrigin: opts.mediaOrigin || opts.base || '',
      });
    }
  }
  return null;
}

export async function submitCheckoutOrder(
  payload: Record<string, unknown>,
  base = '',
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch(buildUrl('/api/checkout', base), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, data };
}

export async function submitCmsForm(
  payload: { form: string; submissionData: Array<{ field: string; value: string }> },
  base = '',
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch(buildUrl('/api/form-submissions', base), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, data };
}


export async function fetchShippingRegions(base = ''): Promise<ShippingRegionProvince[]> {
  const res = await fetch(buildUrl('/api/checkout/shipping-regions', base), { cache: 'force-cache' });
  if (!res.ok) return [];
  const json = (await res.json()) as { provinces?: ShippingRegionProvince[] };
  return Array.isArray(json.provinces) ? json.provinces : [];
}

export async function fetchShippingQuote(
  payload: {
    items: ShippingCartItem[];
    provinceId: string;
    cityId?: string;
    locale: string;
    couponCode?: string;
  },
  base = '',
): Promise<{ data: ShippingQuoteResponse; ok: boolean; status: number }> {
  const res = await fetch(buildUrl('/api/checkout/shipping-quote', base), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  let data: ShippingQuoteResponse = { ok: false };
  try {
    data = (await res.json()) as ShippingQuoteResponse;
  } catch {
    data = { ok: false };
  }
  return { data, ok: res.ok, status: res.status };
}
