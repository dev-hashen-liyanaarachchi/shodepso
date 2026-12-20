"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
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
  UserProfile,
  Vendor,
  VendorStatus,
} from "@/types/marketplace";
import { createClient } from "@/lib/supabase/client";
import { deleteFilesFromR2, resolveMediaUrl, uploadFileToR2 } from "@/lib/r2";
import { slugify } from "@/lib/utils";

const CART_STORAGE_KEY = "shodepso_shopper_bag_v2";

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

  // Real Supabase Auth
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

  // Live Supabase Entities
  settings: PlatformSettings;
  categories: Category[];
  vendors: Vendor[];
  products: Product[];
  orders: Order[];
  payouts: PayoutRequest[];
  reviews: ProductReview[];
  followedVendorIds: string[];

  // Storefront UI State
  cart: CartItem[];
  wishlist: string[];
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

  // Storefront Actions
  addToCart: (productId: string, selectedVariant?: string, quantity?: number) => void;
  removeFromCart: (productId: string, selectedVariant: string) => void;
  updateCartQty: (productId: string, selectedVariant: string, quantity: number) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
  toggleFollowVendor: (vendorId: string) => Promise<void>;
  placeOrder: (input: PlaceOrderInput) => Promise<Order | null>;
  addReview: (productId: string, rating: number, comment: string) => Promise<void>;

  // Vendor Actions (Live Supabase + Cloudflare R2)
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
    updates: Partial<Pick<Vendor, "storeName" | "tagline" | "description" | "city" | "phone">>,
    logoFile?: File | null
  ) => Promise<void>;

  // Admin Actions (Live Supabase)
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
  updatePlatformSettings: (updates: Partial<PlatformSettings>) => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

