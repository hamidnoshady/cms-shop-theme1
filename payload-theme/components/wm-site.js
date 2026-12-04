/**
 * <wm-site> — theme orchestrator for the Eshobe Payload (`hamidnoshady/eshobe-cms`) storefront.
 *
 * Bootstrap flow:
 *   1. GET /api/site (Host: <host>) -> site {availableLocales, blocks, store, theme}
 *   2. document.dir = dirFor(locale); doc.lang = locale
 *   3. inject/replace <style data-wm-theme> from themeCss(site.theme)
 *   4. render header (topbar/nav + mobile drawer + locale switcher) + <main> blocks + footer
 *   5. mount <wm-buy-form>, <wm-search>, <wm-cart>, and Quick View modal
 */

import {
  api,
  getSite,
  getProduct,
  rawApi,
  themeCss,
  dirFor,
  formatPrice,
  escapeHtml,
  escapeAttr,
} from '../core/theme.js';
import { renderBlocks } from '../core/blocks.js';
import { fetchPageBlocks, isActive as liveBackendActive } from '../core/payload-adapter.js';
import './wm-cart.js';
import './wm-search.js';

class WmSite extends HTMLElement {
  static observedAttributes = ['host', 'base', 'locale'];

  constructor() {
    super();
    this._site = null;
    this._inited = false;
    this._listenersBound = false;
    this._currentKey = '';
    this._heroTimer = null;
    this._onScroll = null;
  }

  connectedCallback() {
    if (!this._listenersBound) {
      this._listenersBound = true;
      this._bindGlobalEvents();
    }
    if (!this._inited) {
      this._inited = true;
      this._boot();
    }
  }

  disconnectedCallback() {
    if (this._onHashChange) {
      window.removeEventListener('hashchange', this._onHashChange);
    }
    if (this._onScroll) {
      window.removeEventListener('scroll', this._onScroll);
    }
    if (this._heroTimer) {
      clearInterval(this._heroTimer);
      this._heroTimer = null;
    }
  }

  attributeChangedCallback(name, oldV, newV) {
    if (!this._site) return;
    if (name === 'locale' && oldV !== undefined && oldV !== newV) {
      this._reboot();
    }
  }

  get _host() {
    return this.getAttribute('host') || '';
  }
  get _base() {
    return this.getAttribute('base') || '';
  }
  get _locale() {
    return this.getAttribute('locale') || '';
  }

