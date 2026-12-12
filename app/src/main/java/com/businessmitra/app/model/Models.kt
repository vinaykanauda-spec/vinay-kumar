package com.businessmitra.app.model

import kotlin.math.roundToInt

enum class Language(val code: String) {
    EN("en"),
    HI("hi")
}

enum class PlanTier {
    FREE,
    PRO,
    PREMIUM
}

enum class AccountStatus {
    ACTIVE,
    SUSPENDED
}

enum class PaymentMethod(val label: String) {
    CASH("Cash"),
    UPI("UPI"),
    CREDIT("Credit"),
    BANK("Bank"),
    CARD("Card")
}

enum class PaymentStatus {
    VERIFIED,
    PENDING,
    CREDIT
}

enum class NotificationSound {
    CHIME,
    BELL,
    COIN,
    NONE
}

enum class BusinessCategory(val label: String) {
    GROCERY("Grocery"),
    MEDICAL("Medical"),
    CLOTHING("Clothing"),
    RETAIL("Retail"),
    WHOLESALE("Wholesale"),
    GENERAL("General")
}

data class UserProfile(
    val id: String,
    val mobile: String,
    val ownerName: String,
    val shopName: String,
    val shopAddress: String,
    val businessCategory: BusinessCategory,
    val language: Language,
    val plan: PlanTier,
    val status: AccountStatus,
    val voiceAlertEnabled: Boolean = true,
    val voiceAlertLanguage: Language = Language.HI,
    val notificationSound: NotificationSound = NotificationSound.CHIME,
    val notificationsEnabled: Boolean = true,
    val createdAt: String,
    val updatedAt: String
)

data class Product(
    val id: String,
    val userId: String,
    val name: String,
    val sku: String,
    val category: String,
    val purchasePrice: Double,
    val sellingPrice: Double,
    val stock: Int,
    val lowStockThreshold: Int,
    val unit: String,
    val createdAt: String,
    val updatedAt: String
)

data class SaleItem(
    val productId: String,
    val productName: String,
    val qty: Int,
    val purchasePrice: Double,
    val sellingPrice: Double,
    val total: Double,
    val cogsTotal: Double
)

data class Sale(
    val id: String,
    val userId: String,
    val invoiceNumber: String,
    val customerId: String? = null,
    val customerName: String,
    val customerMobile: String? = null,
    val items: List<SaleItem>,
    val subtotal: Double,
    val discount: Double,
    val totalAmount: Double,
    val cogsAmount: Double,
    val paymentMethod: PaymentMethod,
    val paymentStatus: PaymentStatus,
    val paymentReference: String? = null,
    val verifiedAt: String? = null,
    val createdAt: String
)

data class Expense(
    val id: String,
    val userId: String,
    val category: String,
    val amount: Double,
    val notes: String,
    val date: String,
    val createdAt: String,
    val updatedAt: String
)

data class Customer(
    val id: String,
    val userId: String,
    val name: String,
    val mobile: String,
    val address: String,
    val totalCredit: Double,
    val totalReceived: Double,
    val balance: Double,
    val lastReminderAt: String? = null,
    val createdAt: String,
    val updatedAt: String
)

data class KhataEntry(
    val id: String,
    val userId: String,
    val customerId: String,
    val type: String, // "credit" | "payment"
    val amount: Double,
    val paymentMethod: PaymentMethod,
    val note: String,
    val invoiceNumber: String? = null,
    val verified: Boolean,
    val date: String,
    val createdAt: String
)

data class Supplier(
    val id: String,
    val userId: String,
    val name: String,
    val mobile: String,
    val address: String,
    val totalBilled: Double,
    val totalPaid: Double,
    val balance: Double,
    val createdAt: String,
    val updatedAt: String
)

data class PaymentNotification(
    val id: String,
    val userId: String,
    val saleId: String? = null,
    val customerId: String? = null,
    val amount: Double,
    val method: PaymentMethod,
    val payerName: String,
    val referenceId: String,
    val verified: Boolean,
    val announcedTextHi: String,
    val announcedTextEn: String,
    val createdAt: String
)

data class PlanConfig(
    val tier: PlanTier,
    val nameEn: String,
    val nameHi: String,
    val priceMonthly: Double,
    val maxProducts: Int?,
    val maxCustomers: Int?,
    val featuresEn: List<String>,
    val featuresHi: List<String>
)

data class Announcement(
    val id: String,
    val title: String,
    val message: String,
    val createdAt: String,
    val createdBy: String
)

data class SupportTicket(
    val id: String,
    val userId: String,
    val shopName: String,
    val mobile: String,
    val subject: String,
    val message: String,
    val status: String, // "open" | "resolved"
    val adminReply: String? = null,
    val createdAt: String,
    val updatedAt: String
)

data class WorkspaceData(
    val products: List<Product> = emptyList(),
    val sales: List<Sale> = emptyList(),
    val expenses: List<Expense> = emptyList(),
    val customers: List<Customer> = emptyList(),
    val khataEntries: List<KhataEntry> = emptyList(),
    val suppliers: List<Supplier> = emptyList(),
    val notifications: List<PaymentNotification> = emptyList(),
    val announcements: List<Announcement> = emptyList(),
    val plans: List<PlanConfig> = defaultPlans(),
    val tickets: List<SupportTicket> = emptyList()
)

