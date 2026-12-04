'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { HeroSlideItem } from '@/lib/eshobe-types';
import { formatPersianNumber } from '@/lib/eshobe-adapter';
import { useStore } from '@/components/store-provider';
import { Button } from '@/components/ui/button';

export function HeroSlider({
  slides,
  autoplayMs = 5000,
}: {
  slides: HeroSlideItem[];
  autoplayMs?: number;
}) {
  const { site, isEn, dir, locale } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [manualPaused, setManualPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);

  const slideContentRef = useRef<HTMLDivElement | null>(null);
  const slideVisualRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLSpanElement | null>(null);
  const progressTweenRef = useRef<gsap.core.Tween | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const count = slides.length;
  const activeSlide = slides[activeIndex] || slides[0];
  const isPaused = manualPaused || hoverPaused;
  const enableMotion = site?.settings?.enableMotion !== false;
  const effectiveAutoplayMs =
    typeof site?.settings?.heroAutoplayMs === 'number'
      ? site.settings.heroAutoplayMs
      : autoplayMs;

  const goToSlide = useCallback(
    (nextIndex: number, direction: 1 | -1) => {
      if (count <= 1) return;
      const wrapped = ((nextIndex % count) + count) % count;
      setSlideDir(direction);
      setActiveIndex(wrapped);
    },
    [count],
  );

  const goNext = useCallback(() => {
    setHoverPaused(false);
    goToSlide(activeIndex + 1, 1);
  }, [activeIndex, goToSlide]);

  const goPrev = useCallback(() => {
    setHoverPaused(false);
    goToSlide(activeIndex - 1, -1);
  }, [activeIndex, goToSlide]);

  // Directional GSAP slide transition + staggered text & visual reveal
  useEffect(() => {
    if (!enableMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const xSign = (dir === 'rtl' ? -1 : 1) * slideDir;

    const ctx = gsap.context(() => {
      if (slideContentRef.current) {
        gsap.fromTo(
          Array.from(slideContentRef.current.children),
          { opacity: 0, x: xSign * 38, y: 10 },
          {
            opacity: 1,
            x: 0,
            y: 0,
            duration: 0.62,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      }
      if (slideVisualRef.current) {
        gsap.fromTo(
          slideVisualRef.current,
          { opacity: 0, x: xSign * -42, scale: 0.94 },
          {
            opacity: 1,
            x: 0,
            scale: 1,
            duration: 0.7,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      }
    });

    return () => ctx.revert();
  }, [activeIndex, slideDir, dir, enableMotion]);

  // Reliable auto-play timer + synced GSAP bottom accent progress bar
  useEffect(() => {
    if (count <= 1 || !effectiveAutoplayMs) return;

    progressTweenRef.current?.kill();

    if (isPaused) {
      return;
    }

    if (progressBarRef.current) {
      progressTweenRef.current = gsap.fromTo(
        progressBarRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: effectiveAutoplayMs / 1000,
          ease: 'none',
        },
      );
    }

    const timerId = window.setTimeout(() => {
      setSlideDir(1);
      setActiveIndex((prev) => (prev + 1) % count);
    }, effectiveAutoplayMs);

    return () => {
      window.clearTimeout(timerId);
      progressTweenRef.current?.kill();
    };
  }, [activeIndex, isPaused, count, effectiveAutoplayMs]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current == null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const diff = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diff) < 40) return;
    if (dir === 'rtl') {
      if (diff > 0) goNext();
      else goPrev();
    } else {
      if (diff < 0) goNext();
      else goPrev();
    }
  };

  if (!activeSlide) return null;

  return (
    <section
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="wm-hero-surface relative mt-4 overflow-hidden rounded-[28px] border border-[var(--border)]"
      aria-label={isEn ? 'Featured Slider' : 'اسلایدر ویژه'}
      aria-roledescription="carousel"
      data-active-slide={activeIndex}
    >
      {/* Subtle decorative accent glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -start-12 h-52 w-52 rounded-full bg-[var(--brand-accent)]/12 blur-3xl"
      />

      {/* Slide Stage — hover pauses autoplay only on slide content/media, never blocking nav controls */}
      <div
        onMouseEnter={() => setHoverPaused(true)}
        onMouseLeave={() => setHoverPaused(false)}
        className="grid min-h-[380px] items-center gap-7 p-6 sm:p-8 lg:min-h-[430px] lg:grid-cols-12 lg:gap-10 lg:px-11 lg:py-10"
      >
        {/* Text Content Column (Right in RTL, Left in LTR) */}
        <div ref={slideContentRef} key={`text-${activeSlide.id}`} className="space-y-4 lg:col-span-6">
          {activeSlide.eyebrow && (
            <span className="inline-flex items-center rounded-full border border-[var(--brand-accent)]/30 bg-[var(--brand-accent)]/12 px-3.5 py-1 text-[12px] font-extrabold text-[var(--brand-accent-dark)]">
              {activeSlide.eyebrow}
            </span>
          )}

          <h1 className="wm-hero-title font-extrabold leading-[1.35] tracking-tight">
            {activeSlide.title}
          </h1>

          {activeSlide.subtitle && (
            <p className="max-w-xl text-[14.5px] leading-[1.9] text-[#6B7280] sm:text-[15.5px]">
              {activeSlide.subtitle}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {activeSlide.primaryCta && (
              <Button
                nativeButton={false}
                className="wm-cta-dark h-12 rounded-[15px] px-7 text-[14px] font-extrabold transition-transform hover:-translate-y-0.5"
                render={<Link href={activeSlide.primaryCta.href} />}
              >
                {activeSlide.primaryCta.label}
              </Button>
            )}
            {activeSlide.secondaryCta && (
              <Button
                nativeButton={false}
                variant="outline"
                className="h-12 rounded-[15px] border-[#E5E0D8] bg-white px-6 text-[14px] font-extrabold text-[#111827] shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#C89B3C]/60 hover:bg-[#F9F8F5]"
                render={<Link href={activeSlide.secondaryCta.href} />}
              >
                {activeSlide.secondaryCta.label}
              </Button>
            )}
          </div>
        </div>

        {/* Visual Frame Column — soft radial golden halo */}
        <div className="lg:col-span-6">
          <div
            ref={slideVisualRef}
            key={`visual-${activeSlide.id}`}
            className="wm-hero-visual-glow relative aspect-[4/3] w-full overflow-hidden rounded-[24px] border border-[#E5E0D8]/80 p-3 shadow-[0_14px_34px_rgba(17,24,39,0.06)] sm:p-4"
          >
            {activeSlide.image?.src ? (
              <img
                src={activeSlide.image.src}
                alt={activeSlide.image.alt || activeSlide.title}
                className="h-full w-full rounded-[18px] object-cover transition-transform duration-700 hover:scale-[1.03]"
              />
            ) : (
              <div className="h-full w-full rounded-[18px] bg-[#F9F8F5]" />
            )}
          </div>
        </div>
      </div>

      {/* Bottom Slider Navigation: expanding gold pill dots + slide counter + circular 42px arrows */}
      {count > 1 && (
        <div className="relative z-10 flex items-center justify-between gap-4 border-t border-[#E5E0D8]/60 bg-white/75 px-6 py-3 backdrop-blur-xs sm:px-10">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2" role="tablist" aria-label={isEn ? 'Slides' : 'اسلایدها'}>
              {slides.map((s, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setHoverPaused(false);
                      goToSlide(idx, idx >= activeIndex ? 1 : -1);
                    }}
                    aria-label={isEn ? `Go to slide ${idx + 1}` : `اسلاید ${idx + 1}`}
                    className={`h-[9px] cursor-pointer rounded-full transition-all duration-300 ${
                      active
                        ? 'w-8 bg-[var(--brand-accent)]'
                        : 'w-[9px] bg-[var(--border)] hover:bg-[var(--brand-accent)]/60'
                    }`}
                  />
                );
              })}
            </div>
            <span className="hidden text-[11.5px] font-extrabold text-[#6B7280] tabular-nums sm:inline">
              {formatPersianNumber(activeIndex + 1, locale)} / {formatPersianNumber(count, locale)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setManualPaused((p) => !p)}
              aria-label={
                manualPaused
                  ? isEn
                    ? 'Resume autoplay'
                    : 'ادامه پخش خودکار'
                  : isEn
                    ? 'Pause autoplay'
                    : 'توقف پخش خودکار'
              }
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--secondary)] text-[#6B7280] transition-colors hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent-dark)]"
            >
              {manualPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={goPrev}
              aria-label={isEn ? 'Previous slide' : 'اسلاید قبلی'}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-white text-[var(--primary)] shadow-xs transition-all hover:border-[var(--brand-accent)] hover:bg-[var(--secondary)] hover:text-[var(--brand-accent-dark)] active:scale-95"
            >
              {dir === 'rtl' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={isEn ? 'Next slide' : 'اسلاید بعدی'}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-white text-[var(--primary)] shadow-xs transition-all hover:border-[var(--brand-accent)] hover:bg-[var(--secondary)] hover:text-[var(--brand-accent-dark)] active:scale-95"
            >
              {dir === 'rtl' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Signature 3px bottom accent progress bar (.wm-home-hero__progress) */}
      {count > 1 && effectiveAutoplayMs > 0 && (
        <div
          className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--border)]/50"
          aria-hidden="true"
        >
          <span
            ref={progressBarRef}
            className={`block h-full w-full bg-gradient-to-r from-[var(--brand-accent)] to-[var(--brand-accent-dark)] ${
              dir === 'rtl' ? 'origin-right' : 'origin-left'
            }`}
          />
        </div>
      )}
    </section>
  );
}
