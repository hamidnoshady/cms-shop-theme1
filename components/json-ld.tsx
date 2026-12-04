import React from 'react';
import { serializeJsonLd } from '@/lib/eshobe-seo';

export function JsonLd({
  data,
  id,
}: {
  data: Record<string, unknown> | Array<Record<string, unknown>> | null | undefined;
  id?: string;
}) {
  if (!data) return null;
  if (Array.isArray(data) && data.length === 0) return null;

  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