// DB Row Mappers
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
    compareAtPrice: row.compare_at_price ? Number(row.compare_at_price) : undefined,
    stock: Number(row.stock ?? 0),
    soldCount: Number(row.sold_count ?? 0),
    rating: Number(row.rating ?? 5),
    reviewCount: Number(row.review_count ?? 0),
    images: resolved,
    imageKeys: rawKeys,
    badge: row.badge || undefined,
    isFlashDeal: Boolean(row.is_flash_deal),
    flashClaimedPercent:
      row.flash_claimed_percent !== null && row.flash_claimed_percent !== undefined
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

  // Client-only shopping bag state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [followedVendorIds, setFollowedVendorIds] = useState<string[]>([]);
  const [bagHydrated, setBagHydrated] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickViewProductId, setQuickViewProductId] = useState<string | null>(null);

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

  // Hydrate shopper's cart/wishlist from localStorage (NOT database mock data)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.cart)) setCart(parsed.cart);
        if (Array.isArray(parsed.wishlist)) setWishlist(parsed.wishlist);
        if (Array.isArray(parsed.followedVendorIds))
          setFollowedVendorIds(parsed.followedVendorIds);
      }
    } catch {
      // ignore
    }
    setBagHydrated(true);
  }, []);

  useEffect(() => {
    if (!bagHydrated) return;
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ cart, wishlist, followedVendorIds })
      );
    } catch {
      // ignore
    }
  }, [bagHydrated, cart, wishlist, followedVendorIds]);

  // Keyboard shortcut Ctrl+K / Cmd+K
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

  // Load authenticated user's profile + owned vendor ID from Supabase
  const loadCurrentUser = useCallback(async (): Promise<UserProfile | null> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setCurrentUser(null);
      setAuthLoading(false);
      return null;
    }

    const [{ data: profile }, { data: ownedVendor }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("vendors").select("id").eq("owner_id", user.id).maybeSingle(),
    ]);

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
    };

    setCurrentUser(mappedUser);
    setAuthLoading(false);
    return mappedUser;
  }, [supabase]);

  // Fetch 100% live marketplace data from Supabase PostgreSQL
  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        settingsRes,
        categoriesRes,
        vendorsRes,
        productsRes,
        ordersRes,
        payoutsRes,
        reviewsRes,
      ] = await Promise.all([
        supabase.from("platform_settings").select("*").eq("id", 1).maybeSingle(),
        supabase.from("categories").select("*").order("sort_order", { ascending: true }),
        supabase.from("vendors").select("*").order("created_at", { ascending: false }),
        supabase.from("products").select("*").order("created_at", { ascending: false }),
        supabase
          .from("orders")
          .select("*, order_items(*)")
          .order("created_at", { ascending: false }),
        supabase.from("payouts").select("*").order("requested_at", { ascending: false }),
        supabase.from("reviews").select("*").order("created_at", { ascending: false }),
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

      if (vendorsRes.data) {
        setVendors(vendorsRes.data.map(mapVendor));
      }

      if (productsRes.data) {
        setProducts(productsRes.data.map(mapProduct));
      }

      if (ordersRes.error) {
        console.error("Failed to fetch orders:", ordersRes.error.message);
      } else if (ordersRes.data) {
        setOrders(ordersRes.data.map(mapOrder));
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

      if (reviewsRes.data) {
        setReviews(
          reviewsRes.data.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            productId: String(r.product_id),
            customerName: String(r.customer_name),
            rating: Number(r.rating ?? 5),
            comment: String(r.comment),
            verifiedPurchase: Boolean(r.verified_purchase),
            createdAt: String(r.created_at || "").slice(0, 10),
          }))
        );
      }
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  // Initial load + listen to real Supabase Auth session changes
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

  // ================= REAL SUPABASE AUTH =================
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
      "Account created! Check your email to confirm (or disable email confirmation in Supabase Auth settings).",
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
    await refreshData();
    notify("Signed out successfully", "info");
  };

  // ================= CART & SHOPPER ACTIONS =================
  const addToCart = (
    productId: string,
    selectedVariant?: string,
    quantity = 1
  ) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const variantLabel =
      selectedVariant ||
      product.variants
        .map((v) => v.options[0])
        .filter(Boolean)
        .join(" / ") ||
      "Standard";

    setCart((prev) => {
      const existing = prev.find(
        (i) => i.productId === productId && i.selectedVariant === variantLabel
      );
      if (existing) {
        return prev.map((i) =>
          i.productId === productId && i.selectedVariant === variantLabel
            ? { ...i, quantity: Math.min(product.stock, i.quantity + quantity) }
            : i
        );
      }
      return [
        ...prev,
        {
          productId,
          vendorId: product.vendorId,
          quantity,
          selectedVariant: variantLabel,
        },
      ];
    });
    notify(`Added "${product.title}" to cart`, "success");
  };

  const removeFromCart = (productId: string, selectedVariant: string) => {
    setCart((prev) =>
      prev.filter(
        (i) =>
          !(i.productId === productId && i.selectedVariant === selectedVariant)
      )
    );
  };

  const updateCartQty = (
    productId: string,
    selectedVariant: string,
    quantity: number
  ) => {
    if (quantity <= 0) {
      removeFromCart(productId, selectedVariant);
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.selectedVariant === selectedVariant
          ? { ...i, quantity }
          : i
      )
    );
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      notify(exists ? "Removed from wishlist" : "Saved to wishlist", "info");
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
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
    const isFollowing = followedVendorIds.includes(vendorId);
    setFollowedVendorIds((prev) =>
      isFollowing ? prev.filter((id) => id !== vendorId) : [...prev, vendorId]
    );
    const vendor = vendors.find((v) => v.id === vendorId);
    if (vendor) {
      const nextCount = Math.max(0, vendor.followers + (isFollowing ? -1 : 1));
      setVendors((prev) =>
        prev.map((v) => (v.id === vendorId ? { ...v, followers: nextCount } : v))
      );
      await supabase
        .from("vendors")
        .update({ followers: nextCount })
        .eq("id", vendorId);
    }
    notify(isFollowing ? "Unfollowed store" : "Following store!", "info");
  };

  // ================= LIVE ORDERS + R2 BANK SLIP UPLOAD =================
  const placeOrder = async (input: PlaceOrderInput): Promise<Order | null> => {
    const {
      data: { user: liveAuthUser },
    } = await supabase.auth.getUser();
    const resolvedCustomerId = liveAuthUser?.id || currentUser?.id || null;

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
      customer_id: resolvedCustomerId,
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

    clearCart();
    await refreshData();
    notify(`Order ${orderNumber} saved to database!`, "success");

    // Send branded Order Confirmation email via Resend (noreply@shodepso.com)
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
    }).catch(() => {
      // non-blocking email delivery
    });

    return {
      id: orderId,
      orderNumber,
      customerId: currentUser?.id || null,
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

  // ================= LIVE REVIEWS =================
  const addReview = async (
    productId: string,
    rating: number,
    comment: string
  ) => {
    const reviewerName = currentUser?.name || "Verified Shopper";
    const { error } = await supabase.from("reviews").insert({
      product_id: productId,
      customer_id: currentUser?.id || null,
      customer_name: reviewerName,
      rating,
      comment,
      verified_purchase: Boolean(currentUser),
    });

    if (error) {
      notify(error.message, "warning");
      return;
    }

    await refreshData();
    notify("Review published!", "success");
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
      notify("Please sign in or create an account first to apply as a Seller.", "warning");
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
          input.description.trim() || input.shortDescription.trim() || input.title.trim(),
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

    // Delete any removed image files from Cloudflare R2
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

    // Cascade delete ALL R2 objects under products/{productId}/ + explicit keys
    const r2Result = await deleteFilesFromR2({
      prefix: `products/${productId}/`,
      keys: target?.imageKeys || [],
    });

    // Clean up local shopper cart / wishlist / compare references
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    setWishlist((prev) => prev.filter((id) => id !== productId));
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

    // Send customer email ONLY when status becomes SHIPPED or DELIVERED
    let emailSent = false;
    if (status === "shipped" || status === "delivered") {
      const parentOrder = orders.find((o) => o.id === orderId);
      const targetItem = parentOrder?.items.find((i) => i.id === itemId);

      let recipientEmail = parentOrder?.customerEmail || "";
      let recipientName = parentOrder?.customerName || "Valued Customer";
      let orderNumber = parentOrder?.orderNumber || "";
      let productTitle = targetItem?.productTitle || "Your SHODEPSO Order";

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
    // Only Super Admin is allowed to rename a store
    if (updates.storeName !== undefined && currentUser?.role === "admin") {
      payload.store_name = updates.storeName.trim();
    }
    if (updates.tagline !== undefined) payload.tagline = updates.tagline;
    if (updates.description !== undefined) payload.description = updates.description;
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

    // Delete replaced logo from R2 to keep bucket tidy
    if (logoKey && existingVendor?.logoR2Key && existingVendor.logoR2Key !== logoKey) {
      await deleteFilesFromR2({ keys: [existingVendor.logoR2Key] });
    }

    await refreshData();
    notify("Store profile & logo updated!", "success");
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

    // Also upgrade vendor owner's profile role to 'vendor' if not admin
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
        settings,
        categories,
        vendors,
        products,
        orders,
        payouts,
        reviews,
        followedVendorIds,
        cart,
        wishlist,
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
