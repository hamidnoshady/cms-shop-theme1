'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { buildThemeCss, dirFor } from '@/lib/eshobe-adapter';
import { fetchProducts, fetchSiteBootstrap } from '@/lib/eshobe-client';
import type { AdaptedProduct, AdaptedSite, CartItem, UserSession } from '@/lib/eshobe-types';

interface BuyDialogState {
  product: AdaptedProduct;
  quantity: number;
}

interface StoreContextValue {
  site: AdaptedSite | null;
  catalogProducts: AdaptedProduct[];
  loadingSite: boolean;
  locale: string;
  isEn: boolean;
  dir: 'rtl' | 'ltr';
  base: string;
  setLocale: (next: string) => void;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (product: AdaptedProduct, quantity?: number, variantLabel?: string) => void;
  updateQty: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  wishlistIds: string[];
  wishlistCount: number;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: AdaptedProduct) => void;
  user: UserSession | null;
  loginWithPhone: (phone: string, name?: string) => void;
  logout: () => void;
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  quickViewProduct: AdaptedProduct | null;
  setQuickViewProduct: (product: AdaptedProduct | null) => void;
  buyState: BuyDialogState | null;
  openBuyDialog: (product: AdaptedProduct, quantity?: number) => void;
  closeBuyDialog: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);
const CART_KEY = 'eshobe_theme_cart_v2';
const LOCALE_KEY = 'eshobe_theme_locale_v2';
const WISHLIST_KEY = 'eshobe_theme_wishlist_v2';
const USER_KEY = 'eshobe_theme_user_v2';

