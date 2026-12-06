export interface ShippingRegionCity {
  id: string;
  name: string;
}

export interface ShippingRegionProvince {
  id: string;
  name: string;
  cities: ShippingRegionCity[];
}

export interface ShippingMethodQuote {
  methodId: string;
  name: string;
  description: string | null;
  deliveryEstimate: string | null;
  shippingFee: number;
  packagingFee: number;
  total: number;
  freeShippingApplied: boolean;
  freeShippingPolicy: 'fixed' | 'always' | 'threshold';
  freeShippingThreshold: number | null;
  remainingToFree: number | null;
  packagingWaived: boolean;
  packagingWaivable: boolean;
  displayOrder: number;
  freeShippingLabel: string | null;
  expiresAt: string;
  quoteReference: string;
}

export interface ShippingQuoteResponse {
  ok: boolean;
  code?: string;
  message?: string;
  shippingEnabled?: boolean;
  currency?: string;
  subtotal?: number;
  discountTotal?: number;
  merchandiseSubtotal?: number;
  provinceId?: string;
  destination?: {
    provinceId: string;
    provinceName: string;
    cityId: string | null;
    cityName: string | null;
  };
  methods?: ShippingMethodQuote[];
}

export interface ShippingSelection {
  address1: string;
  cityId: string;
  cityName: string;
  methodId: string;
  methodName: string;
  packagingFee: number;
  provinceId: string;
  provinceName: string;
  quoteReference: string;
  shippingFee: number;
  total: number;
}

export interface ShippingCartItem {
  product: string;
  quantity: number;
  variation?: string;
}

export interface ShippingSiteCapability {
  contractVersion?: number;
  enabled?: boolean;
  methods?: number;
}

export const SHIPPING_SELECTION_KEY = 'eshobe_shipping_selection_v1';

export function readStoredShippingSelection(): Partial<ShippingSelection> | null {
  try {
    const raw = window.localStorage.getItem(SHIPPING_SELECTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ShippingSelection>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function storeShippingSelection(selection: ShippingSelection | null): void {
  try {
    if (selection) {
      window.localStorage.setItem(SHIPPING_SELECTION_KEY, JSON.stringify(selection));
    } else {
      window.localStorage.removeItem(SHIPPING_SELECTION_KEY);
    }
  } catch {
    /* storage can be unavailable in private mode */
  }
}
