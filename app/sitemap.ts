import type { MetadataRoute } from 'next';
import {
  getServerInitialSite,
  getServerRequestOrigin,
  getServerSitemapData,
} from '@/lib/eshobe-server';
import { toAbsoluteUrl } from '@/lib/eshobe-seo';

export const dynamic = 'force-dynamic';

function parseDate(raw?: string): Date {
  if (!raw) return new Date();
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getServerInitialSite();
  const isSuspended = Boolean(site.status && site.status !== 'active');
  if (isSuspended) return [];

  const origin = await getServerRequestOrigin(site.host);
  const { pages, products } = await getServerSitemapData(site.locale);
  const now = new Date();
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];

  const pushEntry = (
    path: string,
    opts: { lastModified?: Date; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']; priority: number },
  ) => {
    const url = toAbsoluteUrl(origin, path);
    if (seen.has(url)) return;
    seen.add(url);
    entries.push({
      url,
      lastModified: opts.lastModified || now,
      changeFrequency: opts.changeFrequency,
      priority: opts.priority,
    });
  };

  pushEntry('/', { lastModified: now, changeFrequency: 'daily', priority: 1.0 });
  pushEntry('/shop', { lastModified: now, changeFrequency: 'daily', priority: 0.9 });

  for (const page of pages) {
    if (page.noIndex) continue;
    const slug = page.slug.trim();
    if (!slug || slug === 'home' || slug === 'products' || slug === 'shop') continue;
    const path =
      slug === 'about'
        ? '/about'
        : slug === 'contact'
          ? '/contact'
          : `/p/${encodeURIComponent(slug)}`;
    pushEntry(path, {
      lastModified: parseDate(page.updatedAt),
      changeFrequency: 'weekly',
      priority: slug === 'about' || slug === 'contact' ? 0.7 : 0.6,
    });
  }

  for (const product of products) {
    if (product.noIndex) continue;
    const slug = product.slug.trim();
    if (!slug) continue;
    pushEntry(`/products/${encodeURIComponent(slug)}`, {
      lastModified: parseDate(product.updatedAt),
      changeFrequency: 'daily',
      priority: 0.85,
    });
  }

  return entries;
}
