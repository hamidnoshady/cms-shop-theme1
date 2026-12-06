'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Truck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatPrice } from '@/lib/eshobe-adapter';
import { fetchShippingQuote, fetchShippingRegions } from '@/lib/eshobe-client';
import {
  readStoredShippingSelection,
  storeShippingSelection,
  type ShippingCartItem,
  type ShippingMethodQuote,
  type ShippingRegionProvince,
  type ShippingSelection,
} from '@/lib/eshobe-shipping';

type Props = {
  currency: string;
  items: ShippingCartItem[];
  locale: string;
  onChange: (selection: ShippingSelection | null) => void;
  refreshToken?: number;
};

/**
 * The cart/checkout shipping section.
 *
 * It never calculates a price: every destination or basket change asks the CMS for a
 * quote, and the CMS's signed reference is what checkout later confirms. The selected
 * method is kept while it remains valid at the same amounts; when the quote changes,
 * the buyer sees the new number before paying.
 */
export function ShippingSelector({ currency, items, locale, onChange, refreshToken = 0 }: Props) {
  const isEn = /^en/i.test(locale);
  const [regions, setRegions] = useState<ShippingRegionProvince[]>([]);
  const [provinceId, setProvinceId] = useState('');
  const [cityId, setCityId] = useState('');
  const [address1, setAddress1] = useState('');
  const [methods, setMethods] = useState<ShippingMethodQuote[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const requestSeq = useRef(0);
  const storedRef = useRef<Partial<ShippingSelection> | null>(null);
  const itemsKey = useMemo(() => JSON.stringify(items), [items]);

  useEffect(() => {
    const stored = readStoredShippingSelection();
    storedRef.current = stored;
    if (stored?.provinceId) setProvinceId(stored.provinceId);
    if (stored?.cityId) setCityId(stored.cityId);
    if (stored?.address1) setAddress1(stored.address1);
    if (stored?.methodId) setSelectedId(stored.methodId);

    let cancelled = false;
    fetchShippingRegions()
      .then((rows) => {
        if (!cancelled) setRegions(rows);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const province = regions.find((row) => row.id === provinceId) ?? null;
  const effectiveCityId = province?.cities.some((row) => row.id === cityId)
    ? cityId
    : province?.cities[0]?.id ?? '';
  const city = province?.cities.find((row) => row.id === effectiveCityId) ?? null;

  useEffect(() => {
    if (!provinceId) return;
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    setLoading(true);

    const timer = setTimeout(() => {
      fetchShippingQuote(
        {
          cityId: effectiveCityId || undefined,
          items,
          locale,
          provinceId,
        },
        '',
      )
        .then(({ data }) => {
          if (seq !== requestSeq.current) return;
          const nextMethods = Array.isArray(data.methods) ? data.methods : [];
          setMethods(nextMethods);
          setMessage(typeof data.message === 'string' ? data.message : null);
          setSelectedId((previous) => {
            const keep = nextMethods.find((row) => row.methodId === previous);
            return keep ? previous : nextMethods[0]?.methodId ?? null;
          });
        })
        .catch(() => {
          if (seq !== requestSeq.current) return;
          setMethods([]);
          setMessage(isEn ? 'Could not load delivery options.' : 'دریافت روش‌های ارسال ممکن نشد.');
        })
        .finally(() => {
          if (seq === requestSeq.current) setLoading(false);
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [effectiveCityId, items, itemsKey, locale, provinceId, refreshToken, isEn]);

  const selected = methods.find((method) => method.methodId === selectedId) ?? null;

  const emit = useCallback(() => {
    if (!selected || !province || !city) {
      onChange(null);
      storeShippingSelection(null);
      return;
    }
    const selection: ShippingSelection = {
      address1: address1.trim(),
      cityId: city.id,
      cityName: city.name,
      methodId: selected.methodId,
      methodName: selected.name,
      packagingFee: selected.packagingFee,
      provinceId: province.id,
      provinceName: province.name,
      quoteReference: selected.quoteReference,
      shippingFee: selected.shippingFee,
      total: selected.total,
    };
    onChange(selection);
    storeShippingSelection(selection);
  }, [address1, city, onChange, province, selected]);

  useEffect(() => {
    emit();
  }, [emit]);

  const shippingLabel = !selected
    ? null
    : selected.shippingFee === 0
      ? isEn
        ? 'Free shipping'
        : 'ارسال رایگان'
      : formatPrice(selected.shippingFee, currency, locale);

  return (
    <section className="rounded-[24px] border border-[#E5E0D8] bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Truck className="h-5 w-5 text-[#C89B3C]" />
        <h2 className="text-[16px] font-extrabold text-[#111827]">
          {isEn ? 'Delivery' : 'روش ارسال'}
        </h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-[13px] font-bold" htmlFor="shipping-province">
            {isEn ? 'Province' : 'استان'}
          </Label>
          <select
            className="h-11 w-full rounded-[14px] border border-[#E5E0D8] bg-[#F9F8F5] px-3 text-sm"
            id="shipping-province"
            onChange={(event) => {
              setProvinceId(event.target.value);
              setCityId('');
              setMethods([]);
              setSelectedId(null);
              onChange(null);
            }}
            value={provinceId}
          >
            <option value="">{isEn ? 'Select a province' : 'انتخاب استان'}</option>
            {regions.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[13px] font-bold" htmlFor="shipping-city">
            {isEn ? 'City' : 'شهر'}
          </Label>
          <select
            className="h-11 w-full rounded-[14px] border border-[#E5E0D8] bg-[#F9F8F5] px-3 text-sm disabled:opacity-60"
            disabled={!province}
            id="shipping-city"
            onChange={(event) => setCityId(event.target.value)}
            value={effectiveCityId}
          >
            <option value="">{isEn ? 'Select a city' : 'انتخاب شهر'}</option>
            {(province?.cities ?? []).map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <Label className="text-[13px] font-bold" htmlFor="shipping-address">
          {isEn ? 'Delivery address' : 'نشانی کامل تحویل'}
        </Label>
        <Input
          className="h-11 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5]"
          id="shipping-address"
          onChange={(event) => setAddress1(event.target.value)}
          placeholder={isEn ? 'Street, number, unit…' : 'خیابان، پلاک، واحد…'}
          value={address1}
        />
      </div>

      {!provinceId && (
        <p className="mt-3 text-[12.5px] text-[#6B7280]">
          {isEn
            ? 'Choose a province and city to see delivery methods and charges.'
            : 'برای دیدن روش‌های ارسال و هزینهٔ آن، استان و شهر مقصد را انتخاب کنید.'}
        </p>
      )}

      {provinceId && loading && (
        <p className="mt-3 flex items-center gap-2 text-[12.5px] text-[#6B7280]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {isEn ? 'Checking delivery options…' : 'در حال دریافت روش‌های ارسال…'}
        </p>
      )}

      {methods.length > 0 && (
        <div className="mt-3 space-y-2">
          {methods.map((method) => {
            const checked = method.methodId === selectedId;
            return (
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-[16px] border p-3.5 text-sm transition ${
                  checked
                    ? 'border-[#C89B3C] bg-[#C89B3C]/8'
                    : 'border-[#E5E0D8] bg-[#F9F8F5] hover:border-[#C89B3C]/50'
                }`}
                key={method.methodId}
              >
                <input
                  checked={checked}
                  className="mt-1 size-4 shrink-0"
                  name="shippingMethod"
                  onChange={() => setSelectedId(method.methodId)}
                  type="radio"
                  value={method.methodId}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-[#111827]">{method.name}</span>
                    <span className="font-extrabold text-[#9F7425]">
                      {method.shippingFee === 0
                        ? isEn
                          ? 'Free shipping'
                          : 'ارسال رایگان'
                        : formatPrice(method.shippingFee, currency, locale)}
                    </span>
                  </span>
                  {method.deliveryEstimate && (
                    <span className="mt-1 block text-[12px] text-[#6B7280]">
                      {method.deliveryEstimate}
                    </span>
                  )}
                  {method.packagingFee > 0 && (
                    <span className="mt-1 block text-[12px] text-[#6B7280]">
                      {isEn ? 'Packaging' : 'بسته‌بندی'}:{' '}
                      {formatPrice(method.packagingFee, currency, locale)}
                    </span>
                  )}
                  {method.packagingWaived && (
                    <span className="mt-1 block text-[12px] text-emerald-700">
                      {isEn ? 'Packaging waived' : 'بسته‌بندی رایگان'}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      )}

      {provinceId && !loading && methods.length === 0 && (
        <p className="mt-3 text-[12.5px] text-[#6B7280]">
          {message ||
            (isEn
              ? 'No delivery method serves this destination.'
              : 'برای این مقصد روش ارسال فعالی تعریف نشده است.')}
        </p>
      )}

      {selected && (
        <div className="mt-4 space-y-1.5 border-t border-[#E5E0D8] pt-3 text-[13px]">
          <div className="flex items-center justify-between">
            <span className="text-[#6B7280]">{isEn ? 'Shipping' : 'ارسال'}</span>
            <span>{shippingLabel}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#6B7280]">{isEn ? 'Packaging' : 'بسته‌بندی'}</span>
            <span>
              {selected.packagingWaived
                ? isEn
                  ? 'Free'
                  : 'رایگان'
                : formatPrice(selected.packagingFee, currency, locale)}
            </span>
          </div>
          <div className="flex items-center justify-between font-extrabold text-[#111827]">
            <span>{isEn ? 'Shipping & packaging' : 'ارسال و بسته‌بندی'}</span>
            <span>
              {selected.total === 0
                ? isEn
                  ? 'Free'
                  : 'ارسال و بسته‌بندی رایگان'
                : formatPrice(selected.total, currency, locale)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
