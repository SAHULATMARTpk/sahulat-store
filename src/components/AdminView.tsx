import { FormEvent, useEffect, useState } from 'react';
import { Check, Download, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import {
  ADMIN_EMAIL,
  BusinessHourRow,
  ContactMessage,
  DiscountType,
  LoyaltyTier,
  Order,
  PlatformRewardRule,
  Product,
  RewardHistoryEntry,
  SocialSubmission,
  StoreSettings,
  UserProfile,
  Voucher,
  VoucherType,
  WhatsappApiStatus,
} from '../types';
import { PRODUCT_CATEGORIES, VOUCHER_TYPE_LABELS } from '../lib/defaults';
import {
  adminApproveSocialSubmission,
  adminCreateVoucher,
  adminDeleteProduct,
  adminDeleteVoucher,
  adminIssueReferralReward,
  adminRejectSocialSubmission,
  adminSaveLoyaltyTier,
  adminSavePlatformReward,
  adminSaveProduct,
  adminSaveStoreSettings,
  adminToggleVoucher,
  adminUpdateMessageStatus,
  adminUpdateOrderStatus,
  initializeStoreSeedData,
  loadAdminDashboardData,
} from '../lib/storeService';
import {
  addDaysIso,
  exportToCsv,
  formatDateShort,
  formatPkr,
  formatTimestamp,
  generateVoucherCode,
  sanitizeSafeUrl,
} from '../lib/utils';

interface AdminViewProps {
  profile: UserProfile | null;
  isAdmin: boolean;
  isDbInitialized: boolean;
  products: Product[];
  tiers: LoyaltyTier[];
  platformRewards: PlatformRewardRule[];
  settings: StoreSettings;
  onRefreshPublic: () => Promise<void>;
  onRequestSignIn: () => void;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'vouchers'
  | 'claims'
  | 'loyalty'
  | 'customers'
  | 'settings';

export function AdminView({
  profile,
  isAdmin,
  isDbInitialized,
  products,
  tiers,
  platformRewards,
  settings,
  onRefreshPublic,
  onRequestSignIn,
}: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [submissions, setSubmissions] = useState<SocialSubmission[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [history, setHistory] = useState<RewardHistoryEntry[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [claimFilter, setClaimFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [notice, setNotice] = useState('');
  const [seeding, setSeeding] = useState(false);

  // Product / Inventory form state
  const [editingProdId, setEditingProdId] = useState('');
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState('Kitchen');
  const [pPrice, setPPrice] = useState(0);
  const [pComparePrice, setPComparePrice] = useState(0);
  const [pStock, setPStock] = useState(10);
  const [pImageUrl, setPImageUrl] = useState('');
  const [pSpecs, setPSpecs] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pInStock, setPInStock] = useState(true);

  // Create voucher form
  const [vCode, setVCode] = useState('');
  const [vTitle, setVTitle] = useState('');
  const [vType, setVType] = useState<VoucherType>('festival');
  const [vDiscountType, setVDiscountType] = useState<DiscountType>('percentage');
  const [vDiscountValue, setVDiscountValue] = useState(10);
  const [vMinOrder, setVMinOrder] = useState(2500);
  const [vMaxDiscount, setVMaxDiscount] = useState(1500);
  const [vUsageLimit, setVUsageLimit] = useState(50);
  const [vExpiresAt, setVExpiresAt] = useState(addDaysIso(60));
  const [vCategories, setVCategories] = useState<string[]>([]);
  const [vAssignedUid, setVAssignedUid] = useState('');
  const [vDesc, setVDesc] = useState('');

  // Editable local drafts for tiers, platforms, settings
  const [tierDrafts, setTierDrafts] = useState<LoyaltyTier[]>(tiers);
  const [ruleDrafts, setRuleDrafts] = useState<PlatformRewardRule[]>(platformRewards);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);

  useEffect(() => {
    setTierDrafts(tiers);
  }, [tiers]);
  useEffect(() => {
    setRuleDrafts(platformRewards);
  }, [platformRewards]);
  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  async function refreshAdmin() {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await loadAdminDashboardData();
      setVouchers(data.vouchers);
      setSubmissions(data.submissions);
      setUsers(data.users);
      setHistory(data.history);
      setMessages(data.messages);
      setOrders(data.orders);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to load admin records.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) {
      refreshAdmin();
    }
  }, [isAdmin]);

  if (!profile) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-20">
        <div className="max-w-lg bg-white border border-[#E5E3DE] rounded-xl p-8 space-y-5">
          <p className="text-xs font-medium text-[#63605A]">Admin dashboard</p>
          <h1 className="font-display text-3xl text-[#18181B]">Sign in to manage store &amp; rewards</h1>
          <p className="text-sm text-[#63605A]">
            Only authorized store administrators can access product inventory, orders, voucher creation, claim approvals, loyalty rules, and customer reports.
          </p>
          <button
            type="button"
            onClick={onRequestSignIn}
            className="px-5 py-3 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-20">
        <div className="max-w-lg bg-white border border-[#E5E3DE] rounded-xl p-8 space-y-3">
          <p className="text-xs font-medium text-[#63605A]">Restricted area</p>
          <h1 className="font-display text-2xl text-[#18181B]">Administrator access required</h1>
          <p className="text-sm text-[#63605A] leading-relaxed">
            You are signed in as <span className="font-mono text-xs">{profile.email}</span>. Management access is restricted to verified store admins ({ADMIN_EMAIL}).
          </p>
        </div>
      </div>
    );
  }

  const totalDiscountCost = vouchers.reduce((sum, v) => sum + (v.totalDiscountCost || 0), 0);
  const totalRedemptions = vouchers.reduce((sum, v) => sum + (v.usedCount || 0), 0);
  const pendingClaims = submissions.filter((s) => s.status === 'pending').length;
  const totalPointsIssued = users.reduce((sum, u) => sum + (u.loyaltyPoints || 0), 0);
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  const topSharers = [...users]
    .sort((a, b) => (b.shareCount || 0) - (a.shareCount || 0))
    .slice(0, 5);
  const topReferrers = [...users]
    .sort((a, b) => (b.referralCount || 0) - (a.referralCount || 0))
    .slice(0, 5);

  const filteredClaims = submissions.filter((s) => claimFilter === 'all' || s.status === claimFilter);

  async function handleSeed() {
    setSeeding(true);
    setNotice('');
    try {
      await initializeStoreSeedData();
      await onRefreshPublic();
      await refreshAdmin();
      setNotice('Store catalog, 5 loyalty tiers, 6 platform reward rules, settings, and sample vouchers initialized in Firestore.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Initialization failed.');
    } finally {
      setSeeding(false);
    }
  }

  function resetProductForm() {
    setEditingProdId('');
    setPName('');
    setPCategory('Kitchen');
    setPPrice(0);
    setPComparePrice(0);
    setPStock(10);
    setPImageUrl('');
    setPSpecs('');
    setPDescription('');
    setPInStock(true);
  }

  function startEditProduct(p: Product) {
    setEditingProdId(p.id);
    setPName(p.name);
    setPCategory(p.category);
    setPPrice(p.price);
    setPComparePrice(p.compareAtPrice || 0);
    setPStock(p.stock);
    setPImageUrl(p.imageUrl || '');
    setPSpecs((p.specs || []).join(', '));
    setPDescription(p.description);
    setPInStock(p.inStock);
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    if (!pName.trim() || !pCategory.trim()) return;
    try {
      const slug = pName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 80);
      await adminSaveProduct({
        id: editingProdId,
        slug,
        name: pName.trim(),
        category: pCategory.trim(),
        price: Number(pPrice),
        compareAtPrice: Number(pComparePrice) > 0 ? Number(pComparePrice) : undefined,
        stock: Number(pStock),
        inStock: pInStock && Number(pStock) > 0,
        featured: true,
        imageUrl: pImageUrl.trim(),
        description: pDescription.trim() || pName.trim(),
        specs: pSpecs
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
      });
      setNotice(editingProdId ? `Updated "${pName.trim()}".` : `Added product "${pName.trim()}".`);
      resetProductForm();
      await onRefreshPublic();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to save product.');
    }
  }

  async function handleCreateVoucher(e: FormEvent) {
    e.preventDefault();
    const code = (vCode.trim() || generateVoucherCode(vType.slice(0, 3))).toUpperCase();
    const assignedUser = users.find((u) => u.uid === vAssignedUid);
    try {
      const created = await adminCreateVoucher({
        code,
        title: vTitle.trim() || `${VOUCHER_TYPE_LABELS[vType]} Voucher`,
        type: vType,
        discountType: vDiscountType,
        discountValue: Number(vDiscountValue),
        minOrderAmount: Number(vMinOrder),
        maxDiscount: Number(vMaxDiscount),
        eligibleCategories: vCategories,
        usageLimit: Math.max(1, Number(vUsageLimit)),
        assignedUserId: assignedUser?.uid || '',
        assignedUserEmail: assignedUser?.email || '',
        expiresAt: vExpiresAt,
        isActive: true,
        description: vDesc.trim() || `${VOUCHER_TYPE_LABELS[vType]} discount configured by admin.`,
      });
      setVouchers((prev) => [created, ...prev]);
      setVCode('');
      setVTitle('');
      setVDesc('');
      setVAssignedUid('');
      setVCategories([]);
      setNotice(`Created voucher ${created.code}.`);
      await onRefreshPublic();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not create voucher.');
    }
  }

  async function handleApproveClaim(sub: SocialSubmission) {
    const rule = ruleDrafts.find((r) => r.platform === sub.platform);
    if (!rule) return;
    const targetUser = users.find((u) => u.uid === sub.userId);
    try {
      const voucher = await adminApproveSocialSubmission(
        sub,
        rule,
        `Approved by ${profile?.displayName || 'Admin'}`,
        targetUser
      );
      setNotice(`Approved ${sub.referenceId} and issued unique voucher ${voucher.code}.`);
      await refreshAdmin();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Approval failed.');
    }
  }

  async function handleRejectClaim(sub: SocialSubmission) {
    try {
      await adminRejectSocialSubmission(sub.id, 'Submission link or disclosure could not be verified.');
      setNotice(`Rejected ${sub.referenceId}.`);
      await refreshAdmin();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Rejection failed.');
    }
  }

  async function handleAwardReferral(referredUser: UserProfile) {
    const code = (referredUser.referredByCode || '').trim().toUpperCase();
    const referrer = users.find((u) => u.referralCode.toUpperCase() === code && u.uid !== referredUser.uid);
    if (!referrer) {
      setNotice(`No matching referrer account found for code ${code}.`);
      return;
    }
    try {
      const issued = await adminIssueReferralReward(referrer, referredUser, 500, 3000, 250);
      setNotice(`Issued referral voucher ${issued.code} and +250 pts to ${referrer.displayName}.`);
      await refreshAdmin();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to issue referral reward.');
    }
  }

  function updateHourRow(index: number, patch: Partial<BusinessHourRow>) {
    setSettingsDraft((prev) => ({
      ...prev,
      businessHours: prev.businessHours.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    }));
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E3DE] pb-6">
        <div>
          <p className="text-xs font-medium text-[#63605A]">
            Admin console · Firebase Firestore {isDbInitialized ? '(Live)' : '(Not initialized yet)'}
          </p>
          <h1 className="font-display text-3xl text-[#18181B] mt-1">
            SAHULATMART.pk Operations
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="px-4 py-2 text-xs font-medium border border-[#E5E3DE] bg-white text-[#18181B] rounded-lg hover:bg-[#F2F0EC] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {seeding ? 'Initializing...' : 'Initialize Store Data'}
          </button>
          <button
            type="button"
            onClick={refreshAdmin}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#27272A] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {!isDbInitialized && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 leading-relaxed">
          Firestore collections are currently empty, so the storefront is displaying default fallback products and vouchers. Click <strong>Initialize Store Data</strong> above once to save live products, tiers, platform reward rules, settings, and sample vouchers to Firebase Firestore.
        </div>
      )}

      {notice && (
        <div className="p-3.5 bg-[#ECF5F0] border border-[#C6DFD1] rounded-lg text-xs text-[#0F5132] flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="p-1 cursor-pointer" aria-label="Dismiss">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-5 border-b border-[#E5E3DE] overflow-x-auto">
        {(
          [
            ['overview', 'Overview'],
            ['products', `Products (${products.length})`],
            ['orders', `Orders (${orders.length})`],
            ['vouchers', `Vouchers (${vouchers.length})`],
            ['claims', `Claims (${pendingClaims})`],
            ['loyalty', 'Loyalty & Rules'],
            ['customers', `Customers (${users.length})`],
            ['settings', 'Settings'],
          ] as [AdminTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === id
                ? 'border-[#0F5132] text-[#18181B]'
                : 'border-transparent text-[#63605A] hover:text-[#18181B]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 tabular-nums">
            <div className="bg-white border border-[#E5E3DE] rounded-xl p-5">
              <p className="text-xs text-[#63605A]">Order volume</p>
              <p className="font-mono text-xl font-medium text-[#18181B] mt-1">
                {formatPkr(totalRevenue)}
              </p>
              <p className="text-[11px] text-[#63605A] mt-1">{orders.length} total orders</p>
            </div>
            <div className="bg-white border border-[#E5E3DE] rounded-xl p-5">
              <p className="text-xs text-[#63605A]">Voucher discount cost</p>
              <p className="font-mono text-xl font-medium text-[#18181B] mt-1">
                {formatPkr(totalDiscountCost)}
              </p>
              <p className="text-[11px] text-[#63605A] mt-1">{totalRedemptions} redemptions</p>
            </div>
            <div className="bg-white border border-[#E5E3DE] rounded-xl p-5">
              <p className="text-xs text-[#63605A]">Pending social claims</p>
              <p className="font-mono text-xl font-medium text-[#18181B] mt-1">{pendingClaims}</p>
              <p className="text-[11px] text-[#63605A] mt-1">{submissions.length} submitted</p>
            </div>
            <div className="bg-white border border-[#E5E3DE] rounded-xl p-5">
              <p className="text-xs text-[#63605A]">Loyalty points issued</p>
              <p className="font-mono text-xl font-medium text-[#0F5132] mt-1">
                {totalPointsIssued.toLocaleString('en-PK')}
              </p>
              <p className="text-[11px] text-[#63605A] mt-1">{users.length} registered members</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'sahulatmart-orders.csv',
                  orders.map((o) => ({
                    OrderNumber: o.orderNumber,
                    Customer: o.customerName,
                    Phone: o.customerPhone,
                    Address: o.shippingAddress,
                    Subtotal: o.subtotal,
                    Shipping: o.shippingFee,
                    Discount: o.discountAmount,
                    Voucher: o.voucherCode,
                    Total: o.total,
                    PaymentMethod: o.paymentMethod,
                    PaymentStatus: o.paymentStatus || '',
                    Status: o.status,
                  }))
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E5E3DE] rounded-lg hover:bg-[#F2F0EC] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Orders CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'sahulatmart-vouchers.csv',
                  vouchers.map((v) => ({
                    Code: v.code,
                    Type: v.type,
                    DiscountType: v.discountType,
                    DiscountValue: v.discountValue,
                    MinOrder: v.minOrderAmount,
                    MaxDiscount: v.maxDiscount,
                    Used: v.usedCount,
                    Limit: v.usageLimit,
                    DiscountCostPKR: v.totalDiscountCost,
                    ExpiresAt: v.expiresAt,
                    Active: v.isActive,
                  }))
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E5E3DE] rounded-lg hover:bg-[#F2F0EC] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Vouchers CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'sahulatmart-social-claims.csv',
                  submissions.map((s) => ({
                    ReferenceId: s.referenceId,
                    Customer: s.userName,
                    Platform: s.platform,
                    Product: s.productName,
                    Status: s.status,
                    PostUrl: s.postUrl,
                    VoucherIssued: s.issuedVoucherCode,
                  }))
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E5E3DE] rounded-lg hover:bg-[#F2F0EC] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Social Claims CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'sahulatmart-reward-history.csv',
                  history.map((h) => ({
                    Customer: h.userName,
                    Type: h.type,
                    Title: h.title,
                    VoucherCode: h.voucherCode,
                    PointsDelta: h.pointsDelta,
                    DiscountPKR: h.discountAmount,
                  }))
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E5E3DE] rounded-lg hover:bg-[#F2F0EC] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Reward History CSV
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg text-[#18181B]">Top Sharing Customers</h2>
              {topSharers.length === 0 ? (
                <p className="text-xs text-[#63605A]">No customer records yet.</p>
              ) : (
                <div className="divide-y divide-[#E5E3DE] text-sm">
                  {topSharers.map((u) => (
                    <div key={u.uid} className="py-2.5 flex justify-between tabular-nums">
                      <span className="text-[#18181B]">{u.displayName}</span>
                      <span className="font-mono text-xs text-[#63605A]">{u.shareCount || 0} approved shares</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg text-[#18181B]">Top Referring Customers</h2>
              {topReferrers.length === 0 ? (
                <p className="text-xs text-[#63605A]">No customer records yet.</p>
              ) : (
                <div className="divide-y divide-[#E5E3DE] text-sm">
                  {topReferrers.map((u) => (
                    <div key={u.uid} className="py-2.5 flex justify-between tabular-nums">
                      <span className="text-[#18181B]">{u.displayName}</span>
                      <span className="font-mono text-xs text-[#63605A]">{u.referralCount || 0} referrals</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS & INVENTORY */}
      {tab === 'products' && (
        <div className="space-y-8">
          <form onSubmit={handleSaveProduct} className="bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl text-[#18181B]">
                {editingProdId ? 'Edit Product & Inventory' : 'Add New Product'}
              </h2>
              {editingProdId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs text-[#63605A] hover:text-[#18181B] cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Product name</span>
                <input
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Ceramic Tea Set"
                  required
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Category</span>
                <input
                  type="text"
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value)}
                  placeholder="Homeware"
                  required
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Price (PKR)</span>
                <input
                  type="number"
                  min={0}
                  value={pPrice}
                  onChange={(e) => setPPrice(Number(e.target.value))}
                  required
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Stock qty</span>
                <input
                  type="number"
                  min={0}
                  value={pStock}
                  onChange={(e) => setPStock(Number(e.target.value))}
                  required
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Compare-at price (optional)</span>
                <input
                  type="number"
                  min={0}
                  value={pComparePrice}
                  onChange={(e) => setPComparePrice(Number(e.target.value))}
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Image path or URL</span>
                <input
                  type="text"
                  value={pImageUrl}
                  onChange={(e) => setPImageUrl(e.target.value)}
                  placeholder="/src/assets/images/..."
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Specs (comma separated)</span>
                <input
                  type="text"
                  value={pSpecs}
                  onChange={(e) => setPSpecs(e.target.value)}
                  placeholder="900 ml, 1-year warranty"
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="text-xs text-[#63605A]">Description</span>
              <textarea
                value={pDescription}
                onChange={(e) => setPDescription(e.target.value)}
                rows={2}
                required
                className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-[#63605A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pInStock}
                  onChange={(e) => setPInStock(e.target.checked)}
                  className="accent-[#0F5132]"
                />
                Available for sale (in stock)
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] cursor-pointer whitespace-nowrap"
              >
                {editingProdId ? 'Update Product' : 'Save Product'}
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#E5E3DE] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[720px]">
              <thead>
                <tr className="border-b border-[#E5E3DE] text-xs text-[#63605A]">
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right">Price</th>
                  <th className="py-3 px-4 font-medium text-right">Stock</th>
                  <th className="py-3 px-4 font-medium text-right">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DE] tabular-nums">
                {products.map((prod) => (
                  <tr key={prod.id}>
                    <td className="py-3 px-4 font-medium text-[#18181B]">{prod.name}</td>
                    <td className="py-3 px-4 text-xs text-[#63605A]">{prod.category}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs">{formatPkr(prod.price)}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs">{prod.stock}</td>
                    <td className="py-3 px-4 text-right text-xs text-[#63605A]">
                      {prod.inStock && prod.stock > 0 ? 'In stock' : 'Out of stock'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEditProduct(prod)}
                        aria-label={`Edit ${prod.name}`}
                        className="p-1 text-[#63605A] hover:text-[#0F5132] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${prod.name}`}
                        onClick={async () => {
                          try {
                            await adminDeleteProduct(prod.id);
                            await onRefreshPublic();
                            setNotice(`Deleted product "${prod.name}".`);
                          } catch (err) {
                            setNotice(err instanceof Error ? err.message : 'Unable to delete product.');
                          }
                        }}
                        className="p-1 text-[#63605A] hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <p className="text-sm text-[#63605A] py-8">No orders have been placed yet.</p>
          ) : (
            <div className="bg-white border border-[#E5E3DE] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[820px]">
                <thead>
                  <tr className="border-b border-[#E5E3DE] text-xs text-[#63605A]">
                    <th className="py-3 px-4 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Items</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-4 font-medium">Payment</th>
                    <th className="py-3 px-4 font-medium">Fulfillment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DE] tabular-nums">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 px-4">
                        <p className="font-mono text-xs font-medium text-[#18181B]">{o.orderNumber}</p>
                        <p className="text-[11px] text-[#63605A]">{formatTimestamp(o.createdAt)}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="text-[#18181B] font-medium">{o.customerName}</p>
                        <p className="text-[#63605A]">{o.customerPhone}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#63605A]">
                        {o.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs">
                        <p className="text-[#18181B]">{formatPkr(o.total)}</p>
                        {o.discountAmount > 0 && (
                          <p className="text-[11px] text-[#0F5132]">-{formatPkr(o.discountAmount)}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#63605A]">
                        <p>{o.paymentMethod === 'cod' ? 'COD' : 'Bank Transfer'}</p>
                        <p className="text-[11px]">{(o.paymentStatus || 'cod_pending').replace('_', ' ')}</p>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={o.status}
                          onChange={async (e) => {
                            const nextStatus = e.target.value as Order['status'];
                            try {
                              const result = await adminUpdateOrderStatus(o.id, nextStatus, o.paymentStatus);
                              const suffix =
                                result.stockAction === 'restored'
                                  ? ' (stock restored)'
                                  : result.stockAction === 'deducted'
                                  ? ' (stock re-deducted)'
                                  : '';
                              setNotice(`Order ${o.orderNumber} updated to ${nextStatus}${suffix}.`);
                              await refreshAdmin();
                              if (result.stockAction !== 'none') {
                                await onRefreshPublic();
                              }
                            } catch (err) {
                              setNotice(err instanceof Error ? err.message : 'Unable to update order status.');
                            }
                          }}
                          className="text-xs border border-[#E5E3DE] rounded px-2 py-1.5 bg-[#F9F8F6]"
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="processing">Processing</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VOUCHERS */}
      {tab === 'vouchers' && (
        <div className="space-y-8">
          <form onSubmit={handleCreateVoucher} className="bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-xl text-[#18181B]">Create Discount Voucher</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Code (blank = auto)</span>
                <input
                  type="text"
                  value={vCode}
                  onChange={(e) => setVCode(e.target.value.toUpperCase())}
                  placeholder="EID2027"
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Title</span>
                <input
                  type="text"
                  value={vTitle}
                  onChange={(e) => setVTitle(e.target.value)}
                  placeholder="Eid Festival Special"
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                  required
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Voucher type</span>
                <select
                  value={vType}
                  onChange={(e) => setVType(e.target.value as VoucherType)}
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                >
                  {Object.entries(VOUCHER_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Assign to customer</span>
                <select
                  value={vAssignedUid}
                  onChange={(e) => setVAssignedUid(e.target.value)}
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                >
                  <option value="">All eligible customers</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Discount type</span>
                <select
                  value={vDiscountType}
                  onChange={(e) => setVDiscountType(e.target.value as DiscountType)}
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (PKR)</option>
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Value</span>
                <input
                  type="number"
                  min={1}
                  value={vDiscountValue}
                  onChange={(e) => setVDiscountValue(Number(e.target.value))}
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Min order (PKR)</span>
                <input
                  type="number"
                  min={0}
                  value={vMinOrder}
                  onChange={(e) => setVMinOrder(Number(e.target.value))}
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Max discount (PKR)</span>
                <input
                  type="number"
                  min={0}
                  value={vMaxDiscount}
                  onChange={(e) => setVMaxDiscount(Number(e.target.value))}
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Usage limit</span>
                <input
                  type="number"
                  min={1}
                  value={vUsageLimit}
                  onChange={(e) => setVUsageLimit(Number(e.target.value))}
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Expiry date</span>
                <input
                  type="date"
                  value={vExpiresAt}
                  onChange={(e) => setVExpiresAt(e.target.value)}
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                  required
                />
              </label>
              <div className="space-y-1">
                <span className="text-xs text-[#63605A] block">Eligible categories (empty = all)</span>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(
                    new Set([
                      ...PRODUCT_CATEGORIES.filter((c) => c !== 'All'),
                      ...products.map((p) => p.category).filter(Boolean),
                    ])
                  ).map((cat) => {
                    const selected = vCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setVCategories((prev) =>
                            selected ? prev.filter((c) => c !== cat) : [...prev, cat]
                          )
                        }
                        className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                          selected
                            ? 'bg-[#0F5132] text-white border-[#0F5132]'
                            : 'bg-white text-[#63605A] border-[#E5E3DE]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Create Voucher
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#E5E3DE] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[780px]">
              <thead>
                <tr className="border-b border-[#E5E3DE] text-xs text-[#63605A]">
                  <th className="py-3 px-4 font-medium">Code</th>
                  <th className="py-3 px-4 font-medium">Title / Type</th>
                  <th className="py-3 px-4 font-medium text-right">Discount</th>
                  <th className="py-3 px-4 font-medium text-right">Usage</th>
                  <th className="py-3 px-4 font-medium text-right">Cost</th>
                  <th className="py-3 px-4 font-medium text-right">Expires</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E3DE] tabular-nums">
                {vouchers.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 px-4 font-mono text-xs font-medium text-[#18181B]">{v.code}</td>
                    <td className="py-3 px-4">
                      <p className="text-[#18181B]">{v.title}</p>
                      <p className="text-xs text-[#63605A]">
                        {VOUCHER_TYPE_LABELS[v.type]} · {v.assignedUserEmail || 'Public'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-[#0F5132]">
                      {v.discountType === 'percentage' ? `${v.discountValue}%` : formatPkr(v.discountValue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs">
                      {v.usedCount}/{v.usageLimit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs">
                      {formatPkr(v.totalDiscountCost || 0)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-[#63605A]">
                      {formatDateShort(v.expiresAt)}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminToggleVoucher(v);
                            await refreshAdmin();
                            await onRefreshPublic();
                          } catch (err) {
                            setNotice(err instanceof Error ? err.message : 'Unable to update voucher.');
                          }
                        }}
                        className="text-xs font-medium text-[#0F5132] hover:underline cursor-pointer"
                      >
                        {v.isActive ? 'Pause' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${v.code}`}
                        onClick={async () => {
                          try {
                            await adminDeleteVoucher(v.id);
                            await refreshAdmin();
                            await onRefreshPublic();
                          } catch (err) {
                            setNotice(err instanceof Error ? err.message : 'Unable to delete voucher.');
                          }
                        }}
                        className="p-1 text-[#63605A] hover:text-red-700 cursor-pointer align-middle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SOCIAL CLAIMS */}
      {tab === 'claims' && (
        <div className="space-y-5">
          <div className="flex items-center gap-1 p-1 bg-[#F2F0EC] rounded-lg w-fit">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setClaimFilter(status)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  claimFilter === status ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#63605A]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {filteredClaims.length === 0 ? (
            <p className="text-sm text-[#63605A] py-8">No social reward requests match this filter.</p>
          ) : (
            <div className="bg-white border border-[#E5E3DE] rounded-xl divide-y divide-[#E5E3DE]">
              {filteredClaims.map((sub) => {
                const safeHref = sanitizeSafeUrl(sub.postUrl);
                return (
                  <div key={sub.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-[#63605A] tabular-nums">
                        <span className="font-mono text-[#18181B] font-medium">{sub.referenceId}</span>
                        {' · '}
                        <span className="capitalize">{sub.platform.replace('_', ' ')}</span>
                        {' · '}
                        <span className="capitalize font-medium">{sub.status}</span>
                        {' · '}
                        {formatTimestamp(sub.createdAt)}
                      </p>
                      <p className="text-sm font-medium text-[#18181B]">
                        {sub.userName} ({sub.userEmail}) — {sub.productName}
                      </p>
                      {safeHref ? (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#0F5132] hover:underline break-all block"
                        >
                          {safeHref}
                        </a>
                      ) : (
                        sub.postUrl && (
                          <span className="text-xs text-red-700 block">
                            Blocked unsafe link format.
                          </span>
                        )
                      )}
                      {sub.proofNote && <p className="text-xs text-[#63605A]">{sub.proofNote}</p>}
                      {sub.issuedVoucherCode && (
                        <p className="text-xs font-mono text-[#0F5132]">
                          Voucher issued: {sub.issuedVoucherCode}
                        </p>
                      )}
                    </div>

                    {sub.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleApproveClaim(sub)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve &amp; Issue
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectClaim(sub)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E5E3DE] text-[#18181B] rounded-lg hover:bg-[#F2F0EC] cursor-pointer whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* LOYALTY & PLATFORMS */}
      {tab === 'loyalty' && (
        <div className="space-y-10">
          <section className="space-y-4">
            <h2 className="font-display text-2xl text-[#18181B]">Birthday Offer Rules</h2>
            <div className="bg-white border border-[#E5E3DE] rounded-xl p-6 grid grid-cols-2 lg:grid-cols-6 gap-4 items-end">
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Type</span>
                <select
                  value={settingsDraft.birthdayDiscountType}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, birthdayDiscountType: e.target.value as DiscountType }))
                  }
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                >
                  <option value="percentage">Percent %</option>
                  <option value="fixed">Fixed PKR</option>
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Value</span>
                <input
                  type="number"
                  value={settingsDraft.birthdayDiscountValue}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, birthdayDiscountValue: Number(e.target.value) }))
                  }
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Min order</span>
                <input
                  type="number"
                  value={settingsDraft.birthdayMinOrder}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, birthdayMinOrder: Number(e.target.value) }))
                  }
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Max discount</span>
                <input
                  type="number"
                  value={settingsDraft.birthdayMaxDiscount}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, birthdayMaxDiscount: Number(e.target.value) }))
                  }
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Expiry days</span>
                <input
                  type="number"
                  value={settingsDraft.birthdayExpiryDays}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, birthdayExpiryDays: Number(e.target.value) }))
                  }
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6]"
                />
              </label>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminSaveStoreSettings(settingsDraft);
                    await onRefreshPublic();
                    setNotice('Saved birthday offer configuration.');
                  } catch (err) {
                    setNotice(err instanceof Error ? err.message : 'Unable to save birthday rules.');
                  }
                }}
                className="px-4 py-2 text-xs font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] cursor-pointer whitespace-nowrap"
              >
                Save rules
              </button>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-2xl text-[#18181B]">5 Loyalty Levels</h2>
            <div className="bg-white border border-[#E5E3DE] rounded-xl divide-y divide-[#E5E3DE]">
              {tierDrafts.map((tier, idx) => (
                <div key={tier.id} className="p-5 grid grid-cols-2 lg:grid-cols-7 gap-3 items-end">
                  <div className="col-span-2 lg:col-span-1">
                    <p className="text-sm font-medium text-[#18181B]">{tier.name}</p>
                    <p className="text-[11px] text-[#63605A]">Rank {tier.rank}</p>
                  </div>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Min spend</span>
                    <input
                      type="number"
                      value={tier.minSpend}
                      onChange={(e) =>
                        setTierDrafts((prev) =>
                          prev.map((t, i) => (i === idx ? { ...t, minSpend: Number(e.target.value) } : t))
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2.5 py-1.5"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Min orders</span>
                    <input
                      type="number"
                      value={tier.minOrders}
                      onChange={(e) =>
                        setTierDrafts((prev) =>
                          prev.map((t, i) => (i === idx ? { ...t, minOrders: Number(e.target.value) } : t))
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2.5 py-1.5"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Pts / 100 PKR</span>
                    <input
                      type="number"
                      value={tier.pointsPer100Pkr}
                      onChange={(e) =>
                        setTierDrafts((prev) =>
                          prev.map((t, i) => (i === idx ? { ...t, pointsPer100Pkr: Number(e.target.value) } : t))
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2.5 py-1.5"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Free ship at</span>
                    <input
                      type="number"
                      value={tier.freeShippingThreshold}
                      onChange={(e) =>
                        setTierDrafts((prev) =>
                          prev.map((t, i) =>
                            i === idx ? { ...t, freeShippingThreshold: Number(e.target.value) } : t
                          )
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2.5 py-1.5"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Bday %</span>
                    <input
                      type="number"
                      value={tier.birthdayDiscountPct}
                      onChange={(e) =>
                        setTierDrafts((prev) =>
                          prev.map((t, i) =>
                            i === idx ? { ...t, birthdayDiscountPct: Number(e.target.value) } : t
                          )
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2.5 py-1.5"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminSaveLoyaltyTier(tierDrafts[idx]);
                        await onRefreshPublic();
                        setNotice(`Saved ${tier.name} rules.`);
                      } catch (err) {
                        setNotice(err instanceof Error ? err.message : 'Unable to save loyalty tier.');
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-[#18181B] text-white rounded hover:bg-[#0F5132] cursor-pointer whitespace-nowrap"
                  >
                    Save tier
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-2xl text-[#18181B]">Social Platform Reward Rules</h2>
            <div className="bg-white border border-[#E5E3DE] rounded-xl divide-y divide-[#E5E3DE]">
              {ruleDrafts.map((rule, idx) => (
                <div key={rule.id} className="p-5 grid grid-cols-2 lg:grid-cols-7 gap-3 items-end">
                  <div className="col-span-2 lg:col-span-1">
                    <p className="text-sm font-medium text-[#18181B]">{rule.label}</p>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#63605A] mt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.isActive}
                        onChange={(e) =>
                          setRuleDrafts((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, isActive: e.target.checked } : r))
                          )
                        }
                        className="accent-[#0F5132]"
                      />
                      Active
                    </label>
                  </div>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Type</span>
                    <select
                      value={rule.discountType}
                      onChange={(e) =>
                        setRuleDrafts((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, discountType: e.target.value as DiscountType } : r
                          )
                        )
                      }
                      className="w-full text-xs border border-[#E5E3DE] rounded px-2 py-1.5"
                    >
                      <option value="fixed">Fixed</option>
                      <option value="percentage">Percent</option>
                    </select>
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Value</span>
                    <input
                      type="number"
                      value={rule.discountValue}
                      onChange={(e) =>
                        setRuleDrafts((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, discountValue: Number(e.target.value) } : r))
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2 py-1.5"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Min order</span>
                    <input
                      type="number"
                      value={rule.minOrderAmount}
                      onChange={(e) =>
                        setRuleDrafts((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, minOrderAmount: Number(e.target.value) } : r
                          )
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2 py-1.5"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Expiry days</span>
                    <input
                      type="number"
                      value={rule.expiryDays}
                      onChange={(e) =>
                        setRuleDrafts((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, expiryDays: Number(e.target.value) } : r))
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2 py-1.5"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-[#63605A]">Points</span>
                    <input
                      type="number"
                      value={rule.pointsReward}
                      onChange={(e) =>
                        setRuleDrafts((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, pointsReward: Number(e.target.value) } : r))
                        )
                      }
                      className="w-full text-xs font-mono border border-[#E5E3DE] rounded px-2 py-1.5"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminSavePlatformReward(ruleDrafts[idx]);
                        await onRefreshPublic();
                        setNotice(`Saved ${rule.label} rule.`);
                      } catch (err) {
                        setNotice(err instanceof Error ? err.message : 'Unable to save platform rule.');
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-[#18181B] text-white rounded hover:bg-[#0F5132] cursor-pointer whitespace-nowrap"
                  >
                    Save rule
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* CUSTOMERS, REFERRALS, HISTORY & MESSAGES */}
      {tab === 'customers' && (
        <div className="space-y-10">
          <section className="space-y-3">
            <h2 className="font-display text-2xl text-[#18181B]">Registered Customers &amp; Referrals</h2>
            <div className="bg-white border border-[#E5E3DE] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[780px]">
                <thead>
                  <tr className="border-b border-[#E5E3DE] text-xs text-[#63605A]">
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Level</th>
                    <th className="py-3 px-4 font-medium text-right">Spend</th>
                    <th className="py-3 px-4 font-medium text-right">Orders</th>
                    <th className="py-3 px-4 font-medium text-right">Points</th>
                    <th className="py-3 px-4 font-medium">Referred By</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DE] tabular-nums">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 px-4 text-xs text-[#63605A]">
                        No customers registered yet.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-3 px-4 text-xs">
                          <p className="text-[#18181B] font-medium">{u.displayName}</p>
                          <p className="text-[#63605A]">{u.email}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#63605A] capitalize">
                          {u.tierId.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs">{formatPkr(u.totalSpend)}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs">{u.orderCount}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#0F5132]">{u.loyaltyPoints}</td>
                        <td className="py-3 px-4 font-mono text-xs text-[#63605A]">{u.referredByCode || '—'}</td>
                        <td className="py-3 px-4 text-right">
                          {u.referredByCode && u.orderCount > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleAwardReferral(u)}
                              className="text-xs font-medium text-[#0F5132] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              Issue referral gift
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#63605A]">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl text-[#18181B]">Reward History Log</h2>
            <div className="bg-white border border-[#E5E3DE] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[640px]">
                <thead>
                  <tr className="border-b border-[#E5E3DE] text-xs text-[#63605A]">
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Event</th>
                    <th className="py-3 px-4 font-medium">Voucher</th>
                    <th className="py-3 px-4 font-medium text-right">Points</th>
                    <th className="py-3 px-4 font-medium text-right">Discount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DE] tabular-nums">
                  {history.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 px-4 text-xs text-[#63605A]">
                        No reward events logged yet.
                      </td>
                    </tr>
                  ) : (
                    history.map((h) => (
                      <tr key={h.id}>
                        <td className="py-3 px-4 text-xs text-[#18181B]">{h.userName}</td>
                        <td className="py-3 px-4">
                          <p className="text-xs font-medium text-[#18181B]">{h.title}</p>
                          <p className="text-[11px] text-[#63605A]">{h.description}</p>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#0F5132]">{h.voucherCode || '—'}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs">
                          {h.pointsDelta ? `${h.pointsDelta > 0 ? '+' : ''}${h.pointsDelta}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs">
                          {h.discountAmount ? formatPkr(h.discountAmount) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl text-[#18181B]">Contact &amp; Complaint Messages</h2>
            <div className="bg-white border border-[#E5E3DE] rounded-xl divide-y divide-[#E5E3DE]">
              {messages.length === 0 ? (
                <p className="p-6 text-xs text-[#63605A]">No contact inquiries yet.</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-[#63605A]">
                        <span className="font-medium text-[#18181B]">{m.name}</span> · {m.phone} ·{' '}
                        <span className="capitalize">{m.topic.replace('_', ' ')}</span>
                        {m.orderNumber ? ` · Order ${m.orderNumber}` : ''}
                      </p>
                      <p className="text-sm text-[#18181B] leading-relaxed">{m.message}</p>
                    </div>
                    <select
                      value={m.status}
                      onChange={async (e) => {
                        try {
                          await adminUpdateMessageStatus(m.id, e.target.value as ContactMessage['status']);
                          await refreshAdmin();
                        } catch (err) {
                          setNotice(err instanceof Error ? err.message : 'Unable to update message status.');
                        }
                      }}
                      className="text-xs border border-[#E5E3DE] rounded-lg px-2.5 py-1.5 bg-[#F9F8F6] shrink-0"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* SETTINGS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-5">
            <h2 className="font-display text-2xl text-[#18181B]">Store &amp; Business Hours</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Store name</span>
                <input
                  type="text"
                  value={settingsDraft.storeName}
                  onChange={(e) => setSettingsDraft((p) => ({ ...p, storeName: e.target.value }))}
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">WhatsApp number</span>
                <input
                  type="text"
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) => setSettingsDraft((p) => ({ ...p, whatsappNumber: e.target.value }))}
                  className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2"
                />
              </label>
            </div>
            <label className="space-y-1 block">
              <span className="text-xs text-[#63605A]">Physical store address</span>
              <input
                type="text"
                value={settingsDraft.address}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, address: e.target.value }))}
                className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2"
              />
            </label>

            <div className="space-y-2.5 pt-2 border-t border-[#E5E3DE]">
              <p className="text-xs font-medium text-[#18181B]">Daily Hours</p>
              {settingsDraft.businessHours.map((row, idx) => (
                <div key={row.day} className="grid grid-cols-12 gap-2 items-center text-xs">
                  <span className="col-span-3 text-[#18181B]">{row.day}</span>
                  <input
                    type="text"
                    disabled={row.closed}
                    value={row.open}
                    onChange={(e) => updateHourRow(idx, { open: e.target.value })}
                    className="col-span-3 font-mono border border-[#E5E3DE] rounded px-2 py-1 disabled:opacity-40"
                  />
                  <input
                    type="text"
                    disabled={row.closed}
                    value={row.close}
                    onChange={(e) => updateHourRow(idx, { close: e.target.value })}
                    className="col-span-3 font-mono border border-[#E5E3DE] rounded px-2 py-1 disabled:opacity-40"
                  />
                  <label className="col-span-3 inline-flex items-center gap-1.5 text-[#63605A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={row.closed}
                      onChange={(e) => updateHourRow(idx, { closed: e.target.checked })}
                      className="accent-[#0F5132]"
                    />
                    Closed
                  </label>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={async () => {
                try {
                  await adminSaveStoreSettings(settingsDraft);
                  await onRefreshPublic();
                  setNotice('Saved store settings and business hours.');
                } catch (err) {
                  setNotice(err instanceof Error ? err.message : 'Unable to save store settings.');
                }
              }}
              className="px-5 py-2.5 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] cursor-pointer"
            >
              Save Store Settings
            </button>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-xl text-[#18181B]">WhatsApp Business API</h2>
              <p className="text-xs text-[#63605A] leading-relaxed">
                Direct WhatsApp chat links (03136921973) are live. Automated order confirmation and delivery alerts require an approved WhatsApp Business API provider connected server-side.
              </p>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Connection state</span>
                <select
                  value={settingsDraft.whatsappApiStatus}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({
                      ...p,
                      whatsappApiStatus: e.target.value as WhatsappApiStatus,
                    }))
                  }
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2"
                >
                  <option value="disconnected">Disconnected (not active)</option>
                  <option value="pending_verification">Pending provider verification</option>
                  <option value="configured">Configured externally</option>
                </select>
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#63605A]">Approved provider name</span>
                <input
                  type="text"
                  value={settingsDraft.whatsappApiProvider}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, whatsappApiProvider: e.target.value }))
                  }
                  placeholder="e.g. Meta Cloud API / 360dialog"
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2"
                />
              </label>
            </div>

            <div className="bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-xl text-[#18181B]">Payment Gateways</h2>
              <p className="text-xs text-[#63605A] leading-relaxed">
                Cash on Delivery is active. Bank Transfer orders are held for manual verification. Online gateways stay blocked at checkout until server-side credentials are configured.
              </p>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-2 border-b border-[#E5E3DE]">
                  <span className="font-medium text-[#18181B]">Cash on Delivery</span>
                  <span className="text-[#0F5132]">Active</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#E5E3DE]">
                  <span className="font-medium text-[#18181B]">Bank Transfer</span>
                  <span className="text-[#63605A]">Manual verification</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#E5E3DE]">
                  <span className="font-medium text-[#18181B]">JazzCash</span>
                  <span className="text-[#63605A]">Not connected (server env required)</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="font-medium text-[#18181B]">Easypaisa</span>
                  <span className="text-[#63605A]">Not connected (server env required)</span>
                </div>
              </div>
              <p className="text-[11px] text-[#63605A]">
                Database active: Firebase Firestore (PostgreSQL / Supabase is not connected).
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
