/**
 * Eshobe Payload theme — block registry.
 *
 * Renders the ordered `site.blocks` array into `<main>` for both the legacy
 * mock contract and every standard `hamidnoshady/eshobe-cms` Payload 3 block:
 *   hero, brandGrid, productGrid, richText, filterBoxes, styleGrid, trust,
 *   cta, faq, testimonials, pricing, team, gallery, logos, mediaBlock,
 *   contact, formBlock, archive.
 *
 * Unknown block types render nothing (never crash). All markup inherits the
 * Eshobe design-system CSS tokens so `themeCss(site.theme)` re-skins every
 * section per tenant.
 */

import { escapeHtml, escapeAttr, formatPrice, formatDate } from './theme.js';

/**
 * Render the whole `<main>` region from `site.blocks`.
 * @param {{site: object, locale: string}} ctx
 * @returns {string} HTML
 */
export function renderBlocks(ctx) {
  const { site, locale } = ctx;
  const blocks = (site && site.blocks) || [];
  const parts = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const html = renderBlock(block, site, locale, i);
    if (html) parts.push(html);
  }
  return parts.join('\n');
}

/** Dispatch a single block to its renderer. */
export function renderBlock(block, site, locale, index = 0) {
  if (!block || !block.type) return '';
  const renderers = {
    hero: renderHero,
    brandGrid: renderBrandGrid,
    productGrid: renderProductGrid,
    richText: renderRichText,
    filterBoxes: renderFilterBoxes,
    styleGrid: renderStyleGrid,
    trust: renderTrust,
    cta: renderCta,
    faq: renderFaq,
    testimonials: renderTestimonials,
    pricing: renderPricing,
    team: renderTeam,
    gallery: renderGallery,
    logos: renderLogos,
    mediaBlock: renderMediaBlock,
    contact: renderContact,
    formBlock: renderFormBlock,
    archive: renderArchive,
  };
  const fn = renderers[block.type];
  return fn ? fn(block, site, locale, index) : '';
}

