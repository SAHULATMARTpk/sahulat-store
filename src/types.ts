export const STORE_NAME = 'SAHULATMART.pk';
export const STORE_ADDRESS = 'Bahawalpur Bypass Chowk, Multan, Punjab, Pakistan.';
export const STORE_WHATSAPP_NUMBER = '03136921973';
export const STORE_WHATSAPP_URL = 'https://wa.me/923136921973';
export const ADMIN_EMAIL = 'raomujahid243@gmail.com';
export const STANDARD_SHIPPING_FEE = 250;

export type AppView = 'shop' | 'rewards' | 'account' | 'contact' | 'admin';

export type VoucherType =
  | 'birthday'
  | 'first_order'
  | 'repeat_order'
  | 'vip'
  | 'festival'
  | 'milestone'
  | 'referral'
  | 'appreciation'
  | 'social_reward';

export type DiscountType = 'percentage' | 'fixed';

export type SocialPlatform =
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'whatsapp_status'
  | 'review'
  | 'ugc_media';

export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export type OrderStatus = 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';

export type WhatsappApiStatus = 'disconnected' | 'pending_verification' | 'configured';

export interface BusinessHourRow {
  day: string;
  open: string;
  close: string;
  closed: boolean;
}

export interface StoreSettings {
  id?: string;
  storeName: string;
  address: string;
  whatsappNumber: string;
  whatsappUrl: string;
  email: string;
  businessHours: BusinessHourRow[];
  whatsappApiStatus: WhatsappApiStatus;
  whatsappApiProvider: string;
  jazzcashApiStatus?: WhatsappApiStatus;
  easypaisaApiStatus?: WhatsappApiStatus;
  birthdayDiscountType: DiscountType;
  birthdayDiscountValue: number;
  birthdayMinOrder: number;
  birthdayMaxDiscount: number;
  birthdayExpiryDays: number;
  birthdayEnabled: boolean;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  description: string;
  imageUrl?: string;
  stock: number;
  inStock: boolean;
  featured: boolean;
  specs: string[];
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  isIncentivized: boolean;
  disclosureText: string;
  createdAt?: unknown;
}

export interface LoyaltyTier {
  id: string;
  name: string;
  rank: number;
  minSpend: number;
  minOrders: number;
  pointsPer100Pkr: number;
  freeShippingThreshold: number;
  birthdayDiscountPct: number;
  specialVoucherNote: string;
  perks: string[];
  updatedAt?: unknown;
}

export interface PlatformRewardRule {
  id: string;
  platform: SocialPlatform;
  label: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  expiryDays: number;
  pointsReward: number;
  cooldownDays: number;
  disclosureRequired: boolean;
  instructions: string;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  birthday: string; // YYYY-MM-DD or MM-DD
  loyaltyPoints: number;
  totalSpend: number;
  orderCount: number;
  tierId: string;
  referralCode: string;
  referredByCode: string;
  referralCount: number;
  shareCount: number;
  lastBirthdayVoucherYear: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Voucher {
  id: string;
  code: string;
  title: string;
  type: VoucherType;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  eligibleCategories: string[];
  usageLimit: number;
  usedCount: number;
  totalDiscountCost: number;
  assignedUserId: string;
  assignedUserEmail: string;
  expiresAt: string; // YYYY-MM-DD
  isActive: boolean;
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SocialSubmission {
  id: string;
  referenceId: string;
  userId: string;
  userName: string;
  userEmail: string;
  platform: SocialPlatform;
  productId: string;
  productName: string;
  postUrl: string;
  proofNote: string;
  claimKey: string;
  disclosureAccepted: boolean;
  mediaConsentAccepted: boolean;
  status: SubmissionStatus;
  adminNote: string;
  issuedVoucherCode: string;
  createdAt?: unknown;
  reviewedAt?: unknown;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  category: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  voucherCode: string;
  discountAmount: number;
  total: number;
  pointsEarned: number;
  paymentMethod: 'cod' | 'bank_transfer';
  paymentStatus?: 'cod_pending' | 'awaiting_verification' | 'unpaid';
  status: OrderStatus;
  createdAt?: unknown;
}

export interface RewardHistoryEntry {
  id: string;
  userId: string;
  userName: string;
  type:
    | 'voucher_issued'
    | 'voucher_used'
    | 'social_approved'
    | 'birthday_gift'
    | 'order_points'
    | 'referral_reward'
    | 'milestone_reward'
    | 'admin_adjustment';
  title: string;
  description: string;
  voucherCode: string;
  pointsDelta: number;
  discountAmount: number;
  createdAt?: unknown;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  topic: 'general' | 'order_support' | 'complaint' | 'rewards' | 'wholesale';
  orderNumber: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt?: unknown;
}
