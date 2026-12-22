import {
  CartItem,
  PlatformSettings,
  Product,
  ShippingZone,
  Vendor,
} from "@/types/marketplace";
import { SRI_LANKA_DISTRICTS } from "@/lib/utils";

export interface ResolvedZone {
  district: string;
  baseFee: number;
  extraPerKg: number;
  eta: string;
  zoneGroup: string;
}

export function getActiveShippingZones(zones: ShippingZone[]): ResolvedZone[] {
  if (zones.length > 0) {
    return zones
      .filter((z) => z.active)
      .map((z) => ({
        district: z.district,
        baseFee: z.baseFee,
        extraPerKg: z.extraPerKg,
        eta: z.eta,
        zoneGroup: z.zoneGroup,
      }));
  }
  return SRI_LANKA_DISTRICTS.map((d) => ({
    district: d.name,
    baseFee: d.fee,
    extraPerKg: d.extraPerKg,
    eta: d.eta,
    zoneGroup: d.zoneGroup,
  }));
}

export function resolveZoneForDistrict(
  district: string,
  zones: ShippingZone[]
): ResolvedZone {
  const active = getActiveShippingZones(zones);
  return (
    active.find(
      (z) => z.district.toLowerCase() === (district || "").toLowerCase()
    ) ||
    active[0] || {
      district: "Colombo",
      baseFee: 350,
      extraPerKg: 120,
      eta: "Same Day / 24h",
      zoneGroup: "Western Metro",
    }
  );
}

/**
 * Calculates Sri Lankan Courier Parcel Fee (First 1 kg = District Base Fee,
 * every additional 1 kg or part thereof = + extraPerKg).
 */
export function calcCourierWeightFee(
  totalWeightKg: number,
  zone: ResolvedZone,
  fallbackExtraPerKg = 150
): number {
  const safeWeight = Math.max(0.1, Number(totalWeightKg) || 0.5);
  const extraKgs = Math.max(0, Math.ceil(safeWeight - 1));
  const perKg = zone.extraPerKg > 0 ? zone.extraPerKg : fallbackExtraPerKg;
  return Math.round(zone.baseFee + extraKgs * perKg);
}

export interface ProductShippingEstimate {
  fee: number;
  isFree: boolean;
  isDigital: boolean;
  eta: string;
  modeLabel: string;
  detailText: string;
  totalWeightKg: number;
}

export function calculateProductShipping(params: {
  product: Product;
  qty: number;
  district: string;
  zones: ShippingZone[];
  settings: PlatformSettings;
}): ProductShippingEstimate {
  const { product, qty, district, zones, settings } = params;
  const safeQty = Math.max(1, qty);
  const zone = resolveZoneForDistrict(district, zones);
  const shipType = product.shippingType || (product.freeShipping ? "free" : "standard");
  const unitWeight = Math.max(0.1, Number(product.weightKg ?? 0.5));
  const totalWeightKg = Math.round(unitWeight * safeQty * 100) / 100;
  const lineTotal = product.price * safeQty;

  if (shipType === "digital") {
    return {
      fee: 0,
      isFree: true,
      isDigital: true,
      eta: "Instant Digital / Online",
      modeLabel: "Digital Delivery",
      detailText: "No physical courier required",
      totalWeightKg: 0,
    };
  }

  if (shipType === "free") {
    return {
      fee: 0,
      isFree: true,
      isDigital: false,
      eta: zone.eta,
      modeLabel: "Seller Free Shipping",
      detailText: `Free islandwide delivery to ${zone.district}`,
      totalWeightKg,
    };
  }

  if (
    settings.freeShippingEnabled &&
    lineTotal >= settings.freeShippingThreshold
  ) {
    return {
      fee: 0,
      isFree: true,
      isDigital: false,
      eta: zone.eta,
      modeLabel: "Free Shipping Promo",
      detailText: `Qualified for free shipping over Rs. ${settings.freeShippingThreshold.toLocaleString()}`,
      totalWeightKg,
    };
  }

  if (shipType === "flat") {
    const flatFee = Math.max(0, Math.round(Number(product.customShippingFee ?? 0) * safeQty));
    return {
      fee: flatFee,
      isFree: flatFee === 0,
      isDigital: false,
      eta: zone.eta,
      modeLabel: "Fixed Parcel Fee",
      detailText: `Seller flat courier rate (${totalWeightKg} kg)`,
      totalWeightKg,
    };
  }

  // Standard Daraz-style District + Weight Courier Fee
  const fee = calcCourierWeightFee(
    totalWeightKg,
    zone,
    settings.extraKgFee ?? 150
  );
  return {
    fee,
    isFree: false,
    isDigital: false,
    eta: zone.eta,
    modeLabel: "Islandwide Courier",
    detailText: `${zone.district} base Rs. ${zone.baseFee} • ${totalWeightKg} kg parcel`,
    totalWeightKg,
  };
}

