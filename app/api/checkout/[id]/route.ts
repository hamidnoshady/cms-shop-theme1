import { NextRequest, NextResponse } from 'next/server';
import { ORDERS } from '@/lib/eshobe-mock';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const order = ORDERS.get(id);
  if (!order) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const token = req.nextUrl.searchParams.get('r') || '';
  if (token && token !== order.receiptToken) {
    return NextResponse.json({ error: 'invalid_token' }, { status: 403 });
  }
  return NextResponse.json({ order }, { headers: { 'Cache-Control': 'no-store' } });
}
