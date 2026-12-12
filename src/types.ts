export type Language = 'en' | 'hi';
export type PlanTier = 'FREE' | 'PRO' | 'PREMIUM';
export type UserRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type PaymentMethod = 'cash' | 'upi' | 'credit' | 'bank' | 'card';
export type PaymentStatus = 'verified' | 'pending' | 'credit';

export type BusinessCategory =
  | 'Grocery'
  | 'Medical'
  | 'Clothing'
  | 'Retail'
  | 'Wholesale'
  | 'General';

export interface UserProfile {
  id: string;
  mobile: string;
  ownerName: string;
  shopName: string;
  shopAddress: string;
  businessCategory: BusinessCategory;
  language: Language;
  plan: PlanTier;
  role: UserRole;
  status: AccountStatus;
  voiceAlertEnabled: boolean;
  voiceAlertLanguage: Language;
  notificationSound: 'chime' | 'bell' | 'coin' | 'none';
  notificationsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  userId: string;
  name: string;
  sku: string;
  category: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
  unit: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  qty: number;
  purchasePrice: number;
  sellingPrice: number;
  total: number;
  cogsTotal: number;
}

export interface Sale {
  id: string;
  userId: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  customerMobile?: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  cogsAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  userId: string;
  category: string;
  amount: number;
  notes: string;
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  userId: string;
  name: string;
  mobile: string;
  address: string;
  totalCredit: number;
  totalReceived: number;
  balance: number;
  lastReminderAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KhataEntry {
  id: string;
  userId: string;
  customerId: string;
  type: 'credit' | 'payment';
  amount: number;
  paymentMethod: PaymentMethod;
  note: string;
  invoiceNumber?: string;
  verified: boolean;
  date: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  userId: string;
  name: string;
  mobile: string;
  address: string;
  totalBilled: number;
  totalPaid: number;
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentNotification {
  id: string;
  userId: string;
  saleId?: string;
  customerId?: string;
  amount: number;
  method: PaymentMethod;
  payerName: string;
  referenceId: string;
  verified: boolean;
  announcedTextHi: string;
  announcedTextEn: string;
  createdAt: string;
}

export interface PlanConfig {
  tier: PlanTier;
  nameEn: string;
  nameHi: string;
  priceMonthly: number;
  maxProducts: number | null;
  maxCustomers: number | null;
  featuresEn: string[];
  featuresHi: string[];
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  createdBy: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  shopName: string;
  mobile: string;
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessWorkspaceData {
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  customers: Customer[];
  khataEntries: KhataEntry[];
  suppliers: Supplier[];
  notifications: PaymentNotification[];
  announcements: Announcement[];
  plans: PlanConfig[];
  tickets: SupportTicket[];
}
