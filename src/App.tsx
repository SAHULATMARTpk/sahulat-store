import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { ShoppingBag } from 'lucide-react';
import {
  ADMIN_EMAIL,
  AppView,
  CartItem,
  LoyaltyTier,
  Order,
  PlatformRewardRule,
  Product,
  RewardHistoryEntry,
  STORE_ADDRESS,
  STORE_NAME,
  STORE_WHATSAPP_NUMBER,
  STORE_WHATSAPP_URL,
  SocialPlatform,
  SocialSubmission,
  StoreSettings,
  UserProfile,
  Voucher,
} from './types';
import {
  DEFAULT_LOYALTY_TIERS,
  DEFAULT_PLATFORM_REWARDS,
  DEFAULT_PRODUCTS,
  DEFAULT_PUBLIC_VOUCHERS,
  DEFAULT_STORE_SETTINGS,
} from './lib/defaults';
import { auth, signInWithGoogle, signOutUser, testConnection } from './lib/firebase';
import {
  ensureUserProfile,
  loadCustomerAccountData,
  loadPublicCatalogData,
} from './lib/storeService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ShopView } from './components/ShopView';
import { RewardsView } from './components/RewardsView';
import { AccountView } from './components/AccountView';
import { ContactView } from './components/ContactView';
import { AdminView } from './components/AdminView';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { WhatsAppFloat } from './components/WhatsAppFloat';

