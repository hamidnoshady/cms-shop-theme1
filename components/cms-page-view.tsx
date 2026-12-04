'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchPageBySlug } from '@/lib/eshobe-client';
import type { CmsBlock } from '@/lib/eshobe-types';
import { CmsBlocksRenderer } from './cms-blocks';
import { useStore } from './store-provider';

export function CmsPageView({
  slug,
  initialBlocks = null,
}: {
  slug: string;
  initialBlocks?: CmsBlock[] | null;
}) {
  const { locale, isEn, base, site } = useStore();
  const [blocks, setBlocks] = useState<CmsBlock[] | null>(initialBlocks);
  const [loading, setLoading] = useState(!initialBlocks);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    // Skip redundant fetch if SSR already provided Persian blocks and no live ?base= override
    if (initialBlocks && locale === 'fa' && !base) {
      setBlocks(initialBlocks);
      setLoading(false);
      setNotFound(false);
      return;
    }

    let cancelled = false;
    if (!blocks) setLoading(true);
    setNotFound(false);
    fetchPageBySlug(slug, {
      locale,
      base,
      mediaOrigin: site?.mediaOrigin,
    })
      .then((res) => {
        if (cancelled) return;
        if (!res) {
          setNotFound(true);
          setBlocks(null);
        } else {
          setBlocks(res.blocks);
        }
      })
      .catch(() => {
        if (!cancelled && !initialBlocks) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, locale, base, site?.mediaOrigin, initialBlocks]);

  if (loading && !blocks) {
    return (
      <div className="space-y-8 py-10">
        <Skeleton className="h-32 w-2/3 rounded-xl" />
        <div className="grid gap-6 sm:grid-cols-3">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (notFound || !blocks) {
    return (
      <div className="py-16">
        <Card className="mx-auto max-w-md border border-border bg-card shadow-none">
          <CardContent className="p-8 text-center space-y-4">
            <h1 className="font-heading text-2xl font-bold text-foreground">
              {isEn ? 'Page Not Found' : 'صفحه مورد نظر یافت نشد'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isEn
                ? 'The CMS page you requested does not exist or is not published yet.'
                : 'صفحه‌ای با این نشانی در سامانه مدیریت محتوا منتشر نشده است.'}
            </p>
            <Link href="/">
              <Button className="mt-2">{isEn ? 'Back to Home' : 'بازگشت به خانه'}</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <CmsBlocksRenderer blocks={blocks} />;
}
