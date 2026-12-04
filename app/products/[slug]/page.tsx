import type { Metadata } from 'next';
import { ProductPageClient } from '@/components/product-page-client';
import { JsonLd } from '@/components/json-ld';
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildProductMetadata,
} from '@/lib/eshobe-seo';
import {
  getServerInitialProduct,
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
  const [origin, product] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialProduct(decoded, site.locale, site.store.currency || 'IRT'),
  ]);

  return buildProductMetadata({ site, origin, product, slug: decoded });
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const [origin, initialProduct] = await Promise.all([
    getServerRequestOrigin(site.host),
    getServerInitialProduct(decoded, site.locale, site.store.currency || 'IRT'),
  ]);
  const isEn = /^en/i.test(site.locale);

  return (
    <>
      {initialProduct ? (
        <>
          <JsonLd
            id="ld-product"
            data={buildProductJsonLd(initialProduct, site, origin)}
          />
          <JsonLd
            id="ld-product-breadcrumb"
            data={buildBreadcrumbJsonLd(
              [
                { name: isEn ? 'Home' : 'خانه', path: '/' },
                { name: isEn ? 'Shop' : 'فروشگاه', path: '/shop' },
                {
                  name: initialProduct.title,
                  path: `/products/${encodeURIComponent(initialProduct.slug)}`,
                },
              ],
              origin,
            )}
          />
        </>
      ) : null}
      <ProductPageClient slug={decoded} initialProduct={initialProduct} />
    </>
  );
}
