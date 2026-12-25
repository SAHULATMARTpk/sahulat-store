import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_LOYALTY_TIERS,
  DEFAULT_PLATFORM_REWARDS,
  DEFAULT_PRODUCTS,
  DEFAULT_PUBLIC_VOUCHERS,
  DEFAULT_STORE_SETTINGS,
} from './defaults';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  CartItem,
  ContactMessage,
  LoyaltyTier,
  Order,
  PlatformRewardRule,
  Product,
  Review,
  RewardHistoryEntry,
  SocialSubmission,
  StoreSettings,
  UserProfile,
  Voucher,
} from '../types';
import {
  addDaysIso,
  buildClaimDocId,
  computeTierForProfile,
  generateOrderNumber,
  generateReferenceId,
  generateReferralCode,
  generateVoucherCode,
  getTimestampMillis,
} from './utils';

export async function loadPublicCatalogData(): Promise<{
  settings: StoreSettings;
  products: Product[];
  tiers: LoyaltyTier[];
  platformRewards: PlatformRewardRule[];
  publicVouchers: Voucher[];
  isDbInitialized: boolean;
}> {
  try {
    const [settingsSnap, prodSnap, tiersSnap, platformSnap, voucherSnap] = await Promise.all([
      getDoc(doc(db, 'settings', 'store')),
      getDocs(query(collection(db, 'products'), limit(40))),
      getDocs(query(collection(db, 'loyaltyTiers'), limit(10))),
      getDocs(query(collection(db, 'platformRewards'), limit(12))),
      getDocs(query(collection(db, 'vouchers'), where('assignedUserId', '==', ''), limit(40))),
    ]);

    const settings = settingsSnap.exists()
      ? ({ id: settingsSnap.id, ...settingsSnap.data() } as StoreSettings)
      : DEFAULT_STORE_SETTINGS;

    const products = prodSnap.empty
      ? DEFAULT_PRODUCTS
      : prodSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Product);

    const tiers = tiersSnap.empty
      ? DEFAULT_LOYALTY_TIERS
      : tiersSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as LoyaltyTier)
          .sort((a, b) => a.rank - b.rank);

    const platformRewards = platformSnap.empty
      ? DEFAULT_PLATFORM_REWARDS
      : platformSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as PlatformRewardRule);

    const publicVouchers = voucherSnap.empty
      ? DEFAULT_PUBLIC_VOUCHERS
      : voucherSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Voucher);

    const isDbInitialized = !prodSnap.empty && settingsSnap.exists();
    return { settings, products, tiers, platformRewards, publicVouchers, isDbInitialized };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'public_catalog');
  }
}

