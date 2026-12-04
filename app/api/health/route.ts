import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cmsUrl = process.env.ESHOBE_CMS_URL?.trim() || '';
  return NextResponse.json(
    {
      status: 'ok',
      service: 'eshobe-cms-storefront-theme',
      cmsMode: cmsUrl ? 'proxy' : 'mock',
      cmsHost: process.env.ESHOBE_CMS_HOST?.trim() || 'shop.localhost',
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
