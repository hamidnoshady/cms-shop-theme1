'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import { useStore } from './store-provider';
import { ShippingSelector } from './shipping-selector';
import type { ShippingSelection } from '@/lib/eshobe-shipping';

export function CartPageView({ showcase = false }: { showcase?: boolean }) {
  const {
    cart,
    catalogProducts,
    cartCount,
    cartSubtotal,
    addToCart,
    updateQty,
    removeItem,
    locale,
    isEn,
    site,
  } = useStore();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [shipping, setShipping] = useState<ShippingSelection | null>(null);
  const currency = site?.store?.currency || 'IRT';
  const shippingEnabled = site?.shipping?.enabled === true;
  const shippingItems = cart.map(({ product, quantity }) => ({ product: product.id, quantity }));
  const payable = cartSubtotal + (shipping?.shippingFee ?? 0) + (shipping?.packagingFee ?? 0);
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;
  const suggested = catalogProducts.filter((p) => p.inStock).slice(0, 3);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-gsap-cart]',
        { y: 14, opacity: 0.4 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power2.out', clearProps: 'transform,opacity' },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="space-y-6 py-6 sm:py-8">
      <div
        data-gsap-cart
        className="rounded-[26px] border border-[#E5E0D8] bg-gradient-to-br from-white to-[#F9F8F5] px-6 py-6 shadow-[0_12px_30px_rgba(17,24,39,0.045)] sm:px-8"
      >
        <h1 className="wm-section-title text-[26px] font-extrabold text-[#111827] sm:text-[32px]">
          {isEn ? 'Shopping Cart' : 'سبد خرید'}
        </h1>
        <p className="mt-2 text-[13.5px] text-[#6B7280]">
          {cartCount > 0
            ? isEn
              ? `${cartCount} item(s) ready for checkout.`
              : `${formatPersianNumber(cartCount, locale)} کالا در سبد خرید شما آماده ثبت سفارش است.`
            : isEn
              ? 'Your cart is currently empty.'
              : 'سبد خرید شما در حال حاضر خالی است.'}
        </p>
      </div>

      {cart.length === 0 ? (
        <div data-gsap-cart className="space-y-8">
          <Card className="rounded-[26px] border-[#E5E0D8] bg-white shadow-xs">
            <CardContent className="space-y-4 p-10 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] border border-[#E5E0D8] bg-[#F9F8F5] text-[#C89B3C]">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="text-[17px] font-extrabold text-[#111827]">
                {isEn ? 'No products in your cart yet' : 'هنوز کالایی به سبد خرید اضافه نکرده‌اید'}
              </p>
              <Button
                nativeButton={false}
                className="wm-cta-dark h-11 rounded-[15px] px-6 text-[13.5px] font-extrabold"
                render={<Link href="/shop" />}
              >
                <span>{isEn ? 'Explore Shop' : 'ورود به فروشگاه'}</span>
                <ArrowIcon className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>

          {suggested.length > 0 && (
            <div className="space-y-4">
              <h2 className="wm-section-title text-[20px] font-extrabold text-[#111827]">
                {isEn ? 'Suggested products' : 'پیشنهادهای منتخب فروشگاه'}
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {suggested.map((item) => (
                  <Card key={item.id} className="rounded-[20px] border-[#E5E0D8] bg-white shadow-xs">
                    <CardContent className="flex items-center gap-3.5 p-4">
                      <Link
                        href={item.url}
                        className="wm-product-media-glow h-16 w-16 shrink-0 overflow-hidden rounded-[14px] border border-[#E5E0D8] p-1"
                      >
                        {item.image?.src && (
                          <img
                            src={item.image.src}
                            alt={item.title}
                            className="h-full w-full rounded-[10px] object-cover"
                          />
                        )}
                      </Link>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="truncate text-[13.5px] font-extrabold text-[#111827]">{item.title}</p>
                        <p className="text-[12.5px] font-extrabold text-[#9F7425] tabular-nums">
                          {formatPrice(item.price, item.currency || currency, locale)}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="h-7 rounded-[10px] border-[#E5E0D8] px-2.5 text-[11.5px] font-bold hover:border-[#C89B3C]"
                          onClick={() => addToCart(item, 1)}
                        >
                          {isEn ? 'Add to cart' : 'افزودن به سبد'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div data-gsap-cart className="lg:col-span-8">
            <Card className="overflow-hidden rounded-[26px] border-[#E5E0D8] bg-white shadow-xs">
              <CardContent className="divide-y divide-[#E5E0D8] p-0">
                {cart.map(({ product, quantity, variantLabel }) => (
                  <div key={product.id + (variantLabel || '')} className="flex flex-col gap-4 p-5 sm:flex-row">
                    <Link
                      href={product.url}
                      className="wm-product-media-glow h-24 w-24 shrink-0 overflow-hidden rounded-[16px] border border-[#E5E0D8] p-1.5"
                    >
                      {product.image?.src && (
                        <img
                          src={product.image.src}
                          alt={product.title}
                          className="h-full w-full rounded-[12px] object-cover"
                        />
                      )}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <Link
                            href={product.url}
                            className="text-[15px] font-extrabold text-[#111827] hover:text-[#9F7425]"
                          >
                            {product.title}
                          </Link>
                          <p className="text-[12px] font-semibold text-[#6B7280]">
                            {[product.brand, variantLabel].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="rounded-full text-[#6B7280] hover:bg-[#C0392B]/10 hover:text-[#C0392B]"
                          onClick={() => removeItem(product.id)}
                          aria-label={isEn ? `Remove ${product.title}` : `حذف ${product.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div className="inline-flex items-center rounded-[14px] border border-[#E5E0D8] bg-[#F9F8F5] p-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => updateQty(product.id, quantity - 1)}
                            aria-label={isEn ? 'Decrease quantity' : 'کاهش تعداد'}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <span className="w-8 text-center text-[13.5px] font-extrabold tabular-nums">
                            {formatPersianNumber(quantity, locale)}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => updateQty(product.id, quantity + 1)}
                            aria-label={isEn ? 'Increase quantity' : 'افزایش تعداد'}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <span className="text-[15.5px] font-extrabold text-[#9F7425] tabular-nums">
                          {formatPrice(product.price * quantity, product.currency || currency, locale)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div data-gsap-cart className="space-y-4 lg:sticky lg:top-[98px] lg:col-span-4">
            {shippingEnabled && (
              <ShippingSelector
                currency={currency}
                items={shippingItems}
                locale={locale}
                onChange={setShipping}
              />
            )}
            <Card className="relative overflow-hidden rounded-[26px] border-[#E5E0D8] bg-white shadow-[0_16px_38px_rgba(17,24,39,0.06)]">
              <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />
              <CardHeader className="p-6 pb-3">
                <CardTitle className="text-[17px] font-extrabold text-[#111827]">
                  {isEn ? 'Order Summary' : 'خلاصه سفارش'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-6 pt-3">
                <div className="space-y-2.5 text-[13.5px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">{isEn ? 'Items' : 'تعداد اقلام'}</span>
                    <span className="font-extrabold text-[#111827] tabular-nums">
                      {formatPersianNumber(cartCount, locale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">{isEn ? 'Items subtotal' : 'جمع کالاها'}</span>
                    <span className="font-extrabold text-[#111827] tabular-nums">
                      {formatPrice(cartSubtotal, currency, locale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">{isEn ? 'Shipping' : 'هزینه ارسال'}</span>
                    <span className="font-extrabold text-[#111827]">
                      {!shippingEnabled
                        ? isEn
                          ? 'Complimentary'
                          : 'رایگان'
                        : shipping
                          ? shipping.shippingFee === 0
                            ? isEn
                              ? 'Free shipping'
                              : 'ارسال رایگان'
                            : formatPrice(shipping.shippingFee, currency, locale)
                          : isEn
                            ? 'Choose a destination'
                            : 'پس از انتخاب مقصد'}
                    </span>
                  </div>
                  {shippingEnabled && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#6B7280]">{isEn ? 'Packaging' : 'بسته‌بندی'}</span>
                      <span className="font-extrabold text-[#111827]">
                        {shipping
                          ? shipping.packagingFee === 0
                            ? isEn
                              ? 'Free'
                              : 'رایگان'
                            : formatPrice(shipping.packagingFee, currency, locale)
                          : '—'}
                      </span>
                    </div>
                  )}
                </div>

                <Separator className="bg-[#E5E0D8]" />

                <div className="flex items-center justify-between text-[15.5px]">
                  <span className="font-extrabold text-[#111827]">{isEn ? 'Total' : 'مبلغ قابل پرداخت'}</span>
                  <span className="text-[18px] font-extrabold text-[#9F7425] tabular-nums">
                    {formatPrice(payable, currency, locale)}
                  </span>
                </div>

                {showcase ? (
                  <p className="rounded-[16px] border border-[#C89B3C]/40 bg-[#FFF8E8] px-4 py-3 text-center text-[12.5px] font-bold text-[#6F4328]">
                    {isEn
                      ? 'Demo basket — checkout and payments are disabled.'
                      : 'سبد نمایشی — تسویه حساب و پرداخت غیرفعال است.'}
                  </p>
                ) : (
                  <Button
                    nativeButton={false}
                    size="lg"
                    className="wm-cta-dark h-12 w-full rounded-[16px] text-[14px] font-extrabold"
                    render={<Link href="/checkout" />}
                  >
                    <span>{isEn ? 'Proceed to Checkout' : 'ادامه به تسویه حساب'}</span>
                    <ArrowIcon className="h-4 w-4" />
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