function sectionHeader(title, subtitle) {
  if (!title && !subtitle) return '';
  return `<div class="wm-home-section__header">
    <div>
      ${title ? `<h2 class="wm-home-section__title">${escapeHtml(title)}</h2>` : ''}
      ${subtitle ? `<p class="wm-home-section__subtitle">${escapeHtml(subtitle)}</p>` : ''}
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ *
 * 1. hero
 * ------------------------------------------------------------------ */
function renderHero(block, site, locale) {
  if (!block || !Array.isArray(block.slides) || block.slides.length === 0) return '';
  const slides = block.slides;
  const hasMultiple = slides.length > 1;
  const autoplayInterval = Number(block.autoplayInterval || 0);
  const autoplayPause = block.autoplayPauseHover !== false;
  const variant = block.variant ? ` wm-home-hero--${escapeAttr(sanitizeClass(block.variant))}` : '';

  const slidesHtml = slides
    .map((slide, index) => renderHeroSlide(slide, site, locale, index))
    .join('\n');

  const progress =
    hasMultiple && autoplayInterval > 0
      ? '<div class="wm-home-hero__progress" data-home-hero-progress aria-hidden="true"><span class="wm-home-hero__progress-bar"></span></div>'
      : '';

  const nav = hasMultiple
    ? `<div class="wm-home-hero__nav">
        <button type="button" class="wm-home-hero__arrow wm-home-hero__arrow--prev" data-hero-direction="prev" aria-label="قبلی"><span aria-hidden="true">‹</span></button>
        <button type="button" class="wm-home-hero__arrow wm-home-hero__arrow--next" data-hero-direction="next" aria-label="بعدی"><span aria-hidden="true">›</span></button>
      </div>`
    : '';

  return `<section class="wm-home-hero wm-section-decor wm-section-decor--hero wm-section-decor--dots wm-section-decor--ring${variant}" data-home-hero data-autoplay="${escapeAttr(autoplayInterval)}" data-autoplay-pause-hover="${autoplayPause ? 1 : 0}">
    <div class="wm-home-hero__track">${slidesHtml}</div>
    ${progress}
    ${nav}
  </section>`;
}

function renderHeroSlide(slide, site, locale, index) {
  const type = slide.type || 'content';
  const active = index === 0 ? ' is-active' : '';
  const siteName = escapeAttr((site.store && site.store.name) || 'فروشگاه آنلاین');
  const lazyOrEager = index === 0 ? 'eager' : 'lazy';
  const imgAlt = escapeAttr(slide.imageAlt || (slide.image && slide.image.alt) || slide.title || siteName);

  if (type === 'image') {
    const desktop = slide.image && slide.image.src ? slide.image.src : '';
    const mobile = (slide.imageMobile && slide.imageMobile.src) || desktop;
    const href = slide.url ? escapeAttr(slide.url) : '';
    const picture =
      desktop || mobile
        ? `<picture>${mobile && mobile !== desktop ? `<source media="(max-width: 767px)" srcset="${escapeAttr(mobile)}">` : ''}<img class="wm-home-hero__image" src="${escapeAttr(desktop || mobile)}" alt="${imgAlt}" loading="${lazyOrEager}" decoding="async"></picture>`
        : '';
    return `<article class="wm-home-hero__slide wm-home-hero__slide--image${active}" data-home-hero-slide>${href ? `<a class="wm-home-hero__image-link" href="${href}">` : ''}${picture}${href ? '</a>' : ''}</article>`;
  }

  if (type === 'video') {
    const desktop = slide.video && slide.video.src ? slide.video.src : '';
    const mobile = (slide.videoMobile && slide.videoMobile.src) || desktop;
    const href = slide.url ? escapeAttr(slide.url) : '';
    const video =
      desktop || mobile
        ? `<video class="wm-home-hero__video" autoplay muted loop playsinline preload="metadata" aria-hidden="true" tabindex="-1">${mobile && mobile !== desktop ? `<source media="(max-width: 767px)" src="${escapeAttr(mobile)}">` : ''}<source src="${escapeAttr(desktop || mobile)}"></video>`
        : '';
    return `<article class="wm-home-hero__slide wm-home-hero__slide--video${active}" data-home-hero-slide>${href ? `<a class="wm-home-hero__video-link" href="${href}">` : ''}${video}${href ? '</a>' : ''}</article>`;
  }

  const eyebrow = slide.eyebrow ? `<span class="wm-home-hero__eyebrow">${escapeHtml(slide.eyebrow)}</span>` : '';
  const title = slide.title
    ? index === 0
      ? `<h1 class="wm-home-hero__title">${escapeHtml(slide.title)}</h1>`
      : `<p class="wm-home-hero__title">${escapeHtml(slide.title)}</p>`
    : '';
  const subtitle = slide.subtitle ? `<p class="wm-home-hero__subtitle">${escapeHtml(slide.subtitle)}</p>` : '';
  const actions =
    slide.primaryText && slide.primaryUrl
      ? `<div class="wm-home-hero__actions">
           <a class="wm-home-button wm-home-button--primary" href="${escapeAttr(slide.primaryUrl)}">${escapeHtml(slide.primaryText)}</a>
           ${slide.secondaryText && slide.secondaryUrl ? `<a class="wm-home-button wm-home-button--outline" href="${escapeAttr(slide.secondaryUrl)}">${escapeHtml(slide.secondaryText)}</a>` : ''}
         </div>`
      : '';
  const desktop = slide.image && slide.image.src ? slide.image.src : '';
  const mobile = (slide.imageMobile && slide.imageMobile.src) || desktop;
  const hasVisual = Boolean(desktop);
  const slideClass = `wm-home-hero__slide${active}${hasVisual ? '' : ' wm-home-hero__slide--compact'}`;
  const visual = desktop
    ? `<div class="wm-home-hero__visual"><picture>${mobile && mobile !== desktop ? `<source media="(max-width: 767px)" srcset="${escapeAttr(mobile)}">` : ''}<img src="${escapeAttr(desktop)}" alt="${imgAlt}" loading="${lazyOrEager}" decoding="async"></picture></div>`
    : '';

  return `<article class="${slideClass}" data-home-hero-slide>
    <div class="wm-home-hero__content">${eyebrow}${title}${subtitle}${actions}</div>
    ${visual}
  </article>`;
}

/* ------------------------------------------------------------------ *
 * 2. brandGrid
 * ------------------------------------------------------------------ */
function renderBrandGrid(block, site, locale) {
  const items = (block && block.items) || [];
  if (items.length === 0) return '';
  const title = block.title || 'برندها';
  const subtitle = block.subtitle || 'انتخاب سریع بر اساس برندهای پربازدید فروشگاه';
  const numLocale = /^fa/i.test(String(locale || 'fa')) ? 'fa-IR' : 'en-US';
  const unit = /^fa/i.test(String(locale || 'fa')) ? 'محصول' : 'items';
  const cards = items
    .map((item) => {
      const cover = item.image && item.image.src;
      const classes = 'wm-home-brand-card' + (cover ? '' : ' wm-home-brand-card--no-cover');
      const count = item.count != null ? `${Number(item.count).toLocaleString(numLocale)} ${unit}` : '';
      return `<a class="${classes}" href="${escapeAttr(item.href || '#')}">
        <span class="wm-home-brand-card__media">${cover ? `<img class="wm-home-brand-card__image" src="${escapeAttr(cover)}" alt="${escapeAttr(item.title)}" loading="lazy" decoding="async">` : ''}</span>
        <span class="wm-home-brand-card__body">
          <strong>${escapeHtml(item.title)}</strong>
          ${count ? `<span class="wm-home-brand-card__count">${escapeHtml(count)}</span>` : ''}
          ${item.subtitle ? `<small>${escapeHtml(item.subtitle)}</small>` : ''}
        </span>
      </a>`;
    })
    .join('\n');

  return `<section class="wm-home-brands wm-section-decor wm-section-decor--brands">
    ${sectionHeader(title, subtitle)}
    <div class="wm-home-brands__grid">${cards}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 3. richText — CMS `content` block (supports multi-column layouts)
 * ------------------------------------------------------------------ */
function renderRichText(block) {
  const columns = Array.isArray(block && block.columns) && block.columns.length ? block.columns : null;
  if (columns && columns.length > 1) {
    const colsHtml = columns
      .map((col) => {
        const dir = col.dir ? ` dir="${escapeAttr(col.dir)}"` : '';
        const sizeCls = `wm-cms-col--${escapeAttr(sanitizeClass(col.size || 'half'))}`;
        const linkHtml = col.link
          ? `<div class="wm-cms-col__action"><a class="wm-home-button wm-home-button--outline wm-home-button--sm" href="${escapeAttr(col.link.href)}"${col.link.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(col.link.label)}</a></div>`
          : '';
        return `<div class="wm-cms-col ${sizeCls}"${dir}>${col.html || ''}${linkHtml}</div>`;
      })
      .join('\n');
    return `<section class="wm-home-section wm-home-richtext">
      <div class="wm-cms-columns">${colsHtml}</div>
    </section>`;
  }

  const html = (block && block.html) || '';
  if (!html) return '';
  const dir = block.dir ? ` dir="${escapeAttr(block.dir)}"` : '';
  const singleLink = columns && columns[0] && columns[0].link
    ? `<div class="wm-cms-col__action"><a class="wm-home-button wm-home-button--outline wm-home-button--sm" href="${escapeAttr(columns[0].link.href)}">${escapeHtml(columns[0].link.label)}</a></div>`
    : '';
  return `<section class="wm-home-section wm-home-richtext">
    <div class="wm-home-section__inner wm-cms-prose"${dir}>${html}${singleLink}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 4. productGrid — delegates to <wm-product-grid>
 * ------------------------------------------------------------------ */
function renderProductGrid(block, site, locale) {
  const cls =
    block.id === 'recommended'
      ? 'wm-home-section wm-home-products wm-home-products--recommended'
      : 'wm-home-section wm-home-products wm-home-products--' + escapeAttr(sanitizeClass(block.id || 'products'));
  const viewAll = block.viewAllUrl || '';
  return `<wm-product-grid
      host="${escapeAttr(site.host || '')}"
      base="${escapeAttr(site.base || '')}"
      locale="${escapeAttr(locale)}"
      currency="${escapeAttr((site.store && site.store.currency) || '')}"
      collection="${escapeAttr(block.collection || '')}"
      ids="${escapeAttr((block.products || []).join(','))}"
      limit="${escapeAttr(block.limit || 10)}"
      title="${escapeAttr(block.title || 'محصولات')}"
      subtitle="${escapeAttr(block.subtitle || '')}"
      url="${escapeAttr(viewAll)}"
      class="${escapeAttr(cls)}"
    ></wm-product-grid>`;
}

/* ------------------------------------------------------------------ *
 * 5. filterBoxes
 * ------------------------------------------------------------------ */
function renderFilterBoxes(block) {
  const items = (block && block.items) || [];
  if (items.length === 0) return '';
  const title = block.title || 'خرید بر اساس دسته';
  const subtitle = block.subtitle || '';
  const cards = items
    .map((item) => {
      const cover = item.image && item.image.src;
      const variant = item.variant || 'light';
      const classes =
        `wm-home-filter-card wm-home-filter-card--${escapeAttr(sanitizeClass(variant))}` +
        (cover ? ' wm-home-filter-card--image' : ' wm-home-filter-card--no-cover');
      return `<a class="${classes}" href="${escapeAttr(item.href || '#')}">
        <span class="wm-home-filter-card__media">${cover ? `<img src="${escapeAttr(cover)}" alt="${escapeAttr(item.title)}" loading="lazy" decoding="async">` : ''}</span>
        <span class="wm-home-filter-card__body">
          <strong>${escapeHtml(item.title)}</strong>
          ${item.subtitle ? `<small>${escapeHtml(item.subtitle)}</small>` : ''}
        </span>
      </a>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-home-filters wm-home-filters--cards">
    ${sectionHeader(title, subtitle)}
    <div class="wm-home-filters__grid">${cards}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 6. styleGrid
 * ------------------------------------------------------------------ */
function renderStyleGrid(block) {
  const items = (block && block.items) || [];
  if (items.length === 0) return '';
  const title = block.title || 'سبک‌های محبوب';
  const subtitle = block.subtitle || 'بر اساس زبان طراحی و موقعیت استفاده انتخاب کنید.';
  const cards = items
    .map((item) => {
      const cover = item.image && item.image.src;
      const classes = 'wm-home-style-card' + (cover ? '' : ' wm-home-style-card--no-cover');
      return `<a class="${classes}" href="${escapeAttr(item.href || '#')}">
        <span class="wm-home-style-card__media">${cover ? `<img src="${escapeAttr(cover)}" alt="${escapeAttr(item.title)}" loading="lazy" decoding="async">` : ''}</span>
        <span class="wm-home-style-card__body">
          <strong>${escapeHtml(item.title)}</strong>
          ${item.subtitle ? `<small>${escapeHtml(item.subtitle)}</small>` : ''}
        </span>
      </a>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-home-styles wm-section-decor wm-section-decor--styles wm-section-decor--soft-grid">
    ${sectionHeader(title, subtitle)}
    <div class="wm-home-styles__grid">${cards}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 7. trust (maps CMS `features` block)
 * ------------------------------------------------------------------ */
function renderTrust(block) {
  const items = (block && block.items) || [];
  if (items.length === 0) return '';
  const cards = items
    .map((item) => {
      const icon =
        item.icon && item.icon.src
          ? `<img src="${escapeAttr(item.icon.src)}" alt="" loading="lazy" decoding="async">`
          : '<span class="wm-home-trust__icon-mark" aria-hidden="true">✓</span>';
      return `<div class="wm-home-trust__item">
        <span class="wm-home-trust__icon">${icon}</span>
        <strong>${escapeHtml(item.title)}</strong>
        ${item.text ? `<small>${escapeHtml(item.text)}</small>` : ''}
      </div>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-home-trust">
    ${sectionHeader(block.title, block.subtitle)}
    <div class="wm-home-trust__grid">${cards}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 8. cta (CMS `cta` block)
 * ------------------------------------------------------------------ */
function renderCta(block) {
  const links = (block.links || [])
    .map((link, i) => {
      const cls = i === 0 ? 'wm-cms-cta__btn wm-cms-cta__btn--primary' : 'wm-cms-cta__btn wm-cms-cta__btn--secondary';
      const target = link.newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a class="${cls}" href="${escapeAttr(link.href)}"${target}>${escapeHtml(link.label)}</a>`;
    })
    .join('');

  const bodyHtml = block.html
    ? `<div class="wm-cms-cta__richtext"${block.dir ? ` dir="${escapeAttr(block.dir)}"` : ''}>${block.html}</div>`
    : `${block.title ? `<h2 class="wm-cms-cta__title">${escapeHtml(block.title)}</h2>` : ''}${block.description ? `<p class="wm-cms-cta__text">${escapeHtml(block.description)}</p>` : ''}`;

  if (!bodyHtml && !links) return '';

  return `<section class="wm-home-section wm-cms-cta wm-section-decor wm-section-decor--cta">
    <div class="wm-cms-cta__inner">
      <div class="wm-cms-cta__content">
        ${block.eyebrow ? `<span class="wm-cms-cta__eyebrow">${escapeHtml(block.eyebrow)}</span>` : ''}
        ${bodyHtml}
      </div>
      ${links ? `<div class="wm-cms-cta__actions">${links}</div>` : ''}
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 9. faq (CMS `faq` block — native accessible <details> accordion)
 * ------------------------------------------------------------------ */
function renderFaq(block) {
  const items = block.items || [];
  if (!items.length) return '';
  const rows = items
    .map(
      (item, i) => `<details class="wm-cms-faq__item"${i === 0 ? ' open' : ''}>
        <summary class="wm-cms-faq__question">
          <span>${escapeHtml(item.question)}</span>
          <span class="wm-cms-faq__chevron" aria-hidden="true">+</span>
        </summary>
        <div class="wm-cms-faq__answer wm-cms-prose">${item.answerHtml}</div>
      </details>`,
    )
    .join('\n');

  return `<section class="wm-home-section wm-cms-faq">
    ${sectionHeader(block.title, block.subtitle)}
    <div class="wm-cms-faq__list">${rows}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 10. testimonials (CMS `testimonials` block)
 * ------------------------------------------------------------------ */
function renderTestimonials(block) {
  const items = block.items || [];
  if (!items.length) return '';
  const cards = items
    .map((item) => {
      const stars = Math.max(1, Math.min(5, Math.round(item.rating || 5)));
      const starStr = '★'.repeat(stars) + '☆'.repeat(5 - stars);
      const avatar =
        item.avatar && item.avatar.src
          ? `<img class="wm-cms-testimonial__avatar" src="${escapeAttr(item.avatar.src)}" alt="${escapeAttr(item.author)}" loading="lazy" decoding="async">`
          : `<span class="wm-cms-testimonial__avatar wm-cms-testimonial__avatar--fallback" aria-hidden="true">${escapeHtml((item.author || 'م').slice(0, 1))}</span>`;
      return `<article class="wm-cms-testimonial">
        <div class="wm-cms-testimonial__rating" aria-label="${stars} از ۵">${starStr}</div>
        <blockquote class="wm-cms-testimonial__quote">${escapeHtml(item.quote)}</blockquote>
        <footer class="wm-cms-testimonial__author">
          ${avatar}
          <div>
            <strong>${escapeHtml(item.author)}</strong>
            ${item.role ? `<span>${escapeHtml(item.role)}</span>` : ''}
          </div>
        </footer>
      </article>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-cms-testimonials">
    ${sectionHeader(block.title, block.subtitle)}
    <div class="wm-cms-testimonials__grid">${cards}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 11. pricing (CMS `pricing` block — never converts currency)
 * ------------------------------------------------------------------ */
function renderPricing(block, site, locale) {
  const tiers = block.tiers || [];
  if (!tiers.length) return '';
  const currency = (site.store && site.store.currency) || 'IRT';

  const cards = tiers
    .map((tier) => {
      const priceHtml =
        tier.priceLabel
          ? `<span class="wm-cms-pricing__price-text">${escapeHtml(tier.priceLabel)}</span>`
          : tier.price != null
            ? formatPrice(tier.price, currency, locale)
            : '';
      const feats = (tier.features || [])
        .map((f) => `<li><span class="wm-cms-pricing__check" aria-hidden="true">✓</span>${escapeHtml(f)}</li>`)
        .join('');
      const ctaHtml = tier.cta
        ? `<a class="wm-home-button ${tier.highlighted ? 'wm-home-button--primary' : 'wm-home-button--outline'} wm-cms-pricing__cta" href="${escapeAttr(tier.cta.href)}">${escapeHtml(tier.cta.label)}</a>`
        : '';
      return `<article class="wm-cms-pricing__card${tier.highlighted ? ' is-highlighted' : ''}">
        ${tier.badge ? `<span class="wm-cms-pricing__badge">${escapeHtml(tier.badge)}</span>` : ''}
        <h3 class="wm-cms-pricing__name">${escapeHtml(tier.name)}</h3>
        ${tier.description ? `<p class="wm-cms-pricing__desc">${escapeHtml(tier.description)}</p>` : ''}
        ${priceHtml ? `<div class="wm-cms-pricing__price">${priceHtml}${tier.period ? `<span class="wm-cms-pricing__period"> / ${escapeHtml(tier.period)}</span>` : ''}</div>` : ''}
        ${feats ? `<ul class="wm-cms-pricing__features">${feats}</ul>` : ''}
        ${ctaHtml}
      </article>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-cms-pricing">
    ${sectionHeader(block.title, block.subtitle)}
    <div class="wm-cms-pricing__grid">${cards}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 12. team (CMS `team` block)
 * ------------------------------------------------------------------ */
function renderTeam(block) {
  const members = block.members || [];
  if (!members.length) return '';
  const cards = members
    .map((m) => {
      const photo =
        m.image && m.image.src
          ? `<img class="wm-cms-team__photo" src="${escapeAttr(m.image.src)}" alt="${escapeAttr(m.name)}" loading="lazy" decoding="async">`
          : `<div class="wm-cms-team__photo wm-cms-team__photo--fallback" aria-hidden="true">${escapeHtml(m.name.slice(0, 1))}</div>`;
      return `<article class="wm-cms-team__card">
        <div class="wm-cms-team__media">${photo}</div>
        <div class="wm-cms-team__body">
          <h3 class="wm-cms-team__name">${escapeHtml(m.name)}</h3>
          ${m.role ? `<p class="wm-cms-team__role">${escapeHtml(m.role)}</p>` : ''}
          ${m.bio ? `<p class="wm-cms-team__bio">${escapeHtml(m.bio)}</p>` : ''}
        </div>
      </article>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-cms-team">
    ${sectionHeader(block.title, block.subtitle)}
    <div class="wm-cms-team__grid">${cards}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 13. gallery (CMS `gallery` block)
 * ------------------------------------------------------------------ */
function renderGallery(block) {
  const images = block.images || [];
  if (!images.length) return '';
  const cols = Math.max(2, Math.min(4, Number(block.columns || 3)));
  const figures = images
    .map(
      (img) => `<figure class="wm-cms-gallery__item">
        <img src="${escapeAttr(img.src)}" alt="${escapeAttr(img.alt || '')}" loading="lazy" decoding="async">
        ${img.caption ? `<figcaption>${escapeHtml(img.caption)}</figcaption>` : ''}
      </figure>`,
    )
    .join('\n');

  return `<section class="wm-home-section wm-cms-gallery">
    ${sectionHeader(block.title, block.subtitle)}
    <div class="wm-cms-gallery__grid wm-cms-gallery__grid--cols-${cols}">${figures}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 14. logos (CMS `logos` block)
 * ------------------------------------------------------------------ */
function renderLogos(block) {
  const items = block.items || [];
  if (!items.length) return '';
  const cells = items
    .map((item) => {
      const inner = item.src
        ? `<img src="${escapeAttr(item.src)}" alt="${escapeAttr(item.name || '')}" loading="lazy" decoding="async">`
        : `<span>${escapeHtml(item.name)}</span>`;
      return item.href
        ? `<a class="wm-cms-logos__item" href="${escapeAttr(item.href)}">${inner}</a>`
        : `<div class="wm-cms-logos__item">${inner}</div>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-cms-logos">
    ${sectionHeader(block.title, block.subtitle)}
    <div class="wm-cms-logos__grid">${cells}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 15. mediaBlock (CMS `mediaBlock` block)
 * ------------------------------------------------------------------ */
function renderMediaBlock(block) {
  if (!block || !block.src) return '';
  const pos = block.position === 'fullscreen' ? ' wm-cms-media--full' : '';
  return `<section class="wm-home-section wm-cms-media${pos}">
    <figure class="wm-cms-media__figure">
      <img src="${escapeAttr(block.src)}" alt="${escapeAttr(block.alt || '')}" loading="lazy" decoding="async">
      ${block.captionHtml ? `<figcaption class="wm-cms-media__caption wm-cms-prose">${block.captionHtml}</figcaption>` : ''}
    </figure>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 16. contact (CMS `contact` block)
 * ------------------------------------------------------------------ */
function renderContact(block) {
  const items = block.items || [];
  if (!items.length) return '';
  const cards = items
    .map((it) => {
      const val = it.href
        ? `<a href="${escapeAttr(it.href)}">${escapeHtml(it.value)}</a>`
        : `<span>${escapeHtml(it.value)}</span>`;
      return `<div class="wm-cms-contact__card">
        <span class="wm-cms-contact__label">${escapeHtml(it.label)}</span>
        <strong class="wm-cms-contact__value">${val}</strong>
      </div>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-cms-contact">
    ${sectionHeader(block.title, block.subtitle)}
    <div class="wm-cms-contact__grid">${cards}</div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 17. formBlock (Payload Form Builder -> POST /api/form-submissions)
 * ------------------------------------------------------------------ */
function renderFormBlock(block) {
  const fields = block.fields || [];
  if (!fields.length) return '';
  const formId = block.formId || 'contact';

  const fieldsHtml = fields
    .map((f, idx) => {
      const id = `wm-cms-form-${sanitizeClass(formId)}-${sanitizeClass(f.name)}-${idx}`;
      const req = f.required ? ' required' : '';
      const widthCls = f.width && f.width <= 50 ? ' wm-cms-form__field--half' : '';
      let control = '';
      if (f.type === 'textarea' || f.type === 'message') {
        control = `<textarea id="${id}" name="${escapeAttr(f.name)}" rows="4" placeholder="${escapeAttr(f.placeholder || '')}"${req}>${escapeHtml(f.defaultValue || '')}</textarea>`;
      } else if (f.type === 'select' && f.options.length) {
        const opts = f.options
          .map((o) => `<option value="${escapeAttr(o.value)}">${escapeHtml(o.label)}</option>`)
          .join('');
        control = `<select id="${id}" name="${escapeAttr(f.name)}"${req}>${opts}</select>`;
      } else {
        const inputType =
          f.type === 'email' ? 'email' : f.type === 'number' ? 'number' : f.type === 'tel' ? 'tel' : 'text';
        control = `<input id="${id}" name="${escapeAttr(f.name)}" type="${inputType}" value="${escapeAttr(f.defaultValue || '')}" placeholder="${escapeAttr(f.placeholder || '')}"${req}>`;
      }
      return `<div class="wm-cms-form__field${widthCls}">
        <label for="${id}">${escapeHtml(f.label)}${f.required ? ' *' : ''}</label>
        ${control}
      </div>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-cms-form-section">
    <div class="wm-cms-form-card">
      ${block.title ? `<h2 class="wm-home-section__title">${escapeHtml(block.title)}</h2>` : ''}
      ${block.introHtml ? `<div class="wm-cms-prose wm-cms-form__intro">${block.introHtml}</div>` : ''}
      <form class="wm-cms-form" data-cms-form="${escapeAttr(formId)}" data-confirmation-html="${escapeAttr(block.confirmationHtml || '')}" novalidate>
        <div class="wm-cms-form__grid">${fieldsHtml}</div>
        <div class="wm-cms-form__status" data-cms-form-status hidden></div>
        <button type="submit" class="wm-home-button wm-home-button--primary wm-cms-form__submit">${escapeHtml(block.submitLabel || 'ارسال پیام')}</button>
      </form>
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ *
 * 18. archive (CMS `archive` block for posts/editorial items)
 * ------------------------------------------------------------------ */
function renderArchive(block, site, locale) {
  const items = block.items || [];
  if (!items.length) return '';
  const cards = items
    .map((item) => {
      const date = item.publishedAt ? formatDate(item.publishedAt, locale) : '';
      return `<article class="wm-cms-archive__card">
        ${item.image ? `<a class="wm-cms-archive__media" href="${escapeAttr(item.href)}"><img src="${escapeAttr(item.image)}" alt="${escapeAttr(item.title)}" loading="lazy" decoding="async"></a>` : ''}
        <div class="wm-cms-archive__body">
          ${date ? `<time class="wm-cms-archive__date">${escapeHtml(date)}</time>` : ''}
          <h3 class="wm-cms-archive__title"><a href="${escapeAttr(item.href)}">${escapeHtml(item.title)}</a></h3>
          ${item.excerpt ? `<p class="wm-cms-archive__excerpt">${escapeHtml(item.excerpt)}</p>` : ''}
        </div>
      </article>`;
    })
    .join('\n');

  return `<section class="wm-home-section wm-cms-archive">
    ${sectionHeader(block.title, '')}
    ${block.introHtml ? `<div class="wm-cms-prose">${block.introHtml}</div>` : ''}
    <div class="wm-cms-archive__grid">${cards}</div>
  </section>`;
}

/** Lowercase, hyphenates and strips unsafe chars for use as a CSS class. */
export function sanitizeClass(value) {
  return String(value == null ? '' : value)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
