'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { CmsBlocksRenderer } from './cms-blocks';
import { useStore } from './store-provider';

export function HomePageView() {
  const { site, loadingSite } = useStore();

  if (loadingSite && !site) {
    return (
      <div className="space-y-8 py-10">
        <Skeleton className="h-[380px] w-full rounded-2xl" />
        <div className="grid gap-6 sm:grid-cols-3">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  return <CmsBlocksRenderer blocks={site?.blocks || []} />;
}