export async function initializeStoreSeedData(): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'store'), {
    storeName: DEFAULT_STORE_SETTINGS.storeName,
    address: DEFAULT_STORE_SETTINGS.address,
    whatsappNumber: DEFAULT_STORE_SETTINGS.whatsappNumber,
    whatsappUrl: DEFAULT_STORE_SETTINGS.whatsappUrl,
    email: DEFAULT_STORE_SETTINGS.email,
    businessHours: DEFAULT_STORE_SETTINGS.businessHours,
    whatsappApiStatus: DEFAULT_STORE_SETTINGS.whatsappApiStatus,
    whatsappApiProvider: DEFAULT_STORE_SETTINGS.whatsappApiProvider,
    jazzcashApiStatus: DEFAULT_STORE_SETTINGS.jazzcashApiStatus || 'disconnected',
    easypaisaApiStatus: DEFAULT_STORE_SETTINGS.easypaisaApiStatus || 'disconnected',
    birthdayDiscountType: DEFAULT_STORE_SETTINGS.birthdayDiscountType,
    birthdayDiscountValue: DEFAULT_STORE_SETTINGS.birthdayDiscountValue,
    birthdayMinOrder: DEFAULT_STORE_SETTINGS.birthdayMinOrder,
    birthdayMaxDiscount: DEFAULT_STORE_SETTINGS.birthdayMaxDiscount,
    birthdayExpiryDays: DEFAULT_STORE_SETTINGS.birthdayExpiryDays,
    birthdayEnabled: DEFAULT_STORE_SETTINGS.birthdayEnabled,
    updatedAt: serverTimestamp(),
  });

  for (const product of DEFAULT_PRODUCTS) {
    const { id, ...rest } = product;
    batch.set(doc(db, 'products', id), { ...rest, updatedAt: serverTimestamp() });
  }
  for (const tier of DEFAULT_LOYALTY_TIERS) {
    const { id, ...rest } = tier;
    batch.set(doc(db, 'loyaltyTiers', id), { ...rest, updatedAt: serverTimestamp() });
  }
  for (const rule of DEFAULT_PLATFORM_REWARDS) {
    const { id, ...rest } = rule;
    batch.set(doc(db, 'platformRewards', id), { ...rest, updatedAt: serverTimestamp() });
  }
  for (const v of DEFAULT_PUBLIC_VOUCHERS) {
    const { id, ...rest } = v;
    batch.set(doc(db, 'vouchers', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_store');
  }
}

export async function ensureUserProfile(user: User, referredByCode = ''): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const cleanRef = referredByCode.trim().toUpperCase().slice(0, 32);
    const newProfile: UserProfile = {
      uid: user.uid,
      displayName: (user.displayName || 'Customer').slice(0, 100),
      email: (user.email || '').slice(0, 120),
      phone: '',
      birthday: '',
      loyaltyPoints: 0,
      totalSpend: 0,
      orderCount: 0,
      tierId: 'new_customer',
      referralCode: generateReferralCode(user.uid),
      referredByCode: cleanRef,
      referralCount: 0,
      shareCount: 0,
      lastBirthdayVoucherYear: 0,
    };
    await setDoc(ref, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateOwnProfileFields(
  uid: string,
  fields: { displayName: string; phone: string; birthday: string; referredByCode: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: fields.displayName.trim().slice(0, 100),
      phone: fields.phone.trim().slice(0, 32),
      birthday: fields.birthday.trim().slice(0, 10),
      referredByCode: fields.referredByCode.trim().toUpperCase().slice(0, 32),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function loadCustomerAccountData(uid: string): Promise<{
  personalVouchers: Voucher[];
  submissions: SocialSubmission[];
  orders: Order[];
  history: RewardHistoryEntry[];
}> {
  try {
    const [vSnap, sSnap, oSnap, hSnap] = await Promise.all([
      getDocs(query(collection(db, 'vouchers'), where('assignedUserId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'socialSubmissions'), where('userId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'orders'), where('userId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'rewardHistory'), where('userId', '==', uid), limit(50))),
    ]);
    return {
      personalVouchers: vSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Voucher),
      submissions: sSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as SocialSubmission)
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)),
      orders: oSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Order)
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)),
      history: hSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as RewardHistoryEntry)
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `account/${uid}`);
  }
}

