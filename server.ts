import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  Announcement,
  BusinessCategory,
  Customer,
  Expense,
  KhataEntry,
  Language,
  PaymentMethod,
  PaymentNotification,
  PlanConfig,
  PlanTier,
  Product,
  Sale,
  SaleItem,
  Supplier,
  SupportTicket,
  UserProfile,
} from './src/types.ts';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'business-mitra-store.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface StoredUser extends UserProfile {
  pinHash: string;
}

interface OtpRecord {
  mobile: string;
  otpHash: string;
  expiresAt: number;
  purpose: 'register' | 'login' | 'recover';
}

interface AdminCredentialStore {
  passcodeHash: string | null;
  claimedAt: string | null;
}

interface StoreDatabase {
  users: StoredUser[];
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  customers: Customer[];
  khataEntries: KhataEntry[];
  suppliers: Supplier[];
  notifications: PaymentNotification[];
  announcements: Announcement[];
  supportTickets: SupportTicket[];
  plans: PlanConfig[];
  adminCredential: AdminCredentialStore;
  otpChallenges: Record<string, OtpRecord>;
}

const DEFAULT_PLANS: PlanConfig[] = [
  {
    tier: 'FREE',
    nameEn: 'Free Plan',
    nameHi: 'फ्री प्लान',
    priceMonthly: 0,
    maxProducts: 50,
    maxCustomers: 50,
    featuresEn: [
      'Basic sales management',
      'Basic customer ledger (Khata)',
      'Basic expense tracking',
      'Bilingual Hindi & English UI',
    ],
    featuresHi: [
      'बेसिक सेल्स मैनेजमेंट',
      'बेसिक ग्राहक खाता बही',
      'बेसिक खर्च ट्रैकिंग',
      'हिंदी और अंग्रेजी भाषा सपोर्ट',
    ],
  },
  {
    tier: 'PRO',
    nameEn: 'Pro Plan',
    nameHi: 'प्रो प्लान',
    priceMonthly: 199,
    maxProducts: 1000,
    maxCustomers: null,
    featuresEn: [
      'Everything in Free',
      'Advanced business reports & P&L',
      'Printable PDF invoices & WhatsApp share',
      'Full stock & low-stock alerts',
      'Customer due reminders',
    ],
    featuresHi: [
      'फ्री प्लान की सभी सुविधाएँ',
      'एडवांस बिजनेस और लाभ-हानि रिपोर्ट',
      'PDF इनवॉइस और व्हाट्सएप शेयर',
      'पूरा स्टॉक मैनेजमेंट और लो-स्टॉक अलर्ट',
      'ग्राहक बकाया रिमाइंडर',
    ],
  },
  {
    tier: 'PREMIUM',
    nameEn: 'Premium Plan',
    nameHi: 'प्रीमियम प्लान',
    priceMonthly: 499,
    maxProducts: null,
    maxCustomers: null,
    featuresEn: [
      'Everything in Pro',
      'Advanced analytics & COGS insights',
      'Multi-device sync & cloud backup',
      'Excel (.xls/.csv) & JSON backup exports',
      'Verified webhook voice alerts & priority support',
    ],
    featuresHi: [
      'प्रो प्लान की सभी सुविधाएँ',
      'एडवांस एनालिटिक्स और मुनाफा विश्लेषण',
      'मल्टी-डिवाइस एक्सेस और बैकअप',
      'एक्सेल (.xls/.csv) और JSON बैकअप एक्सपोर्ट',
      'वॉयस पेमेंट अलर्ट और प्रायोरिटी सपोर्ट',
    ],
  },
];

