'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useStore } from '@/components/store-provider';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet';

export function CartSheet({ showcase = false }: { showcase?: boolean }) {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    updateQty,
    removeItem,
    site,
    locale,
    isEn,
    dir,
  } = useStore();
  const listRef = useRef<HTMLUListElement | null>(null);
  const currency = site?.store.currency || 'IRT';

  // GSAP stagger items when cart drawer opens
  useEffect(() => {
    if (!cartOpen || !listRef.current) return;
    const rows = listRef.current.querySelectorAll('li');
    if (rows.length > 0) {
      gsap.fromTo(
        rows,
        { opacity: 0, x: dir === 'rtl' ? 18 : -18 },
        { opacity: 1, x: 0, duration: 0.32, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity' },
      );
    }
  }, [cartOpen, cart.length, dir]);

  const emptyChips = isEn
    ? [
        { label: 'Watches', href: '/shop?category=watches' },
        { label: 'Leather', href: '/shop?category=leather' },
        { label: 'Gift Sets', href: '/shop?category=gift-sets' },
        { label: 'Special Offers', href: '/shop?on_sale=1' },
      ]
    : [
        { label: 'ساعت مچی', href: '/shop?category=watches' },
        { label: 'چرم و اکسسوری', href: '/shop?category=leather' },
        { label: 'پک هدیه', href: '/shop?category=gift-sets' },
        { label: 'تخفیف‌های ویژه', href: '/shop?on_sale=1' },
      ];

  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      {/* Exact match to mini-cart.css: right-docked in RTL, 420px wide, pure white surface */}
      <SheetContent
        side={dir === 'rtl' ? 'right' : 'left'}
        showCloseButton={false}
        className="flex w-full max-w-[420px] flex-col bg-white p-0"
      >
        {/* .wm-cart-drawer__header */}
        <div className="flex items-center justify-between border-b border-[#E5E0D8] px-[22px] py-[18px]">
          <SheetTitle className="flex items-center gap-2.5 text-[18px] font-extrabold text-[#111827]">
            <span>{isEn ? 'Shopping Cart' : 'سبد خرید'}</span>
            {cartCount > 0 && (
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#C89B3C] px-2 text-[11px] font-extrabold text-white tabular-nums">
                {formatPersianNumber(cartCount, locale)}
              </span>
            )}
          </SheetTitle>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F9F8F5] text-[#1F2937] transition-colors hover:bg-[#E5E0D8]"
            aria-label={isEn ? 'Close cart drawer' : 'بستن سبد خرید'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* .wm-cart-drawer__body */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-[22px] py-[18px]">
          {cart.length === 0 ? (
            /* Exact .wm-cart-drawer__empty with quick-browse chips */
            <div className="flex flex-1 flex-col items-center justify-center gap-4 py-10 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#E5E0D8] bg-[#F9F8F5] text-[#C89B3C]">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <p className="text-[15px] font-extrabold text-[#111827]">
                  {isEn ? 'Your cart is empty' : 'سبد خرید شما در حال حاضر خالی است'}
                </p>
                <p className="text-[13px] text-[#6B7280]">
                  {isEn
                    ? 'Explore categories below to start shopping.'
                    : 'از دسته‌بندی‌های محبوب زیر انتخاب خود را شروع کنید.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {emptyChips.map((chip) => (
                  <Link
                    key={chip.href}
                    href={chip.href}
                    onClick={() => setCartOpen(false)}
                    className="rounded-full border border-[#E5E0D8] bg-white px-3.5 py-1.5 text-[12px] font-bold text-[#111827] transition-colors hover:border-[#C89B3C] hover:text-[#9F7425]"
                  >
                    {chip.label}
                  </Link>
                ))}
              </div>
              <Button
                nativeButton={false}
                onClick={() => setCartOpen(false)}
                className="wm-cta-dark mt-2 h-11 rounded-[14px] px-6 text-[13px] font-extrabold"
                render={<Link href="/shop" />}
              >
                {isEn ? 'View All Products' : 'مشاهده فروشگاه'}
              </Button>
            </div>
          ) : (
            <>
              <ul ref={listRef} className="flex flex-col gap-4">
                {cart.map((item) => (
                  <li
                    key={item.product.id + (item.variantLabel || '')}
                    className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 border-b border-[#E5E0D8] pb-4 last:border-b-0 last:pb-0"
                  >
                    <Link
                      href={item.product.url}
                      onClick={() => setCartOpen(false)}
                      className="block h-16 w-16 overflow-hidden rounded-[10px] border border-[#E5E0D8]/60 bg-[#F9F8F5]"
                    >
                      {item.product.image?.src ? (
                        <img
                          src={item.product.image.src}
                          alt={item.product.image.alt || item.product.title}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </Link>

                    <div className="flex min-w-0 flex-col gap-1.5">
                      <Link
                        href={item.product.url}
                        onClick={() => setCartOpen(false)}
                        className="truncate text-[13px] font-extrabold text-[#111827] hover:text-[#9F7425]"
                      >
                        {item.product.title}
                      </Link>
                      {item.variantLabel && (
                        <span className="truncate text-[11.5px] font-medium text-[#6B7280]">
                          {item.variantLabel}
                        </span>
                      )}
                      <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
                        <div className="inline-flex items-center rounded-full border border-[#E5E0D8] bg-[#F9F8F5]">
                          <button
                            type="button"
                            onClick={() => updateQty(item.product.id, item.quantity - 1)}
                            className="flex h-6 w-6 items-center justify-center text-[#111827] hover:text-[#9F7425]"
                            aria-label={isEn ? 'Decrease quantity' : 'کاهش تعداد'}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-6 text-center text-[12px] font-extrabold text-[#111827] tabular-nums">
                            {formatPersianNumber(item.quantity, locale)}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.product.id, item.quantity + 1)}
                            className="flex h-6 w-6 items-center justify-center text-[#111827] hover:text-[#9F7425]"
                            aria-label={isEn ? 'Increase quantity' : 'افزایش تعداد'}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="font-extrabold text-[#9F7425] tabular-nums">
                          {formatPrice(item.product.price * item.quantity, currency, locale)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.product.id)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F9F8F5] text-[#B42318] transition-colors hover:bg-[#FEF3F2]"
                      aria-label={isEn ? 'Remove item' : 'حذف از سبد'}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>

              {/* .wm-cart-drawer__footer — stacked full-width primary & secondary buttons */}
              <div className="mt-auto flex flex-col gap-3 border-t border-[#E5E0D8] pt-[18px]">
                <div className="flex items-center justify-between text-[14px] font-extrabold text-[#111827]">
                  <span>{isEn ? 'Subtotal' : 'جمع کل سبد خرید'}</span>
                  <strong className="text-[16px] text-[#9F7425] tabular-nums">
                    {formatPrice(cartSubtotal, currency, locale)}
                  </strong>
                </div>

                <div className="flex flex-col gap-2.5">
                  {showcase ? (
                    <p className="rounded-[14px] border border-[#C89B3C]/40 bg-[#FFF8E8] px-3 py-2 text-center text-[12px] font-bold text-[#6F4328]">
                      {isEn ? 'Demo store — checkout is disabled.' : 'فروشگاه نمایشی — تسویه حساب غیرفعال است.'}
                    </p>
                  ) : (
                    <Button
                      nativeButton={false}
                      onClick={() => setCartOpen(false)}
                      className="wm-cta-dark min-h-[46px] w-full rounded-[14px] text-[13.5px] font-extrabold"
                      render={<Link href="/checkout" />}
                    >
                      {isEn ? 'Proceed to Checkout' : 'تسویه حساب'}
                    </Button>
                  )}
                  <Button
                    nativeButton={false}
                    variant="outline"
                    onClick={() => setCartOpen(false)}
                    className="min-h-[46px] w-full rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5] text-[13px] font-extrabold text-[#1F2937] hover:bg-[#EFECE4]"
                    render={<Link href="/cart" />}
                  >
                    {isEn ? 'View Full Cart' : 'مشاهده سبد خرید'}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
