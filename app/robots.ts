import type { MetadataRoute } from 'next';
import { getServerInitialSite, getServerRequestOrigin } from '@/lib/eshobe-server';
import { toAbsoluteUrl } from '@/lib/eshobe-seo';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await getServerInitialSite();
  const origin = await getServerRequestOrigin(site.host);
  const isSuspended = Boolean(site.status && site.status !== 'active');

  if (isSuspended || process.env.ESHOBE_SHOWCASE === 'true') {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/cart', '/checkout', '/account', '/wishlist'],
      },
    ],
    sitemap: toAbsoluteUrl(origin, '/sitemap.xml'),
    host: origin,
  };
}
