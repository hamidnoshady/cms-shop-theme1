'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import gsap from 'gsap';
import { SlidersHorizontal, Search, X, RotateCcw } from 'lucide-react';
import type { AdaptedProduct } from '@/lib/eshobe-types';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import { useStore } from '@/components/store-provider';
import { ProductCard } from '@/components/product-card';
import { ProductCardSkeleton } from '@/components/store-skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

const PRICE_PRESETS = [
  { id: 'all', faLabel: 'همه قیمت‌ها', enLabel: 'All Prices', max: Infinity },
  { id: '1m', faLabel: 'تا ۱ میلیون تومان', enLabel: 'Under 1M', max: 1_000_000 },
  { id: '2.5m', faLabel: 'تا ۲.۵ میلیون تومان', enLabel: 'Under 2.5M', max: 2_500_000 },
  { id: '4.5m', faLabel: 'تا ۴.۵ میلیون تومان', enLabel: 'Under 4.5M', max: 4_500_000 },
];

export function ShopArchiveView({
  initialProducts,
}: {
  initialProducts: AdaptedProduct[];
}) {
  const { site, catalogProducts, isEn, locale, dir } = useStore();
  const searchParams = useSearchParams();
  const gridColsClass =
    site?.settings?.productsPerRow === '4'
      ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
      : 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3';

  const allProducts = catalogProducts.length > 0 ? catalogProducts : initialProducts;

  const initialQuery = searchParams.get('q') || '';
  const initialCat = searchParams.get('category') || '';
  const initialBrand = searchParams.get('brand') || '';
  const initialStyle = searchParams.get('style') || '';
  const initialOnSale = searchParams.get('on_sale') === '1';
  const initialMaxPrice = Number(searchParams.get('max_price') || 0);
  const initialSort = searchParams.get('sort') || 'featured';

  const [query, setQuery] = useState(initialQuery);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialCat ? [initialCat] : [],
  );
  const [selectedBrands, setSelectedBrands] = useState<string[]>(
    initialBrand ? [initialBrand] : [],
  );
  const [selectedStyle, setSelectedStyle] = useState(initialStyle);
  const [maxPrice, setMaxPrice] = useState<number>(initialMaxPrice > 0 ? initialMaxPrice : Infinity);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyOnSale, setOnlyOnSale] = useState(initialOnSale);
  const [sortBy, setSortBy] = useState(initialSort);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const hasMountedRef = useRef(false);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const categories = useMemo(() => {
    const map = new Map<string, { slug: string; label: string; count: number }>();
    allProducts.forEach((p) => {
      const slug = p.categorySlug || p.category || '';
      const label = p.category || slug;
      if (!slug) return;
      const cur = map.get(slug);
      map.set(slug, { slug, label, count: (cur?.count || 0) + 1 });
    });
    return Array.from(map.values());
  }, [allProducts]);

  const brands = useMemo(() => {
    const map = new Map<string, { slug: string; label: string; count: number }>();
    allProducts.forEach((p) => {
      const slug = p.brandSlug || p.brand || '';
      const label = p.brand || slug;
      if (!slug) return;
      const cur = map.get(slug);
      map.set(slug, { slug, label, count: (cur?.count || 0) + 1 });
    });
    return Array.from(map.values());
  }, [allProducts]);

  const styles = useMemo(() => {
    const labels: Record<string, { fa: string; en: string }> = {
      classic: { fa: 'کلاسیک', en: 'Classic' },
      sport: { fa: 'اسپرت', en: 'Sport' },
      formal: { fa: 'رسمی', en: 'Formal' },
      gift: { fa: 'هدیه و پک ویژه', en: 'Gift Sets' },
    };
    const set = new Set<string>();
    allProducts.forEach((p) => {
      if (p.styleTag) set.add(p.styleTag);
    });
    return Array.from(set).map((slug) => ({
      slug,
      label: isEn ? labels[slug]?.en || slug : labels[slug]?.fa || slug,
    }));
  }, [allProducts, isEn]);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const resetAll = () => {
    setQuery('');
    setSelectedCategories([]);
    setSelectedBrands([]);
    setSelectedStyle('');
    setMaxPrice(Infinity);
    setOnlyInStock(false);
    setOnlyOnSale(false);
    setSortBy('featured');
  };

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedCategories.length > 0 ||
    selectedBrands.length > 0 ||
    Boolean(selectedStyle) ||
    Number.isFinite(maxPrice) ||
    onlyInStock ||
    onlyOnSale;

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allProducts.filter((p) => {
      if (q) {
        const hay = `${p.title} ${p.description} ${p.brand || ''} ${p.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (selectedCategories.length > 0) {
        const slug = p.categorySlug || p.category || '';
        if (!selectedCategories.includes(slug)) return false;
      }
      if (selectedBrands.length > 0) {
        const slug = p.brandSlug || p.brand || '';
        if (!selectedBrands.includes(slug)) return false;
      }
      if (selectedStyle && p.styleTag !== selectedStyle) return false;
      if (Number.isFinite(maxPrice) && p.price > maxPrice) return false;
      if (onlyInStock && !p.inStock) return false;
      if (onlyOnSale && !(p.compareAtPrice && p.compareAtPrice > p.price)) return false;
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'discount')
      sorted.sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0));
    return sorted;
  }, [
    allProducts,
    query,
    selectedCategories,
    selectedBrands,
    selectedStyle,
    maxPrice,
    onlyInStock,
    onlyOnSale,
    sortBy,
  ]);

  const filterKey = `${query}|${selectedCategories.join(',')}|${selectedBrands.join(',')}|${selectedStyle}|${maxPrice}|${onlyInStock}|${onlyOnSale}|${sortBy}`;

  // Brief shadcn skeleton shimmer on filter/sort updates
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    setIsFiltering(true);
    const id = window.setTimeout(() => setIsFiltering(false), 180);
    return () => window.clearTimeout(id);
  }, [filterKey]);

  // GSAP staggered product card entrance
  useEffect(() => {
    if (isFiltering || !gridRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const cards = Array.from(gridRef.current.querySelectorAll<HTMLElement>('.wm-shop-card'));
    if (cards.length === 0) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        cards,
        { y: 20, opacity: 0.12, scale: 0.97 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.46,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    }, gridRef);
    return () => ctx.revert();
  }, [isFiltering, filterKey]);

  const FilterPanelBody = (
    <div className="divide-y divide-[#E5E0D8]/80 px-5 pb-4">
      <Accordion defaultValue={['cat', 'brand', 'price']}>
        <AccordionItem value="cat" className="border-b border-[#E5E0D8]/80">
          <AccordionTrigger className="py-3.5 text-[13.5px] font-extrabold text-[#111827] hover:no-underline">
            {isEn ? 'Categories' : 'دسته‌بندی محصولات'}
          </AccordionTrigger>
          <AccordionContent className="pb-3.5">
            <div className="space-y-1.5">
              {categories.map((cat) => {
                const checked = selectedCategories.includes(cat.slug);
                return (
                  <label
                    key={cat.slug}
                    className={`flex cursor-pointer items-center justify-between rounded-[12px] border px-3 py-2 text-[13px] font-bold transition-colors ${
                      checked
                        ? 'border-[#C89B3C]/50 bg-[#C89B3C]/10 text-[#9F7425]'
                        : 'border-transparent text-[#1F2937] hover:bg-[#F9F8F5]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          toggleItem(selectedCategories, cat.slug, setSelectedCategories)
                        }
                        className="h-4 w-4 accent-[#C89B3C]"
                      />
                      <span>{cat.label}</span>
                    </span>
                    <span className="text-[11.5px] font-semibold text-[#6B7280] tabular-nums">
                      {formatPersianNumber(cat.count, locale)}
                    </span>
                  </label>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="brand" className="border-b border-[#E5E0D8]/80">
          <AccordionTrigger className="py-3.5 text-[13.5px] font-extrabold text-[#111827] hover:no-underline">
            {isEn ? 'Brands' : 'برند'}
          </AccordionTrigger>
          <AccordionContent className="pb-3.5">
            <div className="space-y-1.5">
              {brands.map((b) => {
                const checked = selectedBrands.includes(b.slug);
                return (
                  <label
                    key={b.slug}
                    className={`flex cursor-pointer items-center justify-between rounded-[12px] border px-3 py-2 text-[13px] font-bold transition-colors ${
                      checked
                        ? 'border-[#C89B3C]/50 bg-[#C89B3C]/10 text-[#9F7425]'
                        : 'border-transparent text-[#1F2937] hover:bg-[#F9F8F5]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(selectedBrands, b.slug, setSelectedBrands)}
                        className="h-4 w-4 accent-[#C89B3C]"
                      />
                      <span>{b.label}</span>
                    </span>
                    <span className="text-[11.5px] font-semibold text-[#6B7280] tabular-nums">
                      {formatPersianNumber(b.count, locale)}
                    </span>
                  </label>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="price" className="border-b border-[#E5E0D8]/80">
          <AccordionTrigger className="py-3.5 text-[13.5px] font-extrabold text-[#111827] hover:no-underline">
            {isEn ? 'Price Range' : 'محدوده قیمت'}
          </AccordionTrigger>
          <AccordionContent className="pb-3.5">
            <div className="space-y-1.5">
              {PRICE_PRESETS.map((preset) => {
                const active = maxPrice === preset.max;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setMaxPrice(preset.max)}
                    className={`flex w-full items-center justify-between rounded-[12px] border px-3 py-2 text-start text-[12.5px] font-bold transition-colors ${
                      active
                        ? 'border-[#C89B3C]/50 bg-[#C89B3C]/10 text-[#9F7425]'
                        : 'border-transparent text-[#1F2937] hover:bg-[#F9F8F5]'
                    }`}
                  >
                    <span>{isEn ? preset.enLabel : preset.faLabel}</span>
                  </button>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {styles.length > 0 && (
          <AccordionItem value="style" className="border-b-0">
            <AccordionTrigger className="py-3.5 text-[13.5px] font-extrabold text-[#111827] hover:no-underline">
              {isEn ? 'Style' : 'سبک طراحی'}
            </AccordionTrigger>
            <AccordionContent className="pb-3">
              <div className="flex flex-wrap gap-1.5">
                {styles.map((st) => {
                  const active = selectedStyle === st.slug;
                  return (
                    <button
                      key={st.slug}
                      type="button"
                      onClick={() => setSelectedStyle(active ? '' : st.slug)}
                      className={`rounded-full border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                        active
                          ? 'border-[#C89B3C] bg-[#C89B3C]/12 text-[#9F7425]'
                          : 'border-[#E5E0D8] bg-[#F9F8F5] text-[#1F2937] hover:border-[#C89B3C]/50'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </AccordionContent>
          </AccordionItem>
        )}
      </Accordion>

      <div className="space-y-2.5 pt-4">
        <label className="flex cursor-pointer items-center justify-between rounded-[12px] bg-[#F9F8F5] px-3 py-2.5 text-[13px] font-bold text-[#111827]">
          <span>{isEn ? 'In-Stock Only' : 'فقط کالاهای موجود'}</span>
          <input
            type="checkbox"
            checked={onlyInStock}
            onChange={(e) => setOnlyInStock(e.target.checked)}
            className="h-4 w-4 accent-[#C89B3C]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between rounded-[12px] bg-[#F9F8F5] px-3 py-2.5 text-[13px] font-bold text-[#111827]">
          <span>{isEn ? 'Special Discounts Only' : 'فقط پیشنهادهای تخفیف‌دار'}</span>
          <input
            type="checkbox"
            checked={onlyOnSale}
            onChange={(e) => setOnlyOnSale(e.target.checked)}
            className="h-4 w-4 accent-[#C89B3C]"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="py-5 sm:py-7">
      <div className="mb-5 rounded-[26px] border border-[#E5E0D8] bg-gradient-to-br from-white to-[#F9F8F5] px-6 py-6 shadow-[0_12px_30px_rgba(17,24,39,0.045)] sm:px-8">
        <h1 className="text-[26px] font-extrabold text-[#111827] sm:text-[34px]">
          {onlyOnSale
            ? isEn
              ? 'Special Discounted Offers'
              : 'پیشنهادهای تخفیف‌دار'
            : isEn
              ? 'Store Catalogue'
              : 'فروشگاه محصولات'}
        </h1>
        <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-[#6B7280]">
          {isEn
            ? 'Browse verified products synced live with Eshobe CMS. Filter by category, brand, style, or budget.'
            : 'انتخاب سریع میان کالاهای اصیل و منتخب با ضمانت اصالت و ارسال سریع سراسری.'}
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="sticky top-[98px] hidden overflow-hidden rounded-[24px] border border-[#E5E0D8] bg-white shadow-[0_14px_34px_rgba(17,24,39,0.055)] lg:block">
          <div className="flex min-h-[58px] items-center justify-between border-b border-[#E5E0D8] px-5 py-3">
            <strong className="text-[15px] font-extrabold text-[#111827]">
              {isEn ? 'Filters' : 'فیلتر محصولات'}
            </strong>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-extrabold text-[#9F7425] transition-colors hover:bg-[#C89B3C]/12"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{isEn ? 'Reset' : 'حذف فیلترها'}</span>
              </button>
            )}
          </div>
          {FilterPanelBody}
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#E5E0D8] bg-white p-3.5 shadow-[0_8px_22px_rgba(17,24,39,0.04)]">
            <div className="flex flex-1 items-center gap-2">
              <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
                <SheetTrigger
                  render={
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-10 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5] font-extrabold text-[#111827] lg:hidden"
                    />
                  }
                >
                  <SlidersHorizontal className="h-4 w-4 text-[#C89B3C]" />
                  <span>{isEn ? 'Filters' : 'فیلترها'}</span>
                </SheetTrigger>
                <SheetContent side={dir === 'rtl' ? 'right' : 'left'} className="w-[320px] bg-white p-0">
                  <SheetHeader className="border-b border-[#E5E0D8] px-5 py-4 text-start">
                    <SheetTitle className="flex items-center justify-between text-[15px] font-extrabold text-[#111827]">
                      <span>{isEn ? 'Filter Products' : 'فیلتر محصولات'}</span>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetAll}
                          className="text-[12px] font-bold text-[#9F7425]"
                        >
                          {isEn ? 'Reset' : 'پاک کردن'}
                        </button>
                      )}
                    </SheetTitle>
                  </SheetHeader>
                  <div className="overflow-y-auto">{FilterPanelBody}</div>
                </SheetContent>
              </Sheet>

              <div className="relative flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isEn ? 'Search in shop...' : 'جستجو در فروشگاه...'}
                  className="h-10 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5] ps-9 text-[13px]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-[12.5px] font-bold text-[#6B7280] tabular-nums sm:inline">
                {isEn
                  ? `${filteredProducts.length} items`
                  : `${formatPersianNumber(filteredProducts.length, locale)} کالا`}
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label={isEn ? 'Sort products' : 'مرتب‌سازی'}
                className="h-10 rounded-[14px] border border-[#E5E0D8] bg-[#F9F8F5] px-3 text-[12.5px] font-bold text-[#111827] outline-none focus:border-[#C89B3C]"
              >
                <option value="featured">{isEn ? 'Featured' : 'پیشنهاد فروشگاه'}</option>
                <option value="price_asc">{isEn ? 'Price: Low to High' : 'ارزان‌ترین'}</option>
                <option value="price_desc">{isEn ? 'Price: High to Low' : 'گران‌ترین'}</option>
                <option value="discount">{isEn ? 'Highest Discount' : 'بیشترین تخفیف'}</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2">
              {selectedCategories.map((slug) => (
                <button
                  key={`c-${slug}`}
                  type="button"
                  onClick={() => toggleItem(selectedCategories, slug, setSelectedCategories)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 text-[12px] font-bold text-[#9F7425]"
                >
                  <span>{categories.find((c) => c.slug === slug)?.label || slug}</span>
                  <X className="h-3 w-3" />
                </button>
              ))}
              {selectedBrands.map((slug) => (
                <button
                  key={`b-${slug}`}
                  type="button"
                  onClick={() => toggleItem(selectedBrands, slug, setSelectedBrands)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 text-[12px] font-bold text-[#9F7425]"
                >
                  <span>{brands.find((b) => b.slug === slug)?.label || slug}</span>
                  <X className="h-3 w-3" />
                </button>
              ))}
              {Number.isFinite(maxPrice) && (
                <button
                  type="button"
                  onClick={() => setMaxPrice(Infinity)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 text-[12px] font-bold text-[#9F7425]"
                >
                  <span>
                    {isEn ? 'Up to ' : 'تا '}
                    {formatPrice(maxPrice, 'IRT', locale)}
                  </span>
                  <X className="h-3 w-3" />
                </button>
              )}
              {onlyOnSale && (
                <button
                  type="button"
                  onClick={() => setOnlyOnSale(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C0392B]/30 bg-[#C0392B]/10 px-3 py-1 text-[12px] font-bold text-[#C0392B]"
                >
                  <span>{isEn ? 'On Sale' : 'تخفیف‌دار'}</span>
                  <X className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={resetAll}
                className="text-[12px] font-extrabold text-[#6B7280] hover:text-[#111827]"
              >
                {isEn ? 'Clear all' : 'حذف همه'}
              </button>
            </div>
          )}

          {isFiltering ? (
            <div className={gridColsClass}>
              {Array.from({ length: Math.min(6, Math.max(3, filteredProducts.length || 6)) }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-[24px] border border-[#E5E0D8] bg-white px-6 py-16 text-center">
              <p className="text-[16px] font-extrabold text-[#111827]">
                {isEn ? 'No products match your filters' : 'محصولی با این فیلترها پیدا نشد'}
              </p>
              <p className="mt-1.5 text-[13.5px] text-[#6B7280]">
                {isEn
                  ? 'Try removing one or more filters to view all available items.'
                  : 'فیلترها را تغییر دهید یا همه محصولات را مشاهده کنید.'}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={resetAll}
                className="mt-4 rounded-[14px] border-[#E5E0D8] font-bold"
              >
                {isEn ? 'Reset Filters' : 'نمایش همه محصولات'}
              </Button>
            </div>
          ) : (
            <div ref={gridRef} className={gridColsClass}>
              {filteredProducts.map((product) => (
                <div key={product.id} className="wm-shop-card">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
