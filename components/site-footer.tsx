'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ArrowUp, BadgeCheck, CheckCircle2, Lock } from 'lucide-react';
import { useStore } from '@/components/store-provider';

export function SiteFooter() {
  const { site, isEn } = useStore();
  const [showBackTop, setShowBackTop] = useState(false);
  const backTopRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 360);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!backTopRef.current) return;
    gsap.to(backTopRef.current, {
      opacity: showBackTop ? 1 : 0,
      scale: showBackTop ? 1 : 0.85,
      y: showBackTop ? 0 : 12,
      duration: 0.28,
      ease: 'power2.out',
      pointerEvents: showBackTop ? 'auto' : 'none',
    });
  }, [showBackTop]);

  const footer = site?.store.footer;
  const branding = site?.branding;
  const showTrustSeals = site?.settings?.showTrustSeals !== false;
  const brandTitle = branding?.displayName || footer?.title || (isEn ? 'Eshobe Store' : 'فروشگاه اشوبه');

  return (
    <>
      <footer className="mt-14 px-3 pb-24 sm:px-4 md:pb-10">
        {/* Floating Rounded Footer Card — exact replica of .wm-site-footer__inner */}
        <div className="relative mx-auto max-w-[1200px] overflow-hidden rounded-[28px] border border-[var(--border)] bg-[var(--card)] shadow-[0_18px_45px_rgba(17,24,39,0.06)]">
          {/* Signature 3px centered accent gradient bar at top */}
          <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />

          <div className="grid gap-8 px-6 py-8 sm:px-8 lg:grid-cols-12 lg:items-center">
            {/* Brand + description + links + guarantee */}
            <div className={`space-y-4 ${showTrustSeals ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
              <div>
                {branding?.primaryLogo?.src ? (
                  <div className="mb-2.5 flex items-center gap-3">
                    <img
                      src={branding.primaryLogo.src}
                      alt={branding.primaryLogo.alt || brandTitle}
                      className="h-9 w-auto max-w-[180px] object-contain"
                    />
                  </div>
                ) : (
                  <h2 className="text-[20px] font-extrabold text-[var(--primary)]">
                    {brandTitle}
                  </h2>
                )}
                <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-[#6B7280]">
                  {branding?.tagline || footer?.description}
                </p>
              </div>

              {footer?.links && footer.links.length > 0 && (
                <nav
                  aria-label={isEn ? 'Footer links' : 'لینک‌های فوتر'}
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1"
                >
                  {footer.links.map((item) => (
                    <Link
                      key={item.href + item.label}
                      href={item.href}
                      className="text-[13.5px] font-bold text-[var(--foreground)] transition-colors hover:text-[var(--brand-accent-dark)]"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              )}

              {footer?.guarantee && (
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--brand-accent)]/30 bg-[var(--secondary)] px-3.5 py-1.5 text-[12.5px] font-bold text-[var(--foreground)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--brand-accent)]" />
                  <span>{footer.guarantee}</span>
                </div>
              )}
            </div>

            {/* Trust Seal Boxes (controlled by CMS showTrustSeals setting) */}
            {showTrustSeals && (
              <div className="flex flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end">
                <div className="flex h-[96px] w-[96px] flex-col items-center justify-center gap-1.5 rounded-[18px] border border-[var(--border)] bg-[var(--secondary)] p-2.5 text-center transition-colors hover:border-[var(--brand-accent)]/60">
                  <BadgeCheck className="h-7 w-7 text-[var(--brand-accent)]" />
                  <span className="text-[10.5px] font-extrabold leading-tight text-[var(--primary)]">
                    {isEn ? 'Verified Authenticity' : 'نماد اصالت کالا'}
                  </span>
                </div>
                <div className="flex h-[96px] w-[96px] flex-col items-center justify-center gap-1.5 rounded-[18px] border border-[var(--border)] bg-[var(--secondary)] p-2.5 text-center transition-colors hover:border-[var(--brand-accent)]/60">
                  <Lock className="h-7 w-7 text-[var(--brand-accent-dark)]" />
                  <span className="text-[10.5px] font-extrabold leading-tight text-[var(--primary)]">
                    {isEn ? 'Secure Checkout' : 'پرداخت ایمن'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Outside Copyright Bar */}
        <div className="mx-auto mt-4 flex max-w-[1200px] flex-col items-center justify-between gap-2 px-2 text-[12px] font-medium text-[#6B7280] sm:flex-row">
          <p>{footer?.copyright}</p>
          <p className="text-[11.5px]">
            {isEn ? 'Powered by Eshobe CMS' : 'اتصال مستقیم به Eshobe CMS'}
          </p>
        </div>
      </footer>

      {/* Floating circular Back-to-Top button (.wm-back-to-top) */}
      <button
        ref={backTopRef}
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label={isEn ? 'Back to top' : 'بازگشت به بالا'}
        style={{ opacity: 0, pointerEvents: 'none' }}
        className="fixed bottom-20 end-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[var(--primary)] text-[var(--primary-foreground)] shadow-[0_12px_28px_rgba(17,24,39,0.24)] transition-colors hover:bg-[var(--brand-accent)] md:bottom-6 md:end-6"
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </>
  );
}
