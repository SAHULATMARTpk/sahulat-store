import { FormEvent, useEffect, useState } from 'react';
import { MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  CartItem,
  LoyaltyTier,
  Order,
  STANDARD_SHIPPING_FEE,
  StoreSettings,
  UserProfile,
  Voucher,
} from '../types';
import { getPaymentGatewayRegistry, PaymentMethod } from '../lib/paymentGateways';
import {
  buildWhatsappLink,
  computeTierForProfile,
  evaluateVoucher,
  formatDateShort,
  formatPkr,
  isExpired,
} from '../lib/utils';
import { placeCustomerOrder } from '../lib/storeService';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  profile: UserProfile | null;
  tiers: LoyaltyTier[];
  availableVouchers: Voucher[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: Order) => void;
  onRequestSignIn: () => void;
}

export function CartDrawer({
  open,
  items,
  profile,
  tiers,
  availableVouchers,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
  onRequestSignIn,
}: CartDrawerProps) {
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<Voucher | null>(null);
  const [voucherFeedback, setVoucherFeedback] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [placing, setPlacing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.displayName || '');
      setCustomerPhone((prev) => prev || profile.phone || '');
    }
  }, [profile]);

  if (!open) return null;

  const gateways = getPaymentGatewayRegistry(settings.jazzcashApiStatus, settings.easypaisaApiStatus);
  const selectedGateway = gateways.find((g) => g.id === paymentMethod) || gateways[0];

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const { current: currentTier } = computeTierForProfile(
    profile?.totalSpend || 0,
    profile?.orderCount || 0,
    tiers
  );

  const freeShipAt = currentTier?.freeShippingThreshold ?? 6000;
  const qualifiesFreeShipping = subtotal > 0 && (freeShipAt === 0 || subtotal >= freeShipAt);
  const shippingFee = subtotal === 0 ? 0 : qualifiesFreeShipping ? 0 : STANDARD_SHIPPING_FEE;

  const liveEvaluation = appliedVoucher
    ? evaluateVoucher(appliedVoucher, items, profile?.uid, profile?.orderCount || 0)
    : null;
  const discountAmount = liveEvaluation?.valid ? liveEvaluation.discountAmount : 0;
  const total = Math.max(0, subtotal + shippingFee - discountAmount);

  function applyVoucherByCode(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setAppliedVoucher(null);
      setVoucherFeedback('');
      return;
    }
    const found = availableVouchers.find((v) => v.code.toUpperCase() === code);
    if (!found) {
      setAppliedVoucher(null);
      setVoucherFeedback(`Voucher code "${code}" was not found or is assigned to another account.`);
      return;
    }
    const check = evaluateVoucher(found, items, profile?.uid, profile?.orderCount || 0);
    if (!check.valid) {
      setAppliedVoucher(null);
      setVoucherFeedback(check.reason || 'Voucher cannot be applied to this basket.');
      return;
    }
    setAppliedVoucher(found);
    setVoucherInput(found.code);
    setVoucherFeedback(`Applied ${found.code} — saving ${formatPkr(check.discountAmount)}.`);
  }

  const waCheckoutLink = buildWhatsappLink(
    `Assalam-o-Alaikum SAHULATMART.pk! I need checkout support:\n${items
      .map((i) => `- ${i.quantity}x ${i.product.name} (${formatPkr(i.product.price)})`)
      .join('\n')}\nVoucher: ${appliedVoucher ? appliedVoucher.code : 'None'}\nEstimated Total: ${formatPkr(total)}`
  );

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (!profile) {
      onRequestSignIn();
      return;
    }
    if (items.length === 0) return;

    if (!selectedGateway.availableForCheckout || (paymentMethod !== 'cod' && paymentMethod !== 'bank_transfer')) {
      setErrorMsg(`${selectedGateway.label} is not connected yet. Choose Cash on Delivery, Bank Transfer, or ask our team on WhatsApp.`);
      return;
    }

    const finalName = customerName.trim();
    const finalPhone = customerPhone.trim();
    if (!finalName || finalPhone.length < 5 || shippingAddress.trim().length < 5) {
      setErrorMsg('Please enter your name, phone number, and delivery address.');
      return;
    }

    setPlacing(true);
    try {
      const order = await placeCustomerOrder({
        profile,
        items,
        customerName: finalName,
        customerPhone: finalPhone,
        shippingAddress,
        paymentMethod,
        subtotal,
        shippingFee,
        appliedVoucher: liveEvaluation?.valid ? appliedVoucher : null,
        discountAmount,
        tiers,
      });
      setConfirmedOrder(order);
      setAppliedVoucher(null);
      setVoucherInput('');
      setVoucherFeedback('');
      onClearCart();
      onOrderPlaced(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order right now.');
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#E5E3DE]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E3DE]">
          <div>
            <h2 className="font-display text-xl text-[#18181B]">Your Bag</h2>
            <p className="text-xs text-[#63605A]">
              {currentTier.name} · {qualifiesFreeShipping ? 'Free delivery unlocked' : `Free delivery from ${formatPkr(freeShipAt)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close bag"
            className="p-2 text-[#63605A] hover:text-[#18181B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {confirmedOrder ? (
            <div className="space-y-4">
              <div className="p-5 bg-[#ECF5F0] border border-[#C6DFD1] rounded-xl">
                <p className="text-xs font-medium text-[#0F5132]">Order Confirmed</p>
                <h3 className="font-display text-2xl text-[#18181B] mt-1 font-mono tabular-nums">
                  {confirmedOrder.orderNumber}
                </h3>
                <p className="text-sm text-[#18181B] mt-2 leading-relaxed">
                  Thank you, {confirmedOrder.customerName}. Your order totaling{' '}
                  <span className="font-mono tabular-nums font-medium">{formatPkr(confirmedOrder.total)}</span>{' '}
                  is confirmed and preparing for dispatch.
                </p>
                <p className="text-xs text-[#63605A] mt-2 tabular-nums">
                  Points earned: +{confirmedOrder.pointsEarned} pts
                  {confirmedOrder.discountAmount > 0 && ` · Saved ${formatPkr(confirmedOrder.discountAmount)}`}
                </p>
                <p className="text-xs text-[#63605A] mt-1">
                  Payment: {confirmedOrder.paymentMethod === 'cod' ? 'Cash on Delivery (payable on arrival)' : 'Bank Transfer (awaiting manual verification — no instant charge)'}
                </p>
              </div>
              <p className="text-xs text-[#63605A] leading-relaxed">
                Automated WhatsApp order notifications:{' '}
                {settings.whatsappApiStatus === 'configured'
                  ? `Connected via ${settings.whatsappApiProvider}.`
                  : 'Not active yet — an approved WhatsApp Business API provider has not been configured. You can share your order summary manually on WhatsApp below.'}
              </p>
              <a
                href={buildWhatsappLink(
                  `Assalam-o-Alaikum SAHULATMART.pk! I placed order ${confirmedOrder.orderNumber} (${formatPkr(confirmedOrder.total)}). Please confirm delivery schedule.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Send Order on WhatsApp
              </a>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                }}
                className="w-full px-4 py-2.5 text-sm font-medium border border-[#E5E3DE] text-[#18181B] rounded-lg hover:bg-[#F2F0EC] cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="font-display text-lg text-[#18181B]">Your bag is empty</p>
              <p className="text-sm text-[#63605A]">
                Add essentials to apply discount vouchers and earn loyalty points.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-[#E5E3DE]">
                {items.map((item) => (
                  <div key={item.product.id} className="py-4 flex gap-4">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F2F0EC] shrink-0 border border-[#E5E3DE]">
                      <ProductImage
                        src={item.product.imageUrl}
                        alt={item.product.name}
                        category={item.product.category}
                        title={item.product.name}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#18181B] truncate">
                        {item.product.name}
                      </p>
                      <p className="text-xs font-mono text-[#63605A] mt-0.5 tabular-nums">
                        {formatPkr(item.product.price)}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center border border-[#E5E3DE] rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.product.id, item.quantity - 1)}
                            className="p-1.5 text-[#18181B] hover:bg-[#F2F0EC] cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={item.quantity >= (item.product.stock || 20)}
                            onClick={() =>
                              onUpdateQty(
                                item.product.id,
                                Math.min(item.product.stock || 20, item.quantity + 1)
                              )
                            }
                            className="p-1.5 text-[#18181B] hover:bg-[#F2F0EC] disabled:opacity-35 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.product.id)}
                          className="p-1.5 text-[#63605A] hover:text-red-700 cursor-pointer"
                          aria-label={`Remove ${item.product.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Voucher Input & Quick Pick */}
              <div className="pt-4 border-t border-[#E5E3DE] space-y-2.5">
                <label className="text-xs font-medium text-[#18181B] block">
                  Discount Voucher
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    placeholder="Enter code (e.g. WELCOME10)"
                    className="flex-1 text-sm font-mono border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => applyVoucherByCode(voucherInput)}
                    className="px-4 py-2 text-xs font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#27272A] cursor-pointer whitespace-nowrap"
                  >
                    Apply
                  </button>
                </div>
                {voucherFeedback && (
                  <p className={`text-xs ${liveEvaluation?.valid ? 'text-[#0F5132]' : 'text-red-700'}`}>
                    {voucherFeedback}
                  </p>
                )}
                {availableVouchers.filter((v) => v.isActive && !isExpired(v.expiresAt) && v.usedCount < v.usageLimit).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {availableVouchers
                      .filter((v) => v.isActive && !isExpired(v.expiresAt) && v.usedCount < v.usageLimit)
                      .slice(0, 4)
                      .map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => applyVoucherByCode(v.code)}
                          className="text-[11px] font-mono px-2.5 py-1 bg-[#F2F0EC] text-[#18181B] rounded hover:bg-[#E5E3DE] cursor-pointer whitespace-nowrap"
                          title={`Expires ${formatDateShort(v.expiresAt)}`}
                        >
                          {v.code}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Order Summary */}
              <div className="pt-4 border-t border-[#E5E3DE] space-y-2 text-sm tabular-nums">
                <div className="flex justify-between text-[#63605A]">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatPkr(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#63605A]">
                  <span>Shipping</span>
                  <span className="font-mono">{shippingFee === 0 ? 'Free' : formatPkr(shippingFee)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#0F5132]">
                    <span>Discount ({appliedVoucher?.code})</span>
                    <span className="font-mono">-{formatPkr(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-medium text-[#18181B] pt-2 border-t border-[#E5E3DE]">
                  <span>Total</span>
                  <span className="font-mono text-base">{formatPkr(total)}</span>
                </div>
              </div>

              {/* Checkout Form */}
              <form id="checkout-form" onSubmit={handleCheckout} className="pt-4 border-t border-[#E5E3DE] space-y-3">
                <p className="text-xs font-medium text-[#18181B]">Delivery Details</p>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
                  required
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone / WhatsApp number (e.g. 03001234567)"
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
                  required
                />
                <textarea
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  rows={2}
                  placeholder="House / street / city (e.g. Multan, Punjab)"
                  className="w-full text-sm border border-[#E5E3DE] rounded-lg px-3 py-2 bg-[#F9F8F6] focus:bg-white"
                  required
                />
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#18181B]">Payment Method</p>
                  <div className="grid grid-cols-2 gap-2">
                    {gateways.map((gw) => (
                      <button
                        key={gw.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(gw.id);
                          setErrorMsg('');
                        }}
                        className={`py-2 px-2.5 text-left text-xs rounded-lg border cursor-pointer transition-colors ${
                          paymentMethod === gw.id
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-white text-[#63605A] border-[#E5E3DE] hover:bg-[#F9F8F6]'
                        }`}
                      >
                        <span className="block font-medium truncate">{gw.label}</span>
                        <span className={`block text-[10px] mt-0.5 ${paymentMethod === gw.id ? 'text-white/75' : 'text-[#63605A]'}`}>
                          {gw.status === 'active'
                            ? 'Active'
                            : gw.status === 'manual_verification'
                            ? 'Manual check'
                            : 'Not connected'}
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#63605A] leading-relaxed">
                    {selectedGateway.note}
                  </p>
                </div>

                <p className="text-[11px] text-[#63605A] leading-relaxed">
                  WhatsApp automated status alerts:{' '}
                  {settings.whatsappApiStatus === 'configured'
                    ? `Enabled via ${settings.whatsappApiProvider}`
                    : 'Not active (requires approved WhatsApp Business API connection in Admin settings).'}
                </p>

                {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
              </form>
            </>
          )}
        </div>

        {!confirmedOrder && items.length > 0 && (
          <div className="p-6 border-t border-[#E5E3DE] bg-[#F9F8F6] space-y-2.5">
            <button
              type="submit"
              form="checkout-form"
              disabled={placing || !selectedGateway.availableForCheckout}
              className="w-full px-5 py-3 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3E26] disabled:opacity-45 transition-colors cursor-pointer"
            >
              {!profile
                ? 'Sign in to Checkout'
                : !selectedGateway.availableForCheckout
                ? `${selectedGateway.label} not connected`
                : placing
                ? 'Confirming Order...'
                : `Place Order · ${formatPkr(total)}`}
            </button>
            <a
              href={waCheckoutLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#18181B] border border-[#E5E3DE] bg-white rounded-lg hover:bg-[#F2F0EC] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#0F5132]" />
              Checkout Help on WhatsApp
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
