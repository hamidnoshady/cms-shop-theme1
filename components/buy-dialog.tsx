'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { useStore } from '@/components/store-provider';
import { formatPrice } from '@/lib/eshobe-adapter';
import { submitCheckoutOrder } from '@/lib/eshobe-client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ShippingSelector } from '@/components/shipping-selector';
import type { ShippingSelection } from '@/lib/eshobe-shipping';

export function BuyDialog({ showcase = false }: { showcase?: boolean }) {
  const { buyState, closeBuyDialog, locale, base, isEn, user, site } = useStore();
  const router = useRouter();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [shipping, setShipping] = useState<ShippingSelection | null>(null);
  const [shippingRefresh, setShippingRefresh] = useState(0);
  const retailKey = useRef('');
  const retailSignature = useRef('');
  const shippingEnabled = site?.shipping?.enabled === true;

  if (!buyState) {
    return <Dialog open={false} onOpenChange={() => closeBuyDialog()} />;
  }

  if (showcase) {
    return (
      <Dialog open onOpenChange={() => closeBuyDialog()}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{isEn ? 'Demo store' : 'فروشگاه نمایشی'}</DialogTitle>
          </DialogHeader>
          <p className="text-sm leading-7 text-[#4B5563]">
            {isEn
              ? 'This is a read-only demo. Checkout and payments are disabled; browse the catalogue and product pages instead.'
              : 'این نسخه نمایشی و فقط‌خواندنی است. تسویه حساب و پرداخت غیرفعال‌اند؛ می‌توانید کاتالوگ و صفحه محصول‌ها را ببینید.'}
          </p>
          <Button className="wm-cta-dark h-11 rounded-[14px]" onClick={() => closeBuyDialog()}>
            {isEn ? 'Continue browsing' : 'ادامه بازدید'}
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  const { product, quantity } = buyState;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (shippingEnabled && !shipping) {
      setError(
        isEn
          ? 'Choose a province, city, delivery address and shipping method.'
          : 'استان، شهر، نشانی تحویل و روش ارسال را انتخاب کنید.',
      );
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const signature = shippingEnabled
        ? `${product.id}:${quantity}|${shipping?.methodId ?? ''}|${shipping?.provinceId ?? ''}|${shipping?.cityId ?? ''}|${shipping?.address1 ?? ''}`
        : '';
      if (shippingEnabled && retailSignature.current !== signature) {
        retailSignature.current = signature;
        retailKey.current =
          globalThis.crypto?.randomUUID?.() ??
          `retail-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      }

      const res = await submitCheckoutOrder(
        {
          ...(shippingEnabled
            ? {
                items: [{ product: product.id, quantity }],
                retailCheckoutId: retailKey.current,
                shippingAddress: {
                  address1: shipping?.address1,
                  cityId: shipping?.cityId,
                  provinceId: shipping?.provinceId,
                },
                shippingMethodId: shipping?.methodId,
                shippingQuote: shipping?.quoteReference,
              }
            : { product: product.id, quantity }),
          name: name.trim(),
          note: note.trim() || undefined,
          phone: phone.trim(),
          locale,
        },
        base,
      );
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
              (isEn ? 'Unable to place order.' : 'خطا در ثبت سفارش.'),
          ),
        );
        return;
      }
      const target = String(res.data.redirectUrl || res.data.confirmationUrl || '');
      try {
        const orderId = String(res.data.orderId || res.data.id || `ESH-${Date.now().toString().slice(-6)}`);
        const existing = JSON.parse(localStorage.getItem('eshobe_orders_v1') || '[]');
        const nextList = Array.isArray(existing) ? existing : [];
        nextList.unshift({
          orderId,
          date: new Date().toLocaleDateString(isEn ? 'en-US' : 'fa-IR'),
          status: isEn ? 'Confirmed' : 'ثبت شده',
          productTitle: product.title,
          quantity,
          totalAmount:
            product.price * quantity +
            (shipping?.shippingFee ?? 0) +
            (shipping?.packagingFee ?? 0),
          currency: product.currency || 'IRT',
          receiptUrl: target || undefined,
        });
        localStorage.setItem('eshobe_orders_v1', JSON.stringify(nextList.slice(0, 20)));
      } catch {
        /* ignore storage failures */
      }
      closeBuyDialog();
      if (target) {
        router.push(target);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to place order.'
            : 'خطا در ثبت سفارش.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(buyState)} onOpenChange={(open) => !open && closeBuyDialog()}>
      <DialogContent className="max-w-[460px] overflow-hidden rounded-[28px] border border-[#E5E0D8] bg-white p-0 shadow-[0_24px_60px_rgba(17,24,39,0.2)]">
        <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />
        <div className="p-6">
          <DialogHeader className="text-start">
            <DialogTitle className="text-[19px] font-extrabold text-[#111827]">
              {isEn ? 'Direct Order Checkout' : 'ثبت سفارش سریع'}
            </DialogTitle>
          </DialogHeader>

          <div className="mt-4 flex items-center gap-3 rounded-[18px] border border-[#E5E0D8] bg-[#F9F8F5] p-3">
            {product.image?.src && (
              <img
                src={product.image.src}
                alt={product.title}
                className="h-14 w-14 rounded-[12px] object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-extrabold text-[#111827]">{product.title}</p>
              <p className="mt-0.5 text-[13px] font-extrabold text-[#9F7425] tabular-nums">
                {formatPrice(product.price * quantity, product.currency, locale)}
              </p>
            </div>
          </div>

          {shippingEnabled && (
            <div className="mt-4">
              <ShippingSelector
                currency={product.currency || site?.store?.currency || 'IRT'}
                items={[{ product: product.id, quantity }]}
                locale={locale}
                onChange={setShipping}
                refreshToken={shippingRefresh}
              />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="buy-name" className="text-[13px] font-bold">
                {isEn ? 'Full Name' : 'نام و نام خانوادگی'}
              </Label>
              <Input
                id="buy-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isEn ? 'e.g. Ali Rezaei' : 'مثلاً علی رضایی'}
                className="h-11 rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="buy-phone" className="text-[13px] font-bold">
                {isEn ? 'Mobile Number' : 'شماره تماس'}
              </Label>
              <Input
                id="buy-phone"
                type="tel"
                dir="ltr"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09123456789"
                className="h-11 rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="buy-note" className="text-[13px] font-bold">
                {shippingEnabled
                ? isEn
                  ? 'Order note (optional)'
                  : 'یادداشت سفارش (اختیاری)'
                : isEn
                  ? 'Address or Note (optional)'
                  : 'نشانی یا یادداشت (اختیاری)'}
              </Label>
              <Textarea
                id="buy-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isEn ? 'Delivery address or notes...' : 'نشانی ارسال یا توضیحات سفارش...'}
                className="rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5]"
              />
            </div>

            {error && (
              <p className="rounded-[12px] bg-[#C0392B]/10 px-3 py-2 text-[12.5px] font-semibold text-[#C0392B]">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="wm-cta-dark h-12 w-full rounded-[16px] text-[14.5px] font-extrabold"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {submitting
                  ? isEn
                    ? 'Submitting...'
                    : 'در حال ثبت سفارش...'
                  : isEn
                    ? 'Confirm & Place Order'
                    : 'تایید و ثبت نهایی سفارش'}
              </span>
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
