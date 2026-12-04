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
} from '@/lib/eshobe-seo';
import { JsonLd } from '@/components/json-ld';
import { ShopArchiveView } from '@/components/shop-archive-view';

export async function generateMetadata(): Promise<Metadata> {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const origin = await getServerRequestOrigin(site.host);
  // Canonicalize /products to /shop to prevent duplicate catalog indexing
  return buildShopMetadata({ site, origin, canonicalPath: '/shop' });
}

export default async function ProductsPage() {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const [origin, initialProducts] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialProducts(site.locale, site.store.currency || 'IRT'),
  ]);
  const isEn = /^en/i.test(site.locale);

  return (
    <>
      <JsonLd
        id="ld-products-breadcrumb"
        data={buildBreadcrumbJsonLd(
          [
            { name: isEn ? 'Home' : 'خانه', path: '/' },
            { name: isEn ? 'Shop' : 'فروشگاه', path: '/shop' },
          ],
          origin,
        )}
      />
      <JsonLd
        id="ld-products-items"
        data={buildItemListJsonLd(
          initialProducts,
          origin,
          isEn ? 'Product Catalog' : 'کاتالوگ محصولات',
        )}
      />
      <Suspense fallback={null}>
        <ShopArchiveView initialProducts={initialProducts} />
      </Suspense>
    </>
  );
}
