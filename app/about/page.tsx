import type { Metadata } from 'next';
import { CmsPageView } from '@/components/cms-page-view';
import { JsonLd } from '@/components/json-ld';
import {
  buildBreadcrumbJsonLd,
  buildCmsPageMetadata,
  buildFaqJsonLd,
  buildWebPageJsonLd,
} from '@/lib/eshobe-seo';
import {
  getServerInitialPage,
  getServerInitialSite,
  getServerRequestedLocale,
  getServerRequestOrigin,
} from '@/lib/eshobe-server';

export async function generateMetadata(): Promise<Metadata> {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const [origin, page] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialPage('about', site.locale),
  ]);
  const isEn = /^en/i.test(site.locale);
  const brandName = site.branding.displayName || site.store.name;

  return buildCmsPageMetadata({
    site,
    origin,
    pathname: '/about',
    fallbackTitle: page?.title || (isEn ? 'About Us' : 'درباره ما'),
    fallbackDescription: isEn
      ? `Learn more about ${brandName}, our authenticity standards, craftsmanship, and customer guarantee.`
      : `آشنایی با داستان ${brandName}، استاندارد اصالت کالا، کیفیت ساخت و تعهد ما به رضایت مشتریان.`,
    pageSeo: page?.seo,
  });
}

export default async function AboutPage() {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const [origin, initialPage] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialPage('about', site.locale),
  ]);
  const isEn = /^en/i.test(site.locale);
  const pageTitle = initialPage?.title || (isEn ? 'About Us' : 'درباره ما');

  return (
    <>
      <JsonLd
        id="ld-about-page"
        data={buildWebPageJsonLd({
          type: 'AboutPage',
          title: initialPage?.seo?.title || pageTitle,
          description: initialPage?.seo?.description,
          pathname: '/about',
          site,
          origin,
        })}
      />
      <JsonLd
        id="ld-about-breadcrumb"
        data={buildBreadcrumbJsonLd(
          [
            { name: isEn ? 'Home' : 'خانه', path: '/' },
            { name: pageTitle, path: '/about' },
          ],
          origin,
        )}
      />
      <JsonLd id="ld-about-faq" data={initialPage ? buildFaqJsonLd(initialPage.blocks) : null} />
      <CmsPageView slug="about" initialBlocks={initialPage?.blocks ?? null} />
    </>
  );
}
