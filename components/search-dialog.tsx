'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight, Clock, Search, X } from 'lucide-react';
import { useStore } from '@/components/store-provider';
import { fetchProducts } from '@/lib/eshobe-client';
import { formatPrice } from '@/lib/eshobe-adapter';
import type { AdaptedProduct } from '@/lib/eshobe-types';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { SearchResultsSkeleton } from '@/components/store-skeletons';

const RECENT_KEY = 'eshobe_recent_searches_v1';

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="wm-search-mark">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function SearchDialog() {
  const router = useRouter();
  const { searchOpen, setSearchOpen, catalogProducts, site, locale, base, isEn, dir } = useStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AdaptedProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(-1);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) setRecent(parsed.slice(0, 6));
      }
    } catch {
      /* ignore */
    }
  }, [searchOpen]);

  // GSAP modal entrance animation matching search-modal.css
  useEffect(() => {
    if (!searchOpen) return;
    const id = requestAnimationFrame(() => {
      if (panelRef.current) {
        gsap.fromTo(
          panelRef.current,
          { opacity: 0, y: -18, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' },
        );
      }
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [searchOpen]);

  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecent((prev) => {
      const next = [clean, ...prev.filter((item) => item !== clean)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  useEffect(() => {
    if (!searchOpen) {
      setQuery('');
      setActiveIdx(-1);
      setLoading(false);
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      setActiveIdx(-1);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setActiveIdx(-1);

    const timer = setTimeout(() => {
      const qLower = trimmed.toLowerCase();
      const localMatches = catalogProducts.filter(
        (p) =>
          p.title.toLowerCase().includes(qLower) ||
          p.description.toLowerCase().includes(qLower) ||
          (p.brand || '').toLowerCase().includes(qLower) ||
          (p.category || '').toLowerCase().includes(qLower),
      );

      if (!base) {
        if (!cancelled) {
          setResults(localMatches);
          setLoading(false);
        }
        return;
      }

      fetchProducts({
        locale,
        base,
        search: trimmed,
        limit: 8,
        currency: site?.store.currency || 'IRT',
        mediaOrigin: site?.mediaOrigin || '',
      })
        .then((items) => {
          if (!cancelled) {
            setResults(items.length > 0 ? items : localMatches);
          }
        })
        .catch(() => {
          if (!cancelled) setResults(localMatches);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searchOpen, locale, base, site, catalogProducts]);

  // GSAP stagger on search results
  useEffect(() => {
    if (!listRef.current || loading || results.length === 0) return;
    const rows = listRef.current.querySelectorAll('li');
    if (rows.length > 0) {
      gsap.fromTo(
        rows,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.28, stagger: 0.04, ease: 'power2.out', clearProps: 'transform,opacity' },
      );
    }
  }, [results, loading]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && results.length > 0) {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp' && results.length > 0) {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx >= 0 && results[activeIdx]) {
        saveRecent(query);
        setSearchOpen(false);
        router.push(results[activeIdx].url);
      } else if (query.trim()) {
        saveRecent(query);
        setSearchOpen(false);
        router.push(`/shop?q=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  const quickTerms = isEn
    ? ['Watch', 'Leather', 'Perfume', 'Gift', 'Saffron']
    : ['ساعت مچی', 'چرم تبریز', 'عطر', 'پک هدیه', 'زعفران'];

  const DirArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const hasQuery = query.trim().length > 0;

  return (
    <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
      <DialogContent
        showCloseButton={false}
        className="top-[10vh] left-1/2 w-[calc(100%-2rem)] max-w-[640px] -translate-x-1/2 translate-y-0 gap-0 overflow-hidden rounded-[28px] border border-[#E5E0D8] bg-white p-0 shadow-[0_20px_60px_rgba(0,0,0,0.25)] max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0"
      >
        <DialogTitle className="sr-only">
          {isEn ? 'Search catalog' : 'جستجو در فروشگاه'}
        </DialogTitle>

        <div ref={panelRef} className="flex max-h-[80vh] flex-col max-sm:h-full max-sm:max-h-none">
          {/* Exact .wm-search-modal__form header bar matching search-modal-open.png & search-modal-mobile.png */}
          <div className="flex items-center gap-2.5 border-b border-[#E5E0D8] px-4 py-3.5 sm:px-5">
            <Search className="h-5 w-5 shrink-0 text-[#6B7280]" />
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isEn
                  ? 'Search watches, brands, or models...'
                  : 'جستجوی ساعت، برند یا مدل...'
              }
              className="h-9 min-w-0 flex-1 border-0 bg-transparent text-[15px] font-medium text-[#1F2937] outline-none placeholder:text-[#6B7280]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F9F8F5] text-[#6B7280] transition-colors hover:bg-[#E5E0D8] hover:text-[#111827]"
                aria-label={isEn ? 'Clear search' : 'پاک کردن'}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <kbd
              className="hidden h-[22px] min-w-[22px] items-center justify-center rounded-[6px] border border-[#E5E0D8] bg-white px-1.5 text-[11px] font-bold text-[#6B7280] sm:inline-flex"
              aria-hidden="true"
            >
              /
            </kbd>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6B7280] transition-colors hover:bg-[#F9F8F5] hover:text-[#111827]"
              aria-label={isEn ? 'Close search' : 'بستن جستجو'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:px-5">
            {!hasQuery ? (
              <div className="space-y-4 py-2">
                {recent.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[13px] font-semibold text-[#6B7280]">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#C89B3C]" />
                        {isEn ? 'Recent Searches' : 'جستجوهای اخیر'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRecent([]);
                          try {
                            localStorage.removeItem(RECENT_KEY);
                          } catch {
                            /* ignore */
                          }
                        }}
                        className="text-[12px] font-bold text-[#9F7425] hover:underline"
                      >
                        {isEn ? 'Clear' : 'پاک کردن'}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {recent.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setQuery(term)}
                          className="rounded-full border border-[#E5E0D8] bg-white px-3.5 py-1.5 text-[12px] font-bold text-[#111827] transition-colors hover:border-[#C89B3C] hover:text-[#9F7425]"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-[13px] font-semibold text-[#6B7280]">
                    {isEn ? 'Popular Searches' : 'جستجوهای پرتکرار'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {quickTerms.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="rounded-full border border-[#E5E0D8] bg-[#F9F8F5] px-3.5 py-1.5 text-[12px] font-bold text-[#111827] transition-colors hover:border-[#C89B3C] hover:bg-white hover:text-[#9F7425]"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : loading ? (
              <div className="py-2">
                <p className="mb-1.5 text-[13px] font-semibold text-[#6B7280]">
                  {isEn ? 'Searching catalog...' : 'در حال جستجو...'}
                </p>
                <SearchResultsSkeleton count={4} />
              </div>
            ) : results.length === 0 ? (
              <div className="py-8 text-center text-[14.5px] text-[#6B7280]">
                <p>
                  {isEn
                    ? `No products matched "${query.trim()}".`
                    : `محصولی برای «${query.trim()}» پیدا نشد.`}
                </p>
                <Link
                  href="/shop"
                  onClick={() => setSearchOpen(false)}
                  className="mt-2 inline-block text-[13px] font-bold text-[#9F7425] hover:underline"
                >
                  {isEn ? 'Browse all products' : 'مشاهده همه محصولات فروشگاه'}
                </Link>
              </div>
            ) : (
              <div>
                <p className="my-2.5 text-[13px] font-semibold text-[#6B7280]">
                  {isEn ? 'Products' : 'محصولات'}
                </p>
                <ul ref={listRef} className="flex flex-col gap-1">
                  {results.map((product, idx) => (
                    <li key={product.id}>
                      <Link
                        href={product.url}
                        onClick={() => {
                          saveRecent(query);
                          setSearchOpen(false);
                        }}
                        className={`flex items-center gap-3 rounded-[18px] p-2 transition-colors hover:bg-[#F9F8F5] ${
                          idx === activeIdx ? 'bg-[#C89B3C]/10' : ''
                        }`}
                      >
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[10px] border border-[#E5E0D8]/70 bg-[#F9F8F5]">
                          {product.image?.src ? (
                            <img
                              src={product.image.src}
                              alt={product.image.alt || product.title}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px] font-semibold text-[#1F2937]">
                            <HighlightText text={product.title} query={query} />
                          </p>
                          <p className="truncate text-[12.5px] text-[#6B7280]">
                            {[product.brand, product.category].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <span className="shrink-0 text-[13px] font-bold text-[#9F7425] tabular-nums">
                          {formatPrice(product.price, product.currency, locale)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>

                <Link
                  href={`/shop?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => {
                    saveRecent(query);
                    setSearchOpen(false);
                  }}
                  className="mt-3 flex items-center justify-center gap-1.5 border-t border-[#E5E0D8] pt-3 text-[13px] font-bold text-[#111827] transition-colors hover:text-[#9F7425]"
                >
                  <span>{isEn ? 'View all results' : 'مشاهده همه نتایج'}</span>
                  <DirArrow className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
