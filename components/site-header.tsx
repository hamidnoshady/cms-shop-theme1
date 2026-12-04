'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  Heart,
  Home,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import { useStore } from '@/components/store-provider';
import { formatPersianNumber } from '@/lib/eshobe-adapter';
import { Button } from '@/components/ui/button';

export function SiteHeader() {
  const pathname = usePathname();
  const {
    site,
    locale,
    setLocale,
    isEn,
    dir,
    cartCount,
    wishlistCount,
    setCartOpen,
    setSearchOpen,
    setAuthOpen,
    user,
    logout,
  } = useStore();

  const [scrolled, setScrolled] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileSubIdx, setMobileSubIdx] = useState<number | null>(null);

  const megaRef = useRef<HTMLDivElement | null>(null);
  const megaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const accountRef = useRef<HTMLDivElement | null>(null);
  const mobileSheetPanelRef = useRef<HTMLDivElement | null>(null);
  const mobilePaneRef = useRef<HTMLDivElement | null>(null);
  const cartBadgeRef = useRef<HTMLSpanElement | null>(null);
  const prevCartCountRef = useRef<number>(cartCount);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setAccountMenuOpen(false);
        setMobileSheetOpen(false);
      }
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSearchOpen]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const enableMotion = site?.settings?.enableMotion !== false;

  // GSAP cart badge pop animation whenever an item is added
  useEffect(() => {
    if (enableMotion && cartCount > prevCartCountRef.current && cartBadgeRef.current) {
      gsap.fromTo(
        cartBadgeRef.current,
        { scale: 1 },
        { scale: 1.38, duration: 0.16, yoyo: true, repeat: 1, ease: 'back.out(3)' },
      );
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount, enableMotion]);

  // GSAP Mega Menu panel + column stagger animation
  useEffect(() => {
    if (!enableMotion || !megaOpen || !megaRef.current) return;
    const panel = megaRef.current;
    const cols = panel.querySelectorAll('.wm-mega-col');
    gsap.fromTo(
      panel,
      { opacity: 0, y: -12, scale: 0.985 },
      { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' },
    );
    if (cols.length) {
      gsap.fromTo(
        cols,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.34, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,opacity' },
      );
    }
  }, [megaOpen, enableMotion]);

  // GSAP Mobile Floating Sheet slide-up animation matching mobile-nav.css
  useEffect(() => {
    if (!mobileSheetOpen) {
      setMobileSubIdx(null);
      return;
    }
    if (enableMotion && mobileSheetPanelRef.current) {
      gsap.fromTo(
        mobileSheetPanelRef.current,
        { opacity: 0, y: 26, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'power3.out', clearProps: 'transform,opacity' },
      );
    }
  }, [mobileSheetOpen, enableMotion]);

  // GSAP drill-down transition inside mobile sheet
  useEffect(() => {
    if (!enableMotion || !mobileSheetOpen || !mobilePaneRef.current) return;
    gsap.fromTo(
      mobilePaneRef.current,
      { opacity: 0, x: mobileSubIdx === null ? (dir === 'rtl' ? -18 : 18) : dir === 'rtl' ? 18 : -18 },
      { opacity: 1, x: 0, duration: 0.24, ease: 'power2.out', clearProps: 'transform,opacity' },
    );
  }, [mobileSubIdx, mobileSheetOpen, dir, enableMotion]);

  const openMega = () => {
    if (megaTimerRef.current) clearTimeout(megaTimerRef.current);
    setMegaOpen(true);
  };

  const scheduleCloseMega = () => {
    if (megaTimerRef.current) clearTimeout(megaTimerRef.current);
    megaTimerRef.current = setTimeout(() => setMegaOpen(false), 180);
  };

  const store = site?.store;
  const branding = site?.branding;
  const settings = site?.settings;
  const nav = store?.nav || [];
  const megaMenu = store?.megaMenu;
  const topbarItems = settings?.showTopbar === false ? [] : store?.topbar || [];
  const stickyHeader = settings?.stickyHeader !== false;
  const brandName = branding?.displayName || store?.name || (isEn ? 'Eshobe Store' : 'فروشگاه اشوبه');
  const primaryLogo = branding?.primaryLogo;
  const compactLogo = branding?.compactLogo || primaryLogo;
  const locales = site?.availableLocales?.length ? site.availableLocales : ['fa', 'en'];
  const nextLocale = locales.find((l) => l !== locale) || (locale === 'fa' ? 'en' : 'fa');
  const DirArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const DrillChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeMobileCol =
    mobileSubIdx !== null && megaMenu?.columns?.[mobileSubIdx]
      ? megaMenu.columns[mobileSubIdx]
      : null;

  return (
    <>
      {/* Topbar — controlled by CMS showTopbar & topbarAnnouncement settings */}
      {topbarItems.length > 0 && (
        <div className="hidden border-b border-[var(--border)]/60 bg-[var(--background)] py-2 text-[12px] font-medium text-[#6B7280] md:block">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-5 gap-y-1 px-4">
            {topbarItems.map((item, idx) => (
              <React.Fragment key={item}>
                {idx > 0 && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--brand-accent)]/75"
                    aria-hidden="true"
                  />
                )}
                <span>{item}</span>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {/* Floating rounded header card — respects CMS stickyHeader & branding logos */}
      <header className={`${stickyHeader ? 'sticky top-0' : 'relative'} z-40 px-3 pt-2.5 pb-1 sm:px-4`}>
        <div className="relative mx-auto max-w-[1200px]">
          <div
            className={`wm-header-card flex items-center justify-between gap-3 rounded-[22px] border border-[var(--border)] px-3.5 transition-all duration-200 sm:px-5 ${
              scrolled ? 'min-h-[62px] py-2 shadow-[0_14px_34px_rgba(17,24,39,0.09)]' : 'min-h-[72px] py-2.5'
            }`}
          >
            {/* Brand + mobile drawer trigger */}
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setMobileSheetOpen((prev) => !prev)}
                aria-expanded={mobileSheetOpen}
                className="h-10 w-10 rounded-full border-[var(--border)] bg-white text-[var(--primary)] hover:border-[var(--brand-accent)]/60 lg:hidden"
                aria-label={isEn ? 'Open navigation menu' : 'باز کردن منو'}
              >
                {mobileSheetOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </Button>

              <Link
                href="/"
                aria-label={brandName}
                className="group inline-flex items-center gap-2.5 rounded-[16px] px-1.5 py-1 transition-colors"
              >
                {primaryLogo?.src ? (
                  <>
                    <img
                      src={compactLogo?.src || primaryLogo.src}
                      alt={compactLogo?.alt || brandName}
                      className="h-8 w-auto max-w-[120px] object-contain sm:hidden"
                    />
                    <img
                      src={primaryLogo.src}
                      alt={primaryLogo.alt || brandName}
                      className="hidden h-9 w-auto max-w-[180px] object-contain sm:block"
                    />
                  </>
                ) : (
                  <span className="text-[17px] font-extrabold tracking-tight text-[var(--primary)] sm:text-[19px]">
                    {brandName}
                  </span>
                )}
              </Link>
            </div>

            {/* Center Navigation with Mega Menu trigger */}
            <nav
              className="hidden items-center gap-1 lg:flex"
              aria-label={isEn ? 'Primary Navigation' : 'منوی اصلی'}
            >
              {nav.map((item) => {
                const active = isActive(item.href);
                if (item.hasMegaMenu && megaMenu) {
                  return (
                    <div
                      key={item.href}
                      onMouseEnter={openMega}
                      onMouseLeave={scheduleCloseMega}
                      className="relative"
                    >
                      <Link
                        href={item.href}
                        onFocus={openMega}
                        className={`relative inline-flex items-center gap-1.5 rounded-[14px] px-4 py-2 text-[14px] font-bold transition-all ${
                          active || megaOpen
                            ? 'bg-[var(--brand-accent)]/12 text-[var(--brand-accent-dark)]'
                            : 'text-[var(--primary)] hover:bg-white/80 hover:text-[var(--brand-accent-dark)]'
                        }`}
                      >
                        <span>{item.label}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform duration-200 ${
                            megaOpen ? 'rotate-180 text-[var(--brand-accent)]' : 'text-[#6B7280]'
                          }`}
                        />
                        {(active || megaOpen) && (
                          <span className="absolute inset-x-4 bottom-0.5 h-[2px] rounded-full bg-[var(--brand-accent)]" />
                        )}
                      </Link>
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onMouseEnter={() => setMegaOpen(false)}
                    className={`relative inline-flex items-center rounded-[14px] px-4 py-2 text-[14px] font-bold transition-all ${
                      active
                        ? 'bg-[var(--brand-accent)]/12 text-[var(--brand-accent-dark)]'
                        : 'text-[var(--primary)] hover:bg-white/80 hover:text-[var(--brand-accent-dark)]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span className="absolute inset-x-4 bottom-0.5 h-[2px] rounded-full bg-[var(--brand-accent)]" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Action Pills — Search, Account, Cart, Locale */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSearchOpen(true)}
                className="h-10 rounded-full border-[#E5E0D8] bg-white px-3 text-[13px] font-bold text-[#111827] shadow-[0_4px_14px_rgba(17,24,39,0.04)] transition-all hover:border-[#C89B3C]/60 hover:bg-white hover:text-[#9F7425] sm:px-3.5"
                aria-label={isEn ? 'Search products' : 'جستجو'}
              >
                <Search className="h-4 w-4 text-[#111827]" />
                <span className="hidden sm:inline">{isEn ? 'Search' : 'جستجو'}</span>
              </Button>

              {/* Account + Wishlist dropdown */}
              <div ref={accountRef} className="relative">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  className="relative h-10 rounded-full border-[#E5E0D8] bg-white px-3 text-[13px] font-bold text-[#111827] shadow-[0_4px_14px_rgba(17,24,39,0.04)] transition-all hover:border-[#C89B3C]/60 hover:bg-white hover:text-[#9F7425] sm:px-3.5"
                  aria-expanded={accountMenuOpen}
                  aria-label={isEn ? 'Account & Wishlist' : 'حساب کاربری'}
                >
                  <User className="h-4 w-4 text-[#111827]" />
                  <span className="hidden sm:inline">
                    {user ? user.name : isEn ? 'Account' : 'حساب'}
                  </span>
                  {wishlistCount > 0 && (
                    <span className="h-2 w-2 rounded-full bg-[#C89B3C]" />
                  )}
                </Button>

                {accountMenuOpen && (
                  <div className="absolute end-0 top-[calc(100%+10px)] z-50 w-64 rounded-[20px] border border-[#E5E0D8] bg-white p-2.5 shadow-[0_20px_48px_rgba(17,24,39,0.12)]">
                    {user ? (
                      <Link
                        href="/account"
                        onClick={() => setAccountMenuOpen(false)}
                        className="mb-2 block rounded-[14px] bg-[#F9F8F5] px-3 py-2.5 transition-colors hover:bg-[#C89B3C]/10"
                      >
                        <p className="text-xs font-extrabold text-[#111827]">{user.name}</p>
                        <p className="mt-0.5 text-[12px] text-[#6B7280] tabular-nums" dir="ltr">
                          {user.phone}
                        </p>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setAuthOpen(true);
                        }}
                        className="wm-cta-dark mb-2 flex w-full items-center justify-center gap-2 rounded-[14px] px-3.5 py-2.5 text-[13px] font-bold transition-transform hover:-translate-y-0.5"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>{isEn ? 'Sign In / OTP Register' : 'ورود / ثبت‌نام با موبایل'}</span>
                      </button>
                    )}

                    <Link
                      href="/account"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center justify-between rounded-[12px] px-3 py-2 text-[13px] font-semibold text-[#1F2937] transition-colors hover:bg-[#F9F8F5] hover:text-[#9F7425]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <User className="h-4 w-4 text-[#C89B3C]" />
                        {isEn ? 'My Account & Orders' : 'حساب کاربری و سفارش‌ها'}
                      </span>
                    </Link>

                    <Link
                      href="/wishlist"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center justify-between rounded-[12px] px-3 py-2 text-[13px] font-semibold text-[#1F2937] transition-colors hover:bg-[#F9F8F5] hover:text-[#9F7425]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Heart className="h-4 w-4 text-[#C89B3C]" />
                        {isEn ? 'Wishlist' : 'علاقه‌مندی‌ها'}
                      </span>
                      <span className="rounded-full bg-[#F9F8F5] px-2 py-0.5 text-[11px] font-bold text-[#9F7425] tabular-nums">
                        {formatPersianNumber(wishlistCount, locale)}
                      </span>
                    </Link>

                    <Link
                      href="/cart"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center justify-between rounded-[12px] px-3 py-2 text-[13px] font-semibold text-[#1F2937] transition-colors hover:bg-[#F9F8F5] hover:text-[#9F7425]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ShoppingBag className="h-4 w-4 text-[#C89B3C]" />
                        {isEn ? 'Shopping Cart' : 'سبد خرید'}
                      </span>
                      <span className="rounded-full bg-[#F9F8F5] px-2 py-0.5 text-[11px] font-bold text-[#9F7425] tabular-nums">
                        {formatPersianNumber(cartCount, locale)}
                      </span>
                    </Link>

                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          logout();
                        }}
                        className="mt-1 flex w-full items-center gap-2 rounded-[12px] border-t border-[#E5E0D8] px-3 pt-2.5 pb-1.5 text-[13px] font-semibold text-[#C0392B] hover:bg-[#C0392B]/5"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>{isEn ? 'Sign Out' : 'خروج از حساب'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Cart Pill with Gold Count Badge */}
              <Button
                type="button"
                variant="outline"
                onClick={() => setCartOpen(true)}
                className="h-10 rounded-full border-[#E5E0D8] bg-white px-3 text-[13px] font-bold text-[#111827] shadow-[0_4px_14px_rgba(17,24,39,0.04)] transition-all hover:border-[#C89B3C]/60 hover:bg-white hover:text-[#9F7425] sm:px-3.5"
                aria-label={isEn ? 'Open shopping cart' : 'سبد خرید'}
              >
                <ShoppingBag className="h-4 w-4 text-[#111827]" />
                <span className="hidden sm:inline">{isEn ? 'Cart' : 'سبد خرید'}</span>
                <span
                  ref={cartBadgeRef}
                  className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand-accent)] px-1.5 text-[11px] font-extrabold text-white tabular-nums"
                >
                  {formatPersianNumber(cartCount, locale)}
                </span>
              </Button>

              {/* Compact Eshobe CMS Locale Switcher */}
              {locales.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setLocale(nextLocale)}
                  className="hidden h-10 rounded-full border border-transparent px-2.5 text-[12px] font-bold text-[#6B7280] hover:border-[#E5E0D8] hover:bg-white hover:text-[#111827] md:inline-flex"
                  aria-label={isEn ? 'Switch language' : 'تغییر زبان'}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span className="uppercase">{nextLocale}</span>
                </Button>
              )}
            </div>
          </div>

          {/* Full-width Floating Mega Menu Panel (exact replica of .wm-mega-menu__panel) */}
          {megaOpen && megaMenu && (
            <div
              ref={megaRef}
              onMouseEnter={openMega}
              onMouseLeave={scheduleCloseMega}
              className="absolute inset-x-0 top-[calc(100%+10px)] z-50 hidden rounded-[26px] border border-[#E5E0D8] bg-white p-5 shadow-[0_24px_56px_rgba(17,24,39,0.12)] lg:block"
            >
              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-8 grid grid-cols-3 gap-3.5">
                  {megaMenu.columns.map((col, cIdx) => (
                    <div
                      key={cIdx}
                      className="wm-mega-col rounded-[18px] border border-[#E5E0D8]/75 bg-[#F9F8F5] p-4"
                    >
                      <p className="mb-3 border-b border-[#E5E0D8]/80 pb-2 text-[13px] font-extrabold text-[#111827]">
                        {col.title}
                      </p>
                      <ul className="space-y-1.5">
                        {col.links.map((link) => (
                          <li key={link.href + link.label}>
                            <Link
                              href={link.href}
                              onClick={() => setMegaOpen(false)}
                              className="flex items-center justify-between rounded-[10px] px-2.5 py-1.5 text-[13px] font-semibold text-[#1F2937] transition-colors hover:bg-[#C89B3C]/12 hover:text-[#9F7425]"
                            >
                              <span>{link.label}</span>
                              {link.badge && (
                                <span className="rounded-full bg-[#C89B3C]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#9F7425]">
                                  {link.badge}
                                </span>
                              )}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                {/* Dark Featured Promo Card */}
                <div className="wm-mega-col col-span-4 flex flex-col justify-between rounded-[20px] bg-gradient-to-b from-[#1F2937] to-[#111827] p-5 text-white">
                  <div>
                    <span className="inline-flex rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/15 px-3 py-1 text-[11px] font-bold text-[#E7C678]">
                      {megaMenu.featured.eyebrow}
                    </span>
                    <h3 className="mt-3 text-[18px] font-extrabold leading-snug text-white">
                      {megaMenu.featured.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-white/75">
                      {megaMenu.featured.description}
                    </p>
                  </div>
                  <Link
                    href={megaMenu.featured.ctaHref}
                    onClick={() => setMegaOpen(false)}
                    className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-[12.5px] font-extrabold text-[#111827] transition-transform hover:-translate-y-0.5"
                  >
                    <span>{megaMenu.featured.ctaLabel}</span>
                    <DirArrow className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Mobile Floating Drill-Down Menu Sheet — exact replica of .wm-mobile-sheet from mobile-nav.css */}
      {mobileSheetOpen && (
        <div
          className="fixed inset-0 z-[95] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Mobile navigation menu' : 'منوی فروشگاه'}
        >
          {/* Soft tinted backdrop (.wm-mobile-sheet__backdrop) */}
          <div
            onClick={() => setMobileSheetOpen(false)}
            className="fixed inset-0 bg-[rgba(17,24,39,0.34)] backdrop-blur-[2px]"
          />

          {/* Floating rounded panel above bottom bar (.wm-mobile-sheet__panel) */}
          <div
            ref={mobileSheetPanelRef}
            className="fixed inset-x-3 bottom-[88px] z-[96] mx-auto flex max-h-[min(70vh,520px)] max-w-md flex-col overflow-hidden rounded-[24px] border border-[#E5E0D8] bg-white shadow-[0_-18px_48px_rgba(17,24,39,0.18)] md:bottom-6"
          >
            {/* .wm-mobile-sheet__header */}
            <div className="flex min-h-[56px] items-center justify-between gap-2 border-b border-[#E5E0D8]/75 px-4 py-3">
              <div className="flex items-center gap-2">
                {activeMobileCol && (
                  <button
                    type="button"
                    onClick={() => setMobileSubIdx(null)}
                    aria-label={isEn ? 'Back' : 'بازگشت'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#111827] hover:bg-[#F9F8F5]"
                  >
                    <BackChevron className="h-5 w-5" />
                  </button>
                )}
                <h2 className="text-[16px] font-extrabold text-[#111827]">
                  {activeMobileCol
                    ? activeMobileCol.title
                    : isEn
                      ? 'Store Menu'
                      : 'منوی فروشگاه'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/shop"
                  onClick={() => setMobileSheetOpen(false)}
                  className="inline-flex min-h-[32px] items-center rounded-full border border-[#F9E2CF] bg-[#FDF6EC] px-3.5 text-[12px] font-extrabold text-[#B27329] transition-colors hover:bg-[#FAEBD7]"
                >
                  {isEn ? 'View All' : 'مشاهده همه'}
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label={isEn ? 'Close menu' : 'بستن منو'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F9F8F5] text-[#6B7280] hover:text-[#111827]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* .wm-mobile-sheet__body with 2-level GSAP drill-down */}
            <div className="overflow-y-auto p-3">
              <div ref={mobilePaneRef} className="flex flex-col gap-2">
                {activeMobileCol ? (
                  activeMobileCol.links.map((link) => (
                    <Link
                      key={link.href + link.label}
                      href={link.href}
                      onClick={() => setMobileSheetOpen(false)}
                      className="flex min-h-[48px] items-center justify-between rounded-[18px] border border-[#E5E0D8]/75 bg-[#F6F5F2]/85 px-4 py-2.5 text-[13.5px] font-bold text-[#111827] transition-colors hover:border-[#C89B3C]/50 hover:bg-[#F9F8F5]"
                    >
                      <span>{link.label}</span>
                      {link.badge && (
                        <span className="rounded-full bg-[#C89B3C]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#9F7425]">
                          {link.badge}
                        </span>
                      )}
                    </Link>
                  ))
                ) : (
                  <>
                    {/* Mega menu parent categories with drill-down arrows */}
                    {megaMenu?.columns.map((col, idx) => (
                      <button
                        key={col.title}
                        type="button"
                        onClick={() => setMobileSubIdx(idx)}
                        className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[18px] border border-[#E5E0D8]/75 bg-[#F6F5F2]/85 px-4 py-2.5 text-start text-[13.5px] font-extrabold text-[#111827] transition-colors hover:border-[#C89B3C]/50 hover:bg-[#C89B3C]/10"
                      >
                        <span>{col.title}</span>
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[#111827] shadow-2xs">
                          <DrillChevron className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    ))}

                    {/* Direct storefront links */}
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      {nav.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileSheetOpen(false)}
                          className={`flex min-h-[44px] items-center justify-center rounded-[16px] border px-3 text-[13px] font-bold transition-colors ${
                            isActive(item.href)
                              ? 'border-[#C89B3C]/35 bg-[#C89B3C]/12 text-[#9F7425]'
                              : 'border-[#E5E0D8]/75 bg-white text-[#111827] hover:bg-[#F9F8F5]'
                          }`}
                        >
                          {item.label}
                        </Link>
                      ))}
                      <Link
                        href="/account"
                        onClick={() => setMobileSheetOpen(false)}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[16px] border border-[#E5E0D8]/75 bg-white px-3 text-[13px] font-bold text-[#111827] hover:bg-[#F9F8F5]"
                      >
                        <User className="h-3.5 w-3.5 text-[#C89B3C]" />
                        <span>{isEn ? 'My Account' : 'حساب کاربری'}</span>
                      </Link>
                      <Link
                        href="/wishlist"
                        onClick={() => setMobileSheetOpen(false)}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[16px] border border-[#E5E0D8]/75 bg-white px-3 text-[13px] font-bold text-[#111827] hover:bg-[#F9F8F5]"
                      >
                        <Heart className="h-3.5 w-3.5 text-[#C89B3C]" />
                        <span>{isEn ? 'Wishlist' : 'علاقه‌مندی‌ها'}</span>
                      </Link>
                    </div>

                    {/* Quick Auth & Language row */}
                    <div className="mt-1 flex items-center gap-2 border-t border-[#E5E0D8]/75 pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSheetOpen(false);
                          setAuthOpen(true);
                        }}
                        className="wm-cta-dark flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[16px] px-4 text-[13px] font-extrabold"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>
                          {user
                            ? user.name
                            : isEn
                              ? 'Sign In / OTP'
                              : 'ورود / ثبت‌نام سریع'}
                        </span>
                      </button>
                      {locales.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setLocale(nextLocale)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[16px] border border-[#E5E0D8] bg-[#F9F8F5] px-4 text-[12.5px] font-extrabold text-[#111827]"
                        >
                          <Globe className="h-3.5 w-3.5 text-[#9F7425]" />
                          <span className="uppercase">{nextLocale}</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Floating Bottom Navigation Bar — exact match to search-modal-mobile.png & mobile-nav.css */}
      <nav
        className="wm-mobile-nav fixed inset-x-3 bottom-3 z-[80] md:hidden"
        aria-label={isEn ? 'Mobile navigation' : 'منوی پایین موبایل'}
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1 rounded-[24px] border border-[#E5E0D8] bg-white/98 p-1.5 shadow-[0_12px_32px_rgba(17,24,39,0.12)] backdrop-blur-md">
          <Link
            href="/"
            onClick={() => setMobileSheetOpen(false)}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[18px] py-1.5 text-[11px] font-extrabold transition-all ${
              pathname === '/' && !mobileSheetOpen
                ? 'border border-[#C89B3C]/25 bg-gradient-to-b from-white to-[#F9F8F5] text-[#111827] shadow-[0_6px_16px_rgba(17,24,39,0.08)]'
                : 'text-[#6B7280]'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>{isEn ? 'Home' : 'خانه'}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileSheetOpen((prev) => !prev)}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[18px] py-1.5 text-[11px] font-extrabold transition-all ${
              mobileSheetOpen || pathname.startsWith('/shop') || pathname.startsWith('/products')
                ? 'border border-[#C89B3C]/25 bg-gradient-to-b from-white to-[#F9F8F5] text-[#111827] shadow-[0_6px_16px_rgba(17,24,39,0.08)]'
                : 'text-[#6B7280]'
            }`}
          >
            <Store className="h-5 w-5" />
            <span>{isEn ? 'Shop' : 'فروشگاه'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileSheetOpen(false);
              setCartOpen(true);
            }}
            className="relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[18px] py-1.5 text-[11px] font-extrabold text-[#6B7280]"
          >
            <ShoppingBag className="h-5 w-5" />
            <span>{isEn ? 'Cart' : 'سبد خرید'}</span>
            {cartCount > 0 && (
              <span className="absolute top-1 start-1/2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#C89B3C] px-1 text-[10px] font-extrabold text-white tabular-nums">
                {formatPersianNumber(cartCount, locale)}
              </span>
            )}
          </button>

          <Link
            href="/account"
            onClick={() => setMobileSheetOpen(false)}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[18px] py-1.5 text-[11px] font-extrabold transition-all ${
              pathname.startsWith('/account')
                ? 'border border-[#C89B3C]/25 bg-gradient-to-b from-white to-[#F9F8F5] text-[#111827] shadow-[0_6px_16px_rgba(17,24,39,0.08)]'
                : 'text-[#6B7280]'
            }`}
          >
            <User className="h-5 w-5" />
            <span className="max-w-[68px] truncate">
              {user ? user.name : isEn ? 'Account' : 'حساب من'}
            </span>
          </Link>
        </div>
      </nav>
    </>
  );
}
