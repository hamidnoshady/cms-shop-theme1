import type {
  AdaptedProduct,
  AdaptedSite,
  CmsBlock,
  CmsLink,
  MediaAsset,
  MegaMenuConfig,
  ProductVariant,
  SiteThemeTokens,
  TrustItem,
} from './eshobe-types';

const RTL_LANGS = new Set(['fa', 'ar', 'he', 'ur', 'ps', 'ckb']);

export function dirFor(locale?: string): 'rtl' | 'ltr' {
  const base = String(locale || 'fa')
    .split(/[-_]/)[0]
    .toLowerCase();
  return RTL_LANGS.has(base) ? 'rtl' : 'ltr';
}

export function isLiveDescriptor(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.contractVersion === 'number' ||
    (Array.isArray(d.availableLocales) && typeof d.defaultLocale === 'string')
  );
}

/**
 * Formats an integer amount in the site's currency without ever converting
 * units (IRT stays IRT, IRR stays IRR, USD stays USD).
 */
export function formatPrice(
  amount: number | null | undefined,
  currency = 'IRT',
  locale = 'fa',
): string {
  if (amount == null || Number.isNaN(Number(amount))) return '';
  const n = Math.round(Number(amount));
  const isFa = /^fa/i.test(locale);
  const code = String(currency || 'IRT').toUpperCase();
  const formatted = new Intl.NumberFormat(isFa ? 'fa-IR' : 'en-US').format(n);

  if (code === 'IRT') {
    return isFa ? `${formatted} تومان` : `${formatted} Toman`;
  }
  if (code === 'IRR') {
    return isFa ? `${formatted} ریال` : `${formatted} IRR`;
  }
  if (code === 'USD') {
    return `$${formatted}`;
  }
  if (code === 'EUR') {
    return `€${formatted}`;
  }
  return `${formatted} ${code}`;
}

export function formatPersianNumber(n: number, locale = 'fa'): string {
  return new Intl.NumberFormat(/^fa/i.test(locale) ? 'fa-IR' : 'en-US').format(n);
}

export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveMediaUrl(
  media: unknown,
  origin = '',
): MediaAsset | undefined {
  if (!media) return undefined;
  if (typeof media === 'string') {
    const src = media.startsWith('http') || media.startsWith('data:') || media.startsWith('/')
      ? origin && media.startsWith('/') && !media.startsWith('/images/')
        ? `${origin.replace(/\/+$/, '')}${media}`
        : media
      : `${origin.replace(/\/+$/, '')}/${media}`;
    return { src, alt: '' };
  }
  if (typeof media === 'object') {
    const m = media as Record<string, unknown>;
    const rawUrl = (m.url || m.src) as string | undefined;
    if (!rawUrl) return undefined;
    const isAbsolute = /^https?:\/\/|^data:/i.test(rawUrl);
    const isLocalPublic = rawUrl.startsWith('/images/') || rawUrl.startsWith('/fonts/');
    const src =
      isAbsolute || isLocalPublic || !origin
        ? rawUrl
        : `${origin.replace(/\/+$/, '')}${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
    return { src, alt: String(m.alt || m.title || '') };
  }
  return undefined;
}

function renderLexicalNode(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as Record<string, unknown>;
  const type = String(n.type || '');
  const children = Array.isArray(n.children)
    ? n.children.map(renderLexicalNode).join('')
    : '';

  if (type === 'root') return children;
  if (type === 'text') {
    let out = escapeHtml(n.text || '');
    const fmt = Number(n.format || 0);
    if (fmt & 1) out = `<strong>${out}</strong>`;
    if (fmt & 2) out = `<em>${out}</em>`;
    if (fmt & 8) out = `<u>${out}</u>`;
    if (fmt & 16) out = `<code>${out}</code>`;
    return out;
  }
  if (type === 'linebreak') return '<br />';
  if (type === 'paragraph') return children ? `<p>${children}</p>` : '';
  if (type === 'heading') {
    const tag = ['h1', 'h2', 'h3', 'h4'].includes(String(n.tag)) ? String(n.tag) : 'h2';
    return `<${tag}>${children}</${tag}>`;
  }
  if (type === 'list') {
    const tag = n.listType === 'number' ? 'ol' : 'ul';
    return `<${tag}>${children}</${tag}>`;
  }
  if (type === 'listitem') return `<li>${children}</li>`;
  if (type === 'quote') return `<blockquote>${children}</blockquote>`;
  if (type === 'link' || type === 'autolink') {
    const fields = (n.fields || {}) as Record<string, unknown>;
    const rawUrl = String(fields.url || n.url || '#');
    const safeUrl = /^(https?:|mailto:|tel:|\/|#)/i.test(rawUrl) ? rawUrl : '#';
    const target = fields.newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escapeHtml(safeUrl)}"${target}>${children}</a>`;
  }
  return children;
}

