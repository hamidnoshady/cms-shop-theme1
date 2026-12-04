import { NextRequest, NextResponse } from 'next/server';
import { createMockOrder, proxyToEshobeCms } from '@/lib/eshobe-mock';

export async function POST(req: NextRequest) {
  const proxied = await proxyToEshobeCms(req, `/api/checkout${req.nextUrl.search}`);
  if (proxied) return proxied;

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const result = createMockOrder(body);
  return NextResponse.json(result.body, { status: result.status });
}
