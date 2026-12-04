'use client';

import React from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useStore } from '@/components/store-provider';
import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';

export function WishlistPageView() {
  const { wishlistIds, catalogProducts, isEn } = useStore();

  const savedProducts = catalogProducts.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="py-6 sm:py-8">
      <div className="mb-6 rounded-[26px] border border-[#E5E0D8] bg-gradient-to-br from-white to-[#F9F8F5] px-6 py-6 shadow-[0_12px_30px_rgba(17,24,39,0.045)] sm:px-8">
        <h1 className="wm-section-title text-[26px] font-extrabold text-[#111827] sm:text-[32px]">
          {isEn ? 'Your Wishlist' : 'لیست علاقه‌مندی‌ها'}
        </h1>
        <p className="mt-2 text-[13.5px] text-[#6B7280]">
          {isEn
            ? 'Products you saved for quick comparison and purchase.'
            : 'محصولاتی که برای بررسی و خرید بعدی ذخیره کرده‌اید.'}
        </p>
      </div>

      {savedProducts.length === 0 ? (
        <div className="rounded-[26px] border border-[#E5E0D8] bg-white px-6 py-16 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[20px] border border-[#E5E0D8] bg-[#F9F8F5] text-[#C89B3C]">
            <Heart className="h-7 w-7" />
          </div>
          <h2 className="text-[18px] font-extrabold text-[#111827]">
            {isEn ? 'Your wishlist is empty' : 'هنوز محصولی به علاقه‌مندی‌ها اضافه نشده است'}
          </h2>
          <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
            {isEn
              ? 'Tap the heart icon on any product card to save it here.'
              : 'با کلیک روی آیکون قلب در کارت هر محصول می‌توانید آن را ذخیره کنید.'}
          </p>
          <Button
            nativeButton={false}
            className="wm-cta-dark mt-5 h-11 rounded-[14px] px-6 font-extrabold"
            render={<Link href="/shop" />}
          >
            {isEn ? 'Browse Shop' : 'مشاهده فروشگاه'}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
