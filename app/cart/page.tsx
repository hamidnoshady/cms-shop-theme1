import type { Metadata } from 'next';
import { CartPageView } from '@/components/cart-page-view';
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
    pathname: '/cart',
    title: isEn ? 'Shopping Cart' : 'سبد خرید',
    description: isEn
      ? 'Review items in your shopping cart before proceeding to checkout.'
      : 'مشاهده و مدیریت کالاهای سبد خرید پیش از تکمیل سفارش.',
  });
}

export default function CartPage() {
  return <CartPageView showcase={process.env.ESHOBE_SHOWCASE === 'true'} />;
}
