import React from 'react';
import type { Metadata } from 'next';
import { WishlistPageView } from '@/components/wishlist-page-view';
import { buildPrivateRouteMetadata } from '@/lib/eshobe-seo';
import {
  getServerInitialSite,
  getServerRequestedLocale,
  getServerRequestOrigin,
} from '@/lib/eshobe-server';

export async function generateMetadata(): Promise<Metadata> {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const origin = await getServerRequestOrigin(site.host);
  const isEn = /^en/i.test(site.locale);
  return buildPrivateRouteMetadata({
    site,
    origin,
    pathname: '/wishlist',
    title: isEn ? 'Wishlist' : 'علاقه‌مندی‌ها',
    description: isEn
      ? 'View your saved favorite items.'
      : 'مشاهده کالاهای ذخیره‌شده در لیست علاقه‌مندی‌ها.',
  });
}

export default function WishlistPage() {
  return <WishlistPageView />;
}