export async function claimBirthdayVoucher(
  profile: UserProfile,
  settings: StoreSettings,
  currentTier: LoyaltyTier
): Promise<Voucher> {
  const year = new Date().getFullYear();
  if (profile.lastBirthdayVoucherYear >= year) {
    throw new Error('You have already claimed your birthday voucher for this year.');
  }
  const voucherId = `bday_${profile.uid.slice(0, 20)}_${year}`;
  const code = generateVoucherCode('BDAY');
  const discountValue =
    settings.birthdayDiscountType === 'percentage'
      ? Math.max(settings.birthdayDiscountValue, currentTier.birthdayDiscountPct || 10)
      : settings.birthdayDiscountValue;

  const voucherData = {
    code,
    title: `${year} Birthday Special (${currentTier.name})`,
    type: 'birthday' as const,
    discountType: settings.birthdayDiscountType,
    discountValue: Math.min(discountValue, settings.birthdayDiscountType === 'percentage' ? 50 : 5000),
    minOrderAmount: settings.birthdayMinOrder,
    maxDiscount: Math.min(settings.birthdayMaxDiscount || 2000, 5000),
    eligibleCategories: [] as string[],
    usageLimit: 1,
    usedCount: 0,
    totalDiscountCost: 0,
    assignedUserId: profile.uid,
    assignedUserEmail: profile.email,
    expiresAt: addDaysIso(settings.birthdayExpiryDays || 30),
    isActive: true,
    description: `Happy Birthday from SAHULATMART.pk! Single-use ${currentTier.name} birthday gift.`,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'vouchers', voucherId), {
      ...voucherData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', profile.uid), {
      lastBirthdayVoucherYear: year,
      updatedAt: serverTimestamp(),
    });
    const histRef = doc(collection(db, 'rewardHistory'));
    batch.set(histRef, {
      userId: profile.uid,
      userName: profile.displayName,
      type: 'birthday_gift',
      title: `Birthday voucher issued: ${code}`,
      description: `Automated ${year} birthday reward for ${currentTier.name}.`,
      voucherCode: code,
      pointsDelta: 0,
      discountAmount: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { id: voucherId, ...voucherData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vouchers/${voucherId}`);
  }
}

export async function placeCustomerOrder(params: {
  profile: UserProfile;
  items: CartItem[];
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: 'cod' | 'bank_transfer';
  subtotal: number;
  shippingFee: number;
  appliedVoucher: Voucher | null;
  discountAmount: number;
  tiers: LoyaltyTier[];
}): Promise<Order> {
  const {
    profile,
    items,
    customerName,
    customerPhone,
    shippingAddress,
    paymentMethod,
    subtotal,
    shippingFee,
    appliedVoucher,
    discountAmount,
    tiers,
  } = params;

  const total = Math.max(0, subtotal + shippingFee - discountAmount);
  const { current: currentTier } = computeTierForProfile(profile.totalSpend, profile.orderCount, tiers);
  const pointsEarned = Math.min(25000, Math.round((total / 100) * currentTier.pointsPer100Pkr));
  const newSpend = profile.totalSpend + total;
  const newOrderCount = profile.orderCount + 1;
  const { current: newTier } = computeTierForProfile(newSpend, newOrderCount, tiers);
  const orderNumber = generateOrderNumber();
  const orderRef = doc(collection(db, 'orders'));
  const userRef = doc(db, 'users', profile.uid);

  // Aggregate ordered quantities per product so duplicate cart rows are validated accurately
  const qtyByProduct = new Map<string, { qty: number; name: string }>();
  for (const item of items) {
    const qty = Math.max(1, Math.round(Number(item.quantity) || 0));
    const existing = qtyByProduct.get(item.product.id);
    if (existing) {
      existing.qty += qty;
    } else {
      qtyByProduct.set(item.product.id, { qty, name: item.product.name });
    }
  }

  for (const entry of qtyByProduct.values()) {
    if (entry.qty > 100) {
      throw new Error(`Maximum 100 units per product per order for "${entry.name}".`);
    }
  }

  try {
    const createdOrder = await runTransaction(db, async (tx) => {
      // 1. ALL READS FIRST (required by Firestore transactions)
      const userSnap = await tx.get(userRef);
      const currentUserData = userSnap.exists() ? (userSnap.data() as UserProfile) : profile;

      const productUpdates: {
        ref: ReturnType<typeof doc>;
        nextStock: number;
      }[] = [];

      for (const [productId, { qty, name }] of qtyByProduct.entries()) {
        const prodRef = doc(db, 'products', productId);
        const prodSnap = await tx.get(prodRef);
        if (!prodSnap.exists()) {
          throw new Error(`"${name}" is no longer available in the catalog. Please remove it from your bag.`);
        }
        const prodData = prodSnap.data() as Product;
        const currentStock = Number(prodData.stock ?? 0);
        if (!prodData.inStock || currentStock < qty) {
          throw new Error(
            currentStock <= 0
              ? `"${prodData.name || name}" is out of stock. Please remove it from your bag to continue.`
              : `Only ${currentStock} left in stock for "${prodData.name || name}". Please reduce the quantity in your bag.`
          );
        }
        productUpdates.push({ ref: prodRef, nextStock: currentStock - qty });
      }

      let voucherToUpdate: {
        ref: ReturnType<typeof doc>;
        nextUsedCount: number;
        nextDiscountCost: number;
      } | null = null;

      if (appliedVoucher) {
        const vRef = doc(db, 'vouchers', appliedVoucher.id);
        const vSnap = await tx.get(vRef);
        if (vSnap.exists()) {
          const vData = vSnap.data() as Voucher;
          if (!vData.isActive || vData.usedCount >= vData.usageLimit) {
            throw new Error(`Voucher ${vData.code} is no longer available or has reached its usage limit.`);
          }
          voucherToUpdate = {
            ref: vRef,
            nextUsedCount: (vData.usedCount || 0) + 1,
            nextDiscountCost: (vData.totalDiscountCost || 0) + discountAmount,
          };
        }
      }

      // Compute fresh spend/order/tier values from server user snapshot
      const liveSpend = Number(currentUserData.totalSpend ?? profile.totalSpend ?? 0);
      const liveOrderCount = Number(currentUserData.orderCount ?? profile.orderCount ?? 0);
      const livePoints = Number(currentUserData.loyaltyPoints ?? profile.loyaltyPoints ?? 0);
      const { current: liveCurrentTier } = computeTierForProfile(liveSpend, liveOrderCount, tiers);
      const livePointsEarned = Math.min(25000, Math.round((total / 100) * liveCurrentTier.pointsPer100Pkr));
      const newSpend = liveSpend + total;
      const newOrderCount = liveOrderCount + 1;
      const { current: newTier } = computeTierForProfile(newSpend, newOrderCount, tiers);

      const orderData = {
        orderNumber,
        userId: profile.uid,
        customerName: customerName.trim().slice(0, 100),
        customerPhone: customerPhone.trim().slice(0, 32),
        shippingAddress: shippingAddress.trim().slice(0, 300),
        items: items.map((item) => ({
          productId: item.product.id,
          name: item.product.name,
          category: item.product.category,
          price: item.product.price,
          quantity: item.quantity,
        })),
        subtotal,
        shippingFee,
        voucherCode: appliedVoucher ? appliedVoucher.code : '',
        discountAmount,
        total,
        pointsEarned: livePointsEarned,
        paymentMethod,
        paymentStatus: (paymentMethod === 'cod' ? 'cod_pending' : 'awaiting_verification') as Order['paymentStatus'],
        status: 'confirmed' as const,
      };

      // 2. ALL WRITES ATOMICALLY
      tx.set(orderRef, {
        ...orderData,
        createdAt: serverTimestamp(),
      });

      for (const update of productUpdates) {
        tx.update(update.ref, {
          stock: update.nextStock,
          inStock: update.nextStock > 0,
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(userRef, {
        totalSpend: newSpend,
        orderCount: newOrderCount,
        loyaltyPoints: livePoints + livePointsEarned,
        tierId: newTier.id,
        updatedAt: serverTimestamp(),
      });

      if (voucherToUpdate) {
        tx.update(voucherToUpdate.ref, {
          usedCount: voucherToUpdate.nextUsedCount,
          totalDiscountCost: voucherToUpdate.nextDiscountCost,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(doc(collection(db, 'rewardHistory')), {
        userId: profile.uid,
        userName: profile.displayName,
        type: 'order_points',
        title: `Points earned on ${orderNumber}`,
        description: `Earned ${livePointsEarned} pts (${liveCurrentTier.name} rate).`,
        voucherCode: appliedVoucher ? appliedVoucher.code : '',
        pointsDelta: livePointsEarned,
        discountAmount: 0,
        createdAt: serverTimestamp(),
      });

      if (appliedVoucher && discountAmount > 0) {
        tx.set(doc(collection(db, 'rewardHistory')), {
          userId: profile.uid,
          userName: profile.displayName,
          type: 'voucher_used',
          title: `Redeemed ${appliedVoucher.code} on ${orderNumber}`,
          description: `Saved PKR ${Math.round(discountAmount).toLocaleString('en-PK')} at checkout.`,
          voucherCode: appliedVoucher.code,
          pointsDelta: 0,
          discountAmount,
          createdAt: serverTimestamp(),
        });
      }

      return { id: orderRef.id, ...orderData };
    });

    return createdOrder;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('out of stock') ||
        error.message.includes('left in stock') ||
        error.message.includes('no longer available') ||
        error.message.includes('Maximum 100'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'orders');
  }
}

export async function loadProductReviews(productId: string): Promise<Review[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'reviews'), where('productId', '==', productId), limit(30))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Review);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function submitProductReview(params: {
  product: Product;
  profile: UserProfile;
  rating: number;
  comment: string;
  isIncentivized: boolean;
}): Promise<Review> {
  const ref = doc(collection(db, 'reviews'));
  const data = {
    productId: params.product.id,
    productName: params.product.name.slice(0, 120),
    userId: params.profile.uid,
    authorName: params.profile.displayName.slice(0, 80),
    rating: Math.min(5, Math.max(1, Math.round(params.rating))),
    comment: params.comment.trim().slice(0, 1000),
    isIncentivized: params.isIncentivized,
    disclosureText: params.isIncentivized
      ? 'Reviewer disclosed this honest review is eligible for a reward regardless of rating.'
      : '',
  };
  try {
    await setDoc(ref, { ...data, createdAt: serverTimestamp() });
    return { id: ref.id, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reviews');
  }
}

export async function submitSocialRewardClaim(params: {
  profile: UserProfile;
  platform: PlatformRewardRule['platform'];
  productId: string;
  productName: string;
  postUrl: string;
  proofNote: string;
  disclosureAccepted: boolean;
  mediaConsentAccepted: boolean;
}): Promise<SocialSubmission> {
  const target = params.postUrl.trim() || params.productId || params.proofNote.trim().slice(0, 40);
  const claimKey = `${params.profile.uid}:${params.platform}:${target.toLowerCase()}`.slice(0, 180);
  const docId = buildClaimDocId(params.profile.uid, params.platform, target);
  const ref = doc(db, 'socialSubmissions', docId);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      throw new Error(
        'A reward request already exists for this post or product on that platform. Duplicate claims are blocked.'
      );
    }
    const payload = {
      referenceId: generateReferenceId(),
      userId: params.profile.uid,
      userName: params.profile.displayName.slice(0, 100),
      userEmail: params.profile.email.slice(0, 120),
      platform: params.platform,
      productId: params.productId.slice(0, 128),
      productName: params.productName.slice(0, 120),
      postUrl: params.postUrl.trim().slice(0, 400),
      proofNote: params.proofNote.trim().slice(0, 600),
      claimKey,
      disclosureAccepted: params.disclosureAccepted,
      mediaConsentAccepted: params.mediaConsentAccepted,
      status: 'pending' as const,
      adminNote: '',
      issuedVoucherCode: '',
    };
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    return { id: docId, ...payload };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Duplicate claims are blocked')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `socialSubmissions/${docId}`);
  }
}

export async function submitContactInquiry(params: {
  name: string;
  email: string;
  phone: string;
  topic: ContactMessage['topic'];
  orderNumber: string;
  message: string;
}): Promise<string> {
  const ref = doc(collection(db, 'contactMessages'));
  try {
    await setDoc(ref, {
      name: params.name.trim().slice(0, 100),
      email: params.email.trim().slice(0, 120),
      phone: params.phone.trim().slice(0, 32),
      topic: params.topic,
      orderNumber: params.orderNumber.trim().slice(0, 40),
      message: params.message.trim().slice(0, 1500),
      status: 'open',
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'contactMessages');
  }
}

// ADMIN OPERATIONS
export async function loadAdminDashboardData(): Promise<{
  vouchers: Voucher[];
  submissions: SocialSubmission[];
  users: UserProfile[];
  history: RewardHistoryEntry[];
  messages: ContactMessage[];
  orders: Order[];
}> {
  try {
    const [vSnap, sSnap, uSnap, hSnap, mSnap, oSnap] = await Promise.all([
      getDocs(query(collection(db, 'vouchers'), limit(100))),
      getDocs(query(collection(db, 'socialSubmissions'), limit(100))),
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'rewardHistory'), limit(100))),
      getDocs(query(collection(db, 'contactMessages'), limit(100))),
      getDocs(query(collection(db, 'orders'), limit(100))),
    ]);
    return {
      vouchers: vSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Voucher),
      submissions: sSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as SocialSubmission)
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)),
      users: uSnap.docs.map((d) => d.data() as UserProfile),
      history: hSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as RewardHistoryEntry)
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)),
      messages: mSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as ContactMessage)
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)),
      orders: oSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Order)
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminCreateVoucher(
  payload: Omit<Voucher, 'id' | 'usedCount' | 'totalDiscountCost' | 'createdAt' | 'updatedAt'>
): Promise<Voucher> {
  const docId = `v_${payload.code.toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString(36)}`;
  const data = {
    ...payload,
    code: payload.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40),
    usedCount: 0,
    totalDiscountCost: 0,
  };
  try {
    await setDoc(doc(db, 'vouchers', docId), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (data.assignedUserId) {
      await setDoc(doc(collection(db, 'rewardHistory')), {
        userId: data.assignedUserId,
        userName: data.assignedUserEmail || 'Customer',
        type: data.type === 'referral' ? 'referral_reward' : data.type === 'milestone' ? 'milestone_reward' : 'voucher_issued',
        title: `Issued voucher ${data.code}`,
        description: data.title,
        voucherCode: data.code,
        pointsDelta: 0,
        discountAmount: 0,
        createdAt: serverTimestamp(),
      });
    }
    return { id: docId, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'vouchers');
  }
}

export async function adminToggleVoucher(voucher: Voucher): Promise<void> {
  try {
    await updateDoc(doc(db, 'vouchers', voucher.id), {
      isActive: !voucher.isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vouchers/${voucher.id}`);
  }
}

