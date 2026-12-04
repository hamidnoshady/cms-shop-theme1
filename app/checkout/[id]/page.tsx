import { ORDERS } from '@/lib/eshobe-mock';
import { CheckoutReceiptView } from '@/components/checkout-receipt-view';

export const dynamic = 'force-dynamic';

export default async function CheckoutReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ r?: string }>;
}) {
  const { id } = await params;
  const { r = '' } = await searchParams;
  const found = ORDERS.get(id) || null;
  const initialOrder = found && (!r || r === found.receiptToken) ? found : null;

  return <CheckoutReceiptView id={id} token={r} initialOrder={initialOrder} />;
}
