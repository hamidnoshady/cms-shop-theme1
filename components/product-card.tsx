'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import type { AdaptedProduct } from '@/lib/eshobe-types';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import { useStore } from '@/components/store-provider';
import { Button } from '@/components/ui/button';

export function ProductCard({ product }: { product: AdaptedProduct }) {
  const {
    site,
    locale,
    isEn,
    addToCart,
    setQuickViewProduct,
    isWishlisted,
    toggleWishlist,
  } = useStore();
  const cardRef = useRef<HTMLElement | null>(null);
  const wishlisted = isWishlisted(product.id);
  const enableMotion = site?.settings?.enableMotion !== false;

  const hasDiscount =
    product.compareAtPrice != null && product.compareAtPrice > product.price;
  const discountPct =
    product.discountPercent ||
    (hasDiscount && product.compareAtPrice
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0);

  const handleEnter = () => {
    if (!enableMotion || !cardRef.current) return;
    gsap.to(cardRef.current, { y: -4, duration: 0.25, ease: 'power2.out' });
  };

  const handleLeave = () => {
    if (!enableMotion || !cardRef.current) return;
    gsap.to(cardRef.current, { y: 0, duration: 0.25, ease: 'power2.out' });
  };

  return (
    <article
      ref={cardRef}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      className="wm-card-surface group relative flex h-full flex-col rounded-[22px] border border-[var(--border)] p-3.5 transition-colors hover:border-[var(--brand-accent)]/55 hover:shadow-[0_18px_38px_rgba(17,24,39,0.08)]"
    >
      {/* Media Box — exact .wm-product-card__media */}
      <div className="wm-product-media-glow relative aspect-square w-full overflow-hidden rounded-[18px] border border-[#E5E0D8]/70">
        <Link href={product.url} className="block h-full w-full">
          {product.image?.src ? (
            <>
              <img
                src={product.image.src}
                alt={product.image.alt || product.title}
                loading="lazy"
                className={`h-full w-full object-cover transition-all duration-500 ${
                  product.hoverImage?.src
                    ? 'group-hover:scale-105 group-hover:opacity-0'
                    : 'group-hover:scale-105'
                }`}
              />
              {product.hoverImage?.src && (
                <img
                  src={product.hoverImage.src}
                  alt={product.hoverImage.alt || product.title}
                  loading="lazy"
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#F9F8F5] text-xs font-semibold text-[#6B7280]">
              {product.title}
            </div>
          )}
        </Link>

        {/* Sale Badge — #C0392B pill matching --wm-sale-badge-bg */}
        <div className="pointer-events-none absolute start-2.5 top-2.5 flex flex-col gap-1.5">
          {hasDiscount && discountPct > 0 && (
            <span className="inline-flex items-center rounded-full bg-[#C0392B] px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm tabular-nums">
              {isEn
                ? `-${discountPct}%`
                : `${formatPersianNumber(discountPct, locale)}٪ تخفیف`}
            </span>
          )}
          {!product.inStock && (
            <span className="inline-flex items-center rounded-full bg-[#111827]/85 px-2.5 py-0.5 text-[11px] font-bold text-white">
              {isEn ? 'Sold Out' : 'ناموجود'}
            </span>
          )}
        </div>

        {/* Floating Wishlist + Quick View actions */}
        <div className="absolute end-2.5 top-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            aria-label={isEn ? 'Toggle wishlist' : 'افزودن به علاقه‌مندی‌ها'}
            className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur-sm transition-all ${
              wishlisted
                ? 'border-[#C0392B]/30 bg-white text-[#C0392B]'
                : 'border-[#E5E0D8] bg-white/92 text-[#6B7280] hover:border-[#C89B3C]/60 hover:text-[#C0392B]'
            }`}
          >
            <Heart className={`h-4 w-4 ${wishlisted ? 'fill-[#C0392B]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={isEn ? 'Quick view' : 'مشاهده سریع'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E0D8] bg-white/92 text-[#6B7280] shadow-sm backdrop-blur-sm transition-all hover:border-[#C89B3C]/60 hover:text-[#111827]"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Product Body */}
      <div className="flex flex-1 flex-col pt-3.5">
        {(product.brand || product.category) && (
          <div className="mb-1 flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#6B7280]">
            <span className="truncate">{product.brand || product.category}</span>
            {product.variants && product.variants.length > 0 && (
              <div className="flex items-center gap-1" aria-hidden="true">
                {product.variants.slice(0, 3).map((v) =>
                  v.colorHex ? (
                    <span
                      key={v.id}
                      className="h-2.5 w-2.5 rounded-full border border-[#E5E0D8]"
                      style={{ backgroundColor: v.colorHex }}
                    />
                  ) : null,
                )}
              </div>
            )}
          </div>
        )}

        <Link
          href={product.url}
          className="line-clamp-2 min-h-[44px] text-[14px] font-extrabold leading-[1.6] text-[var(--primary)] transition-colors hover:text-[var(--brand-accent-dark)]"
        >
          {product.title}
        </Link>

        {/* Price Block — Accent dark bold price driven by CMS theme token */}
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span className="text-[15px] font-extrabold text-[var(--brand-accent-dark)] tabular-nums">
            {formatPrice(product.price, product.currency, locale)}
          </span>
          {hasDiscount && (
            <span className="text-[12px] font-medium text-[#6B7280] line-through tabular-nums">
              {formatPrice(product.compareAtPrice, product.currency, locale)}
            </span>
          )}
        </div>

        {/* Full-width Outlined Action Button — exact .wm-product-card CTA */}
        <div className="mt-3.5 pt-1">
          <Button
            type="button"
            variant="outline"
            disabled={!product.inStock}
            onClick={() => addToCart(product, 1, product.variants?.[0]?.label)}
            className="h-10 w-full rounded-[14px] border-[var(--border)] bg-white text-[13px] font-extrabold text-[var(--primary)] transition-all hover:border-[var(--brand-accent)] hover:bg-[var(--brand-accent)]/10 hover:text-[var(--brand-accent-dark)]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>
              {product.inStock
                ? isEn
                  ? 'Add to Cart'
                  : 'افزودن به سبد خرید'
                : isEn
                  ? 'Out of Stock'
                  : 'ناموجود'}
            </span>
          </Button>
        </div>
      </div>
    </article>
  );
}
