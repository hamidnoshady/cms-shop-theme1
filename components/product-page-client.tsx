'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchProductByKey } from '@/lib/eshobe-client';
import type { AdaptedProduct } from '@/lib/eshobe-types';
import { ProductDetailView } from './product-detail-view';
import { useStore } from './store-provider';

export function ProductPageClient({
  slug,
  initialProduct = null,
}: {
  slug: string;
  initialProduct?: AdaptedProduct | null;
}) {
  const { locale, isEn, base, site } = useStore();
  const [product, setProduct] = useState<AdaptedProduct | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const currency = site?.store?.currency || 'IRT';

  useEffect(() => {
    if (initialProduct && locale === 'fa' && !base) {
      setProduct(initialProduct);
      setLoading(false);
      return;
    }

    let cancelled = false;
    if (!product) setLoading(true);
    fetchProductByKey(slug, {
      locale,
      base,
      currency,
      mediaOrigin: site?.mediaOrigin,
    })
      .then((item) => {
        if (!cancelled) setProduct(item);
      })
      .catch(() => {
        if (!cancelled && !initialProduct) setProduct(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, locale, base, currency, site?.mediaOrigin, initialProduct]);

  if (loading && !product) {
    return (
      <div className="grid gap-10 py-10 lg:grid-cols-12">
        <Skeleton className="lg:col-span-7 aspect-[4/3] rounded-2xl" />
        <Skeleton className="lg:col-span-5 h-[420px] rounded-2xl" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="py-16">
        <Card className="mx-auto max-w-md border border-border bg-card shadow-none">
          <CardContent className="p-8 text-center space-y-4">
            <h1 className="font-heading text-2xl font-bold text-foreground">
              {isEn ? 'Product Not Found' : 'محصول یافت نشد'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isEn
                ? 'This product may have been removed or moved.'
                : 'این محصول در حال حاضر در فروشگاه موجود نیست.'}
            </p>
            <Link href="/shop">
              <Button className="mt-2">{isEn ? 'Browse Catalogue' : 'مشاهده همه محصولات'}</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <ProductDetailView product={product} />;
}
