"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  Upload,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { ShodepsoLogo } from "@/components/brand/ShodepsoLogo";
import { LiveChatPanel } from "@/components/chat/LiveChatPanel";
import { SellerOverviewDashboard } from "@/components/dashboard/SellerOverviewDashboard";
import { SellerFinanceDashboard } from "@/components/finance/SellerFinanceDashboard";
import { RichOverviewEditor } from "@/components/product/RichOverviewEditor";
import {
  SpecsBuilder,
  specRowsToRecord,
  specsRecordToRows,
  type SpecRow,
} from "@/components/product/SpecsBuilder";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Pagination } from "@/components/ui/Pagination";
import { ReturnStatusChain } from "@/components/ui/ReturnStatusChain";
import {
  useMarketplace,
  type EditableProductImage,
} from "@/context/MarketplaceContext";
import {
  OrderItemStatus,
  Product,
  ProductShippingType,
} from "@/types/marketplace";
import { resolveMediaUrl } from "@/lib/r2";
import { calcDiscountPercent, cn, formatLKR } from "@/lib/utils";

type SellerTab =
  | "overview"
  | "products"
  | "orders"
  | "returns"
  | "requests"
  | "messages"
  | "payouts"
  | "settings";

const NEXT_STATUS: Record<OrderItemStatus, OrderItemStatus | null> = {
  pending: "confirmed",
  confirmed: "packed",
  packed: "shipped",
  shipped: "delivered",
  delivered: null,
  cancelled: null,
};

const PRODUCTS_PER_PAGE = 8;
const ORDERS_PER_PAGE = 6;
const RETURNS_PER_PAGE = 6;

