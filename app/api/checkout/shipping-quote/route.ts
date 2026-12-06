import { NextRequest, NextResponse } from 'next/server';
import { proxyToEshobeCms } from '@/lib/eshobe-mock';

/**
 * The public quote endpoint lives beside checkout, not behind the receipt's `[id]`
 * segment. Without this static route Next matches `shipping-quote` as an order id and
 * answers 405 to the POST before the catch-all proxy is considered.
 */
export async function POST(req: NextRequest) {
  const proxied = await proxyToEshobeCms(req, '/api/checkout/shipping-quote');
  if (proxied) return proxied;

  return NextResponse.json(
    {
      error: 'cms_not_configured',
      message: 'ESHOBE_CMS_URL is not configured for the shipping quote.',
      ok: false,
    },
    { status: 503 },
  );
}
