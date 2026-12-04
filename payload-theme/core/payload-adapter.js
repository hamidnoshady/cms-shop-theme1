/**
 * Eshobe Payload theme — live Payload CMS (`hamidnoshady/eshobe-cms`) adapter.
 *
 * Bridges the storefront theme contract (`docs/THEME_API.md`) and a real
 * Payload 3 `eshobe-cms` deployment:
 *
 *   /api/site              -> { contractVersion, blocks:[slug…], theme:{primary,…}, store:{currency} }
 *   /api/pages             -> { docs:[{hero, layout:[{blockType,…}]}] }
 *   /api/products          -> { docs:[…], totalDocs }
 *   /api/posts             -> { docs:[…], totalDocs }
 *   /api/checkout          -> { redirectUrl?, confirmationUrl?, orderId? }
 *   /api/form-submissions  -> Payload Form Builder submission
 *
 * Engages automatically whenever `GET /api/site` answers with `contractVersion`
 * and a `blocks` array of strings. Never converts money: integer prices are
 * handed to `formatPrice` untouched (contract §1.3).
 */

/** Payload block slugs supported by this theme. Unlisted slugs are logged in `unsupportedBlocks`. */
const BLOCK_MAP = {
  content: 'richText',
  productGrid: 'productGrid',
  features: 'trust',
  cta: 'cta',
  faq: 'faq',
  testimonials: 'testimonials',
  pricing: 'pricing',
  team: 'team',
  gallery: 'gallery',
  logos: 'logos',
  mediaBlock: 'mediaBlock',
  contact: 'contact',
  formBlock: 'formBlock',
  archive: 'archive',
};

/** CMS `theme.radius` is a t-shirt size; the design system wants pixels. */
const RADIUS_PX = { none: 8, sm: 10, md: 16, lg: 24, xl: 32 };

let state = { active: false, descriptor: null, origin: '' };

/** True for a response body from a real Payload CMS's `GET /api/site`. */
export function isPayloadDescriptor(data) {
  return Boolean(
    data &&
      typeof data === 'object' &&
      data.contractVersion != null &&
      Array.isArray(data.blocks) &&
      data.blocks.every((b) => typeof b === 'string'),
  );
}

/** Whether the live-CMS translation is engaged (set by getSite). */
export function isActive() {
  return state.active;
}

/** The unmapped block types seen on the last page render — read by a caller for diagnostics. */
export let unsupportedBlocks = [];

/* ------------------------------------------------------------------ *
 * Lexical rich text -> HTML
 * ------------------------------------------------------------------ */

const FORMAT = { bold: 1, italic: 2, strikethrough: 4, underline: 8, code: 16, subscript: 32, superscript: 64 };

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '#';
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(s)) return s;
  return '#';
}

function inlineText(node) {
  let html = esc(node.text || '');
  const f = Number(node.format || 0);
  if (f & FORMAT.code) html = `<code>${html}</code>`;
  if (f & FORMAT.bold) html = `<strong>${html}</strong>`;
  if (f & FORMAT.italic) html = `<em>${html}</em>`;
  if (f & FORMAT.underline) html = `<u>${html}</u>`;
  if (f & FORMAT.strikethrough) html = `<s>${html}</s>`;
  return html;
}

/**
 * Render the subset of Lexical the CMS's rich-text fields actually produce.
 * Also accepts a plain string (escaped into `<p>` tags) for fields that may
 * switch between textarea and richText across CMS versions.
 */
export function richTextToHtml(value, descriptor = state.descriptor) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? `<p>${esc(trimmed)}</p>` : '';
  }
  const root = value && value.root;
  if (!root || !Array.isArray(root.children)) return '';
  return root.children.map((node) => renderNode(node, descriptor)).join('');
}

export function richTextDirection(value) {
  const dir = value && value.root && value.root.direction;
  return dir === 'ltr' || dir === 'rtl' ? dir : '';
}

