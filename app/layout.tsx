import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { getServerInitialProducts, getServerInitialSite } from '@/lib/eshobe-server';
import { StoreProvider } from '@/components/store-provider';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { SearchDialog } from '@/components/search-dialog';
import { CartSheet } from '@/components/cart-sheet';
import { QuickViewDialog } from '@/components/quick-view-dialog';
import { BuyDialog } from '@/components/buy-dialog';
import { OtpAuthDialog } from '@/components/otp-auth-dialog';
import { Toaster } from '@/components/ui/sonner';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Eshobe CMS Storefront Theme',
  description:
    'Persian-first RTL ecommerce storefront theme for hamidnoshady/eshobe-cms (Payload CMS 3) with shadcn/ui components, GSAP animations, dynamic design tokens, search, cart, and direct checkout.',
  openGraph: {
    title: 'Eshobe CMS Storefront Theme',
    description:
      'Persian-first RTL ecommerce storefront theme for hamidnoshady/eshobe-cms (Payload CMS 3) with shadcn/ui components, GSAP animations, dynamic design tokens, search, cart, and direct checkout.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialSite = getServerInitialSite('fa');
  const initialProducts = getServerInitialProducts('fa', initialSite.store.currency || 'IRT');

  return (
    <html lang="fa" dir="rtl" className={jakarta.variable}>
      <body className="min-h-screen bg-[#F6F5F2] text-[#1F2937]">
        <StoreProvider initialSite={initialSite} initialProducts={initialProducts}>
          <div className="flex min-h-screen flex-col">
            <SiteHeader />
            <main className="mx-auto w-full max-w-[1200px] flex-1 px-3 sm:px-4">
              {children}
            </main>
            <SiteFooter />
          </div>
          <SearchDialog />
          <CartSheet />
          <QuickViewDialog />
          <BuyDialog />
          <OtpAuthDialog />
          <Toaster position="bottom-center" />
        </StoreProvider>
      </body>
    </html>
  );
}
