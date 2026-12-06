'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import { Loader2, Lock, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import { submitCheckoutOrder } from '@/lib/eshobe-client';
import { useStore } from './store-provider';
import { ShippingSelector } from './shipping-selector';
import type { ShippingSelection } from '@/lib/eshobe-shipping';

export function CheckoutPageView({ showcase = false }: { showcase?: boolean }) {
  const {
    cart,
    catalogProducts,
    cartSubtotal,
    addToCart,
    clearCart,
    locale,
    isEn,
    base,
    site,
    user,
  } = useStore();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [shipping, setShipping] = useState<ShippingSelection | null>(null);
  const [shippingRefresh, setShippingRefresh] = useState(0);
  const retailKey = useRef('');
  const retailSignature = useRef('');

  const currency = site?.store?.currency || 'IRT';
  const shippingEnabled = site?.shipping?.enabled === true;
  const shippingItems = cart.map(({ product, quantity }) => ({ product: product.id, quantity }));
  const payable =
    cartSubtotal + (shipping?.shippingFee ?? 0) + (shipping?.packagingFee ?? 0);
  const suggested = catalogProducts.filter((p) => p.inStock).slice(0, 3);
  const newRetailKey = () =>
    globalThis.crypto?.randomUUID?.() ??
    `retail-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

  useEffect(() => {
    const el = rootRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-gsap-checkout]',
        { y: 14, opacity: 0.4 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.07, ease: 'power2.out', clearProps: 'transform,opacity' },
      );
    }, el);
    return () => ctx.revert();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) {
      setError(
        isEn
          ? 'Please add at least one product before submitting your order.'
          : 'لطفاً پیش از ثبت سفارش حداقل یک محصول به سبد خرید اضافه کنید.',
      );
      return;
    }

    if (!name.trim() || !phone.trim()) {
      setError(
        isEn
          ? 'Please enter both your full name and phone number.'
          : 'لطفاً نام و شماره تماس را کامل وارد کنید.',
      );
      return;
    }

    if (shippingEnabled && !shipping) {
      setError(
        isEn
          ? 'Choose a province, city, delivery address and shipping method.'
          : 'استان، شهر، نشانی تحویل و روش ارسال را انتخاب کنید.',
      );
      return;
    }

    if (shippingEnabled && shipping && !shipping.address1) {
      setError(isEn ? 'Enter the delivery address.' : 'نشانی تحویل را وارد کنید.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const signature = shippingEnabled
        ? `${shippingItems.map((item) => `${item.product}:${item.quantity}`).join(',')}|${
            shipping?.methodId ?? ''
          }|${shipping?.provinceId ?? ''}|${shipping?.cityId ?? ''}|${shipping?.address1 ?? ''}`
        : '';
      if (shippingEnabled && retailSignature.current !== signature) {
        retailSignature.current = signature;
        retailKey.current = newRetailKey();
      }

      const payload: Record<string, unknown> = {
        company: honeypot || undefined,
        email: undefined,
        items: shippingItems,
        locale,
        name: name.trim(),
        note: note.trim() || undefined,
        phone: phone.trim(),
        retailCheckoutId: retailKey.current || newRetailKey(),
        ...(shippingEnabled && shipping
          ? {
              shippingAddress: {
                address1: shipping.address1,
                cityId: shipping.cityId,
                provinceId: shipping.provinceId,
              },
              shippingMethodId: shipping.methodId,
              shippingQuote: shipping.quoteReference,
            }
          : {}),
      };

      const res = await submitCheckoutOrder(payload, base);

      if (!res.ok && Array.isArray(res.data.methods)) {
        setShippingRefresh((value) => value + 1);
        setError(
          String(
            res.data.message ||
              (isEn
                ? 'Shipping charges changed. Please confirm the new total.'
                : 'مبلغ ارسال تغییر کرده است؛ لطفاً مبلغ تازه را تأیید کنید.'),
          ),
        );
        return;
      }

      if (!res.ok) {
        setError(
          String(
            res.data.message ||
              (isEn
                ? 'Order submission failed. Please try again.'
                : 'خطا در ثبت سفارش. لطفاً مجدداً تلاش کنید.'),
          ),
        );
        return;
      }

      const target = String(res.data.redirectUrl || res.data.confirmationUrl || '');
      try {
        const orderId = String(res.data.orderId || res.data.id || `ESH-${Date.now().toString().slice(-6)}`);
        const existing = JSON.parse(localStorage.getItem('eshobe_orders_v1') || '[]');
        const nextList = Array.isArray(existing) ? existing : [];
        const totalQty = cart.reduce((acc, item) => acc + item.quantity, 0);
        nextList.unshift({
          orderId,
          date: new Date().toLocaleDateString(isEn ? 'en-US' : 'fa-IR'),
          status: isEn ? 'Confirmed' : 'ثبت شده',
          productTitle:
            cart.length > 1
              ? `${cart[0]!.product.title} ${isEn ? `(+${cart.length - 1} more)` : `(+${cart.length - 1} کالای دیگر)`}`
              : cart[0]!.product.title,
          quantity: totalQty,
          totalAmount: payable,
          currency,
          receiptUrl: target || undefined,
        });
        localStorage.setItem('eshobe_orders_v1', JSON.stringify(nextList.slice(0, 20)));
      } catch {
        /* ignore storage failures */
      }
      clearCart();
      if (target) {
        if (/^https?:\/\//i.test(target)) {
          window.location.href = target;
        } else {
          router.push(target);
        }
      }
    } catch {
      setError(
        isEn
          ? 'Network error while submitting order.'
          : 'خطا در ارتباط با سرور هنگام ثبت سفارش.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (showcase) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <Card className="rounded-[26px] border-[#E5E0D8]">
          <CardHeader>
            <CardTitle className="text-[22px] font-extrabold text-[#111827]">
              {isEn ? 'Demo store — checkout is disabled' : 'فروشگاه نمایشی — تسویه حساب غیرفعال است'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-7 text-[#4B5563]">
            <p>
              {isEn
                ? 'This public demo uses read-only sample data. No order, payment or personal data is created.'
                : 'این نسخه نمایشی عمومی از داده نمونه و فقط‌خواندنی استفاده می‌کند. هیچ سفارش، پرداخت یا اطلاعات شخصی ثبت نمی‌شود.'}
            </p>
            <Button
              nativeButton={false}
              className="wm-cta-dark h-11 rounded-[14px]"
              render={<Link href="/shop" />}
            >
              {isEn ? 'Back to the shop' : 'بازگشت به فروشگاه'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-6 py-6 sm:py-8">
      <div
        data-gsap-checkout
        className="rounded-[26px] border border-[#E5E0D8] bg-gradient-to-br from-white to-[#F9F8F5] px-6 py-6 shadow-[0_12px_30px_rgba(17,24,39,0.045)] sm:px-8"
      >
        <h1 className="wm-section-title text-[26px] font-extrabold text-[#111827] sm:text-[32px]">
          {isEn ? 'Checkout' : 'تسویه حساب و ثبت سفارش'}
        </h1>
        <p className="mt-2 text-[13.5px] text-[#6B7280]">
          {isEn
            ? 'Complete your contact and delivery information to receive an instant order tracking receipt.'
            : 'مشخصات تماس و ارسال خود را تکمیل کنید تا رسید رسمی و کد پیگیری سفارش صادر شود.'}
        </p>
      </div>

      {cart.length === 0 ? (
        <div data-gsap-checkout className="space-y-6">
          <Card className="rounded-[26px] border-[#E5E0D8] bg-white shadow-xs">
            <CardContent className="space-y-4 p-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] border border-[#E5E0D8] bg-[#F9F8F5] text-[#C89B3C]">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="text-[16px] font-extrabold text-[#111827]">
                {isEn ? 'Your cart is empty' : 'سبد خرید شما برای تسویه حساب خالی است'}
              </p>
              <p className="mx-auto max-w-md text-[13.5px] text-[#6B7280]">
                {isEn
                  ? 'Select a product below to begin checkout right away, or browse the full shop.'
                  : 'یکی از کالاهای پرفروش زیر را انتخاب کنید یا برای انتخاب محصول وارد فروشگاه شوید.'}
              </p>
              <Button
                nativeButton={false}
                variant="outline"
                className="h-10 rounded-[14px] border-[#E5E0D8] font-bold"
                render={<Link href="/shop" />}
              >
                {isEn ? 'Browse Shop' : 'مشاهده فروشگاه'}
              </Button>
            </CardContent>
          </Card>

          {suggested.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-3">
              {suggested.map((item) => (
                <Card key={item.id} className="rounded-[20px] border-[#E5E0D8] bg-white shadow-xs">
                  <CardContent className="flex items-center gap-3 p-4">
                    <div className="wm-product-media-glow h-14 w-14 shrink-0 overflow-hidden rounded-[12px] border border-[#E5E0D8] p-1">
                      {item.image?.src && (
                        <img
                          src={item.image.src}
                          alt={item.title}
                          className="h-full w-full rounded-[8px] object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-[13px] font-extrabold text-[#111827]">{item.title}</p>
                      <p className="text-[12px] font-extrabold text-[#9F7425] tabular-nums">
                        {formatPrice(item.price, item.currency || currency, locale)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => addToCart(item, 1)}
                      className="wm-cta-dark h-8 shrink-0 rounded-[10px] px-3 text-[12px] font-bold"
                    >
                      {isEn ? 'Add' : 'افزودن'}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div data-gsap-checkout className="space-y-4 lg:col-span-7">
            {shippingEnabled && (
              <ShippingSelector
                currency={currency}
                items={shippingItems}
                locale={locale}
                onChange={setShipping}
                refreshToken={shippingRefresh}
              />
            )}
            <Card className="overflow-hidden rounded-[26px] border-[#E5E0D8] bg-white shadow-xs">
              <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />
              <CardHeader className="p-6 pb-3">
                <CardTitle className="text-[19px] font-extrabold text-[#111827]">
                  {isEn ? 'Customer & Delivery Details' : 'مشخصات خریدار و ارسال'}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-3">
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    className="sr-only"
                    aria-hidden="true"
                    name="company"
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="page-checkout-name" className="text-[13px] font-bold">
                        {isEn ? 'Full Name' : 'نام و نام خانوادگی'}
                        <span className="ms-1 text-[#C0392B]">*</span>
                      </Label>
                      <Input
                        id="page-checkout-name"
                        name="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={isEn ? 'e.g. Ali Rezaei' : 'مثلاً علی رضایی'}
                        className="h-11 rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="page-checkout-phone" className="text-[13px] font-bold">
                        {isEn ? 'Mobile Phone' : 'شماره تماس'}
                        <span className="ms-1 text-[#C0392B]">*</span>
                      </Label>
                      <Input
                        id="page-checkout-phone"
                        name="phone"
                        type="tel"
                        required
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="09121234567"
                        className="h-11 rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5] text-start"
                      />
                    </div>
                  </div>

                  {!shippingEnabled && (
                    <div className="space-y-1.5">
                      <Label htmlFor="page-checkout-address" className="text-[13px] font-bold">
                        {isEn ? 'Delivery Address' : 'نشانی کامل تحویل'}
                      </Label>
                      <Input
                        id="page-checkout-address"
                        name="address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder={
                          isEn
                            ? 'City, street, apartment number…'
                            : 'شهر، خیابان، پلاک، واحد…'
                        }
                        className="h-11 rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5]"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="page-checkout-note" className="text-[13px] font-bold">
                      {isEn ? 'Order Note (Optional)' : 'توضیحات سفارش یا بسته‌بندی هدیه (اختیاری)'}
                    </Label>
                    <Textarea
                      id="page-checkout-note"
                      name="note"
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Preferred delivery time or gift message…'
                          : 'بازه زمانی تحویل یا متن کارت هدیه…'
                      }
                      className="rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5]"
                    />
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-[14px] border border-[#C0392B]/25 bg-[#C0392B]/10 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#C0392B]"
                    >
                      {error}
                    </p>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    disabled={submitting}
                    className="wm-cta-dark h-12 w-full rounded-[16px] text-[14.5px] font-extrabold"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    <span>
                      {submitting
                        ? isEn
                          ? 'Submitting Order…'
                          : 'در حال ثبت سفارش…'
                        : isEn
                          ? 'Confirm & Place Order'
                          : 'تایید نهایی و ثبت سفارش'}
                    </span>
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <div data-gsap-checkout className="lg:sticky lg:top-[98px] lg:col-span-5">
            <Card className="overflow-hidden rounded-[26px] border-[#E5E0D8] bg-white shadow-[0_16px_38px_rgba(17,24,39,0.06)]">
              <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />
              <CardHeader className="p-6 pb-3">
                <CardTitle className="text-[17px] font-extrabold text-[#111827]">
                  {isEn ? 'Your Order' : 'اقلام سفارش شما'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-6 pt-3">
                <ul className="divide-y divide-[#E5E0D8]">
                  {cart.map(({ product, quantity, variantLabel }) => (
                    <li
                      key={product.id + (variantLabel || '')}
                      className="flex items-center gap-3.5 py-3 first:pt-0"
                    >
                      <div className="wm-product-media-glow h-14 w-14 shrink-0 overflow-hidden rounded-[12px] border border-[#E5E0D8] p-1">
                        {product.image?.src && (
                          <img
                            src={product.image.src}
                            alt={product.title}
                            className="h-full w-full rounded-[8px] object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-extrabold text-[#111827]">
                          {product.title}
                        </p>
                        <p className="text-[12px] font-semibold text-[#6B7280] tabular-nums">
                          {isEn
                            ? `Qty: ${quantity}`
                            : `تعداد: ${formatPersianNumber(quantity, locale)}`}
                          {variantLabel ? ` · ${variantLabel}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[13.5px] font-extrabold text-[#9F7425] tabular-nums">
                        {formatPrice(product.price * quantity, product.currency || currency, locale)}
                      </span>
                    </li>
                  ))}
                </ul>

                <Separator className="bg-[#E5E0D8]" />

                <div className="space-y-2 text-[13.5px]">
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
                  {shippingEnabled && shipping && shipping.shippingFee === 0 && shipping.packagingFee === 0 && (
                    <p className="text-[12.5px] font-bold text-emerald-700">
                      {isEn ? 'Free shipping & packaging' : 'ارسال و بسته‌بندی رایگان'}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1 text-[15.5px]">
                    <span className="font-extrabold text-[#111827]">{isEn ? 'Total' : 'جمع کل'}</span>
                    <span className="text-[18px] font-extrabold text-[#9F7425] tabular-nums">
                      {formatPrice(payable, currency, locale)}
                    </span>
                  </div>
                </div>

                <Separator className="bg-[#E5E0D8]" />

                <div className="space-y-2.5 text-[12.5px] font-semibold text-[#6B7280]">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#C89B3C]" />
                    <span>
                      {isEn
                        ? '7-day authenticity and return guarantee'
                        : 'ضمانت اصالت کالا و ۷ روز امکان بازگشت'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 shrink-0 text-[#C89B3C]" />
                    <span>
                      {isEn
                        ? 'Same-day dispatch on orders before 2 PM'
                        : 'ارسال همان روز برای سفارش‌های پیش از ساعت ۱۴'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
