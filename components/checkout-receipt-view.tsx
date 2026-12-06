'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { CheckCircle2, ArrowLeft, ArrowRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import type { CheckoutOrder } from '@/lib/eshobe-types';
import { useStore } from '@/components/store-provider';

export function CheckoutReceiptView({
  id,
  token,
  initialOrder,
}: {
  id: string;
  token: string;
  initialOrder: CheckoutOrder | null;
}) {
  const { locale, isEn } = useStore();
  const [order, setOrder] = useState<CheckoutOrder | null>(initialOrder);
  const [loading, setLoading] = useState(!initialOrder);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialOrder || !id) return;
    let cancelled = false;
    const qs = token ? `?r=${encodeURIComponent(token)}` : '';
    fetch(`/api/checkout/${encodeURIComponent(id)}${qs}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) setOrder(data?.order || null);
      })
      .catch(() => {
        if (!cancelled) setOrder(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, token, initialOrder]);

  useEffect(() => {
    if (loading || !order || !cardRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { y: 16, opacity: 0.3 },
        { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out', clearProps: 'transform,opacity' },
      );
    });
    return () => ctx.revert();
  }, [loading, order]);

  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;

  if (loading) {
    return (
      <div className="py-16">
        <Skeleton className="mx-auto h-96 max-w-lg rounded-[28px]" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-16">
        <Card className="mx-auto max-w-md rounded-[28px] border-[#E5E0D8] bg-white shadow-xs">
          <CardContent className="space-y-4 p-8 text-center">
            <h1 className="text-[22px] font-extrabold text-[#111827]">
              {isEn ? 'Order Receipt Not Found' : 'رسید سفارش یافت نشد'}
            </h1>
            <p className="text-[13.5px] text-[#6B7280]">
              {isEn
                ? 'Please verify the tracking link or return to the storefront.'
                : 'لطفاً لینک رسید سفارش را بررسی کرده یا به فروشگاه بازگردید.'}
            </p>
            <Button nativeButton={false} className="wm-cta-dark h-11 rounded-[14px] px-6 font-extrabold" render={<Link href="/" />}>
              {isEn ? 'Back to Store' : 'بازگشت به فروشگاه'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="py-10 sm:py-14">
      <div ref={cardRef} className="mx-auto max-w-lg">
        <Card className="overflow-hidden rounded-[28px] border-[#E5E0D8] bg-white shadow-[0_18px_45px_rgba(17,24,39,0.08)]">
          <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />
          <CardContent className="space-y-6 p-7 sm:p-9">
            <div className="space-y-2.5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#C89B3C]/30 bg-[#C89B3C]/12 text-[#9F7425]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h1 className="text-[22px] font-extrabold text-[#111827]">
                {isEn ? 'Order Confirmed' : 'سفارش شما با موفقیت ثبت شد'}
              </h1>
              <p className="text-[13.5px] leading-relaxed text-[#6B7280]">
                {isEn
                  ? 'Your receipt has been generated. Our team will contact you shortly to arrange dispatch.'
                  : 'رسید رسمی سفارش شما صادر شد و همکاران ما به‌زودی برای هماهنگی ارسال تماس می‌گیرند.'}
              </p>
            </div>

            <div className="space-y-3 rounded-[20px] border border-[#E5E0D8] bg-[#F9F8F5] p-5 text-[13.5px]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#6B7280]">{isEn ? 'Tracking Code' : 'کد پیگیری'}</span>
                <span className="font-mono font-extrabold text-[#111827] tabular-nums">
                  {order.orderId}
                </span>
              </div>
              <Separator className="bg-[#E5E0D8]" />
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#6B7280]">{isEn ? 'Customer' : 'نام خریدار'}</span>
                <span className="font-bold text-[#111827]">{order.customerName}</span>
              </div>

              {Array.isArray(order.items) && order.items.length > 1 ? (
                <div className="space-y-2">
                  {order.items.map((item, index) => (
                    <div className="flex items-start justify-between gap-3" key={item.id ?? index}>
                      <span className="text-[#111827]">
                        {item.productTitle}
                        {item.variationLabel ? ` — ${item.variationLabel}` : ''}
                        <span className="block text-[11.5px] text-[#6B7280]">
                          {isEn ? 'Qty' : 'تعداد'}: {formatPersianNumber(item.quantity, locale)}
                        </span>
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-[#111827]">
                        {formatPrice(item.total, order.currency, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#6B7280]">{isEn ? 'Product' : 'محصول'}</span>
                    <span className="text-end font-bold text-[#111827]">{order.productTitle}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#6B7280]">{isEn ? 'Quantity' : 'تعداد'}</span>
                    <span className="font-bold text-[#111827] tabular-nums">
                      {formatPersianNumber(order.quantity, locale)}
                    </span>
                  </div>
                </>
              )}

              {typeof order.subtotal === 'number' && (
                <>
                  <Separator className="bg-[#E5E0D8]" />
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#6B7280]">{isEn ? 'Items subtotal' : 'جمع کالاها'}</span>
                    <span className="font-bold tabular-nums text-[#111827]">
                      {formatPrice(order.subtotal, order.currency, locale)}
                    </span>
                  </div>
                  {(order.discountTotal ?? 0) > 0 && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#6B7280]">{isEn ? 'Discount' : 'تخفیف'}</span>
                      <span className="font-bold tabular-nums text-emerald-700">
                        − {formatPrice(order.discountTotal ?? 0, order.currency, locale)}
                      </span>
                    </div>
                  )}
                  {(order.shippingLines ?? []).map((line, index) => (
                    <div className="flex items-center justify-between gap-4" key={line.methodId ?? index}>
                      <span className="text-[#6B7280]">{line.methodTitle || (isEn ? 'Shipping' : 'ارسال')}</span>
                      <span className="font-bold tabular-nums text-[#111827]">
                        {line.freeShippingApplied || line.total === 0
                          ? isEn
                            ? 'Free shipping'
                            : 'ارسال رایگان'
                          : formatPrice(line.total, order.currency, locale)}
                      </span>
                    </div>
                  ))}
                  {(order.shippingLines ?? []).some(
                    (line) => (line.packagingTotal ?? 0) > 0 || line.packagingWaived,
                  ) && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#6B7280]">{isEn ? 'Packaging' : 'بسته‌بندی'}</span>
                      <span className="font-bold tabular-nums text-[#111827]">
                        {(order.shippingLines ?? []).every((line) => (line.packagingTotal ?? 0) === 0)
                          ? isEn
                            ? 'Free'
                            : 'رایگان'
                          : formatPrice(
                              (order.shippingLines ?? []).reduce(
                                (sum, line) => sum + (line.packagingTotal ?? 0),
                                0,
                              ),
                              order.currency,
                              locale,
                            )}
                      </span>
                    </div>
                  )}
                </>
              )}

              <Separator className="bg-[#E5E0D8]" />
              <div className="flex items-center justify-between gap-4 text-[15.5px]">
                <span className="font-extrabold text-[#111827]">{isEn ? 'Total Amount' : 'مبلغ کل'}</span>
                <span className="text-[17px] font-extrabold text-[#9F7425] tabular-nums">
                  {formatPrice(order.totalAmount, order.currency, locale)}
                </span>
              </div>

              {order.shippingAddress?.address1 && (
                <div className="border-t border-[#E5E0D8] pt-3 text-[12.5px] text-[#6B7280]">
                  <span className="font-bold text-[#111827]">{isEn ? 'Delivery address' : 'نشانی تحویل'}: </span>
                  {[
                    order.shippingAddress.state,
                    order.shippingAddress.city,
                    order.shippingAddress.address1,
                    order.shippingAddress.address2,
                  ]
                    .filter(Boolean)
                    .join('، ')}
                </div>
              )}
            </div>

            <div className="pt-1 text-center">
              <Button
                nativeButton={false}
                size="lg"
                className="wm-cta-dark h-11 rounded-[15px] px-7 text-[14px] font-extrabold"
                render={<Link href="/" />}
              >
                <span>{isEn ? 'Return to Store' : 'بازگشت به فروشگاه'}</span>
                <ArrowIcon className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
