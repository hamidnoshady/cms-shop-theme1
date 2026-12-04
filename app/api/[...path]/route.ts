import { NextRequest, NextResponse } from 'next/server';
import { proxyToEshobeCms } from '@/lib/eshobe-mock';

export const dynamic = 'force-dynamic';

/**
 * Catch-all CMS API proxy for `proxiesApi: true` deployments (e.g. /api/media/file/*,
 * /api/payments/*, /api/posts, /api/categories, /api/forms, /api/redirects).
 * Theme-owned routes (/api/health, /api/revalidate) take precedence via Next.js route specificity.
 */
async function handleProxy(req: NextRequest) {
  const proxied = await proxyToEshobeCms(req, `${req.nextUrl.pathname}${req.nextUrl.search}`);
  if (proxied) return proxied;

  return NextResponse.json(
    {
      error: 'cms_not_configured',
      message: 'ESHOBE_CMS_URL is not configured for this route.',
    },
    { status: 404 },
  );
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
