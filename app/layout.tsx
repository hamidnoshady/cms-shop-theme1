import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { buildThemeCss, dirFor } from '@/lib/eshobe-adapter';
import {
  buildRootSiteMetadata,
  buildStoreOrganizationJsonLd,
  buildWebSiteJsonLd,
} from '@/lib/eshobe-seo';
import {
  getServerInitialProducts,
  getServerInitialSite,
  getServerRequestedLocale,
  getServerRequestOrigin,
} from '@/lib/eshobe-server';
import { JsonLd } from '@/components/json-ld';
import { StoreProvider } from '@/components/store-provider';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { SearchDialog } from '@/components/search-dialog';
import { CartSheet } from '@/components/cart-sheet';
import { QuickViewDialog } from '@/components/quick-view-dialog';
import { BuyDialog } from '@/components/buy-dialog';
import { OtpAuthDialog } from '@/components/otp-auth-dialog';
import { Toaster } from '@/components/ui/sonner';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const requestedLocale = await getServerRequestedLocale();
  const site = await getServerInitialSite(requestedLocale);
  const origin = await getServerRequestOrigin(site.host);
  const metadata = buildRootSiteMetadata(site, origin);
  // A showcase deployment is a public demo, never a crawlable storefront.
  if (process.env.ESHOBE_SHOWCASE === 'true') {
    metadata.robots = { index: false, follow: false };
  }
  return metadata;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestedLocale = await getServerRequestedLocale();
  const initialSite = await getServerInitialSite(requestedLocale);
  const [origin, initialProducts] = await Promise.all([
    getServerRequestOrigin(initialSite.host),
    getServerInitialProducts(initialSite.locale, initialSite.store.currency || 'IRT'),
  ]);

  const lang = initialSite.locale.split(/[-_]/)[0].toLowerCase();
  const dir = dirFor(initialSite.locale);
  const themeCss = buildThemeCss(initialSite.theme, initialSite.settings);
  const isSuspended = Boolean(initialSite.status && initialSite.status !== 'active');
  const isShowcase = process.env.ESHOBE_SHOWCASE === 'true';

  return (
    <html lang={lang} dir={dir} className={jakarta.variable}>
      <head>
        {themeCss ? (
          <style id="eshobe-theme-css" dangerouslySetInnerHTML={{ __html: themeCss }} />
        ) : null}
        {!isSuspended ? (
          <>
            <JsonLd id="ld-store" data={buildStoreOrganizationJsonLd(initialSite, origin)} />
            <JsonLd id="ld-website" data={buildWebSiteJsonLd(initialSite, origin)} />
          </>
        ) : null}
      </head>
      <body className="min-h-screen bg-background text-foreground">
        {isSuspended ? (
          <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
            <div className="rounded-[24px] border border-border bg-card p-8 shadow-sm">
              <h1 className="text-2xl font-extrabold text-primary">
                {initialSite.branding.displayName || initialSite.store.name}
              </h1>
              <p className="mt-3 text-sm text-muted-foreground">
                {dir === 'rtl'
                  ? 'این فروشگاه در حال حاضر به‌صورت موقت غیرفعال است. لطفاً بعداً دوباره سر بزنید.'
                  : 'This storefront is temporarily unavailable. Please check back later.'}
              </p>
            </div>
          </main>
        ) : (
          <StoreProvider initialSite={initialSite} initialProducts={initialProducts}>
            <div className="flex min-h-screen flex-col">
              <SiteHeader />
              <main className="mx-auto w-full max-w-[1200px] flex-1 px-3 sm:px-4">
                {children}
              </main>
              <SiteFooter />
            </div>
            <SearchDialog />
            <CartSheet showcase={isShowcase} />
            <QuickViewDialog />
            <BuyDialog showcase={isShowcase} />
            <OtpAuthDialog />
            <Toaster position="bottom-center" />
            {isShowcase ? (
              <div className="fixed inset-x-0 bottom-3 z-50 flex justify-center px-3" role="status">
                <span className="rounded-full border border-[#C89B3C]/40 bg-[#111827] px-4 py-2 text-[12px] font-bold text-white shadow-lg">
                  {dir === 'rtl' ? 'نسخه نمایشی — سفارش ثبت نمی‌شود' : 'Demo version — orders are disabled'}
                </span>
              </div>
            ) : null}
          </StoreProvider>
        )}
      </body>
    </html>
  );
}
