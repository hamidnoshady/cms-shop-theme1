import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cmsUrl = process.env.ESHOBE_CMS_URL?.trim() || '';
  const siteDomain =
    process.env.ESHOBE_SITE_DOMAIN?.trim() ||
    process.env.ESHOBE_CMS_HOST?.trim() ||
    'shop.localhost';
  return NextResponse.json(
    {
      status: 'ok',
      theme: 'cms-shop-theme1',
      contractVersion: 1,
      proxiesApi: true,
      cmsMode: cmsUrl ? 'proxy' : 'mock',
      siteDomain,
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
