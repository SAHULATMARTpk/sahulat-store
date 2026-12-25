import { FormEvent, useEffect, useState } from 'react';
import { Check, Copy, Gift, Share2 } from 'lucide-react';
import {
  LoyaltyTier,
  PlatformRewardRule,
  Product,
  SocialPlatform,
  SocialSubmission,
  StoreSettings,
  UserProfile,
  Voucher,
} from '../types';
import { VOUCHER_TYPE_LABELS } from '../lib/defaults';
import { claimBirthdayVoucher, submitSocialRewardClaim } from '../lib/storeService';
import {
  computeTierForProfile,
  formatDateShort,
  formatPkr,
  isBirthdayWindow,
  isExpired,
  sanitizeSafeUrl,
} from '../lib/utils';

interface RewardsViewProps {
  profile: UserProfile | null;
  products: Product[];
  tiers: LoyaltyTier[];
  platformRewards: PlatformRewardRule[];
  availableVouchers: Voucher[];
  settings: StoreSettings;
  prefillPlatform?: SocialPlatform | null;
  prefillProduct?: Product | null;
  onClaimedVoucher: (v: Voucher) => void;
  onSubmissionCreated: (sub: SocialSubmission) => void;
  onRequestSignIn: () => void;
}

export function RewardsView({
  profile,
  products,
  tiers,
  platformRewards,
  availableVouchers,
  settings,
  prefillPlatform,
  prefillProduct,
  onClaimedVoucher,
  onSubmissionCreated,
  onRequestSignIn,
}: RewardsViewProps) {
  const [copiedCode, setCopiedCode] = useState('');
  const [platform, setPlatform] = useState<SocialPlatform>(prefillPlatform || 'facebook');
  const [selectedProductId, setSelectedProductId] = useState<string>(prefillProduct?.id || '');
  const [postUrl, setPostUrl] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [disclosureAccepted, setDisclosureAccepted] = useState(false);
  const [mediaConsentAccepted, setMediaConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [bdayStatus, setBdayStatus] = useState('');
  const [claimingBday, setClaimingBday] = useState(false);

  useEffect(() => {
    if (prefillPlatform) setPlatform(prefillPlatform);
    if (prefillProduct) setSelectedProductId(prefillProduct.id);
  }, [prefillPlatform, prefillProduct]);

  const activeRule = platformRewards.find((r) => r.platform === platform);
  const activeVouchers = availableVouchers.filter(
    (v) => v.isActive && !isExpired(v.expiresAt) && v.usedCount < v.usageLimit
  );

  const { current: currentTier } = computeTierForProfile(
    profile?.totalSpend || 0,
    profile?.orderCount || 0,
    tiers
  );

  const currentYear = new Date().getFullYear();
  const alreadyClaimedBday = (profile?.lastBirthdayVoucherYear || 0) >= currentYear;
  const inBirthdayMonth = isBirthdayWindow(profile);

  async function handleCopy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 1800);
    } catch {
      setCopiedCode('');
    }
  }

  async function handleBirthdayClaim() {
    if (!profile) {
      onRequestSignIn();
      return;
    }
    setClaimingBday(true);
    setBdayStatus('');
    try {
      const issued = await claimBirthdayVoucher(profile, settings, currentTier);
      onClaimedVoucher(issued);
      setBdayStatus(`Issued your unique birthday voucher: ${issued.code}`);
    } catch (err) {
      setBdayStatus(err instanceof Error ? err.message : 'Unable to issue birthday voucher.');
    } finally {
      setClaimingBday(false);
    }
  }

  async function handleSubmitClaim(e: FormEvent) {
    e.preventDefault();
    setSubmitError('');
    setSubmitMessage('');

    if (!profile) {
      onRequestSignIn();
      return;
    }
    if (!disclosureAccepted) {
      setSubmitError('Please confirm the promotional/honest review disclosure checkbox.');
      return;
    }
    if (platform === 'ugc_media' && !mediaConsentAccepted) {
      setSubmitError('Please confirm your consent to share photo or video feedback.');
      return;
    }
    if (!postUrl.trim() && !proofNote.trim()) {
      setSubmitError('Provide a post link or a short verification note for review.');
      return;
    }
    if (postUrl.trim() && !sanitizeSafeUrl(postUrl)) {
      setSubmitError('Please enter a valid http:// or https:// post link.');
      return;
    }

    const productObj = products.find((p) => p.id === selectedProductId);
    setSubmitting(true);
    try {
      const created = await submitSocialRewardClaim({
        profile,
        platform,
        productId: productObj?.id || '',
        productName: productObj?.name || 'SAHULATMART.pk Store Promotion',
        postUrl,
        proofNote,
        disclosureAccepted,
        mediaConsentAccepted,
      });
      onSubmissionCreated(created);
      setSubmitMessage(
        `Submitted! Your unique reward reference ID is ${created.referenceId}. Once approved by our team, a single-use discount voucher will be issued to your account.`
      );
      setPostUrl('');
      setProofNote('');
      setDisclosureAccepted(false);
      setMediaConsentAccepted(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-14">
      {/* Header */}
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-medium text-[#63605A]">Vouchers &amp; social promotion program</p>
        <h1 className="font-display text-3xl md:text-4xl text-[#18181B]">
          Customer Rewards &amp; Vouchers
        </h1>
        <p className="text-sm text-[#63605A] leading-relaxed">
          Claim automated birthday and welcome vouchers, or earn unique single-use discounts by sharing genuine experiences on social media.
        </p>
      </div>

      {/* Birthday Offer Highlight */}
      <section className="bg-white border border-[#E5E3DE] rounded-xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#63605A]">
            <Gift className="w-4 h-4 text-[#9A742B]" />
            <span>Birthday special · {currentTier.name}</span>
          </div>
          <h2 className="font-display text-xl md:text-2xl text-[#18181B]">
            {settings.birthdayDiscountType === 'percentage'
              ? `${Math.max(settings.birthdayDiscountValue, currentTier.birthdayDiscountPct)}% off your birthday order`
              : `${formatPkr(settings.birthdayDiscountValue)} off your birthday order`}
          </h2>
          <p className="text-sm text-[#63605A]">
            Min. spend {formatPkr(settings.birthdayMinOrder)} · Max discount {formatPkr(settings.birthdayMaxDiscount)} · Valid {settings.birthdayExpiryDays} days once generated.
          </p>
          {bdayStatus && <p className="text-xs font-medium text-[#0F5132] pt-1">{bdayStatus}</p>}
        </div>

        <div className="shrink-0">
          {!profile ? (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-5 py-2.5 text-sm font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#27272A] cursor-pointer whitespace-nowrap"
            >
              Sign in to Claim
            </button>
          ) : alreadyClaimedBday ? (
            <span className="text-xs font-medium text-[#63605A]">
              Claimed for {currentYear}
            </span>
          ) : !profile.birthday ? (
            <span className="text-xs text-[#63605A]">
              Add your birthday in My Account to unlock
            </span>
          ) : (
            <button
              type="button"
              disabled={claimingBday || !settings.birthdayEnabled || !inBirthdayMonth}
              onClick={handleBirthdayClaim}
              className="px-5 py-2.5 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              {!settings.birthdayEnabled
                ? 'Offer paused'
                : !inBirthdayMonth
                ? 'Available in birth month'
                : claimingBday
                ? 'Generating...'
                : 'Generate Birthday Voucher'}
            </button>
          )}
        </div>
      </section>

      {/* Available Vouchers Grid */}
      <section className="space-y-5">
        <div className="flex items-end justify-between border-b border-[#E5E3DE] pb-3">
          <h2 className="font-display text-2xl text-[#18181B]">Available Discount Vouchers</h2>
          <span className="text-xs text-[#63605A] tabular-nums">{activeVouchers.length} active</span>
        </div>

        {activeVouchers.length === 0 ? (
          <p className="text-sm text-[#63605A] py-6">
            No active vouchers right now. Submit a social share below or check back for seasonal offers.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeVouchers.map((v) => (
              <div
                key={v.id}
                className="bg-white border border-[#E5E3DE] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <p className="text-xs text-[#63605A]">
                    {VOUCHER_TYPE_LABELS[v.type]} · {v.assignedUserId ? 'Personal' : 'Store offer'}
                  </p>
                  <h3 className="text-base font-semibold text-[#18181B]">{v.title}</h3>
                  <p className="font-mono text-lg font-medium text-[#0F5132] tabular-nums">
                    {v.discountType === 'percentage'
                      ? `${v.discountValue}% off`
                      : `${formatPkr(v.discountValue)} off`}
                  </p>
                  <p className="text-xs text-[#63605A] leading-relaxed">
                    Min order {formatPkr(v.minOrderAmount)}
                    {v.maxDiscount > 0 ? ` · Max ${formatPkr(v.maxDiscount)}` : ''}
                    {v.eligibleCategories?.length ? ` · ${v.eligibleCategories.join(', ')}` : ' · All categories'}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#E5E3DE] gap-2">
                  <div>
                    <p className="font-mono text-xs font-medium text-[#18181B]">{v.code}</p>
                    <p className="text-[11px] text-[#63605A]">Expires {formatDateShort(v.expiresAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(v.code)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F2F0EC] text-[#18181B] rounded-md hover:bg-[#E5E3DE] cursor-pointer whitespace-nowrap"
                  >
                    {copiedCode === v.code ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Social Media Sharing Rewards */}
      <section id="social-earn" className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-4 border-t border-[#E5E3DE]">
        <div className="lg:col-span-5 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#63605A]">Social earn program</p>
            <h2 className="font-display text-2xl md:text-3xl text-[#18181B] mt-1">
              Share to earn vouchers
            </h2>
            <p className="text-sm text-[#63605A] mt-2 leading-relaxed">
              Select a platform to inspect reward terms. Each approved claim generates a unique voucher and bonus loyalty points.
            </p>
          </div>

          <div className="bg-white border border-[#E5E3DE] rounded-xl divide-y divide-[#E5E3DE]">
            {platformRewards.map((rule) => (
              <button
                key={rule.id}
                type="button"
                onClick={() => setPlatform(rule.platform)}
                className={`w-full text-left p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                  platform === rule.platform ? 'bg-[#ECF5F0]' : 'hover:bg-[#F9F8F6]'
                }`}
              >
                <div>
                  <p className="text-sm font-medium text-[#18181B]">{rule.label}</p>
                  <p className="text-xs text-[#63605A] mt-0.5 tabular-nums">
                    Min order {formatPkr(rule.minOrderAmount)} · Valid {rule.expiryDays} days
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <p className="font-mono text-xs font-medium text-[#0F5132]">
                    {rule.isActive
                      ? rule.discountType === 'percentage'
                        ? `${rule.discountValue}%`
                        : formatPkr(rule.discountValue)
                      : 'Paused'}
                  </p>
                  <p className="text-[11px] text-[#63605A]">+{rule.pointsReward} pts</p>
                </div>
              </button>
            ))}
          </div>

          <div className="text-xs text-[#63605A] leading-relaxed bg-[#F2F0EC] rounded-lg p-4">
            <strong className="text-[#18181B] font-medium">Fair Review &amp; Disclosure Policy:</strong>{' '}
            Rewards never depend on positive ratings or praise. Honest positive and negative feedback qualify identically. Please include a clear promotional/incentivized disclosure on every post in line with each platform&apos;s policies.
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmitClaim}
            className="bg-white border border-[#E5E3DE] rounded-xl p-6 md:p-8 space-y-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E3DE] pb-4">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#0F5132]" />
                <h3 className="font-display text-xl text-[#18181B]">
                  {activeRule?.label || 'Submit Social Claim'}
                </h3>
              </div>
              {activeRule && (
                <span className="font-mono text-xs text-[#0F5132] tabular-nums">
                  {activeRule.discountType === 'percentage'
                    ? `${activeRule.discountValue}% off`
                    : formatPkr(activeRule.discountValue)}
                </span>
              )}
            </div>

            {activeRule && (
              <p className="text-sm text-[#63605A] leading-relaxed">
                {activeRule.instructions}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#18181B]">Platform</span>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
                >
                  {platformRewards.map((rule) => (
                    <option key={rule.id} value={rule.platform}>
                      {rule.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#18181B]">Product featured</span>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
                >
                  <option value="">General Store Promotion</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#18181B]">
                Post / Video / Review URL
              </span>
              <input
                type="url"
                value={postUrl}
                onChange={(e) => setPostUrl(e.target.value)}
                maxLength={400}
                placeholder="https://facebook.com/... or https://instagram.com/..."
                className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#18181B]">
                Verification note / handle (for WhatsApp Status or proof reference)
              </span>
              <textarea
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                rows={3}
                maxLength={600}
                placeholder="Share your username, WhatsApp Status time posted, order number, or brief honest review summary..."
                className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2.5 bg-[#F9F8F6] focus:bg-white"
              />
            </label>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-start gap-2.5 text-xs text-[#63605A] cursor-pointer leading-relaxed">
                <input
                  type="checkbox"
                  checked={disclosureAccepted}
                  onChange={(e) => setDisclosureAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#0F5132]"
                />
                <span>
                  I confirm this is a genuine post or honest review (positive or negative) and clearly discloses eligibility for a promotional store reward per platform policies.
                </span>
              </label>

              {platform === 'ugc_media' && (
                <label className="flex items-start gap-2.5 text-xs text-[#63605A] cursor-pointer leading-relaxed">
                  <input
                    type="checkbox"
                    checked={mediaConsentAccepted}
                    onChange={(e) => setMediaConsentAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#0F5132]"
                  />
                  <span>
                    I grant SAHULATMART.pk consent to share my submitted photo/video feedback with attribution.
                  </span>
                </label>
              )}
            </div>

            {submitError && <p className="text-xs text-red-700">{submitError}</p>}
            {submitMessage && (
              <div className="p-4 bg-[#ECF5F0] border border-[#C6DFD1] rounded-lg text-xs text-[#0F5132] leading-relaxed">
                {submitMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (activeRule ? !activeRule.isActive : false)}
              className="w-full sm:w-auto px-6 py-3 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
            >
              {!profile
                ? 'Sign in to Submit Claim'
                : submitting
                ? 'Submitting...'
                : 'Submit Reward Request'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