export interface StoreParcelShipping {
  vendorId: string;
  storeName: string;
  itemCount: number;
  subtotal: number;
  totalWeightKg: number;
  shippingFee: number;
  modeLabel: string;
  eta: string;
}

export interface MultiVendorShippingResult {
  totalShipping: number;
  totalWeightKg: number;
  platformFreePromoApplied: boolean;
  zone: ResolvedZone;
  perStore: StoreParcelShipping[];
}

/**
 * Daraz / Amazon Standard Multi-Vendor Per-Store Parcel Shipping Engine:
 * - Items from the SAME store combine weights into ONE courier parcel!
 * - Items from DIFFERENT stores calculate separate parcels per store.
 * - Digital & Seller Free Shipping items cost Rs. 0.
 * - Platform Free Shipping Threshold applies ONLY when Admin enables it in CMS.
 */
export function calculateMultiVendorCartShipping(params: {
  cart: CartItem[];
  products: Product[];
  vendors: Vendor[];
  district: string;
  zones: ShippingZone[];
  settings: PlatformSettings;
}): MultiVendorShippingResult {
  const { cart, products, vendors, district, zones, settings } = params;
  const zone = resolveZoneForDistrict(district, zones);

  if (cart.length === 0) {
    return {
      totalShipping: 0,
      totalWeightKg: 0,
      platformFreePromoApplied: false,
      zone,
      perStore: [],
    };
  }

  // Group cart items by vendor (1 parcel per store)
  const byVendor = new Map<string, CartItem[]>();
  let grandSubtotal = 0;

  for (const ci of cart) {
    const prod = products.find((p) => p.id === ci.productId);
    if (!prod) continue;
    grandSubtotal += prod.price * ci.quantity;
    const list = byVendor.get(ci.vendorId) || [];
    list.push(ci);
    byVendor.set(ci.vendorId, list);
  }

  const platformFreePromoApplied = Boolean(
    settings.freeShippingEnabled &&
      grandSubtotal >= settings.freeShippingThreshold
  );

  const perStore: StoreParcelShipping[] = [];
  let totalShipping = 0;
  let totalWeightKg = 0;

  for (const [vendorId, items] of byVendor.entries()) {
    const vendor = vendors.find((v) => v.id === vendorId);
    const storeName = vendor?.storeName || "SHODEPSO Store";

    let storeSubtotal = 0;
    let itemCount = 0;
    let standardWeightKg = 0;
    let flatFeesTotal = 0;
    let hasStandard = false;
    let hasFlat = false;
    let allDigital = true;
    let allFree = true;

    for (const ci of items) {
      const prod = products.find((p) => p.id === ci.productId);
      if (!prod) continue;
      itemCount += ci.quantity;
      storeSubtotal += prod.price * ci.quantity;
      const shipType = prod.shippingType || (prod.freeShipping ? "free" : "standard");

      if (shipType !== "digital") allDigital = false;
      if (shipType !== "free" && shipType !== "digital") allFree = false;

      if (shipType === "standard") {
        hasStandard = true;
        standardWeightKg += Math.max(0.1, Number(prod.weightKg ?? 0.5)) * ci.quantity;
      } else if (shipType === "flat") {
        hasFlat = true;
        flatFeesTotal += Math.max(0, Number(prod.customShippingFee ?? 0)) * ci.quantity;
      }
    }

    const roundedWeight = Math.round(standardWeightKg * 100) / 100;
    totalWeightKg += roundedWeight;

    let storeFee = 0;
    let modeLabel = "Standard Courier";
    let eta = zone.eta;

    if (allDigital) {
      storeFee = 0;
      modeLabel = "Digital Delivery";
      eta = "Instant Online";
    } else if (allFree) {
      storeFee = 0;
      modeLabel = "Seller Free Shipping";
    } else if (platformFreePromoApplied) {
      storeFee = 0;
      modeLabel = "Free Shipping Promo";
    } else {
      const standardFee = hasStandard
        ? calcCourierWeightFee(
            roundedWeight,
            zone,
            settings.extraKgFee ?? 150
          )
        : 0;
      storeFee = Math.round(standardFee + flatFeesTotal);
      modeLabel =
        hasStandard && hasFlat
          ? `Courier (${roundedWeight} kg) + Flat`
          : hasFlat
          ? "Seller Flat Fee"
          : `Courier Parcel (${roundedWeight} kg)`;
    }

    totalShipping += storeFee;
    perStore.push({
      vendorId,
      storeName,
      itemCount,
      subtotal: storeSubtotal,
      totalWeightKg: roundedWeight,
      shippingFee: storeFee,
      modeLabel,
      eta,
    });
  }

  return {
    totalShipping: Math.round(totalShipping),
    totalWeightKg: Math.round(totalWeightKg * 100) / 100,
    platformFreePromoApplied,
    zone,
    perStore,
  };
}
