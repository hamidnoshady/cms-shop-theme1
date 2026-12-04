'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, ShieldCheck, ShoppingBag, Zap } from 'lucide-react';
import { useStore } from '@/components/store-provider';
import { formatPrice } from '@/lib/eshobe-adapter';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export function QuickViewDialog() {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToCart,
    openBuyDialog,
    isWishlisted,
    toggleWishlist,
    locale,
    isEn,
  } = useStore();
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);

  useEffect(() => {
    setSelectedVariantIdx(0);
  }, [quickViewProduct?.id]);

  if (!quickViewProduct) {
    return <Dialog open={false} onOpenChange={() => setQuickViewProduct(null)} />;
  }

  const product = quickViewProduct;
  const activeVariant = product.variants?.[selectedVariantIdx];
  const displayPrice = product.price + (activeVariant?.priceDelta || 0);
  const wishlisted = isWishlisted(product.id);

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && setQuickViewProduct(null)}>
      <DialogContent className="max-w-[780px] overflow-hidden rounded-[28px] border border-[#E5E0D8] bg-white p-0 shadow-[0_24px_60px_rgba(17,24,39,0.2)]">
        <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />
        <div className="grid gap-6 p-6 md:grid-cols-12">
          <div className="wm-product-media-glow aspect-square overflow-hidden rounded-[20px] border border-[#E5E0D8] p-2 md:col-span-5">
            {product.image?.src ? (
              <img
                src={product.image.src}
                alt={product.image.alt || product.title}
                className="h-full w-full rounded-[14px] object-cover"
              />
            ) : null}
          </div>

          <div className="flex flex-col justify-between gap-4 md:col-span-7">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  {(product.brand || product.category) && (
                    <p className="text-[12px] font-bold text-[#9F7425]">
                      {[product.brand, product.category].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <DialogTitle className="mt-1 text-[19px] font-extrabold leading-snug text-[#111827]">
                    {product.title}
                  </DialogTitle>
                </div>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product)}
                  aria-label={isEn ? 'Toggle wishlist' : 'علاقه‌مندی'}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                    wishlisted
                      ? 'border-[#C0392B]/30 bg-[#C0392B]/5 text-[#C0392B]'
                      : 'border-[#E5E0D8] text-[#6B7280]'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${wishlisted ? 'fill-[#C0392B]' : ''}`} />
                </button>
              </div>

              <p className="text-[13.5px] leading-relaxed text-[#6B7280]">
                {product.description}
              </p>

              <div className="flex items-baseline gap-3">
                <span className="text-[20px] font-extrabold text-[#9F7425] tabular-nums">
                  {formatPrice(displayPrice, product.currency, locale)}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="text-[13px] text-[#6B7280] line-through tabular-nums">
                    {formatPrice(product.compareAtPrice, product.currency, locale)}
                  </span>
                )}
              </div>

              {/* Variation Swatches */}
              {product.variants && product.variants.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-[12px] font-extrabold text-[#111827]">
                    {isEn ? 'Option:' : 'انتخاب مدل:'}{' '}
                    <span className="font-semibold text-[#9F7425]">{activeVariant?.label}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((v, idx) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantIdx(idx)}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-bold transition-all ${
                          idx === selectedVariantIdx
                            ? 'border-[#C89B3C] bg-[#C89B3C]/10 text-[#111827]'
                            : 'border-[#E5E0D8] bg-[#F9F8F5] text-[#6B7280] hover:border-[#C89B3C]/50'
                        }`}
                      >
                        {v.colorHex && (
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: v.colorHex }}
                          />
                        )}
                        <span>{v.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {product.guarantee && (
                <div className="inline-flex items-center gap-2 rounded-[12px] bg-[#F9F8F5] px-3 py-1.5 text-[12px] font-bold text-[#1F2937]">
                  <ShieldCheck className="h-4 w-4 text-[#C89B3C]" />
                  <span>{product.guarantee}</span>
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => {
                    addToCart(product, 1, activeVariant?.label);
                    setQuickViewProduct(null);
                  }}
                  className="wm-cta-dark h-11 rounded-[14px] text-[13px] font-extrabold"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>{isEn ? 'Add to Cart' : 'افزودن به سبد'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!product.inStock}
                  onClick={() => openBuyDialog(product, 1)}
                  className="h-11 rounded-[14px] border-[#C89B3C]/50 bg-[#C89B3C]/8 text-[13px] font-extrabold text-[#9F7425] hover:bg-[#C89B3C]/15"
                >
                  <Zap className="h-4 w-4" />
                  <span>{isEn ? 'Buy Now' : 'خرید سریع'}</span>
                </Button>
              </div>
              <Link
                href={product.url}
                onClick={() => setQuickViewProduct(null)}
                className="block text-center text-[12.5px] font-bold text-[#6B7280] hover:text-[#9F7425]"
              >
                {isEn ? 'View full product details →' : 'مشاهده صفحه کامل محصول ←'}
              </Link>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