data class AccountingSummary(
    val revenue: Double,
    val cogs: Double,
    val grossProfit: Double,
    val operatingExpenses: Double,
    val netProfit: Double,
    val stockCostValuation: Double,
    val stockRetailValuation: Double,
    val customerOutstanding: Double,
    val supplierOutstanding: Double
)

data class AdminOverview(
    val totalUsers: Int,
    val activeUsers: Int,
    val totalProducts: Int,
    val totalSalesCount: Int,
    val totalSalesVolume: Double,
    val openTickets: Int,
    val users: List<UserProfile>,
    val plans: List<PlanConfig>,
    val announcements: List<Announcement>,
    val tickets: List<SupportTicket>
)

object BusinessCalculator {
    fun round2(value: Double): Double = (value * 100.0).roundToInt() / 100.0

    fun normalizeMobile(raw: String): String {
        val digits = raw.filter { it.isDigit() }
        return when {
            digits.length == 12 && digits.startsWith("91") -> digits.drop(2)
            digits.length == 10 -> digits
            else -> ""
        }
    }

    fun computeAccounting(
        sales: List<Sale>,
        expenses: List<Expense>,
        products: List<Product>,
        customers: List<Customer>,
        suppliers: List<Supplier>
    ): AccountingSummary {
        val revenue = round2(sales.sumOf { it.totalAmount })
        val cogs = round2(sales.sumOf { it.cogsAmount })
        val grossProfit = round2(revenue - cogs)
        val opExp = round2(expenses.sumOf { it.amount })
        val netProfit = round2(grossProfit - opExp)
        val stockCost = round2(products.sumOf { it.stock * it.purchasePrice })
        val stockRetail = round2(products.sumOf { it.stock * it.sellingPrice })
        val custDue = round2(customers.sumOf { maxOf(0.0, it.balance) })
        val supDue = round2(suppliers.sumOf { maxOf(0.0, it.balance) })
        return AccountingSummary(
            revenue = revenue,
            cogs = cogs,
            grossProfit = grossProfit,
            operatingExpenses = opExp,
            netProfit = netProfit,
            stockCostValuation = stockCost,
            stockRetailValuation = stockRetail,
            customerOutstanding = custDue,
            supplierOutstanding = supDue
        )
    }
}

fun defaultPlans(): List<PlanConfig> = listOf(
    PlanConfig(
        tier = PlanTier.FREE,
        nameEn = "Free Plan",
        nameHi = "फ्री प्लान",
        priceMonthly = 0.0,
        maxProducts = 50,
        maxCustomers = 50,
        featuresEn = listOf(
            "Basic sales management",
            "Basic customer ledger (Khata)",
            "Basic expense tracking",
            "Bilingual Hindi & English UI"
        ),
        featuresHi = listOf(
            "बेसिक सेल्स मैनेजमेंट",
            "बेसिक ग्राहक खाता बही",
            "बेसिक खर्च ट्रैकिंग",
            "हिंदी और अंग्रेजी भाषा सपोर्ट"
        )
    ),
    PlanConfig(
        tier = PlanTier.PRO,
        nameEn = "Pro Plan",
        nameHi = "प्रो प्लान",
        priceMonthly = 199.0,
        maxProducts = 1000,
        maxCustomers = null,
        featuresEn = listOf(
            "Everything in Free",
            "Advanced business reports & P&L",
            "Printable PDF invoices & WhatsApp share",
            "Full stock & low-stock alerts",
            "Customer due reminders"
        ),
        featuresHi = listOf(
            "फ्री प्लान की सभी सुविधाएँ",
            "एडवांस बिजनेस और लाभ-हानि रिपोर्ट",
            "PDF इनवॉइस और व्हाट्सएप शेयर",
            "पूरा स्टॉक मैनेजमेंट और लो-स्टॉक अलर्ट",
            "ग्राहक बकाया रिमाइंडर"
        )
    ),
    PlanConfig(
        tier = PlanTier.PREMIUM,
        nameEn = "Premium Plan",
        nameHi = "प्रीमियम प्लान",
        priceMonthly = 499.0,
        maxProducts = null,
        maxCustomers = null,
        featuresEn = listOf(
            "Everything in Pro",
            "Advanced analytics & COGS insights",
            "Multi-device access & JSON backup",
            "Excel (.xls/.csv) exports",
            "Verified voice payment alerts & priority support"
        ),
        featuresHi = listOf(
            "प्रो प्लान की सभी सुविधाएँ",
            "एडवांस एनालिटिक्स और मुनाफा विश्लेषण",
            "मल्टी-डिवाइस एक्सेस और बैकअप",
            "एक्सेल (.xls/.csv) एक्सपोर्ट",
            "वॉयस पेमेंट अलर्ट और प्रायोरिटी सपोर्ट"
        )
    )
)