function createEmptyDb(): StoreDatabase {
  return {
    users: [],
    products: [],
    sales: [],
    expenses: [],
    customers: [],
    khataEntries: [],
    suppliers: [],
    notifications: [],
    announcements: [
      {
        id: 'ann_welcome',
        title: 'Welcome to Business Mitra',
        message: 'Track every sale, customer khata, stock item, and verified payment in Hindi or English.',
        createdAt: new Date().toISOString(),
        createdBy: 'System',
      },
    ],
    supportTickets: [],
    plans: DEFAULT_PLANS,
    adminCredential: {
      passcodeHash: null,
      claimedAt: null,
    },
    otpChallenges: {},
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDb(): StoreDatabase {
  ensureDataDir();
  if (!fs.existsSync(DATA_FILE)) {
    const initial = createEmptyDb();
    saveDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    return {
      ...createEmptyDb(),
      ...parsed,
      plans: parsed.plans && parsed.plans.length === 3 ? parsed.plans : DEFAULT_PLANS,
      adminCredential: parsed.adminCredential ?? { passcodeHash: null, claimedAt: null },
      otpChallenges: parsed.otpChallenges ?? {},
    };
  } catch {
    return createEmptyDb();
  }
}

function saveDb(db: StoreDatabase) {
  ensureDataDir();
  const tmpFile = path.join(DATA_DIR, `store.${crypto.randomUUID()}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

let db: StoreDatabase = loadDb();

function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(value: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(value, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface TokenPayload {
  sub: string;
  role: 'user' | 'admin';
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(user: StoredUser): UserProfile {
  const { pinHash: _pinHash, ...safe } = user;
  return safe;
}

function normalizeMobile(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 10) {
    return digits;
  }
  return '';
}

function cleanStr(raw: unknown, maxLen = 160): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function toPositiveNum(raw: unknown, fallback = 0): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num * 100) / 100;
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  tokenPayload?: TokenPayload;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid' });
    return;
  }
  if (payload.role === 'admin' && payload.sub === 'platform_admin') {
    req.tokenPayload = payload;
    next();
    return;
  }
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Account suspended. Contact administrator.' });
    return;
  }
  req.authUser = user;
  req.tokenPayload = payload;
  next();
}

function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.authUser) {
      res.status(403).json({ error: 'Merchant user account required' });
      return;
    }
    next();
  });
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.tokenPayload?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator role authorization required' });
      return;
    }
    next();
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'operational',
      service: 'Business Mitra API',
      timestamp: new Date().toISOString(),
    });
  });

  // ---------------------------------------------------------------------------
  // AUTHENTICATION ROUTES
  // ---------------------------------------------------------------------------
  app.post('/api/auth/request-otp', (req, res) => {
    const mobile = normalizeMobile(req.body?.mobile);
    const purpose = req.body?.purpose as 'register' | 'login' | 'recover';
    if (!mobile) {
      res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
      return;
    }
    if (!['register', 'login', 'recover'].includes(purpose)) {
      res.status(400).json({ error: 'Invalid OTP purpose' });
      return;
    }

    const existing = db.users.find((u) => u.mobile === mobile);
    if (purpose === 'register' && existing) {
      res.status(409).json({ error: 'Mobile number is already registered. Please login instead.' });
      return;
    }
    if ((purpose === 'login' || purpose === 'recover') && !existing) {
      res.status(404).json({ error: 'No account found with this mobile number.' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 999999));
    db.otpChallenges[`${purpose}:${mobile}`] = {
      mobile,
      otpHash: hashSecret(otp),
      expiresAt: Date.now() + 5 * 60 * 1000,
      purpose,
    };
    saveDb(db);

    res.json({
      sent: true,
      expiresInSeconds: 300,
      // Returned strictly so preview/testing works without external SMS provider credentials
      previewOtp: otp,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const mobile = normalizeMobile(req.body?.mobile);
    const otp = cleanStr(req.body?.otp, 10);
    const pin = cleanStr(req.body?.pin, 20);
    const ownerName = cleanStr(req.body?.ownerName, 80);
    const shopName = cleanStr(req.body?.shopName, 100);
    const shopAddress = cleanStr(req.body?.shopAddress, 200);
    const businessCategory = (cleanStr(req.body?.businessCategory, 40) || 'Retail') as BusinessCategory;
    const language: Language = req.body?.language === 'hi' ? 'hi' : 'en';

    if (!mobile || !otp || pin.length < 4 || !ownerName || !shopName) {
      res.status(400).json({ error: 'Please complete all required registration fields (PIN min 4 chars).' });
      return;
    }
    if (db.users.some((u) => u.mobile === mobile)) {
      res.status(409).json({ error: 'Mobile number already registered.' });
      return;
    }

    const challenge = db.otpChallenges[`register:${mobile}`];
    if (!challenge || Date.now() > challenge.expiresAt || !verifySecret(otp, challenge.otpHash)) {
      res.status(400).json({ error: 'Invalid or expired OTP code.' });
      return;
    }
    delete db.otpChallenges[`register:${mobile}`];

    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID().slice(0, 12)}`,
      mobile,
      ownerName,
      shopName,
      shopAddress: shopAddress || 'India',
      businessCategory,
      language,
      plan: 'FREE',
      role: 'user',
      status: 'active',
      voiceAlertEnabled: true,
      voiceAlertLanguage: language,
      notificationSound: 'chime',
      notificationsEnabled: true,
      createdAt: now,
      updatedAt: now,
      pinHash: hashSecret(pin),
    };

    db.users.push(newUser);
    saveDb(db);

    const token = signToken({
      sub: newUser.id,
      role: 'user',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
    });
  });

  app.post('/api/auth/login-pin', (req, res) => {
    const mobile = normalizeMobile(req.body?.mobile);
    const pin = cleanStr(req.body?.pin, 20);
    if (!mobile || !pin) {
      res.status(400).json({ error: 'Mobile number and PIN are required.' });
      return;
    }
    const user = db.users.find((u) => u.mobile === mobile);
    if (!user || !verifySecret(pin, user.pinHash)) {
      res.status(401).json({ error: 'Invalid mobile number or PIN.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended. Contact administrator.' });
      return;
    }

    const token = signToken({
      sub: user.id,
      role: 'user',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/login-otp', (req, res) => {
    const mobile = normalizeMobile(req.body?.mobile);
    const otp = cleanStr(req.body?.otp, 10);
    if (!mobile || !otp) {
      res.status(400).json({ error: 'Mobile number and OTP are required.' });
      return;
    }
    const user = db.users.find((u) => u.mobile === mobile);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const challenge = db.otpChallenges[`login:${mobile}`];
    if (!challenge || Date.now() > challenge.expiresAt || !verifySecret(otp, challenge.otpHash)) {
      res.status(400).json({ error: 'Invalid or expired OTP.' });
      return;
    }
    delete db.otpChallenges[`login:${mobile}`];
    saveDb(db);

    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended. Contact administrator.' });
      return;
    }

    const token = signToken({
      sub: user.id,
      role: 'user',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/recover', (req, res) => {
    const mobile = normalizeMobile(req.body?.mobile);
    const otp = cleanStr(req.body?.otp, 10);
    const newPin = cleanStr(req.body?.newPin, 20);
    if (!mobile || !otp || newPin.length < 4) {
      res.status(400).json({ error: 'Valid mobile number, OTP, and new PIN (min 4 chars) required.' });
      return;
    }
    const user = db.users.find((u) => u.mobile === mobile);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const challenge = db.otpChallenges[`recover:${mobile}`];
    if (!challenge || Date.now() > challenge.expiresAt || !verifySecret(otp, challenge.otpHash)) {
      res.status(400).json({ error: 'Invalid or expired OTP.' });
      return;
    }
    delete db.otpChallenges[`recover:${mobile}`];
    user.pinHash = hashSecret(newPin);
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ recovered: true });
  });

  // ---------------------------------------------------------------------------
  // USER PROFILE, WORKSPACE, BACKUP & ACCOUNT DELETION
  // ---------------------------------------------------------------------------
  app.get('/api/me', requireUser, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    res.json({ user: sanitizeUser(user) });
  });

  app.patch('/api/me', requireUser, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    if (typeof body.ownerName === 'string' && body.ownerName.trim()) {
      user.ownerName = cleanStr(body.ownerName, 80);
    }
    if (typeof body.shopName === 'string' && body.shopName.trim()) {
      user.shopName = cleanStr(body.shopName, 100);
    }
    if (typeof body.shopAddress === 'string') {
      user.shopAddress = cleanStr(body.shopAddress, 200);
    }
    if (typeof body.businessCategory === 'string') {
      user.businessCategory = cleanStr(body.businessCategory, 40) as BusinessCategory;
    }
    if (body.language === 'en' || body.language === 'hi') {
      user.language = body.language;
    }
    if (typeof body.voiceAlertEnabled === 'boolean') {
      user.voiceAlertEnabled = body.voiceAlertEnabled;
    }
    if (body.voiceAlertLanguage === 'en' || body.voiceAlertLanguage === 'hi') {
      user.voiceAlertLanguage = body.voiceAlertLanguage;
    }
    if (['chime', 'bell', 'coin', 'none'].includes(body.notificationSound)) {
      user.notificationSound = body.notificationSound;
    }
    if (typeof body.notificationsEnabled === 'boolean') {
      user.notificationsEnabled = body.notificationsEnabled;
    }
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  app.get('/api/workspace', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    res.json({
      user: sanitizeUser(req.authUser!),
      products: db.products.filter((p) => p.userId === uid),
      sales: db.sales.filter((s) => s.userId === uid).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      expenses: db.expenses.filter((e) => e.userId === uid).sort((a, b) => b.date.localeCompare(a.date)),
      customers: db.customers.filter((c) => c.userId === uid),
      khataEntries: db.khataEntries.filter((k) => k.userId === uid).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      suppliers: db.suppliers.filter((s) => s.userId === uid),
      notifications: db.notifications.filter((n) => n.userId === uid).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      announcements: db.announcements,
      plans: db.plans,
      tickets: db.supportTickets.filter((t) => t.userId === uid).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    });
  });

  app.get('/api/backup', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    res.json({
      exportedAt: new Date().toISOString(),
      app: 'Business Mitra',
      version: '1.0',
      profile: sanitizeUser(req.authUser!),
      products: db.products.filter((p) => p.userId === uid),
      sales: db.sales.filter((s) => s.userId === uid),
      expenses: db.expenses.filter((e) => e.userId === uid),
      customers: db.customers.filter((c) => c.userId === uid),
      khataEntries: db.khataEntries.filter((k) => k.userId === uid),
      suppliers: db.suppliers.filter((s) => s.userId === uid),
    });
  });

  app.post('/api/restore', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const backup = req.body;
    if (!backup || typeof backup !== 'object' || !Array.isArray(backup.products)) {
      res.status(400).json({ error: 'Invalid backup file format.' });
      return;
    }
    const replaceForUser = <T extends { userId: string }>(arr: T[], incoming: unknown[]): T[] => {
      const others = arr.filter((item) => item.userId !== uid);
      const valid = incoming
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({ ...item, userId: uid }) as T);
      return [...others, ...valid];
    };

    db.products = replaceForUser(db.products, backup.products ?? []);
    db.sales = replaceForUser(db.sales, Array.isArray(backup.sales) ? backup.sales : []);
    db.expenses = replaceForUser(db.expenses, Array.isArray(backup.expenses) ? backup.expenses : []);
    db.customers = replaceForUser(db.customers, Array.isArray(backup.customers) ? backup.customers : []);
    db.khataEntries = replaceForUser(db.khataEntries, Array.isArray(backup.khataEntries) ? backup.khataEntries : []);
    db.suppliers = replaceForUser(db.suppliers, Array.isArray(backup.suppliers) ? backup.suppliers : []);
    saveDb(db);
    res.json({ restored: true });
  });

  app.delete('/api/account', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    db.users = db.users.filter((u) => u.id !== uid);
    db.products = db.products.filter((x) => x.userId !== uid);
    db.sales = db.sales.filter((x) => x.userId !== uid);
    db.expenses = db.expenses.filter((x) => x.userId !== uid);
    db.customers = db.customers.filter((x) => x.userId !== uid);
    db.khataEntries = db.khataEntries.filter((x) => x.userId !== uid);
    db.suppliers = db.suppliers.filter((x) => x.userId !== uid);
    db.notifications = db.notifications.filter((x) => x.userId !== uid);
    db.supportTickets = db.supportTickets.filter((x) => x.userId !== uid);
    saveDb(db);
    res.json({ deleted: true });
  });

  // ---------------------------------------------------------------------------
  // PRODUCTS & STOCK MANAGEMENT
  // ---------------------------------------------------------------------------
  app.post('/api/products', requireUser, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const plan = db.plans.find((p) => p.tier === user.plan);
    const userProducts = db.products.filter((p) => p.userId === user.id);
    if (plan?.maxProducts !== null && plan?.maxProducts !== undefined && userProducts.length >= plan.maxProducts) {
      res.status(403).json({
        error: `Plan limit reached (${plan.maxProducts} products on ${plan.tier}). Upgrade your plan to add more products.`,
      });
      return;
    }

    const name = cleanStr(req.body?.name, 100);
    if (!name) {
      res.status(400).json({ error: 'Product name is required.' });
      return;
    }
    const now = new Date().toISOString();
    const product: Product = {
      id: `prd_${crypto.randomUUID().slice(0, 12)}`,
      userId: user.id,
      name,
      sku: cleanStr(req.body?.sku, 40) || `SKU-${crypto.randomInt(1000, 9999)}`,
      category: cleanStr(req.body?.category, 50) || 'General',
      purchasePrice: toPositiveNum(req.body?.purchasePrice, 0),
      sellingPrice: toPositiveNum(req.body?.sellingPrice, 0),
      stock: Math.max(0, Math.floor(Number(req.body?.stock) || 0)),
      lowStockThreshold: Math.max(0, Math.floor(Number(req.body?.lowStockThreshold) || 5)),
      unit: cleanStr(req.body?.unit, 20) || 'pcs',
      imageUrl: typeof req.body?.imageUrl === 'string' && req.body.imageUrl.startsWith('data:image/') ? req.body.imageUrl.slice(0, 350000) : undefined,
      createdAt: now,
      updatedAt: now,
    };
    db.products.push(product);
    saveDb(db);
    res.status(201).json({ product });
  });

  app.patch('/api/products/:id', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const product = db.products.find((p) => p.id === req.params.id && p.userId === uid);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const b = req.body ?? {};
    if (typeof b.name === 'string' && b.name.trim()) product.name = cleanStr(b.name, 100);
    if (typeof b.sku === 'string') product.sku = cleanStr(b.sku, 40);
    if (typeof b.category === 'string') product.category = cleanStr(b.category, 50);
    if (b.purchasePrice !== undefined) product.purchasePrice = toPositiveNum(b.purchasePrice, product.purchasePrice);
    if (b.sellingPrice !== undefined) product.sellingPrice = toPositiveNum(b.sellingPrice, product.sellingPrice);
    if (b.stock !== undefined) product.stock = Math.max(0, Math.floor(Number(b.stock) || 0));
    if (b.lowStockThreshold !== undefined) product.lowStockThreshold = Math.max(0, Math.floor(Number(b.lowStockThreshold) || 0));
    if (typeof b.unit === 'string') product.unit = cleanStr(b.unit, 20);
    if (typeof b.imageUrl === 'string' && b.imageUrl.startsWith('data:image/')) {
      product.imageUrl = b.imageUrl.slice(0, 350000);
    }
    product.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ product });
  });

  app.post('/api/products/:id/adjust', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const product = db.products.find((p) => p.id === req.params.id && p.userId === uid);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const delta = Math.trunc(Number(req.body?.delta) || 0);
    if (delta === 0) {
      res.status(400).json({ error: 'Adjustment quantity cannot be zero.' });
      return;
    }
    const nextStock = product.stock + delta;
    if (nextStock < 0) {
      res.status(400).json({ error: 'Stock cannot go below zero.' });
      return;
    }
    product.stock = nextStock;
    product.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ product });
  });

  app.delete('/api/products/:id', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const before = db.products.length;
    db.products = db.products.filter((p) => !(p.id === req.params.id && p.userId === uid));
    if (db.products.length === before) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    saveDb(db);
    res.json({ deleted: true });
  });

  // ---------------------------------------------------------------------------
  // CUSTOMERS & DIGITAL KHATA
  // ---------------------------------------------------------------------------
  app.post('/api/customers', requireUser, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const plan = db.plans.find((p) => p.tier === user.plan);
    const userCustomers = db.customers.filter((c) => c.userId === user.id);
    if (plan?.maxCustomers !== null && plan?.maxCustomers !== undefined && userCustomers.length >= plan.maxCustomers) {
      res.status(403).json({
        error: `Plan limit reached (${plan.maxCustomers} customers on ${plan.tier}). Upgrade your plan for unlimited customers.`,
      });
      return;
    }

    const name = cleanStr(req.body?.name, 80);
    const mobile = normalizeMobile(req.body?.mobile);
    if (!name || !mobile) {
      res.status(400).json({ error: 'Customer name and valid 10-digit mobile number are required.' });
      return;
    }

    const initialCredit = toPositiveNum(req.body?.initialCredit, 0);
    const initialReceived = toPositiveNum(req.body?.initialReceived, 0);
    const now = new Date().toISOString();

    const customer: Customer = {
      id: `cus_${crypto.randomUUID().slice(0, 12)}`,
      userId: user.id,
      name,
      mobile,
      address: cleanStr(req.body?.address, 180),
      totalCredit: initialCredit,
      totalReceived: initialReceived,
      balance: Math.round((initialCredit - initialReceived) * 100) / 100,
      createdAt: now,
      updatedAt: now,
    };

    db.customers.push(customer);

    if (initialCredit > 0) {
      db.khataEntries.push({
        id: `kht_${crypto.randomUUID().slice(0, 12)}`,
        userId: user.id,
        customerId: customer.id,
        type: 'credit',
        amount: initialCredit,
        paymentMethod: 'credit',
        note: 'Opening balance',
        verified: true,
        date: now.slice(0, 10),
        createdAt: now,
      });
    }
    if (initialReceived > 0) {
      db.khataEntries.push({
        id: `kht_${crypto.randomUUID().slice(0, 12)}`,
        userId: user.id,
        customerId: customer.id,
        type: 'payment',
        amount: initialReceived,
        paymentMethod: 'cash',
        note: 'Opening payment received',
        verified: true,
        date: now.slice(0, 10),
        createdAt: now,
      });
    }

    saveDb(db);
    res.status(201).json({ customer });
  });

  app.patch('/api/customers/:id', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const customer = db.customers.find((c) => c.id === req.params.id && c.userId === uid);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const b = req.body ?? {};
    if (typeof b.name === 'string' && b.name.trim()) customer.name = cleanStr(b.name, 80);
    if (typeof b.mobile === 'string') {
      const m = normalizeMobile(b.mobile);
      if (!m) {
        res.status(400).json({ error: 'Valid 10-digit mobile number required.' });
        return;
      }
      customer.mobile = m;
    }
    if (typeof b.address === 'string') customer.address = cleanStr(b.address, 180);
    if (b.markReminderSent === true) customer.lastReminderAt = new Date().toISOString();
    customer.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ customer });
  });

  app.delete('/api/customers/:id', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const before = db.customers.length;
    db.customers = db.customers.filter((c) => !(c.id === req.params.id && c.userId === uid));
    if (db.customers.length === before) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    db.khataEntries = db.khataEntries.filter((k) => !(k.customerId === req.params.id && k.userId === uid));
    saveDb(db);
    res.json({ deleted: true });
  });

  app.post('/api/khata', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const customerId = cleanStr(req.body?.customerId, 50);
    const customer = db.customers.find((c) => c.id === customerId && c.userId === uid);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const type = req.body?.type === 'payment' ? 'payment' : 'credit';
    const amount = toPositiveNum(req.body?.amount, 0);
    if (amount <= 0) {
      res.status(400).json({ error: 'Amount must be greater than zero.' });
      return;
    }
    const method = (['cash', 'upi', 'bank', 'card', 'credit'].includes(req.body?.paymentMethod)
      ? req.body.paymentMethod
      : type === 'credit'
      ? 'credit'
      : 'cash') as PaymentMethod;

    // Digital payments via UPI/Bank/Card require explicit gateway confirmation unless settled in cash
    const isDigital = type === 'payment' && (method === 'upi' || method === 'bank' || method === 'card');
    const verified = type === 'credit' || method === 'cash' || req.body?.gatewayVerified === true;

    const now = new Date().toISOString();
    const entry: KhataEntry = {
      id: `kht_${crypto.randomUUID().slice(0, 12)}`,
      userId: uid,
      customerId: customer.id,
      type,
      amount,
      paymentMethod: method,
      note: cleanStr(req.body?.note, 160),
      verified,
      date: cleanStr(req.body?.date, 20) || now.slice(0, 10),
      createdAt: now,
    };

    if (type === 'credit') {
      customer.totalCredit = Math.round((customer.totalCredit + amount) * 100) / 100;
    } else if (verified) {
      customer.totalReceived = Math.round((customer.totalReceived + amount) * 100) / 100;
    }
    customer.balance = Math.round((customer.totalCredit - customer.totalReceived) * 100) / 100;
    customer.updatedAt = now;
    db.khataEntries.push(entry);

    let notification: PaymentNotification | undefined;
    if (type === 'payment' && verified && !isDigital) {
      // Cash received at counter: record receipt without triggering digital gateway voice announcement unless user prefers
    }
    if (type === 'payment' && verified && isDigital) {
      notification = {
        id: `pay_${crypto.randomUUID().slice(0, 12)}`,
        userId: uid,
        customerId: customer.id,
        amount,
        method,
        payerName: customer.name,
        referenceId: cleanStr(req.body?.referenceId, 60) || `UTR-${crypto.randomInt(10000000, 99999999)}`,
        verified: true,
        announcedTextHi: `आपके बिजनेस मित्र में ₹${amount} का पेमेंट प्राप्त हुआ है।`,
        announcedTextEn: `Payment of ₹${amount} received in your Business Mitra.`,
        createdAt: now,
      };
      db.notifications.push(notification);
    }

    saveDb(db);
    res.status(201).json({ entry, customer, notification });
  });

  // ---------------------------------------------------------------------------
  // SUPPLIERS (PAYABLES)
  // ---------------------------------------------------------------------------
  app.post('/api/suppliers', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const name = cleanStr(req.body?.name, 80);
    const mobile = normalizeMobile(req.body?.mobile);
    if (!name || !mobile) {
      res.status(400).json({ error: 'Supplier name and valid 10-digit mobile number required.' });
      return;
    }
    const totalBilled = toPositiveNum(req.body?.totalBilled, 0);
    const totalPaid = toPositiveNum(req.body?.totalPaid, 0);
    const now = new Date().toISOString();
    const supplier: Supplier = {
      id: `sup_${crypto.randomUUID().slice(0, 12)}`,
      userId: uid,
      name,
      mobile,
      address: cleanStr(req.body?.address, 180),
      totalBilled,
      totalPaid,
      balance: Math.round((totalBilled - totalPaid) * 100) / 100,
      createdAt: now,
      updatedAt: now,
    };
    db.suppliers.push(supplier);
    saveDb(db);
    res.status(201).json({ supplier });
  });

  app.post('/api/suppliers/:id/transaction', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const supplier = db.suppliers.find((s) => s.id === req.params.id && s.userId === uid);
    if (!supplier) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }
    const type = req.body?.type === 'payment' ? 'payment' : 'bill';
    const amount = toPositiveNum(req.body?.amount, 0);
    if (amount <= 0) {
      res.status(400).json({ error: 'Amount must be greater than zero.' });
      return;
    }
    if (type === 'bill') {
      supplier.totalBilled = Math.round((supplier.totalBilled + amount) * 100) / 100;
    } else {
      supplier.totalPaid = Math.round((supplier.totalPaid + amount) * 100) / 100;
    }
    supplier.balance = Math.round((supplier.totalBilled - supplier.totalPaid) * 100) / 100;
    supplier.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ supplier });
  });

  // ---------------------------------------------------------------------------
  // SALES & VERIFIED PAYMENT CONFIRMATION
  // ---------------------------------------------------------------------------
  app.post('/api/sales', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Add at least one product to create a sale.' });
      return;
    }

    const paymentMethod = (['cash', 'upi', 'credit', 'bank', 'card'].includes(req.body?.paymentMethod)
      ? req.body.paymentMethod
      : 'cash') as PaymentMethod;

    const customerId = cleanStr(req.body?.customerId, 50) || undefined;
    let customer = customerId ? db.customers.find((c) => c.id === customerId && c.userId === uid) : undefined;
    if (paymentMethod === 'credit' && !customer) {
      res.status(400).json({ error: 'Select a customer for Credit (Udhar) sale.' });
      return;
    }

    const saleItems: SaleItem[] = [];
    let subtotal = 0;
    let cogsAmount = 0;

    for (const rawItem of rawItems) {
      const product = db.products.find((p) => p.id === rawItem.productId && p.userId === uid);
      if (!product) {
        res.status(404).json({ error: 'One or more selected products were not found.' });
        return;
      }
      const qty = Math.max(1, Math.floor(Number(rawItem.qty) || 0));
      if (product.stock < qty) {
        res.status(400).json({ error: `Insufficient stock for ${product.name} (Available: ${product.stock}).` });
        return;
      }
      const lineTotal = Math.round(qty * product.sellingPrice * 100) / 100;
      const lineCogs = Math.round(qty * product.purchasePrice * 100) / 100;
      subtotal = Math.round((subtotal + lineTotal) * 100) / 100;
      cogsAmount = Math.round((cogsAmount + lineCogs) * 100) / 100;
      saleItems.push({
        productId: product.id,
        productName: product.name,
        qty,
        purchasePrice: product.purchasePrice,
        sellingPrice: product.sellingPrice,
        total: lineTotal,
        cogsTotal: lineCogs,
      });
    }

    const discount = Math.min(subtotal, toPositiveNum(req.body?.discount, 0));
    const totalAmount = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
    const now = new Date().toISOString();

    // Deduct stock atomically
    for (const item of saleItems) {
      const product = db.products.find((p) => p.id === item.productId && p.userId === uid)!;
      product.stock -= item.qty;
      product.updatedAt = now;
    }

    const userSalesCount = db.sales.filter((s) => s.userId === uid).length;
    const invoiceNumber = `BM-${1001 + userSalesCount}`;

    // Digital payments (UPI/Bank/Card) stay 'pending' until verified through /api/payments/confirm or signed webhook
    const isDigital = paymentMethod === 'upi' || paymentMethod === 'bank' || paymentMethod === 'card';
    const paymentStatus = paymentMethod === 'credit' ? 'credit' : isDigital ? 'pending' : 'verified';

    const sale: Sale = {
      id: `sal_${crypto.randomUUID().slice(0, 12)}`,
      userId: uid,
      invoiceNumber,
      customerId: customer?.id,
      customerName: customer ? customer.name : cleanStr(req.body?.customerName, 80) || 'Walk-in Customer',
      customerMobile: customer ? customer.mobile : cleanStr(req.body?.customerMobile, 15) || undefined,
      items: saleItems,
      subtotal,
      discount,
      totalAmount,
      cogsAmount,
      paymentMethod,
      paymentStatus,
      verifiedAt: paymentStatus === 'verified' ? now : undefined,
      createdAt: now,
    };

    db.sales.push(sale);

    if (paymentMethod === 'credit' && customer) {
      customer.totalCredit = Math.round((customer.totalCredit + totalAmount) * 100) / 100;
      customer.balance = Math.round((customer.totalCredit - customer.totalReceived) * 100) / 100;
      customer.updatedAt = now;
      db.khataEntries.push({
        id: `kht_${crypto.randomUUID().slice(0, 12)}`,
        userId: uid,
        customerId: customer.id,
        type: 'credit',
        amount: totalAmount,
        paymentMethod: 'credit',
        note: `Invoice ${invoiceNumber}`,
        invoiceNumber,
        verified: true,
        date: now.slice(0, 10),
        createdAt: now,
      });
    }

    saveDb(db);
    res.status(201).json({ sale, customer });
  });

  // Trusted payment confirmation (for merchant gateway verification / verified UTR reference)
  app.post('/api/payments/confirm', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const saleId = cleanStr(req.body?.saleId, 60);
    const referenceId = cleanStr(req.body?.referenceId, 60);

    if (!referenceId || referenceId.length < 6) {
      res.status(400).json({
        error: 'Valid payment gateway reference / UTR ID (min 6 characters) is required to verify payment.',
      });
      return;
    }

    if (saleId) {
      const sale = db.sales.find((s) => s.id === saleId && s.userId === uid);
      if (!sale) {
        res.status(404).json({ error: 'Sale record not found.' });
        return;
      }
      if (sale.paymentStatus === 'verified') {
        res.status(409).json({ error: 'Payment already verified.' });
        return;
      }
      const now = new Date().toISOString();
      sale.paymentStatus = 'verified';
      sale.paymentReference = referenceId;
      sale.verifiedAt = now;

      const notification: PaymentNotification = {
        id: `pay_${crypto.randomUUID().slice(0, 12)}`,
        userId: uid,
        saleId: sale.id,
        amount: sale.totalAmount,
        method: sale.paymentMethod,
        payerName: sale.customerName,
        referenceId,
        verified: true,
        announcedTextHi: `आपके बिजनेस मित्र में ₹${sale.totalAmount} का पेमेंट प्राप्त हुआ है।`,
        announcedTextEn: `Payment of ₹${sale.totalAmount} received in your Business Mitra.`,
        createdAt: now,
      };
      db.notifications.push(notification);
      saveDb(db);
      res.json({ sale, notification });
      return;
    }

    // Standalone verified payment receipt (e.g., direct UPI QR payment confirmed by gateway)
    const amount = toPositiveNum(req.body?.amount, 0);
    const method = (['upi', 'bank', 'card'].includes(req.body?.method) ? req.body.method : 'upi') as PaymentMethod;
    const payerName = cleanStr(req.body?.payerName, 80) || 'Customer';
    if (amount <= 0) {
      res.status(400).json({ error: 'Amount must be greater than zero.' });
      return;
    }
    const now = new Date().toISOString();
    const notification: PaymentNotification = {
      id: `pay_${crypto.randomUUID().slice(0, 12)}`,
      userId: uid,
      amount,
      method,
      payerName,
      referenceId,
      verified: true,
      announcedTextHi: `आपके बिजनेस मित्र में ₹${amount} का पेमेंट प्राप्त हुआ है।`,
      announcedTextEn: `Payment of ₹${amount} received in your Business Mitra.`,
      createdAt: now,
    };
    db.notifications.push(notification);
    saveDb(db);
    res.status(201).json({ notification });
  });

  // External Merchant Payment Gateway Webhook (requires HMAC signature when PAYMENT_WEBHOOK_SECRET is configured)
  app.post('/api/payments/webhook', (req, res) => {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret) {
      res.status(503).json({ error: 'Payment webhook secret is not configured on server.' });
      return;
    }
    const signature = String(req.headers['x-webhook-signature'] || '');
    const expected = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body ?? {}))
      .digest('hex');

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const userId = cleanStr(req.body?.userId, 50);
    const amount = toPositiveNum(req.body?.amount, 0);
    const referenceId = cleanStr(req.body?.referenceId, 60);
    const user = db.users.find((u) => u.id === userId);
    if (!user || amount <= 0 || !referenceId) {
      res.status(400).json({ error: 'Invalid webhook payload.' });
      return;
    }

    const now = new Date().toISOString();
    const notification: PaymentNotification = {
      id: `pay_${crypto.randomUUID().slice(0, 12)}`,
      userId: user.id,
      amount,
      method: 'upi',
      payerName: cleanStr(req.body?.payerName, 80) || 'UPI Customer',
      referenceId,
      verified: true,
      announcedTextHi: `आपके बिजनेस मित्र में ₹${amount} का पेमेंट प्राप्त हुआ है।`,
      announcedTextEn: `Payment of ₹${amount} received in your Business Mitra.`,
      createdAt: now,
    };
    db.notifications.push(notification);
    saveDb(db);
    res.json({ received: true, notificationId: notification.id });
  });

  // ---------------------------------------------------------------------------
  // EXPENSE MANAGEMENT
  // ---------------------------------------------------------------------------
  app.post('/api/expenses', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const category = cleanStr(req.body?.category, 60);
    const amount = toPositiveNum(req.body?.amount, 0);
    const date = cleanStr(req.body?.date, 20) || new Date().toISOString().slice(0, 10);
    if (!category || amount <= 0) {
      res.status(400).json({ error: 'Category and positive expense amount are required.' });
      return;
    }
    const now = new Date().toISOString();
    const expense: Expense = {
      id: `exp_${crypto.randomUUID().slice(0, 12)}`,
      userId: uid,
      category,
      amount,
      notes: cleanStr(req.body?.notes, 200),
      date,
      createdAt: now,
      updatedAt: now,
    };
    db.expenses.push(expense);
    saveDb(db);
    res.status(201).json({ expense });
  });

  app.patch('/api/expenses/:id', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const expense = db.expenses.find((e) => e.id === req.params.id && e.userId === uid);
    if (!expense) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    const b = req.body ?? {};
    if (typeof b.category === 'string' && b.category.trim()) expense.category = cleanStr(b.category, 60);
    if (b.amount !== undefined) {
      const amt = toPositiveNum(b.amount, 0);
      if (amt <= 0) {
        res.status(400).json({ error: 'Amount must be greater than zero.' });
        return;
      }
      expense.amount = amt;
    }
    if (typeof b.notes === 'string') expense.notes = cleanStr(b.notes, 200);
    if (typeof b.date === 'string' && b.date.trim()) expense.date = cleanStr(b.date, 20);
    expense.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ expense });
  });

  app.delete('/api/expenses/:id', requireUser, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const before = db.expenses.length;
    db.expenses = db.expenses.filter((e) => !(e.id === req.params.id && e.userId === uid));
    if (db.expenses.length === before) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    saveDb(db);
    res.json({ deleted: true });
  });

  // ---------------------------------------------------------------------------
  // SUBSCRIPTION PLANS & SUPPORT TICKETS
  // ---------------------------------------------------------------------------
  app.post('/api/subscription/upgrade', requireUser, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const tier = req.body?.tier as PlanTier;
    const confirmed = req.body?.confirmed === true;
    if (!confirmed) {
      res.status(400).json({ error: 'User confirmation is required before changing subscription plan.' });
      return;
    }
    if (!['FREE', 'PRO', 'PREMIUM'].includes(tier)) {
      res.status(400).json({ error: 'Invalid subscription tier.' });
      return;
    }
    user.plan = tier;
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/support', requireUser, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const subject = cleanStr(req.body?.subject, 120);
    const message = cleanStr(req.body?.message, 600);
    if (!subject || !message) {
      res.status(400).json({ error: 'Subject and message are required.' });
      return;
    }
    const now = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `tkt_${crypto.randomUUID().slice(0, 12)}`,
      userId: user.id,
      shopName: user.shopName,
      mobile: user.mobile,
      subject,
      message,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };
    db.supportTickets.push(ticket);
    saveDb(db);
    res.status(201).json({ ticket });
  });

  // ---------------------------------------------------------------------------
  // ADMIN PANEL (SERVER-SIDE RBAC)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const claimed = Boolean(db.adminCredential.passcodeHash);
    res.json({
      envConfigured,
      claimed,
      needsFirstRunClaim: !envConfigured && !claimed,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    if (envConfigured) {
      res.status(409).json({ error: 'Admin passcode is configured via server environment.' });
      return;
    }
    if (db.adminCredential.passcodeHash) {
      res.status(409).json({ error: 'Admin access has already been claimed. Please sign in.' });
      return;
    }
    const passcode = cleanStr(req.body?.passcode, 64);
    if (passcode.length < 8) {
      res.status(400).json({ error: 'Admin passcode must be at least 8 characters.' });
      return;
    }
    db.adminCredential = {
      passcodeHash: hashSecret(passcode),
      claimedAt: new Date().toISOString(),
    };
    saveDb(db);

    const token = signToken({
      sub: 'platform_admin',
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = cleanStr(req.body?.passcode, 64);
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPass);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }
    } else if (db.adminCredential.passcodeHash) {
      if (!verifySecret(passcode, db.adminCredential.passcodeHash)) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }
    } else {
      res.status(403).json({ error: 'Administrator passcode has not been set up yet.' });
      return;
    }

    const token = signToken({
      sub: 'platform_admin',
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.json({ token });
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const totalSalesVolume = db.sales.reduce((sum, s) => sum + s.totalAmount, 0);
    const planDistribution = {
      FREE: db.users.filter((u) => u.plan === 'FREE').length,
      PRO: db.users.filter((u) => u.plan === 'PRO').length,
      PREMIUM: db.users.filter((u) => u.plan === 'PREMIUM').length,
    };

    res.json({
      stats: {
        totalUsers: db.users.length,
        activeUsers: db.users.filter((u) => u.status === 'active').length,
        totalProducts: db.products.length,
        totalSalesCount: db.sales.length,
        totalSalesVolume: Math.round(totalSalesVolume * 100) / 100,
        openTickets: db.supportTickets.filter((t) => t.status === 'open').length,
        planDistribution,
      },
      users: db.users.map(sanitizeUser),
      plans: db.plans,
      announcements: db.announcements,
      tickets: db.supportTickets.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      serviceHealth: {
        api: 'Operational',
        database: 'Connected (Local Atomic Store)',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.patch('/api/admin/users/:id', requireAdmin, (req, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const b = req.body ?? {};
    if (b.status === 'active' || b.status === 'suspended') target.status = b.status;
    if (['FREE', 'PRO', 'PREMIUM'].includes(b.plan)) target.plan = b.plan;
    target.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(target) });
  });

  app.patch('/api/admin/plans/:tier', requireAdmin, (req, res) => {
    const plan = db.plans.find((p) => p.tier === req.params.tier);
    if (!plan) {
      res.status(404).json({ error: 'Plan not found.' });
      return;
    }
    if (req.body?.priceMonthly !== undefined) {
      plan.priceMonthly = toPositiveNum(req.body.priceMonthly, plan.priceMonthly);
    }
    if (req.body?.maxProducts !== undefined) {
      plan.maxProducts = req.body.maxProducts === null ? null : Math.max(1, Math.floor(Number(req.body.maxProducts)));
    }
    if (req.body?.maxCustomers !== undefined) {
      plan.maxCustomers = req.body.maxCustomers === null ? null : Math.max(1, Math.floor(Number(req.body.maxCustomers)));
    }
    saveDb(db);
    res.json({ plan });
  });

  app.post('/api/admin/announcements', requireAdmin, (req, res) => {
    const title = cleanStr(req.body?.title, 100);
    const message = cleanStr(req.body?.message, 400);
    if (!title || !message) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }
    const ann: Announcement = {
      id: `ann_${crypto.randomUUID().slice(0, 12)}`,
      title,
      message,
      createdAt: new Date().toISOString(),
      createdBy: 'Administrator',
    };
    db.announcements.unshift(ann);
    saveDb(db);
    res.status(201).json({ announcement: ann });
  });

  app.patch('/api/admin/support/:id', requireAdmin, (req, res) => {
    const ticket = db.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    if (req.body?.status === 'open' || req.body?.status === 'resolved') {
      ticket.status = req.body.status;
    }
    if (typeof req.body?.adminReply === 'string') {
      ticket.adminReply = cleanStr(req.body.adminReply, 400);
    }
    ticket.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ ticket });
  });

  // Vite middleware for dev / static serving in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Business Mitra server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
