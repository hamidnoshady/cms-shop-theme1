import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import {
  getServerInitialProducts,
  getServerInitialSite,
  getServerRequestedLocale,
  getServerRequestOrigin,
} from '@/lib/eshobe-server';
import {
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
  buildShopMetadata,
  buildWebPageJsonLd,
} from '@/lib/eshobe-seo';
import { JsonLd } from '@/components/json-ld';
import { ShopArchiveView } from '@/components/shop-archive-view';

export async function generateMetadata(): Promise<Metadata> {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const origin = await getServerRequestOrigin(site.host);
  return buildShopMetadata({ site, origin, canonicalPath: '/shop' });
}

export default async function ShopPage() {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const [origin, initialProducts] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialProducts(site.locale, site.store.currency || 'IRT'),
  ]);
  const isEn = /^en/i.test(site.locale);
  const catalogTitle = isEn ? 'Shop & Product Catalog' : 'فروشگاه و کاتالوگ محصولات';

  return (
    <>
      <JsonLd
        id="ld-shop-page"
        data={buildWebPageJsonLd({
          type: 'CollectionPage',
          title: catalogTitle,
          pathname: '/shop',
          site,
          origin,
        })}
      />
      <JsonLd
        id="ld-shop-breadcrumb"
        data={buildBreadcrumbJsonLd(
          [
            { name: isEn ? 'Home' : 'خانه', path: '/' },
            { name: isEn ? 'Shop' : 'فروشگاه', path: '/shop' },
          ],
          origin,
        )}
      />
      <JsonLd
        id="ld-shop-items"
        data={buildItemListJsonLd(initialProducts, origin, catalogTitle)}
      />
      <Suspense fallback={null}>
        <ShopArchiveView initialProducts={initialProducts} />
      </Suspense>
    </>
  );
}