export function lexicalToHtml(richText: unknown): string {
  if (!richText) return '';
  if (typeof richText === 'string') return `<p>${escapeHtml(richText)}</p>`;
  const rt = richText as Record<string, unknown>;
  if (rt.root) return renderLexicalNode(rt.root);
  return renderLexicalNode(rt);
}

export function lexicalToPlainText(richText: unknown): string {
  const html = lexicalToHtml(richText);
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractHeroCopy(richText: unknown): { title: string; subtitle: string } {
  if (!richText || typeof richText !== 'object') {
    return { title: typeof richText === 'string' ? richText : '', subtitle: '' };
  }
  const root = (richText as { root?: { children?: Array<Record<string, unknown>> } }).root;
  const nodes = Array.isArray(root?.children) ? root.children : [];
  let title = '';
  const paras: string[] = [];
  for (const node of nodes) {
    const text = renderLexicalNode(node).replace(/<[^>]+>/g, '').trim();
    if (!text) continue;
    if (!title && (node.type === 'heading' || node.tag === 'h1')) {
      title = text;
    } else {
      paras.push(text);
    }
  }
  if (!title && paras.length > 0) {
    title = paras.shift() || '';
  }
  return { title, subtitle: paras.join(' ') };
}

export function normalizeCmsHref(raw?: string): string {
  if (!raw) return '/';
  if (raw.startsWith('#/p/')) return `/p/${raw.slice(4)}`;
  if (raw.startsWith('#/products/')) return `/products/${raw.slice(11)}`;
  if (raw === '#/' || raw === '#') return '/';
  return raw;
}

function extractLinks(rawLinks: unknown): CmsLink[] {
  if (!Array.isArray(rawLinks)) return [];
  const out: CmsLink[] = [];
  for (const item of rawLinks) {
    const l = (item && typeof item === 'object' && 'link' in item
      ? (item as { link?: Record<string, unknown> }).link
      : item) as Record<string, unknown> | undefined;
    if (!l) continue;
    const label = String(l.label || '').trim();
    if (!label) continue;
    const rawHref =
      typeof l.url === 'string' && l.url
        ? l.url
        : l.reference && typeof l.reference === 'object'
          ? `/p/${String(((l.reference as Record<string, unknown>).value as Record<string, unknown>)?.slug || '')}`
          : '/';
    out.push({ label, href: normalizeCmsHref(rawHref) });
  }
  return out;
}

export function adaptProduct(
  doc: Record<string, unknown>,
  opts: { currency?: string; mediaOrigin?: string } = {},
): AdaptedProduct {
  const origin = opts.mediaOrigin || '';
  const currency = String(doc.currency || opts.currency || 'IRT');
  const id = String(doc.id || doc._id || doc.slug || '');
  const slug = String(doc.slug || id);
  const trackInventory = Boolean(doc.trackInventory);
  const inventory = typeof doc.inventory === 'number' ? doc.inventory : undefined;
  const inStock = trackInventory ? (inventory ?? 0) > 0 : true;

  const primaryImage = resolveMediaUrl(doc.image, origin);
  const explicitHover = resolveMediaUrl(doc.hoverImage, origin);
  const galleryRaw = Array.isArray(doc.gallery) ? doc.gallery : [];
  const gallery: MediaAsset[] = [];
  if (primaryImage) gallery.push(primaryImage);
  for (const g of galleryRaw) {
    const asset = resolveMediaUrl(
      g && typeof g === 'object' && 'image' in (g as Record<string, unknown>)
        ? (g as Record<string, unknown>).image
        : g,
      origin,
    );
    if (asset && !gallery.some((existing) => existing.src === asset.src)) {
      gallery.push(asset);
    }
  }
  const hoverImage = explicitHover || (gallery.length > 1 ? gallery[1] : undefined);

  const brandObj = doc.brand as Record<string, unknown> | string | undefined;
  const categoryObj = doc.category as Record<string, unknown> | string | undefined;
  const specsRaw = Array.isArray(doc.specs) ? doc.specs : [];
  const specs = specsRaw
    .map((s) => {
      if (!s || typeof s !== 'object') return null;
      const r = s as Record<string, unknown>;
      const label = String(r.label || r.key || '').trim();
      const value = String(r.value || '').trim();
      return label && value ? { label, value } : null;
    })
    .filter((s): s is { label: string; value: string } => Boolean(s));

  const variantsRaw = Array.isArray(doc.variants) ? doc.variants : [];
  const variants: ProductVariant[] = variantsRaw
    .map((v, idx): ProductVariant | null => {
      if (!v || typeof v !== 'object') return null;
      const r = v as Record<string, unknown>;
      const label = String(r.label || r.name || '').trim();
      if (!label) return null;
      const item: ProductVariant = {
        id: String(r.id || `var-${idx}`),
        label,
        priceDelta: r.priceDelta != null ? Number(r.priceDelta) : 0,
        inStock: r.inStock !== false,
      };
      if (r.colorHex) {
        item.colorHex = String(r.colorHex);
      }
      return item;
    })
    .filter((x): x is ProductVariant => x !== null);

  const descHtml = doc.description && typeof doc.description === 'object'
    ? lexicalToHtml(doc.description)
    : undefined;

  const price = Number(doc.price ?? 0);
  const compareAtPrice = doc.compareAtPrice != null ? Number(doc.compareAtPrice) : null;
  const discountPercent =
    compareAtPrice && compareAtPrice > price
      ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
      : undefined;

  return {
    id,
    slug,
    title: String(doc.title || ''),
    description: String(doc.summary || (typeof doc.description === 'string' ? doc.description : '') || ''),
    descriptionHtml: descHtml,
    price,
    compareAtPrice,
    discountPercent,
    currency,
    sku: doc.sku ? String(doc.sku) : undefined,
    brand: typeof brandObj === 'string' ? brandObj : brandObj ? String(brandObj.title || brandObj.name || '') : undefined,
    brandSlug: brandObj && typeof brandObj === 'object' && brandObj.slug ? String(brandObj.slug) : undefined,
    category:
      typeof categoryObj === 'string'
        ? categoryObj
        : categoryObj
          ? String(categoryObj.title || categoryObj.name || '')
          : undefined,
    categorySlug:
      categoryObj && typeof categoryObj === 'object' && categoryObj.slug
        ? String(categoryObj.slug)
        : undefined,
    styleTag: doc.styleTag ? String(doc.styleTag) : undefined,
    guarantee: doc.guarantee ? String(doc.guarantee) : undefined,
    inStock,
    inventory,
    collection: doc.collection ? String(doc.collection) : undefined,
    image: primaryImage,
    hoverImage,
    gallery,
    specs,
    variants: variants.length > 0 ? variants : undefined,
    publishedAt: doc.publishedAt ? String(doc.publishedAt) : undefined,
    url: `/products/${encodeURIComponent(slug)}`,
  };
}

export function adaptLayout(
  layout: unknown[],
  hero: Record<string, unknown> | null | undefined,
  opts: { mediaOrigin?: string } = {},
): { blocks: CmsBlock[]; unsupportedBlocks: string[] } {
  const origin = opts.mediaOrigin || '';
  const blocks: CmsBlock[] = [];
  const unsupportedBlocks: string[] = [];

  if (hero && typeof hero === 'object' && hero.type !== 'none') {
    const { title, subtitle } = extractHeroCopy(hero.richText);
    const variantRaw = String(hero.type || 'lowImpact');
    const variant =
      variantRaw === 'highImpact' || variantRaw === 'mediumImpact'
        ? variantRaw
        : 'lowImpact';
    blocks.push({
      id: 'hero',
      type: 'hero',
      variant,
      eyebrow: hero.eyebrow ? String(hero.eyebrow) : undefined,
      title: title || String(hero.heading || ''),
      subtitle: subtitle || String(hero.subheading || ''),
      image: resolveMediaUrl(hero.media, origin),
      links: extractLinks(hero.links),
    });
  }

  for (let i = 0; i < (layout || []).length; i++) {
    const raw = layout[i];
    if (!raw || typeof raw !== 'object') continue;
    const b = raw as Record<string, unknown>;
    const bt = String(b.blockType || b.type || '');
    const id = String(b.id || `blk-${i}`);

    switch (bt) {
      case 'heroSlider': {
        const slidesRaw = Array.isArray(b.slides) ? b.slides : [];
        const slides = slidesRaw.map((s, idx) => {
          const r = s as Record<string, unknown>;
          const pCta = r.primaryCta as Record<string, unknown> | undefined;
          const sCta = r.secondaryCta as Record<string, unknown> | undefined;
          return {
            id: String(r.id || `slide-${idx}`),
            eyebrow: r.eyebrow ? String(r.eyebrow) : undefined,
            title: String(r.title || ''),
            subtitle: String(r.subtitle || ''),
            image: resolveMediaUrl(r.image || r.media, origin),
            primaryCta: pCta?.label
              ? { label: String(pCta.label), href: normalizeCmsHref(String(pCta.href || '/shop')) }
              : undefined,
            secondaryCta: sCta?.label
              ? { label: String(sCta.label), href: normalizeCmsHref(String(sCta.href || '/shop')) }
              : undefined,
          };
        });
        blocks.push({
          id,
          type: 'heroSlider',
          autoplayMs: b.autoplayMs != null ? Number(b.autoplayMs) : 5500,
          slides,
        });
        break;
      }
      case 'brandCategories': {
        const itemsRaw = Array.isArray(b.items) ? b.items : [];
        const items = itemsRaw.map((it) => {
          const r = it as Record<string, unknown>;
          return {
            name: String(r.name || ''),
            slug: String(r.slug || ''),
            count: Number(r.count ?? 0),
            subtitle: r.subtitle ? String(r.subtitle) : undefined,
            image: resolveMediaUrl(r.image, origin),
            href: normalizeCmsHref(String(r.href || `/shop?brand=${encodeURIComponent(String(r.slug || ''))}`)),
          };
        });
        blocks.push({
          id,
          type: 'brandCategories',
          heading: String(b.heading || ''),
          subtitle: b.subtitle ? String(b.subtitle) : undefined,
          items,
        });
        break;
      }
      case 'filterBoxes': {
        const itemsRaw = Array.isArray(b.items) ? b.items : [];
        const items = itemsRaw.map((it) => {
          const r = it as Record<string, unknown>;
          return {
            title: String(r.title || ''),
            subtitle: r.subtitle ? String(r.subtitle) : undefined,
            badge: r.badge ? String(r.badge) : undefined,
            buttonText: String(r.buttonText || 'مشاهده'),
            href: normalizeCmsHref(String(r.href || '/shop')),
            style: (r.style === 'light_card' ? 'light_card' : 'dark_card') as 'dark_card' | 'light_card',
            image: resolveMediaUrl(r.image, origin),
          };
        });
        blocks.push({
          id,
          type: 'filterBoxes',
          heading: String(b.heading || ''),
          subtitle: b.subtitle ? String(b.subtitle) : undefined,
          layout: b.layout === 'cards_4' ? 'cards_4' : 'cards_3',
          items,
        });
        break;
      }
      case 'popularStyles': {
        const itemsRaw = Array.isArray(b.items) ? b.items : [];
        const items = itemsRaw.map((it) => {
          const r = it as Record<string, unknown>;
          return {
            title: String(r.title || ''),
            subtitle: r.subtitle ? String(r.subtitle) : undefined,
            href: normalizeCmsHref(String(r.href || '/shop')),
            image: resolveMediaUrl(r.image, origin),
          };
        });
        blocks.push({
          id,
          type: 'popularStyles',
          heading: String(b.heading || ''),
          subtitle: b.subtitle ? String(b.subtitle) : undefined,
          items,
        });
        break;
      }
      case 'trustSection': {
        const itemsRaw = Array.isArray(b.items) ? b.items : [];
        const allowedIcons = new Set(['shield', 'truck', 'credit-card', 'headphones']);
        const items: TrustItem[] = itemsRaw.map((it) => {
          const r = it as Record<string, unknown>;
          const iconRaw = String(r.icon || 'shield');
          return {
            icon: (allowedIcons.has(iconRaw) ? iconRaw : 'shield') as TrustItem['icon'],
            title: String(r.title || ''),
            text: String(r.text || r.description || ''),
          };
        });
        blocks.push({ id, type: 'trustSection', items });
        break;
      }
      case 'productGrid':
      case 'productCarousel': {
        const rawProducts = Array.isArray(b.products) ? b.products : [];
        const productIds = rawProducts
          .map((p) => (typeof p === 'string' ? p : String((p as Record<string, unknown>)?.id || '')))
          .filter(Boolean);
        blocks.push({
          id,
          type: bt === 'productCarousel' ? 'productCarousel' : 'productGrid',
          heading: String(b.heading || ''),
          intro: b.intro ? String(b.intro) : undefined,
          populateBy: b.populateBy === 'selection' && productIds.length > 0 ? 'selection' : 'collection',
          productIds,
          limit: Number(b.limit || 8),
          viewAllUrl: b.viewAllUrl ? normalizeCmsHref(String(b.viewAllUrl)) : undefined,
          ...(bt === 'productGrid' && b.showSearch ? { showSearch: true } : {}),
          ...(bt === 'productCarousel' && b.variant ? { variant: b.variant } : {}),
        } as CmsBlock);
        break;
      }
      case 'features': {
        const items = Array.isArray(b.items)
          ? b.items.map((it) => {
              const r = it as Record<string, unknown>;
              return { title: String(r.title || ''), description: String(r.description || '') };
            })
          : [];
        blocks.push({
          id,
          type: 'features',
          heading: String(b.heading || ''),
          intro: b.intro ? String(b.intro) : undefined,
          items,
        });
        break;
      }
      case 'testimonials': {
        const items = Array.isArray(b.items)
          ? b.items.map((it) => {
              const r = it as Record<string, unknown>;
              return {
                quote: String(r.quote || ''),
                author: String(r.author || ''),
                role: r.role ? String(r.role) : undefined,
                rating: r.rating != null ? Number(r.rating) : 5,
              };
            })
          : [];
        blocks.push({
          id,
          type: 'testimonials',
          heading: String(b.heading || ''),
          intro: b.intro ? String(b.intro) : undefined,
          items,
        });
        break;
      }
      case 'faq': {
        const items = Array.isArray(b.items)
          ? b.items.map((it) => {
              const r = it as Record<string, unknown>;
              return {
                question: String(r.question || ''),
                answerHtml: lexicalToHtml(r.answer),
              };
            })
          : [];
        blocks.push({
          id,
          type: 'faq',
          heading: String(b.heading || ''),
          intro: b.intro ? String(b.intro) : undefined,
          items,
        });
        break;
      }
      case 'cta': {
        blocks.push({
          id,
          type: 'cta',
          eyebrow: b.eyebrow ? String(b.eyebrow) : undefined,
          heading: String(b.heading || lexicalToPlainText(b.richText) || ''),
          description: b.description ? String(b.description) : undefined,
          links: extractLinks(b.links),
        });
        break;
      }
      case 'content': {
        const colsRaw = Array.isArray(b.columns) ? b.columns : [];
        const columns = colsRaw.map((c) => {
          const r = c as Record<string, unknown>;
          const rawSize = String(r.size || 'full');
          const size = (
            ['oneThird', 'half', 'twoThirds', 'full'].includes(rawSize) ? rawSize : 'full'
          ) as 'oneThird' | 'half' | 'twoThirds' | 'full';
          const linkArr = r.enableLink && r.link ? extractLinks([{ link: r.link }]) : [];
          return {
            size,
            html: lexicalToHtml(r.richText),
            link: linkArr[0],
          };
        });
        blocks.push({ id, type: 'content', columns });
        break;
      }
      case 'team': {
        const members = Array.isArray(b.members)
          ? b.members.map((m) => {
              const r = m as Record<string, unknown>;
              return {
                name: String(r.name || ''),
                role: String(r.role || ''),
                bio: r.bio ? String(r.bio) : undefined,
                photo: resolveMediaUrl(r.photo || r.image, origin),
              };
            })
          : [];
        blocks.push({
          id,
          type: 'team',
          heading: String(b.heading || ''),
          intro: b.intro ? String(b.intro) : undefined,
          members,
        });
        break;
      }
      case 'pricing': {
        const tiers = Array.isArray(b.tiers)
          ? b.tiers.map((t) => {
              const r = t as Record<string, unknown>;
              return {
                name: String(r.name || ''),
                description: r.description ? String(r.description) : undefined,
                price: r.price != null ? Number(r.price) : undefined,
                priceLabel: r.priceLabel ? String(r.priceLabel) : undefined,
                period: r.period ? String(r.period) : undefined,
                badge: r.badge ? String(r.badge) : undefined,
                highlighted: Boolean(r.highlighted),
                features: Array.isArray(r.features) ? r.features.map(String) : [],
                ctaLabel: r.ctaLabel ? String(r.ctaLabel) : undefined,
                ctaHref: r.ctaHref ? normalizeCmsHref(String(r.ctaHref)) : undefined,
              };
            })
          : [];
        blocks.push({
          id,
          type: 'pricing',
          heading: String(b.heading || ''),
          intro: b.intro ? String(b.intro) : undefined,
          tiers,
        });
        break;
      }
      case 'gallery': {
        const images = Array.isArray(b.images)
          ? b.images
              .map((g) => {
                const r = g as Record<string, unknown>;
                const asset = resolveMediaUrl(r.image || r.media, origin);
                if (!asset) return null;
                return { image: asset, caption: r.caption ? String(r.caption) : undefined };
              })
              .filter((x): x is NonNullable<typeof x> => Boolean(x))
          : [];
        blocks.push({
          id,
          type: 'gallery',
          heading: String(b.heading || ''),
          columns: Number(b.columns || 3),
          images,
        });
        break;
      }
      case 'logos': {
        const items = Array.isArray(b.items)
          ? b.items.map((l) => {
              const r = l as Record<string, unknown>;
              return { name: String(r.name || ''), href: r.href ? normalizeCmsHref(String(r.href)) : undefined };
            })
          : [];
        blocks.push({ id, type: 'logos', heading: String(b.heading || ''), items });
        break;
      }
      case 'mediaBlock': {
        const image = resolveMediaUrl(b.media || b.image, origin);
        if (image) {
          blocks.push({
            id,
            type: 'mediaBlock',
            image,
            captionHtml: b.caption ? lexicalToHtml(b.caption) : undefined,
          });
        }
        break;
      }
      case 'contact': {
        blocks.push({
          id,
          type: 'contact',
          heading: String(b.heading || ''),
          phone: b.phone ? String(b.phone) : undefined,
          email: b.email ? String(b.email) : undefined,
          address: b.address ? String(b.address) : undefined,
          hours: b.hours ? String(b.hours) : undefined,
        });
        break;
      }
      case 'formBlock': {
        const form = (b.form || {}) as Record<string, unknown>;
        const rawFields = Array.isArray(form.fields) ? form.fields : [];
        const fields = rawFields.map((f) => {
          const r = f as Record<string, unknown>;
          const rawType = String(r.blockType || r.type || 'text');
          const type = (
            ['text', 'email', 'tel', 'textarea', 'select'].includes(rawType) ? rawType : 'text'
          ) as 'text' | 'email' | 'tel' | 'textarea' | 'select';
          const options = Array.isArray(r.options)
            ? r.options.map((o) => {
                const or = o as Record<string, unknown>;
                return { label: String(or.label || or.value || ''), value: String(or.value || or.label || '') };
              })
            : undefined;
          return {
            name: String(r.name || ''),
            label: String(r.label || r.name || ''),
            type,
            required: Boolean(r.required),
            width: r.width ? Number(r.width) : 100,
            placeholder: r.placeholder ? String(r.placeholder) : undefined,
            options,
          };
        });
        blocks.push({
          id,
          type: 'formBlock',
          formId: String(form.id || id),
          title: String(form.title || ''),
          introHtml: b.enableIntro ? lexicalToHtml(b.introContent) : undefined,
          submitLabel: String(form.submitButtonLabel || 'Submit'),
          confirmationMessage: lexicalToPlainText(form.confirmationMessage) || 'Submitted successfully.',
          fields,
        });
        break;
      }
      case 'archive': {
        const items = Array.isArray(b.items)
          ? b.items.map((it) => {
              const r = it as Record<string, unknown>;
              return {
                title: String(r.title || ''),
                excerpt: r.excerpt ? String(r.excerpt) : undefined,
                date: r.date ? String(r.date) : undefined,
                href: r.href ? normalizeCmsHref(String(r.href)) : undefined,
                image: resolveMediaUrl(r.image, origin),
              };
            })
          : [];
        blocks.push({
          id,
          type: 'archive',
          heading: String(b.heading || ''),
          intro: b.intro ? String(b.intro) : undefined,
          items,
        });
        break;
      }
      default: {
        if (bt) unsupportedBlocks.push(bt);
        break;
      }
    }
  }

  return { blocks, unsupportedBlocks };
}

export function themeToCssVars(theme?: SiteThemeTokens): Record<string, string> {
  if (!theme) return {};
  const vars: Record<string, string> = {};
  if (theme.primary) vars['--primary'] = theme.primary;
  if (theme.accent) {
    vars['--brand-accent'] = theme.accent;
    vars['--ring'] = theme.accent;
  }
  if (theme.accentDark) vars['--brand-accent-dark'] = theme.accentDark;
  if (theme.background) vars['--background'] = theme.background;
  if (theme.foreground) {
    vars['--foreground'] = theme.foreground;
    vars['--card-foreground'] = theme.foreground;
  }
  if (theme.surface) {
    vars['--card'] = theme.surface;
    vars['--popover'] = theme.surface;
  }
  if (theme.soft) {
    vars['--secondary'] = theme.soft;
    vars['--muted'] = theme.soft;
  }
  if (theme.border) vars['--border'] = theme.border;
  const radiusMap: Record<string, string> = {
    none: '0rem',
    sm: '0.5rem',
    md: '0.75rem',
    lg: '1.125rem',
    full: '1.5rem',
  };
  if (theme.radius && radiusMap[theme.radius]) {
    vars['--radius'] = radiusMap[theme.radius];
  }
  return vars;
}

export function buildProductSearchParams(opts: {
  locale?: string;
  search?: string;
  limit?: number;
  ids?: string[];
  slug?: string;
  id?: string;
}): URLSearchParams {
  const params = new URLSearchParams();
  if (opts.locale) params.set('locale', opts.locale);
  if (opts.limit) params.set('limit', String(opts.limit));
  if (opts.id) params.set('where[id][equals]', opts.id);
  else if (opts.slug) params.set('where[slug][equals]', opts.slug);

  if (opts.ids && opts.ids.length > 0) {
    opts.ids.forEach((pid, idx) => {
      params.set(`where[or][${idx}][id][equals]`, pid);
    });
  }
  if (opts.search && opts.search.trim()) {
    const q = opts.search.trim();
    params.set('where[or][0][title][like]', q);
    params.set('where[or][1][summary][like]', q);
  }
  return params;
}

function buildDefaultMegaMenu(isEn: boolean): MegaMenuConfig {
  return {
    triggerHref: '/shop',
    columns: isEn
      ? [
          {
            title: 'Categories',
            links: [
              { label: 'Watches', href: '/shop?category=watches' },
              { label: 'Leathercraft', href: '/shop?category=leather' },
              { label: 'Fragrance', href: '/shop?category=fragrance' },
              { label: 'Gift Sets', href: '/shop?category=gift-sets', badge: 'New' },
              { label: 'Artisan Pantry', href: '/shop?category=pantry' },
            ],
          },
          {
            title: 'Top Brands',
            links: [
              { label: 'Citizen Studio', href: '/shop?brand=citizen-studio' },
              { label: 'Tabriz Leather', href: '/shop?brand=tabriz-leather' },
              { label: 'Parseh Atelier', href: '/shop?brand=parseh-atelier' },
              { label: 'Seiko Craft', href: '/shop?brand=seiko-craft' },
              { label: 'Ghaenat Gold', href: '/shop?brand=ghaenat-gold' },
            ],
          },
          {
            title: 'Quick Filters',
            links: [
              { label: 'Special Discounts', href: '/shop?on_sale=1', badge: 'Sale' },
              { label: 'Under 2.5M Toman', href: '/shop?max_price=2500000' },
              { label: 'Classic Style', href: '/shop?style=classic' },
              { label: 'Sport Style', href: '/shop?style=sport' },
              { label: 'All Products', href: '/shop' },
            ],
          },
        ]
      : [
          {
            title: 'دسته‌بندی محصولات',
            links: [
              { label: 'ساعت مچی', href: '/shop?category=watches' },
              { label: 'چرم و اکسسوری', href: '/shop?category=leather' },
              { label: 'عطر و رایحه', href: '/shop?category=fragrance' },
              { label: 'پک‌های هدیه', href: '/shop?category=gift-sets', badge: 'جدید' },
              { label: 'خوراکی اصیل', href: '/shop?category=pantry' },
            ],
          },
          {
            title: 'برندهای محبوب',
            links: [
              { label: 'سیتیزن استودیو', href: '/shop?brand=citizen-studio' },
              { label: 'چرم تبریز', href: '/shop?brand=tabriz-leather' },
              { label: 'آتلیه پارسه', href: '/shop?brand=parseh-atelier' },
              { label: 'سیکو کرفت', href: '/shop?brand=seiko-craft' },
              { label: 'طلای قائنات', href: '/shop?brand=ghaenat-gold' },
            ],
          },
          {
            title: 'مسیرهای انتخاب سریع',
            links: [
              { label: 'پیشنهادهای تخفیف‌دار', href: '/shop?on_sale=1', badge: 'تخفیف' },
              { label: 'تا ۲.۵ میلیون تومان', href: '/shop?max_price=2500000' },
              { label: 'سبک کلاسیک', href: '/shop?style=classic' },
              { label: 'سبک اسپرت', href: '/shop?style=sport' },
              { label: 'مشاهده همه کالاها', href: '/shop' },
            ],
          },
        ],
    featured: isEn
      ? {
          eyebrow: 'Seasonal Pick',
          title: 'Special Discounted Editions',
          description: 'Explore watches, leather bags, and walnut gift sets currently on seasonal offer.',
          ctaLabel: 'View Discounts',
          ctaHref: '/shop?on_sale=1',
        }
      : {
          eyebrow: 'پیشنهاد ویژه فصل',
          title: 'تخفیف‌های منتخب فروشگاه',
          description: 'ساعت‌های کلاسیک، کیف چرم دست‌دوز و پک‌های هدیه با قیمت ویژه و ارسال سریع.',
          ctaLabel: 'مشاهده تخفیف‌ها',
          ctaHref: '/shop?on_sale=1',
        },
  };
}

export function adaptSiteBootstrap(
  descriptor: Record<string, unknown>,
  homePage: Record<string, unknown> | null,
  allPages: Array<Record<string, unknown>>,
  opts: { host?: string; base?: string; locale?: string },
): AdaptedSite {
  const locale = opts.locale || String(descriptor.defaultLocale || 'fa');
  const isEn = /^en/i.test(locale);
  const media = (descriptor.media || {}) as Record<string, unknown>;
  const mediaOrigin = String(media.origin || opts.base || '');
  const storeRaw = (descriptor.store || {}) as Record<string, unknown>;
  const name = String(descriptor.name || (isEn ? 'Eshobe Store' : 'فروشگاه اشوبه'));
  const description = String(
    descriptor.description ||
      (isEn
        ? 'Curated timepieces, leather & signature gifts powered by Eshobe CMS.'
        : 'مجموعه‌ای منتخب از ساعت‌ها، چرم دست‌دوز و هدایای اصیل با مدیریت Eshobe CMS.'),
  );

  const nav =
    allPages.length > 0
      ? allPages.slice(0, 5).map((p) => {
          const slug = String(p.slug || '');
          const href =
            slug === 'home'
              ? '/'
              : slug === 'products'
                ? '/shop'
                : `/p/${encodeURIComponent(slug)}`;
          return {
            label: String(p.title || slug),
            href,
            hasMegaMenu: slug === 'products',
          };
        })
      : [
          { label: isEn ? 'Home' : 'خانه', href: '/' },
          { label: isEn ? 'Shop' : 'فروشگاه', href: '/shop', hasMegaMenu: true },
          { label: isEn ? 'About' : 'درباره ما', href: '/about' },
          { label: isEn ? 'Contact' : 'تماس با ما', href: '/contact' },
        ];

  const { blocks, unsupportedBlocks } = adaptLayout(
    Array.isArray(homePage?.layout) ? (homePage.layout as unknown[]) : [],
    (homePage?.hero as Record<string, unknown>) || null,
    { mediaOrigin },
  );

  return {
    contractVersion: typeof descriptor.contractVersion === 'number' ? descriptor.contractVersion : 1,
    host: opts.host || String(descriptor.domain || 'shop.localhost'),
    base: opts.base || '',
    locale,
    availableLocales: Array.isArray(descriptor.availableLocales)
      ? descriptor.availableLocales.map(String)
      : ['fa', 'en'],
    defaultLocale: String(descriptor.defaultLocale || 'fa'),
    mediaOrigin,
    store: {
      name,
      description,
      currency: String(storeRaw.currency || 'IRT'),
      paymentProvider: String(storeRaw.paymentProvider || 'bank'),
      topbar: Array.isArray(descriptor.topbar)
        ? descriptor.topbar.map(String)
        : isEn
          ? ['Authenticity Guarantee', 'Fast Dispatch', 'Secure Checkout', 'Pre-Purchase Support']
          : ['ضمانت اصالت کالا', 'ارسال سریع', 'پرداخت امن', 'پشتیبانی قبل از خرید'],
      nav,
      megaMenu: buildDefaultMegaMenu(isEn),
      footer: {
        title: name,
        description,
        links: [
          { label: isEn ? 'Shop' : 'فروشگاه', href: '/shop' },
          { label: isEn ? 'Discounts' : 'تخفیف‌ها', href: '/shop?on_sale=1' },
          { label: isEn ? 'Wishlist' : 'علاقه‌مندی‌ها', href: '/wishlist' },
          { label: isEn ? 'About Us' : 'درباره ما', href: '/about' },
          { label: isEn ? 'Contact' : 'تماس با ما', href: '/contact' },
        ],
        guarantee: isEn
          ? '7-day return & authenticity guarantee after delivery'
          : 'ضمانت بازگشت کالا تا ۷ روز پس از تحویل سفارش',
        copyright: isEn
          ? `© ${new Date().getFullYear()} ${name}. Powered by Eshobe CMS.`
          : `© ${new Date().getFullYear()} ${name} — مدیریت‌شده با Eshobe CMS`,
      },
    },
    theme: (descriptor.theme || {}) as SiteThemeTokens,
    blocks,
    unsupportedBlocks,
  };
}