function stripTags(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function children(node, descriptor) {
  return Array.isArray(node.children) ? node.children.map((n) => renderNode(n, descriptor)).join('') : '';
}

function renderNode(node, descriptor) {
  if (!node || typeof node !== 'object') return '';
  switch (node.type) {
    case 'text':
      return inlineText(node);
    case 'linebreak':
      return '<br>';
    case 'paragraph': {
      const inner = children(node, descriptor);
      return inner ? `<p>${inner}</p>` : '';
    }
    case 'heading': {
      const tag = /^h[1-6]$/.test(node.tag || '') ? node.tag : 'h2';
      return `<${tag}>${children(node, descriptor)}</${tag}>`;
    }
    case 'quote':
      return `<blockquote>${children(node, descriptor)}</blockquote>`;
    case 'list': {
      const tag = node.listType === 'number' ? 'ol' : 'ul';
      return `<${tag}>${children(node, descriptor)}</${tag}>`;
    }
    case 'listitem':
      return `<li>${children(node, descriptor)}</li>`;
    case 'link':
    case 'autolink': {
      const fields = node.fields || {};
      let href = fields.url || '';
      if (!href && fields.doc && fields.doc.value && fields.doc.value.slug) {
        const rel = fields.doc.relationTo;
        href = rel === 'products' ? `/products/${fields.doc.value.slug}` : `#/p/${fields.doc.value.slug}`;
      }
      const target = fields.newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${esc(safeUrl(href || '#'))}"${target}>${children(node, descriptor)}</a>`;
    }
    case 'upload': {
      const src = mediaSrc(node.value, descriptor);
      if (!src) return '';
      const alt = (node.value && (node.value.alt || node.value.filename)) || '';
      return `<figure class="wm-richtext-upload"><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async"></figure>`;
    }
    case 'horizontalrule':
      return '<hr>';
    default:
      return children(node, descriptor);
  }
}

/* ------------------------------------------------------------------ *
 * Media & links
 * ------------------------------------------------------------------ */

/**
 * Resolve a media document (or direct URL string) to an absolute URL.
 * Local storage serves uploads relative (`/api/media/file/x.png`), which is
 * resolved against `site.media.origin` when served cross-origin.
 */
export function mediaSrc(media, descriptor = state.descriptor) {
  if (!media) return '';
  if (typeof media === 'string') {
    if (/^(https?:\/\/|data:)/i.test(media)) return media;
    const origin = (descriptor && descriptor.media && descriptor.media.origin) || state.origin || '';
    return origin ? `${String(origin).replace(/\/+$/, '')}${media.startsWith('/') ? '' : '/'}${media}` : media;
  }
  const doc = typeof media === 'object' ? media : null;
  const url =
    doc &&
    (doc.url ||
      doc.src ||
      (doc.sizes && doc.sizes.card && doc.sizes.card.url) ||
      (doc.sizes && doc.sizes.medium && doc.sizes.medium.url) ||
      (doc.sizes && doc.sizes.thumbnail && doc.sizes.thumbnail.url));
  if (!url) return '';
  if (/^(https?:\/\/|data:)/i.test(url)) return url;
  const origin = (descriptor && descriptor.media && descriptor.media.origin) || state.origin || '';
  return origin ? `${String(origin).replace(/\/+$/, '')}${url.startsWith('/') ? '' : '/'}${url}` : url;
}

function linkHref(link) {
  if (!link) return '';
  if (typeof link === 'string') return safeUrl(link);
  if (link.type === 'custom' && link.url) return safeUrl(link.url);
  if (link.href) return safeUrl(link.href);
  if (link.url) return safeUrl(link.url);
  const ref = link.reference;
  const doc = ref && ref.value;
  if (doc && typeof doc === 'object' && doc.slug) {
    if (ref.relationTo === 'products') return `/products/${doc.slug}`;
    if (doc.slug === 'home') return '#/';
    return `#/p/${doc.slug}`;
  }
  return '';
}

function adaptLinkItem(entry) {
  const link = (entry && entry.link) || entry;
  if (!link || typeof link !== 'object') return null;
  const label = link.label || link.text || '';
  const href = linkHref(link);
  if (!label) return null;
  return {
    label,
    href: href || '#',
    appearance: link.appearance || 'default',
    newTab: Boolean(link.newTab),
  };
}

/* ------------------------------------------------------------------ *
 * Products
 * ------------------------------------------------------------------ */

/** A Payload `products` document -> the product shape every component expects. */
export function adaptProduct(doc, descriptor) {
  if (!doc) return null;
  const image = mediaSrc(doc.image, descriptor);
  const currency = (descriptor && descriptor.store && descriptor.store.currency) || 'IRT';
  const inStock = doc.trackInventory ? Number(doc.inventory || 0) > 0 : doc.inStock !== false;
  const discounted =
    doc.compareAtPrice != null && Number(doc.compareAtPrice) > Number(doc.price || 0);

  const gallery = Array.isArray(doc.gallery)
    ? doc.gallery
        .map((g) => {
          const item = (g && g.image) || g;
          const src = mediaSrc(item, descriptor);
          return src ? { src, alt: (item && item.alt) || doc.title || '' } : null;
        })
        .filter(Boolean)
    : [];

  const descriptionHtml =
    doc.description && typeof doc.description === 'object'
      ? richTextToHtml(doc.description, descriptor)
      : '';
  const descriptionText =
    doc.summary ||
    (typeof doc.description === 'string' ? doc.description : stripTags(descriptionHtml));

  const rawCategory =
    doc.category || (Array.isArray(doc.categories) && doc.categories[0]) || null;
  const category =
    typeof rawCategory === 'string'
      ? rawCategory
      : rawCategory && (rawCategory.title || rawCategory.name || '');

  const rawBrand = doc.brand || null;
  const brand =
    typeof rawBrand === 'string'
      ? rawBrand
      : rawBrand && (rawBrand.title || rawBrand.name || '');

  const specs = Array.isArray(doc.specs)
    ? doc.specs
        .map((s) => ({
          label: s.label || s.key || s.name || '',
          value: s.value || '',
        }))
        .filter((s) => s.label && s.value)
    : [];

  return {
    id: doc.id,
    title: doc.title || '',
    slug: doc.slug || '',
    // Prices are integer minor units of the site's currency and are handed to
    // formatPrice untouched — the theme never converts (contract §1.3).
    price: doc.price,
    compareAtPrice: doc.compareAtPrice ?? null,
    currency,
    sku: doc.sku || '',
    guarantee: doc.guarantee || '',
    brand: brand || '',
    brandUrl: brand ? `#/p/products` : '',
    category: category || '',
    categoryUrl: category ? `#/p/products` : '',
    description: descriptionText || '',
    descriptionHtml,
    image: image ? { src: image, alt: (doc.image && doc.image.alt) || doc.title || '' } : null,
    gallery,
    url: `/products/${doc.slug || doc.id}`,
    badge: doc.badge || (discounted ? 'تخفیف ویژه' : ''),
    inStock,
    inventory: doc.trackInventory ? doc.inventory ?? null : null,
    publishedAt: doc.publishedAt || doc.createdAt || '',
    specs,
  };
}

/* ------------------------------------------------------------------ *
 * Blocks
 * ------------------------------------------------------------------ */

/** The page's `hero` field -> the theme's hero block (one content slide). */
function heroBlock(hero, descriptor, page) {
  if (!hero || hero.type === 'none') return null;
  const html = richTextToHtml(hero.richText, descriptor);
  if (!html && !hero.media && !(Array.isArray(hero.links) && hero.links.length)) return null;

  // Pull first heading from richText when available, otherwise use page.title.
  const headingMatch = html.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i);
  const extractedHeading = headingMatch ? stripTags(headingMatch[1]) : '';
  const remainingHtml = headingMatch ? html.replace(headingMatch[0], '') : html;
  const remainingText = stripTags(remainingHtml);

  const title = extractedHeading || (page && page.title) || remainingText.slice(0, 80);
  const subtitle =
    remainingText && remainingText !== title ? remainingText.slice(0, 260) : '';

  const image = mediaSrc(hero.media, descriptor);
  const links = (Array.isArray(hero.links) ? hero.links : []).map(adaptLinkItem).filter(Boolean);
  const primary = links[0] || null;
  const secondary = links[1] || null;

  return {
    id: 'hero',
    type: 'hero',
    variant: hero.type || 'lowImpact',
    autoplayInterval: 0,
    slides: [
      {
        type: 'content',
        eyebrow: hero.eyebrow || '',
        title,
        subtitle,
        primaryText: primary ? primary.label : '',
        primaryUrl: primary ? primary.href : '',
        secondaryText: secondary ? secondary.label : '',
        secondaryUrl: secondary ? secondary.href : '',
        image: image ? { src: image, alt: (hero.media && hero.media.alt) || title } : null,
      },
    ],
  };
}

