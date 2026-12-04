import React, { Suspense } from 'react';
import { getServerInitialProducts } from '@/lib/eshobe-server';
import { ShopArchiveView } from '@/components/shop-archive-view';

export default function ShopPage() {
  const initialProducts = getServerInitialProducts('fa', 'IRT');
  return (
    <Suspense fallback={null}>
      <ShopArchiveView initialProducts={initialProducts} />
    </Suspense>
  );
}
