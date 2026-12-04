import { adaptLayout, adaptProduct, adaptSiteBootstrap } from './eshobe-adapter';
import { getMockDescriptor, getMockPages, RAW_PRODUCTS, serializeMockProduct } from './eshobe-mock';
import type { AdaptedProduct, AdaptedSite, CmsBlock } from './eshobe-types';

export function getServerInitialSite(locale = 'fa'): AdaptedSite {
  const descriptor = getMockDescriptor(locale);
  const pages = getMockPages(locale);
  const homePage = pages.find((p) => p.slug === 'home') || pages[0] || null;
  return adaptSiteBootstrap(
    descriptor as unknown as Record<string, unknown>,
    homePage as unknown as Record<string, unknown>,
    pages as unknown as Array<Record<string, unknown>>,
    { locale, host: 'shop.localhost' },
  );
}

export function getServerInitialProducts(locale = 'fa', currency = 'IRT'): AdaptedProduct[] {
  return RAW_PRODUCTS.map((raw) =>
    adaptProduct(serializeMockProduct(raw, locale) as unknown as Record<string, unknown>, {
      currency,
      mediaOrigin: '',
    }),
  );
}

export function getServerInitialPage(
  slug: string,
  locale = 'fa',
): { title: string; blocks: CmsBlock[] } | null {
  const pages = getMockPages(locale);
  const page = pages.find((p) => p.slug === slug);
  if (!page) return null;
  const { blocks } = adaptLayout(
    Array.isArray(page.layout) ? (page.layout as unknown[]) : [],
    (page.hero as unknown as Record<string, unknown>) || null,
    { mediaOrigin: '' },
  );
  return { title: String(page.title || slug), blocks };
}

export function getServerInitialProduct(
  key: string,
  locale = 'fa',
  currency = 'IRT',
): AdaptedProduct | null {
  const decoded = decodeURIComponent(key);
  const raw = RAW_PRODUCTS.find((p) => p.slug === decoded || p.id === decoded);
  if (!raw) return null;
  return adaptProduct(serializeMockProduct(raw, locale) as unknown as Record<string, unknown>, {
    currency,
    mediaOrigin: '',
  });
}
