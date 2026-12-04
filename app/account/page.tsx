import type { Metadata } from 'next';
import { AccountPageView } from '@/components/account-page-view';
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
    pathname: '/account',
    title: isEn ? 'My Account' : 'حساب کاربری',
    description: isEn
      ? 'Manage your profile, saved addresses, and order history.'
      : 'مدیریت حساب کاربری، سفارش‌ها و اطلاعات ارسال.',
  });
}

export default function AccountPage() {
  return <AccountPageView />;
}
