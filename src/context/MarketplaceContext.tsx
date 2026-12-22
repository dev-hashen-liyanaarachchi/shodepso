"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  AuditLogEntry,
  BuyerOfferStatus,
  BuyerRequest,
  BuyerRequestOffer,
  BuyerRequestStatus,
  CartItem,
  Category,
  EscrowStatus,
  FinancialLedgerEntry,
  LiveStageMode,
  Order,
  OrderItem,
  OrderItemStatus,
  PaymentMethod,
  PaymentStatus,
  PayoutRequest,
  PayoutStatus,
  PlatformSettings,
  Product,
  ProductReview,
  ProductShippingType,
  ProductStatus,
  ReturnRequest,
  ReturnRequestStatus,
  ReturnStockCondition,
  SavedAddress,
  ShippingZone,
  UserProfile,
  Vendor,
  VendorStatus,
} from "@/types/marketplace";
import { createClient } from "@/lib/supabase/client";
import { deleteFilesFromR2, resolveMediaUrl, uploadFileToR2 } from "@/lib/r2";
import { slugify } from "@/lib/utils";

const DEFAULT_SETTINGS: PlatformSettings = {
  announcementText:
    "Free Shipping for Orders Over Rs. 5,000 • Islandwide Express Delivery",
  freeShippingThreshold: 5000,
  freeShippingEnabled: false,
  extraKgFee: 150,
  defaultCommissionRate: 8,
  heroTitleLine1: "Shop Smarter",
  heroTitleLine2: "Live Better",
  heroSubtitle:
    "Discover verified multi-vendor tech, lifestyle & home essentials at unbeatable islandwide prices.",
  supportPhone: "+94 77 123 4567",
  supportEmail: "support@shodepso.com",
  stageDefaultMode: "spotlight",
  escrowHoldDays: 7,
  returnCommissionShare: 50,
};

interface ToastItem {
  id: string;
  message: string;
  type: "success" | "info" | "warning";
}

interface PlaceOrderInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  street: string;
  city: string;
  district: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  bankSlipFile?: File | null;
  shippingFee: number;
}

interface NewProductInput {
  vendorId: string;
  categorySlug: string;
  title: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  imageFiles?: File[];
  fallbackImageUrl?: string;
  warranty?: string;
  isFlashDeal?: boolean;
  shippingType?: ProductShippingType;
  weightKg?: number;
  customShippingFee?: number;
  condition?: string;
  specs?: Record<string, string>;
  variants?: { name: string; options: string[] }[];
  variantName?: string;
  variantOptions?: string;
}

export type EditableProductImage =
  | { type: "existing"; key: string }
  | { type: "new"; file: File };

export interface EditProductInput {
  productId: string;
  categorySlug: string;
  title: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  orderedImages: EditableProductImage[];
  removedImageKeys: string[];
  warranty?: string;
  isFlashDeal?: boolean;
  shippingType?: ProductShippingType;
  weightKg?: number;
  customShippingFee?: number;
  condition?: string;
  specs?: Record<string, string>;
  variants?: { name: string; options: string[] }[];
  variantName?: string;
  variantOptions?: string;
}

