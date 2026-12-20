export type UserRole = "customer" | "vendor" | "admin";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  vendorId?: string;
  city?: string;
}

export type VendorStatus = "approved" | "pending" | "suspended";

export interface Vendor {
  id: string;
  ownerId?: string | null;
  storeName: string;
  slug: string;
  tagline: string;
  description: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  logoR2Key?: string | null;
  logoUrl?: string | null;
  status: VendorStatus;
  verified: boolean;
  commissionRate: number;
  rating: number;
  reviewCount: number;
  followers: number;
  responseRate: number;
  shipOnTime: number;
  joinedAt: string;
  accentInitials: string;
  totalSales: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  commissionRate: number;
  featured: boolean;
}

export interface ProductVariant {
  name: string;
  options: string[];
}

export type ProductStatus = "active" | "pending" | "rejected";

export interface Product {
  id: string;
  vendorId: string;
  categorySlug: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  soldCount: number;
  rating: number;
  reviewCount: number;
  /** Resolved public URLs (from Cloudflare R2 keys stored in Supabase) */
  images: string[];
  /** Raw R2 object keys stored in Supabase */
  imageKeys: string[];
  badge?: "Best Seller" | "New" | "Top Rated" | "Flash Deal" | "Verified" | string;
  isFlashDeal?: boolean;
  flashClaimedPercent?: number;
  freeShipping?: boolean;
  warranty?: string;
  sku: string;
  status: ProductStatus;
  variants: ProductVariant[];
  specs: Record<string, string>;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  vendorId: string;
  quantity: number;
  selectedVariant: string;
}

export type PaymentMethod = "cod" | "bank_transfer" | "card";
export type PaymentStatus = "pending" | "paid" | "awaiting_verification";
export type OrderItemStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface OrderItem {
  id: string;
  productId: string;
  vendorId: string;
  productTitle: string;
  productImage: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  commissionRate: number;
  commissionAmount: number;
  vendorEarning: number;
  status: OrderItemStatus;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    street: string;
    city: string;
    district: string;
    postalCode: string;
  };
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  bankSlipR2Key?: string | null;
  bankSlipUrl?: string | null;
  subtotal: number;
  shippingFee: number;
  total: number;
  items: OrderItem[];
  createdAt: string;
}

export type PayoutStatus = "pending" | "processing" | "paid";

export interface PayoutRequest {
  id: string;
  vendorId: string;
  vendorName: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: PayoutStatus;
  requestedAt: string;
  paidAt?: string | null;
}

export interface ProductReview {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface PlatformSettings {
  announcementText: string;
  freeShippingThreshold: number;
  defaultCommissionRate: number;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroSubtitle: string;
  supportPhone: string;
  supportEmail: string;
}
