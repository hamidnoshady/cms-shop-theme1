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
    getServerInitialPage('contact', site.locale),
  ]);
  const isEn = /^en/i.test(site.locale);
  const brandName = site.branding.displayName || site.store.name;

  return buildCmsPageMetadata({
    site,
    origin,
    pathname: '/contact',
    fallbackTitle: page?.title || (isEn ? 'Contact Us' : 'تماس با ما'),
    fallbackDescription: isEn
      ? `Get in touch with ${brandName} support for pre-purchase consultation, order tracking, and warranty assistance.`
      : `راه‌های ارتباطی و پشتیبانی ${brandName} برای مشاوره پیش از خرید، پیگیری سفارش و خدمات پس از فروش.`,
    pageSeo: page?.seo,
  });
}

export default async function ContactPage() {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const [origin, initialPage] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialPage('contact', site.locale),
  ]);
  const isEn = /^en/i.test(site.locale);
  const pageTitle = initialPage?.title || (isEn ? 'Contact Us' : 'تماس با ما');

  return (
    <>
      <JsonLd
        id="ld-contact-page"
        data={buildWebPageJsonLd({
          type: 'ContactPage',
          title: initialPage?.seo?.title || pageTitle,
          description: initialPage?.seo?.description,
          pathname: '/contact',
          site,
          origin,
        })}
      />
      <JsonLd
        id="ld-contact-breadcrumb"
        data={buildBreadcrumbJsonLd(
          [
            { name: isEn ? 'Home' : 'خانه', path: '/' },
            { name: pageTitle, path: '/contact' },
          ],
          origin,
        )}
      />
      <JsonLd id="ld-contact-faq" data={initialPage ? buildFaqJsonLd(initialPage.blocks) : null} />
      <CmsPageView slug="contact" initialBlocks={initialPage?.blocks ?? null} />
    </>
  );
}
