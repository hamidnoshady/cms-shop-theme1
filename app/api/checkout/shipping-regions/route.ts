import { NextRequest, NextResponse } from 'next/server';
import { proxyToEshobeCms } from '@/lib/eshobe-mock';

export async function GET(req: NextRequest) {
  const proxied = await proxyToEshobeCms(req, '/api/checkout/shipping-regions');
  if (proxied) return proxied;

  return NextResponse.json({ provinces: [] }, { status: 200 });
}
