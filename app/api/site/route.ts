import { NextRequest, NextResponse } from 'next/server';
import { getMockDescriptor, proxyToEshobeCms } from '@/lib/eshobe-mock';

export async function GET(req: NextRequest) {
  const proxied = await proxyToEshobeCms(req, `/api/site${req.nextUrl.search}`);
  if (proxied) return proxied;

  const locale = req.nextUrl.searchParams.get('locale') || 'fa';
  return NextResponse.json(getMockDescriptor(locale), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