export async function adminDeleteVoucher(voucherId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'vouchers', voucherId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vouchers/${voucherId}`);
  }
}

export async function adminApproveSocialSubmission(
  submission: SocialSubmission,
  rule: PlatformRewardRule,
  adminNote: string,
  targetUserProfile?: UserProfile
): Promise<Voucher> {
  const code = generateVoucherCode(submission.platform.slice(0, 3));
  const voucherId = `soc_${submission.id.slice(0, 32)}_${Date.now().toString(36)}`;
  const voucherData = {
    code,
    title: `${rule.label} Reward`,
    type: 'social_reward' as const,
    discountType: rule.discountType,
    discountValue: Math.max(1, rule.discountValue),
    minOrderAmount: rule.minOrderAmount,
    maxDiscount: rule.maxDiscount,
    eligibleCategories: [] as string[],
    usageLimit: 1,
    usedCount: 0,
    totalDiscountCost: 0,
    assignedUserId: submission.userId,
    assignedUserEmail: submission.userEmail,
    expiresAt: addDaysIso(rule.expiryDays || 30),
    isActive: true,
    description: `Issued for verified request ${submission.referenceId} (${rule.label}).`,
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'socialSubmissions', submission.id), {
      status: 'approved',
      adminNote: adminNote.trim().slice(0, 300) || 'Verified and approved.',
      issuedVoucherCode: code,
      reviewedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'vouchers', voucherId), {
      ...voucherData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'rewardHistory')), {
      userId: submission.userId,
      userName: submission.userName,
      type: 'social_approved',
      title: `Approved ${rule.label} (${submission.referenceId})`,
      description: `Issued voucher ${code} and ${rule.pointsReward} bonus points.`,
      voucherCode: code,
      pointsDelta: rule.pointsReward || 0,
      discountAmount: 0,
      createdAt: serverTimestamp(),
    });
    if (targetUserProfile) {
      batch.update(doc(db, 'users', submission.userId), {
        loyaltyPoints: (targetUserProfile.loyaltyPoints || 0) + (rule.pointsReward || 0),
        shareCount: (targetUserProfile.shareCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { id: voucherId, ...voucherData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `socialSubmissions/${submission.id}`);
  }
}

export async function adminRejectSocialSubmission(
  submissionId: string,
  adminNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'socialSubmissions', submissionId), {
      status: 'rejected',
      adminNote: adminNote.trim().slice(0, 300) || 'Unable to verify submission requirements.',
      issuedVoucherCode: '',
      reviewedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `socialSubmissions/${submissionId}`);
  }
}

export async function adminSaveLoyaltyTier(tier: LoyaltyTier): Promise<void> {
  const { id, ...rest } = tier;
  try {
    await setDoc(doc(db, 'loyaltyTiers', id), {
      ...rest,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `loyaltyTiers/${id}`);
  }
}

export async function adminSavePlatformReward(rule: PlatformRewardRule): Promise<void> {
  const { id, ...rest } = rule;
  try {
    await setDoc(doc(db, 'platformRewards', id), {
      ...rest,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `platformRewards/${id}`);
  }
}

export async function adminSaveStoreSettings(settings: StoreSettings): Promise<void> {
  const { id: _ignore, ...rest } = settings;
  try {
    await setDoc(doc(db, 'settings', 'store'), {
      ...rest,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'settings/store');
  }
}

export async function adminUpdateMessageStatus(
  messageId: string,
  status: ContactMessage['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'contactMessages', messageId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contactMessages/${messageId}`);
  }
}

