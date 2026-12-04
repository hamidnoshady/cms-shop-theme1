import type { Metadata } from 'next';
import { HomePageView } from '@/components/home-page-view';
import { JsonLd } from '@/components/json-ld';
import { buildCmsPageMetadata, buildFaqJsonLd } from '@/lib/eshobe-seo';
import {
  getServerInitialSite,
  getServerRequestedLocale,
  getServerRequestOrigin,
} from '@/lib/eshobe-server';

export async function generateMetadata(): Promise<Metadata> {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const origin = await getServerRequestOrigin(site.host);
  const brandName = site.branding.displayName || site.store.name || 'Eshobe Store';
  const isEn = /^en/i.test(site.locale);

  return buildCmsPageMetadata({
    site,
    origin,
    pathname: '/',
    fallbackTitle: isEn
      ? `${brandName} – Curated Online Store`
      : `${brandName} – خرید آنلاین ساعت، چرم و هدایای اصیل`,
    fallbackDescription: site.branding.tagline || site.store.description,
    pageSeo: site.homeSeo,
  });
}

export default async function HomePage() {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const faqJsonLd = buildFaqJsonLd(site.blocks);

  return (
    <>
      <JsonLd id="ld-home-faq" data={faqJsonLd} />
      <HomePageView />
    </>
  );
}
