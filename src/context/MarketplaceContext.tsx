"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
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
  UserRole,
  Vendor,
  VendorStatus,
} from "@/types/marketplace";
import {
  DEMO_USERS,
  INITIAL_CATEGORIES,
  INITIAL_ORDERS,
  INITIAL_PAYOUTS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SETTINGS,
  INITIAL_VENDORS,
} from "@/data/seedData";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/utils";

const STORAGE_KEY = "shodepso_marketplace_v1";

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
  bankSlipName?: string;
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
  imageUrl: string;
  warranty?: string;
  isFlashDeal?: boolean;
  variantName?: string;
  variantOptions?: string;
}

interface MarketplaceContextValue {
  // Status
  isSupabaseLive: boolean;
  hydrated: boolean;
  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem["type"]) => void;

  // User & Auth
  currentUser: UserProfile;
  switchDemoRole: (role: UserRole) => void;
  signInDemoOrSupabase: (email: string, password: string, role?: UserRole) => Promise<void>;
  applyAsVendor: (data: {
    storeName: string;
    ownerName: string;
    email: string;
    phone: string;
    city: string;
    tagline: string;
    description: string;
  }) => Vendor;

  // Data Entities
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
  toggleFollowVendor: (vendorId: string) => void;
  placeOrder: (input: PlaceOrderInput) => Order;
  addReview: (productId: string, rating: number, comment: string) => void;

  // Vendor Actions
  addVendorProduct: (input: NewProductInput) => Product;
  updateProductStockOrPrice: (productId: string, price: number, stock: number) => void;
  deleteProduct: (productId: string) => void;
  updateOrderItemStatus: (orderId: string, itemId: string, status: OrderItemStatus) => void;
  requestPayout: (data: {
    vendorId: string;
    amount: number;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  }) => void;
  updateVendorStoreProfile: (
    vendorId: string,
    updates: Partial<Pick<Vendor, "storeName" | "tagline" | "description" | "city" | "phone">>
  ) => void;

  // Admin Actions
  updateVendorStatus: (vendorId: string, status: VendorStatus, verified?: boolean) => void;
  updateVendorCommission: (vendorId: string, commissionRate: number) => void;
  moderateProduct: (productId: string, status: ProductStatus) => void;
  toggleProductFlashDeal: (productId: string) => void;
  verifyOrderPayment: (orderId: string) => void;
  updatePayoutStatus: (payoutId: string, status: PayoutStatus) => void;
  updatePlatformSettings: (updates: Partial<PlatformSettings>) => void;
  resetDemoData: () => void;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [currentUser, setCurrentUser] = useState<UserProfile>(DEMO_USERS.customer);
  const [settings, setSettings] = useState<PlatformSettings>(INITIAL_SETTINGS);
  const [categories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [vendors, setVendors] = useState<Vendor[]>(INITIAL_VENDORS);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [payouts, setPayouts] = useState<PayoutRequest[]>(INITIAL_PAYOUTS);
  const [reviews, setReviews] = useState<ProductReview[]>(INITIAL_REVIEWS);

  const [cart, setCart] = useState<CartItem[]>([
    { productId: "prd-1", vendorId: "vnd-pulseaudio", quantity: 1, selectedVariant: "Pearl White" },
  ]);
  const [wishlist, setWishlist] = useState<string[]>(["prd-2", "prd-5"]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [followedVendorIds, setFollowedVendorIds] = useState<string[]>(["vnd-techzone"]);

  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickViewProductId, setQuickViewProductId] = useState<string | null>(null);

  const notify = (message: string, type: ToastItem["type"] = "success") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  // Hydrate persisted state from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.settings) setSettings(parsed.settings);
        if (parsed.vendors) setVendors(parsed.vendors);
        if (parsed.products) setProducts(parsed.products);
        if (parsed.orders) setOrders(parsed.orders);
        if (parsed.payouts) setPayouts(parsed.payouts);
        if (parsed.reviews) setReviews(parsed.reviews);
        if (parsed.cart) setCart(parsed.cart);
        if (parsed.wishlist) setWishlist(parsed.wishlist);
        if (parsed.followedVendorIds) setFollowedVendorIds(parsed.followedVendorIds);
        if (parsed.currentUser) setCurrentUser(parsed.currentUser);
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  // Persist state on changes
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          settings,
          vendors,
          products,
          orders,
          payouts,
          reviews,
          cart,
          wishlist,
          followedVendorIds,
          currentUser,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    hydrated,
    settings,
    vendors,
    products,
    orders,
    payouts,
    reviews,
    cart,
    wishlist,
    followedVendorIds,
    currentUser,
  ]);

  // Keyboard shortcut: Ctrl+K / Cmd+K for Instant Smart Search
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

  // Auth / Role helpers
  const switchDemoRole = (role: UserRole) => {
    setCurrentUser(DEMO_USERS[role]);
    notify(`Switched active session to ${role.toUpperCase()} (${DEMO_USERS[role].name})`, "info");
  };

  const signInDemoOrSupabase = async (
    email: string,
    password: string,
    role: UserRole = "customer"
  ) => {
    if (isSupabaseConfigured) {
      const supabase = createClient();
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          notify(error.message, "warning");
          return;
        }
      }
    }
    const base = DEMO_USERS[role];
    setCurrentUser({
      ...base,
      email: email || base.email,
      name: email ? email.split("@")[0].replace(/[._]/g, " ") : base.name,
    });
    notify(`Welcome back to SHODEPSO! Signed in as ${role}.`, "success");
  };

  const applyAsVendor = (data: {
    storeName: string;
    ownerName: string;
    email: string;
    phone: string;
    city: string;
    tagline: string;
    description: string;
  }) => {
    const initials = data.storeName
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const newVendor: Vendor = {
      id: `vnd-${Date.now()}`,
      storeName: data.storeName,
      slug: slugify(data.storeName),
      tagline: data.tagline,
      description: data.description,
      ownerName: data.ownerName,
      email: data.email,
      phone: data.phone,
      city: data.city,
      status: "pending",
      verified: false,
      commissionRate: settings.defaultCommissionRate,
      rating: 0,
      reviewCount: 0,
      followers: 0,
      responseRate: 100,
      shipOnTime: 100,
      joinedAt: new Date().toISOString().slice(0, 10),
      accentInitials: initials || "SH",
      totalSales: 0,
    };
    setVendors((prev) => [newVendor, ...prev]);
    notify(
      `Seller application for "${data.storeName}" submitted! Approve it inside Admin Panel -> Vendors.`,
      "success"
    );
    return newVendor;
  };

  // Cart & Shopping Actions
  const addToCart = (productId: string, selectedVariant?: string, quantity = 1) => {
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
        (i) => !(i.productId === productId && i.selectedVariant === selectedVariant)
      )
    );
  };

  const updateCartQty = (productId: string, selectedVariant: string, quantity: number) => {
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
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        notify("You can compare up to 3 products side-by-side.", "warning");
        return prev;
      }
      notify("Added to side-by-side Compare Tray", "info");
      return [...prev, productId];
    });
  };

  const clearCompare = () => setCompareIds([]);

  const toggleFollowVendor = (vendorId: string) => {
    const isFollowing = followedVendorIds.includes(vendorId);
    setFollowedVendorIds((prev) =>
      isFollowing ? prev.filter((id) => id !== vendorId) : [...prev, vendorId]
    );
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId
          ? { ...v, followers: v.followers + (isFollowing ? -1 : 1) }
          : v
      )
    );
    notify(isFollowing ? "Unfollowed store" : "Following verified store!", "info");
  };

  const placeOrder = (input: PlaceOrderInput): Order => {
    const orderItems = cart
      .map((item, idx) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        const vendor = vendors.find((v) => v.id === product.vendorId);
        const rate = vendor?.commissionRate ?? settings.defaultCommissionRate;
        const lineTotal = product.price * item.quantity;
        const commissionAmount = Math.round((lineTotal * rate) / 100);
        return {
          id: `oi-${Date.now()}-${idx}`,
          productId: product.id,
          vendorId: product.vendorId,
          productTitle: product.title,
          productImage: product.images[0],
          variantLabel: item.selectedVariant,
          quantity: item.quantity,
          unitPrice: product.price,
          commissionRate: rate,
          commissionAmount,
          vendorEarning: lineTotal - commissionAmount,
          status: "pending" as OrderItemStatus,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const subtotal = orderItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const total = subtotal + input.shippingFee;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `SHD-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: currentUser.id,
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
      paymentStatus:
        input.paymentMethod === "card"
          ? "paid"
          : input.paymentMethod === "bank_transfer"
          ? "awaiting_verification"
          : "pending",
      bankSlipName: input.bankSlipName,
      subtotal,
      shippingFee: input.shippingFee,
      total,
      items: orderItems,
      createdAt: new Date().toISOString(),
    };

    setOrders((prev) => [newOrder, ...prev]);

    // Decrement stock & increment sold count
    setProducts((prev) =>
      prev.map((p) => {
        const orderedQty = orderItems
          .filter((i) => i.productId === p.id)
          .reduce((s, i) => s + i.quantity, 0);
        if (!orderedQty) return p;
        return {
          ...p,
          stock: Math.max(0, p.stock - orderedQty),
          soldCount: p.soldCount + orderedQty,
        };
      })
    );

    clearCart();
    notify(`Order ${newOrder.orderNumber} placed successfully!`, "success");
    return newOrder;
  };

  const addReview = (productId: string, rating: number, comment: string) => {
    const newRev: ProductReview = {
      id: `rev-${Date.now()}`,
      productId,
      customerName: currentUser.name,
      rating,
      comment,
      verifiedPurchase: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setReviews((prev) => [newRev, ...prev]);
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const newCount = p.reviewCount + 1;
        const newAvg = Number(((p.rating * p.reviewCount + rating) / newCount).toFixed(1));
        return { ...p, rating: newAvg, reviewCount: newCount };
      })
    );
    notify("Thanks for reviewing! Your verified review is now live.", "success");
  };

  // Vendor Actions
  const addVendorProduct = (input: NewProductInput): Product => {
    const opts = input.variantOptions
      ? input.variantOptions
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : ["Standard"];

    const newProduct: Product = {
      id: `prd-${Date.now()}`,
      vendorId: input.vendorId,
      categorySlug: input.categorySlug,
      title: input.title,
      slug: `${slugify(input.title)}-${Date.now().toString().slice(-4)}`,
      shortDescription: input.shortDescription,
      description: input.description,
      price: input.price,
      compareAtPrice: input.compareAtPrice,
      stock: input.stock,
      soldCount: 0,
      rating: 5.0,
      reviewCount: 0,
      images: [
        input.imageUrl ||
          "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85",
      ],
      badge: input.isFlashDeal ? "Flash Deal" : "New",
      isFlashDeal: Boolean(input.isFlashDeal),
      flashClaimedPercent: input.isFlashDeal ? 15 : undefined,
      freeShipping: input.price >= settings.freeShippingThreshold,
      warranty: input.warranty || "1 Year Seller Warranty",
      sku: `SHD-${Date.now().toString().slice(-6)}`,
      status: "active",
      variants: [{ name: input.variantName || "Option", options: opts }],
      specs: {
        Condition: "Brand New Sealed",
        Warranty: input.warranty || "1 Year Seller Warranty",
        Dispatch: "Islandwide Express (1–3 Days)",
      },
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setProducts((prev) => [newProduct, ...prev]);
    notify(`Published "${newProduct.title}" to SHODEPSO marketplace!`, "success");
    return newProduct;
  };

  const updateProductStockOrPrice = (productId: string, price: number, stock: number) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, price, stock } : p))
    );
    notify("Product inventory updated", "success");
  };

  const deleteProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    notify("Product removed from catalog", "info");
  };

  const updateOrderItemStatus = (
    orderId: string,
    itemId: string,
    status: OrderItemStatus
  ) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              items: order.items.map((item) =>
                item.id === itemId ? { ...item, status } : item
              ),
            }
          : order
      )
    );
    notify(`Order item marked as ${status.toUpperCase()}`, "success");
  };

  const requestPayout = (data: {
    vendorId: string;
    amount: number;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  }) => {
    const vendor = vendors.find((v) => v.id === data.vendorId);
    const req: PayoutRequest = {
      id: `pay-${Date.now()}`,
      vendorId: data.vendorId,
      vendorName: vendor?.storeName || "Seller",
      amount: data.amount,
      bankName: data.bankName,
      accountNumber: data.accountNumber,
      accountHolder: data.accountHolder,
      status: "pending",
      requestedAt: new Date().toISOString().slice(0, 10),
    };
    setPayouts((prev) => [req, ...prev]);
    notify("Payout request sent to SHODEPSO Finance!", "success");
  };

  const updateVendorStoreProfile = (
    vendorId: string,
    updates: Partial<Pick<Vendor, "storeName" | "tagline" | "description" | "city" | "phone">>
  ) => {
    setVendors((prev) =>
      prev.map((v) => (v.id === vendorId ? { ...v, ...updates } : v))
    );
    notify("Storefront profile saved!", "success");
  };

  // Admin Actions
  const updateVendorStatus = (
    vendorId: string,
    status: VendorStatus,
    verified?: boolean
  ) => {
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId
          ? { ...v, status, verified: verified !== undefined ? verified : status === "approved" }
          : v
      )
    );
    notify(`Vendor status changed to ${status.toUpperCase()}`, "success");
  };

  const updateVendorCommission = (vendorId: string, commissionRate: number) => {
    setVendors((prev) =>
      prev.map((v) => (v.id === vendorId ? { ...v, commissionRate } : v))
    );
    notify(`Updated commission rate to ${commissionRate}%`, "info");
  };

  const moderateProduct = (productId: string, status: ProductStatus) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, status } : p))
    );
    notify(`Product marked as ${status.toUpperCase()}`, "success");
  };

  const toggleProductFlashDeal = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              isFlashDeal: !p.isFlashDeal,
              flashClaimedPercent: !p.isFlashDeal ? p.flashClaimedPercent || 45 : undefined,
            }
          : p
      )
    );
    notify("Flash deal spotlight updated!", "info");
  };

  const verifyOrderPayment = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, paymentStatus: "paid" } : o))
    );
    notify("Bank transfer payment verified & marked PAID!", "success");
  };

  const updatePayoutStatus = (payoutId: string, status: PayoutStatus) => {
    setPayouts((prev) =>
      prev.map((p) =>
        p.id === payoutId
          ? {
              ...p,
              status,
              paidAt: status === "paid" ? new Date().toISOString().slice(0, 10) : p.paidAt,
            }
          : p
      )
    );
    notify(`Payout updated to ${status.toUpperCase()}`, "success");
  };

  const updatePlatformSettings = (updates: Partial<PlatformSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
    notify("Platform storefront settings saved live!", "success");
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(INITIAL_SETTINGS);
    setVendors(INITIAL_VENDORS);
    setProducts(INITIAL_PRODUCTS);
    setOrders(INITIAL_ORDERS);
    setPayouts(INITIAL_PAYOUTS);
    setReviews(INITIAL_REVIEWS);
    setCart([
      { productId: "prd-1", vendorId: "vnd-pulseaudio", quantity: 1, selectedVariant: "Pearl White" },
    ]);
    notify("Demo marketplace data reset to defaults", "info");
  };

  return (
    <MarketplaceContext.Provider
      value={{
        isSupabaseLive: isSupabaseConfigured,
        hydrated,
        toasts,
        notify,
        currentUser,
        switchDemoRole,
        signInDemoOrSupabase,
        applyAsVendor,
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
        addVendorProduct,
        updateProductStockOrPrice,
        deleteProduct,
        updateOrderItemStatus,
        requestPayout,
        updateVendorStoreProfile,
        updateVendorStatus,
        updateVendorCommission,
        moderateProduct,
        toggleProductFlashDeal,
        verifyOrderPayment,
        updatePayoutStatus,
        updatePlatformSettings,
        resetDemoData,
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