export function StoreProvider({
  initialSite,
  initialProducts = [],
  children,
}: {
  initialSite: AdaptedSite;
  initialProducts?: AdaptedProduct[];
  children: React.ReactNode;
}) {
  const [site, setSite] = useState<AdaptedSite | null>(initialSite);
  const [catalogProducts, setCatalogProducts] = useState<AdaptedProduct[]>(initialProducts);
  const [locale, setLocaleState] = useState<string>(initialSite.locale || 'fa');
  const [base, setBase] = useState<string>('');
  const [host, setHost] = useState<string>(initialSite.host || 'shop.localhost');
  const [loadingSite, setLoadingSite] = useState<boolean>(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [user, setUser] = useState<UserSession | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<AdaptedProduct | null>(null);
  const [buyState, setBuyState] = useState<BuyDialogState | null>(null);

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const qBase = (sp.get('base') || '').trim();
      const qHost = (sp.get('host') || '').trim();
      const qLocale = (sp.get('locale') || '').trim();
      const savedLocale = localStorage.getItem(LOCALE_KEY) || '';
      const resolvedLocale = qLocale || savedLocale || initialSite.locale || 'fa';

      if (qBase) setBase(qBase);
      if (qHost) setHost(qHost);
      if (resolvedLocale !== initialSite.locale || qBase) {
        setLocaleState(resolvedLocale);
      }

      const rawCart = localStorage.getItem(CART_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart) as CartItem[];
        if (Array.isArray(parsed)) setCart(parsed);
      }

      const rawWish = localStorage.getItem(WISHLIST_KEY);
      if (rawWish) {
        const parsedWish = JSON.parse(rawWish) as string[];
        if (Array.isArray(parsedWish)) setWishlistIds(parsedWish);
      }

      const rawUser = localStorage.getItem(USER_KEY);
      if (rawUser) {
        const parsedUser = JSON.parse(rawUser) as UserSession;
        if (parsedUser?.phone) setUser(parsedUser);
      }
    } catch {
      /* ignore storage errors */
    } finally {
      setHydrated(true);
    }
  }, [initialSite.locale]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* ignore */
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlistIds));
    } catch {
      /* ignore */
    }
  }, [wishlistIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
  }, [user, hydrated]);

  const initialBrandName = initialSite?.branding?.displayName || initialSite?.store?.name || '';

  useEffect(() => {
    const d = dirFor(locale);
    document.documentElement.setAttribute('dir', d);
    document.documentElement.setAttribute('lang', locale.split(/[-_]/)[0].toLowerCase());
    const brandTitle = site?.branding?.displayName || site?.store?.name;
    if (brandTitle && initialBrandName && brandTitle !== initialBrandName) {
      if (document.title.includes(initialBrandName)) {
        document.title = document.title.replace(initialBrandName, brandTitle);
      } else if (!document.title) {
        document.title = brandTitle;
      }
    }
    const faviconSrc = site?.branding?.favicon?.src;
    if (faviconSrc) {
      let linkEl = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!linkEl) {
        linkEl = document.createElement('link');
        linkEl.rel = 'icon';
        document.head.appendChild(linkEl);
      }
      if (linkEl.href !== faviconSrc) {
        linkEl.href = faviconSrc;
      }
    }
    const css = buildThemeCss(site?.theme, site?.settings);
    let styleEl = document.getElementById('eshobe-theme-css') as HTMLStyleElement | null;
    if (css) {
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'eshobe-theme-css';
        document.head.appendChild(styleEl);
      }
      if (styleEl.textContent !== css) {
        styleEl.textContent = css;
      }
    } else if (styleEl) {
      styleEl.textContent = '';
    }
  }, [locale, site, initialBrandName]);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    const isInitialLocaleMatch = locale === initialSite.locale && !base;
    if (!isInitialLocaleMatch) {
      setLoadingSite(true);
    }
    fetchSiteBootstrap({ locale, base, host })
      .then((nextSite) => {
        if (cancelled) return;
        setSite(nextSite);
        return fetchProducts({
          locale,
          base,
          currency: nextSite.store.currency || 'IRT',
          mediaOrigin: nextSite.mediaOrigin,
          limit: 24,
        }).then((items) => {
          if (!cancelled && items.length > 0) setCatalogProducts(items);
        });
      })
      .catch(() => {
        /* keep SSR initial site if transient network error */
      })
      .finally(() => {
        if (!cancelled) setLoadingSite(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, locale, base, host, initialSite.locale]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (e.key === '/' && !typing && !searchOpen) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const setLocale = useCallback((next: string) => {
    setLocaleState(next);
    try {
      localStorage.setItem(LOCALE_KEY, next);
      document.cookie = `eshobe_locale=${encodeURIComponent(next)}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      /* ignore */
    }
  }, []);

  const isEn = /^en/i.test(locale);
  const dir = dirFor(locale);

  const addToCart = useCallback(
    (product: AdaptedProduct, quantity = 1, variantLabel?: string) => {
      if (!product.inStock) return;
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.product.id === product.id && (i.variantLabel || '') === (variantLabel || ''),
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + quantity };
          return copy;
        }
        return [...prev, { product, quantity, variantLabel }];
      });
      toast.success(
        isEn ? `${product.title} added to cart` : `«${product.title}» به سبد خرید اضافه شد`,
        {
          action: {
            label: isEn ? 'View cart' : 'مشاهده سبد',
            onClick: () => setCartOpen(true),
          },
        },
      );
    },
    [isEn],
  );

  const updateQty = useCallback((productId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) => (i.product.id === productId ? { ...i, quantity } : i));
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds],
  );

  const toggleWishlist = useCallback(
    (product: AdaptedProduct) => {
      const exists = wishlistIds.includes(product.id);
      setWishlistIds((prev) =>
        prev.includes(product.id)
          ? prev.filter((id) => id !== product.id)
          : [...prev, product.id],
      );
      toast.success(
        exists
          ? isEn
            ? 'Removed from wishlist'
            : `«${product.title}» از علاقه‌مندی‌ها حذف شد`
          : isEn
            ? 'Saved to wishlist'
            : `«${product.title}» به علاقه‌مندی‌ها اضافه شد`,
      );
    },
    [wishlistIds, isEn],
  );

  const loginWithPhone = useCallback(
    (phone: string, name?: string) => {
      setUser({
        phone,
        name: name?.trim() || (isEn ? 'Store Member' : 'کاربر گرامی'),
        signedInAt: new Date().toISOString(),
      });
      setAuthOpen(false);
      toast.success(isEn ? 'Signed in successfully' : 'با موفقیت وارد حساب کاربری شدید');
    },
    [isEn],
  );

  const logout = useCallback(() => {
    setUser(null);
    toast.success(isEn ? 'Signed out' : 'از حساب کاربری خارج شدید');
  }, [isEn]);

  const openBuyDialog = useCallback((product: AdaptedProduct, quantity = 1) => {
    setQuickViewProduct(null);
    setCartOpen(false);
    setBuyState({ product, quantity });
  }, []);

  const closeBuyDialog = useCallback(() => setBuyState(null), []);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart],
  );
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0),
    [cart],
  );
  const wishlistCount = wishlistIds.length;

  const value = useMemo<StoreContextValue>(
    () => ({
      site,
      catalogProducts,
      loadingSite,
      locale,
      isEn,
      dir,
      base,
      setLocale,
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      updateQty,
      removeItem,
      clearCart,
      wishlistIds,
      wishlistCount,
      isWishlisted,
      toggleWishlist,
      user,
      loginWithPhone,
      logout,
      authOpen,
      setAuthOpen,
      cartOpen,
      setCartOpen,
      searchOpen,
      setSearchOpen,
      quickViewProduct,
      setQuickViewProduct,
      buyState,
      openBuyDialog,
      closeBuyDialog,
    }),
    [
      site,
      catalogProducts,
      loadingSite,
      locale,
      isEn,
      dir,
      base,
      setLocale,
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      updateQty,
      removeItem,
      clearCart,
      wishlistIds,
      wishlistCount,
      isWishlisted,
      toggleWishlist,
      user,
      loginWithPhone,
      logout,
      authOpen,
      cartOpen,
      searchOpen,
      quickViewProduct,
      buyState,
      openBuyDialog,
      closeBuyDialog,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