interface MarketplaceContextValue {
  // Status
  loading: boolean;
  authLoading: boolean;
  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem["type"]) => void;
  refreshData: () => Promise<void>;

  // Real Supabase Auth & Account
  currentUser: UserProfile | null;
  signUp: (input: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; role?: UserProfile["role"]; message?: string }>;
  signOut: () => Promise<void>;
  updateAccountProfile: (input: {
    name: string;
    phone: string;
    city: string;
    defaultAddress?: SavedAddress;
  }) => Promise<boolean>;

  // 100% Live Supabase Entities (ZERO localStorage)
  settings: PlatformSettings;
  shippingZones: ShippingZone[];
  updateShippingZone: (
    zoneId: string,
    updates: Partial<Pick<ShippingZone, "baseFee" | "extraPerKg" | "eta" | "active">>
  ) => Promise<boolean>;
  categories: Category[];
  vendors: Vendor[];
  products: Product[];
  orders: Order[];
  payouts: PayoutRequest[];
  reviews: ProductReview[];
  returnRequests: ReturnRequest[];
  auditLogs: AuditLogEntry[];
  refreshAuditLogs: () => Promise<void>;
  financialLedger: FinancialLedgerEntry[];
  refreshFinancialLedger: () => Promise<void>;
  buyerRequests: BuyerRequest[];
  refreshBuyerRequests: () => Promise<void>;
  createBuyerRequest: (input: {
    title: string;
    description: string;
    categorySlug: string;
    budgetMax: number;
    district: string;
    referenceImageFile?: File | null;
  }) => Promise<boolean>;
  submitBuyerOffer: (input: {
    requestId: string;
    vendorId: string;
    offerPrice: number;
    deliveryEta: string;
    productId?: string | null;
    message: string;
  }) => Promise<boolean>;
  acceptBuyerOffer: (requestId: string, offerId: string) => Promise<boolean>;
  closeBuyerRequest: (requestId: string) => Promise<void>;
  deleteBuyerRequest: (requestId: string) => Promise<void>;
  cart: CartItem[];
  wishlist: string[];
  followedVendorIds: string[];

  // UI Overlays (in-memory only)
  compareIds: string[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  quickViewProductId: string | null;
  setQuickViewProductId: (id: string | null) => void;

  // Derived Helpers
  cartCount: number;
  cartSubtotal: number;
  getVendorById: (id: string) => Vendor | undefined;
  getProductById: (id: string) => Product | undefined;
  hasPurchasedProduct: (productId: string) => boolean;
  hasReviewedProduct: (productId: string) => boolean;
  getReturnDaysLeft: (item: OrderItem) => number;

  // Storefront Actions (100% DB-backed & Auth-Gated)
  addToCart: (
    productId: string,
    selectedVariant?: string,
    quantity?: number
  ) => Promise<boolean>;
  removeFromCart: (productId: string, selectedVariant: string) => Promise<void>;
  updateCartQty: (
    productId: string,
    selectedVariant: string,
    quantity: number
  ) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
  toggleFollowVendor: (vendorId: string) => Promise<void>;
  placeOrder: (input: PlaceOrderInput) => Promise<Order | null>;
  addReview: (
    productId: string,
    rating: number,
    comment: string
  ) => Promise<boolean>;
  deleteReview: (reviewId: string) => Promise<void>;
  cancelOrderItem: (itemId: string, reason: string) => Promise<boolean>;
  sellerCancelOrderItem: (
    orderId: string,
    itemId: string,
    reason: string
  ) => Promise<boolean>;
  requestReturn: (
    orderId: string,
    itemId: string,
    reason: string
  ) => Promise<boolean>;

  // Live Chat & Admin Complaints
  unreadByConversation: Record<string, number>;
  customerUnreadCount: number;
  adminUnreadCount: number;
  getVendorUnreadCount: (vendorId: string) => number;
  markConversationRead: (conversationId: string) => Promise<void>;
  startVendorChat: (input: {
    vendorId: string;
    vendorName: string;
    subject: string;
    orderNumber?: string;
    initialMessage?: string;
  }) => Promise<string | null>;
  startAdminComplaint: (input: {
    subject: string;
    orderNumber?: string;
    initialMessage: string;
  }) => Promise<string | null>;
  startAdminVendorChat: (input: {
    vendorId: string;
    vendorName: string;
    subject: string;
    orderNumber?: string;
    initialMessage?: string;
    initiatedBy: "admin" | "vendor";
  }) => Promise<string | null>;

  // Vendor Actions
  applyAsVendor: (data: {
    storeName: string;
    ownerName: string;
    email: string;
    phone: string;
    city: string;
    tagline: string;
    description: string;
    logoFile?: File | null;
  }) => Promise<Vendor | null>;
  addVendorProduct: (input: NewProductInput) => Promise<Product | null>;
  updateVendorProduct: (input: EditProductInput) => Promise<boolean>;
  updateProductStockOrPrice: (
    productId: string,
    price: number,
    stock: number
  ) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  updateOrderItemStatus: (
    orderId: string,
    itemId: string,
    status: OrderItemStatus
  ) => Promise<void>;
  requestPayout: (data: {
    vendorId: string;
    amount: number;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  }) => Promise<boolean>;
  updateVendorStoreProfile: (
    vendorId: string,
    updates: Partial<
      Pick<Vendor, "storeName" | "tagline" | "description" | "city" | "phone">
    >,
    logoFile?: File | null
  ) => Promise<void>;

  // Admin Actions
  updateVendorStatus: (
    vendorId: string,
    status: VendorStatus,
    verified?: boolean
  ) => Promise<void>;
  adminRenameVendor: (vendorId: string, newStoreName: string) => Promise<boolean>;
  updateVendorCommission: (vendorId: string, commissionRate: number) => Promise<void>;
  moderateProduct: (productId: string, status: ProductStatus) => Promise<void>;
  toggleProductFlashDeal: (productId: string) => Promise<void>;
  toggleProductStageSpotlight: (productId: string) => Promise<void>;
  verifyOrderPayment: (
    orderId: string,
    options?: {
      decision?: "approve" | "reject";
      paymentRef?: string;
      rejectionReason?: string;
      collectedAmount?: number;
    }
  ) => Promise<boolean>;
  reuploadBankSlip: (orderId: string, file: File) => Promise<boolean>;
  processReturnRefund: (
    returnId: string,
    options?: { refundRef?: string; customRetainRate?: number }
  ) => Promise<boolean>;
  updatePayoutStatus: (
    payoutId: string,
    status: PayoutStatus,
    referenceNo?: string
  ) => Promise<boolean>;
  updateReturnStatus: (
    returnId: string,
    status: ReturnRequestStatus
  ) => Promise<void>;
  inspectReturnedStock: (
    returnId: string,
    condition: "good" | "bad",
    notes?: string
  ) => Promise<boolean>;
  updatePlatformSettings: (updates: Partial<PlatformSettings>) => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapVendor(row: any): Vendor {
  return {
    id: row.id,
    ownerId: row.owner_id,
    storeName: row.store_name,
    slug: row.slug,
    tagline: row.tagline || "",
    description: row.description || "",
    ownerName: row.owner_name || "",
    email: row.email,
    phone: row.phone || "",
    city: row.city || "Colombo",
    logoR2Key: row.logo_r2_key || null,
    logoUrl: row.logo_r2_key ? resolveMediaUrl(row.logo_r2_key) : null,
    status: row.status,
    verified: Boolean(row.verified),
    commissionRate: Number(row.commission_rate ?? 8),
    rating: Number(row.rating ?? 5),
    reviewCount: Number(row.review_count ?? 0),
    followers: Number(row.followers ?? 0),
    responseRate: Number(row.response_rate ?? 100),
    shipOnTime: Number(row.ship_on_time ?? 100),
    joinedAt: String(row.created_at || "").slice(0, 10),
    accentInitials:
      row.accent_initials ||
      String(row.store_name || "SH")
        .split(" ")
        .map((w: string) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
    totalSales: Number(row.total_sales ?? 0),
  };
}

function mapProduct(row: any): Product {
  const rawKeys: string[] = Array.isArray(row.images) ? row.images : [];
  const resolved =
    rawKeys.length > 0
      ? rawKeys.map((k) => resolveMediaUrl(k))
      : ["/shodepso-logo.png"];

  return {
    id: row.id,
    vendorId: row.vendor_id,
    categorySlug: row.category_slug,
    title: row.title,
    slug: row.slug,
    shortDescription: row.short_description || "",
    description: row.description || "",
    price: Number(row.price ?? 0),
    compareAtPrice: row.compare_at_price
      ? Number(row.compare_at_price)
      : undefined,
    stock: Number(row.stock ?? 0),
    damagedStock: Number(row.damaged_stock ?? 0),
    soldCount: Number(row.sold_count ?? 0),
    rating: Number(row.rating ?? 5),
    reviewCount: Number(row.review_count ?? 0),
    images: resolved,
    imageKeys: rawKeys,
    badge: row.badge || undefined,
    isFlashDeal: Boolean(row.is_flash_deal),
    isStageSpotlight: Boolean(row.is_stage_spotlight),
    flashClaimedPercent:
      row.flash_claimed_percent !== null &&
      row.flash_claimed_percent !== undefined
        ? Number(row.flash_claimed_percent)
        : undefined,
    freeShipping: Boolean(row.free_shipping) || row.shipping_type === "free",
    shippingType:
      (row.shipping_type as ProductShippingType) ||
      (row.free_shipping ? "free" : "standard"),
    weightKg:
      row.weight_kg !== null && row.weight_kg !== undefined
        ? Number(row.weight_kg)
        : 0.5,
    customShippingFee: Number(row.custom_shipping_fee ?? 0),
    condition: row.condition || (row.specs && row.specs.Condition) || "Brand New",
    warranty: row.warranty || "1 Year Seller Warranty",
    sku: row.sku || "",
    status: row.status,
    variants: Array.isArray(row.variants) ? row.variants : [],
    specs: row.specs && typeof row.specs === "object" ? row.specs : {},
    createdAt: String(row.created_at || "").slice(0, 10),
  };
}

function mapOrder(row: any): Order {
  const rawItems = Array.isArray(row.order_items) ? row.order_items : [];
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    shippingAddress: row.shipping_address || {
      street: "",
      city: "",
      district: "Colombo",
      postalCode: "",
    },
    paymentMethod: row.payment_method,
    paymentStatus: (row.payment_status as PaymentStatus) || "pending",
    paymentVerifiedAt: row.payment_verified_at || null,
    paymentReference: row.payment_reference || "",
    paymentRejectionReason: row.payment_rejection_reason || "",
    codCollectedAmount:
      row.cod_collected_amount !== null &&
      row.cod_collected_amount !== undefined
        ? Number(row.cod_collected_amount)
        : null,
    bankSlipR2Key: row.bank_slip_r2_key || null,
    bankSlipUrl: row.bank_slip_r2_key
      ? resolveMediaUrl(row.bank_slip_r2_key)
      : null,
    subtotal: Number(row.subtotal ?? 0),
    shippingFee: Number(row.shipping_fee ?? 0),
    total: Number(row.total ?? 0),
    createdAt: row.created_at,
    items: rawItems.map((oi: any) => ({
      id: oi.id,
      productId: oi.product_id || "",
      vendorId: oi.vendor_id,
      productTitle: oi.product_title,
      productImage: resolveMediaUrl(oi.product_image),
      variantLabel: oi.variant_label || "Standard",
      quantity: Number(oi.quantity ?? 1),
      unitPrice: Number(oi.unit_price ?? 0),
      commissionRate: Number(oi.commission_rate ?? 8),
      commissionAmount: Number(oi.commission_amount ?? 0),
      vendorEarning: Number(oi.vendor_earning ?? 0),
      status: oi.status,
      deliveredAt: oi.delivered_at || null,
      updatedAt: oi.updated_at || null,
      cancelledByRole: oi.cancelled_by_role || null,
      cancelledByName: oi.cancelled_by_name || null,
      escrowStatus: (oi.escrow_status as EscrowStatus) || "pending_payment",
      escrowReleaseAt: oi.escrow_release_at || null,
      returnCommissionRate: Number(oi.return_commission_rate ?? 0),
      returnCommissionAmount: Number(oi.return_commission_amount ?? 0),
      refundedAmount: Number(oi.refunded_amount ?? 0),
      refundedAt: oi.refunded_at || null,
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [financialLedger, setFinancialLedger] = useState<
    FinancialLedgerEntry[]
  >([]);
  const [buyerRequests, setBuyerRequests] = useState<BuyerRequest[]>([]);

  // 100% Live Supabase user-owned state (ZERO localStorage!)
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [followedVendorIds, setFollowedVendorIds] = useState<string[]>([]);

  // Live Chat Unread Tracking (Synced via Supabase Realtime)
  const [chatConvsMeta, setChatConvsMeta] = useState<
    {
      id: string;
      conversationType: string;
      customerId: string;
      vendorId: string | null;
    }[]
  >([]);
  const [unreadMsgs, setUnreadMsgs] = useState<
    { id: string; conversationId: string; senderId: string }[]
  >([]);

  // Ephemeral UI overlays
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickViewProductId, setQuickViewProductId] = useState<string | null>(
    null
  );

  const notify = useCallback(
    (message: string, type: ToastItem["type"] = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Ctrl+K / Cmd+K Smart Search shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const loadCurrentUser = useCallback(
    async (
      sessionUserOverride?: {
        id: string;
        email?: string;
        user_metadata?: Record<string, unknown>;
      } | null
    ): Promise<UserProfile | null> => {
      let user = sessionUserOverride;
      if (user === undefined) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        user = session?.user ?? null;
      }

      if (!user) {
        setCurrentUser(null);
        setCart([]);
        setWishlist([]);
        setFollowedVendorIds([]);
        setOrders([]);
        setReturnRequests([]);
        setAuthLoading(false);
        return null;
      }

      const [{ data: profile }, { data: ownedVendor }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("vendors")
          .select("id")
          .eq("owner_id", user.id)
          .maybeSingle(),
      ]);

      const rawAddr = profile?.default_address;
      const defaultAddress: SavedAddress | null =
        rawAddr && typeof rawAddr === "object" && rawAddr.street
          ? {
              street: String(rawAddr.street || ""),
              city: String(rawAddr.city || ""),
              district: String(rawAddr.district || "Colombo"),
              postalCode: String(rawAddr.postalCode || ""),
            }
          : null;

      const mappedUser: UserProfile = {
        id: user.id,
        name:
          profile?.full_name ||
          (user.user_metadata?.full_name as string) ||
          user.email?.split("@")[0] ||
          "User",
        email: profile?.email || user.email || "",
        phone: profile?.phone || "",
        role: (profile?.role as UserProfile["role"]) || "customer",
        vendorId: ownedVendor?.id,
        city: profile?.city || "Colombo",
        defaultAddress,
      };

      setCurrentUser(mappedUser);
      setAuthLoading(false);
      return mappedUser;
    },
    [supabase]
  );

  // Fetch 100% live data from Supabase PostgreSQL (public catalog + signed-in user tables)
  const refreshData = useCallback(
    async (knownUserId?: string | null) => {
      setLoading(true);
      try {
        let activeUserId = knownUserId;
        if (activeUserId === undefined) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          activeUserId = session?.user?.id ?? null;
        }
        const user = activeUserId ? { id: activeUserId } : null;

      const [
        settingsRes,
        zonesRes,
        categoriesRes,
        vendorsRes,
        productsRes,
        reviewsRes,
        ordersRes,
        payoutsRes,
        cartRes,
        wishlistRes,
        followsRes,
        returnsRes,
      ] = await Promise.all([
        supabase
          .from("platform_settings")
          .select("*")
          .eq("id", 1)
          .maybeSingle(),
        supabase
          .from("shipping_zones")
          .select("*")
          .order("sort_order", { ascending: true }),
        supabase
          .from("categories")
          .select("*")
          .order("sort_order", { ascending: true }),
        supabase
          .from("vendors")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("products")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("reviews")
          .select("*")
          .order("created_at", { ascending: false }),
        user
          ? supabase
              .from("orders")
              .select("*, order_items(*)")
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        user
          ? supabase
              .from("payouts")
              .select("*")
              .order("requested_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        user
          ? supabase
              .from("cart_items")
              .select("*")
              .eq("user_id", user.id)
              .order("created_at", { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        user
          ? supabase
              .from("wishlists")
              .select("product_id")
              .eq("user_id", user.id)
          : Promise.resolve({ data: [], error: null }),
        user
          ? supabase
              .from("followed_stores")
              .select("vendor_id")
              .eq("user_id", user.id)
          : Promise.resolve({ data: [], error: null }),
        user
          ? supabase
              .from("return_requests")
              .select("*")
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (settingsRes.data) {
        const s = settingsRes.data;
        setSettings({
          announcementText: s.announcement_text,
          freeShippingThreshold: Number(s.free_shipping_threshold ?? 5000),
          freeShippingEnabled: Boolean(s.free_shipping_enabled ?? false),
          extraKgFee: Number(s.extra_kg_fee ?? 150),
          defaultCommissionRate: Number(s.default_commission_rate ?? 8),
          heroTitleLine1: s.hero_title_line_1,
          heroTitleLine2: s.hero_title_line_2,
          heroSubtitle: s.hero_subtitle,
          supportPhone: s.support_phone,
          supportEmail: s.support_email,
          stageDefaultMode:
            (s.stage_default_mode as LiveStageMode) || "spotlight",
          escrowHoldDays: Number(s.escrow_hold_days ?? 7),
          returnCommissionShare: Number(s.return_commission_share ?? 50),
        });
      }

      if (!zonesRes.error && zonesRes.data) {
        setShippingZones(
          zonesRes.data.map((z: Record<string, unknown>) => ({
            id: String(z.id),
            district: String(z.district),
            zoneGroup: String(z.zone_group || "Outstation"),
            baseFee: Number(z.base_fee ?? 450),
            extraPerKg: Number(z.extra_per_kg ?? 150),
            eta: String(z.eta || "2–3 Days"),
            active: z.active !== false,
            sortOrder: Number(z.sort_order ?? 50),
          }))
        );
      }

      if (categoriesRes.data) {
        setCategories(
          categoriesRes.data.map((c: Record<string, unknown>) => ({
            id: String(c.id),
            name: String(c.name),
            slug: String(c.slug),
            icon: String(c.icon || "Package"),
            description: String(c.description || ""),
            commissionRate: Number(c.commission_rate ?? 8),
            featured: Boolean(c.featured),
          }))
        );
      }

      if (vendorsRes.data) setVendors(vendorsRes.data.map(mapVendor));
      if (productsRes.data) setProducts(productsRes.data.map(mapProduct));

      if (reviewsRes.data) {
        setReviews(
          reviewsRes.data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            productId: String(r.product_id),
            customerId: r.customer_id ? String(r.customer_id) : null,
            customerName: String(r.customer_name),
            rating: Number(r.rating ?? 5),
            comment: String(r.comment),
            verifiedPurchase: Boolean(r.verified_purchase),
            createdAt: String(r.created_at || "").slice(0, 10),
          }))
        );
      }

      if (!ordersRes.error && ordersRes.data) {
        setOrders(ordersRes.data.map(mapOrder));
      } else {
        setOrders([]);
      }

      if (payoutsRes.data) {
        setPayouts(
          payoutsRes.data.map((p: Record<string, unknown>) => ({
            id: String(p.id),
            vendorId: String(p.vendor_id),
            vendorName: String(p.vendor_name || "Vendor"),
            amount: Number(p.amount ?? 0),
            bankName: String(p.bank_name),
            accountNumber: String(p.account_number),
            accountHolder: String(p.account_holder),
            status: p.status as PayoutStatus,
            referenceNo: p.reference_no ? String(p.reference_no) : null,
            requestedAt: String(p.requested_at || "").slice(0, 10),
            paidAt: p.paid_at ? String(p.paid_at).slice(0, 10) : null,
          }))
        );
      }

      if (cartRes.data) {
        setCart(
          cartRes.data.map((ci: Record<string, unknown>) => ({
            id: String(ci.id),
            productId: String(ci.product_id),
            vendorId: String(ci.vendor_id),
            quantity: Number(ci.quantity ?? 1),
            selectedVariant: String(ci.variant_label || "Standard"),
          }))
        );
      } else {
        setCart([]);
      }

      if (wishlistRes.data) {
        setWishlist(
          wishlistRes.data.map((w: Record<string, unknown>) =>
            String(w.product_id)
          )
        );
      } else {
        setWishlist([]);
      }

      if (followsRes.data) {
        setFollowedVendorIds(
          followsRes.data.map((f: Record<string, unknown>) =>
            String(f.vendor_id)
          )
        );
      } else {
        setFollowedVendorIds([]);
      }

      if (returnsRes.data) {
        setReturnRequests(
          returnsRes.data.map((rr: Record<string, unknown>) => ({
            id: String(rr.id),
            orderId: String(rr.order_id),
            orderItemId: String(rr.order_item_id),
            orderNumber: String(rr.order_number),
            customerId: String(rr.customer_id),
            vendorId: String(rr.vendor_id),
            productTitle: String(rr.product_title),
            productImage: resolveMediaUrl(String(rr.product_image || "")),
            amount: Number(rr.amount ?? 0),
            quantity: Number(rr.quantity ?? 1),
            requestType: rr.request_type as ReturnRequest["requestType"],
            reason: String(rr.reason),
            status: rr.status as ReturnRequestStatus,
            stockCondition:
              (rr.stock_condition as ReturnStockCondition) || "pending",
            restocked: Boolean(rr.restocked),
            inspectedAt: rr.inspected_at ? String(rr.inspected_at) : null,
            inspectionNotes: rr.inspection_notes
              ? String(rr.inspection_notes)
              : "",
            actorRole: rr.actor_role ? String(rr.actor_role) : null,
            actorName: rr.actor_name ? String(rr.actor_name) : null,
            refundReference: rr.refund_reference
              ? String(rr.refund_reference)
              : null,
            refundedAt: rr.refunded_at ? String(rr.refunded_at) : null,
            returnCommissionRate: Number(rr.return_commission_rate ?? 0),
            returnCommissionAmount: Number(rr.return_commission_amount ?? 0),
            createdAt: String(rr.created_at || "").slice(0, 10),
          }))
        );
      } else {
        setReturnRequests([]);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const user = await loadCurrentUser();
      if (!mounted) return;
      await refreshData(user?.id ?? null);
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Never wipe user state on background token refresh or initial duplicate events
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") {
        return;
      }
      if (event === "SIGNED_OUT") {
        setCurrentUser(null);
        setCart([]);
        setWishlist([]);
        setFollowedVendorIds([]);
        setOrders([]);
        setReturnRequests([]);
        setAuthLoading(false);
        return;
      }
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        if (session?.user) {
          void loadCurrentUser(session.user).then((u) => {
            if (mounted) void refreshData(u?.id ?? null);
          });
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, loadCurrentUser, refreshData]);

  const getVendorById = (id: string) => vendors.find((v) => v.id === id);
  const getProductById = (id: string) => products.find((p) => p.id === id);

  const refreshAuditLogs = useCallback(async () => {
    const { data, error } = await supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (!error && data) {
      setAuditLogs(
        data.map((a: Record<string, unknown>) => ({
          id: String(a.id),
          action: String(a.action),
          actorId: a.actor_id ? String(a.actor_id) : null,
          actorName: String(a.actor_name || "User"),
          actorEmail: String(a.actor_email || ""),
          actorRole: (a.actor_role as AuditLogEntry["actorRole"]) || "system",
          entityType: String(a.entity_type || ""),
          entityId: String(a.entity_id || ""),
          orderNumber: a.order_number ? String(a.order_number) : null,
          vendorId: a.vendor_id ? String(a.vendor_id) : null,
          vendorName: a.vendor_name ? String(a.vendor_name) : null,
          summary: String(a.summary || ""),
          reason: String(a.reason || ""),
          createdAt: String(a.created_at || ""),
        }))
      );
    }
  }, [supabase]);

  const recordAudit = useCallback(
    async (entry: {
      action: string;
      entityType: string;
      entityId: string;
      orderNumber?: string | null;
      vendorId?: string | null;
      vendorName?: string | null;
      summary: string;
      reason?: string;
    }) => {
      if (!currentUser) return;
      const { error } = await supabase.from("audit_logs").insert({
        action: entry.action,
        actor_id: currentUser.id,
        actor_name: currentUser.name,
        actor_email: currentUser.email,
        actor_role: currentUser.role,
        entity_type: entry.entityType,
        entity_id: entry.entityId,
        order_number: entry.orderNumber || null,
        vendor_id: entry.vendorId || null,
        vendor_name: entry.vendorName || null,
        summary: entry.summary,
        reason: entry.reason || "",
      });
      if (!error && currentUser.role === "admin") {
        void refreshAuditLogs();
      }
    },
    [supabase, currentUser, refreshAuditLogs]
  );

  const refreshFinancialLedger = useCallback(async () => {
    const { data, error } = await supabase
      .from("financial_ledger")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);
    if (!error && data) {
      setFinancialLedger(
        data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          entryType:
            (row.entry_type as FinancialLedgerEntry["entryType"]) ||
            "payment_verified",
          orderId: row.order_id ? String(row.order_id) : null,
          orderItemId: row.order_item_id ? String(row.order_item_id) : null,
          orderNumber: row.order_number ? String(row.order_number) : null,
          vendorId: row.vendor_id ? String(row.vendor_id) : null,
          vendorName: row.vendor_name ? String(row.vendor_name) : null,
          productId: row.product_id ? String(row.product_id) : null,
          productTitle: row.product_title ? String(row.product_title) : null,
          paymentMethod: row.payment_method
            ? (String(row.payment_method) as PaymentMethod)
            : null,
          grossAmount: Number(row.gross_amount ?? 0),
          commissionAmount: Number(row.commission_amount ?? 0),
          returnCommissionAmount: Number(row.return_commission_amount ?? 0),
          sellerNetAmount: Number(row.seller_net_amount ?? 0),
          referenceNo: row.reference_no ? String(row.reference_no) : "",
          notes: row.notes ? String(row.notes) : "",
          actorName: row.actor_name ? String(row.actor_name) : "System",
          createdAt: String(row.created_at || ""),
        }))
      );
    }
  }, [supabase]);

  useEffect(() => {
    if (currentUser?.role === "admin" || currentUser?.role === "vendor") {
      void refreshFinancialLedger();
    } else {
      setFinancialLedger([]);
    }
  }, [currentUser?.role, refreshFinancialLedger]);

  useEffect(() => {
    if (currentUser?.role === "admin") {
      void refreshAuditLogs();
    } else {
      setAuditLogs([]);
    }
  }, [currentUser?.role, refreshAuditLogs]);

  // ================= REVERSE MARKETPLACE: LIVE BUYER REQUESTS =================
  const refreshBuyerRequests = useCallback(async () => {
    const { data, error } = await supabase
      .from("buyer_requests")
      .select("*, buyer_request_offers(*)")
      .order("created_at", { ascending: false })
      .limit(100);

    if (!error && data) {
      setBuyerRequests(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data.map((row: any): BuyerRequest => {
          const rawOffers = Array.isArray(row.buyer_request_offers)
            ? row.buyer_request_offers
            : [];
          const mappedOffers: BuyerRequestOffer[] = rawOffers
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .map((of: any) => ({
              id: String(of.id),
              requestId: String(of.request_id),
              vendorId: String(of.vendor_id),
              vendorName: String(of.vendor_name || "Seller"),
              vendorSlug: String(of.vendor_slug || ""),
              vendorVerified: Boolean(of.vendor_verified),
              offerPrice: Number(of.offer_price ?? 0),
              deliveryEta: String(of.delivery_eta || "1–3 Days"),
              productId: of.product_id ? String(of.product_id) : null,
              message: String(of.message || ""),
              status: (of.status as BuyerOfferStatus) || "pending",
              createdAt: String(of.created_at || "").slice(0, 10),
            }))
            .sort(
              (a: BuyerRequestOffer, b: BuyerRequestOffer) =>
                a.offerPrice - b.offerPrice
            );

          return {
            id: String(row.id),
            customerId: String(row.customer_id),
            customerName: String(row.customer_name || "Buyer"),
            title: String(row.title || ""),
            description: String(row.description || ""),
            categorySlug: String(row.category_slug || "electronics"),
            budgetMax: Number(row.budget_max ?? 0),
            district: String(row.district || "Colombo"),
            referenceImageR2Key: row.reference_image_r2_key || null,
            referenceImageUrl: row.reference_image_r2_key
              ? resolveMediaUrl(String(row.reference_image_r2_key))
              : null,
            status: (row.status as BuyerRequestStatus) || "open",
            acceptedOfferId: row.accepted_offer_id
              ? String(row.accepted_offer_id)
              : null,
            offersCount: Number(row.offers_count ?? mappedOffers.length),
            offers: mappedOffers,
            createdAt: String(row.created_at || "").slice(0, 10),
          };
        })
      );
    }
  }, [supabase]);

  useEffect(() => {
    void refreshBuyerRequests();
  }, [refreshBuyerRequests]);

  const createBuyerRequest = async (input: {
    title: string;
    description: string;
    categorySlug: string;
    budgetMax: number;
    district: string;
    referenceImageFile?: File | null;
  }): Promise<boolean> => {
    if (!requireSignedIn("post a buyer request")) return false;
    if (!currentUser) return false;

    const reqId = crypto.randomUUID();
    let imageKey: string | null = null;
    if (input.referenceImageFile) {
      try {
        const uploaded = await uploadFileToR2(
          input.referenceImageFile,
          "requests",
          reqId
        );
        imageKey = uploaded.key;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Reference image upload failed",
          "warning"
        );
        return false;
      }
    }

    const { error } = await supabase.from("buyer_requests").insert({
      id: reqId,
      customer_id: currentUser.id,
      customer_name: currentUser.name,
      title: input.title.trim(),
      description: input.description.trim(),
      category_slug: input.categorySlug,
      budget_max: input.budgetMax,
      district: input.district,
      reference_image_r2_key: imageKey,
      status: "open",
    });

    if (error) {
      notify(`Could not post request: ${error.message}`, "warning");
      return false;
    }

    await refreshBuyerRequests();
    notify(
      "Buyer Request published live! Verified sellers can now send you offers.",
      "success"
    );
    return true;
  };

  const submitBuyerOffer = async (input: {
    requestId: string;
    vendorId: string;
    offerPrice: number;
    deliveryEta: string;
    productId?: string | null;
    message: string;
  }): Promise<boolean> => {
    if (!currentUser) return false;
    const vendor = vendors.find((v) => v.id === input.vendorId);
    if (!vendor) return false;

    const { error } = await supabase.from("buyer_request_offers").upsert(
      {
        request_id: input.requestId,
        vendor_id: vendor.id,
        vendor_name: vendor.storeName,
        vendor_slug: vendor.slug,
        vendor_verified: vendor.verified,
        offer_price: input.offerPrice,
        delivery_eta: input.deliveryEta.trim() || "1–3 Days",
        product_id: input.productId || null,
        message: input.message.trim(),
        status: "pending",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "request_id,vendor_id" }
    );

    if (error) {
      notify(`Could not submit offer: ${error.message}`, "warning");
      return false;
    }

    await refreshBuyerRequests();
    notify(`Offer submitted to buyer from ${vendor.storeName}!`, "success");
    return true;
  };

  const acceptBuyerOffer = async (
    requestId: string,
    offerId: string
  ): Promise<boolean> => {
    if (!currentUser) return false;
    const { error } = await supabase.rpc("accept_buyer_request_offer", {
      target_offer_id: offerId,
    });

    if (error) {
      notify(error.message, "warning");
      return false;
    }

    setBuyerRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: "fulfilled",
              acceptedOfferId: offerId,
              offers: r.offers.map((o) => ({
                ...o,
                status: o.id === offerId ? "accepted" : "declined",
              })),
            }
          : r
      )
    );
    notify("Offer accepted! You can now chat with the store to finalize.", "success");
    return true;
  };

  const closeBuyerRequest = async (requestId: string) => {
    const { error } = await supabase
      .from("buyer_requests")
      .update({ status: "closed", updated_at: new Date().toISOString() })
      .eq("id", requestId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    setBuyerRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: "closed" } : r))
    );
    notify("Buyer request closed.", "info");
  };

  const deleteBuyerRequest = async (requestId: string) => {
    const target = buyerRequests.find((r) => r.id === requestId);
    const { error } = await supabase
      .from("buyer_requests")
      .delete()
      .eq("id", requestId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    if (target?.referenceImageR2Key) {
      await deleteFilesFromR2({ keys: [target.referenceImageR2Key] });
    }
    setBuyerRequests((prev) => prev.filter((r) => r.id !== requestId));
    notify("Buyer request removed.", "info");
  };

  // Sync live unread chat message counts & real-time incoming alerts
  const refreshUnreadChats = useCallback(
    async (userId: string) => {
      const [convsRes, msgsRes] = await Promise.all([
        supabase
          .from("conversations")
          .select("id, conversation_type, customer_id, vendor_id"),
        supabase
          .from("messages")
          .select("id, conversation_id, sender_id")
          .neq("sender_id", userId)
          .is("read_at", null),
      ]);

      if (!convsRes.error && convsRes.data) {
        setChatConvsMeta(
          convsRes.data.map((c: Record<string, unknown>) => ({
            id: String(c.id),
            conversationType: String(c.conversation_type || "vendor_chat"),
            customerId: String(c.customer_id || ""),
            vendorId: c.vendor_id ? String(c.vendor_id) : null,
          }))
        );
      }

      if (!msgsRes.error && msgsRes.data) {
        setUnreadMsgs(
          msgsRes.data.map((m: Record<string, unknown>) => ({
            id: String(m.id),
            conversationId: String(m.conversation_id),
            senderId: String(m.sender_id),
          }))
        );
      }
    },
    [supabase]
  );

  useEffect(() => {
    if (!currentUser?.id) {
      setChatConvsMeta([]);
      setUnreadMsgs([]);
      return;
    }

    const uid = currentUser.id;
    void refreshUnreadChats(uid);

    const channel = supabase
      .channel(`shodepso-global-unread-${uid}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const msgId = String(row.id || "");
          const convId = String(row.conversation_id || "");
          const senderId = String(row.sender_id || "");
          if (!msgId || !convId || senderId === uid) return;

          setUnreadMsgs((prev) =>
            prev.some((m) => m.id === msgId)
              ? prev
              : [...prev, { id: msgId, conversationId: convId, senderId }]
          );

          setChatConvsMeta((prev) => {
            if (!prev.some((c) => c.id === convId)) {
              void refreshUnreadChats(uid);
            }
            return prev;
          });

          const senderName = String(row.sender_name || "New Message");
          const rawBody = String(row.body || "");
          const snippet = rawBody.startsWith("[[PRODUCT_CARD:")
            ? "Shared a product card"
            : rawBody.slice(0, 60);
          notify(`New message from ${senderName}: "${snippet}"`, "info");
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages" },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const msgId = String(row.id || "");
          if (msgId && row.read_at) {
            setUnreadMsgs((prev) => prev.filter((m) => m.id !== msgId));
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "conversations" },
        () => {
          void refreshUnreadChats(uid);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, currentUser?.id, refreshUnreadChats, notify]);

  const unreadByConversation = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of unreadMsgs) {
      counts[m.conversationId] = (counts[m.conversationId] || 0) + 1;
    }
    return counts;
  }, [unreadMsgs]);

  const customerUnreadCount = useMemo(() => {
    if (!currentUser) return 0;
    const customerConvIds = new Set(
      chatConvsMeta
        .filter(
          (c) =>
            c.conversationType !== "admin_vendor_chat" &&
            c.customerId === currentUser.id
        )
        .map((c) => c.id)
    );
    return unreadMsgs.filter((m) => customerConvIds.has(m.conversationId))
      .length;
  }, [chatConvsMeta, unreadMsgs, currentUser]);

  const getVendorUnreadCount = useCallback(
    (vendorId: string) => {
      if (!vendorId) return 0;
      const vendorConvIds = new Set(
        chatConvsMeta
          .filter(
            (c) =>
              (c.conversationType === "vendor_chat" ||
                c.conversationType === "admin_vendor_chat") &&
              c.vendorId === vendorId
          )
          .map((c) => c.id)
      );
      return unreadMsgs.filter((m) => vendorConvIds.has(m.conversationId))
        .length;
    },
    [chatConvsMeta, unreadMsgs]
  );

  const adminUnreadCount = useMemo(() => {
    const adminConvIds = new Set(
      chatConvsMeta
        .filter(
          (c) =>
            c.conversationType === "admin_complaint" ||
            c.conversationType === "admin_vendor_chat"
        )
        .map((c) => c.id)
    );
    return unreadMsgs.filter((m) => adminConvIds.has(m.conversationId)).length;
  }, [chatConvsMeta, unreadMsgs]);

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      if (!currentUser || !conversationId) return;
      // Optimistically clear local unread count immediately
      setUnreadMsgs((prev) =>
        prev.filter((m) => m.conversationId !== conversationId)
      );

      // Call fast atomic RPC (fallback to direct update if RPC not yet installed)
      const { error } = await supabase.rpc("mark_conversation_read", {
        target_conv_id: conversationId,
      });
      if (error) {
        await supabase
          .from("messages")
          .update({ read_at: new Date().toISOString() })
          .eq("conversation_id", conversationId)
          .neq("sender_id", currentUser.id)
          .is("read_at", null);
      }
    },
    [supabase, currentUser]
  );

  // Check if the signed-in user actually purchased this product (non-cancelled)
  const hasPurchasedProduct = useCallback(
    (productId: string) => {
      if (!currentUser) return false;
      return orders.some(
        (order) =>
          (order.customerId === currentUser.id ||
            order.customerEmail.toLowerCase() ===
              currentUser.email.toLowerCase()) &&
          order.items.some(
            (item) =>
              item.productId === productId && item.status !== "cancelled"
          )
      );
    },
    [currentUser, orders]
  );

  const hasReviewedProduct = useCallback(
    (productId: string) => {
      if (!currentUser) return false;
      return reviews.some(
        (r) => r.productId === productId && r.customerId === currentUser.id
      );
    },
    [currentUser, reviews]
  );

  // Strict 7-Day Post-Delivery Return Window helper
  const getReturnDaysLeft = useCallback((item: OrderItem): number => {
    if (item.status !== "delivered") return 0;
    const baseTs = item.deliveredAt || item.updatedAt;
    if (!baseTs) return 7;
    const elapsedMs = Date.now() - new Date(baseTs).getTime();
    const remainingMs = 7 * 24 * 60 * 60 * 1000 - elapsedMs;
    if (remainingMs <= 0) return 0;
    return Math.min(7, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce((acc, item) => {
        const product = products.find((p) => p.id === item.productId);
        return acc + (product ? product.price * item.quantity : 0);
      }, 0),
    [cart, products]
  );

  const requireSignedIn = useCallback(
    (actionLabel: string): boolean => {
      if (!currentUser) {
        notify(`Please sign in to ${actionLabel}.`, "warning");
        router.push("/auth");
        return false;
      }
      return true;
    },
    [currentUser, notify, router]
  );

  // ================= REAL SUPABASE AUTH & PROFILE =================
  const signUp = async (input: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
  }) => {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          full_name: input.fullName.trim(),
          phone: input.phone.trim(),
          role: "customer",
        },
      },
    });

    if (error) {
      notify(error.message, "warning");
      return { ok: false, message: error.message };
    }

    if (data.session) {
      await loadCurrentUser();
      await refreshData();
      notify(`Welcome to SHODEPSO, ${input.fullName}!`, "success");
      return { ok: true };
    }

    notify(
      "Account created! Check your email inbox to confirm your account.",
      "info"
    );
    return {
      ok: true,
      message: "Check your email inbox to confirm your account before signing in.",
    };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      notify(error.message, "warning");
      return { ok: false, message: error.message };
    }
    const profile = await loadCurrentUser();
    await refreshData();
    notify(`Signed in as ${profile?.name || email}`, "success");
    return { ok: true, role: profile?.role };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setCart([]);
    setWishlist([]);
    setFollowedVendorIds([]);
    setOrders([]);
    setReturnRequests([]);
    setCartOpen(false);
    await refreshData();
    notify("Signed out successfully", "info");
  };

  const updateAccountProfile = async (input: {
    name: string;
    phone: string;
    city: string;
    defaultAddress?: SavedAddress;
  }): Promise<boolean> => {
    if (!currentUser) return false;
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: input.name.trim(),
        phone: input.phone.trim(),
        city: input.city.trim(),
        default_address: input.defaultAddress || {},
      })
      .eq("id", currentUser.id);

    if (error) {
      notify(error.message, "warning");
      return false;
    }
    await loadCurrentUser();
    notify("Account details & delivery address saved!", "success");
    return true;
  };

  // ================= 100% LIVE DB CART, WISHLIST, FOLLOWS =================
  const addToCart = async (
    productId: string,
    selectedVariant?: string,
    quantity = 1
  ): Promise<boolean> => {
    if (!requireSignedIn("add items to your cart")) return false;
    const product = products.find((p) => p.id === productId);
    if (!product || !currentUser) return false;

    const variantLabel =
      selectedVariant ||
      product.variants
        .map((v) => v.options[0])
        .filter(Boolean)
        .join(" / ") ||
      "Standard";

    const existing = cart.find(
      (i) => i.productId === productId && i.selectedVariant === variantLabel
    );
    const nextQty = Math.min(
      Math.max(1, product.stock),
      (existing?.quantity || 0) + quantity
    );

    const { data: upserted, error } = await supabase
      .from("cart_items")
      .upsert(
        {
          user_id: currentUser.id,
          product_id: productId,
          vendor_id: product.vendorId,
          variant_label: variantLabel,
          quantity: nextQty,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,product_id,variant_label" }
      )
      .select("id")
      .single();

    if (error) {
      notify(`Could not update cart: ${error.message}`, "warning");
      return false;
    }

    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === productId && i.selectedVariant === variantLabel
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: nextQty } : item
        );
      }
      return [
        ...prev,
        {
          id: upserted?.id || `${productId}-${variantLabel}`,
          productId,
          vendorId: product.vendorId,
          quantity: nextQty,
          selectedVariant: variantLabel,
        },
      ];
    });
    notify(`Added "${product.title}" to your cart`, "success");
    return true;
  };

  const removeFromCart = async (productId: string, selectedVariant: string) => {
    if (!currentUser) return;
    setCart((prev) =>
      prev.filter(
        (i) => !(i.productId === productId && i.selectedVariant === selectedVariant)
      )
    );
    await supabase
      .from("cart_items")
      .delete()
      .eq("user_id", currentUser.id)
      .eq("product_id", productId)
      .eq("variant_label", selectedVariant);
  };

  const updateCartQty = async (
    productId: string,
    selectedVariant: string,
    quantity: number
  ) => {
    if (!currentUser) return;
    if (quantity <= 0) {
      await removeFromCart(productId, selectedVariant);
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.selectedVariant === selectedVariant
          ? { ...i, quantity }
          : i
      )
    );
    await supabase
      .from("cart_items")
      .update({ quantity, updated_at: new Date().toISOString() })
      .eq("user_id", currentUser.id)
      .eq("product_id", productId)
      .eq("variant_label", selectedVariant);
  };

  const clearCart = async () => {
    if (!currentUser) {
      setCart([]);
      return;
    }
    await supabase.from("cart_items").delete().eq("user_id", currentUser.id);
    setCart([]);
  };

  const toggleWishlist = async (productId: string) => {
    if (!requireSignedIn("save items to your wishlist")) return;
    if (!currentUser) return;

    const exists = wishlist.includes(productId);
    if (exists) {
      const { error } = await supabase
        .from("wishlists")
        .delete()
        .eq("user_id", currentUser.id)
        .eq("product_id", productId);
      if (error) {
        notify(error.message, "warning");
        return;
      }
      setWishlist((prev) => prev.filter((id) => id !== productId));
      notify("Removed from wishlist", "info");
    } else {
      const { error } = await supabase.from("wishlists").insert({
        user_id: currentUser.id,
        product_id: productId,
      });
      if (error) {
        notify(error.message, "warning");
        return;
      }
      setWishlist((prev) => [...prev, productId]);
      notify("Saved to your wishlist!", "success");
    }
  };

  const toggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 3) {
        notify("You can compare up to 3 products side-by-side.", "warning");
        return prev;
      }
      notify("Added to side-by-side Compare Tray", "info");
      return [...prev, productId];
    });
  };

  const clearCompare = () => setCompareIds([]);

  const toggleFollowVendor = async (vendorId: string) => {
    if (!requireSignedIn("follow verified stores")) return;
    if (!currentUser) return;

    const isFollowing = followedVendorIds.includes(vendorId);
    if (isFollowing) {
      const { error } = await supabase
        .from("followed_stores")
        .delete()
        .eq("user_id", currentUser.id)
        .eq("vendor_id", vendorId);
      if (error) {
        notify(error.message, "warning");
        return;
      }
      setFollowedVendorIds((prev) => prev.filter((id) => id !== vendorId));
      setVendors((prev) =>
        prev.map((v) =>
          v.id === vendorId
            ? { ...v, followers: Math.max(0, v.followers - 1) }
            : v
        )
      );
      notify("Unfollowed store", "info");
    } else {
      const { error } = await supabase.from("followed_stores").insert({
        user_id: currentUser.id,
        vendor_id: vendorId,
      });
      if (error) {
        notify(error.message, "warning");
        return;
      }
      setFollowedVendorIds((prev) => [...prev, vendorId]);
      setVendors((prev) =>
        prev.map((v) =>
          v.id === vendorId ? { ...v, followers: v.followers + 1 } : v
        )
      );
      notify("Following verified store!", "success");
    }
  };

  // ================= LIVE ORDERS + R2 BANK SLIP + RESEND EMAIL =================
  const placeOrder = async (input: PlaceOrderInput): Promise<Order | null> => {
    if (!requireSignedIn("complete checkout")) return null;

    const {
      data: { user: liveAuthUser },
    } = await supabase.auth.getUser();
    if (!liveAuthUser) {
      notify("Please sign in to place an order.", "warning");
      router.push("/auth");
      return null;
    }

    if (input.paymentMethod === "card") {
      notify(
        "Card / PayHere online payments are coming soon. Please choose Cash on Delivery or Bank Transfer.",
        "warning"
      );
      return null;
    }

    if (input.paymentMethod === "bank_transfer" && !input.bankSlipFile) {
      notify(
        "Please upload your Bank Transfer receipt slip before placing your order.",
        "warning"
      );
      return null;
    }

    const orderId = crypto.randomUUID();
    const orderNumber = `SHD-${new Date().getFullYear()}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;

    let bankSlipKey: string | null = null;
    if (input.paymentMethod === "bank_transfer" && input.bankSlipFile) {
      try {
        const uploaded = await uploadFileToR2(
          input.bankSlipFile,
          "bank-slips",
          orderId
        );
        bankSlipKey = uploaded.key;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Bank slip upload failed",
          "warning"
        );
        return null;
      }
    }

    const itemRows = cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        const vendor = vendors.find((v) => v.id === product.vendorId);
        const rate = vendor?.commissionRate ?? settings.defaultCommissionRate;
        const lineTotal = product.price * item.quantity;
        const commissionAmount = Math.round((lineTotal * rate) / 100);
        return {
          order_id: orderId,
          vendor_id: product.vendorId,
          product_id: product.id,
          product_title: product.title,
          product_image: product.imageKeys[0] || product.images[0] || "",
          variant_label: item.selectedVariant,
          quantity: item.quantity,
          unit_price: product.price,
          commission_rate: rate,
          commission_amount: commissionAmount,
          vendor_earning: lineTotal - commissionAmount,
          status: "pending",
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (itemRows.length === 0) return null;

    // Live stock pre-check before submitting order (also enforced atomically by DB trigger)
    for (const row of itemRows) {
      const prod = products.find((p) => p.id === row.product_id);
      if (prod && row.quantity > prod.stock) {
        notify(
          `Only ${prod.stock} unit(s) left in stock for "${prod.title}". Please adjust cart quantity.`,
          "warning"
        );
        return null;
      }
    }

    const subtotal = itemRows.reduce(
      (s, i) => s + i.unit_price * i.quantity,
      0
    );
    const total = subtotal + input.shippingFee;

    const paymentStatus =
      input.paymentMethod === "bank_transfer"
        ? "awaiting_verification"
        : "pending";

    const { error: orderErr } = await supabase.from("orders").insert({
      id: orderId,
      order_number: orderNumber,
      customer_id: liveAuthUser.id,
      customer_name: input.customerName,
      customer_email: input.customerEmail,
      customer_phone: input.customerPhone,
      shipping_address: {
        street: input.street,
        city: input.city,
        district: input.district,
        postalCode: input.postalCode,
      },
      payment_method: input.paymentMethod,
      payment_status: paymentStatus,
      bank_slip_r2_key: bankSlipKey,
      subtotal,
      shipping_fee: input.shippingFee,
      total,
    });

    if (orderErr) {
      notify(`Order failed: ${orderErr.message}`, "warning");
      return null;
    }

    const { error: itemsErr } = await supabase
      .from("order_items")
      .insert(itemRows);

    if (itemsErr) {
      // Clean up parent order header if stock trigger rejected the insert
      await supabase.from("orders").delete().eq("id", orderId);
      notify(`Order could not be placed: ${itemsErr.message}`, "warning");
      return null;
    }

    // Immediately reflect deducted stock & incremented sold_count locally too
    setProducts((prev) =>
      prev.map((p) => {
        const boughtQty = itemRows
          .filter((r) => r.product_id === p.id)
          .reduce((s, r) => s + r.quantity, 0);
        if (boughtQty <= 0) return p;
        return {
          ...p,
          stock: Math.max(0, p.stock - boughtQty),
          soldCount: p.soldCount + boughtQty,
        };
      })
    );

    await clearCart();
    await refreshData();
    notify(`Order ${orderNumber} placed successfully!`, "success");

    void fetch("/api/emails/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "order_placed",
        to: input.customerEmail,
        customerName: input.customerName,
        orderNumber,
        subtotal,
        shippingFee: input.shippingFee,
        total,
        paymentMethod: input.paymentMethod,
        shippingAddress: {
          street: input.street,
          city: input.city,
          district: input.district,
        },
        items: itemRows.map((r) => ({
          productTitle: r.product_title,
          variantLabel: r.variant_label,
          quantity: r.quantity,
          unitPrice: r.unit_price,
        })),
      }),
    }).catch(() => {});

    return {
      id: orderId,
      orderNumber,
      customerId: liveAuthUser.id,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      shippingAddress: {
        street: input.street,
        city: input.city,
        district: input.district,
        postalCode: input.postalCode,
      },
      paymentMethod: input.paymentMethod,
      paymentStatus,
      bankSlipR2Key: bankSlipKey,
      bankSlipUrl: bankSlipKey ? resolveMediaUrl(bankSlipKey) : null,
      subtotal,
      shippingFee: input.shippingFee,
      total,
      createdAt: new Date().toISOString(),
      items: itemRows.map((r, idx) => ({
        id: `${orderId}-${idx}`,
        productId: r.product_id,
        vendorId: r.vendor_id,
        productTitle: r.product_title,
        productImage: resolveMediaUrl(r.product_image),
        variantLabel: r.variant_label,
        quantity: r.quantity,
        unitPrice: r.unit_price,
        commissionRate: r.commission_rate,
        commissionAmount: r.commission_amount,
        vendorEarning: r.vendor_earning,
        status: "pending",
      })),
    };
  };

  // ================= VERIFIED-PURCHASE-ONLY REVIEWS (FAST) =================
  const addReview = async (
    productId: string,
    rating: number,
    comment: string
  ): Promise<boolean> => {
    if (!requireSignedIn("write a verified product review")) return false;
    if (!currentUser) return false;

    if (!hasPurchasedProduct(productId)) {
      notify(
        "Only verified buyers who purchased this product can write a review.",
        "warning"
      );
      return false;
    }

    const { data: inserted, error } = await supabase
      .from("reviews")
      .insert({
        product_id: productId,
        customer_id: currentUser.id,
        customer_name: currentUser.name,
        rating,
        comment: comment.trim(),
        verified_purchase: true,
      })
      .select("*")
      .single();

    if (error || !inserted) {
      notify(
        error?.code === "23505"
          ? "You have already submitted a review for this product."
          : `Could not post review: ${error?.message || "Unknown error"}`,
        "warning"
      );
      return false;
    }

    const newReview: ProductReview = {
      id: String(inserted.id),
      productId: String(inserted.product_id),
      customerId: inserted.customer_id ? String(inserted.customer_id) : null,
      customerName: String(inserted.customer_name),
      rating: Number(inserted.rating ?? rating),
      comment: String(inserted.comment),
      verifiedPurchase: Boolean(inserted.verified_purchase),
      createdAt: String(inserted.created_at || new Date().toISOString()).slice(
        0,
        10
      ),
    };

    const nextReviews = [newReview, ...reviews];
    setReviews(nextReviews);

    // Immediately recalculate product rating & count locally
    const prodReviews = nextReviews.filter((r) => r.productId === productId);
    const avg =
      prodReviews.reduce((s, r) => s + r.rating, 0) /
      Math.max(1, prodReviews.length);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              rating: Math.round(avg * 10) / 10,
              reviewCount: prodReviews.length,
            }
          : p
      )
    );

    notify("Verified buyer review published!", "success");
    return true;
  };

  const deleteReview = async (reviewId: string) => {
    if (!currentUser) return;
    const target = reviews.find((r) => r.id === reviewId);
    const { error } = await supabase.from("reviews").delete().eq("id", reviewId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    const nextReviews = reviews.filter((r) => r.id !== reviewId);
    setReviews(nextReviews);
    if (target) {
      const prodReviews = nextReviews.filter(
        (r) => r.productId === target.productId
      );
      const avg =
        prodReviews.length > 0
          ? prodReviews.reduce((s, r) => s + r.rating, 0) / prodReviews.length
          : 5;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === target.productId
            ? {
                ...p,
                rating: Math.round(avg * 10) / 10,
                reviewCount: prodReviews.length,
              }
            : p
        )
      );
    }
    notify("Review deleted", "info");
  };

  // ================= RETURNS, CANCELLATIONS & EMAILS (FAST) =================
  const cancelOrderItem = async (
    itemId: string,
    reason: string
  ): Promise<boolean> => {
    if (!currentUser) return false;

    const parentOrder = orders.find((o) =>
      o.items.some((i) => i.id === itemId)
    );
    const targetItem = parentOrder?.items.find((i) => i.id === itemId);

    if (targetItem && targetItem.status !== "pending") {
      notify(
        "Order is already confirmed by the seller. Please message the store to request an emergency cancellation.",
        "warning"
      );
      return false;
    }

    const cleanReason = reason.trim() || "Cancelled by customer before confirmation";
    const { error } = await supabase.rpc("cancel_customer_order_item", {
      target_item_id: itemId,
      cancel_reason: cleanReason,
    });

    if (error) {
      notify(error.message, "warning");
      return false;
    }

    // Immediate local UI update (no slow 11-table refetch!)
    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) => ({
        ...o,
        items: o.items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                status: "cancelled",
                cancelledByRole: "customer",
                cancelledByName: currentUser.name,
                updatedAt: nowIso,
              }
            : i
        ),
      }))
    );

    if (parentOrder && targetItem) {
      if (targetItem.productId) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === targetItem.productId
              ? {
                  ...p,
                  stock: p.stock + targetItem.quantity,
                  soldCount: Math.max(0, p.soldCount - targetItem.quantity),
                }
              : p
          )
        );
      }
      setReturnRequests((prev) => [
        {
          id: `cancel-${itemId}`,
          orderId: parentOrder.id,
          orderItemId: targetItem.id,
          orderNumber: parentOrder.orderNumber,
          customerId: currentUser.id,
          vendorId: targetItem.vendorId,
          productTitle: targetItem.productTitle,
          productImage: targetItem.productImage,
          amount: targetItem.unitPrice * targetItem.quantity,
          quantity: targetItem.quantity,
          requestType: "cancellation",
          reason: cleanReason,
          status: "approved",
          stockCondition: "good",
          restocked: true,
          actorRole: "customer",
          actorName: currentUser.name,
          createdAt: nowIso.slice(0, 10),
        },
        ...prev.filter(
          (r) => !(r.orderItemId === itemId && r.requestType === "cancellation")
        ),
      ]);

      // Send Order Cancelled Email to customer (non-blocking for fast UI)
      void fetch("/api/emails/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "order_cancelled",
          to: parentOrder.customerEmail,
          customerName: parentOrder.customerName,
          orderNumber: parentOrder.orderNumber,
          updatedProductTitle: targetItem.productTitle,
          cancelReason: cleanReason,
          cancelledBy: "customer",
        }),
      }).catch(() => {});
    }

    notify(
      "Order cancelled! Cancellation confirmation email sent to your inbox.",
      "info"
    );
    return true;
  };

  const sellerCancelOrderItem = async (
    orderId: string,
    itemId: string,
    reason: string
  ): Promise<boolean> => {
    if (!currentUser) return false;
    const isAdminActor = currentUser.role === "admin";
    const parentOrder = orders.find((o) => o.id === orderId);
    const targetItem = parentOrder?.items.find((i) => i.id === itemId);
    const itemVendor = targetItem
      ? vendors.find((v) => v.id === targetItem.vendorId)
      : undefined;

    const cleanReason =
      reason.trim() ||
      (isAdminActor
        ? "Force-cancelled by SHODEPSO Admin"
        : "Cancelled by seller upon customer emergency request");
    const { error } = await supabase.rpc("seller_cancel_order_item", {
      target_item_id: itemId,
      cancel_reason: cleanReason,
    });

    if (error) {
      notify(error.message, "warning");
      return false;
    }

    const nowIso = new Date().toISOString();
    const actorRole = isAdminActor ? "admin" : "vendor";
    const actorName = isAdminActor
      ? currentUser.name
      : itemVendor?.storeName || currentUser.name;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              items: o.items.map((i) =>
                i.id === itemId
                  ? {
                      ...i,
                      status: "cancelled",
                      cancelledByRole: actorRole,
                      cancelledByName: actorName,
                      updatedAt: nowIso,
                    }
                  : i
              ),
            }
          : o
      )
    );

    if (parentOrder && targetItem) {
      if (targetItem.productId) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === targetItem.productId
              ? {
                  ...p,
                  stock: p.stock + targetItem.quantity,
                  soldCount: Math.max(0, p.soldCount - targetItem.quantity),
                }
              : p
          )
        );
      }
      setReturnRequests((prev) => [
        {
          id: `cancel-${itemId}`,
          orderId: parentOrder.id,
          orderItemId: targetItem.id,
          orderNumber: parentOrder.orderNumber,
          customerId: parentOrder.customerId || "",
          vendorId: targetItem.vendorId,
          productTitle: targetItem.productTitle,
          productImage: targetItem.productImage,
          amount: targetItem.unitPrice * targetItem.quantity,
          quantity: targetItem.quantity,
          requestType: "cancellation",
          reason: cleanReason,
          status: "approved",
          stockCondition: "good",
          restocked: true,
          actorRole,
          actorName,
          createdAt: nowIso.slice(0, 10),
        },
        ...prev.filter(
          (r) => !(r.orderItemId === itemId && r.requestType === "cancellation")
        ),
      ]);

      // Send Order Cancelled Email to customer
      void fetch("/api/emails/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "order_cancelled",
          to: parentOrder.customerEmail,
          customerName: parentOrder.customerName,
          orderNumber: parentOrder.orderNumber,
          updatedProductTitle: targetItem.productTitle,
          cancelReason: cleanReason,
          cancelledBy: isAdminActor ? "admin" : "seller",
        }),
      }).catch(() => {});
    }

    if (isAdminActor) {
      void refreshAuditLogs();
    }

    notify(
      isAdminActor
        ? "Order item force-cancelled by Admin — logged in Audit Log & customer emailed!"
        : "Order item cancelled by seller — stock restored & customer notified by email!",
      "success"
    );
    return true;
  };

  const requestReturn = async (
    orderId: string,
    itemId: string,
    reason: string
  ): Promise<boolean> => {
    if (!currentUser) return false;
    const order = orders.find((o) => o.id === orderId);
    const item = order?.items.find((i) => i.id === itemId);
    if (!order || !item) return false;

    const daysLeft = getReturnDaysLeft(item);
    if (daysLeft <= 0) {
      notify(
        "Return window expired. Returns are only allowed within 7 days of delivery.",
        "warning"
      );
      return false;
    }

    const { data: inserted, error } = await supabase
      .from("return_requests")
      .insert({
        order_id: order.id,
        order_item_id: item.id,
        order_number: order.orderNumber,
        customer_id: currentUser.id,
        vendor_id: item.vendorId,
        product_title: item.productTitle,
        product_image: item.productImage,
        amount: item.unitPrice * item.quantity,
        quantity: item.quantity,
        request_type: "return",
        reason: reason.trim() || "Return requested by buyer",
        status: "pending",
        stock_condition: "pending",
        restocked: false,
      })
      .select("*")
      .single();

    if (error || !inserted) {
      notify(
        error?.code === "23505"
          ? "A return request has already been submitted for this item."
          : error?.message ||
              "Return request failed (returns are only allowed within 7 days of delivery).",
        "warning"
      );
      return false;
    }

    // Immediate local state update — fast & zero unnecessary auth/table reloads!
    setReturnRequests((prev) => [
      {
        id: String(inserted.id),
        orderId: String(inserted.order_id),
        orderItemId: String(inserted.order_item_id),
        orderNumber: String(inserted.order_number),
        customerId: String(inserted.customer_id),
        vendorId: String(inserted.vendor_id),
        productTitle: String(inserted.product_title),
        productImage: resolveMediaUrl(String(inserted.product_image || "")),
        amount: Number(inserted.amount ?? 0),
        requestType: "return",
        reason: String(inserted.reason),
        status: inserted.status as ReturnRequestStatus,
        createdAt: String(
          inserted.created_at || new Date().toISOString()
        ).slice(0, 10),
      },
      ...prev,
    ]);

    notify("Return request submitted to SHODEPSO Support!", "success");
    return true;
  };

  // ================= LIVE CHAT & ADMIN COMPLAINTS =================
  // Daraz / Shopee Style: 1 unified chat thread per (Customer <-> Seller Store)
  const startVendorChat = async (input: {
    vendorId: string;
    vendorName: string;
    subject: string;
    orderNumber?: string;
    initialMessage?: string;
  }): Promise<string | null> => {
    if (!requireSignedIn("chat with this store")) return null;
    if (!currentUser) return null;

    // Always find the customer's existing Store Chat thread with this vendor
    const { data: existing } = await supabase
      .from("conversations")
      .select("id, status")
      .eq("conversation_type", "vendor_chat")
      .eq("customer_id", currentUser.id)
      .eq("vendor_id", input.vendorId)
      .order("last_message_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let convId = existing?.id as string | undefined;

    if (convId) {
      // Re-open thread if resolved and update latest context if an orderNumber is attached
      const updateFields: Record<string, unknown> = {
        status: "open",
        last_message_at: new Date().toISOString(),
      };
      if (input.orderNumber) {
        updateFields.order_number = input.orderNumber;
        updateFields.subject = input.subject.trim() || `Chat with ${input.vendorName}`;
      }
      await supabase.from("conversations").update(updateFields).eq("id", convId);
    } else {
      const { data: created, error } = await supabase
        .from("conversations")
        .insert({
          conversation_type: "vendor_chat",
          customer_id: currentUser.id,
          customer_name: currentUser.name,
          customer_email: currentUser.email,
          vendor_id: input.vendorId,
          vendor_name: input.vendorName,
          subject: input.orderNumber
            ? input.subject.trim()
            : `Store Chat — ${input.vendorName}`,
          order_number: input.orderNumber || null,
          status: "open",
          last_message: input.initialMessage?.trim().slice(0, 160) || "",
        })
        .select("id")
        .single();

      if (error || !created) {
        notify(`Could not open chat: ${error?.message || "Unknown error"}`, "warning");
        return null;
      }
      convId = String(created.id);
    }

    if (input.initialMessage?.trim()) {
      await supabase.from("messages").insert({
        conversation_id: convId,
        sender_id: currentUser.id,
        sender_role: "customer",
        sender_name: currentUser.name,
        body: input.initialMessage.trim(),
      });
    }

    return convId;
  };

  const startAdminComplaint = async (input: {
    subject: string;
    orderNumber?: string;
    initialMessage: string;
  }): Promise<string | null> => {
    if (!requireSignedIn("submit a complaint to SHODEPSO Admin")) return null;
    if (!currentUser) return null;

    const { data: created, error } = await supabase
      .from("conversations")
      .insert({
        conversation_type: "admin_complaint",
        customer_id: currentUser.id,
        customer_name: currentUser.name,
        customer_email: currentUser.email,
        vendor_id: null,
        vendor_name: "SHODEPSO Admin Support",
        subject: input.subject.trim() || "Customer Support Complaint",
        order_number: input.orderNumber?.trim() || null,
        status: "open",
        last_message: input.initialMessage.trim().slice(0, 160),
      })
      .select("id")
      .single();

    if (error || !created) {
      notify(
        `Could not submit complaint: ${error?.message || "Unknown error"}`,
        "warning"
      );
      return null;
    }

    const convId = String(created.id);
    if (input.initialMessage.trim()) {
      await supabase.from("messages").insert({
        conversation_id: convId,
        sender_id: currentUser.id,
        sender_role: "customer",
        sender_name: currentUser.name,
        body: input.initialMessage.trim(),
      });
    }

    notify("Complaint submitted! SHODEPSO Admin can reply live here.", "success");
    return convId;
  };

  const startAdminVendorChat = async (input: {
    vendorId: string;
    vendorName: string;
    subject: string;
    orderNumber?: string;
    initialMessage?: string;
    initiatedBy: "admin" | "vendor";
  }): Promise<string | null> => {
    if (!currentUser) return null;

    const targetVendor = vendors.find((v) => v.id === input.vendorId);
    const { data: created, error } = await supabase
      .from("conversations")
      .insert({
        conversation_type: "admin_vendor_chat",
        customer_id: targetVendor?.ownerId || currentUser.id,
        customer_name: targetVendor?.ownerName || input.vendorName,
        customer_email: targetVendor?.email || currentUser.email,
        vendor_id: input.vendorId,
        vendor_name: input.vendorName,
        subject: input.subject.trim() || `Admin ↔ ${input.vendorName}`,
        order_number: input.orderNumber?.trim() || null,
        status: "open",
        last_message: input.initialMessage?.trim().slice(0, 160) || "",
      })
      .select("id")
      .single();

    if (error || !created) {
      notify(
        `Could not start Admin ↔ Store chat: ${error?.message || "Unknown error"}`,
        "warning"
      );
      return null;
    }

    const convId = String(created.id);
    if (input.initialMessage?.trim()) {
      await supabase.from("messages").insert({
        conversation_id: convId,
        sender_id: currentUser.id,
        sender_role: input.initiatedBy,
        sender_name:
          input.initiatedBy === "admin"
            ? "SHODEPSO Admin Support"
            : input.vendorName,
        body: input.initialMessage.trim(),
      });
    }

    notify(
      input.initiatedBy === "admin"
        ? `Direct Admin chat started with ${input.vendorName}!`
        : "Direct message sent to SHODEPSO Admin!",
      "success"
    );
    return convId;
  };

  const processReturnRefund = async (
    returnId: string,
    options?: { refundRef?: string; customRetainRate?: number }
  ): Promise<boolean> => {
    if (currentUser?.role !== "admin") {
      notify(
        "Only SHODEPSO Super Admin can process customer refunds.",
        "warning"
      );
      return false;
    }

    const { data, error } = await supabase.rpc("admin_process_return_refund", {
      target_return_id: returnId,
      refund_ref: options?.refundRef?.trim() || "",
      custom_retain_rate:
        options?.customRetainRate !== undefined
          ? options.customRetainRate
          : null,
    });

    if (error) {
      notify(error.message, "warning");
      return false;
    }

    const res = (data || {}) as {
      refunded_amount?: number;
      return_commission_rate?: number;
      return_commission_amount?: number;
    };

    await Promise.all([
      refreshData(),
      refreshFinancialLedger(),
      refreshAuditLogs(),
    ]);
    notify(
      `100% Customer Refund processed (Rs. ${Number(res.refunded_amount || 0).toLocaleString()}). SHODEPSO retained ${res.return_commission_rate ?? 5}% return commission (Rs. ${Number(res.return_commission_amount || 0).toLocaleString()}).`,
      "success"
    );
    return true;
  };

  const updateReturnStatus = async (
    returnId: string,
    status: ReturnRequestStatus
  ) => {
    if (status === "refunded") {
      await processReturnRefund(returnId);
      return;
    }

    const target = returnRequests.find((r) => r.id === returnId);
    const targetVendor = target
      ? vendors.find((v) => v.id === target.vendorId)
      : undefined;

    const { error } = await supabase
      .from("return_requests")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", returnId);

    if (error) {
      notify(error.message, "warning");
      return;
    }
    setReturnRequests((prev) =>
      prev.map((r) => (r.id === returnId ? { ...r, status } : r))
    );
    if (target) {
      void recordAudit({
        action: `return_${status}`,
        entityType: "return_request",
        entityId: returnId,
        orderNumber: target.orderNumber,
        vendorId: target.vendorId,
        vendorName: targetVendor?.storeName || "Store",
        summary: `Marked return for "${target.productTitle}" as ${status.toUpperCase()}`,
        reason: target.reason,
      });
    }
    notify(`Return request marked ${status.toUpperCase()}`, "success");
  };

  const inspectReturnedStock = async (
    returnId: string,
    condition: "good" | "bad",
    notes = ""
  ): Promise<boolean> => {
    const { data, error } = await supabase.rpc("inspect_returned_stock", {
      target_return_id: returnId,
      condition,
      notes: notes.trim(),
    });

    if (error) {
      notify(error.message, "warning");
      return false;
    }

    const res = (data || {}) as {
      product_id?: string;
      quantity?: number;
      new_stock?: number;
      new_damaged_stock?: number;
    };

    const nowIso = new Date().toISOString();
    setReturnRequests((prev) =>
      prev.map((r) =>
        r.id === returnId
          ? {
              ...r,
              stockCondition: condition,
              restocked: condition === "good",
              inspectedAt: nowIso,
              inspectionNotes:
                notes.trim() ||
                (condition === "good"
                  ? "Passed quality check — restocked to live inventory"
                  : "Failed quality check — quarantined as bad/damaged stock"),
            }
          : r
      )
    );

    if (res.product_id) {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== res.product_id) return p;
          const qty = Number(res.quantity ?? 1);
          return {
            ...p,
            stock:
              res.new_stock !== undefined
                ? Number(res.new_stock)
                : condition === "good"
                ? p.stock + qty
                : p.stock,
            damagedStock:
              res.new_damaged_stock !== undefined
                ? Number(res.new_damaged_stock)
                : condition === "bad"
                ? (p.damagedStock || 0) + qty
                : p.damagedStock || 0,
            soldCount: Math.max(0, p.soldCount - qty),
          };
        })
      );
    }

    if (currentUser?.role === "admin") {
      void refreshAuditLogs();
    }

    notify(
      condition === "good"
        ? `Marked GOOD STOCK — +${res.quantity || 1} unit(s) added back to live storefront inventory!`
        : `Marked BAD / DAMAGED STOCK — quarantined separately (NOT added to live stock).`,
      condition === "good" ? "success" : "info"
    );
    return true;
  };

  // ================= LIVE VENDOR + R2 ACTIONS =================
  const applyAsVendor = async (data: {
    storeName: string;
    ownerName: string;
    email: string;
    phone: string;
    city: string;
    tagline: string;
    description: string;
    logoFile?: File | null;
  }): Promise<Vendor | null> => {
    if (!currentUser) {
      notify("Please sign in first to apply as a Seller.", "warning");
      return null;
    }

    const vendorId = crypto.randomUUID();
    let logoR2Key: string | null = null;

    if (data.logoFile) {
      try {
        const uploaded = await uploadFileToR2(data.logoFile, "vendors", vendorId);
        logoR2Key = uploaded.key;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Store logo upload failed",
          "warning"
        );
      }
    }

    const initials =
      data.storeName
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "SH";

    const uniqueSlug = `${slugify(data.storeName)}-${vendorId.slice(0, 4)}`;

    const { data: inserted, error } = await supabase
      .from("vendors")
      .insert({
        id: vendorId,
        owner_id: currentUser.id,
        store_name: data.storeName.trim(),
        slug: uniqueSlug,
        owner_name: data.ownerName.trim(),
        tagline: data.tagline.trim(),
        description: data.description.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        city: data.city.trim(),
        logo_r2_key: logoR2Key,
        accent_initials: initials,
        status: currentUser.role === "admin" ? "approved" : "pending",
        verified: currentUser.role === "admin",
        commission_rate: settings.defaultCommissionRate,
      })
      .select("*")
      .single();

    if (error) {
      notify(`Could not create store: ${error.message}`, "warning");
      return null;
    }

    await loadCurrentUser();
    await refreshData();
    notify(
      currentUser.role === "admin"
        ? `Store "${data.storeName}" created & auto-approved!`
        : `Application for "${data.storeName}" submitted! Pending Super Admin approval.`,
      "success"
    );
    return mapVendor(inserted);
  };

  const addVendorProduct = async (
    input: NewProductInput
  ): Promise<Product | null> => {
    const productId = crypto.randomUUID();
    const uploadedKeys: string[] = [];

    if (input.imageFiles && input.imageFiles.length > 0) {
      for (const file of input.imageFiles) {
        try {
          const res = await uploadFileToR2(file, "products", productId);
          uploadedKeys.push(res.key);
        } catch (err) {
          notify(
            err instanceof Error
              ? err.message
              : "Image upload to Cloudflare R2 failed",
            "warning"
          );
          return null;
        }
      }
    } else if (input.fallbackImageUrl?.trim()) {
      uploadedKeys.push(input.fallbackImageUrl.trim());
    }

    const normalizedVariants =
      input.variants && input.variants.length > 0
        ? input.variants
            .map((v) => ({
              name: v.name.trim() || "Option",
              options: v.options.map((o) => o.trim()).filter(Boolean),
            }))
            .filter((v) => v.options.length > 0)
        : [
            {
              name: input.variantName?.trim() || "Option",
              options: input.variantOptions
                ? input.variantOptions
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                : ["Standard"],
            },
          ];

    const finalVariants =
      normalizedVariants.length > 0
        ? normalizedVariants
        : [{ name: "Option", options: ["Standard"] }];

    const shipType: ProductShippingType = input.shippingType || "standard";
    const weightKg = Math.max(0.1, Number(input.weightKg ?? 0.5));
    const customShippingFee =
      shipType === "flat" ? Math.max(0, Number(input.customShippingFee ?? 0)) : 0;
    const itemCondition = input.condition?.trim() || "Brand New";
    const cleanedSpecs: Record<string, string> = {
      Condition: itemCondition,
      Warranty: input.warranty || "1 Year Seller Warranty",
      Dispatch:
        shipType === "digital"
          ? "Instant Digital / Online Delivery"
          : "Islandwide Express Courier",
    };
    if (input.specs) {
      for (const [k, v] of Object.entries(input.specs)) {
        const ck = k.trim();
        const cv = String(v || "").trim();
        if (ck && cv) cleanedSpecs[ck] = cv;
      }
    }

    const { data: inserted, error } = await supabase
      .from("products")
      .insert({
        id: productId,
        vendor_id: input.vendorId,
        category_slug: input.categorySlug,
        title: input.title.trim(),
        slug: `${slugify(input.title)}-${productId.slice(0, 6)}`,
        short_description: input.shortDescription.trim(),
        description:
          input.description.trim() ||
          input.shortDescription.trim() ||
          input.title.trim(),
        price: input.price,
        compare_at_price:
          input.compareAtPrice && input.compareAtPrice > input.price
            ? input.compareAtPrice
            : null,
        stock: input.stock,
        images: uploadedKeys,
        badge: input.isFlashDeal ? "Flash Deal" : "New",
        is_flash_deal: Boolean(input.isFlashDeal),
        flash_claimed_percent: input.isFlashDeal ? 10 : 0,
        free_shipping: shipType === "free",
        shipping_type: shipType,
        weight_kg: shipType === "digital" ? 0 : weightKg,
        custom_shipping_fee: customShippingFee,
        condition: itemCondition,
        warranty: input.warranty || "1 Year Seller Warranty",
        sku: `SHD-${productId.slice(0, 6).toUpperCase()}`,
        status: "active",
        variants: finalVariants,
        specs: cleanedSpecs,
      })
      .select("*")
      .single();

    if (error) {
      notify(`Failed to save product: ${error.message}`, "warning");
      return null;
    }

    await refreshData();
    notify(`Published "${input.title}" with R2 media!`, "success");
    return mapProduct(inserted);
  };

  const updateVendorProduct = async (
    input: EditProductInput
  ): Promise<boolean> => {
    const finalImageKeys: string[] = [];

    for (const img of input.orderedImages) {
      if (img.type === "existing") {
        finalImageKeys.push(img.key);
      } else {
        try {
          const res = await uploadFileToR2(img.file, "products", input.productId);
          finalImageKeys.push(res.key);
        } catch (err) {
          notify(
            err instanceof Error
              ? err.message
              : "Image upload to Cloudflare R2 failed",
            "warning"
          );
          return false;
        }
      }
    }

    const normalizedVariants =
      input.variants && input.variants.length > 0
        ? input.variants
            .map((v) => ({
              name: v.name.trim() || "Option",
              options: v.options.map((o) => o.trim()).filter(Boolean),
            }))
            .filter((v) => v.options.length > 0)
        : [
            {
              name: input.variantName?.trim() || "Option",
              options: input.variantOptions
                ? input.variantOptions
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                : ["Standard"],
            },
          ];

    const finalVariants =
      normalizedVariants.length > 0
        ? normalizedVariants
        : [{ name: "Option", options: ["Standard"] }];

    const editShipType: ProductShippingType = input.shippingType || "standard";
    const editWeightKg = Math.max(0.1, Number(input.weightKg ?? 0.5));
    const editCustomFee =
      editShipType === "flat"
        ? Math.max(0, Number(input.customShippingFee ?? 0))
        : 0;
    const editCondition = input.condition?.trim() || "Brand New";
    const editCleanedSpecs: Record<string, string> = {
      Condition: editCondition,
      Warranty: input.warranty || "1 Year Seller Warranty",
      Dispatch:
        editShipType === "digital"
          ? "Instant Digital / Online Delivery"
          : "Islandwide Express Courier",
    };
    if (input.specs) {
      for (const [k, v] of Object.entries(input.specs)) {
        const ck = k.trim();
        const cv = String(v || "").trim();
        if (ck && cv) editCleanedSpecs[ck] = cv;
      }
    }

    const { error } = await supabase
      .from("products")
      .update({
        category_slug: input.categorySlug,
        title: input.title.trim(),
        short_description: input.shortDescription.trim(),
        description:
          input.description.trim() ||
          input.shortDescription.trim() ||
          input.title.trim(),
        price: input.price,
        compare_at_price:
          input.compareAtPrice && input.compareAtPrice > input.price
            ? input.compareAtPrice
            : null,
        stock: input.stock,
        images: finalImageKeys,
        badge: input.isFlashDeal ? "Flash Deal" : "Verified",
        is_flash_deal: Boolean(input.isFlashDeal),
        free_shipping: editShipType === "free",
        shipping_type: editShipType,
        weight_kg: editShipType === "digital" ? 0 : editWeightKg,
        custom_shipping_fee: editCustomFee,
        condition: editCondition,
        warranty: input.warranty || "1 Year Seller Warranty",
        variants: finalVariants,
        specs: editCleanedSpecs,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.productId);

    if (error) {
      notify(`Failed to update product: ${error.message}`, "warning");
      return false;
    }

    if (input.removedImageKeys.length > 0) {
      await deleteFilesFromR2({ keys: input.removedImageKeys });
    }

    await refreshData();
    notify(`Updated "${input.title}" successfully!`, "success");
    return true;
  };

  const updateProductStockOrPrice = async (
    productId: string,
    price: number,
    stock: number
  ) => {
    const { error } = await supabase
      .from("products")
      .update({ price, stock, updated_at: new Date().toISOString() })
      .eq("id", productId);

    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify("Product inventory updated", "success");
  };

  const deleteProduct = async (productId: string) => {
    const target = products.find((p) => p.id === productId);

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", productId);
    if (error) {
      notify(error.message, "warning");
      return;
    }

    const r2Result = await deleteFilesFromR2({
      prefix: `products/${productId}/`,
      keys: target?.imageKeys || [],
    });

    setCompareIds((prev) => prev.filter((id) => id !== productId));

    await refreshData();
    notify(
      r2Result.deletedCount > 0
        ? `Product & ${r2Result.deletedCount} R2 image(s) deleted cleanly!`
        : "Product deleted from Supabase & R2!",
      "info"
    );
  };

  const updateOrderItemStatus = async (
    orderId: string,
    itemId: string,
    status: OrderItemStatus
  ) => {
    // Strict Guard: Stores CANNOT confirm/pack/ship a Bank Transfer order until Admin verifies the bank slip!
    if (status !== "cancelled") {
      const { data: liveOrder } = await supabase
        .from("orders")
        .select("payment_method, payment_status")
        .eq("id", orderId)
        .maybeSingle();

      const localOrder = orders.find((o) => o.id === orderId);
      const payMethod = liveOrder?.payment_method || localOrder?.paymentMethod;
      const payStatus = liveOrder?.payment_status || localOrder?.paymentStatus;

      if (payMethod === "bank_transfer" && payStatus !== "paid") {
        notify(
          "Locked: SHODEPSO Admin must verify and approve the customer's bank transfer slip before you can confirm or ship this order.",
          "warning"
        );
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      status,
      updated_at: nowIso,
    };
    if (status === "delivered") {
      updatePayload.delivered_at = nowIso;
    }

    const { error } = await supabase
      .from("order_items")
      .update(updatePayload)
      .eq("id", itemId);

    if (error) {
      notify(error.message, "warning");
      return;
    }

    // Immediate local state update
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              items: o.items.map((i) =>
                i.id === itemId
                  ? {
                      ...i,
                      status,
                      updatedAt: nowIso,
                      deliveredAt:
                        status === "delivered" ? nowIso : i.deliveredAt,
                    }
                  : i
              ),
            }
          : o
      )
    );

    let emailSent = false;
    if (status === "shipped" || status === "delivered") {
      const parentOrder = orders.find((o) => o.id === orderId);
      const targetItem = parentOrder?.items.find((i) => i.id === itemId);

      let recipientEmail = parentOrder?.customerEmail || "";
      let recipientName = parentOrder?.customerName || "Valued Customer";
      let orderNumber = parentOrder?.orderNumber || "";
      const productTitle = targetItem?.productTitle || "Your SHODEPSO Order";

      if (!recipientEmail) {
        const { data: freshOrder } = await supabase
          .from("orders")
          .select("order_number, customer_name, customer_email")
          .eq("id", orderId)
          .maybeSingle();
        if (freshOrder) {
          recipientEmail = freshOrder.customer_email || "";
          recipientName = freshOrder.customer_name || recipientName;
          orderNumber = freshOrder.order_number || orderNumber;
        }
      }

      if (recipientEmail && orderNumber) {
        try {
          const emailRes = await fetch("/api/emails/order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "status_update",
              to: recipientEmail,
              customerName: recipientName,
              orderNumber,
              updatedProductTitle: productTitle,
              newStatus: status,
            }),
          });
          const emailJson = (await emailRes.json()) as { ok?: boolean };
          emailSent = Boolean(emailRes.ok && emailJson.ok);
        } catch {
          // non-blocking
        }
      }
    }

    notify(
      emailSent
        ? `Order marked as ${status.toUpperCase()} — Customer notified by email!`
        : `Order status updated to ${status.toUpperCase()}`,
      "success"
    );
  };

  const requestPayout = async (data: {
    vendorId: string;
    amount: number;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  }): Promise<boolean> => {
    const { error } = await supabase.rpc("request_vendor_payout", {
      target_vendor_id: data.vendorId,
      req_amount: data.amount,
      p_bank_name: data.bankName,
      p_account_number: data.accountNumber,
      p_account_holder: data.accountHolder,
    });

    if (error) {
      notify(error.message, "warning");
      return false;
    }
    await Promise.all([refreshData(), refreshFinancialLedger()]);
    notify("Payout request submitted from available balance!", "success");
    return true;
  };

  const updateVendorStoreProfile = async (
    vendorId: string,
    updates: Partial<
      Pick<Vendor, "storeName" | "tagline" | "description" | "city" | "phone">
    >,
    logoFile?: File | null
  ) => {
    const existingVendor = vendors.find((v) => v.id === vendorId);
    let logoKey: string | undefined;
    if (logoFile) {
      try {
        const uploaded = await uploadFileToR2(logoFile, "vendors", vendorId);
        logoKey = uploaded.key;
      } catch (err) {
        notify(
          err instanceof Error
            ? err.message
            : "Store logo upload to Cloudflare R2 failed",
          "warning"
        );
        return;
      }
    }

    const payload: Record<string, unknown> = {};
    if (updates.storeName !== undefined && currentUser?.role === "admin") {
      payload.store_name = updates.storeName.trim();
    }
    if (updates.tagline !== undefined) payload.tagline = updates.tagline;
    if (updates.description !== undefined)
      payload.description = updates.description;
    if (updates.city !== undefined) payload.city = updates.city;
    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (logoKey) payload.logo_r2_key = logoKey;

    const { error } = await supabase
      .from("vendors")
      .update(payload)
      .eq("id", vendorId);

    if (error) {
      notify(error.message, "warning");
      return;
    }

    if (
      logoKey &&
      existingVendor?.logoR2Key &&
      existingVendor.logoR2Key !== logoKey
    ) {
      await deleteFilesFromR2({ keys: [existingVendor.logoR2Key] });
    }

    await refreshData();
    notify("Store profile & logo updated!", "success");
  };

  // ================= LIVE ADMIN ACTIONS =================
  const updateVendorStatus = async (
    vendorId: string,
    status: VendorStatus,
    verified?: boolean
  ) => {
    const { error } = await supabase
      .from("vendors")
      .update({
        status,
        verified: verified !== undefined ? verified : status === "approved",
      })
      .eq("id", vendorId);

    if (error) {
      notify(error.message, "warning");
      return;
    }

    if (status === "approved") {
      const targetVendor = vendors.find((v) => v.id === vendorId);
      if (targetVendor?.ownerId) {
        await supabase
          .from("profiles")
          .update({ role: "vendor" })
          .eq("id", targetVendor.ownerId)
          .neq("role", "admin");
      }
    }

    await refreshData();
    notify(`Vendor updated to ${status.toUpperCase()}`, "success");
  };

  const adminRenameVendor = async (
    vendorId: string,
    newStoreName: string
  ): Promise<boolean> => {
    const trimmed = newStoreName.trim();
    if (!trimmed) return false;
    const initials =
      trimmed
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "SH";

    const { error } = await supabase
      .from("vendors")
      .update({ store_name: trimmed, accent_initials: initials })
      .eq("id", vendorId);

    if (error) {
      notify(error.message, "warning");
      return false;
    }
    await refreshData();
    notify(`Store renamed to "${trimmed}"!`, "success");
    return true;
  };

  const updateVendorCommission = async (
    vendorId: string,
    commissionRate: number
  ) => {
    const { error } = await supabase
      .from("vendors")
      .update({ commission_rate: commissionRate })
      .eq("id", vendorId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify(`Commission rate set to ${commissionRate}%`, "info");
  };

  const moderateProduct = async (productId: string, status: ProductStatus) => {
    const { error } = await supabase
      .from("products")
      .update({ status })
      .eq("id", productId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify(`Product marked ${status.toUpperCase()}`, "success");
  };

  const toggleProductFlashDeal = async (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const { error } = await supabase
      .from("products")
      .update({
        is_flash_deal: !product.isFlashDeal,
        flash_claimed_percent: !product.isFlashDeal
          ? product.flashClaimedPercent || 25
          : 0,
      })
      .eq("id", productId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify("Flash Deal spotlight updated!", "info");
  };

  const toggleProductStageSpotlight = async (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const nextVal = !product.isStageSpotlight;
    const { error } = await supabase
      .from("products")
      .update({ is_stage_spotlight: nextVal })
      .eq("id", productId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, isStageSpotlight: nextVal } : p
      )
    );
    notify(
      nextVal
        ? `"${product.title}" pinned to Homepage Live Stage Spotlight!`
        : `"${product.title}" removed from Live Stage Spotlight.`,
      "success"
    );
  };

  const verifyOrderPayment = async (
    orderId: string,
    options?: {
      decision?: "approve" | "reject";
      paymentRef?: string;
      rejectionReason?: string;
      collectedAmount?: number;
    }
  ): Promise<boolean> => {
    if (currentUser?.role !== "admin") {
      notify(
        "Only SHODEPSO Super Admin can verify payments or collect COD.",
        "warning"
      );
      return false;
    }

    const decision = options?.decision || "approve";
    const targetOrder = orders.find((o) => o.id === orderId);
    const cleanRejectionReason =
      options?.rejectionReason?.trim() ||
      "Invalid or unverified bank transfer slip. Order has been automatically cancelled.";

    const { data: rpcRes, error } = await supabase.rpc(
      "admin_verify_order_payment",
      {
        target_order_id: orderId,
        decision,
        payment_ref: options?.paymentRef?.trim() || "",
        rejection_reason: decision === "reject" ? cleanRejectionReason : "",
        collected_amount:
          options?.collectedAmount !== undefined
            ? options.collectedAmount
            : null,
      }
    );

    if (error) {
      notify(error.message, "warning");
      return false;
    }

    let rejectEmailSent = false;
    if (decision === "reject" && targetOrder?.customerEmail) {
      try {
        const emailRes = await fetch("/api/emails/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "bank_slip_rejected",
            to: targetOrder.customerEmail,
            customerName: targetOrder.customerName || "Valued Customer",
            orderNumber: targetOrder.orderNumber,
            total: targetOrder.total,
            cancelReason: cleanRejectionReason,
            items: targetOrder.items
              .filter((i) => i.status !== "cancelled")
              .map((i) => ({
                productTitle: i.productTitle,
                variantLabel: i.variantLabel,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
              })),
          }),
        });
        const emailJson = (await emailRes.json()) as { ok?: boolean };
        rejectEmailSent = Boolean(emailRes.ok && emailJson.ok);
      } catch {
        // non-blocking
      }
    }

    const restoredUnits = Number(
      (rpcRes as { restored_units?: number } | null)?.restored_units ?? 0
    );

    await Promise.all([
      refreshData(),
      refreshFinancialLedger(),
      refreshAuditLogs(),
    ]);

    if (decision === "approve") {
      notify("Payment verified & logged to live Financial Ledger!", "success");
    } else {
      notify(
        rejectEmailSent
          ? `Bank slip rejected! Order auto-cancelled, +${restoredUnits} unit(s) restored to stock & customer emailed.`
          : `Bank slip rejected! Order auto-cancelled & +${restoredUnits} unit(s) restored to live stock.`,
        "info"
      );
    }
    return true;
  };

  const reuploadBankSlip = async (
    orderId: string,
    file: File
  ): Promise<boolean> => {
    if (!currentUser) return false;
    try {
      const uploaded = await uploadFileToR2(file, "bank-slips", orderId);
      const { error } = await supabase.rpc("customer_reupload_bank_slip", {
        target_order_id: orderId,
        new_slip_r2_key: uploaded.key,
      });
      if (error) {
        notify(error.message, "warning");
        return false;
      }
      await refreshData();
      notify(
        "New bank slip uploaded to R2! Awaiting SHODEPSO Admin verification.",
        "success"
      );
      return true;
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Bank slip upload failed",
        "warning"
      );
      return false;
    }
  };

  const updatePayoutStatus = async (
    payoutId: string,
    status: PayoutStatus,
    referenceNo?: string
  ): Promise<boolean> => {
    if (currentUser?.role !== "admin") {
      notify("Only SHODEPSO Super Admin can update payouts.", "warning");
      return false;
    }
    const { error } = await supabase.rpc("admin_update_payout", {
      target_payout_id: payoutId,
      new_status: status,
      transfer_ref: referenceNo?.trim() || "",
    });
    if (error) {
      notify(error.message, "warning");
      return false;
    }
    await Promise.all([
      refreshData(),
      refreshFinancialLedger(),
      refreshAuditLogs(),
    ]);
    notify(`Payout marked ${status.toUpperCase()}`, "success");
    return true;
  };

  const updatePlatformSettings = async (updates: Partial<PlatformSettings>) => {
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.announcementText !== undefined)
      payload.announcement_text = updates.announcementText;
    if (updates.freeShippingThreshold !== undefined)
      payload.free_shipping_threshold = updates.freeShippingThreshold;
    if (updates.freeShippingEnabled !== undefined)
      payload.free_shipping_enabled = updates.freeShippingEnabled;
    if (updates.extraKgFee !== undefined)
      payload.extra_kg_fee = updates.extraKgFee;
    if (updates.defaultCommissionRate !== undefined)
      payload.default_commission_rate = updates.defaultCommissionRate;
    if (updates.heroTitleLine1 !== undefined)
      payload.hero_title_line_1 = updates.heroTitleLine1;
    if (updates.heroTitleLine2 !== undefined)
      payload.hero_title_line_2 = updates.heroTitleLine2;
    if (updates.heroSubtitle !== undefined)
      payload.hero_subtitle = updates.heroSubtitle;
    if (updates.stageDefaultMode !== undefined)
      payload.stage_default_mode = updates.stageDefaultMode;
    if (updates.escrowHoldDays !== undefined)
      payload.escrow_hold_days = updates.escrowHoldDays;
    if (updates.returnCommissionShare !== undefined)
      payload.return_commission_share = updates.returnCommissionShare;

    const { error } = await supabase
      .from("platform_settings")
      .update(payload)
      .eq("id", 1);

    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify("Live storefront settings updated in Supabase!", "success");
  };

  const updateShippingZone = async (
    zoneId: string,
    updates: Partial<
      Pick<ShippingZone, "baseFee" | "extraPerKg" | "eta" | "active">
    >
  ): Promise<boolean> => {
    if (currentUser?.role !== "admin") return false;
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.baseFee !== undefined) payload.base_fee = updates.baseFee;
    if (updates.extraPerKg !== undefined)
      payload.extra_per_kg = updates.extraPerKg;
    if (updates.eta !== undefined) payload.eta = updates.eta.trim();
    if (updates.active !== undefined) payload.active = updates.active;

    const { error } = await supabase
      .from("shipping_zones")
      .update(payload)
      .eq("id", zoneId);
    if (error) {
      notify(error.message, "warning");
      return false;
    }
    setShippingZones((prev) =>
      prev.map((z) => (z.id === zoneId ? { ...z, ...updates } : z))
    );
    notify("Shipping zone rate updated live!", "success");
    return true;
  };

  return (
    <MarketplaceContext.Provider
      value={{
        loading,
        authLoading,
        toasts,
        notify,
        refreshData,
        currentUser,
        signUp,
        signIn,
        signOut,
        updateAccountProfile,
        settings,
        shippingZones,
        updateShippingZone,
        categories,
        vendors,
        products,
        orders,
        payouts,
        reviews,
        returnRequests,
        auditLogs,
        refreshAuditLogs,
        financialLedger,
        refreshFinancialLedger,
        buyerRequests,
        refreshBuyerRequests,
        createBuyerRequest,
        submitBuyerOffer,
        acceptBuyerOffer,
        closeBuyerRequest,
        deleteBuyerRequest,
        cart,
        wishlist,
        followedVendorIds,
        compareIds,
        cartOpen,
        setCartOpen,
        searchOpen,
        setSearchOpen,
        quickViewProductId,
        setQuickViewProductId,
        cartCount,
        cartSubtotal,
        getVendorById,
        getProductById,
        hasPurchasedProduct,
        hasReviewedProduct,
        getReturnDaysLeft,
        addToCart,
        removeFromCart,
        updateCartQty,
        clearCart,
        toggleWishlist,
        toggleCompare,
        clearCompare,
        toggleFollowVendor,
        placeOrder,
        addReview,
        deleteReview,
        cancelOrderItem,
        sellerCancelOrderItem,
        requestReturn,
        unreadByConversation,
        customerUnreadCount,
        adminUnreadCount,
        getVendorUnreadCount,
        markConversationRead,
        startVendorChat,
        startAdminComplaint,
        startAdminVendorChat,
        applyAsVendor,
        addVendorProduct,
        updateVendorProduct,
        updateProductStockOrPrice,
        deleteProduct,
        updateOrderItemStatus,
        requestPayout,
        updateVendorStoreProfile,
        updateVendorStatus,
        adminRenameVendor,
        updateVendorCommission,
        moderateProduct,
        toggleProductFlashDeal,
        toggleProductStageSpotlight,
        verifyOrderPayment,
        reuploadBankSlip,
        processReturnRefund,
        updatePayoutStatus,
        updateReturnStatus,
        inspectReturnedStock,
        updatePlatformSettings,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error("useMarketplace must be used inside MarketplaceProvider");
  }
  return ctx;
}
