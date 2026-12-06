import { NextRequest, NextResponse } from 'next/server';
import { ORDERS, proxyToEshobeCms } from '@/lib/eshobe-mock';
import type { CheckoutOrder } from '@/lib/eshobe-types';

type CmsOrder = Record<string, unknown>;

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function adaptCmsReceipt(raw: CmsOrder, id: string, token: string): CheckoutOrder {
  const rawItems = Array.isArray(raw.items) ? (raw.items as Record<string, unknown>[]) : [];
  const rawLines = Array.isArray(raw.shippingLines)
    ? (raw.shippingLines as Record<string, unknown>[])
    : [];
  const buyer = (raw.buyer && typeof raw.buyer === 'object' ? raw.buyer : {}) as Record<string, unknown>;
  const address =
    raw.shippingAddress && typeof raw.shippingAddress === 'object'
      ? (raw.shippingAddress as Record<string, unknown>)
      : null;
  const first = rawItems[0];
  const quantity = rawItems.length
    ? rawItems.reduce((sum, item) => sum + number(item.quantity, 0), 0)
    : number(raw.quantity, 1);
  const productTitle = first
    ? text(first.productTitle, text(raw.productTitle))
    : text(raw.productTitle);

  return {
    orderId: text(raw.reference, id),
    receiptToken: token,
    confirmationUrl: '',
    customerName: text(buyer.name),
    customerPhone: text(buyer.phone),
    customerNote: typeof buyer.note === 'string' ? buyer.note : undefined,
    productId: first
      ? text(
          first.product && typeof first.product === 'object'
            ? (first.product as Record<string, unknown>).id
            : first.product,
        )
      : '',
    productTitle:
      rawItems.length > 1
        ? `${productTitle} (+${rawItems.length - 1} more)`
        : productTitle,
    quantity,
    unitPrice: first ? number(first.unitPrice) : number(raw.unitPrice),
    totalAmount: number(raw.total),
    currency: text(raw.currency, 'IRT'),
    locale: 'fa',
    createdAt: text(raw.createdAt, new Date().toISOString()),
    status: text(raw.status, 'pending'),
    subtotal:
      typeof raw.subtotal === 'number' ? raw.subtotal : undefined,
    discountTotal:
      typeof raw.discountTotal === 'number' ? raw.discountTotal : undefined,
    shippingTotal:
      typeof raw.shippingTotal === 'number' ? raw.shippingTotal : undefined,
    items: rawItems.map((item, index) => ({
      id: text(item.id, String(index)),
      productTitle: text(item.productTitle),
      quantity: number(item.quantity),
      unitPrice: number(item.unitPrice),
      total: number(item.total),
      variationLabel: typeof item.variationLabel === 'string' ? item.variationLabel : undefined,
    })),
    shippingLines: rawLines.map((line) => ({
      methodId: typeof line.methodId === 'string' ? line.methodId : undefined,
      methodTitle: text(line.methodTitle),
      total: number(line.total),
      packagingTotal:
        typeof line.packagingTotal === 'number' ? line.packagingTotal : undefined,
      packagingWaived: line.packagingWaived === true,
      freeShippingApplied: line.freeShippingApplied === true,
    })),
    shippingAddress: address
      ? {
          address1: typeof address.address1 === 'string' ? address.address1 : undefined,
          address2: typeof address.address2 === 'string' ? address.address2 : undefined,
          city: typeof address.city === 'string' ? address.city : undefined,
          cityId: typeof address.cityId === 'string' ? address.cityId : undefined,
          firstName: typeof address.firstName === 'string' ? address.firstName : undefined,
          lastName: typeof address.lastName === 'string' ? address.lastName : undefined,
          phone: typeof address.phone === 'string' ? address.phone : undefined,
          postcode: typeof address.postcode === 'string' ? address.postcode : undefined,
          provinceId: typeof address.provinceId === 'string' ? address.provinceId : undefined,
          state: typeof address.state === 'string' ? address.state : undefined,
        }
      : undefined,
  };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const token = req.nextUrl.searchParams.get('r') || '';

  const proxied = await proxyToEshobeCms(
    req,
    `/api/checkout/receipt?order=${encodeURIComponent(id)}&r=${encodeURIComponent(token)}`,
  );
  if (proxied) {
    if (!proxied.ok) return proxied;
    const data = (await proxied.json().catch(() => ({}))) as { order?: CmsOrder };
    if (data.order) {
      return NextResponse.json(
        { order: adaptCmsReceipt(data.order, id, token) },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
  }

  const order = ORDERS.get(id);
  if (!order) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (token && token !== order.receiptToken) {
    return NextResponse.json({ error: 'invalid_token' }, { status: 403 });
  }
  return NextResponse.json({ order }, { headers: { 'Cache-Control': 'no-store' } });
}