export default function SellerCenterPage() {
  const {
    authLoading,
    currentUser,
    vendors,
    products,
    orders,
    returnRequests,
    buyerRequests,
    submitBuyerOffer,
    categories,
    addVendorProduct,
    updateVendorProduct,
    updateProductStockOrPrice,
    deleteProduct,
    updateOrderItemStatus,
    sellerCancelOrderItem,
    updateReturnStatus,
    inspectReturnedStock,
    getVendorUnreadCount,
    updateVendorStoreProfile,
  } = useMarketplace();

  // Strict ownership isolation: ONLY the actual store owner can open their Seller Center
  const accessibleVendors = useMemo(() => {
    if (!currentUser) return [];
    return vendors.filter((v) => v.ownerId === currentUser.id);
  }, [currentUser, vendors]);

  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<SellerTab>("overview");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Search & Pagination State
  const [productQuery, setProductQuery] = useState("");
  const [productsPage, setProductsPage] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);
  const [returnsPage, setReturnsPage] = useState(1);
  const [returnsFilter, setReturnsFilter] = useState<
    "all" | "return" | "cancellation"
  >("all");

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [epTitle, setEpTitle] = useState("");
  const [epCat, setEpCat] = useState("mobiles-tablets");
  const [epPrice, setEpPrice] = useState("");
  const [epCompare, setEpCompare] = useState("");
  const [epStock, setEpStock] = useState("0");
  const [epShortDesc, setEpShortDesc] = useState("");
  const [epDesc, setEpDesc] = useState("");
  const [epVariants, setEpVariants] = useState<
    { uid: string; name: string; optionsText: string }[]
  >([{ uid: "ep-v-0", name: "Color", optionsText: "Standard" }]);
  const [epWarranty, setEpWarranty] = useState("");
  const [epFlash, setEpFlash] = useState(false);
  const [epShipType, setEpShipType] = useState<ProductShippingType>("standard");
  const [epWeight, setEpWeight] = useState("0.5");
  const [epCustomFee, setEpCustomFee] = useState("0");
  const [epCondition, setEpCondition] = useState("Brand New");
  const [epSpecs, setEpSpecs] = useState<SpecRow[]>([]);
  const [epOrderedImages, setEpOrderedImages] = useState<
    (EditableProductImage & { previewUrl: string; uid: string })[]
  >([]);
  const [epRemovedKeys, setEpRemovedKeys] = useState<string[]>([]);

  // Delete Confirmation Modal State
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Seller Offer on Buyer Request Modal State
  const [sellerOfferReqId, setSellerOfferReqId] = useState<string | null>(null);
  const [sellerOfferPrice, setSellerOfferPrice] = useState("");
  const [sellerOfferEta, setSellerOfferEta] = useState("1–2 Days Express");
  const [sellerOfferProdId, setSellerOfferProdId] = useState("");
  const [sellerOfferMsg, setSellerOfferMsg] = useState("");
  const [sendingSellerOffer, setSendingSellerOffer] = useState(false);

  // Seller Return Stock Inspection Modal (Good Stock vs Bad/Damaged Stock)
  const [inspectModal, setInspectModal] = useState<{
    returnId: string;
    orderNumber: string;
    productTitle: string;
    quantity: number;
    condition: "good" | "bad";
  } | null>(null);
  const [inspectNotes, setInspectNotes] = useState("");
  const [inspectBusy, setInspectBusy] = useState(false);

  // Seller Emergency Order Cancel Modal State
  const [cancelModal, setCancelModal] = useState<{
    orderId: string;
    orderNumber: string;
    itemId: string;
    productTitle: string;
  } | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancellingOrder, setCancellingOrder] = useState(false);

  useEffect(() => {
    if (accessibleVendors.length > 0 && !selectedVendorId) {
      setSelectedVendorId(accessibleVendors[0].id);
    }
  }, [accessibleVendors, selectedVendorId]);

  const vendor =
    accessibleVendors.find((v) => v.id === selectedVendorId) ||
    accessibleVendors[0] ||
    null;

  // Add Product Form State
  const [newTitle, setNewTitle] = useState("");
  const [newCat, setNewCat] = useState("mobiles-tablets");
  const [newPrice, setNewPrice] = useState("");
  const [newCompare, setNewCompare] = useState("");
  const [newStock, setNewStock] = useState("10");
  const [newShortDesc, setNewShortDesc] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImages, setNewImages] = useState<
    { uid: string; file: File; previewUrl: string }[]
  >([]);
  const [newVariants, setNewVariants] = useState<
    { uid: string; name: string; optionsText: string }[]
  >([{ uid: "new-v-0", name: "Color", optionsText: "Standard" }]);
  const [newWarranty, setNewWarranty] = useState("1 Year Seller Warranty");
  const [newFlash, setNewFlash] = useState(false);
  const [newShipType, setNewShipType] = useState<ProductShippingType>("standard");
  const [newWeight, setNewWeight] = useState("0.5");
  const [newCustomFee, setNewCustomFee] = useState("0");
  const [newCondition, setNewCondition] = useState("Brand New");
  const [newSpecs, setNewSpecs] = useState<SpecRow[]>([]);

  // Store Settings State
  const [editStoreName, setEditStoreName] = useState("");
  const [editTagline, setEditTagline] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editLogoFile, setEditLogoFile] = useState<File | null>(null);
  const [editLogoPreview, setEditLogoPreview] = useState<string | null>(null);
  const [savingStore, setSavingStore] = useState(false);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.slug === newCat)) {
      setNewCat(categories[0].slug);
    }
  }, [categories, newCat]);

  useEffect(() => {
    if (vendor) {
      setEditStoreName(vendor.storeName);
      setEditTagline(vendor.tagline);
      setEditCity(vendor.city);
      setEditPhone(vendor.phone);
      setEditDesc(vendor.description);
    }
  }, [vendor]);

  const vendorProducts = useMemo(
    () => products.filter((p) => p.vendorId === vendor?.id),
    [products, vendor?.id]
  );

  const filteredVendorProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return vendorProducts;
    return vendorProducts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categorySlug.toLowerCase().includes(q)
    );
  }, [vendorProducts, productQuery]);

  const paginatedProducts = useMemo(() => {
    const start = (productsPage - 1) * PRODUCTS_PER_PAGE;
    return filteredVendorProducts.slice(start, start + PRODUCTS_PER_PAGE);
  }, [filteredVendorProducts, productsPage]);

  const vendorOrderItems = useMemo(() => {
    return orders.flatMap((order) =>
      order.items
        .filter((item) => item.vendorId === vendor?.id)
        .map((item) => ({ order, item }))
    );
  }, [orders, vendor?.id]);

  const paginatedOrders = useMemo(() => {
    const start = (ordersPage - 1) * ORDERS_PER_PAGE;
    return vendorOrderItems.slice(start, start + ORDERS_PER_PAGE);
  }, [vendorOrderItems, ordersPage]);

  const vendorReturns = useMemo(
    () => returnRequests.filter((r) => r.vendorId === vendor?.id),
    [returnRequests, vendor?.id]
  );

  const filteredVendorReturns = useMemo(() => {
    if (returnsFilter === "all") return vendorReturns;
    return vendorReturns.filter((r) => r.requestType === returnsFilter);
  }, [vendorReturns, returnsFilter]);

  const paginatedReturns = useMemo(() => {
    const start = (returnsPage - 1) * RETURNS_PER_PAGE;
    return filteredVendorReturns.slice(start, start + RETURNS_PER_PAGE);
  }, [filteredVendorReturns, returnsPage]);

  const pendingReturnsCount = vendorReturns.filter(
    (r) => r.requestType === "return" && r.status === "pending"
  ).length;

  const openBuyerRequests = useMemo(
    () =>
      buyerRequests.filter(
        (r) => r.status === "open" && r.customerId !== currentUser?.id
      ),
    [buyerRequests, currentUser?.id]
  );

  const activeOfferReq = useMemo(
    () => buyerRequests.find((r) => r.id === sellerOfferReqId) || null,
    [buyerRequests, sellerOfferReqId]
  );

  const pendingShipCount = vendorOrderItems.filter(
    (x) => x.item.status !== "delivered" && x.item.status !== "cancelled"
  ).length;

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setEpTitle(product.title);
    setEpCat(product.categorySlug);
    setEpPrice(String(product.price));
    setEpCompare(product.compareAtPrice ? String(product.compareAtPrice) : "");
    setEpStock(String(product.stock));
    setEpShortDesc(product.shortDescription);
    setEpDesc(product.description);
    setEpVariants(
      product.variants && product.variants.length > 0
        ? product.variants.map((v, idx) => ({
            uid: `ep-v-${idx}-${v.name}`,
            name: v.name || "Option",
            optionsText: Array.isArray(v.options) ? v.options.join(", ") : "",
          }))
        : [{ uid: "ep-v-0", name: "Color", optionsText: "Standard" }]
    );
    setEpWarranty(product.warranty || "1 Year Seller Warranty");
    setEpFlash(Boolean(product.isFlashDeal));
    setEpShipType(
      product.shippingType || (product.freeShipping ? "free" : "standard")
    );
    setEpWeight(String(product.weightKg ?? 0.5));
    setEpCustomFee(String(product.customShippingFee ?? 0));
    setEpCondition(product.condition || "Brand New");
    setEpSpecs(specsRecordToRows(product.specs));
    setEpOrderedImages(
      (product.imageKeys || []).map((key, idx) => ({
        type: "existing" as const,
        key,
        previewUrl: resolveMediaUrl(key),
        uid: `ex-${idx}-${key}`,
      }))
    );
    setEpRemovedKeys([]);
  };

  const handleEditFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setEpOrderedImages((prev) => [
      ...prev,
      ...files.map((file, idx) => ({
        type: "new" as const,
        file,
        previewUrl: URL.createObjectURL(file),
        uid: `new-${Date.now()}-${idx}-${file.name}`,
      })),
    ]);
    e.target.value = "";
  };

  const moveEditImage = (index: number, direction: -1 | 1) => {
    setEpOrderedImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeEditImage = (uid: string) => {
    setEpOrderedImages((prev) => {
      const target = prev.find((i) => i.uid === uid);
      if (target && target.type === "existing") {
        setEpRemovedKeys((r) => [...r, target.key]);
      }
      return prev.filter((i) => i.uid !== uid);
    });
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || editSaving) return;
    const sellPrice = Number(epPrice) || editingProduct.price;
    const origPrice = epCompare.trim() ? Number(epCompare) : undefined;
    if (origPrice !== undefined && origPrice <= sellPrice) {
      window.alert(
        `Original / Compare Price (${formatLKR(origPrice)}) must be higher than Selling Price (${formatLKR(sellPrice)}) to show a discount.`
      );
      return;
    }
    setEditSaving(true);
    const parsedEditVariants = epVariants
      .map((v) => ({
        name: v.name.trim() || "Option",
        options: v.optionsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }))
      .filter((v) => v.options.length > 0);

    const ok = await updateVendorProduct({
      productId: editingProduct.id,
      categorySlug: epCat,
      title: epTitle,
      shortDescription: epShortDesc,
      description: epDesc,
      price: sellPrice,
      compareAtPrice: origPrice,
      stock: Math.max(0, Number(epStock) || 0),
      orderedImages: epOrderedImages.map((img) =>
        img.type === "existing"
          ? { type: "existing", key: img.key }
          : { type: "new", file: img.file }
      ),
      removedImageKeys: epRemovedKeys,
      warranty: epWarranty,
      isFlashDeal: epFlash,
      shippingType: epShipType,
      weightKg: Math.max(0.1, Number(epWeight) || 0.5),
      customShippingFee: Math.max(0, Number(epCustomFee) || 0),
      condition: epCondition,
      specs: specRowsToRecord(epSpecs),
      variants: parsedEditVariants,
    });
    setEditSaving(false);
    if (ok) {
      setEditingProduct(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct || deleteBusy) return;
    setDeleteBusy(true);
    await deleteProduct(deletingProduct.id);
    setDeleteBusy(false);
    setDeletingProduct(null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setNewImages((prev) => [
      ...prev,
      ...files.map((file, idx) => ({
        uid: `add-${Date.now()}-${idx}-${file.name}`,
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
    e.target.value = "";
  };

  const moveNewImage = (index: number, direction: -1 | 1) => {
    setNewImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeNewImage = (uid: string) => {
    setNewImages((prev) => prev.filter((img) => img.uid !== uid));
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor || !newTitle.trim() || publishing) return;
    if (newImages.length === 0) {
      window.alert("Please select at least 1 product image.");
      return;
    }
    const sellPrice = Number(newPrice) || 1000;
    const origPrice = newCompare.trim() ? Number(newCompare) : undefined;
    if (origPrice !== undefined && origPrice <= sellPrice) {
      window.alert(
        `Original / Compare Price (${formatLKR(origPrice)}) must be higher than Selling Price (${formatLKR(sellPrice)}) to show a discount.`
      );
      return;
    }
    setPublishing(true);
    const parsedNewVariants = newVariants
      .map((v) => ({
        name: v.name.trim() || "Option",
        options: v.optionsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }))
      .filter((v) => v.options.length > 0);

    const created = await addVendorProduct({
      vendorId: vendor.id,
      categorySlug: newCat,
      title: newTitle.trim(),
      shortDescription: newShortDesc.trim() || "Verified SHODEPSO seller item",
      description: newDesc.trim() || newShortDesc.trim() || newTitle.trim(),
      price: sellPrice,
      compareAtPrice: origPrice,
      stock: Number(newStock) || 10,
      imageFiles: newImages.map((i) => i.file),
      warranty: newWarranty,
      isFlashDeal: newFlash,
      shippingType: newShipType,
      weightKg: Math.max(0.1, Number(newWeight) || 0.5),
      customShippingFee: Math.max(0, Number(newCustomFee) || 0),
      condition: newCondition,
      specs: specRowsToRecord(newSpecs),
      variants: parsedNewVariants,
    });
    setPublishing(false);
    if (created) {
      setNewTitle("");
      setNewPrice("");
      setNewCompare("");
      setNewShortDesc("");
      setNewDesc("");
      setNewImages([]);
      setNewShipType("standard");
      setNewWeight("0.5");
      setNewCustomFee("0");
      setNewCondition("Brand New");
      setNewSpecs([]);
      setNewVariants([{ uid: `new-v-${Date.now()}`, name: "Color", optionsText: "Standard" }]);
      setAddModalOpen(false);
      setActiveTab("products");
      setProductsPage(1);
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor || savingStore) return;
    setSavingStore(true);
    await updateVendorStoreProfile(
      vendor.id,
      {
        tagline: editTagline,
        city: editCity,
        phone: editPhone,
        description: editDesc,
      },
      editLogoFile
    );
    setSavingStore(false);
    setEditLogoFile(null);
    setEditLogoPreview(null);
  };

  // ================= AUTH & VENDOR STATUS GUARDS =================
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#22A8E3] animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[32px] bg-white border border-[#22A8E3]/25 p-8 text-center shadow-xl space-y-4">
          <ShodepsoLogo size="md" className="mx-auto" />
          <div className="w-12 h-12 rounded-2xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#091322]">
            Seller Sign-In Required
          </h1>
          <p className="text-xs text-slate-500">
            Sign in with your Supabase account to access your SHODEPSO Seller
            Center and upload products to Cloudflare R2.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              href="/auth"
              className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
            >
              Sign In / Register
            </Link>
            <Link
              href="/"
              className="px-5 py-3 rounded-2xl bg-slate-100 text-[#091322] text-xs font-bold"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[32px] bg-white border border-[#22A8E3]/25 p-8 text-center shadow-xl space-y-4">
          <ShodepsoLogo size="md" className="mx-auto" />
          <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center mx-auto">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#091322]">
            No Seller Store Registered Yet
          </h1>
          <p className="text-xs text-slate-500">
            Open your verified SHODEPSO store in 1 minute to start listing
            products and accepting islandwide orders.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              href="/auth?tab=seller"
              className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
            >
              Register Your Store
            </Link>
            <Link
              href="/"
              className="px-5 py-3 rounded-2xl bg-slate-100 text-[#091322] text-xs font-bold"
            >
              Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (vendor.status !== "approved") {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[32px] bg-white border border-amber-300 p-8 text-center shadow-xl space-y-4">
          <Clock className="w-10 h-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-extrabold text-[#091322]">
            {vendor.storeName} — {vendor.status.toUpperCase()}
          </h1>
          <p className="text-xs text-slate-600">
            Your seller application is currently waiting for Super Admin
            approval. Once approved, you can publish products and manage orders
            here.
          </p>
          <Link
            href="/"
            className="inline-block px-6 py-3 rounded-2xl bg-[#091322] text-white text-xs font-extrabold"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const navItems: {
    id: SellerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    {
      id: "products",
      label: "Products",
      icon: Package,
      badge: vendorProducts.length,
    },
    { id: "orders", label: "Orders", icon: ShoppingBag, badge: pendingShipCount },
    {
      id: "returns",
      label: "Returns & Refunds",
      icon: RotateCcw,
      badge: pendingReturnsCount,
    },
    {
      id: "requests",
      label: "Buyer Requests",
      icon: Megaphone,
      badge: openBuyerRequests.length,
    },
    {
      id: "messages",
      label: "Customer Chat",
      icon: MessageSquare,
      badge: getVendorUnreadCount(vendor.id),
    },
    { id: "payouts", label: "Earnings & Payouts", icon: Wallet },
    { id: "settings", label: "Store Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4FAFE] flex flex-col lg:flex-row">
      {/* Left Midnight Navy Sidebar (Compact Top Bar + Horizontal Pills on Mobile) */}
      <aside className="w-full lg:w-72 bg-[#091322] text-white flex flex-col justify-between shrink-0 border-b lg:border-b-0 lg:border-r border-[#22A8E3]/20">
        <div>
          <div className="px-4 py-3.5 lg:p-6 border-b border-white/10 flex items-center justify-between lg:block">
            <Link href="/">
              <ShodepsoLogo variant="dark" size="sm" />
            </Link>
            <div className="lg:mt-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#22A8E3]/20 text-[#38BDF8] text-[10px] font-extrabold uppercase tracking-wider">
              <Store className="w-3 h-3" /> Live Seller Center
            </div>
          </div>

          <div className="px-4 py-3 lg:p-4 border-b border-white/10 flex items-center justify-between lg:block gap-3">
            <div className="min-w-0">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5 lg:mb-1.5">
                Active Store
              </label>
              {accessibleVendors.length > 1 ? (
                <CustomSelect
                  value={vendor.id}
                  onChange={(val) => {
                    setSelectedVendorId(val);
                    setProductsPage(1);
                    setOrdersPage(1);
                    setReturnsPage(1);
                  }}
                  variant="dark"
                  size="sm"
                  className="w-full"
                  options={accessibleVendors.map((v) => ({
                    value: v.id,
                    label: v.storeName,
                    sublabel: v.status,
                  }))}
                />
              ) : (
                <p className="text-sm font-extrabold text-white truncate">
                  {vendor.storeName}
                </p>
              )}
            </div>
            <Link
              href={`/store/${vendor.slug}`}
              className="lg:mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#38BDF8] hover:underline shrink-0"
            >
              Storefront <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <nav className="p-2.5 lg:p-3 flex lg:flex-col gap-1.5 lg:gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "shrink-0 lg:w-full flex items-center justify-between gap-2 px-3.5 py-2.5 lg:px-4 lg:py-3 rounded-xl lg:rounded-2xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                    active
                      ? "shodepso-cyan-gradient text-white shadow-lg shadow-[#22A8E3]/25"
                      : "text-slate-300 bg-white/5 lg:bg-transparent hover:bg-white/10 hover:text-white"
                  )}
                >
                  <span className="flex items-center gap-2 lg:gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-extrabold",
                        active
                          ? "bg-white/25 text-white"
                          : "bg-[#22A8E3]/20 text-[#38BDF8]"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-white/10 space-y-2">
          <Link
            href="/"
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 transition-colors"
          >
            <span>Back to Storefront</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#38BDF8]" />
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-5 sm:p-8 overflow-y-auto overflow-x-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
          <div className="flex items-center gap-3.5">
            {vendor.logoUrl ? (
              <img
                src={vendor.logoUrl}
                alt={vendor.storeName}
                className="w-12 h-12 rounded-2xl object-cover border border-slate-200 bg-white shadow-xs shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center font-extrabold text-sm shrink-0">
                {vendor.accentInitials}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-[#091322]">
                  {vendor.storeName}
                </h1>
                {vendor.verified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[11px] font-extrabold">
                    <BadgeCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Commission Tier: <strong>{vendor.commissionRate}%</strong> •
                Cloudflare R2 Media Enabled
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-lg shadow-[#22A8E3]/25 hover:brightness-105 cursor-pointer w-fit"
          >
            <Plus className="w-4 h-4" />
            Add Product (R2 Upload)
          </button>
        </div>

        {/* EXECUTIVE STORE OVERVIEW DASHBOARD */}
        {activeTab === "overview" && (
          <SellerOverviewDashboard
            vendor={vendor}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* PRODUCTS WITH SEARCH, EDIT, R2-SYNCED DELETE & PAGINATION */}
        {activeTab === "products" && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-extrabold text-[#091322]">
                  My Product Catalog ({filteredVendorProducts.length})
                </h2>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#22A8E3] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productQuery}
                    onChange={(e) => {
                      setProductQuery(e.target.value);
                      setProductsPage(1);
                    }}
                    placeholder="Search title, SKU, category..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] pl-8 pr-3 py-2 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                  />
                </div>
              </div>

              {filteredVendorProducts.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <p className="text-sm font-bold text-[#091322]">
                    {vendorProducts.length === 0
                      ? "No products yet"
                      : "No products match your search"}
                  </p>
                  {vendorProducts.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setAddModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
                    >
                      Publish Your First Product
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                      <tr>
                        <th className="px-6 py-3.5">Product</th>
                        <th className="px-4 py-3.5">Price</th>
                        <th className="px-4 py-3.5">Stock</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-6 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedProducts.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F9FCFE]">
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-3">
                              <img
                                src={p.images[0]}
                                alt={p.title}
                                className="w-11 h-11 rounded-xl object-cover shrink-0 bg-[#F4FAFE] border border-slate-100"
                              />
                              <div>
                                <p className="font-bold text-[#091322] line-clamp-1 max-w-xs">
                                  {p.title}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  ID: {p.id.slice(0, 8)} • {p.sku}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            <p className="font-extrabold text-[#091322]">
                              {formatLKR(p.price)}
                            </p>
                            {p.compareAtPrice && p.compareAtPrice > p.price && (
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-slate-400 line-through">
                                  {formatLKR(p.compareAtPrice)}
                                </span>
                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-[#EFF8FD] text-[#0E89C2]">
                                  -{calcDiscountPercent(p.price, p.compareAtPrice)}%
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "font-bold tabular-nums",
                                  p.stock === 0 && "text-rose-600"
                                )}
                              >
                                {p.stock}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateProductStockOrPrice(
                                    p.id,
                                    p.price,
                                    p.stock + 5
                                  )
                                }
                                className="px-2 py-0.5 rounded-md bg-[#EFF8FD] hover:bg-[#22A8E3] text-[#0E89C2] hover:text-white text-[10px] font-bold cursor-pointer"
                              >
                                +5
                              </button>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {p.soldCount} sold
                              {(p.damagedStock || 0) > 0 && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-extrabold">
                                  {p.damagedStock} bad stock
                                </span>
                              )}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                "px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase",
                                p.status === "active"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : p.status === "pending"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-rose-50 text-rose-700"
                              )}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EFF8FD] hover:bg-[#22A8E3] text-[#0E89C2] hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                                title="Edit product"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingProduct(p)}
                                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                aria-label="Delete product"
                                title="Delete from Supabase & R2"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <Pagination
              currentPage={productsPage}
              totalItems={filteredVendorProducts.length}
              pageSize={PRODUCTS_PER_PAGE}
              onPageChange={setProductsPage}
              itemLabel="products"
            />
          </div>
        )}

        {/* ORDERS WITH PAGINATION */}
        {activeTab === "orders" && (
          <div className="space-y-4">
            <h2 className="text-base font-extrabold text-[#091322]">
              Order Fulfillment Queue ({vendorOrderItems.length})
            </h2>
            {vendorOrderItems.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-sm text-slate-500">
                No customer orders for this store yet.
              </div>
            ) : (
              <>
                {paginatedOrders.map(({ order, item }) => {
                  const next = NEXT_STATUS[item.status];
                  const awaitingBankVerify =
                    order.paymentMethod === "bank_transfer" &&
                    order.paymentStatus !== "paid";
                  const bankRejected =
                    order.paymentMethod === "bank_transfer" &&
                    order.paymentStatus === "rejected";
                  const itemReturn = vendorReturns.find(
                    (r) => r.orderItemId === item.id && r.requestType === "return"
                  );
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "rounded-3xl bg-white border p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4",
                        awaitingBankVerify && item.status !== "cancelled"
                          ? "border-amber-200/90 bg-amber-50/20"
                          : "border-slate-200/80"
                      )}
                    >
                      <div className="flex items-center gap-4">
                        <img
                          src={item.productImage}
                          alt={item.productTitle}
                          className="w-16 h-16 rounded-2xl object-cover shrink-0"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-[#0E89C2]">
                              {order.orderNumber} • {order.customerName} (
                              {order.shippingAddress.district})
                            </span>
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                                order.paymentMethod === "bank_transfer"
                                  ? order.paymentStatus === "paid"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : bankRejected
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-amber-100 text-amber-800"
                                  : "bg-slate-100 text-slate-600"
                              )}
                            >
                              {order.paymentMethod === "bank_transfer"
                                ? order.paymentStatus === "paid"
                                  ? "Bank Transfer • Verified ✓"
                                  : bankRejected
                                  ? "Bank Slip Rejected"
                                  : "Bank Slip • Pending Admin Verify"
                                : order.paymentMethod.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-sm font-extrabold text-[#091322] mt-0.5">
                            {item.productTitle}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.variantLabel} × {item.quantity} • Earning:{" "}
                            <strong className="text-[#091322]">
                              {formatLKR(item.vendorEarning)}
                            </strong>
                          </p>
                          {item.status === "cancelled" && (
                            <p className="text-[11px] font-extrabold text-rose-600 mt-1">
                              Cancelled by{" "}
                              {(item.cancelledByRole || "user").toUpperCase()}
                              {item.cancelledByName
                                ? ` (${item.cancelledByName})`
                                : ""}
                            </p>
                          )}
                          {itemReturn && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("returns")}
                              className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-extrabold cursor-pointer hover:bg-amber-100"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Return Request: {itemReturn.status.toUpperCase()} → Manage
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={cn(
                            "px-3 py-1.5 rounded-full text-xs font-extrabold uppercase",
                            item.status === "cancelled"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-[#EFF8FD] text-[#0E89C2]"
                          )}
                        >
                          {item.status}
                        </span>
                        {next ? (
                          awaitingBankVerify ? (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border",
                                bankRejected
                                  ? "bg-rose-50 border-rose-200 text-rose-700"
                                  : "bg-amber-50 border-amber-200 text-amber-800"
                              )}
                              title="Only SHODEPSO Admin can verify the bank transfer slip before fulfillment starts"
                            >
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              {bankRejected
                                ? "Bank Slip Rejected — Do Not Ship"
                                : "Awaiting Admin Bank Verification"}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                updateOrderItemStatus(order.id, item.id, next)
                              }
                              className="px-4 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-extrabold transition-colors cursor-pointer capitalize"
                            >
                              Mark as {next}
                            </button>
                          )
                        ) : item.status === "cancelled" ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600">
                            <XCircle className="w-4 h-4" /> Cancelled
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                            <CheckCircle2 className="w-4 h-4" /> Completed
                          </span>
                        )}
                        {item.status !== "delivered" &&
                          item.status !== "cancelled" && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelModal({
                                  orderId: order.id,
                                  orderNumber: order.orderNumber,
                                  itemId: item.id,
                                  productTitle: item.productTitle,
                                });
                                setCancelReason("");
                              }}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                              title="Cancel order upon customer emergency request"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Cancel
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })}

                <Pagination
                  currentPage={ordersPage}
                  totalItems={vendorOrderItems.length}
                  pageSize={ORDERS_PER_PAGE}
                  onPageChange={setOrdersPage}
                  itemLabel="orders"
                />
              </>
            )}
          </div>
        )}

        {/* RETURNS & CANCELLATIONS MANAGEMENT */}
        {activeTab === "returns" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#091322]">
                  Store Returns &amp; Cancellations ({filteredVendorReturns.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Review customer 7-day return requests, approve or reject them,
                  and track refunded or cancelled items.
                </p>
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200 text-xs font-bold w-fit">
                {(
                  [
                    ["all", "All"],
                    ["return", "Returns"],
                    ["cancellation", "Cancellations"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setReturnsFilter(key);
                      setReturnsPage(1);
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                      returnsFilter === key
                        ? "bg-[#091322] text-white"
                        : "text-slate-500 hover:text-[#091322]"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredVendorReturns.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center space-y-2">
                <RotateCcw className="w-8 h-8 text-[#22A8E3]/50 mx-auto" />
                <p className="text-sm font-bold text-[#091322]">
                  No return or cancellation requests yet
                </p>
                <p className="text-xs text-slate-500">
                  When a customer requests a return (within 7 days of delivery)
                  or cancels an order from your store, it will appear here
                  immediately.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {paginatedReturns.map((rr) => {
                    const parentOrder = orders.find((o) => o.id === rr.orderId);
                    return (
                      <div
                        key={rr.id}
                        className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm space-y-3"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <img
                              src={rr.productImage || "/shodepso-logo.png"}
                              alt={rr.productTitle}
                              className="w-16 h-16 rounded-2xl object-cover bg-[#F4FAFE] shrink-0"
                            />
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold text-[#0E89C2]">
                                  {rr.orderNumber}
                                </span>
                                <span
                                  className={cn(
                                    "px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                                    rr.requestType === "return"
                                      ? "bg-amber-50 text-amber-800"
                                      : "bg-rose-50 text-rose-700"
                                  )}
                                >
                                  {rr.requestType}
                                </span>
                                <span className="text-xs font-extrabold text-[#091322] tabular-nums">
                                  {formatLKR(rr.amount)}
                                </span>
                              </div>

                              <p className="text-sm font-extrabold text-[#091322]">
                                {rr.productTitle}
                              </p>

                              {parentOrder && (
                                <p className="text-[11px] font-semibold text-slate-500">
                                  Buyer:{" "}
                                  <strong className="text-[#091322]">
                                    {parentOrder.customerName}
                                  </strong>{" "}
                                  • {parentOrder.customerPhone} •{" "}
                                  {parentOrder.shippingAddress.district}
                                </p>
                              )}

                              <p className="text-xs text-slate-600 bg-[#F7FBFE] border border-slate-100 rounded-xl px-3 py-1.5 mt-1">
                                <span className="font-bold text-[#091322]">
                                  Reason:
                                </span>{" "}
                                {rr.reason}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                Requested on {rr.createdAt}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {rr.requestType === "return" && rr.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateReturnStatus(rr.id, "approved")
                                  }
                                  className="px-3.5 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
                                >
                                  Approve Return
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateReturnStatus(rr.id, "rejected")
                                  }
                                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}

                            {rr.requestType === "return" && rr.status === "approved" && (
                              <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-extrabold">
                                Approved • Awaiting SHODEPSO Admin Refund Release
                              </span>
                            )}
                            {rr.requestType === "return" && rr.status === "refunded" && (
                              <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                                Refunded by Admin
                                {(rr.returnCommissionAmount || 0) > 0
                                  ? ` • ${rr.returnCommissionRate || 5}% Fee (${formatLKR(rr.returnCommissionAmount || 0)})`
                                  : ""}
                              </span>
                            )}
                          </div>
                        </div>

                        <ReturnStatusChain
                          status={rr.status}
                          requestType={rr.requestType}
                        />

                        {/* GOOD STOCK vs BAD/DAMAGED STOCK INSPECTION PANEL */}
                        {rr.requestType === "return" &&
                          (rr.status === "approved" ||
                            rr.status === "refunded") && (
                            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              {(rr.stockCondition || "pending") === "pending" ? (
                                <>
                                  <div>
                                    <p className="text-xs font-extrabold text-[#091322]">
                                      Returned Item Quality Check (Qty:{" "}
                                      {rr.quantity || 1})
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Inspect returned package: mark{" "}
                                      <strong>Good Stock</strong> to add back to
                                      live inventory, or{" "}
                                      <strong>Bad / Damaged</strong> to
                                      quarantine (never restocked).
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setInspectModal({
                                          returnId: rr.id,
                                          orderNumber: rr.orderNumber,
                                          productTitle: rr.productTitle,
                                          quantity: rr.quantity || 1,
                                          condition: "good",
                                        });
                                        setInspectNotes("");
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Good Stock → Restock (+{rr.quantity || 1})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setInspectModal({
                                          returnId: rr.id,
                                          orderNumber: rr.orderNumber,
                                          productTitle: rr.productTitle,
                                          quantity: rr.quantity || 1,
                                          condition: "bad",
                                        });
                                        setInspectNotes("");
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold cursor-pointer"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      Bad / Damaged Stock
                                    </button>
                                  </div>
                                </>
                              ) : rr.stockCondition === "good" ? (
                                <div className="w-full rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span className="font-extrabold text-emerald-800 inline-flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    GOOD STOCK — +{rr.quantity || 1} unit(s)
                                    restocked to live inventory!
                                  </span>
                                  {rr.inspectionNotes && (
                                    <span className="text-[11px] text-emerald-700">
                                      Note: {rr.inspectionNotes}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="w-full rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span className="font-extrabold text-rose-800 inline-flex items-center gap-1.5">
                                    <XCircle className="w-4 h-4 text-rose-600" />
                                    BAD / DAMAGED STOCK — Quarantined (NOT added
                                    to live stock)
                                  </span>
                                  {rr.inspectionNotes && (
                                    <span className="text-[11px] text-rose-700">
                                      Note: {rr.inspectionNotes}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>

                <Pagination
                  currentPage={returnsPage}
                  totalItems={filteredVendorReturns.length}
                  pageSize={RETURNS_PER_PAGE}
                  onPageChange={setReturnsPage}
                  itemLabel="requests"
                />
              </>
            )}
          </div>
        )}

        {/* BUYER REQUESTS LEAD BOARD (REVERSE MARKETPLACE) */}
        {activeTab === "requests" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-[#22A8E3]" />
                  Live Buyer Requests ({openBuyerRequests.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Customers looking to buy right now — send your best offer to
                  win direct sales!
                </p>
              </div>
              <Link
                href="/requests"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EFF8FD] hover:bg-[#dff2fc] text-[#0E89C2] text-xs font-extrabold w-fit"
              >
                Open Public Board <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            {openBuyerRequests.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center space-y-2">
                <Megaphone className="w-8 h-8 text-[#22A8E3]/50 mx-auto" />
                <p className="text-sm font-bold text-[#091322]">
                  No open buyer requests right now
                </p>
                <p className="text-xs text-slate-500">
                  When buyers post requests on the SHODEPSO Reverse Marketplace,
                  they appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {openBuyerRequests.map((req) => {
                  const myOffer = req.offers.find(
                    (o) => o.vendorId === vendor.id
                  );
                  return (
                    <div
                      key={req.id}
                      className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {req.referenceImageUrl && (
                              <img
                                src={req.referenceImageUrl}
                                alt={req.title}
                                className="w-14 h-14 rounded-xl object-cover bg-[#F4FAFE] border border-slate-100 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <span className="text-[10px] font-extrabold uppercase text-[#0E89C2]">
                                {req.district} • {req.createdAt}
                              </span>
                              <h3 className="text-sm font-extrabold text-[#091322] line-clamp-2 mt-0.5">
                                {req.title}
                              </h3>
                              <p className="text-[11px] text-slate-500">
                                Buyer: <strong>{req.customerName}</strong> •{" "}
                                {req.offers.length} offer(s)
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">
                              Max Budget
                            </p>
                            <p className="text-sm font-extrabold text-[#091322] tabular-nums">
                              {formatLKR(req.budgetMax)}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 bg-[#F7FBFE] rounded-xl p-3 border border-slate-100 leading-relaxed">
                          {req.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                        {myOffer ? (
                          <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                            Your Offer: {formatLKR(myOffer.offerPrice)} (
                            {myOffer.status})
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-semibold">
                            No offer sent yet
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setSellerOfferReqId(req.id);
                            setSellerOfferPrice(
                              myOffer
                                ? String(myOffer.offerPrice)
                                : String(Math.round(req.budgetMax * 0.95))
                            );
                            setSellerOfferEta(
                              myOffer?.deliveryEta || "1–2 Days Express"
                            );
                            setSellerOfferProdId(myOffer?.productId || "");
                            setSellerOfferMsg(
                              myOffer?.message ||
                                `Hi ${req.customerName}, we have this ready in stock at ${vendor.storeName}!`
                            );
                          }}
                          className="px-4 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
                        >
                          {myOffer ? "Update Offer" : "Send Offer"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* CUSTOMER MESSAGES (LIVE REALTIME INBOX) */}
        {activeTab === "messages" && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-[#091322]">
                Customer Store Messages &amp; Emergency Cancellation Requests
              </h2>
              <p className="text-xs text-slate-500">
                Reply live to buyers inquiring about products or requesting an
                emergency cancellation on confirmed orders.
              </p>
            </div>
            <LiveChatPanel mode="vendor" vendorId={vendor.id} />
          </div>
        )}

        {/* ADVANCED STORE EARNINGS, 7-DAY ESCROW & PAYOUTS DASHBOARD */}
        {activeTab === "payouts" && <SellerFinanceDashboard vendor={vendor} />}

        {/* SETTINGS (Store Logo Upload + Locked Store Name) */}
        {activeTab === "settings" && (
          <form
            onSubmit={handleSaveStore}
            className="max-w-2xl rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-5"
          >
            <h2 className="text-base font-extrabold text-[#091322]">
              Storefront Profile &amp; Logo
            </h2>

            {/* Store Logo Live Preview & Upload */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-2xl bg-[#F7FBFE] border border-[#22A8E3]/20">
              {editLogoPreview || vendor.logoUrl ? (
                <img
                  src={editLogoPreview || vendor.logoUrl || ""}
                  alt={vendor.storeName}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-[#22A8E3]/40 bg-white shrink-0 shadow-sm"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center font-extrabold text-xl shrink-0">
                  {vendor.accentInitials}
                </div>
              )}

              <div className="flex-1 space-y-2">
                <p className="text-xs font-extrabold text-[#091322]">
                  Store Logo (Cloudflare R2)
                </p>
                <p className="text-[11px] text-slate-500">
                  Upload or replace your store logo anytime — appears on your
                  storefront, verified directory, and product pages.
                </p>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-bold cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {editLogoFile ? editLogoFile.name : "Upload / Change Logo"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setEditLogoFile(f);
                      setEditLogoPreview(f ? URL.createObjectURL(f) : null);
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Locked Store Name */}
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5 mb-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  Store Name (Locked)
                </label>
                <input
                  value={editStoreName}
                  disabled
                  readOnly
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs font-extrabold text-slate-500 cursor-not-allowed"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#22A8E3] shrink-0" />
                  <span>
                    Only SHODEPSO Admin can rename a verified store. To request a
                    store name change, contact{" "}
                    <a
                      href="mailto:support@shodepso.com?subject=Store%20Name%20Change%20Request"
                      className="text-[#0E89C2] font-bold hover:underline"
                    >
                      support@shodepso.com
                    </a>
                    .
                  </span>
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  City
                </label>
                <input
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Support Phone
                </label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Tagline
                </label>
                <input
                  value={editTagline}
                  onChange={(e) => setEditTagline(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
              />
            </div>

            <button
              type="submit"
              disabled={savingStore}
              className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-md shadow-[#22A8E3]/25 cursor-pointer disabled:opacity-60"
            >
              {savingStore ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving &amp; Uploading Logo...
                </>
              ) : (
                "Save Store Profile"
              )}
            </button>
          </form>
        )}
        {/* SELLER RETURN GOOD / BAD STOCK INSPECTION MODAL */}
        {inspectModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
              onClick={() => !inspectBusy && setInspectModal(null)}
            />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (inspectBusy) return;
                setInspectBusy(true);
                const ok = await inspectReturnedStock(
                  inspectModal.returnId,
                  inspectModal.condition,
                  inspectNotes
                );
                setInspectBusy(false);
                if (ok) {
                  setInspectModal(null);
                  setInspectNotes("");
                }
              }}
              className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#091322]">
                  {inspectModal.condition === "good"
                    ? "Confirm Good Stock Restock"
                    : "Quarantine Bad / Damaged Stock"}
                </h3>
                <button
                  type="button"
                  onClick={() => !inspectBusy && setInspectModal(null)}
                  className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                className={cn(
                  "rounded-2xl p-3.5 text-xs space-y-1 border",
                  inspectModal.condition === "good"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border-rose-200 text-rose-900"
                )}
              >
                <p className="font-extrabold">
                  {inspectModal.orderNumber} — {inspectModal.productTitle}
                </p>
                <p>
                  {inspectModal.condition === "good"
                    ? `This will immediately add +${inspectModal.quantity} unit(s) back to your LIVE storefront stock.`
                    : `This will log ${inspectModal.quantity} unit(s) as Bad / Damaged Stock. It will NOT be added back to live sellable stock.`}
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Inspection Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={inspectNotes}
                  onChange={(e) => setInspectNotes(e.target.value)}
                  placeholder={
                    inspectModal.condition === "good"
                      ? "e.g., Sealed box intact, passed QC inspection..."
                      : "e.g., Screen cracked / damaged packaging — cannot resell..."
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={inspectBusy}
                  className={cn(
                    "flex-1 py-2.5 rounded-xl text-white text-xs font-extrabold cursor-pointer disabled:opacity-60",
                    inspectModal.condition === "good"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  )}
                >
                  {inspectBusy
                    ? "Updating DB Inventory..."
                    : inspectModal.condition === "good"
                    ? `Restock +${inspectModal.quantity} to Live Stock`
                    : "Confirm Bad / Damaged Stock"}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-xs font-bold text-[#091322] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SELLER SUBMIT OFFER TO BUYER REQUEST MODAL */}
        {activeOfferReq && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
              onClick={() => !sendingSellerOffer && setSellerOfferReqId(null)}
            />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (sendingSellerOffer) return;
                setSendingSellerOffer(true);
                const ok = await submitBuyerOffer({
                  requestId: activeOfferReq.id,
                  vendorId: vendor.id,
                  offerPrice: Math.max(1, Number(sellerOfferPrice) || 1000),
                  deliveryEta: sellerOfferEta,
                  productId: sellerOfferProdId || null,
                  message: sellerOfferMsg,
                });
                setSendingSellerOffer(false);
                if (ok) setSellerOfferReqId(null);
              }}
              className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#091322]">
                  Send Offer — {vendor.storeName}
                </h3>
                <button
                  type="button"
                  onClick={() => !sendingSellerOffer && setSellerOfferReqId(null)}
                  className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-2xl bg-[#F7FBFE] border border-slate-200 p-3 text-xs">
                <p className="font-extrabold text-[#091322]">
                  {activeOfferReq.title}
                </p>
                <p className="text-slate-500 mt-0.5">
                  Buyer Budget:{" "}
                  <strong>{formatLKR(activeOfferReq.budgetMax)}</strong> •{" "}
                  {activeOfferReq.district}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Offer Price (LKR) *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={sellerOfferPrice}
                    onChange={(e) => setSellerOfferPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2 text-xs font-extrabold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Delivery ETA *
                  </label>
                  <input
                    required
                    value={sellerOfferEta}
                    onChange={(e) => setSellerOfferEta(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2 text-xs font-semibold"
                  />
                </div>
              </div>
              {vendorProducts.length > 0 && (
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Attach Catalog Product (Optional)
                  </label>
                  <CustomSelect
                    value={sellerOfferProdId}
                    onChange={(pid) => {
                      setSellerOfferProdId(pid);
                      const p = vendorProducts.find((x) => x.id === pid);
                      if (p) setSellerOfferPrice(String(p.price));
                    }}
                    className="w-full"
                    options={[
                      { value: "", label: "Custom Offer (No Catalog Link)" },
                      ...vendorProducts.map((p) => ({
                        value: p.id,
                        label: p.title,
                        sublabel: formatLKR(p.price),
                      })),
                    ]}
                  />
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Message to Buyer *
                </label>
                <textarea
                  required
                  rows={3}
                  value={sellerOfferMsg}
                  onChange={(e) => setSellerOfferMsg(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium"
                />
              </div>
              <button
                type="submit"
                disabled={sendingSellerOffer}
                className="w-full py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {sendingSellerOffer ? "Sending Offer..." : "Send Competing Offer"}
              </button>
            </form>
          </div>
        )}

        {/* SELLER EMERGENCY ORDER CANCEL MODAL */}
        {cancelModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
              onClick={() => !cancellingOrder && setCancelModal(null)}
            />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (cancellingOrder) return;
                setCancellingOrder(true);
                const ok = await sellerCancelOrderItem(
                  cancelModal.orderId,
                  cancelModal.itemId,
                  cancelReason
                );
                setCancellingOrder(false);
                if (ok) {
                  setCancelModal(null);
                  setCancelReason("");
                }
              }}
              className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-rose-200 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#091322]">
                  Seller Order Cancellation
                </h3>
                <button
                  type="button"
                  onClick={() => !cancellingOrder && setCancelModal(null)}
                  className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Order <strong>{cancelModal.orderNumber}</strong> —{" "}
                <strong className="text-[#091322]">
                  {cancelModal.productTitle}
                </strong>
                . Cancelling will restore product stock and email the customer
                automatically.
              </p>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Cancellation Reason *
                </label>
                <textarea
                  required
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g., Cancelled upon customer emergency message / out of stock..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium focus:outline-none focus:border-rose-400"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={cancellingOrder}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {cancellingOrder
                    ? "Cancelling & Emailing..."
                    : "Confirm Seller Cancellation"}
                </button>
                <button
                  type="button"
                  onClick={() => setCancelModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-xs font-bold text-[#091322] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* EDIT PRODUCT MODAL (Supabase + Cloudflare R2 Image Management) */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !editSaving && setEditingProduct(null)}
          />
          <div className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-[#091322]">
                  Edit Product
                </h3>
                <p className="text-[11px] text-slate-500">
                  ID: {editingProduct.id.slice(0, 8)} • Updates Supabase &amp;
                  Cloudflare R2
                </p>
              </div>
              <button
                type="button"
                onClick={() => !editSaving && setEditingProduct(null)}
                className="p-2 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditProduct} className="space-y-4 mt-4">
              {/* Unified Reorderable Product Images (Existing R2 + Newly Added) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-600">
                    Product Images ({epOrderedImages.length}) — Arrange Order
                  </label>
                  <span className="text-[10px] text-slate-400">
                    #1 = Cover • #2 = Hover Angle
                  </span>
                </div>

                {epOrderedImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 mb-3">
                    {epOrderedImages.map((img, idx) => (
                      <div
                        key={img.uid}
                        className={cn(
                          "relative rounded-2xl overflow-hidden border-2 bg-[#F7FBFE]",
                          idx === 0
                            ? "border-[#22A8E3]"
                            : img.type === "new"
                            ? "border-emerald-400"
                            : "border-slate-200"
                        )}
                      >
                        <img
                          src={img.previewUrl}
                          alt=""
                          className="w-full aspect-square object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#22A8E3] text-white text-[9px] font-extrabold">
                            COVER
                          </span>
                        )}
                        {idx === 1 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#091322]/85 text-[#38BDF8] text-[9px] font-extrabold">
                            HOVER
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeEditImage(img.uid)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer shadow"
                          title="Remove image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="flex items-center justify-between bg-[#091322]/90 px-1.5 py-1 text-white">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveEditImage(idx, -1)}
                            className="p-0.5 rounded hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                            title="Move left"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <span className="text-[10px] font-bold">#{idx + 1}</span>
                          <button
                            type="button"
                            disabled={idx === epOrderedImages.length - 1}
                            onClick={() => moveEditImage(idx, 1)}
                            className="p-0.5 rounded hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                            title="Move right"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#22A8E3]/40 rounded-xl p-3 bg-[#F7FBFE] hover:bg-[#EFF8FD] cursor-pointer text-xs font-bold text-[#091322]">
                  <ImagePlus className="w-4 h-4 text-[#22A8E3]" />
                  <span>Add More Product Photos (R2 Upload)</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleEditFilesSelect}
                  />
                </label>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Product Title
                </label>
                <input
                  required
                  value={epTitle}
                  onChange={(e) => setEpTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Category
                  </label>
                  <CustomSelect
                    value={epCat}
                    onChange={setEpCat}
                    className="w-full"
                    options={categories.map((c) => ({
                      value: c.slug,
                      label: c.name,
                    }))}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Stock
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={epStock}
                    onChange={(e) => setEpStock(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Selling Price (Customer Pays)
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={epPrice}
                    onChange={(e) => setEpPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Original / Cut Price (Optional)
                  </label>
                  <input
                    type="number"
                    value={epCompare}
                    onChange={(e) => setEpCompare(e.target.value)}
                    placeholder="Higher than selling price"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                  {epCompare.trim() && Number(epCompare) > Number(epPrice) && (
                    <p className="text-[10px] font-extrabold text-[#0E89C2] mt-1">
                      Discount badge: -
                      {calcDiscountPercent(Number(epPrice), Number(epCompare))}%
                      OFF
                    </p>
                  )}
                  {epCompare.trim() && Number(epCompare) <= Number(epPrice) && (
                    <p className="text-[10px] font-bold text-amber-600 mt-1">
                      Must be higher than Selling Price ({formatLKR(Number(epPrice) || 0)})
                    </p>
                  )}
                </div>
              </div>

              {/* Multi-Variant Groups Builder (Color, Size, Storage, etc.) */}
              <div className="rounded-2xl border border-[#22A8E3]/25 bg-[#F7FBFE] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-[#091322]">
                      Product Variants ({epVariants.length} group
                      {epVariants.length === 1 ? "" : "s"})
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Add multiple labels like <strong>Color</strong> +{" "}
                      <strong>Size</strong> (e.g., Red, Black + 34, 35, 36)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {[
                      { label: "Color", sample: "Red, Black, White" },
                      { label: "Size", sample: "34, 35, 36, 37, 38" },
                      { label: "Storage", sample: "128GB, 256GB, 512GB" },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setEpVariants((prev) => [
                            ...prev,
                            {
                              uid: `ep-v-${Date.now()}-${preset.label}`,
                              name: preset.label,
                              optionsText: preset.sample,
                            },
                          ])
                        }
                        className="px-2 py-1 rounded-lg bg-white hover:bg-[#EFF8FD] border border-slate-200 text-[10px] font-extrabold text-[#0E89C2] cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setEpVariants((prev) => [
                          ...prev,
                          {
                            uid: `ep-v-${Date.now()}`,
                            name: "",
                            optionsText: "",
                          },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#091322] hover:bg-[#22A8E3] text-white text-[10px] font-extrabold cursor-pointer"
                    >
                      + Custom
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {epVariants.map((row, idx) => {
                    const chips = row.optionsText
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    return (
                      <div
                        key={row.uid}
                        className="rounded-xl bg-white border border-slate-200 p-2.5 space-y-2"
                      >
                        <div className="grid grid-cols-12 gap-2 items-end">
                          <div className="col-span-4">
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Label #{idx + 1}
                            </label>
                            <input
                              value={row.name}
                              onChange={(e) =>
                                setEpVariants((prev) =>
                                  prev.map((item) =>
                                    item.uid === row.uid
                                      ? { ...item, name: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="e.g., Color or Size"
                              className="w-full rounded-lg border border-slate-200 bg-[#F7FBFE] px-2.5 py-2 text-xs font-bold text-[#091322]"
                            />
                          </div>
                          <div className="col-span-7">
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Options (comma-separated)
                            </label>
                            <input
                              value={row.optionsText}
                              onChange={(e) =>
                                setEpVariants((prev) =>
                                  prev.map((item) =>
                                    item.uid === row.uid
                                      ? { ...item, optionsText: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="e.g., Red, Black, White"
                              className="w-full rounded-lg border border-slate-200 bg-[#F7FBFE] px-2.5 py-2 text-xs font-semibold text-[#091322]"
                            />
                          </div>
                          <div className="col-span-1 flex justify-end">
                            <button
                              type="button"
                              disabled={epVariants.length <= 1}
                              onClick={() =>
                                setEpVariants((prev) =>
                                  prev.filter((item) => item.uid !== row.uid)
                                )
                              }
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                              title="Remove variant group"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {chips.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            {chips.map((c) => (
                              <span
                                key={c}
                                className="px-2 py-0.5 rounded-md bg-[#EFF8FD] text-[#091322] text-[10px] font-bold"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Delivery Mode & Package Weight (Daraz Standard) */}
              <div className="rounded-2xl bg-[#F7FBFE] border border-[#22A8E3]/25 p-3.5 space-y-3">
                <p className="text-xs font-extrabold text-[#091322] inline-flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#22A8E3]" />
                  Delivery &amp; Courier Configuration
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      Shipping Mode
                    </label>
                    <CustomSelect
                      value={epShipType}
                      onChange={(val) =>
                        setEpShipType(val as ProductShippingType)
                      }
                      variant="white"
                      className="w-full"
                      options={[
                        {
                          value: "standard",
                          label: "Standard Courier (District + Weight)",
                        },
                        {
                          value: "free",
                          label: "Free Shipping (Seller Sponsored)",
                        },
                        {
                          value: "flat",
                          label: "Custom Flat Delivery Fee",
                        },
                        {
                          value: "digital",
                          label: "Digital / Service (Rs. 0)",
                        },
                      ]}
                    />
                  </div>

                  {epShipType === "standard" && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Package Weight (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0.1}
                        value={epWeight}
                        onChange={(e) => setEpWeight(e.target.value)}
                        placeholder="0.5"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                      />
                    </div>
                  )}

                  {epShipType === "flat" && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Flat Delivery Fee (LKR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={epCustomFee}
                        onChange={(e) => setEpCustomFee(e.target.value)}
                        placeholder="1500"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Warranty
                </label>
                <input
                  value={epWarranty}
                  onChange={(e) => setEpWarranty(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Short Highlight
                </label>
                <input
                  required
                  value={epShortDesc}
                  onChange={(e) => setEpShortDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Product Overview (Rich Formatting + Live Preview)
                </label>
                <RichOverviewEditor
                  value={epDesc}
                  onChange={setEpDesc}
                />
              </div>

              <SpecsBuilder
                condition={epCondition}
                onConditionChange={setEpCondition}
                rows={epSpecs}
                onChange={setEpSpecs}
              />

              <label className="flex items-center gap-2 text-xs font-bold text-[#091322] cursor-pointer">
                <input
                  type="checkbox"
                  checked={epFlash}
                  onChange={(e) => setEpFlash(e.target.checked)}
                  className="accent-[#22A8E3] w-4 h-4"
                />
                Feature in Live Flash Drops
              </label>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={editSaving}
                  className="flex-1 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {editSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving Changes...
                    </>
                  ) : (
                    "Save Product Updates"
                  )}
                </button>
                <button
                  type="button"
                  disabled={editSaving}
                  onClick={() => setEditingProduct(null)}
                  className="px-5 py-3 rounded-2xl bg-slate-100 text-[#091322] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL (Supabase + Cloudflare R2 Cascade) */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !deleteBusy && setDeletingProduct(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-rose-200 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#091322]">
                  Delete Product Permanently?
                </h3>
                <p className="text-xs text-slate-500 line-clamp-1">
                  {deletingProduct.title}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              This will permanently remove the product record from{" "}
              <strong>Supabase</strong> and delete all{" "}
              <strong>{deletingProduct.imageKeys.length || 1} image(s)</strong>{" "}
              stored under <code>products/{deletingProduct.id.slice(0, 8)}…</code>{" "}
              in <strong>Cloudflare R2</strong>.
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {deleteBusy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting DB &amp; R2...
                  </>
                ) : (
                  "Yes, Delete Permanently"
                )}
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-[#091322] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD NEW PRODUCT MODAL */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !publishing && setAddModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-[#091322]">
                  Publish Product to Supabase + R2
                </h3>
                <p className="text-[11px] text-slate-500">
                  Images upload directly to R2 under{" "}
                  <code>products/&#123;product_id&#125;/...</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4 mt-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-600">
                    Product Images ({newImages.length}) — Arrange Order
                  </label>
                  <span className="text-[10px] text-slate-400">
                    #1 = Cover • #2 = Hover Angle
                  </span>
                </div>
                <label className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-[#22A8E3]/45 rounded-2xl p-4 bg-[#F7FBFE] hover:bg-[#EFF8FD] cursor-pointer transition-colors">
                  <ImagePlus className="w-6 h-6 text-[#22A8E3]" />
                  <span className="text-xs font-extrabold text-[#091322]">
                    {newImages.length > 0
                      ? `Add more photos (${newImages.length} selected)`
                      : "Click to select product photos (PNG / JPG / WebP)"}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Use ← / → arrows below to reorder cover &amp; gallery images
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                </label>

                {newImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 mt-3">
                    {newImages.map((img, idx) => (
                      <div
                        key={img.uid}
                        className={cn(
                          "relative rounded-2xl overflow-hidden border-2 bg-[#F7FBFE]",
                          idx === 0 ? "border-[#22A8E3]" : "border-slate-200"
                        )}
                      >
                        <img
                          src={img.previewUrl}
                          alt="Preview"
                          className="w-full aspect-square object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#22A8E3] text-white text-[9px] font-extrabold">
                            COVER
                          </span>
                        )}
                        {idx === 1 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#091322]/85 text-[#38BDF8] text-[9px] font-extrabold">
                            HOVER
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeNewImage(img.uid)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer shadow"
                          title="Remove image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="flex items-center justify-between bg-[#091322]/90 px-1.5 py-1 text-white">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveNewImage(idx, -1)}
                            className="p-0.5 rounded hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                            title="Move left"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <span className="text-[10px] font-bold">#{idx + 1}</span>
                          <button
                            type="button"
                            disabled={idx === newImages.length - 1}
                            onClick={() => moveNewImage(idx, 1)}
                            className="p-0.5 rounded hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                            title="Move right"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Product Title
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Samsung Galaxy A56 5G (256GB)"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Category
                  </label>
                  <CustomSelect
                    value={newCat}
                    onChange={setNewCat}
                    className="w-full"
                    options={categories.map((c) => ({
                      value: c.slug,
                      label: c.name,
                    }))}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Stock Quantity
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Selling Price (Customer Pays)
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="12990"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Original / Cut Price (Optional)
                  </label>
                  <input
                    type="number"
                    value={newCompare}
                    onChange={(e) => setNewCompare(e.target.value)}
                    placeholder="15990 (higher than selling)"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                  {newCompare.trim() && Number(newCompare) > Number(newPrice) && (
                    <p className="text-[10px] font-extrabold text-[#0E89C2] mt-1">
                      Discount badge: -
                      {calcDiscountPercent(Number(newPrice), Number(newCompare))}%
                      OFF
                    </p>
                  )}
                  {newCompare.trim() && Number(newCompare) <= Number(newPrice) && (
                    <p className="text-[10px] font-bold text-amber-600 mt-1">
                      Must be higher than Selling Price
                    </p>
                  )}
                </div>
              </div>

              {/* Multi-Variant Groups Builder (Color, Size, Storage, etc.) */}
              <div className="rounded-2xl border border-[#22A8E3]/25 bg-[#F7FBFE] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-[#091322]">
                      Product Variants ({newVariants.length} group
                      {newVariants.length === 1 ? "" : "s"})
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Add multiple labels like <strong>Color</strong> +{" "}
                      <strong>Size</strong> (e.g., Red, Black + 34, 35, 36)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {[
                      { label: "Color", sample: "Red, Black, White" },
                      { label: "Size", sample: "34, 35, 36, 37, 38" },
                      { label: "Storage", sample: "128GB, 256GB, 512GB" },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setNewVariants((prev) => [
                            ...prev,
                            {
                              uid: `new-v-${Date.now()}-${preset.label}`,
                              name: preset.label,
                              optionsText: preset.sample,
                            },
                          ])
                        }
                        className="px-2 py-1 rounded-lg bg-white hover:bg-[#EFF8FD] border border-slate-200 text-[10px] font-extrabold text-[#0E89C2] cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setNewVariants((prev) => [
                          ...prev,
                          {
                            uid: `new-v-${Date.now()}`,
                            name: "",
                            optionsText: "",
                          },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#091322] hover:bg-[#22A8E3] text-white text-[10px] font-extrabold cursor-pointer"
                    >
                      + Custom
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {newVariants.map((row, idx) => {
                    const chips = row.optionsText
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    return (
                      <div
                        key={row.uid}
                        className="rounded-xl bg-white border border-slate-200 p-2.5 space-y-2"
                      >
                        <div className="grid grid-cols-12 gap-2 items-end">
                          <div className="col-span-4">
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Label #{idx + 1}
                            </label>
                            <input
                              value={row.name}
                              onChange={(e) =>
                                setNewVariants((prev) =>
                                  prev.map((item) =>
                                    item.uid === row.uid
                                      ? { ...item, name: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="e.g., Color or Size"
                              className="w-full rounded-lg border border-slate-200 bg-[#F7FBFE] px-2.5 py-2 text-xs font-bold text-[#091322]"
                            />
                          </div>
                          <div className="col-span-7">
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Options (comma-separated)
                            </label>
                            <input
                              value={row.optionsText}
                              onChange={(e) =>
                                setNewVariants((prev) =>
                                  prev.map((item) =>
                                    item.uid === row.uid
                                      ? { ...item, optionsText: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="e.g., Red, Black, White"
                              className="w-full rounded-lg border border-slate-200 bg-[#F7FBFE] px-2.5 py-2 text-xs font-semibold text-[#091322]"
                            />
                          </div>
                          <div className="col-span-1 flex justify-end">
                            <button
                              type="button"
                              disabled={newVariants.length <= 1}
                              onClick={() =>
                                setNewVariants((prev) =>
                                  prev.filter((item) => item.uid !== row.uid)
                                )
                              }
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                              title="Remove variant group"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {chips.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            {chips.map((c) => (
                              <span
                                key={c}
                                className="px-2 py-0.5 rounded-md bg-[#EFF8FD] text-[#091322] text-[10px] font-bold"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Delivery Mode & Package Weight (Daraz Standard) */}
              <div className="rounded-2xl bg-[#F7FBFE] border border-[#22A8E3]/25 p-3.5 space-y-3">
                <p className="text-xs font-extrabold text-[#091322] inline-flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#22A8E3]" />
                  Delivery &amp; Courier Configuration
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      Shipping Mode
                    </label>
                    <CustomSelect
                      value={newShipType}
                      onChange={(val) =>
                        setNewShipType(val as ProductShippingType)
                      }
                      variant="white"
                      className="w-full"
                      options={[
                        {
                          value: "standard",
                          label: "Standard Courier (District + Weight)",
                        },
                        {
                          value: "free",
                          label: "Free Shipping (Seller Sponsored)",
                        },
                        {
                          value: "flat",
                          label: "Custom Flat Delivery Fee",
                        },
                        {
                          value: "digital",
                          label: "Digital / Service (Rs. 0)",
                        },
                      ]}
                    />
                  </div>

                  {newShipType === "standard" && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Package Weight (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0.1}
                        value={newWeight}
                        onChange={(e) => setNewWeight(e.target.value)}
                        placeholder="0.5"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                      />
                    </div>
                  )}

                  {newShipType === "flat" && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Flat Delivery Fee (LKR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newCustomFee}
                        onChange={(e) => setNewCustomFee(e.target.value)}
                        placeholder="1500"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Warranty
                </label>
                <input
                  value={newWarranty}
                  onChange={(e) => setNewWarranty(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Short Highlight
                </label>
                <input
                  required
                  value={newShortDesc}
                  onChange={(e) => setNewShortDesc(e.target.value)}
                  placeholder="Key highlights shown to buyers"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Product Overview (Rich Formatting + Live Preview)
                </label>
                <RichOverviewEditor
                  value={newDesc}
                  onChange={setNewDesc}
                />
              </div>

              <SpecsBuilder
                condition={newCondition}
                onConditionChange={setNewCondition}
                rows={newSpecs}
                onChange={setNewSpecs}
              />

              <label className="flex items-center gap-2 text-xs font-bold text-[#091322] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newFlash}
                  onChange={(e) => setNewFlash(e.target.checked)}
                  className="accent-[#22A8E3] w-4 h-4"
                />
                Feature in Live Flash Drops
              </label>

              <button
                type="submit"
                disabled={publishing}
                className="w-full py-3.5 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {publishing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Uploading to R2 &amp; Saving to Supabase...
                  </>
                ) : (
                  "Publish Product Live"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
