'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import {
  CheckCircle2,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Zap,
  ZoomIn,
} from 'lucide-react';
import type { AdaptedProduct } from '@/lib/eshobe-types';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import { useStore } from '@/components/store-provider';
import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function ProductDetailView({
  product,
  relatedProducts = [],
}: {
  product: AdaptedProduct;
  relatedProducts?: AdaptedProduct[];
}) {
  const {
    locale,
    isEn,
    addToCart,
    openBuyDialog,
    isWishlisted,
    toggleWishlist,
    catalogProducts,
  } = useStore();
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveImageIdx(0);
    setSelectedVariantIdx(0);
    setQuantity(1);
  }, [product.id]);

  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.wm-pdp-enter',
        { opacity: 0.25, y: 16 },
        { opacity: 1, y: 0, duration: 0.48, stagger: 0.07, ease: 'power3.out' },
      );
    }, containerRef);
    return () => ctx.revert();
  }, [product.id]);

  const gallery = useMemo(() => {
    if (product.gallery.length > 0) return product.gallery;
    return product.image ? [product.image] : [];
  }, [product]);

  const activeImage = gallery[activeImageIdx] || product.image;
  const activeVariant = product.variants?.[selectedVariantIdx];
  const effectivePrice = product.price + (activeVariant?.priceDelta || 0);
  const hasDiscount =
    product.compareAtPrice != null && product.compareAtPrice > product.price;
  const wishlisted = isWishlisted(product.id);

  const related = useMemo(() => {
    const pool = relatedProducts.length > 0 ? relatedProducts : catalogProducts;
    return pool.filter((p) => p.id !== product.id).slice(0, 4);
  }, [relatedProducts, catalogProducts, product.id]);

  return (
    <div ref={containerRef} className="py-5 sm:py-7">
      <nav
        aria-label={isEn ? 'Breadcrumb' : 'مسیر صفحه'}
        className="mb-5 flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-[#6B7280]"
      >
        <Link href="/" className="hover:text-[#9F7425]">
          {isEn ? 'Home' : 'خانه'}
        </Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-[#9F7425]">
          {isEn ? 'Shop' : 'فروشگاه'}
        </Link>
        {product.category && (
          <>
            <span>/</span>
            <Link
              href={`/shop?category=${encodeURIComponent(product.categorySlug || product.category)}`}
              className="hover:text-[#9F7425]"
            >
              {product.category}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="font-bold text-[#111827]">{product.title}</span>
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="wm-pdp-enter lg:sticky lg:top-[96px] lg:col-span-5">
          <div className="overflow-hidden rounded-[28px] border border-[#E5E0D8] bg-white shadow-[0_18px_45px_rgba(17,24,39,0.075)]">
            <div className="wm-product-media-glow relative aspect-square w-full p-5 sm:p-7">
              {activeImage?.src ? (
                <img
                  src={activeImage.src}
                  alt={activeImage.alt || product.title}
                  onClick={() => setZoomOpen(true)}
                  className="h-full w-full cursor-zoom-in rounded-[20px] object-cover"
                />
              ) : null}

              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label={isEn ? 'Zoom image' : 'بزرگ‌نمایی تصویر'}
                className="absolute end-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E0D8] bg-white text-[#111827] shadow-md transition-colors hover:border-[#C89B3C] hover:text-[#9F7425]"
              >
                <ZoomIn className="h-4 w-4" />
              </button>

              {hasDiscount && product.discountPercent && (
                <span className="absolute start-5 top-5 rounded-full bg-[#C0392B] px-3 py-1 text-[12px] font-extrabold text-white shadow-sm tabular-nums">
                  {isEn
                    ? `-${product.discountPercent}%`
                    : `${formatPersianNumber(product.discountPercent, locale)}٪ تخفیف`}
                </span>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto border-t border-[#E5E0D8] bg-[#F7F5F0] px-5 py-3.5">
                {gallery.map((img, idx) => (
                  <button
                    key={img.src + idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-[70px] w-[70px] shrink-0 overflow-hidden rounded-[14px] border bg-white p-1 transition-all ${
                      idx === activeImageIdx
                        ? 'border-[#C89B3C] ring-2 ring-[#C89B3C]/25'
                        : 'border-[#E5E0D8] hover:border-[#C89B3C]/60'
                    }`}
                  >
                    <img
                      src={img.src}
                      alt={img.alt || product.title}
                      className="h-full w-full rounded-[10px] object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5 lg:col-span-7">
          <div className="wm-pdp-enter rounded-[28px] border border-[#E5E0D8] bg-white p-6 shadow-[0_14px_34px_rgba(17,24,39,0.055)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  {product.brand && (
                    <Link
                      href={`/shop?brand=${encodeURIComponent(product.brandSlug || product.brand)}`}
                      className="rounded-full border border-[#C89B3C]/30 bg-[#C89B3C]/10 px-3 py-0.5 text-[11.5px] font-extrabold text-[#9F7425]"
                    >
                      {product.brand}
                    </Link>
                  )}
                  {product.sku && (
                    <span className="rounded-full bg-[#F9F8F5] px-3 py-0.5 text-[11.5px] font-bold text-[#6B7280] tabular-nums">
                      SKU: {product.sku}
                    </span>
                  )}
                </div>
                <h1 className="text-[22px] font-extrabold leading-[1.55] text-[#111827] sm:text-[26px]">
                  {product.title}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                aria-label={isEn ? 'Save to wishlist' : 'افزودن به علاقه‌مندی‌ها'}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-all ${
                  wishlisted
                    ? 'border-[#C0392B]/35 bg-[#C0392B]/5 text-[#C0392B]'
                    : 'border-[#E5E0D8] bg-white text-[#6B7280] hover:border-[#C0392B] hover:text-[#C0392B]'
                }`}
              >
                <Heart className={`h-5 w-5 ${wishlisted ? 'fill-[#C0392B]' : ''}`} />
              </button>
            </div>

            <p className="mt-3 text-[14.5px] leading-[1.9] text-[#6B7280]">
              {product.description}
            </p>

            {product.variants && product.variants.length > 0 && (
              <div className="mt-5 border-t border-[#E5E0D8] pt-5">
                <p className="mb-2.5 text-[13px] font-extrabold text-[#111827]">
                  {isEn ? 'Select Option:' : 'انتخاب رنگ / نسخه:'}{' '}
                  <span className="text-[#9F7425]">{activeVariant?.label}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v, idx) => {
                    const active = idx === selectedVariantIdx;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantIdx(idx)}
                        className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[12.5px] font-bold transition-all ${
                          active
                            ? 'border-[#C89B3C] bg-[#C89B3C]/12 text-[#111827] shadow-2xs ring-2 ring-[#C89B3C]/20'
                            : 'border-[#E5E0D8] bg-[#F9F8F5] text-[#1F2937] hover:border-[#C89B3C]/50'
                        }`}
                      >
                        {v.colorHex && (
                          <span
                            className="h-4 w-4 rounded-full border border-black/15"
                            style={{ backgroundColor: v.colorHex }}
                          />
                        )}
                        <span>{v.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="wm-pdp-enter relative overflow-hidden rounded-[28px] border border-[#E5E0D8] bg-white shadow-[0_18px_45px_rgba(17,24,39,0.075)]">
            <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />
            <div className="space-y-5 p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="block text-[12px] font-bold text-[#6B7280]">
                    {isEn ? 'Price' : 'قیمت محصول'}
                  </span>
                  <div className="mt-1 flex flex-wrap items-baseline gap-3">
                    <span className="text-[24px] font-extrabold text-[#9F7425] tabular-nums sm:text-[27px]">
                      {formatPrice(effectivePrice, product.currency, locale)}
                    </span>
                    {hasDiscount && (
                      <span className="text-[14px] text-[#6B7280] line-through tabular-nums">
                        {formatPrice(product.compareAtPrice, product.currency, locale)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="inline-flex items-center rounded-[16px] border border-[#E5E0D8] bg-[#F9F8F5] p-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label={isEn ? 'Decrease quantity' : 'کاهش تعداد'}
                    className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white text-[#111827] shadow-2xs hover:text-[#9F7425]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-10 text-center text-[15px] font-extrabold text-[#111827] tabular-nums">
                    {formatPersianNumber(quantity, locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    aria-label={isEn ? 'Increase quantity' : 'افزایش تعداد'}
                    className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white text-[#111827] shadow-2xs hover:text-[#9F7425]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {product.guarantee && (
                  <div className="flex items-center gap-2.5 rounded-[16px] border border-[#E5E0D8] bg-[#F9F8F5] px-3.5 py-2.5 text-[12.5px] font-bold text-[#1F2937]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#C89B3C]" />
                    <span>{product.guarantee}</span>
                  </div>
                )}
                <div className="flex items-center gap-2.5 rounded-[16px] border border-[#E5E0D8] bg-[#F9F8F5] px-3.5 py-2.5 text-[12.5px] font-bold text-[#1F2937]">
                  <Truck className="h-4 w-4 shrink-0 text-[#C89B3C]" />
                  <span>
                    {product.inStock
                      ? isEn
                        ? 'In Stock · Ready to dispatch'
                        : 'موجود در انبار · آماده ارسال سریع'
                      : isEn
                        ? 'Currently out of stock'
                        : 'ناموجود'}
                  </span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() =>
                    addToCart(
                      { ...product, price: effectivePrice },
                      quantity,
                      activeVariant?.label,
                    )
                  }
                  className="wm-cta-dark h-12 rounded-[16px] text-[14.5px] font-extrabold"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>{isEn ? 'Add to Cart' : 'افزودن به سبد خرید'}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={!product.inStock}
                  onClick={() => openBuyDialog({ ...product, price: effectivePrice }, quantity)}
                  className="h-12 rounded-[16px] border-[#C89B3C]/60 bg-[#C89B3C]/10 text-[14.5px] font-extrabold text-[#9F7425] hover:bg-[#C89B3C]/18"
                >
                  <Zap className="h-4 w-4" />
                  <span>{isEn ? 'Instant Checkout' : 'خرید سریع بدون سبد'}</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="wm-pdp-enter rounded-[28px] border border-[#E5E0D8] bg-white p-6 shadow-[0_14px_34px_rgba(17,24,39,0.055)]">
            <Tabs defaultValue="specs">
              <TabsList className="mb-4 grid w-full grid-cols-3 rounded-[16px] bg-[#F9F8F5] p-1">
                <TabsTrigger value="specs" className="rounded-[12px] text-[13px] font-extrabold">
                  {isEn ? 'Specifications' : 'مشخصات فنی'}
                </TabsTrigger>
                <TabsTrigger value="desc" className="rounded-[12px] text-[13px] font-extrabold">
                  {isEn ? 'Description' : 'توضیحات'}
                </TabsTrigger>
                <TabsTrigger value="shipping" className="rounded-[12px] text-[13px] font-extrabold">
                  {isEn ? 'Shipping & Return' : 'ارسال و ضمانت'}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="specs">
                {product.specs.length > 0 ? (
                  <dl className="divide-y divide-[#E5E0D8]/70">
                    {product.specs.map((spec, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4"
                      >
                        <dt className="text-[13px] font-bold text-[#6B7280]">{spec.label}</dt>
                        <dd className="text-[13.5px] font-extrabold text-[#111827] sm:col-span-2">
                          {spec.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-[13.5px] text-[#6B7280]">{product.description}</p>
                )}
              </TabsContent>

              <TabsContent value="desc">
                {product.descriptionHtml ? (
                  <div
                    className="cms-prose text-[14px] leading-relaxed text-[#1F2937]"
                    dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
                  />
                ) : (
                  <p className="text-[14px] leading-relaxed text-[#1F2937]">
                    {product.description}
                  </p>
                )}
              </TabsContent>

              <TabsContent value="shipping">
                <ul className="space-y-3 text-[13.5px] text-[#1F2937]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C89B3C]" />
                    <span>
                      {isEn
                        ? 'Orders confirmed before 2 PM ship the same business day with tracking.'
                        : 'سفارش‌های ثبت‌شده پیش از ساعت ۱۴ در همان روز کاری بسته‌بندی و ارسال می‌شوند.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C89B3C]" />
                    <span>
                      {isEn
                        ? '7-day authenticity and return guarantee after delivery.'
                        : 'ضمانت اصالت و امکان بازگشت کالا تا ۷ روز پس از تحویل سفارش.'}
                    </span>
                  </li>
                </ul>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <div className="mb-6">
            <h2 className="wm-section-title text-[22px] font-extrabold text-[#111827]">
              {isEn ? 'Related Products' : 'محصولات مرتبط'}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
        <DialogContent className="max-w-3xl rounded-[24px] border-[#E5E0D8] bg-white p-3">
          <DialogTitle className="sr-only">{product.title}</DialogTitle>
          {activeImage?.src && (
            <img
              src={activeImage.src}
              alt={activeImage.alt || product.title}
              className="max-h-[80vh] w-full rounded-[16px] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
