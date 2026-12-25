import {
  CartItem,
  LoyaltyTier,
  STORE_WHATSAPP_URL,
  UserProfile,
  Voucher,
} from '../types';

export function formatPkr(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleDateString('en-PK', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof value === 'string') return formatDateShort(value);
  return '—';
}

export function generateReferenceId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SMR-${y}${m}${d}-${rand}`;
}

export function generateVoucherCode(prefix: string): string {
  const clean = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 5) || 'SM';
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${clean}-${rand}`;
}

export function generateOrderNumber(): string {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `SM-${rand}`;
}

export function generateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  return `SMREF-${clean || 'MEMBER'}`;
}

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isExpired(expiresAt: string): boolean {
  if (!expiresAt) return false;
  const end = new Date(`${expiresAt}T23:59:59`);
  if (Number.isNaN(end.getTime())) return false;
  return end.getTime() < Date.now();
}

export interface VoucherEvaluation {
  valid: boolean;
  discountAmount: number;
  reason?: string;
}

export function evaluateVoucher(
  voucher: Voucher,
  items: CartItem[],
  userId?: string,
  userOrderCount = 0
): VoucherEvaluation {
  if (!voucher.isActive) {
    return { valid: false, discountAmount: 0, reason: 'This voucher is currently inactive.' };
  }
  if (isExpired(voucher.expiresAt)) {
    return { valid: false, discountAmount: 0, reason: `Expired on ${formatDateShort(voucher.expiresAt)}.` };
  }
  if (voucher.usedCount >= voucher.usageLimit) {
    return { valid: false, discountAmount: 0, reason: 'Usage limit has been reached.' };
  }
  if (voucher.assignedUserId && voucher.assignedUserId !== userId) {
    return { valid: false, discountAmount: 0, reason: 'This voucher is assigned to another account.' };
  }
  if (voucher.type === 'first_order' && userOrderCount > 0) {
    return { valid: false, discountAmount: 0, reason: 'Valid for first orders only.' };
  }

  const eligibleCats = voucher.eligibleCategories || [];
  const eligibleSubtotal =
    eligibleCats.length === 0
      ? items.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
      : items
          .filter((item) => eligibleCats.includes(item.product.category))
          .reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  if (eligibleCats.length > 0 && eligibleSubtotal === 0) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Valid only on ${eligibleCats.join(', ')} items.`,
    };
  }

  if (eligibleSubtotal < voucher.minOrderAmount) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Minimum qualifying spend is ${formatPkr(voucher.minOrderAmount)}.`,
    };
  }

  let raw =
    voucher.discountType === 'percentage'
      ? Math.round((eligibleSubtotal * voucher.discountValue) / 100)
      : voucher.discountValue;

  if (voucher.maxDiscount > 0) {
    raw = Math.min(raw, voucher.maxDiscount);
  }
  const discountAmount = Math.min(raw, eligibleSubtotal);
  return { valid: true, discountAmount };
}

export function computeTierForProfile(
  totalSpend: number,
  orderCount: number,
  tiers: LoyaltyTier[]
): { current: LoyaltyTier; next: LoyaltyTier | null; spendProgress: number; orderProgress: number } {
  const sorted = [...tiers].sort((a, b) => a.rank - b.rank);
  let current = sorted[0];
  for (const tier of sorted) {
    if (totalSpend >= tier.minSpend && orderCount >= tier.minOrders) {
      current = tier;
    }
  }
  const idx = sorted.findIndex((t) => t.id === current.id);
  const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null;
  if (!next) {
    return { current, next: null, spendProgress: 100, orderProgress: 100 };
  }
  const spendProgress =
    next.minSpend > 0 ? Math.min(100, Math.round((totalSpend / next.minSpend) * 100)) : 100;
  const orderProgress =
    next.minOrders > 0 ? Math.min(100, Math.round((orderCount / next.minOrders) * 100)) : 100;
  return { current, next, spendProgress, orderProgress };
}

export function buildWhatsappLink(message: string): string {
  return `${STORE_WHATSAPP_URL}?text=${encodeURIComponent(message)}`;
}

export function buildClaimDocId(userId: string, platform: string, target: string): string {
  const cleaned = `${userId}_${platform}_${target}`
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 64);
  let hash = 0;
  const src = `${userId}|${platform}|${target.trim().toLowerCase()}`;
  for (let i = 0; i < src.length; i += 1) {
    hash = (hash * 31 + src.charCodeAt(i)) >>> 0;
  }
  return `clm_${cleaned.slice(0, 32)}_${hash.toString(36)}`;
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isBirthdayWindow(profile: UserProfile | null): boolean {
  if (!profile?.birthday) return false;
  const parts = profile.birthday.split('-');
  const monthStr = parts.length === 3 ? parts[1] : parts[0];
  const birthMonth = Number(monthStr);
  if (!birthMonth || birthMonth < 1 || birthMonth > 12) return false;
  const currentMonth = new Date().getMonth() + 1;
  return currentMonth === birthMonth;
}

export function sanitizeSafeUrl(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getTimestampMillis(value: unknown): number {
  if (!value) return 0;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'string') {
    const t = new Date(value).getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}

