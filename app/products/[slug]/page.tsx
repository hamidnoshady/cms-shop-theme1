import { ProductPageClient } from '@/components/product-page-client';
import { getServerInitialProduct } from '@/lib/eshobe-server';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const initialProduct = getServerInitialProduct(decoded, 'fa', 'IRT');
  return <ProductPageClient slug={decoded} initialProduct={initialProduct} />;
}