export async function adminSaveProduct(product: Product): Promise<void> {
  const cleanId =
    product.id?.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) ||
    `prod-${product.slug.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40)}-${Date.now().toString(36)}`;
  const cleanSlug = (product.slug || product.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || `item-${Date.now().toString(36)}`;

  const payload: Record<string, unknown> = {
    slug: cleanSlug,
    name: product.name.trim().slice(0, 120),
    category: product.category.trim().slice(0, 60) || 'General',
    price: Math.max(0, Math.min(5000000, Number(product.price) || 0)),
    description: product.description.trim().slice(0, 800) || product.name.trim().slice(0, 120),
    imageUrl: (product.imageUrl || '').trim().slice(0, 300),
    stock: Math.max(0, Math.min(100000, Math.round(Number(product.stock) || 0))),
    inStock: Boolean(product.inStock && (Number(product.stock) || 0) > 0),
    featured: Boolean(product.featured),
    specs: (product.specs || []).map((s) => s.trim()).filter(Boolean).slice(0, 8),
    updatedAt: serverTimestamp(),
  };
  if (product.compareAtPrice && Number(product.compareAtPrice) > 0) {
    payload.compareAtPrice = Math.min(5000000, Number(product.compareAtPrice));
  }

  try {
    await setDoc(doc(db, 'products', cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${cleanId}`);
  }
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

const RESTOCKED_ORDER_STATUSES = new Set<Order['status']>(['cancelled', 'refunded']);

export async function adminUpdateOrderStatus(
  orderId: string,
  status: Order['status'],
  paymentStatus?: Order['paymentStatus']
): Promise<{ stockAction: 'none' | 'restored' | 'deducted' }> {
  const orderRef = doc(db, 'orders', orderId);
  try {
    return await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Order record not found.');
      }
      const orderData = orderSnap.data() as Order;
      const prevStatus = orderData.status;
      const wasRestocked = RESTOCKED_ORDER_STATUSES.has(prevStatus);
      const willBeRestocked = RESTOCKED_ORDER_STATUSES.has(status);

      let stockAction: 'none' | 'restored' | 'deducted' = 'none';
      const qtyByProduct = new Map<string, { qty: number; name: string }>();
      for (const item of orderData.items || []) {
        const qty = Math.max(0, Math.round(Number(item.quantity) || 0));
        if (!item.productId || qty === 0) continue;
        const existing = qtyByProduct.get(item.productId);
        if (existing) {
          existing.qty += qty;
        } else {
          qtyByProduct.set(item.productId, { qty, name: item.name });
        }
      }

      const productUpdates: { ref: ReturnType<typeof doc>; nextStock: number }[] = [];

      if (!wasRestocked && willBeRestocked) {
        stockAction = 'restored';
        for (const [productId, { qty }] of qtyByProduct.entries()) {
          const prodRef = doc(db, 'products', productId);
          const prodSnap = await tx.get(prodRef);
          if (!prodSnap.exists()) continue;
          const currentStock = Number(prodSnap.data().stock ?? 0);
          productUpdates.push({ ref: prodRef, nextStock: Math.min(100000, currentStock + qty) });
        }
      } else if (wasRestocked && !willBeRestocked) {
        stockAction = 'deducted';
        for (const [productId, { qty, name }] of qtyByProduct.entries()) {
          const prodRef = doc(db, 'products', productId);
          const prodSnap = await tx.get(prodRef);
          if (!prodSnap.exists()) continue;
          const currentStock = Number(prodSnap.data().stock ?? 0);
          if (currentStock < qty) {
            throw new Error(
              `Cannot reopen order: only ${currentStock} left in stock for "${name}" (needs ${qty}).`
            );
          }
          productUpdates.push({ ref: prodRef, nextStock: currentStock - qty });
        }
      }

      const patch: Record<string, unknown> = { status };
      if (paymentStatus) patch.paymentStatus = paymentStatus;
      tx.update(orderRef, patch);

      for (const update of productUpdates) {
        tx.update(update.ref, {
          stock: update.nextStock,
          inStock: update.nextStock > 0,
          updatedAt: serverTimestamp(),
        });
      }

      return { stockAction };
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Cannot reopen') || error.message.includes('not found'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminIssueReferralReward(
  referrer: UserProfile,
  referredCustomer: UserProfile,
  discountValue = 500,
  minOrderAmount = 3000,
  bonusPoints = 250
): Promise<Voucher> {
  const code = generateVoucherCode('REF');
  const voucherId = `ref_${referrer.uid.slice(0, 16)}_${Date.now().toString(36)}`;
  const voucherData = {
    code,
    title: `Referral Reward (${referredCustomer.displayName})`,
    type: 'referral' as const,
    discountType: 'fixed' as const,
    discountValue: Math.max(1, discountValue),
    minOrderAmount: Math.max(0, minOrderAmount),
    maxDiscount: Math.max(1, discountValue),
    eligibleCategories: [] as string[],
    usageLimit: 1,
    usedCount: 0,
    totalDiscountCost: 0,
    assignedUserId: referrer.uid,
    assignedUserEmail: referrer.email,
    expiresAt: addDaysIso(45),
    isActive: true,
    description: `Thank you for referring ${referredCustomer.displayName} to SAHULATMART.pk.`,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'vouchers', voucherId), {
      ...voucherData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', referrer.uid), {
      referralCount: (referrer.referralCount || 0) + 1,
      loyaltyPoints: (referrer.loyaltyPoints || 0) + bonusPoints,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'rewardHistory')), {
      userId: referrer.uid,
      userName: referrer.displayName,
      type: 'referral_reward',
      title: `Referral reward issued: ${code}`,
      description: `Referred ${referredCustomer.displayName} (+${bonusPoints} pts).`,
      voucherCode: code,
      pointsDelta: bonusPoints,
      discountAmount: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { id: voucherId, ...voucherData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `referrals/${referrer.uid}`);
  }
}
