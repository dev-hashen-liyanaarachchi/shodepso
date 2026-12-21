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
  CartItem,
  Category,
  Order,
  OrderItemStatus,
  PaymentMethod,
  PayoutRequest,
  PayoutStatus,
  PlatformSettings,
  Product,
  ProductReview,
  ProductStatus,
  ReturnRequest,
  ReturnRequestStatus,
  SavedAddress,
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
  defaultCommissionRate: 8,
  heroTitleLine1: "Shop Smarter",
  heroTitleLine2: "Live Better",
  heroSubtitle:
    "Discover verified multi-vendor tech, lifestyle & home essentials at unbeatable islandwide prices.",
  supportPhone: "+94 77 123 4567",
  supportEmail: "support@shodepso.com",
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
  categories: Category[];
  vendors: Vendor[];
  products: Product[];
  orders: Order[];
  payouts: PayoutRequest[];
  reviews: ProductReview[];
  returnRequests: ReturnRequest[];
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
  requestReturn: (
    orderId: string,
    itemId: string,
    reason: string
  ) => Promise<boolean>;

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
  }) => Promise<void>;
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
  verifyOrderPayment: (orderId: string) => Promise<void>;
  updatePayoutStatus: (payoutId: string, status: PayoutStatus) => Promise<void>;
  updateReturnStatus: (
    returnId: string,
    status: ReturnRequestStatus
  ) => Promise<void>;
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
    soldCount: Number(row.sold_count ?? 0),
    rating: Number(row.rating ?? 5),
    reviewCount: Number(row.review_count ?? 0),
    images: resolved,
    imageKeys: rawKeys,
    badge: row.badge || undefined,
    isFlashDeal: Boolean(row.is_flash_deal),
    flashClaimedPercent:
      row.flash_claimed_percent !== null &&
      row.flash_claimed_percent !== undefined
        ? Number(row.flash_claimed_percent)
        : undefined,
    freeShipping: Boolean(row.free_shipping),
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
    paymentStatus: row.payment_status,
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
  const [categories, setCategories] = useState<Category[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);

  // 100% Live Supabase user-owned state (ZERO localStorage!)
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [followedVendorIds, setFollowedVendorIds] = useState<string[]>([]);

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

  const loadCurrentUser = useCallback(async (): Promise<UserProfile | null> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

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
  }, [supabase]);

  // Fetch 100% live data from Supabase PostgreSQL (public catalog + signed-in user tables)
  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const [
        settingsRes,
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
          defaultCommissionRate: Number(s.default_commission_rate ?? 8),
          heroTitleLine1: s.hero_title_line_1,
          heroTitleLine2: s.hero_title_line_2,
          heroSubtitle: s.hero_subtitle,
          supportPhone: s.support_phone,
          supportEmail: s.support_email,
        });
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
            requestType: rr.request_type as ReturnRequest["requestType"],
            reason: String(rr.reason),
            status: rr.status as ReturnRequestStatus,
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
    void loadCurrentUser().then(() => refreshData());

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void loadCurrentUser().then(() => refreshData());
    });

    return () => subscription.unsubscribe();
  }, [supabase, loadCurrentUser, refreshData]);

  const getVendorById = (id: string) => vendors.find((v) => v.id === id);
  const getProductById = (id: string) => products.find((p) => p.id === id);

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

    const { error } = await supabase.from("cart_items").upsert(
      {
        user_id: currentUser.id,
        product_id: productId,
        vendor_id: product.vendorId,
        variant_label: variantLabel,
        quantity: nextQty,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,product_id,variant_label" }
    );

    if (error) {
      notify(`Could not update cart: ${error.message}`, "warning");
      return false;
    }

    await refreshData();
    notify(`Added "${product.title}" to your cart`, "success");
    return true;
  };

  const removeFromCart = async (productId: string, selectedVariant: string) => {
    if (!currentUser) return;
    await supabase
      .from("cart_items")
      .delete()
      .eq("user_id", currentUser.id)
      .eq("product_id", productId)
      .eq("variant_label", selectedVariant);
    await refreshData();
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
    await supabase
      .from("cart_items")
      .update({ quantity, updated_at: new Date().toISOString() })
      .eq("user_id", currentUser.id)
      .eq("product_id", productId)
      .eq("variant_label", selectedVariant);
    await refreshData();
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
      notify("Following verified store!", "success");
    }
    await refreshData();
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

    const subtotal = itemRows.reduce(
      (s, i) => s + i.unit_price * i.quantity,
      0
    );
    const total = subtotal + input.shippingFee;

    const paymentStatus =
      input.paymentMethod === "card"
        ? "paid"
        : input.paymentMethod === "bank_transfer"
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
      notify(`Order items error: ${itemsErr.message}`, "warning");
      return null;
    }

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

  // ================= VERIFIED-PURCHASE-ONLY REVIEWS =================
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

    const { error } = await supabase.from("reviews").insert({
      product_id: productId,
      customer_id: currentUser.id,
      customer_name: currentUser.name,
      rating,
      comment: comment.trim(),
      verified_purchase: true,
    });

    if (error) {
      notify(
        error.code === "23505"
          ? "You have already submitted a review for this product."
          : `Could not post review: ${error.message}`,
        "warning"
      );
      return false;
    }

    await refreshData();
    notify("Verified buyer review published!", "success");
    return true;
  };

  const deleteReview = async (reviewId: string) => {
    if (!currentUser) return;
    const { error } = await supabase.from("reviews").delete().eq("id", reviewId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify("Review deleted", "info");
  };

  // ================= RETURNS & CANCELLATIONS =================
  const cancelOrderItem = async (
    itemId: string,
    reason: string
  ): Promise<boolean> => {
    if (!currentUser) return false;
    const { error } = await supabase.rpc("cancel_customer_order_item", {
      target_item_id: itemId,
      cancel_reason: reason || "Cancelled by customer",
    });

    if (error) {
      notify(error.message, "warning");
      return false;
    }

    await refreshData();
    notify("Order item cancelled & logged in Returns & Cancellations.", "info");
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

    const { error } = await supabase.from("return_requests").insert({
      order_id: order.id,
      order_item_id: item.id,
      order_number: order.orderNumber,
      customer_id: currentUser.id,
      vendor_id: item.vendorId,
      product_title: item.productTitle,
      product_image: item.productImage,
      amount: item.unitPrice * item.quantity,
      request_type: "return",
      reason: reason.trim() || "Return requested by buyer",
      status: "pending",
    });

    if (error) {
      notify(
        error.code === "23505"
          ? "A return request has already been submitted for this item."
          : error.message,
        "warning"
      );
      return false;
    }

    await refreshData();
    notify("Return request submitted to SHODEPSO Support!", "success");
    return true;
  };

  const updateReturnStatus = async (
    returnId: string,
    status: ReturnRequestStatus
  ) => {
    const { error } = await supabase
      .from("return_requests")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", returnId);

    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify(`Return request marked ${status.toUpperCase()}`, "success");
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

    const opts = input.variantOptions
      ? input.variantOptions
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : ["Standard"];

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
        free_shipping: input.price >= settings.freeShippingThreshold,
        warranty: input.warranty || "1 Year Seller Warranty",
        sku: `SHD-${productId.slice(0, 6).toUpperCase()}`,
        status: "active",
        variants: [{ name: input.variantName || "Option", options: opts }],
        specs: {
          Condition: "Brand New",
          Warranty: input.warranty || "1 Year Seller Warranty",
          Dispatch: "Islandwide Express (1–3 Days)",
        },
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

    const opts = input.variantOptions
      ? input.variantOptions
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : ["Standard"];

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
        free_shipping: input.price >= settings.freeShippingThreshold,
        warranty: input.warranty || "1 Year Seller Warranty",
        variants: [{ name: input.variantName || "Option", options: opts }],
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
    const { error } = await supabase
      .from("order_items")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", itemId);

    if (error) {
      notify(error.message, "warning");
      return;
    }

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

    await refreshData();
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
  }) => {
    const vendor = vendors.find((v) => v.id === data.vendorId);
    const { error } = await supabase.from("payouts").insert({
      vendor_id: data.vendorId,
      vendor_name: vendor?.storeName || "Seller",
      amount: data.amount,
      bank_name: data.bankName,
      account_number: data.accountNumber,
      account_holder: data.accountHolder,
      status: "pending",
    });

    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify("Payout request submitted!", "success");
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

  const verifyOrderPayment = async (orderId: string) => {
    const { error } = await supabase
      .from("orders")
      .update({ payment_status: "paid" })
      .eq("id", orderId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify("Payment verified & marked PAID!", "success");
  };

  const updatePayoutStatus = async (payoutId: string, status: PayoutStatus) => {
    const { error } = await supabase
      .from("payouts")
      .update({
        status,
        paid_at: status === "paid" ? new Date().toISOString() : null,
      })
      .eq("id", payoutId);
    if (error) {
      notify(error.message, "warning");
      return;
    }
    await refreshData();
    notify(`Payout marked ${status.toUpperCase()}`, "success");
  };

  const updatePlatformSettings = async (updates: Partial<PlatformSettings>) => {
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.announcementText !== undefined)
      payload.announcement_text = updates.announcementText;
    if (updates.freeShippingThreshold !== undefined)
      payload.free_shipping_threshold = updates.freeShippingThreshold;
    if (updates.defaultCommissionRate !== undefined)
      payload.default_commission_rate = updates.defaultCommissionRate;
    if (updates.heroTitleLine1 !== undefined)
      payload.hero_title_line_1 = updates.heroTitleLine1;
    if (updates.heroTitleLine2 !== undefined)
      payload.hero_title_line_2 = updates.heroTitleLine2;
    if (updates.heroSubtitle !== undefined)
      payload.hero_subtitle = updates.heroSubtitle;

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
        categories,
        vendors,
        products,
        orders,
        payouts,
        reviews,
        returnRequests,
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
        requestReturn,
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
        verifyOrderPayment,
        updatePayoutStatus,
        updateReturnStatus,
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
