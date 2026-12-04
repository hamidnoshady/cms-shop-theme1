import { NextRequest, NextResponse } from 'next/server';
import { getMockPages, proxyToEshobeCms } from '@/lib/eshobe-mock';

export async function GET(req: NextRequest) {
  const proxied = await proxyToEshobeCms(req, `/api/pages${req.nextUrl.search}`);
  if (proxied) return proxied;

  const q = req.nextUrl.searchParams;
  const locale = q.get('locale') || 'fa';
  const slugEq = q.get('where[slug][equals]');
  const limit = Math.max(1, Math.min(Number(q.get('limit') || 50) || 50, 100));

  let docs = getMockPages(locale);
  if (slugEq) {
    docs = docs.filter((p) => p.slug === slugEq);
  }
  const sliced = docs.slice(0, limit);
  return NextResponse.json(
    { docs: sliced, totalDocs: docs.length, limit, page: 1, totalPages: 1 },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
