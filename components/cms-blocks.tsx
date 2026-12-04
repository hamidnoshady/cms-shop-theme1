'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Headphones,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import type { AdaptedProduct, CmsBlock, TrustItem } from '@/lib/eshobe-types';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import { fetchProducts, submitCmsForm } from '@/lib/eshobe-client';
import { useStore } from '@/components/store-provider';
import { ProductCard } from '@/components/product-card';
import { HeroSlider } from '@/components/hero-slider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

gsap.registerPlugin(ScrollTrigger);

function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="wm-section-title text-[22px] font-extrabold tracking-tight text-[var(--primary)] sm:text-[25px]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-2 text-[13.5px] font-medium text-[#6B7280]">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}

function resolveBlockProducts(
  block: Extract<CmsBlock, { type: 'productGrid' | 'productCarousel' }>,
  allProducts: AdaptedProduct[],
) {
  if (block.populateBy === 'selection' && block.productIds.length > 0) {
    const byId = new Map(allProducts.map((p) => [p.id, p]));
    const picked = block.productIds
      .map((id) => byId.get(id))
      .filter((p): p is AdaptedProduct => Boolean(p));
    if (picked.length > 0) return picked.slice(0, block.limit);
  }
  return allProducts.slice(0, block.limit);
}

function ProductCarouselBlock({
  block,
  initialProducts,
}: {
  block: Extract<CmsBlock, { type: 'productCarousel' }>;
  initialProducts: AdaptedProduct[];
}) {
  const { site, locale, base, isEn, dir } = useStore();
  const [items, setItems] = useState<AdaptedProduct[]>(() =>
    resolveBlockProducts(block, initialProducts),
  );
  const [hovered, setHovered] = useState(false);
  const [activeDot, setActiveDot] = useState(0);
  const [dotCount, setDotCount] = useState(1);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setItems(resolveBlockProducts(block, initialProducts));
  }, [block, initialProducts]);

  useEffect(() => {
    if (!base) return;
    let cancelled = false;
    fetchProducts({
      locale,
      base,
      limit: block.limit,
      ids: block.populateBy === 'selection' ? block.productIds : undefined,
      currency: site?.store.currency || 'IRT',
      mediaOrigin: site?.mediaOrigin || '',
    })
      .then((docs) => {
        if (!cancelled && docs.length > 0) setItems(docs);
      })
      .catch(() => {
        /* keep initial items */
      });
    return () => {
      cancelled = true;
    };
  }, [block, locale, base, site]);

  const syncMetrics = React.useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 12) {
      setDotCount(1);
      setActiveDot(0);
      return;
    }
    const step = Math.max(296, Math.round(el.clientWidth * 0.55));
    const pages = Math.max(2, Math.min(6, Math.ceil(maxScroll / step) + 1));
    setDotCount(pages);
    const offset = dir === 'rtl' ? Math.abs(el.scrollLeft) : Math.max(0, el.scrollLeft);
    const progress = Math.min(1, Math.max(0, offset / maxScroll));
    setActiveDot(Math.round(progress * (pages - 1)));
  }, [dir]);

  useEffect(() => {
    syncMetrics();
    window.addEventListener('resize', syncMetrics, { passive: true });
    return () => window.removeEventListener('resize', syncMetrics);
  }, [syncMetrics, items.length]);

  const animateToOffset = React.useCallback(
    (targetOffset: number) => {
      const el = trackRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const clamped = Math.max(0, Math.min(maxScroll, targetOffset));
      const targetScrollLeft = dir === 'rtl' ? -clamped : clamped;
      gsap.killTweensOf(el);
      gsap.to(el, {
        scrollLeft: targetScrollLeft,
        duration: 0.65,
        ease: 'power3.out',
        overwrite: 'auto',
        onComplete: syncMetrics,
      });
    },
    [dir, syncMetrics],
  );

  const scrollTrack = React.useCallback(
    (stepDir: -1 | 1) => {
      const el = trackRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      if (maxScroll <= 4) return;
      const currentOffset = dir === 'rtl' ? Math.abs(el.scrollLeft) : Math.max(0, el.scrollLeft);
      const stepSize = Math.min(maxScroll, Math.max(296, Math.round(el.clientWidth * 0.58)));

      let nextOffset = currentOffset + stepDir * stepSize;
      if (stepDir > 0 && currentOffset >= maxScroll - 12) {
        nextOffset = 0;
      } else if (stepDir < 0 && currentOffset <= 12) {
        nextOffset = maxScroll;
      } else {
        nextOffset = Math.max(0, Math.min(maxScroll, nextOffset));
      }
      animateToOffset(nextOffset);
    },
    [dir, animateToOffset],
  );

  // Gentle auto-slide every 5.5s (pauses on hover/touch)
  useEffect(() => {
    if (hovered || items.length <= 2) return;
    const id = window.setInterval(() => {
      scrollTrack(1);
    }, 5500);
    return () => window.clearInterval(id);
  }, [hovered, items.length, scrollTrack]);

  const DirArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const sectionId =
    block.variant === 'bestsellers'
      ? 'wm-home-bestsellers'
      : block.variant === 'discounts'
        ? 'wm-home-discounts'
        : undefined;

  if (items.length === 0) return null;

  return (
    <section
      id={sectionId}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="wm-reveal-section py-8 sm:py-10"
    >
      <SectionHeader
        title={block.heading}
        subtitle={block.intro}
        action={
          <div className="flex items-center gap-2.5">
            {block.viewAllUrl && (
              <Link
                href={block.viewAllUrl}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-4 py-2 text-[12.5px] font-extrabold text-[var(--primary)] shadow-2xs transition-colors hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent-dark)]"
              >
                <span>{isEn ? 'View All' : 'مشاهده همه'}</span>
                <DirArrow className="h-3.5 w-3.5" />
              </Link>
            )}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollTrack(-1)}
                aria-label={isEn ? 'Scroll previous' : 'قبلی'}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-white text-[var(--primary)] shadow-2xs transition-all hover:border-[var(--brand-accent)] hover:bg-[var(--secondary)] hover:text-[var(--brand-accent-dark)] active:scale-95"
              >
                {dir === 'rtl' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => scrollTrack(1)}
                aria-label={isEn ? 'Scroll next' : 'بعدی'}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-white text-[var(--primary)] shadow-2xs transition-all hover:border-[var(--brand-accent)] hover:bg-[var(--secondary)] hover:text-[var(--brand-accent-dark)] active:scale-95"
              >
                {dir === 'rtl' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            </div>
          </div>
        }
      />

      <div
        ref={trackRef}
        onScroll={syncMetrics}
        className="wm-no-scrollbar flex gap-4 overflow-x-auto pb-2"
      >
        {items.map((product) => (
          <div
            key={product.id}
            className="wm-gsap-card w-[74vw] max-w-[285px] shrink-0 sm:w-[270px] lg:w-[282px]"
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>

      {dotCount > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {Array.from({ length: dotCount }).map((_, idx) => {
            const active = idx === activeDot;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  const el = trackRef.current;
                  if (!el) return;
                  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
                  animateToOffset((idx / Math.max(1, dotCount - 1)) * maxScroll);
                }}
                aria-label={isEn ? `Slide ${idx + 1}` : `صفحه ${idx + 1}`}
                className={`h-2 cursor-pointer rounded-full transition-all duration-300 ${
                  active ? 'w-6 bg-[var(--brand-accent)]' : 'w-2 bg-[var(--border)] hover:bg-[var(--brand-accent)]/60'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

function BrandCategoriesBlock({
  block,
}: {
  block: Extract<CmsBlock, { type: 'brandCategories' }>;
}) {
  const { locale, isEn } = useStore();
  if (!block.items.length) return null;

  return (
    <section className="wm-reveal-section py-8 sm:py-10">
      <SectionHeader title={block.heading} subtitle={block.subtitle} />
      <div className="wm-no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4">
        {block.items.map((item) => (
          <Link
            key={item.slug + item.name}
            href={item.href}
            className="wm-gsap-card wm-card-surface group flex min-w-[230px] snap-start items-center gap-3.5 rounded-[20px] border border-[var(--border)] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand-accent)]/60 hover:shadow-[0_14px_30px_rgba(17,24,39,0.07)] sm:min-w-0"
          >
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[16px] border border-[var(--border)]/80 bg-white p-1">
              {item.image?.src ? (
                <img
                  src={item.image.src}
                  alt={item.image.alt || item.name}
                  loading="lazy"
                  className="h-full w-full rounded-[12px] object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-[12px] bg-[var(--secondary)] text-sm font-extrabold text-[var(--brand-accent-dark)]">
                  {item.name.slice(0, 2)}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <strong className="block truncate text-[15px] font-extrabold text-[var(--primary)] group-hover:text-[var(--brand-accent-dark)]">
                {item.name}
              </strong>
              <span className="mt-0.5 block text-[12px] font-extrabold text-[var(--brand-accent-dark)] tabular-nums">
                {isEn
                  ? `${item.count} products`
                  : `${formatPersianNumber(item.count, locale)} محصول`}
              </span>
              {item.subtitle && (
                <small className="mt-0.5 block truncate text-[11.5px] font-medium text-[#6B7280]">
                  {item.subtitle}
                </small>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function FilterBoxesBlock({
  block,
}: {
  block: Extract<CmsBlock, { type: 'filterBoxes' }>;
}) {
  const { dir } = useStore();
  const DirArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  if (!block.items.length) return null;

  return (
    <section className="wm-reveal-section py-8 sm:py-10">
      <SectionHeader title={block.heading} subtitle={block.subtitle} />
      <div
        className={`grid gap-4 ${
          block.layout === 'cards_4'
            ? 'sm:grid-cols-2 lg:grid-cols-4'
            : 'md:grid-cols-3'
        }`}
      >
        {block.items.map((item, idx) => {
          const isLight = item.style === 'light_card';
          return (
            <Link
              key={idx}
              href={item.href}
              className={`wm-gsap-card group relative flex min-h-[215px] flex-col justify-between overflow-hidden rounded-[22px] border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_42px_rgba(17,24,39,0.12)] ${
                isLight
                  ? 'border-[#E5E0D8] bg-gradient-to-br from-white via-[#F9F8F5] to-[#EFECE4] text-[#111827]'
                  : 'border-[#1F2937] bg-gradient-to-br from-[#1F2937] via-[#172031] to-[#111827] text-white'
              }`}
            >
              {/* Subtle background image with soft overlay */}
              {item.image?.src && (
                <img
                  src={item.image.src}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                    isLight ? 'opacity-15' : 'opacity-22'
                  }`}
                />
              )}

              {/* Signature inset hairline border (12px inset from home.css) */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-3 rounded-[15px] border ${
                  isLight ? 'border-[#C89B3C]/25' : 'border-white/15'
                }`}
              />

              <div className="relative z-10 space-y-2">
                {item.badge && (
                  <span
                    className={`inline-flex rounded-full px-3 py-0.5 text-[11px] font-extrabold backdrop-blur-sm ${
                      isLight
                        ? 'border border-[#C89B3C]/30 bg-[#C89B3C]/12 text-[#9F7425]'
                        : 'border border-white/20 bg-white/12 text-[#F3D58D]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                <h3
                  className={`text-[21px] font-extrabold leading-snug ${
                    isLight ? 'text-[#111827]' : 'text-white'
                  }`}
                >
                  {item.title}
                </h3>
                {item.subtitle && (
                  <p
                    className={`text-[13px] leading-relaxed ${
                      isLight ? 'text-[#6B7280]' : 'text-white/75'
                    }`}
                  >
                    {item.subtitle}
                  </p>
                )}
              </div>

              <div className="relative z-10 mt-5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12.5px] font-extrabold transition-transform group-hover:translate-x-0.5 ${
                    isLight
                      ? 'bg-[#111827] text-white'
                      : 'bg-white text-[#111827]'
                  }`}
                >
                  <span>{item.buttonText}</span>
                  <DirArrow className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function PopularStylesBlock({
  block,
}: {
  block: Extract<CmsBlock, { type: 'popularStyles' }>;
}) {
  if (!block.items.length) return null;

  return (
    <section className="wm-reveal-section py-8 sm:py-10">
      <SectionHeader title={block.heading} subtitle={block.subtitle} />
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {block.items.map((item, idx) => (
          <Link
            key={idx}
            href={item.href}
            className="wm-gsap-card wm-card-surface group flex items-center gap-3.5 rounded-[20px] border border-[var(--border)] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand-accent)]/60 hover:shadow-[0_14px_30px_rgba(17,24,39,0.07)]"
          >
            <div className="h-[56px] w-[56px] shrink-0 overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--secondary)] p-1">
              {item.image?.src ? (
                <img
                  src={item.image.src}
                  alt={item.image.alt || item.title}
                  loading="lazy"
                  className="h-full w-full rounded-[11px] object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-[11px] text-[var(--brand-accent)]">
                  <Sparkles className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <strong className="block text-[15px] font-extrabold text-[var(--primary)] group-hover:text-[var(--brand-accent-dark)]">
                {item.title}
              </strong>
              {item.subtitle && (
                <small className="mt-0.5 block line-clamp-2 text-[12px] leading-relaxed text-[#6B7280]">
                  {item.subtitle}
                </small>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function TrustIcon({ icon }: { icon: TrustItem['icon'] }) {
  switch (icon) {
    case 'truck':
      return <Truck className="h-6 w-6 text-[var(--brand-accent-dark)]" />;
    case 'credit-card':
      return <CreditCard className="h-6 w-6 text-[var(--brand-accent-dark)]" />;
    case 'headphones':
      return <Headphones className="h-6 w-6 text-[var(--brand-accent-dark)]" />;
    default:
      return <ShieldCheck className="h-6 w-6 text-[var(--brand-accent-dark)]" />;
  }
}

function TrustSectionBlock({
  block,
}: {
  block: Extract<CmsBlock, { type: 'trustSection' }>;
}) {
  if (!block.items.length) return null;

  return (
    <section className="wm-reveal-section py-8 sm:py-10">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {block.items.map((item, idx) => (
          <div
            key={idx}
            className="wm-gsap-card wm-card-surface flex flex-col items-start gap-3 rounded-[20px] border border-[var(--border)] p-5 transition-colors hover:border-[var(--brand-accent)]/55"
          >
            <span className="flex h-[52px] w-[52px] items-center justify-center rounded-[16px] border border-[var(--brand-accent)]/25 bg-[var(--brand-accent)]/10">
              <TrustIcon icon={item.icon} />
            </span>
            <div>
              <strong className="block text-[14.5px] font-extrabold text-[var(--primary)]">
                {item.title}
              </strong>
              <small className="mt-1 block text-[12.5px] leading-relaxed text-[#6B7280]">
                {item.text}
              </small>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProductGridBlock({
  block,
  initialProducts,
}: {
  block: Extract<CmsBlock, { type: 'productGrid' }>;
  initialProducts: AdaptedProduct[];
}) {
  const { isEn, dir } = useStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const items = useMemo(
    () => resolveBlockProducts(block, initialProducts),
    [block, initialProducts],
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, selectedCategory]);

  const DirArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <section className="wm-reveal-section py-8 sm:py-10">
      <SectionHeader
        title={block.heading}
        subtitle={block.intro}
        action={
          block.viewAllUrl ? (
            <Link
              href={block.viewAllUrl}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-white px-4 py-2 text-[12.5px] font-extrabold text-[#111827] hover:border-[#C89B3C] hover:text-[#9F7425]"
            >
              <span>{isEn ? 'View All' : 'مشاهده همه'}</span>
              <DirArrow className="h-3.5 w-3.5" />
            </Link>
          ) : undefined
        }
      />

      {block.showSearch && (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={selectedCategory === 'all' ? 'default' : 'outline'}
              onClick={() => setSelectedCategory('all')}
              className="rounded-full"
            >
              {isEn ? 'All' : 'همه'}
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={selectedCategory === cat ? 'default' : 'outline'}
                onClick={() => setSelectedCategory(cat)}
                className="rounded-full"
              >
                {cat}
              </Button>
            ))}
          </div>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isEn ? 'Filter products...' : 'فیلتر محصولات...'}
            className="h-10 max-w-xs rounded-[14px] border-[#E5E0D8] bg-white"
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

function FormBlockView({
  block,
}: {
  block: Extract<CmsBlock, { type: 'formBlock' }>;
}) {
  const { base, isEn } = useStore();
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const submissionData = block.fields.map((f) => ({
        field: f.name,
        value: values[f.name] || '',
      }));
      const res = await submitCmsForm({ form: block.formId, submissionData }, base);
      if (!res.ok) {
        throw new Error(
          String(
            res.data.message ||
              (isEn ? 'Failed to submit form.' : 'خطا در ارسال فرم.'),
          ),
        );
      }
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to submit form.'
            : 'خطا در ارسال فرم.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="wm-reveal-section py-8">
      <Card className="mx-auto max-w-3xl overflow-hidden rounded-[26px] border-[#E5E0D8] bg-white shadow-[0_14px_34px_rgba(17,24,39,0.05)]">
        <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />
        <CardHeader className="pb-2">
          <CardTitle className="text-[20px] font-extrabold text-[#111827]">
            {block.title}
          </CardTitle>
          {block.introHtml && (
            <div
              className="cms-prose text-[13.5px] text-[#6B7280]"
              dangerouslySetInnerHTML={{ __html: block.introHtml }}
            />
          )}
        </CardHeader>
        <CardContent className="pt-4">
          {submitted ? (
            <div className="flex items-start gap-3 rounded-[18px] border border-[#C89B3C]/35 bg-[#C89B3C]/10 p-4 text-[14px] font-bold text-[#111827]">
              <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#9F7425]" />
              <p>{block.confirmationMessage}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {block.fields.map((field) => {
                const fullWidth = !field.width || field.width > 55 || field.type === 'textarea';
                return (
                  <div
                    key={field.name}
                    className={`space-y-1.5 ${fullWidth ? 'sm:col-span-2' : ''}`}
                  >
                    <Label htmlFor={`fld-${block.id}-${field.name}`} className="text-[13px] font-bold text-[#111827]">
                      {field.label}
                      {field.required && <span className="ms-1 text-[#C0392B]">*</span>}
                    </Label>
                    {field.type === 'textarea' ? (
                      <Textarea
                        id={`fld-${block.id}-${field.name}`}
                        rows={4}
                        required={field.required}
                        placeholder={field.placeholder}
                        value={values[field.name] || ''}
                        onChange={(e) => setValues((p) => ({ ...p, [field.name]: e.target.value }))}
                        className="rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5]"
                      />
                    ) : field.type === 'select' ? (
                      <select
                        id={`fld-${block.id}-${field.name}`}
                        required={field.required}
                        value={values[field.name] || ''}
                        onChange={(e) => setValues((p) => ({ ...p, [field.name]: e.target.value }))}
                        className="flex h-11 w-full rounded-[16px] border border-[#E5E0D8] bg-[#F9F8F5] px-3.5 text-[13.5px] font-semibold text-[#111827] outline-none focus:border-[#C89B3C]"
                      >
                        <option value="">{isEn ? 'Select an option' : 'انتخاب کنید'}</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        id={`fld-${block.id}-${field.name}`}
                        type={field.type}
                        required={field.required}
                        placeholder={field.placeholder}
                        value={values[field.name] || ''}
                        onChange={(e) => setValues((p) => ({ ...p, [field.name]: e.target.value }))}
                        className="h-11 rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5]"
                      />
                    )}
                  </div>
                );
              })}

              {error && (
                <p className="rounded-[14px] bg-[#C0392B]/10 px-3.5 py-2 text-[13px] font-semibold text-[#C0392B] sm:col-span-2">
                  {error}
                </p>
              )}

              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  disabled={submitting}
                  className="wm-cta-dark h-11 rounded-[15px] px-7 text-[14px] font-extrabold"
                >
                  {submitting ? (isEn ? 'Sending...' : 'در حال ارسال...') : block.submitLabel}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

export function CmsBlocksRenderer({
  blocks,
  initialProducts,
}: {
  blocks: CmsBlock[];
  initialProducts?: AdaptedProduct[];
}) {
  const { site, locale, isEn, catalogProducts } = useStore();
  const resolvedProducts =
    initialProducts && initialProducts.length > 0 ? initialProducts : catalogProducts;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const enableMotion = site?.settings?.enableMotion !== false;

  // Rich GSAP ScrollTrigger staggered section & card choreography
  useEffect(() => {
    if (!enableMotion || !rootRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      const sections = gsap.utils.toArray<HTMLElement>('.wm-reveal-section');
      sections.forEach((section) => {
        const heading = section.querySelector<HTMLElement>('.wm-section-title');
        const cards = Array.from(section.querySelectorAll<HTMLElement>('.wm-gsap-card'));

        const playEntrance = () => {
          const tl = gsap.timeline();
          if (heading) {
            tl.fromTo(
              heading,
              { y: 20, opacity: 0.15 },
              { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity' },
              0,
            );
          }
          if (cards.length > 0) {
            tl.fromTo(
              cards,
              { y: 28, opacity: 0.12, scale: 0.96 },
              {
                y: 0,
                opacity: 1,
                scale: 1,
                duration: 0.58,
                stagger: 0.065,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              },
              heading ? 0.08 : 0,
            );
          } else {
            tl.fromTo(
              section,
              { y: 22, opacity: 0.18 },
              { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out', clearProps: 'transform,opacity' },
              0,
            );
          }
        };

        ScrollTrigger.create({
          trigger: section,
          start: 'top 90%',
          once: true,
          onEnter: playEntrance,
        });
      });
      ScrollTrigger.refresh();
    }, rootRef);
    return () => ctx.revert();
  }, [blocks, enableMotion]);

  return (
    <div ref={rootRef}>
      {blocks.map((block) => {
        switch (block.type) {
          case 'heroSlider':
            return (
              <HeroSlider
                key={block.id}
                slides={block.slides}
                autoplayMs={site?.settings?.heroAutoplayMs ?? block.autoplayMs}
              />
            );

          case 'hero': {
            if (block.variant === 'lowImpact') {
              return (
                <section
                  key={block.id}
                  className="mt-4 rounded-[26px] border border-[#E5E0D8] bg-gradient-to-br from-white to-[#F9F8F5] px-6 py-7 shadow-[0_12px_30px_rgba(17,24,39,0.045)] sm:px-8"
                >
                  {block.eyebrow && (
                    <span className="mb-2 inline-flex rounded-full border border-[#C89B3C]/30 bg-[#C89B3C]/12 px-3 py-0.5 text-[11.5px] font-extrabold text-[#9F7425]">
                      {block.eyebrow}
                    </span>
                  )}
                  <h1 className="text-[26px] font-extrabold text-[#111827] sm:text-[34px]">
                    {block.title}
                  </h1>
                  {block.subtitle && (
                    <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#6B7280]">
                      {block.subtitle}
                    </p>
                  )}
                </section>
              );
            }
            return (
              <HeroSlider
                key={block.id}
                slides={[
                  {
                    id: block.id,
                    eyebrow: block.eyebrow,
                    title: block.title,
                    subtitle: block.subtitle,
                    image: block.image,
                    primaryCta: block.links[0],
                    secondaryCta: block.links[1],
                  },
                ]}
              />
            );
          }

          case 'brandCategories':
            return <BrandCategoriesBlock key={block.id} block={block} />;

          case 'productCarousel':
            return (
              <ProductCarouselBlock
                key={block.id}
                block={block}
                initialProducts={resolvedProducts}
              />
            );

          case 'filterBoxes':
            return <FilterBoxesBlock key={block.id} block={block} />;

          case 'popularStyles':
            return <PopularStylesBlock key={block.id} block={block} />;

          case 'trustSection':
            return <TrustSectionBlock key={block.id} block={block} />;

          case 'productGrid':
            return (
              <ProductGridBlock
                key={block.id}
                block={block}
                initialProducts={resolvedProducts}
              />
            );

          case 'features':
            return (
              <section key={block.id} className="wm-reveal-section py-8 sm:py-10">
                <SectionHeader title={block.heading} subtitle={block.intro} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {block.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="wm-card-surface rounded-[20px] border border-[#E5E0D8] p-5"
                    >
                      <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#C89B3C]/12 text-[14px] font-extrabold text-[#9F7425] tabular-nums">
                        {formatPersianNumber(idx + 1, locale)}
                      </span>
                      <h3 className="text-[15px] font-extrabold text-[#111827]">{item.title}</h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B7280]">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            );

          case 'testimonials':
            return (
              <section key={block.id} className="wm-reveal-section py-8 sm:py-10">
                <SectionHeader title={block.heading} subtitle={block.intro} />
                <div className="grid gap-4 md:grid-cols-3">
                  {block.items.map((item, idx) => (
                    <Card key={idx} className="rounded-[22px] border-[#E5E0D8] bg-white shadow-xs">
                      <CardContent className="flex h-full flex-col justify-between p-6">
                        <div>
                          <div className="mb-3 flex gap-1 text-[#C89B3C]">
                            {Array.from({ length: item.rating || 5 }).map((_, s) => (
                              <Star key={s} className="h-4 w-4 fill-[#C89B3C]" />
                            ))}
                          </div>
                          <p className="text-[14px] leading-relaxed text-[#1F2937]">
                            «{item.quote}»
                          </p>
                        </div>
                        <div className="mt-4 border-t border-[#E5E0D8] pt-3">
                          <p className="text-[13.5px] font-extrabold text-[#111827]">{item.author}</p>
                          {item.role && <p className="text-[12px] text-[#6B7280]">{item.role}</p>}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            );

          case 'faq':
            return (
              <section key={block.id} className="wm-reveal-section py-8 sm:py-10">
                <SectionHeader title={block.heading} subtitle={block.intro} />
                <div className="rounded-[24px] border border-[#E5E0D8] bg-white px-5 py-2 shadow-xs sm:px-6">
                  <Accordion defaultValue={['faq-0']}>
                    {block.items.map((item, idx) => (
                      <AccordionItem key={idx} value={`faq-${idx}`} className="border-[#E5E0D8]">
                        <AccordionTrigger className="py-4 text-[14.5px] font-extrabold text-[#111827] hover:text-[#9F7425] hover:no-underline">
                          {item.question}
                        </AccordionTrigger>
                        <AccordionContent className="pb-4">
                          <div
                            className="cms-prose text-[13.5px] leading-relaxed text-[#6B7280]"
                            dangerouslySetInnerHTML={{ __html: item.answerHtml }}
                          />
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              </section>
            );

          case 'cta':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1F2937] to-[#111827] p-7 text-white shadow-[0_20px_48px_rgba(17,24,39,0.16)] sm:p-10">
                  <div className="wm-gold-stripe absolute inset-x-0 top-0 h-[3px]" />
                  <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div className="max-w-2xl">
                      {block.eyebrow && (
                        <span className="inline-flex rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/15 px-3 py-0.5 text-[11.5px] font-extrabold text-[#F3D58D]">
                          {block.eyebrow}
                        </span>
                      )}
                      <h2 className="mt-3 text-[24px] font-extrabold text-white sm:text-[28px]">
                        {block.heading}
                      </h2>
                      {block.description && (
                        <p className="mt-2 text-[14px] leading-relaxed text-white/75">
                          {block.description}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {block.links.map((link, idx) => (
                        <Button
                          key={idx}
                          nativeButton={false}
                          variant={idx === 0 ? 'secondary' : 'outline'}
                          className={
                            idx === 0
                              ? 'h-11 rounded-[14px] bg-white px-6 font-extrabold text-[#111827] hover:bg-[#F9F8F5]'
                              : 'h-11 rounded-[14px] border-white/25 bg-transparent px-6 font-bold text-white hover:bg-white/10'
                          }
                          render={<Link href={link.href} />}
                        >
                          {link.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            );

          case 'content':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                  {block.columns.map((col, idx) => {
                    const span =
                      col.size === 'oneThird'
                        ? 'md:col-span-4'
                        : col.size === 'half'
                          ? 'md:col-span-6'
                          : col.size === 'twoThirds'
                            ? 'md:col-span-8'
                            : 'md:col-span-12';
                    return (
                      <div
                        key={idx}
                        className={`${span} rounded-[24px] border border-[#E5E0D8] bg-white p-6 shadow-xs sm:p-7`}
                      >
                        <div
                          className="cms-prose text-[14.5px] leading-relaxed text-[#1F2937]"
                          dangerouslySetInnerHTML={{ __html: col.html }}
                        />
                        {col.link && (
                          <Button
                            nativeButton={false}
                            className="wm-cta-dark mt-5 h-10 rounded-[14px] px-5 text-[13px] font-extrabold"
                            render={<Link href={col.link.href} />}
                          >
                            {col.link.label}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );

          case 'team':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <SectionHeader title={block.heading} subtitle={block.intro} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {block.members.map((m, idx) => (
                    <div
                      key={idx}
                      className="wm-card-surface rounded-[22px] border border-[#E5E0D8] p-5"
                    >
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#C89B3C]/12 text-[16px] font-extrabold text-[#9F7425]">
                        {m.name.slice(0, 1)}
                      </div>
                      <h3 className="text-[16px] font-extrabold text-[#111827]">{m.name}</h3>
                      <p className="text-[12.5px] font-bold text-[#9F7425]">{m.role}</p>
                      {m.bio && <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">{m.bio}</p>}
                    </div>
                  ))}
                </div>
              </section>
            );

          case 'pricing':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <SectionHeader title={block.heading} subtitle={block.intro} />
                <div className="grid gap-4 md:grid-cols-3">
                  {block.tiers.map((tier, idx) => (
                    <Card
                      key={idx}
                      className={`relative overflow-hidden rounded-[24px] border p-6 ${
                        tier.highlighted
                          ? 'border-[#C89B3C] bg-white shadow-[0_18px_40px_rgba(200,155,60,0.12)]'
                          : 'border-[#E5E0D8] bg-white'
                      }`}
                    >
                      {tier.highlighted && <div className="wm-gold-stripe absolute inset-x-0 top-0 h-[3px]" />}
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[17px] font-extrabold text-[#111827]">{tier.name}</h3>
                        {tier.badge && (
                          <Badge className="rounded-full bg-[#C89B3C]/15 text-[#9F7425]">
                            {tier.badge}
                          </Badge>
                        )}
                      </div>
                      {tier.description && (
                        <p className="mt-1 text-[13px] text-[#6B7280]">{tier.description}</p>
                      )}
                      <div className="my-4 text-[22px] font-extrabold text-[#9F7425] tabular-nums">
                        {tier.price != null
                          ? formatPrice(tier.price, 'IRT', locale)
                          : tier.priceLabel}
                        {tier.period && (
                          <span className="ms-1 text-[12px] font-semibold text-[#6B7280]">
                            / {tier.period}
                          </span>
                        )}
                      </div>
                      <ul className="space-y-2 text-[13px] text-[#1F2937]">
                        {tier.features.map((f, fIdx) => (
                          <li key={fIdx} className="flex items-center gap-2">
                            <Check className="h-4 w-4 shrink-0 text-[#C89B3C]" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                      {tier.ctaLabel && (
                        <Button
                          nativeButton={false}
                          className={`mt-6 h-11 w-full rounded-[14px] font-extrabold ${
                            tier.highlighted ? 'wm-cta-dark' : ''
                          }`}
                          variant={tier.highlighted ? 'default' : 'outline'}
                          render={<Link href={tier.ctaHref || '/contact'} />}
                        >
                          {tier.ctaLabel}
                        </Button>
                      )}
                    </Card>
                  ))}
                </div>
              </section>
            );

          case 'gallery':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <SectionHeader title={block.heading} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {block.images.map((img, idx) => (
                    <figure
                      key={idx}
                      className="overflow-hidden rounded-[22px] border border-[#E5E0D8] bg-white p-3 shadow-xs"
                    >
                      <div className="aspect-[4/3] overflow-hidden rounded-[16px]">
                        <img
                          src={img.image.src}
                          alt={img.image.alt || img.caption || ''}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      {img.caption && (
                        <figcaption className="mt-2.5 text-center text-[13px] font-bold text-[#1F2937]">
                          {img.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </section>
            );

          case 'logos':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <SectionHeader title={block.heading} />
                <div className="flex flex-wrap gap-3">
                  {block.items.map((item, idx) => (
                    <span
                      key={idx}
                      className="rounded-full border border-[#E5E0D8] bg-white px-5 py-2.5 text-[13.5px] font-extrabold text-[#111827] shadow-2xs"
                    >
                      {item.name}
                    </span>
                  ))}
                </div>
              </section>
            );

          case 'contact':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <SectionHeader title={block.heading} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {block.phone && (
                    <div className="wm-card-surface rounded-[20px] border border-[#E5E0D8] p-5">
                      <Phone className="mb-3 h-5 w-5 text-[#C89B3C]" />
                      <p className="text-[12px] font-bold text-[#6B7280]">{isEn ? 'Phone' : 'تلفن'}</p>
                      <p className="mt-1 text-[15px] font-extrabold text-[#111827] tabular-nums" dir="ltr">
                        {block.phone}
                      </p>
                    </div>
                  )}
                  {block.email && (
                    <div className="wm-card-surface rounded-[20px] border border-[#E5E0D8] p-5">
                      <Mail className="mb-3 h-5 w-5 text-[#C89B3C]" />
                      <p className="text-[12px] font-bold text-[#6B7280]">{isEn ? 'Email' : 'ایمیل'}</p>
                      <p className="mt-1 text-[14.5px] font-extrabold text-[#111827]" dir="ltr">
                        {block.email}
                      </p>
                    </div>
                  )}
                  {block.address && (
                    <div className="wm-card-surface rounded-[20px] border border-[#E5E0D8] p-5">
                      <MapPin className="mb-3 h-5 w-5 text-[#C89B3C]" />
                      <p className="text-[12px] font-bold text-[#6B7280]">{isEn ? 'Address' : 'نشانی'}</p>
                      <p className="mt-1 text-[13.5px] font-bold text-[#111827]">{block.address}</p>
                    </div>
                  )}
                  {block.hours && (
                    <div className="wm-card-surface rounded-[20px] border border-[#E5E0D8] p-5">
                      <Clock className="mb-3 h-5 w-5 text-[#C89B3C]" />
                      <p className="text-[12px] font-bold text-[#6B7280]">{isEn ? 'Hours' : 'ساعات پاسخگویی'}</p>
                      <p className="mt-1 text-[13.5px] font-bold text-[#111827]">{block.hours}</p>
                    </div>
                  )}
                </div>
              </section>
            );

          case 'formBlock':
            return <FormBlockView key={block.id} block={block} />;

          case 'mediaBlock':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <div className="overflow-hidden rounded-[24px] border border-[#E5E0D8] bg-white p-3">
                  <img
                    src={block.image.src}
                    alt={block.image.alt}
                    className="max-h-[480px] w-full rounded-[18px] object-cover"
                  />
                </div>
              </section>
            );

          case 'archive':
            return (
              <section key={block.id} className="wm-reveal-section py-8">
                <SectionHeader title={block.heading} subtitle={block.intro} />
                <div className="grid gap-4 md:grid-cols-3">
                  {block.items.map((item, idx) => (
                    <Card key={idx} className="rounded-[20px] border-[#E5E0D8] bg-white p-5">
                      <h3 className="text-[15.5px] font-extrabold text-[#111827]">{item.title}</h3>
                      {item.excerpt && (
                        <p className="mt-2 text-[13px] text-[#6B7280]">{item.excerpt}</p>
                      )}
                    </Card>
                  ))}
                </div>
              </section>
            );

          default:
            return null;
        }
      })}
    </div>
  );
}
