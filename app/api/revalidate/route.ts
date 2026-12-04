import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function verifyEshobeSignature(secret: string, rawBody: string, signatureHeader: string | null): boolean {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false;
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')}`;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signatureHeader, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Event-driven revalidation webhook called by Eshobe CMS after content/design updates.
 * Verifies v1 `x-eshobe-signature: sha256=<HMAC-SHA256(ESHOBE_REVALIDATE_SECRET, rawBody)>`.
 */
export async function POST(req: NextRequest) {
  const secret = (process.env.ESHOBE_REVALIDATE_SECRET || '').trim();
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: 'revalidation_not_configured' },
      { status: 503 },
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-eshobe-signature');
  if (!verifyEshobeSignature(secret, rawBody, signature)) {
    return NextResponse.json(
      { ok: false, error: 'invalid_signature' },
      { status: 401 },
    );
  }

  let paths: string[] = [];
  try {
    const parsed = JSON.parse(rawBody) as { paths?: unknown };
    if (Array.isArray(parsed.paths)) {
      paths = parsed.paths.filter((p): p is string => typeof p === 'string' && p.startsWith('/'));
    }
  } catch {
    // Valid signed empty/minimal payload still triggers layout revalidation
  }

  revalidatePath('/', 'layout');
  for (const path of paths) {
    revalidatePath(path);
  }

  return NextResponse.json(
    { ok: true, revalidated: true, paths, timestamp: new Date().toISOString() },
    { status: 200 },
  );
}