  _bindGlobalEvents() {
    this.addEventListener('wm:open-buy', (e) => {
      const buyForm = this.querySelector('wm-buy-form');
      if (buyForm && e.detail && e.detail.product) {
        this._closeQuickView();
        buyForm.product = e.detail.product;
        buyForm.open();
      }
    });

    this.addEventListener('wm:add-to-cart', (e) => {
      const cart = this.querySelector('wm-cart');
      if (cart && e.detail && e.detail.product) {
        cart.add(e.detail.product, e.detail.quantity || 1);
        const isEn = /^en/i.test(this._site?.locale || 'fa');
        const msg = isEn
          ? `${e.detail.product.title || 'Item'} added to cart.`
          : `${e.detail.product.title || 'محصول'} به سبد خرید اضافه شد.`;
        this._toast(msg, {
          type: 'success',
          action: isEn ? 'View cart' : 'مشاهده سبد',
          onAction: () => cart.open(),
        });
      }
    });

    this.addEventListener('wm:cart-change', (e) => {
      this._syncCartBadge(e.detail ? e.detail.count : 0);
    });

    this.addEventListener('wm:select-product', (e) => {
      const key = e.detail && (e.detail.key || (e.detail.product && (e.detail.product.slug || e.detail.product.id)));
      if (key) {
        window.location.hash = '#/products/' + encodeURIComponent(key);
      }
    });

    this.addEventListener('wm:quick-view', (e) => {
      if (e.detail && e.detail.product) {
        this._openQuickView(e.detail.product);
      }
    });

    this.addEventListener('click', (e) => this._onClick(e));
    this.addEventListener('submit', (e) => this._onFormSubmit(e));
    this.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this._closeMobileNav();
        this._closeQuickView();
      }
    });

    this._onHashChange = () => this._route();
    window.addEventListener('hashchange', this._onHashChange);
  }

  async _boot() {
    this.renderShell();
    try {
      const site = await getSite({ host: this._host, base: this._base, locale: this._locale });
      this._site = site;
      this._applyLocale(site.locale);
      this._injectTheme(site.theme);
      this.render(site);
    } catch (err) {
      this.dataset.error = String((err && err.message) || 'boot failed');
      const main = this.querySelector('[data-main]');
      if (main) {
        main.innerHTML = `<p class="wm-site__error">خطا در بارگذاری اطلاعات فروشگاه. لطفاً دوباره تلاش کنید.</p>`;
      }
    }
  }

  async _reboot() {
    const main = this.querySelector('[data-main]');
    if (main) main.innerHTML = `<p class="wm-site__loading">در حال بارگذاری…</p>`;
    this._site = null;
    this._currentKey = '';
    try {
      const site = await getSite({ host: this._host, base: this._base, locale: this._locale });
      this._site = site;
      this._applyLocale(site.locale);
      this._injectTheme(site.theme);
      this.render(site);
    } catch {
      if (main) {
        main.innerHTML = `<p class="wm-site__error">خطا در بارگذاری اطلاعات فروشگاه. لطفاً دوباره تلاش کنید.</p>`;
      }
    }
  }

  _applyLocale(locale) {
    const dir = dirFor(locale);
    if (document.documentElement) {
      document.documentElement.setAttribute('dir', dir);
      document.documentElement.setAttribute('lang', String(locale).split(/[-_]/)[0].toLowerCase());
    }
  }

  _injectTheme(theme) {
    if (typeof themeCss !== 'function' || !document.head) return;
    const prev = document.head.querySelector('style[data-wm-theme]');
    const next = themeCss(theme);
    if (prev) {
      prev.replaceWith(next);
    } else {
      document.head.appendChild(next);
    }
  }

  renderShell() {
    this.innerHTML = `
      <div class="wm-shell" data-shell>
        <div class="wm-shell__header wm-site-header" aria-hidden="true"></div>
        <main id="primary" class="site-main wm-home" data-main><p class="wm-site__loading">در حال بارگذاری…</p></main>
        <div class="wm-shell__footer wm-site-footer" aria-hidden="true"></div>
      </div>
    `;
  }

  render(site) {
    const store = site.store || {};
    const locale = site.locale;
    if (store.name) {
      document.title = store.name;
    }
    const header = buildHeader(store, { availableLocales: site.availableLocales, locale });
    const mobileNav = buildMobileNav(store, { availableLocales: site.availableLocales, locale });
    const footer = buildFooter(store, locale);
    const main = renderBlocks({ site, locale, host: site.host });

    this.innerHTML = `
      ${header}
      ${mobileNav}
      <main id="primary" class="site-main wm-home" data-main>${main}</main>
      ${footer}
      <wm-buy-form host="${escapeAttr(site.host)}" base="${escapeAttr(site.base || '')}" locale="${escapeAttr(locale)}" currency="${escapeAttr(store.currency || '')}"></wm-buy-form>
      <wm-search host="${escapeAttr(site.host)}" base="${escapeAttr(site.base || '')}" locale="${escapeAttr(locale)}" currency="${escapeAttr(store.currency || '')}"></wm-search>
      <wm-cart host="${escapeAttr(site.host)}" base="${escapeAttr(site.base || '')}" locale="${escapeAttr(locale)}" currency="${escapeAttr(store.currency || '')}"></wm-cart>
      <div class="wm-quick-view-modal" data-quick-view-modal hidden>
        <div class="wm-quick-view-modal__backdrop" data-quick-view-close></div>
        <div class="wm-quick-view-modal__panel" role="dialog" aria-modal="true" aria-label="${/^en/i.test(locale) ? 'Quick view' : 'نمایش سریع'}">
          <button type="button" class="wm-quick-view-modal__close" data-quick-view-close aria-label="${/^en/i.test(locale) ? 'Close' : 'بستن'}">×</button>
          <div class="wm-quick-view-modal__body" data-quick-view-body></div>
        </div>
      </div>
      <div class="wm-toast-container" data-wm-toasts aria-live="polite"></div>
    `;

    this._afterRender();
  }

  _afterRender() {
    const cart = this.querySelector('wm-cart');
    this._syncCartBadge(cart ? cart.count : 0);

    this._route({ fromInit: true });
    this._initHero();
    this._initBackToTop();
  }

  _syncCartBadge(n) {
    const badge = this.querySelector('[data-wm-cart-count]');
    if (!badge) return;
    badge.textContent = String(n);
    badge.classList.toggle('wm-site-header__cart-count--hidden', n <= 0);
  }

  _onClick(e) {
    const target = e.target;
    if (!target || !target.closest) return;

    // Header actions
    if (target.closest('[data-search-open]')) {
      const search = this.querySelector('wm-search');
      if (search) search.open();
      return;
    }
    if (target.closest('[data-cart-open]')) {
      const cart = this.querySelector('wm-cart');
      if (cart) cart.open();
      return;
    }
    if (target.closest('[data-mobile-nav-open]')) {
      this._openMobileNav();
      return;
    }
    if (target.closest('[data-mobile-nav-close]')) {
      this._closeMobileNav();
      return;
    }
    if (target.closest('[data-quick-view-close]')) {
      this._closeQuickView();
      return;
    }

    // Locale switcher (desktop + mobile drawer)
    const localeBtn = target.closest('[data-locale]');
    if (localeBtn) {
      const code = localeBtn.getAttribute('data-locale');
      if (code && code !== (this._site && this._site.locale)) {
        this._closeMobileNav();
        this.setAttribute('locale', code);
      }
      return;
    }

    // Back to top
    if (target.closest('[data-wm-back-to-top]')) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Internal link interception (client routing)
    const link = target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;

    if (link.closest('[data-mobile-nav]')) {
      this._closeMobileNav();
    }
    if (link.closest('[data-quick-view-modal]')) {
      this._closeQuickView();
    }

    const productMatch = href.match(/^\/products\/([^/?#]+)/);
    if (productMatch) {
      e.preventDefault();
      window.location.hash = '#/products/' + productMatch[1];
      return;
    }
    if (href === '/' || href === '#/') {
      e.preventDefault();
      window.location.hash = '#/';
      return;
    }
    if (href.startsWith('#/')) {
      e.preventDefault();
      window.location.hash = href;
      return;
    }
    if (href.startsWith('/')) {
      e.preventDefault();
      const slug = href.replace(/^\/+/, '').split(/[?#]/)[0];
      if (slug) window.location.hash = '#/p/' + encodeURIComponent(slug);
    }
  }

  async _onFormSubmit(e) {
    const form = e.target && e.target.closest ? e.target.closest('[data-cms-form]') : null;
    if (!form) return;
    e.preventDefault();

    const statusEl = form.querySelector('[data-cms-form-status]');
    const submitBtn = form.querySelector('button[type="submit"]');
    const isEn = /^en/i.test(this._site?.locale || 'fa');

    // Client-side required-field validation
    const requiredInputs = Array.from(form.querySelectorAll('[required]'));
    const missing = requiredInputs.find((el) => !String(el.value || '').trim());
    if (missing) {
      this._setFormStatus(
        statusEl,
        'error',
        isEn ? 'Please fill in all required fields.' : 'لطفاً تمام فیلدهای الزامی را تکمیل کنید.',
      );
      missing.focus();
      return;
    }

    const formId = form.getAttribute('data-cms-form') || 'contact';
    const formData = new FormData(form);
    const submissionData = [];
    for (const [field, value] of formData.entries()) {
      submissionData.push({ field, value: String(value || '').trim() });
    }

    if (submitBtn) submitBtn.disabled = true;
    try {
      const res = await api('/api/form-submissions', {
        host: this._host,
        base: this._base,
        method: 'POST',
        body: { form: formId, submissionData },
      });
      if (!res.ok) {
        let errMsg = isEn ? 'Unable to submit form. Please try again.' : 'خطا در ارسال فرم. لطفاً دوباره تلاش کنید.';
        try {
          const j = await res.json();
          if (j && j.message) errMsg = j.message;
        } catch {
          /* ignore */
        }
        this._setFormStatus(statusEl, 'error', errMsg);
        return;
      }
      const confHtml = form.getAttribute('data-confirmation-html');
      this._setFormStatus(
        statusEl,
        'success',
        confHtml
          ? confHtml.replace(/<[^>]+>/g, ' ').trim()
          : isEn
            ? 'Thank you! Your message has been sent.'
            : 'پیام شما با موفقیت ثبت شد.',
      );
      form.reset();
    } catch {
      this._setFormStatus(
        statusEl,
        'error',
        isEn ? 'Network error while sending form.' : 'خطا در ارتباط با سرور هنگام ارسال فرم.',
      );
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  _setFormStatus(el, kind, message) {
    if (!el) return;
    el.hidden = false;
    el.className = `wm-cms-form__status wm-cms-form__status--${kind}`;
    el.textContent = message;
  }

  _openMobileNav() {
    const nav = this.querySelector('[data-mobile-nav]');
    const toggle = this.querySelector('[data-mobile-nav-open]');
    if (!nav) return;
    nav.classList.add('is-open');
    nav.setAttribute('aria-hidden', 'false');
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('wm-body-locked');
  }

  _closeMobileNav() {
    const nav = this.querySelector('[data-mobile-nav]');
    const toggle = this.querySelector('[data-mobile-nav-open]');
    if (!nav) return;
    nav.classList.remove('is-open');
    nav.setAttribute('aria-hidden', 'true');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('wm-body-locked');
  }

  _openQuickView(product) {
    const modal = this.querySelector('[data-quick-view-modal]');
    const body = this.querySelector('[data-quick-view-body]');
    if (!modal || !body || !product) return;

    const locale = (this._site && this._site.locale) || 'fa';
    const isEn = /^en/i.test(locale);
    const currency = product.currency || (this._site && this._site.store && this._site.store.currency) || 'IRT';
    const img = product.image && product.image.src ? product.image.src : '';
    const compareHtml =
      product.compareAtPrice != null && Number(product.compareAtPrice) > Number(product.price || 0)
        ? `<del class="wm-price-compare">${formatPrice(product.compareAtPrice, currency, locale)}</del>`
        : '';
    const priceHtml = product.price != null ? `${compareHtml}${formatPrice(product.price, currency, locale)}` : '';
    const inStock = product.inStock !== false;

    body.innerHTML = `
      <div class="wm-quick-view__grid">
        <div class="wm-quick-view__media">
          ${img ? `<img src="${escapeAttr(img)}" alt="${escapeAttr(product.title || '')}">` : ''}
        </div>
        <div class="wm-quick-view__info">
          <h2 class="wm-quick-view__title">${escapeHtml(product.title || '')}</h2>
          ${priceHtml ? `<div class="wm-quick-view__price">${priceHtml}</div>` : ''}
          ${product.description ? `<p class="wm-quick-view__desc">${escapeHtml(product.description)}</p>` : ''}
          <div class="wm-quick-view__actions">
            <button type="button" class="wm-home-button wm-home-button--primary" data-qv-add ${inStock ? '' : 'disabled'}>${inStock ? (isEn ? 'Add to cart' : 'افزودن به سبد') : isEn ? 'Out of stock' : 'ناموجود'}</button>
            <button type="button" class="wm-home-button wm-home-button--outline" data-qv-buy ${inStock ? '' : 'disabled'}>${isEn ? 'Buy now' : 'خرید مستقیم'}</button>
            <a class="wm-home-button wm-home-button--outline wm-quick-view__view-product" href="${escapeAttr(product.url || '#/products/' + (product.slug || product.id))}">${isEn ? 'View product details' : 'مشاهده جزئیات کامل'}</a>
          </div>
        </div>
      </div>
    `;

    const addBtn = body.querySelector('[data-qv-add]');
    if (addBtn && inStock) {
      addBtn.addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('wm:add-to-cart', { detail: { product }, bubbles: true, composed: true }));
        this._closeQuickView();
      });
    }
    const buyBtn = body.querySelector('[data-qv-buy]');
    if (buyBtn && inStock) {
      buyBtn.addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('wm:open-buy', { detail: { product }, bubbles: true, composed: true }));
      });
    }

    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('is-open'));
    document.body.classList.add('wm-body-locked');
  }

  _closeQuickView() {
    const modal = this.querySelector('[data-quick-view-modal]');
    if (!modal || modal.hidden) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('wm-body-locked');
    setTimeout(() => {
      modal.hidden = true;
    }, 220);
  }

  _syncActiveNav(hash) {
    const normalized = hash || '#/';
    this.querySelectorAll('.wm-site-header__menu li').forEach((li) => {
      const a = li.querySelector('a');
      const href = a ? a.getAttribute('href') : '';
      const active = href === normalized || (normalized === '#/' && (href === '/' || href === '#/'));
      li.classList.toggle('current-menu-item', active);
    });
    this.querySelectorAll('.wm-mobile-nav__list a').forEach((a) => {
      const href = a.getAttribute('href') || '';
      const active = href === normalized || (normalized === '#/' && (href === '/' || href === '#/'));
      a.classList.toggle('is-active', active);
    });
  }

  async _route() {
    const main = this.querySelector('[data-main]');
    if (!main || !this._site) return;
    const hash = window.location.hash || '#/';
    this._syncActiveNav(hash);

    const productMatch = hash.match(/^#\/products\/([^/?#]+)/);
    const pageMatch = hash.match(/^#\/p\/([^/?#]+)/);

    if (pageMatch && liveBackendActive()) {
      const slug = decodeURIComponent(pageMatch[1]);
      if (this._currentKey === 'page:' + slug) return;
      this._currentKey = 'page:' + slug;
      main.classList.remove('wm-single-product');
      main.innerHTML = `<p class="wm-site__loading">در حال بارگذاری…</p>`;
      try {
        const { blocks, page } = await fetchPageBlocks({
          slug,
          locale: this._site.locale,
          host: this._host,
          base: this._base,
          fetchApi: rawApi,
        });
        if (!page) throw new Error('page not found');
        main.innerHTML = renderBlocks({
          site: { ...this._site, blocks },
          locale: this._site.locale,
          host: this._site.host,
        });
        this._initHero();
      } catch {
        main.innerHTML = `<p class="wm-site__error">صفحه یافت نشد.</p>`;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (productMatch && productMatch[1] !== this._currentKey) {
      this._currentKey = productMatch[1];
      main.classList.add('wm-single-product');
      main.innerHTML = `<p class="wm-site__loading">در حال بارگذاری…</p>`;
      try {
        const product = await getProduct(productMatch[1], {
          host: this._host,
          base: this._base,
          locale: this._site.locale,
        });
        const el = document.createElement('wm-product-detail');
        el.setAttribute('host', this._host);
        el.setAttribute('base', this._base);
        el.setAttribute('locale', this._site.locale);
        el.setAttribute('currency', (this._site.store && this._site.store.currency) || '');
        el.product = product;
        main.replaceChildren(el);
      } catch {
        main.innerHTML = `<p class="wm-site__error">محصول یافت نشد.</p>`;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!productMatch && !pageMatch && this._currentKey) {
      this._currentKey = '';
      main.classList.remove('wm-single-product');
      main.innerHTML = renderBlocks({ site: this._site, locale: this._site.locale, host: this._site.host });
      this._initHero();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  _initHero() {
    if (this._heroTimer) {
      clearInterval(this._heroTimer);
      this._heroTimer = null;
    }
    const hero = this.querySelector('[data-home-hero]');
    if (!hero) return;
    const slides = Array.from(hero.querySelectorAll('.wm-home-hero__slide'));
    if (slides.length <= 1) return;

    let index = 0;
    const total = slides.length;
    const interval = Number(hero.dataset.autoplay || 0);
    const pauseHover = hero.dataset.autoplayPauseHover !== '0';

    const go = (next) => {
      index = (next + total) % total;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === index));
    };

    const prevBtn = hero.querySelector('[data-hero-direction="prev"]');
    const nextBtn = hero.querySelector('[data-hero-direction="next"]');
    if (prevBtn) prevBtn.addEventListener('click', () => go(index - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => go(index + 1));

    const start = () => {
      if (interval > 0 && total > 1) {
        this._heroTimer = setInterval(() => go(index + 1), interval);
      }
    };
    const stop = () => {
      if (this._heroTimer) {
        clearInterval(this._heroTimer);
        this._heroTimer = null;
      }
    };

    if (pauseHover) {
      hero.addEventListener('mouseenter', stop);
      hero.addEventListener('mouseleave', start);
    }
    start();
  }

  _toast(message, opts = {}) {
    const container = this.querySelector('[data-wm-toasts]');
    if (!container) return;
    const type = opts.type || 'info';
    const toast = document.createElement('div');
    toast.className = `wm-toast wm-toast--${type}`;
    toast.innerHTML = `<span class="wm-toast__text">${escapeHtml(message)}</span>`;
    if (opts.action) {
      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'wm-toast__action';
      action.textContent = opts.action;
      action.addEventListener('click', () => {
        if (opts.onAction) opts.onAction();
        dismiss();
      });
      toast.appendChild(action);
    }
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'wm-toast__close';
    close.setAttribute('aria-label', 'بستن');
    close.textContent = '×';
    close.addEventListener('click', dismiss);
    toast.appendChild(close);

    function dismiss() {
      toast.classList.remove('is-visible');
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 220);
    }

    container.appendChild(toast);
    const raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : (fn) => setTimeout(fn, 0);
    raf(() => toast.classList.add('is-visible'));
    if (!opts.persist) setTimeout(dismiss, opts.duration || 2600);
  }

  _initBackToTop() {
    if (this._onScroll) {
      window.removeEventListener('scroll', this._onScroll);
    }
    const btn = this.querySelector('[data-wm-back-to-top]');
    if (!btn) return;
    this._onScroll = () => btn.classList.toggle('is-visible', (window.scrollY || 0) > 400);
    window.addEventListener('scroll', this._onScroll, { passive: true });
    this._onScroll();
  }
}

/* ------------------------------------------------------------------ *
 * Header & Mobile Drawer
 * ------------------------------------------------------------------ */
function renderLocaleSwitcher(roles) {
  const locales = (roles && roles.availableLocales) || ['fa'];
  const current = (roles && roles.locale) || locales[0] || 'fa';
  if (locales.length <= 1) return '';
  return `<div class="wm-locale-switcher" role="group" aria-label="زبان">${locales
    .map(
      (l) =>
        `<button type="button" class="wm-locale-switcher__btn${l === current ? ' is-active' : ''}" data-locale="${escapeAttr(l)}" aria-pressed="${l === current ? 'true' : 'false'}">${escapeHtml(localeLabel(l))}</button>`,
    )
    .join('')}</div>`;
}

function buildHeader(store, roles) {
  const locale = (roles && roles.locale) || 'fa';
  const isEn = /^en/i.test(locale);
  const name = store.name || (isEn ? 'Online Store' : 'فروشگاه آنلاین');
  const logo = store.logo && store.logo.src ? store.logo.src : '';
  const logoAlt = (store.logo && store.logo.alt) || name;
  const brands = logo
    ? `<span class="wm-site-header__logo"><img class="wm-site-header__logo-image" src="${escapeAttr(logo)}" alt="${escapeAttr(logoAlt)}" loading="eager" fetchpriority="high" decoding="async"></span>`
    : '';
  const siteName = logo ? '' : `<span class="wm-site-header__site-name">${escapeHtml(name)}</span>`;

  const topbar = (store.topbar || [])
    .filter(Boolean)
    .map((t) => `<span class="wm-header-topbar__item">${escapeHtml(t)}</span>`)
    .join('');
  const topbarHtml = topbar
    ? `<div class="wm-header-topbar"><div class="wm-header-topbar__inner">${topbar}</div></div>`
    : '';

  const navItems = (store.nav || [{ label: isEn ? 'Home' : 'خانه', href: '#/' }])
    .map((n) => `<li><a href="${escapeAttr(n.href)}">${escapeHtml(n.label)}</a></li>`)
    .join('');

  const localeSwitcher = renderLocaleSwitcher(roles);

  return `
    <header id="masthead" class="wm-site-header is-sticky">
      ${topbarHtml}
      <div class="wm-site-header__inner">
        <button type="button" class="wm-site-header__tablet-toggle" data-mobile-nav-open aria-haspopup="dialog" aria-expanded="false" aria-label="${isEn ? 'Open menu' : 'منو'}">
          <span class="wm-site-header__tablet-toggle-bar"></span>
          <span class="wm-site-header__tablet-toggle-bar"></span>
          <span class="wm-site-header__tablet-toggle-bar"></span>
        </button>
        <a class="wm-site-header__brand${logo ? ' wm-site-header__brand--has-logo' : ''}" href="#/" rel="home">
          ${brands}
          ${logo ? `<span class="wm-site-header__site-name screen-reader-text">${escapeHtml(name)}</span>` : siteName}
        </a>
        <nav class="wm-site-header__nav" aria-label="${isEn ? 'Primary menu' : 'منوی اصلی'}">
          <ul class="wm-site-header__menu">${navItems}</ul>
        </nav>
        <div class="wm-site-header__actions">
          ${localeSwitcher}
          <button class="wm-site-header__action wm-site-header__search-toggle" type="button" aria-haspopup="dialog" aria-expanded="false" aria-label="${isEn ? 'Search' : 'جستجو'}" data-search-open>
            <span class="wm-site-header__action-icon" aria-hidden="true">${icon('search')}</span>
            <span class="wm-site-header__action-text">${isEn ? 'Search' : 'جستجو'}</span>
          </button>
          <button type="button" class="wm-site-header__action wm-site-header__cart" aria-label="${isEn ? 'Cart' : 'سبد خرید'}" data-cart-open>
            <span class="wm-site-header__action-icon" aria-hidden="true">${icon('cart')}</span>
            <span class="wm-site-header__action-text">${isEn ? 'Cart' : 'سبد خرید'}</span>
            <span class="wm-site-header__cart-count wm-site-header__cart-count--hidden" data-wm-cart-count>0</span>
          </button>
        </div>
      </div>
    </header>
  `;
}

function buildMobileNav(store, roles) {
  const locale = (roles && roles.locale) || 'fa';
  const isEn = /^en/i.test(locale);
  const name = store.name || (isEn ? 'Menu' : 'منو');
  const navItems = (store.nav || [{ label: isEn ? 'Home' : 'خانه', href: '#/' }])
    .map((n) => `<li><a href="${escapeAttr(n.href)}">${escapeHtml(n.label)}</a></li>`)
    .join('');
  const localeSwitcher = renderLocaleSwitcher(roles);

  return `
    <div class="wm-mobile-nav" data-mobile-nav aria-hidden="true">
      <div class="wm-mobile-nav__backdrop" data-mobile-nav-close></div>
      <aside class="wm-mobile-nav__panel" role="dialog" aria-modal="true" aria-label="${isEn ? 'Mobile navigation' : 'منوی موبایل'}">
        <div class="wm-mobile-nav__head">
          <span>${escapeHtml(name)}</span>
          <button type="button" class="wm-mobile-nav__close" data-mobile-nav-close aria-label="${isEn ? 'Close menu' : 'بستن منو'}">×</button>
        </div>
        <ul class="wm-mobile-nav__list">${navItems}</ul>
        ${localeSwitcher ? `<div class="wm-mobile-nav__foot"><span>${isEn ? 'Language' : 'زبان'}</span>${localeSwitcher}</div>` : ''}
      </aside>
    </div>
  `;
}

function localeLabel(code) {
  const map = { fa: 'فارسی', en: 'EN' };
  return map[String(code).toLowerCase()] || String(code).toUpperCase();
}

/* ------------------------------------------------------------------ *
 * Footer
 * ------------------------------------------------------------------ */
function buildFooter(store, locale) {
  const isEn = /^en/i.test(String(locale || 'fa'));
  const name = store.name || (isEn ? 'Online Store' : 'فروشگاه آنلاین');
  const footer = store.footer || {};
  const title = footer.title || name;
  const description =
    footer.description ||
    (isEn
      ? 'Trusted online storefront with authenticity guarantee and fast delivery.'
      : 'انتخابی مطمئن برای خرید آنلاین با ضمانت اصالت کالا و ارسال سریع.');
  const links = (footer.links || [])
    .map((l) => `<li><a href="${escapeAttr(l.href)}">${escapeHtml(l.label)}</a></li>`)
    .join('');

  const guarantee = footer.guarantee || '';
  const copyright = footer.copyright || `© ${new Date().getFullYear()} ${name}`;
  const badgeStart = footer.badges || [];
  const badges = badgeStart.length
    ? `<div class="wm-site-footer__badges" aria-label="${isEn ? 'Trust badges' : 'نمادهای اعتماد'}">${badgeStart
        .map(
          (b) =>
            `<div class="wm-site-footer__badge"><a href="${escapeAttr(b.href || '#')}" target="_blank" rel="nofollow noopener">${b.html || (b.title ? `<span>${escapeHtml(b.title)}</span>` : '')}</a></div>`,
        )
        .join('')}</div>`
    : '';

  return `
    <footer id="colophon" class="wm-site-footer wm-section-decor wm-section-decor--footer">
      <div class="wm-site-footer__inner">
        <div class="wm-site-footer__content">
          <div class="wm-site-footer__brand">
            <h2 class="wm-site-footer__title">${escapeHtml(title)}</h2>
            <p class="wm-site-footer__text">${escapeHtml(description)}</p>
            ${links ? `<ul class="wm-site-footer__links">${links}</ul>` : ''}
            ${guarantee ? `<div class="wm-site-footer__guarantee"><span class="wm-site-footer__guarantee-icon" aria-hidden="true">✓</span>${escapeHtml(guarantee)}</div>` : ''}
          </div>
          ${badges}
        </div>
        <div class="wm-site-footer__bottom">
          <div class="wm-site-footer__copyright">${escapeHtml(copyright)}</div>
        </div>
      </div>
    </footer>
    <button type="button" class="wm-back-to-top" data-wm-back-to-top aria-label="${isEn ? 'Back to top' : 'بازگشت به بالا'}"><span aria-hidden="true">↑</span></button>
  `;
}

function icon(name) {
  const icons = {
    search:
      '<svg class="wm-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"></circle><line x1="20" y1="20" x2="16.2" y2="16.2"></line></svg>',
    cart:
      '<svg class="wm-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 6h2l1.6 10.2a1.8 1.8 0 0 0 1.8 1.5h8.4a1.8 1.8 0 0 0 1.78-1.52L20.5 9H7.1"></path><circle cx="9.5" cy="20" r="1.3"></circle><circle cx="17" cy="20" r="1.3"></circle></svg>',
  };
  return icons[name] || '';
}

if (!customElements.get('wm-site')) {
  customElements.define('wm-site', WmSite);
}
