import { NextRequest, NextResponse } from 'next/server';
import { RAW_PRODUCTS, proxyToEshobeCms, serializeMockProduct } from '@/lib/eshobe-mock';

export async function GET(req: NextRequest) {
  const proxied = await proxyToEshobeCms(req, `/api/products${req.nextUrl.search}`);
  if (proxied) return proxied;

  const q = req.nextUrl.searchParams;
  const locale = q.get('locale') || 'fa';
  const limit = Math.max(1, Math.min(Number(q.get('limit') || 12) || 12, 50));

  let list = RAW_PRODUCTS.map((r) => serializeMockProduct(r, locale));

  const idEq = q.get('where[id][equals]');
  const slugEq = q.get('where[slug][equals]');
  if (idEq) {
    list = list.filter((p) => p.id === idEq);
  } else if (slugEq) {
    list = list.filter((p) => p.slug === slugEq || p.id === slugEq);
  }

  const orIds: string[] = [];
  for (const [k, v] of q.entries()) {
    if (/^where\[or\]\[\d+\]\[id\]\[equals\]$/.test(k) && v) orIds.push(v);
  }
  if (orIds.length > 0) {
    const byId = new Map(list.map((p) => [p.id, p]));
    list = orIds.map((id) => byId.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
  }

  const likeQuery = (q.get('where[or][0][title][like]') || q.get('search') || '').trim().toLowerCase();
  if (likeQuery) {
    list = list.filter((p) =>
      [p.title, p.summary, p.brand?.title || '', p.category?.title || '']
        .join(' ')
        .toLowerCase()
        .includes(likeQuery),
    );
  }

  const docs = list.slice(0, limit);
  return NextResponse.json(
    { docs, totalDocs: list.length, limit, page: 1, totalPages: 1 },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
