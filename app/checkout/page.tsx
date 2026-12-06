import type { Metadata } from 'next';
import { CheckoutPageView } from '@/components/checkout-page-view';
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
    pathname: '/checkout',
    title: isEn ? 'Checkout' : 'تسویه حساب',
    description: isEn
      ? 'Complete your order securely with fast dispatch.'
      : 'ثبت نهایی سفارش و پرداخت امن.',
  });
}

export default function CheckoutPage() {
  return <CheckoutPageView showcase={process.env.ESHOBE_SHOWCASE === 'true'} />;
}
