export type LocaleCode = 'fa' | 'en' | string;

export interface MediaAsset {
  src: string;
  alt: string;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductVariant {
  id: string;
  label: string;
  colorHex?: string;
  priceDelta?: number;
  inStock?: boolean;
}

export interface SeoMeta {
  title?: string;
  description?: string;
  image?: MediaAsset;
  noIndex?: boolean;
  keywords?: string[];
}

export interface AdaptedProduct {
  id: string;
  slug: string;
  title: string;
  description: string;
  descriptionHtml?: string;
  price: number;
  compareAtPrice?: number | null;
  discountPercent?: number;
  currency: string;
  sku?: string;
  brand?: string;
  brandSlug?: string;
  category?: string;
  categorySlug?: string;
  styleTag?: string;
  guarantee?: string;
  inStock: boolean;
  inventory?: number;
  collection?: string;
  image?: MediaAsset;
  hoverImage?: MediaAsset;
  gallery: MediaAsset[];
  specs: ProductSpec[];
  variants?: ProductVariant[];
  publishedAt?: string;
  updatedAt?: string;
  seo?: SeoMeta;
  url: string;
}

export interface SiteThemeTokens {
  primary?: string;
  accent?: string;
  accentDark?: string;
  background?: string;
  foreground?: string;
  surface?: string;
  soft?: string;
  border?: string;
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full' | string;
  lineHeight?: number;
}

export interface ResponsiveFontSizeResolved {
  desktop: number;
  tablet?: number;
  mobile?: number;
  unit?: 'px';
  locales?: Record<string, { desktop?: number; tablet?: number; mobile?: number }>;
}

export interface SiteBranding {
  displayName: string;
  shortName?: string;
  tagline?: string;
  primaryLogo?: MediaAsset;
  compactLogo?: MediaAsset;
  homeLogo?: MediaAsset;
  lightLogo?: MediaAsset;
  darkLogo?: MediaAsset;
  favicon?: MediaAsset;
  socialImage?: MediaAsset;
}

export interface SiteRuntimeSettings {
  fontSizeTitle?: ResponsiveFontSizeResolved;
  fontSizeBody?: ResponsiveFontSizeResolved;
  showTopbar: boolean;
  topbarAnnouncement: string;
  stickyHeader: boolean;
  productsPerRow: '3' | '4';
  showTrustSeals: boolean;
  footerGuaranteeText: string;
  enableMotion: boolean;
  heroAutoplayMs: number;
  raw: Record<string, unknown>;
}

export interface NavItem {
  label: string;
  href: string;
  hasMegaMenu?: boolean;
}

export interface MegaMenuColumn {
  title: string;
  links: Array<{ label: string; href: string; badge?: string }>;
}

export interface MegaMenuConfig {
  triggerHref: string;
  columns: MegaMenuColumn[];
  featured: {
    eyebrow: string;
    title: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
  };
}

export interface ShippingSiteCapability {
  contractVersion?: number;
  enabled?: boolean;
  methods?: number;
}

export interface AdaptedSite {
  contractVersion?: number;
  status?: 'active' | 'suspended' | 'archived' | string;
  host: string;
  base: string;
  locale: LocaleCode;
  availableLocales: string[];
  defaultLocale: string;
  mediaOrigin: string;
  branding: SiteBranding;
  settings: SiteRuntimeSettings;
  bindings: Record<string, unknown>;
  store: {
    name: string;
    description: string;
    currency: string;
    paymentProvider: string;
    topbar: string[];
    nav: NavItem[];
    megaMenu?: MegaMenuConfig;
    footer: {
      title: string;
      description: string;
      links: NavItem[];
      guarantee?: string;
      copyright: string;
    };
  };
  theme: SiteThemeTokens;
  homeSeo?: SeoMeta;
  blocks: CmsBlock[];
  unsupportedBlocks: string[];
  shipping?: ShippingSiteCapability;
}

export interface CmsLink {
  label: string;
  href: string;
}

export interface HeroSlideItem {
  id: string;
  eyebrow?: string;
  title: string;
  subtitle: string;
  image?: MediaAsset;
  primaryCta?: CmsLink;
  secondaryCta?: CmsLink;
}

export interface BrandCardItem {
  name: string;
  slug: string;
  count: number;
  subtitle?: string;
  image?: MediaAsset;
  href: string;
}

export interface FilterBoxItem {
  title: string;
  subtitle?: string;
  badge?: string;
  buttonText: string;
  href: string;
  style: 'dark_card' | 'light_card';
  image?: MediaAsset;
}

export interface PopularStyleItem {
  title: string;
  subtitle?: string;
  href: string;
  image?: MediaAsset;
}

export interface TrustItem {
  icon: 'shield' | 'truck' | 'credit-card' | 'headphones';
  title: string;
  text: string;
}

export type CmsBlock =
  | {
      id: string;
      type: 'hero';
      variant: 'highImpact' | 'mediumImpact' | 'lowImpact';
      eyebrow?: string;
      title: string;
      subtitle: string;
      image?: MediaAsset;
      links: CmsLink[];
    }
  | {
      id: string;
      type: 'heroSlider';
      autoplayMs?: number;
      slides: HeroSlideItem[];
    }
  | {
      id: string;
      type: 'brandCategories';
      heading: string;
      subtitle?: string;
      items: BrandCardItem[];
    }
  | {
      id: string;
      type: 'filterBoxes';
      heading: string;
      subtitle?: string;
      layout?: 'cards_3' | 'cards_4';
      items: FilterBoxItem[];
    }
  | {
      id: string;
      type: 'popularStyles';
      heading: string;
      subtitle?: string;
      items: PopularStyleItem[];
    }
  | {
      id: string;
      type: 'trustSection';
      items: TrustItem[];
    }
  | {
      id: string;
      type: 'productGrid';
      heading: string;
      intro?: string;
      populateBy: 'selection' | 'collection';
      productIds: string[];
      limit: number;
      viewAllUrl?: string;
      showSearch?: boolean;
    }
  | {
      id: string;
      type: 'productCarousel';
      heading: string;
      intro?: string;
      populateBy: 'selection' | 'collection';
      productIds: string[];
      limit: number;
      viewAllUrl?: string;
      variant?: 'recommended' | 'bestsellers' | 'discounts';
    }
  | {
      id: string;
      type: 'features';
      heading: string;
      intro?: string;
      items: Array<{ title: string; description: string }>;
    }
  | {
      id: string;
      type: 'testimonials';
      heading: string;
      intro?: string;
      items: Array<{ quote: string; author: string; role?: string; rating?: number }>;
    }
  | {
      id: string;
      type: 'faq';
      heading: string;
      intro?: string;
      items: Array<{ question: string; answerHtml: string }>;
    }
  | {
      id: string;
      type: 'cta';
      eyebrow?: string;
      heading: string;
      description?: string;
      links: CmsLink[];
    }
  | {
      id: string;
      type: 'content';
      columns: Array<{
        size: 'oneThird' | 'half' | 'twoThirds' | 'full';
        html: string;
        link?: CmsLink;
      }>;
    }
  | {
      id: string;
      type: 'team';
      heading: string;
      intro?: string;
      members: Array<{ name: string; role: string; bio?: string; photo?: MediaAsset }>;
    }
  | {
      id: string;
      type: 'pricing';
      heading: string;
      intro?: string;
      tiers: Array<{
        name: string;
        description?: string;
        price?: number;
        priceLabel?: string;
        period?: string;
        badge?: string;
        highlighted?: boolean;
        features: string[];
        ctaLabel?: string;
        ctaHref?: string;
      }>;
    }
  | {
      id: string;
      type: 'gallery';
      heading: string;
      columns: number;
      images: Array<{ image: MediaAsset; caption?: string }>;
    }
  | {
      id: string;
      type: 'logos';
      heading: string;
      items: Array<{ name: string; href?: string }>;
    }
  | {
      id: string;
      type: 'mediaBlock';
      image: MediaAsset;
      captionHtml?: string;
    }
  | {
      id: string;
      type: 'contact';
      heading: string;
      phone?: string;
      email?: string;
      address?: string;
      hours?: string;
    }
  | {
      id: string;
      type: 'formBlock';
      formId: string;
      title: string;
      introHtml?: string;
      submitLabel: string;
      confirmationMessage: string;
      fields: Array<{
        name: string;
        label: string;
        type: 'text' | 'email' | 'tel' | 'textarea' | 'select';
        required?: boolean;
        width?: number;
        placeholder?: string;
        options?: Array<{ label: string; value: string }>;
      }>;
    }
  | {
      id: string;
      type: 'archive';
      heading: string;
      intro?: string;
      items: Array<{
        title: string;
        excerpt?: string;
        date?: string;
        href?: string;
        image?: MediaAsset;
      }>;
    };

export interface CartItem {
  product: AdaptedProduct;
  quantity: number;
  variantLabel?: string;
}

export interface UserSession {
  phone: string;
  name: string;
  signedInAt: string;
}

export interface CheckoutOrderItem {
  id?: string;
  productTitle: string;
  quantity: number;
  unitPrice: number;
  total: number;
  variationLabel?: string;
}

export interface CheckoutOrderShippingLine {
  methodId?: string;
  methodTitle: string;
  total: number;
  packagingTotal?: number;
  packagingWaived?: boolean;
  freeShippingApplied?: boolean;
}

export interface CheckoutOrderAddress {
  address1?: string;
  address2?: string;
  city?: string;
  cityId?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  postcode?: string;
  provinceId?: string;
  state?: string;
}

export interface CheckoutOrder {
  orderId: string;
  receiptToken: string;
  confirmationUrl: string;
  customerName: string;
  customerPhone: string;
  customerNote?: string;
  productId: string;
  productTitle: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  currency: string;
  locale: string;
  createdAt: string;
  status?: string;
  subtotal?: number;
  discountTotal?: number;
  shippingTotal?: number;
  items?: CheckoutOrderItem[];
  shippingLines?: CheckoutOrderShippingLine[];
  shippingAddress?: CheckoutOrderAddress;
}