function AppShell() {
  const [view, setView] = useState<AppView>('shop');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Public catalog state
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [tiers, setTiers] = useState<LoyaltyTier[]>(DEFAULT_LOYALTY_TIERS);
  const [platformRewards, setPlatformRewards] = useState<PlatformRewardRule[]>(DEFAULT_PLATFORM_REWARDS);
  const [publicVouchers, setPublicVouchers] = useState<Voucher[]>(DEFAULT_PUBLIC_VOUCHERS);
  const [isDbInitialized, setIsDbInitialized] = useState(false);

  // Auth & private account state
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [personalVouchers, setPersonalVouchers] = useState<Voucher[]>([]);
  const [submissions, setSubmissions] = useState<SocialSubmission[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [history, setHistory] = useState<RewardHistoryEntry[]>([]);

  // Cart & UI overlays
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('sahulatmart_cart');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [bagOpen, setBagOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [sharePrefill, setSharePrefill] = useState<{
    product: Product | null;
    platform: SocialPlatform | null;
  }>({ product: null, platform: null });
  const [toast, setToast] = useState('');

  // Persist cart locally
  useEffect(() => {
    try {
      localStorage.setItem('sahulatmart_cart', JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  // Capture referral code from query parameter (?ref=CODE)
  const pendingRef = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('ref') || '';
  }, []);

  // Listen to Google Maps demo-key quota exceeded event
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const refreshPublic = useCallback(async () => {
    try {
      const data = await loadPublicCatalogData();
      setSettings(data.settings);
      setProducts(data.products);
      setTiers(data.tiers);
      setPlatformRewards(data.platformRewards);
      setPublicVouchers(data.publicVouchers);
      setIsDbInitialized(data.isDbInitialized);
    } catch {
      // keep clean defaults if initial read fails before seeding
    }
  }, []);

  const refreshAccount = useCallback(async (uid: string) => {
    try {
      const acct = await loadCustomerAccountData(uid);
      setPersonalVouchers(acct.personalVouchers);
      setSubmissions(acct.submissions);
      setOrders(acct.orders);
      setHistory(acct.history);
    } catch {
      // keep current state
    }
  }, []);

  useEffect(() => {
    testConnection().then(() => refreshPublic());
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user && user.emailVerified) {
        try {
          const prof = await ensureUserProfile(user, pendingRef);
          setProfile(prof);
          await refreshAccount(user.uid);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
        setPersonalVouchers([]);
        setSubmissions([]);
        setOrders([]);
        setHistory([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [pendingRef, refreshAccount, refreshPublic]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  }

  async function handleSignIn() {
    try {
      await signInWithGoogle();
    } catch {
      showToast('Sign-in was cancelled or blocked.');
    }
  }

  async function handleSignOut() {
    await signOutUser();
    setView('shop');
    showToast('Signed out.');
  }

  function handleAddToCart(product: Product, qty: number) {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(product.stock || 20, next[idx].quantity + qty) };
        return next;
      }
      return [...prev, { product, quantity: qty }];
    });
    showToast(`Added ${product.name} to bag.`);
  }

  function handleUpdateQty(productId: string, qty: number) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.product.id === productId
          ? { ...i, quantity: Math.min(Math.max(1, i.product.stock || 20), qty) }
          : i
      )
    );
  }

  function handleShareToEarn(product: Product, platform: SocialPlatform) {
    setSharePrefill({ product, platform });
    setView('rewards');
    setTimeout(() => {
      document.getElementById('social-earn')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  const allAvailableVouchers = useMemo(() => {
    const map = new Map<string, Voucher>();
    for (const v of publicVouchers) map.set(v.code, v);
    for (const v of personalVouchers) map.set(v.code, v);
    return Array.from(map.values());
  }, [publicVouchers, personalVouchers]);

  const bagCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const isAdmin = Boolean(
    authReady &&
      auth.currentUser?.emailVerified &&
      auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const navItems: { id: AppView; label: string }[] = [
    { id: 'shop', label: 'Shop' },
    { id: 'rewards', label: 'Rewards' },
    { id: 'account', label: 'My Account' },
    { id: 'contact', label: 'Contact' },
    { id: 'admin', label: 'Admin' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6] text-[#18181B]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#F9F8F6]/95 backdrop-blur-sm border-b border-[#E5E3DE]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('shop')}
            className="font-display text-lg md:text-xl font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {STORE_NAME}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#63605A]">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#18181B] ${
                  view === item.id ? 'text-[#18181B] underline underline-offset-8 decoration-[#0F5132] decoration-2' : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#0F5132] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag ({bagCount})</span>
          </button>
        </div>

        {/* Mobile compact tab strip */}
        <div className="md:hidden flex items-center gap-4 px-6 pb-2.5 overflow-x-auto text-xs font-medium text-[#63605A]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id ? 'text-[#0F5132] font-semibold' : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1">
        {view === 'shop' && (
          <ShopView
            products={products}
            tiers={tiers}
            onSelectProduct={setSelectedProduct}
            onAddToCart={handleAddToCart}
            onNavigateRewards={() => setView('rewards')}
            onShareProduct={handleShareToEarn}
          />
        )}

        {view === 'rewards' && (
          <RewardsView
            profile={profile}
            products={products}
            tiers={tiers}
            platformRewards={platformRewards}
            availableVouchers={allAvailableVouchers}
            settings={settings}
            prefillPlatform={sharePrefill.platform}
            prefillProduct={sharePrefill.product}
            onClaimedVoucher={(v) => {
              setPersonalVouchers((prev) => [v, ...prev]);
              setProfile((prev) =>
                prev ? { ...prev, lastBirthdayVoucherYear: new Date().getFullYear() } : prev
              );
            }}
            onSubmissionCreated={(sub) => {
              setSubmissions((prev) => [sub, ...prev]);
            }}
            onRequestSignIn={handleSignIn}
          />
        )}

        {view === 'account' && (
          <AccountView
            profile={profile}
            tiers={tiers}
            personalVouchers={personalVouchers}
            submissions={submissions}
            orders={orders}
            history={history}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onProfileUpdated={(patch) => setProfile((prev) => (prev ? { ...prev, ...patch } : prev))}
          />
        )}

        {view === 'contact' && <ContactView settings={settings} />}

        {view === 'admin' && (
          <AdminView
            profile={profile}
            isAdmin={isAdmin}
            isDbInitialized={isDbInitialized}
            products={products}
            tiers={tiers}
            platformRewards={platformRewards}
            settings={settings}
            onRefreshPublic={refreshPublic}
            onRequestSignIn={handleSignIn}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E5E3DE] mt-16 bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-xs text-[#63605A]">
          <div className="space-y-1">
            <p className="font-display text-base text-[#18181B]">{STORE_NAME}</p>
            <p>{STORE_ADDRESS}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={() => setView('rewards')} className="hover:text-[#18181B] cursor-pointer">
              Rewards &amp; Vouchers
            </button>
            <button type="button" onClick={() => setView('contact')} className="hover:text-[#18181B] cursor-pointer">
              Contact Us
            </button>
            <a
              href={STORE_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#18181B] font-mono tabular-nums"
            >
              WhatsApp: {STORE_WHATSAPP_NUMBER}
            </a>
          </div>
        </div>
      </footer>

      {view !== 'admin' && <WhatsAppFloat />}

      <ProductModal
        product={selectedProduct}
        profile={profile}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onShareToEarn={handleShareToEarn}
        onRequestSignIn={handleSignIn}
      />

      <CartDrawer
        open={bagOpen}
        items={cart}
        profile={profile}
        tiers={tiers}
        availableVouchers={allAvailableVouchers}
        settings={settings}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={(id) => setCart((prev) => prev.filter((i) => i.product.id !== id))}
        onClearCart={() => setCart([])}
        onOrderPlaced={async () => {
          if (profile) {
            await refreshAccount(profile.uid);
            if (auth.currentUser) {
              const refreshed = await ensureUserProfile(auth.currentUser);
              setProfile(refreshed);
            }
          }
          await refreshPublic();
        }}
        onRequestSignIn={handleSignIn}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#18181B] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
