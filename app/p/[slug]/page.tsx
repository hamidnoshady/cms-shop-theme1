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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const [origin, page] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialPage(decoded, site.locale),
  ]);
  const isEn = /^en/i.test(site.locale);

  if (!page) {
    return {
      title: isEn ? 'Page Not Found' : 'صفحه یافت نشد',
      robots: { index: false, follow: false },
    };
  }

  return buildCmsPageMetadata({
    site,
    origin,
    pathname: `/p/${encodeURIComponent(page.slug)}`,
    fallbackTitle: page.title,
    pageSeo: page.seo,
  });
}

export default async function DynamicCmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const [origin, initialPage] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialPage(decoded, site.locale),
  ]);
  const isEn = /^en/i.test(site.locale);
  const pathname = `/p/${encodeURIComponent(initialPage?.slug || decoded)}`;

  return (
    <>
      {initialPage ? (
        <>
          <JsonLd
            id="ld-cms-page"
            data={buildWebPageJsonLd({
              type: 'WebPage',
              title: initialPage.seo?.title || initialPage.title,
              description: initialPage.seo?.description,
              pathname,
              site,
              origin,
            })}
          />
          <JsonLd
            id="ld-cms-breadcrumb"
            data={buildBreadcrumbJsonLd(
              [
                { name: isEn ? 'Home' : 'خانه', path: '/' },
                { name: initialPage.title, path: pathname },
              ],
              origin,
            )}
          />
          <JsonLd id="ld-cms-faq" data={buildFaqJsonLd(initialPage.blocks)} />
        </>
      ) : null}
      <CmsPageView slug={decoded} initialBlocks={initialPage?.blocks ?? null} />
    </>
  );
}
