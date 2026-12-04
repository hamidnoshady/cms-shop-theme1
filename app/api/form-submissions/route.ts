import { NextRequest, NextResponse } from 'next/server';
import { FORM_SUBMISSIONS, proxyToEshobeCms } from '@/lib/eshobe-mock';

export async function POST(req: NextRequest) {
  const proxied = await proxyToEshobeCms(req, `/api/form-submissions${req.nextUrl.search}`);
  if (proxied) return proxied;

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'invalid_json', message: 'فرمت اطلاعات نامعتبر است.' }, { status: 400 });
  }

  const submissionData = Array.isArray(body.submissionData) ? body.submissionData : [];
  if (submissionData.length === 0) {
    return NextResponse.json({ error: 'empty_submission', message: 'اطلاعات فرم خالی است.' }, { status: 400 });
  }

  const record = {
    id: `sub-${Date.now()}`,
    form: body.form || 'contact',
    submissionData,
    createdAt: new Date().toISOString(),
  };
  FORM_SUBMISSIONS.push(record);
  return NextResponse.json({ doc: record, message: 'Submitted' }, { status: 201 });
}
