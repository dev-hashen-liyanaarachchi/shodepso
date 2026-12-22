export type UserRole = "customer" | "vendor" | "admin";

export interface SavedAddress {
  street: string;
  city: string;
  district: string;
  postalCode: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  vendorId?: string;
  city?: string;
  defaultAddress?: SavedAddress | null;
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
export type ProductShippingType = "standard" | "free" | "flat" | "digital";

export interface ShippingZone {
  id: string;
  district: string;
  zoneGroup: string;
  baseFee: number;
  extraPerKg: number;
  eta: string;
  active: boolean;
  sortOrder: number;
}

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
  damagedStock?: number;
  soldCount: number;
  rating: number;
  reviewCount: number;
  images: string[];
  imageKeys: string[];
  badge?: "Best Seller" | "New" | "Top Rated" | "Flash Deal" | "Verified" | string;
  isFlashDeal?: boolean;
  isStageSpotlight?: boolean;
  flashClaimedPercent?: number;
  freeShipping?: boolean;
  shippingType?: ProductShippingType;
  weightKg?: number;
  customShippingFee?: number;
  condition?: string;
  warranty?: string;
  sku: string;
  status: ProductStatus;
  variants: ProductVariant[];
  specs: Record<string, string>;
  createdAt: string;
}

export interface CartItem {
  id?: string;
  productId: string;
  vendorId: string;
  quantity: number;
  selectedVariant: string;
}

export type PaymentMethod = "cod" | "bank_transfer" | "card";
export type PaymentStatus =
  | "pending"
  | "paid"
  | "awaiting_verification"
  | "rejected"
  | "refunded";
export type EscrowStatus =
  | "pending_payment"
  | "in_escrow"
  | "released"
  | "refunded"
  | "cancelled";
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
  deliveredAt?: string | null;
  updatedAt?: string | null;
  cancelledByRole?: string | null;
  cancelledByName?: string | null;
  escrowStatus?: EscrowStatus;
  escrowReleaseAt?: string | null;
  returnCommissionRate?: number;
  returnCommissionAmount?: number;
  refundedAmount?: number;
  refundedAt?: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: SavedAddress;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentVerifiedAt?: string | null;
  paymentReference?: string | null;
  paymentRejectionReason?: string | null;
  codCollectedAmount?: number | null;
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
  referenceNo?: string | null;
  requestedAt: string;
  paidAt?: string | null;
}

export interface ProductReview {
  id: string;
  productId: string;
  customerId?: string | null;
  customerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export type ReturnRequestType = "return" | "cancellation";
export type ReturnRequestStatus = "pending" | "approved" | "refunded" | "rejected";
export type ReturnStockCondition = "pending" | "good" | "bad";

export interface ReturnRequest {
  id: string;
  orderId: string;
  orderItemId: string;
  orderNumber: string;
  customerId: string;
  vendorId: string;
  productTitle: string;
  productImage: string;
  amount: number;
  quantity?: number;
  requestType: ReturnRequestType;
  reason: string;
  status: ReturnRequestStatus;
  stockCondition?: ReturnStockCondition;
  restocked?: boolean;
  inspectedAt?: string | null;
  inspectionNotes?: string | null;
  actorRole?: string | null;
  actorName?: string | null;
  refundReference?: string | null;
  refundedAt?: string | null;
  returnCommissionRate?: number;
  returnCommissionAmount?: number;
  createdAt: string;
}

export interface FinancialLedgerEntry {
  id: string;
  entryType:
    | "payment_verified"
    | "cod_collected"
    | "bank_slip_rejected"
    | "return_refund"
    | "payout_requested"
    | "payout_paid";
  orderId?: string | null;
  orderItemId?: string | null;
  orderNumber?: string | null;
  vendorId?: string | null;
  vendorName?: string | null;
  productId?: string | null;
  productTitle?: string | null;
  paymentMethod?: PaymentMethod | null;
  grossAmount: number;
  commissionAmount: number;
  returnCommissionAmount: number;
  sellerNetAmount: number;
  referenceNo?: string | null;
  notes?: string | null;
  actorName?: string | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actorId?: string | null;
  actorName: string;
  actorEmail: string;
  actorRole: "customer" | "vendor" | "admin" | "system";
  entityType: string;
  entityId: string;
  orderNumber?: string | null;
  vendorId?: string | null;
  vendorName?: string | null;
  summary: string;
  reason?: string;
  createdAt: string;
}

export type ConversationType =
  | "vendor_chat"
  | "admin_complaint"
  | "admin_vendor_chat";
export type ConversationStatus = "open" | "resolved" | "closed";

export interface Conversation {
  id: string;
  conversationType: ConversationType;
  customerId: string;
  customerName: string;
  customerEmail: string;
  vendorId?: string | null;
  vendorName?: string | null;
  subject: string;
  orderNumber?: string | null;
  status: ConversationStatus;
  lastMessage: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: UserRole;
  senderName: string;
  body: string;
  deliveredAt?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export type BuyerRequestStatus = "open" | "fulfilled" | "closed";
export type BuyerOfferStatus = "pending" | "accepted" | "declined";

export interface BuyerRequestOffer {
  id: string;
  requestId: string;
  vendorId: string;
  vendorName: string;
  vendorSlug: string;
  vendorVerified: boolean;
  offerPrice: number;
  deliveryEta: string;
  productId?: string | null;
  message: string;
  status: BuyerOfferStatus;
  createdAt: string;
}

export interface BuyerRequest {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  description: string;
  categorySlug: string;
  budgetMax: number;
  district: string;
  referenceImageR2Key?: string | null;
  referenceImageUrl?: string | null;
  status: BuyerRequestStatus;
  acceptedOfferId?: string | null;
  offersCount: number;
  offers: BuyerRequestOffer[];
  createdAt: string;
}

export type LiveStageMode = "spotlight" | "flash" | "bestsellers" | "newest";

export interface PlatformSettings {
  announcementText: string;
  freeShippingThreshold: number;
  freeShippingEnabled?: boolean;
  extraKgFee?: number;
  defaultCommissionRate: number;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroSubtitle: string;
  supportPhone: string;
  supportEmail: string;
  stageDefaultMode?: LiveStageMode;
  escrowHoldDays?: number;
  returnCommissionShare?: number;
}
