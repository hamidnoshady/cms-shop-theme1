import type { MetadataRoute } from 'next';
import { dirFor } from '@/lib/eshobe-adapter';
import { getServerInitialSite, getServerRequestedLocale } from '@/lib/eshobe-server';

export const dynamic = 'force-dynamic';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const name = site.branding.displayName || site.store.name || 'Eshobe Store';
  const shortName = site.branding.shortName || name;
  const description = site.branding.tagline || site.store.description;
  const dir = dirFor(site.locale);

  return {
    name,
    short_name: shortName,
    description,
    start_url: '/',
    display: 'standalone',
    dir,
    lang: site.locale.split(/[-_]/)[0].toLowerCase(),
    background_color: site.theme.background || '#F6F5F2',
    theme_color: site.theme.primary || '#111827',
    icons: site.branding.favicon?.src
      ? [{ src: site.branding.favicon.src, sizes: 'any' }]
      : undefined,
  };
}