/**
 * A Payload `layout` array -> the theme's block array.
 * Every standard `eshobe-cms` block is mapped; truly unknown block types are
 * dropped safely and listed in `unsupportedBlocks`.
 */
export function adaptLayout(page, descriptor) {
  const out = [];
  const unsupported = [];
  const hero = heroBlock(page && page.hero, descriptor, page);
  if (hero) out.push(hero);

  for (const block of (page && page.layout) || []) {
    if (!block || typeof block !== 'object') continue;
    const type = BLOCK_MAP[block.blockType];
    if (!type) {
      if (block.blockType) unsupported.push(block.blockType);
      continue;
    }

    if (type === 'richText') {
      const cols = (block.columns || [])
        .map((col) => {
          const colHtml = richTextToHtml(col.richText, descriptor);
          const colDir = richTextDirection(col.richText);
          const colLink = col.enableLink && col.link ? adaptLinkItem(col.link) : null;
          if (!colHtml && !colLink) return null;
          return { size: col.size || 'full', html: colHtml, dir: colDir, link: colLink };
        })
        .filter(Boolean);
      const html = cols.map((c) => c.html).filter(Boolean).join('');
      const dir = cols.map((c) => c.dir).find(Boolean) || '';
      if (html || cols.length) {
        out.push({ id: block.id, type: 'richText', html, dir, columns: cols });
      }
      continue;
    }

    if (type === 'productGrid') {
      out.push({
        id: block.id,
        type: 'productGrid',
        title: block.heading || block.title || block.blockName || 'محصولات',
        subtitle: block.intro || block.subtitle || block.description || '',
        limit: Number(block.limit || 6),
        collection: block.collection || '',
        products:
          block.populateBy === 'selection'
            ? (block.products || []).map((p) => (typeof p === 'string' ? p : p && p.id)).filter(Boolean)
            : [],
        viewAllUrl: block.viewAllUrl || '',
      });
      continue;
    }

    if (type === 'trust') {
      out.push({
        id: block.id,
        type: 'trust',
        title: block.heading || block.title || '',
        subtitle: block.intro || block.description || '',
        items: (block.items || []).map((item) => ({
          title: item.title || '',
          text: item.description || item.text || '',
          icon: item.icon ? { src: mediaSrc(item.icon, descriptor) } : null,
        })),
      });
      continue;
    }

    if (type === 'cta') {
      const html = richTextToHtml(block.richText, descriptor);
      const links = (Array.isArray(block.links) ? block.links : []).map(adaptLinkItem).filter(Boolean);
      const image = mediaSrc(block.media, descriptor);
      out.push({
        id: block.id,
        type: 'cta',
        eyebrow: block.eyebrow || '',
        title: block.heading || block.title || '',
        description: block.description || block.intro || '',
        html,
        dir: richTextDirection(block.richText),
        links,
        image: image ? { src: image, alt: block.heading || '' } : null,
      });
      continue;
    }

    if (type === 'faq') {
      const items = (block.items || [])
        .map((item) => {
          const answerHtml = richTextToHtml(item.answer, descriptor);
          return {
            question: item.question || item.title || '',
            answerHtml,
          };
        })
        .filter((it) => it.question);
      if (items.length) {
        out.push({
          id: block.id,
          type: 'faq',
          title: block.heading || block.title || 'سوالات متداول',
          subtitle: block.intro || block.description || '',
          items,
        });
      }
      continue;
    }

    if (type === 'testimonials') {
      const items = (block.items || [])
        .map((item) => {
          const avatar = mediaSrc(item.avatar || item.image, descriptor);
          return {
            quote: item.quote || item.text || item.content || '',
            author: item.author || item.name || '',
            role: item.role || item.title || item.company || '',
            rating: Number(item.rating || 5),
            avatar: avatar ? { src: avatar, alt: item.author || item.name || '' } : null,
          };
        })
        .filter((it) => it.quote);
      if (items.length) {
        out.push({
          id: block.id,
          type: 'testimonials',
          title: block.heading || block.title || 'دیدگاه مشتریان',
          subtitle: block.intro || block.description || '',
          items,
        });
      }
      continue;
    }

    if (type === 'pricing') {
      const rawTiers = block.tiers || block.plans || block.items || [];
      const tiers = rawTiers
        .map((tier) => ({
          name: tier.name || tier.title || '',
          description: tier.description || '',
          price: tier.price != null ? tier.price : null,
          priceLabel: tier.priceLabel || '',
          period: tier.period || tier.interval || '',
          badge: tier.badge || '',
          highlighted: Boolean(tier.highlighted || tier.featured),
          features: (tier.features || []).map((f) => (typeof f === 'string' ? f : f.text || f.label || f.feature || '')).filter(Boolean),
          cta: tier.link ? adaptLinkItem(tier.link) : tier.ctaLabel ? { label: tier.ctaLabel, href: safeUrl(tier.ctaHref || '#') } : null,
        }))
        .filter((t) => t.name);
      if (tiers.length) {
        out.push({
          id: block.id,
          type: 'pricing',
          title: block.heading || block.title || 'تعرفه‌ها',
          subtitle: block.intro || block.description || '',
          tiers,
        });
      }
      continue;
    }

    if (type === 'team') {
      const rawMembers = block.members || block.items || [];
      const members = rawMembers
        .map((m) => {
          const img = mediaSrc(m.photo || m.image || m.avatar, descriptor);
          return {
            name: m.name || '',
            role: m.role || m.title || '',
            bio: m.bio || m.description || '',
            image: img ? { src: img, alt: m.name || '' } : null,
          };
        })
        .filter((m) => m.name);
      if (members.length) {
        out.push({
          id: block.id,
          type: 'team',
          title: block.heading || block.title || 'تیم ما',
          subtitle: block.intro || block.description || '',
          members,
        });
      }
      continue;
    }

    if (type === 'gallery') {
      const rawImages = block.images || block.items || [];
      const images = rawImages
        .map((entry) => {
          const media = (entry && entry.image) || (entry && entry.media) || entry;
          const src = mediaSrc(media, descriptor);
          if (!src) return null;
          return {
            src,
            alt: (entry && entry.alt) || (media && media.alt) || (entry && entry.caption) || '',
            caption: (entry && entry.caption) || '',
          };
        })
        .filter(Boolean);
      if (images.length) {
        out.push({
          id: block.id,
          type: 'gallery',
          title: block.heading || block.title || '',
          subtitle: block.intro || block.description || '',
          columns: Number(block.columns || 3),
          images,
        });
      }
      continue;
    }

    if (type === 'logos') {
      const rawLogos = block.logos || block.items || [];
      const items = rawLogos
        .map((entry) => {
          const media = (entry && entry.logo) || (entry && entry.image) || (entry && entry.media) || null;
          const src = mediaSrc(media, descriptor);
          const name = (entry && (entry.name || entry.title)) || (media && media.alt) || '';
          if (!src && !name) return null;
          return {
            name,
            src,
            href: entry && entry.href ? safeUrl(entry.href) : entry && entry.url ? safeUrl(entry.url) : '',
          };
        })
        .filter(Boolean);
      if (items.length) {
        out.push({
          id: block.id,
          type: 'logos',
          title: block.heading || block.title || '',
          subtitle: block.intro || block.description || '',
          items,
        });
      }
      continue;
    }

    if (type === 'mediaBlock') {
      const src = mediaSrc(block.media, descriptor);
      if (src) {
        const captionHtml = block.caption ? richTextToHtml(block.caption, descriptor) : '';
        out.push({
          id: block.id,
          type: 'mediaBlock',
          src,
          alt: (block.media && block.media.alt) || stripTags(captionHtml) || '',
          captionHtml,
          position: block.position || 'default',
        });
      }
      continue;
    }

    if (type === 'contact') {
      const items = Array.isArray(block.items) && block.items.length
        ? block.items.map((it) => ({
            label: it.label || it.title || '',
            value: it.value || it.text || '',
            href: it.href ? safeUrl(it.href) : '',
          }))
        : [
            block.phone ? { label: 'تلفن تماس', value: block.phone, href: `tel:${String(block.phone).replace(/\s+/g, '')}` } : null,
            block.email ? { label: 'ایمیل', value: block.email, href: `mailto:${block.email}` } : null,
            block.address ? { label: 'نشانی', value: block.address, href: '' } : null,
            block.hours ? { label: 'ساعات پاسخگویی', value: block.hours, href: '' } : null,
          ].filter(Boolean);
      out.push({
        id: block.id,
        type: 'contact',
        title: block.heading || block.title || 'راه‌های ارتباطی',
        subtitle: block.intro || block.description || '',
        items,
      });
      continue;
    }

    if (type === 'formBlock') {
      const formDoc = block.form && typeof block.form === 'object' ? block.form : null;
      const formId = (formDoc && formDoc.id) || (typeof block.form === 'string' ? block.form : block.id || 'contact-form');
      const rawFields = (formDoc && formDoc.fields) || block.fields || [];
      const fields = rawFields
        .map((f) => ({
          name: f.name || '',
          label: f.label || f.name || '',
          type: f.blockType || f.type || 'text',
          required: Boolean(f.required),
          placeholder: f.placeholder || '',
          defaultValue: f.defaultValue || '',
          width: Number(f.width || 100),
          options: Array.isArray(f.options)
            ? f.options.map((o) => ({ label: o.label || o.value || '', value: o.value || o.label || '' }))
            : [],
        }))
        .filter((f) => f.name);
      out.push({
        id: block.id,
        type: 'formBlock',
        formId,
        title: (formDoc && formDoc.title) || block.heading || block.title || '',
        introHtml: block.enableIntro !== false ? richTextToHtml(block.introContent || block.intro, descriptor) : '',
        submitLabel: (formDoc && formDoc.submitButtonLabel) || block.submitButtonLabel || 'ارسال پیام',
        confirmationHtml:
          richTextToHtml(formDoc && formDoc.confirmationMessage, descriptor) ||
          '<p>پیام شما با موفقیت ثبت شد. به‌زودی با شما تماس می‌گیریم.</p>',
        fields,
      });
      continue;
    }

    if (type === 'archive') {
      const relationTo = block.relationTo || 'products';
      const introHtml = richTextToHtml(block.introContent, descriptor);
      if (relationTo === 'products') {
        const selectedIds =
          block.populateBy === 'selection'
            ? (block.selectedDocs || [])
                .map((d) => {
                  const val = (d && d.value) || d;
                  return typeof val === 'string' ? val : val && val.id;
                })
                .filter(Boolean)
            : [];
        out.push({
          id: block.id,
          type: 'productGrid',
          title: block.heading || block.blockName || stripTags(introHtml).slice(0, 60) || 'آرشیو محصولات',
          subtitle: block.intro || '',
          limit: Number(block.limit || 12),
          products: selectedIds,
          viewAllUrl: '',
        });
      } else {
        const docs = (block.populatedDocs || block.selectedDocs || [])
          .map((d) => (d && d.value && typeof d.value === 'object' ? d.value : d))
          .filter((d) => d && typeof d === 'object' && d.title)
          .map((post) => ({
            id: post.id,
            title: post.title,
            slug: post.slug || '',
            excerpt: post.summary || post.excerpt || '',
            publishedAt: post.publishedAt || post.createdAt || '',
            image: mediaSrc(post.heroImage || post.image, descriptor),
            href: post.slug ? `#/p/${post.slug}` : '#',
          }));
        out.push({
          id: block.id,
          type: 'archive',
          relationTo,
          title: block.heading || block.blockName || 'نوشته‌ها',
          introHtml,
          limit: Number(block.limit || 6),
          items: docs,
        });
      }
    }
  }

  unsupportedBlocks = unsupported;
  if (unsupported.length && typeof console !== 'undefined') {
    console.warn(
      `[payload-adapter] ${unsupported.length} block(s) the theme has no renderer for: ${unsupported.join(', ')}`,
    );
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Site
 * ------------------------------------------------------------------ */

/** CMS design tokens -> the theme's colors/font/layout token object. */
export function adaptTheme(theme) {
  if (!theme) return {};
  const accent = theme.accent || '#C89B3C';
  return {
    colors: {
      primary: theme.primary || undefined,
      cta: theme.cta || theme.primary || undefined,
      secondary: theme.secondary || undefined,
      accent,
      accentDark: shade(accent, -0.18),
      text: theme.foreground || theme.text || undefined,
      background: theme.background || undefined,
      surface: theme.surface || theme.background || undefined,
      border: theme.border || undefined,
      muted: theme.muted || undefined,
    },
    font: {
      family: theme.fontFamily || undefined,
      lineHeightBody: theme.lineHeight || undefined,
    },
    layout: {
      contentWidth: theme.contentWidth || undefined,
      globalRadius: RADIUS_PX[theme.radius] ?? (Number.isFinite(Number(theme.radius)) ? Number(theme.radius) : undefined),
    },
  };
}

/** Darken (ratio < 0) or lighten a #rrggbb by a ratio, for the accent's hover pair. */
function shade(hex, ratio) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.max(0, Math.min(255, Math.round(c + c * ratio))),
  );
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

const NAV_EXCLUDED = new Set(['home']);

/**
 * Build storefront chrome from the descriptor + published pages list.
 * Uses `descriptor.header`/`descriptor.footer`/`descriptor.logo` if present,
 * falling back to deriving navigation from the site's published pages.
 */
async function buildStore(descriptor, pages, locale = 'fa') {
  const isEn = /^en/i.test(String(locale || ''));
  const homeLabel = isEn ? 'Home' : 'خانه';

  const pageLinks = pages
    .filter((p) => p.slug && !NAV_EXCLUDED.has(p.slug))
    .map((p) => ({ label: p.title || p.slug, href: `#/p/${p.slug}` }));

  const nav =
    Array.isArray(descriptor.nav) && descriptor.nav.length
      ? descriptor.nav.map((n) => ({ label: n.label, href: linkHref(n) || n.href || '#/' }))
      : [{ label: homeLabel, href: '#/' }, ...pageLinks];

  const logoSrc = mediaSrc(descriptor.logo, descriptor);
  const footerData = descriptor.footer || {};
  const footerLinks =
    Array.isArray(footerData.links) && footerData.links.length ? footerData.links : pageLinks;

  return {
    currency: (descriptor.store && descriptor.store.currency) || 'IRT',
    currencyLocale: /^fa/i.test(String(locale || descriptor.defaultLocale || 'fa')) ? 'fa-IR' : 'en-US',
    name: descriptor.name || '',
    description: descriptor.description || footerData.description || '',
    logo: logoSrc ? { src: logoSrc, alt: descriptor.name || '' } : null,
    topbar: Array.isArray(descriptor.topbar) ? descriptor.topbar : [],
    nav,
    footer: {
      title: footerData.title || descriptor.name || '',
      description:
        footerData.description ||
        descriptor.description ||
        (isEn
          ? 'Trusted online storefront powered by Eshobe CMS.'
          : 'انتخابی مطمئن برای خرید آنلاین با ضمانت اصالت کالا و ارسال سریع.'),
      links: footerLinks,
      guarantee:
        footerData.guarantee ??
        (isEn
          ? '7-day return guarantee after delivery'
          : 'ضمانت بازگشت کالا تا ۷ روز پس از تحویل سفارش'),
      copyright: footerData.copyright || `© ${descriptor.name || ''}`,
      badges: Array.isArray(footerData.badges) ? footerData.badges : [],
    },
  };
}

/**
 * Fetch one page by slug (default: `home`) and return its adapted blocks.
 */
export async function fetchPageBlocks({ slug = 'home', locale, host, base, fetchApi }) {
  const params = new URLSearchParams({ depth: '2', limit: '1' });
  params.set('where[slug][equals]', slug);
  if (locale) params.set('locale', locale);
  const res = await fetchApi(`/api/pages?${params}`, { host, base });
  if (!res.ok) return { blocks: [], page: null };
  const data = await res.json();
  const page = (data && data.docs && data.docs[0]) || null;
  return { blocks: page ? adaptLayout(page, state.descriptor) : [], page };
}

/**
 * The real CMS's `GET /api/site` body -> the theme's site object.
 * Engages the translation for every later `/api/products`, `/api/posts`,
 * `/api/checkout`, and `/api/form-submissions` call (see `payloadRequest`).
 */
export async function adaptSite(data, { host, base = '', locale, fetchApi } = {}) {
  const locales =
    Array.isArray(data.availableLocales) && data.availableLocales.length
      ? data.availableLocales
      : ['fa'];
  const active = locale && locales.includes(locale) ? locale : data.defaultLocale || locales[0];

  state = { active: true, descriptor: data, origin: (data.media && data.media.origin) || base || '' };

  const pagesParams = new URLSearchParams({ depth: '0', limit: '50', sort: 'createdAt' });
  if (active) pagesParams.set('locale', active);
  const pagesRes = await fetchApi(`/api/pages?${pagesParams}`, { host, base });
  const pages = pagesRes.ok ? (await pagesRes.json()).docs || [] : [];

  const { blocks } = await fetchPageBlocks({ slug: 'home', locale: active, host, base, fetchApi });

  return {
    availableLocales: locales,
    defaultLocale: data.defaultLocale || locales[0],
    locale: active,
    host: host || data.domain || '',
    backend: 'payload-cms',
    contractVersion: data.contractVersion,
    siteType: data.type,
    status: data.status,
    pages,
    store: await buildStore(data, pages, active),
    theme: adaptTheme(data.theme),
    blocks,
  };
}

/* ------------------------------------------------------------------ *
 * Request translation
 * ------------------------------------------------------------------ */

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

/**
 * Translate one theme-contract request into the CMS's REST equivalent.
 * Returns a `Response` in the contract's own shape, or `null` when the path is
 * not one this adapter owns (the caller then issues it unchanged).
 */
export async function payloadRequest(path, opts = {}, { fetchApi } = {}) {
  if (!state.active) return null;
  const { host, base = '' } = opts;
  const url = new URL(path, 'http://theme.local');
  const descriptor = state.descriptor;

  // GET /api/products/:key  ->  ?where[slug][equals]= (or the id when it is a UUID)
  const detail = url.pathname.match(/^\/api\/products\/(.+)$/);
  if (detail && (opts.method || 'GET') === 'GET') {
    const key = fullyDecode(detail[1]);
    const params = new URLSearchParams({ depth: '2', limit: '1' });
    params.set(isUuid(key) ? 'where[id][equals]' : 'where[slug][equals]', key);
    const locale = url.searchParams.get('locale');
    if (locale) params.set('locale', locale);
    const res = await fetchApi(`/api/products?${params}`, { host, base });
    if (!res.ok) return json({ error: 'upstream', status: res.status }, res.status);
    const data = await res.json();
    const doc = data && data.docs && data.docs[0];
    if (!doc) return json({ error: 'not_found', message: 'محصول یافت نشد.' }, 404);
    return json({ product: adaptProduct(doc, descriptor) });
  }

  // GET /api/products?collection=&ids=&search=&limit=&locale=  ->  Payload query language
  if (url.pathname === '/api/products' && (opts.method || 'GET') === 'GET') {
    const q = url.searchParams;
    const params = new URLSearchParams({ depth: '2' });
    params.set('limit', String(Math.max(1, Math.min(Number(q.get('limit') || 10) || 10, 50))));
    const locale = q.get('locale');
    if (locale) params.set('locale', locale);

    const ids = (q.get('ids') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const search = (q.get('search') || '').trim();
    const collection = (q.get('collection') || '').trim();
    if (ids.length) {
      ids.forEach((id, i) => params.set(`where[or][${i}][id][equals]`, id));
    } else if (search) {
      params.set('where[or][0][title][like]', search);
      params.set('where[or][1][summary][like]', search);
    } else {
      params.set('sort', '-createdAt');
      if (collection) params.set('collection', collection);
    }

    const res = await fetchApi(`/api/products?${params}`, { host, base });
    if (!res.ok) return json({ products: [], total: 0 }, res.status);
    const data = await res.json();
    const products = ((data && data.docs) || []).map((doc) => adaptProduct(doc, descriptor));
    return json({ products, total: data.totalDocs ?? products.length, search });
  }

  // POST /api/checkout — promote `confirmationUrl` to `redirectUrl` for bank-provider sites.
  if (url.pathname === '/api/checkout' && (opts.method || '').toUpperCase() === 'POST') {
    const res = await fetchApi(path, opts);
    let body = null;
    try {
      body = await res.clone().json();
    } catch {
      return res;
    }
    if (body && !body.redirectUrl && body.confirmationUrl) {
      const origin = String(base || state.origin || '').replace(/\/+$/, '');
      const target = /^https?:\/\//i.test(body.confirmationUrl)
        ? body.confirmationUrl
        : `${origin}${body.confirmationUrl.startsWith('/') ? '' : '/'}${body.confirmationUrl}`;
      return json({ ...body, redirectUrl: target }, res.status);
    }
    return json(body, res.status);
  }

  // POST /api/form-submissions — Payload Form Builder submission pass-through.
  if (url.pathname === '/api/form-submissions' && (opts.method || '').toUpperCase() === 'POST') {
    return fetchApi(path, opts);
  }

  return null;
}

/** Decode until the value stops changing — see the note in `payloadRequest`. */
function fullyDecode(value) {
  let out = String(value);
  for (let i = 0; i < 4; i += 1) {
    let next;
    try {
      next = decodeURIComponent(out);
    } catch {
      return out;
    }
    if (next === out) break;
    out = next;
  }
  return out;
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));
}

/** Test seam: forget the engaged backend. */
export function reset() {
  state = { active: false, descriptor: null, origin: '' };
  unsupportedBlocks = [];
}
