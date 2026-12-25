import { FormEvent, useEffect, useState } from 'react';
import { Check, Copy, LogOut, MessageCircle } from 'lucide-react';
import {
  LoyaltyTier,
  Order,
  RewardHistoryEntry,
  SocialSubmission,
  UserProfile,
  Voucher,
} from '../types';
import { VOUCHER_TYPE_LABELS } from '../lib/defaults';
import { updateOwnProfileFields } from '../lib/storeService';
import {
  buildWhatsappLink,
  computeTierForProfile,
  formatDateShort,
  formatPkr,
  formatTimestamp,
  isExpired,
} from '../lib/utils';

interface AccountViewProps {
  profile: UserProfile | null;
  tiers: LoyaltyTier[];
  personalVouchers: Voucher[];
  submissions: SocialSubmission[];
  orders: Order[];
  history: RewardHistoryEntry[];
  onSignIn: () => void;
  onSignOut: () => void;
  onProfileUpdated: (updated: Partial<UserProfile>) => void;
}

export function AccountView({
  profile,
  tiers,
  personalVouchers,
  submissions,
  orders,
  history,
  onSignIn,
  onSignOut,
  onProfileUpdated,
}: AccountViewProps) {
  const [tab, setTab] = useState<'vouchers' | 'submissions' | 'orders' | 'history'>('vouchers');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthday, setBirthday] = useState('');
  const [referredByCode, setReferredByCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setPhone(profile.phone || '');
    setBirthday(profile.birthday || '');
    setReferredByCode(profile.referredByCode || '');
  }, [profile]);

  if (!profile) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-20">
        <div className="max-w-lg bg-white border border-[#E5E3DE] rounded-xl p-8 space-y-5">
          <p className="text-xs font-medium text-[#63605A]">Customer loyalty portal</p>
          <h1 className="font-display text-3xl text-[#18181B]">
            Track points, tiers, and personal vouchers.
          </h1>
          <p className="text-sm text-[#63605A] leading-relaxed">
            Sign in with Google to view your membership level across New Customer through Platinum Member, claim birthday offers, and follow your social media reward claims.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-3 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  const { current, next, spendProgress, orderProgress } = computeTierForProfile(
    profile.totalSpend,
    profile.orderCount,
    tiers
  );

  const referralLink = `${window.location.origin}/?ref=${encodeURIComponent(profile.referralCode)}`;

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      setCopiedKey('');
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSaveMsg('');
    try {
      await updateOwnProfileFields(profile.uid, {
        displayName,
        phone,
        birthday,
        referredByCode,
      });
      onProfileUpdated({
        displayName: displayName.trim(),
        phone: phone.trim(),
        birthday: birthday.trim(),
        referredByCode: referredByCode.trim().toUpperCase(),
      });
      setSaveMsg('Profile saved.');
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E3DE] pb-6">
        <div>
          <p className="text-xs text-[#63605A]">
            {current.name} · {profile.email}
          </p>
          <h1 className="font-display text-3xl md:text-4xl text-[#18181B] mt-1">
            {profile.displayName}
          </h1>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#E5E3DE] bg-white text-[#18181B] rounded-lg hover:bg-[#F2F0EC] cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>

      {/* Loyalty Summary & Next Reward Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white border border-[#E5E3DE] rounded-xl p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 tabular-nums">
            <div>
              <p className="text-xs text-[#63605A]">Level</p>
              <p className="font-display text-lg text-[#18181B] mt-1">{current.name}</p>
            </div>
            <div>
              <p className="text-xs text-[#63605A]">Points</p>
              <p className="font-mono text-lg font-medium text-[#0F5132] mt-1">
                {profile.loyaltyPoints.toLocaleString('en-PK')}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#63605A]">Total spend</p>
              <p className="font-mono text-lg font-medium text-[#18181B] mt-1">
                {formatPkr(profile.totalSpend)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#63605A]">Orders</p>
              <p className="font-mono text-lg font-medium text-[#18181B] mt-1">
                {profile.orderCount}
              </p>
            </div>
          </div>

          <div className="pt-5 border-t border-[#E5E3DE] space-y-3">
            {next ? (
              <>
                <div className="flex items-center justify-between text-xs text-[#63605A] tabular-nums">
                  <span>Progress to {next.name}</span>
                  <span>
                    Spend {formatPkr(profile.totalSpend)} / {formatPkr(next.minSpend)} · Orders {profile.orderCount} / {next.minOrders}
                  </span>
                </div>
                <div className="h-2 bg-[#F2F0EC] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0F5132] transition-transform duration-300"
                    style={{ width: `${Math.min(spendProgress, orderProgress)}%` }}
                  />
                </div>
                <p className="text-xs text-[#63605A]">
                  Next unlock: {next.pointsPer100Pkr} pts per PKR 100 · {next.birthdayDiscountPct}% birthday voucher · Free delivery from {next.freeShippingThreshold === 0 ? 'all orders' : formatPkr(next.freeShippingThreshold)}.
                </p>
              </>
            ) : (
              <p className="text-sm text-[#0F5132] font-medium">
                You have reached our highest loyalty level: Platinum Member. Free delivery applies to every order.
              </p>
            )}
          </div>

          <div className="pt-5 border-t border-[#E5E3DE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#63605A]">Your referral code</p>
              <p className="font-mono text-sm font-medium text-[#18181B] mt-0.5">
                {profile.referralCode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(referralLink, 'ref')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F2F0EC] text-[#18181B] rounded-lg hover:bg-[#E5E3DE] cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              {copiedKey === 'ref' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                  Copied link
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy referral link
                </>
              )}
            </button>
          </div>
        </div>

        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 bg-white border border-[#E5E3DE] rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-xl text-[#18181B]">Profile &amp; Birthday</h2>
          <label className="block space-y-1">
            <span className="text-xs text-[#63605A]">Full name</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#63605A]">WhatsApp / Phone</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03001234567"
              className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#63605A]">Birthday (unlocks annual birthday voucher)</span>
            <input
              type="date"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#63605A]">Referred by code (optional)</span>
            <input
              type="text"
              value={referredByCode}
              onChange={(e) => setReferredByCode(e.target.value.toUpperCase())}
              placeholder="SMREF-XXXXXX"
              className="w-full text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
            />
          </label>
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#0F5132]">{saveMsg}</span>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#27272A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>

      {/* 5 Loyalty Levels Comparison */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl text-[#18181B]">Membership Levels</h2>
        <div className="bg-white border border-[#E5E3DE] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E5E3DE] text-xs text-[#63605A]">
                <th className="py-3 px-4 font-medium">Level</th>
                <th className="py-3 px-4 font-medium text-right">Min Spend</th>
                <th className="py-3 px-4 font-medium text-right">Min Orders</th>
                <th className="py-3 px-4 font-medium text-right">Points / 100 PKR</th>
                <th className="py-3 px-4 font-medium text-right">Birthday Gift</th>
                <th className="py-3 px-4 font-medium text-right">Free Shipping</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DE] tabular-nums">
              {tiers.map((tier) => {
                const isCurrent = tier.id === current.id;
                return (
                  <tr key={tier.id} className={isCurrent ? 'bg-[#ECF5F0]/70' : ''}>
                    <td className="py-3.5 px-4 font-medium text-[#18181B]">
                      {tier.name}
                      {isCurrent && (
                        <span className="ml-2 text-xs font-normal text-[#0F5132]">Current</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs">{formatPkr(tier.minSpend)}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs">{tier.minOrders}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs">{tier.pointsPer100Pkr}x</td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs">{tier.birthdayDiscountPct}%</td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs">
                      {tier.freeShippingThreshold === 0 ? 'All orders' : formatPkr(tier.freeShippingThreshold)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Account Activity Tabs */}
      <section className="space-y-5">
        <div className="flex items-center gap-6 border-b border-[#E5E3DE] overflow-x-auto">
          {(
            [
              ['vouchers', `My Vouchers (${personalVouchers.length})`],
              ['submissions', `Social Claims (${submissions.length})`],
              ['orders', `Orders (${orders.length})`],
              ['history', `Reward History (${history.length})`],
            ] as [typeof tab, string][]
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

        {tab === 'vouchers' && (
          personalVouchers.length === 0 ? (
            <p className="text-sm text-[#63605A] py-6">
              No personal vouchers yet. Claim your birthday reward or submit a social share to unlock unique vouchers.
            </p>
          ) : (
            <div className="bg-white border border-[#E5E3DE] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#E5E3DE] text-xs text-[#63605A]">
                    <th className="py-3 px-4 font-medium">Code</th>
                    <th className="py-3 px-4 font-medium">Offer</th>
                    <th className="py-3 px-4 font-medium text-right">Value</th>
                    <th className="py-3 px-4 font-medium text-right">Expires</th>
                    <th className="py-3 px-4 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DE] tabular-nums">
                  {personalVouchers.map((v) => {
                    const expired = isExpired(v.expiresAt);
                    const usedUp = v.usedCount >= v.usageLimit;
                    return (
                      <tr key={v.id}>
                        <td className="py-3 px-4 font-mono text-xs font-medium text-[#18181B]">{v.code}</td>
                        <td className="py-3 px-4">
                          <p className="text-sm text-[#18181B]">{v.title}</p>
                          <p className="text-xs text-[#63605A]">{VOUCHER_TYPE_LABELS[v.type]}</p>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#0F5132]">
                          {v.discountType === 'percentage' ? `${v.discountValue}%` : formatPkr(v.discountValue)}
                        </td>
                        <td className="py-3 px-4 text-right text-xs text-[#63605A]">{formatDateShort(v.expiresAt)}</td>
                        <td className="py-3 px-4 text-right text-xs text-[#63605A]">
                          {usedUp ? 'Used' : expired ? 'Expired' : 'Active'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'submissions' && (
          submissions.length === 0 ? (
            <p className="text-sm text-[#63605A] py-6">
              You haven&apos;t submitted any social sharing or review reward requests yet.
            </p>
          ) : (
            <div className="bg-white border border-[#E5E3DE] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[640px]">
                <thead>
                  <tr className="border-b border-[#E5E3DE] text-xs text-[#63605A]">
                    <th className="py-3 px-4 font-medium">Reference ID</th>
                    <th className="py-3 px-4 font-medium">Platform &amp; Item</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Voucher Issued</th>
                    <th className="py-3 px-4 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DE] tabular-nums">
                  {submissions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#18181B]">{s.referenceId}</td>
                      <td className="py-3 px-4">
                        <p className="text-sm text-[#18181B] capitalize">{s.platform.replace('_', ' ')}</p>
                        <p className="text-xs text-[#63605A]">{s.productName || 'Store Promotion'}</p>
                      </td>
                      <td className="py-3 px-4 text-xs capitalize text-[#18181B]">
                        {s.status}
                        {s.adminNote && <p className="text-[#63605A] normal-case mt-0.5">{s.adminNote}</p>}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#0F5132]">
                        {s.issuedVoucherCode || '—'}
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-[#63605A]">
                        {formatTimestamp(s.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'orders' && (
          orders.length === 0 ? (
            <p className="text-sm text-[#63605A] py-6">No orders placed yet.</p>
          ) : (
            <div className="bg-white border border-[#E5E3DE] rounded-xl divide-y divide-[#E5E3DE]">
              {orders.map((o) => (
                <div key={o.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-[#63605A] tabular-nums">
                      <span className="font-mono text-[#18181B] font-medium">{o.orderNumber}</span>
                      {' · '}
                      <span className="capitalize">{o.status}</span>
                      {' · '}
                      {formatTimestamp(o.createdAt)}
                    </p>
                    <p className="text-sm text-[#18181B]">
                      {o.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </p>
                    <p className="text-xs text-[#63605A] tabular-nums">
                      Total {formatPkr(o.total)}
                      {o.discountAmount > 0 ? ` · Saved ${formatPkr(o.discountAmount)} (${o.voucherCode})` : ''}
                      {` · +${o.pointsEarned} pts`}
                      {' · '}
                      {o.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Bank Transfer (manual check)'}
                    </p>
                  </div>
                  <a
                    href={buildWhatsappLink(
                      `Assalam-o-Alaikum SAHULATMART.pk! Need support regarding order ${o.orderNumber}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E5E3DE] rounded-lg hover:bg-[#F2F0EC] text-[#18181B] self-start sm:self-auto whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#0F5132]" />
                    Order support
                  </a>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'history' && (
          history.length === 0 ? (
            <p className="text-sm text-[#63605A] py-6">No reward activity logged yet.</p>
          ) : (
            <div className="bg-white border border-[#E5E3DE] rounded-xl divide-y divide-[#E5E3DE]">
              {history.map((h) => (
                <div key={h.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#18181B]">{h.title}</p>
                    <p className="text-xs text-[#63605A] mt-0.5">
                      {h.description} · {formatTimestamp(h.createdAt)}
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs tabular-nums shrink-0">
                    {h.pointsDelta !== 0 && (
                      <p className="text-[#0F5132]">
                        {h.pointsDelta > 0 ? `+${h.pointsDelta}` : h.pointsDelta} pts
                      </p>
                    )}
                    {h.discountAmount > 0 && (
                      <p className="text-[#18181B]">Saved {formatPkr(h.discountAmount)}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </section>
    </div>
  );
}
