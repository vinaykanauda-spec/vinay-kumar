package com.businessmitra.app.data

import android.content.Context
import com.businessmitra.app.model.*
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import java.security.SecureRandom
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

class BusinessRepository(private val context: Context) {

    private val dbFile = File(context.filesDir, "business_mitra_db.json")
    private val random = SecureRandom()

    private data class StoredUser(
        val profile: UserProfile,
        val pinHash: String
    )

    private data class OtpChallenge(
        val mobile: String,
        val otpHash: String,
        val expiresAt: Long,
        val purpose: String
    )

    private var users = mutableListOf<StoredUser>()
    private var products = mutableListOf<Product>()
    private var sales = mutableListOf<Sale>()
    private var expenses = mutableListOf<Expense>()
    private var customers = mutableListOf<Customer>()
    private var khataEntries = mutableListOf<KhataEntry>()
    private var suppliers = mutableListOf<Supplier>()
    private var notifications = mutableListOf<PaymentNotification>()
    private var announcements = mutableListOf<Announcement>()
    private var supportTickets = mutableListOf<SupportTicket>()
    private var plans = defaultPlans().toMutableList()
    private var adminPasscodeHash: String? = null
    private val otpChallenges = mutableMapOf<String, OtpChallenge>()

    init {
        load()
    }

    fun nowIso(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }

    fun todayDate(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        return sdf.format(Date())
    }

    private fun newId(prefix: String): String =
        "${prefix}_${UUID.randomUUID().toString().replace("-", "").take(12)}"

    private fun hashSecret(secret: String): String {
        val salt = ByteArray(16)
        random.nextBytes(salt)
        val spec = PBEKeySpec(secret.toCharArray(), salt, 12000, 256)
        val key = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
        return salt.joinToString("") { "%02x".format(it) } + ":" + key.joinToString("") { "%02x".format(it) }
    }

    private fun verifySecret(secret: String, stored: String): Boolean {
        val parts = stored.split(":")
        if (parts.size != 2) return false
        val salt = parts[0].chunked(2).map { it.toInt(16).toByte() }.toByteArray()
        val expected = parts[1].chunked(2).map { it.toInt(16).toByte() }.toByteArray()
        val spec = PBEKeySpec(secret.toCharArray(), salt, 12000, 256)
        val actual = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
        return MessageDigest.isEqual(expected, actual)
    }

    // -------------------------------------------------------------------------
    // AUTHENTICATION & ACCOUNT RECOVERY
    // -------------------------------------------------------------------------
    @Synchronized
    fun requestOtp(mobileRaw: String, purpose: String): String {
        val mobile = BusinessCalculator.normalizeMobile(mobileRaw)
        require(mobile.isNotEmpty()) { "Enter a valid 10-digit mobile number." }
        val exists = users.any { it.profile.mobile == mobile }
        if (purpose == "register" && exists) {
            throw IllegalStateException("Mobile number is already registered. Please login instead.")
        }
        if ((purpose == "login" || purpose == "recover") && !exists) {
            throw IllegalStateException("No account found with this mobile number.")
        }
        val otp = (100000 + random.nextInt(900000)).toString()
        otpChallenges["$purpose:$mobile"] = OtpChallenge(
            mobile = mobile,
            otpHash = hashSecret(otp),
            expiresAt = System.currentTimeMillis() + 5 * 60 * 1000L,
            purpose = purpose
        )
        return otp
    }

    @Synchronized
    fun register(
        mobileRaw: String,
        otp: String,
        pin: String,
        ownerName: String,
        shopName: String,
        shopAddress: String,
        category: BusinessCategory,
        language: Language
    ): UserProfile {
        val mobile = BusinessCalculator.normalizeMobile(mobileRaw)
        require(mobile.isNotEmpty()) { "Valid 10-digit mobile number required." }
        require(pin.length >= 4) { "Security PIN must be at least 4 characters." }
        require(ownerName.isNotBlank() && shopName.isNotBlank()) { "Owner name and shop name are required." }
        if (users.any { it.profile.mobile == mobile }) {
            throw IllegalStateException("Mobile number already registered.")
        }
        val ch = otpChallenges["register:$mobile"]
        if (ch == null || System.currentTimeMillis() > ch.expiresAt || !verifySecret(otp.trim(), ch.otpHash)) {
            throw IllegalArgumentException("Invalid or expired OTP code.")
        }
        otpChallenges.remove("register:$mobile")

        val now = nowIso()
        val profile = UserProfile(
            id = newId("usr"),
            mobile = mobile,
            ownerName = ownerName.trim(),
            shopName = shopName.trim(),
            shopAddress = shopAddress.trim().ifEmpty { "India" },
            businessCategory = category,
            language = language,
            plan = PlanTier.FREE,
            status = AccountStatus.ACTIVE,
            voiceAlertEnabled = true,
            voiceAlertLanguage = language,
            notificationSound = NotificationSound.CHIME,
            notificationsEnabled = true,
            createdAt = now,
            updatedAt = now
        )
        users.add(StoredUser(profile = profile, pinHash = hashSecret(pin)))
        save()
        return profile
    }

    @Synchronized
    fun loginWithPin(mobileRaw: String, pin: String): UserProfile {
        val mobile = BusinessCalculator.normalizeMobile(mobileRaw)
        val stored = users.find { it.profile.mobile == mobile }
            ?: throw IllegalArgumentException("Invalid mobile number or PIN.")
        if (!verifySecret(pin, stored.pinHash)) {
            throw IllegalArgumentException("Invalid mobile number or PIN.")
        }
        if (stored.profile.status == AccountStatus.SUSPENDED) {
            throw IllegalStateException("Account suspended. Contact administrator.")
        }
        return stored.profile
    }

    @Synchronized
    fun loginWithOtp(mobileRaw: String, otp: String): UserProfile {
        val mobile = BusinessCalculator.normalizeMobile(mobileRaw)
        val stored = users.find { it.profile.mobile == mobile }
            ?: throw IllegalArgumentException("Account not found.")
        val ch = otpChallenges["login:$mobile"]
        if (ch == null || System.currentTimeMillis() > ch.expiresAt || !verifySecret(otp.trim(), ch.otpHash)) {
            throw IllegalArgumentException("Invalid or expired OTP.")
        }
        otpChallenges.remove("login:$mobile")
        if (stored.profile.status == AccountStatus.SUSPENDED) {
            throw IllegalStateException("Account suspended. Contact administrator.")
        }
        return stored.profile
    }

    @Synchronized
    fun recoverPin(mobileRaw: String, otp: String, newPin: String) {
        val mobile = BusinessCalculator.normalizeMobile(mobileRaw)
        require(newPin.length >= 4) { "New PIN must be at least 4 characters." }
        val idx = users.indexOfFirst { it.profile.mobile == mobile }
        if (idx < 0) throw IllegalArgumentException("Account not found.")
        val ch = otpChallenges["recover:$mobile"]
        if (ch == null || System.currentTimeMillis() > ch.expiresAt || !verifySecret(otp.trim(), ch.otpHash)) {
            throw IllegalArgumentException("Invalid or expired OTP.")
        }
        otpChallenges.remove("recover:$mobile")
        val existing = users[idx]
        users[idx] = existing.copy(
            profile = existing.profile.copy(updatedAt = nowIso()),
            pinHash = hashSecret(newPin)
        )
        save()
    }

    @Synchronized
    fun updateProfile(userId: String, updated: UserProfile): UserProfile {
        val idx = users.indexOfFirst { it.profile.id == userId }
        if (idx < 0) throw IllegalStateException("User not found")
        val savedProfile = updated.copy(updatedAt = nowIso())
        users[idx] = users[idx].copy(profile = savedProfile)
        save()
        return savedProfile
    }

    @Synchronized
    fun upgradeSubscription(userId: String, tier: PlanTier, confirmed: Boolean): UserProfile {
        require(confirmed) { "Confirmation required before changing subscription plan." }
        val idx = users.indexOfFirst { it.profile.id == userId }
        if (idx < 0) throw IllegalStateException("User not found")
        val next = users[idx].profile.copy(plan = tier, updatedAt = nowIso())
        users[idx] = users[idx].copy(profile = next)
        save()
        return next
    }

    @Synchronized
    fun deleteAccount(userId: String) {
        users.removeAll { it.profile.id == userId }
        products.removeAll { it.userId == userId }
        sales.removeAll { it.userId == userId }
        expenses.removeAll { it.userId == userId }
        customers.removeAll { it.userId == userId }
        khataEntries.removeAll { it.userId == userId }
        suppliers.removeAll { it.userId == userId }
        notifications.removeAll { it.userId == userId }
        supportTickets.removeAll { it.userId == userId }
        save()
    }

    // -------------------------------------------------------------------------
    // USER WORKSPACE (USER-ISOLATED)
    // -------------------------------------------------------------------------
    @Synchronized
    fun getWorkspace(userId: String): WorkspaceData {
        return WorkspaceData(
            products = products.filter { it.userId == userId },
            sales = sales.filter { it.userId == userId }.sortedByDescending { it.createdAt },
            expenses = expenses.filter { it.userId == userId }.sortedByDescending { it.date },
            customers = customers.filter { it.userId == userId },
            khataEntries = khataEntries.filter { it.userId == userId }.sortedByDescending { it.createdAt },
            suppliers = suppliers.filter { it.userId == userId },
            notifications = notifications.filter { it.userId == userId }.sortedByDescending { it.createdAt },
            announcements = announcements.toList(),
            plans = plans.toList(),
            tickets = supportTickets.filter { it.userId == userId }.sortedByDescending { it.createdAt }
        )
    }

    // -------------------------------------------------------------------------
    // PRODUCTS & STOCK
    // -------------------------------------------------------------------------
    @Synchronized
    fun saveProduct(
        user: UserProfile,
        existingId: String?,
        name: String,
        sku: String,
        category: String,
        purchasePrice: Double,
        sellingPrice: Double,
        stock: Int,
        lowStockThreshold: Int,
        unit: String
    ): Product {
        require(name.isNotBlank()) { "Product name is required." }
        val now = nowIso()
        if (existingId != null) {
            val idx = products.indexOfFirst { it.id == existingId && it.userId == user.id }
            if (idx < 0) throw IllegalStateException("Product not found.")
            val updated = products[idx].copy(
                name = name.trim(),
                sku = sku.trim().ifEmpty { products[idx].sku },
                category = category.trim().ifEmpty { "General" },
                purchasePrice = maxOf(0.0, BusinessCalculator.round2(purchasePrice)),
                sellingPrice = maxOf(0.0, BusinessCalculator.round2(sellingPrice)),
                stock = maxOf(0, stock),
                lowStockThreshold = maxOf(0, lowStockThreshold),
                unit = unit.trim().ifEmpty { "pcs" },
                updatedAt = now
            )
            products[idx] = updated
            save()
            return updated
        }

        val plan = plans.find { it.tier == user.plan }
        val currentCount = products.count { it.userId == user.id }
        if (plan?.maxProducts != null && currentCount >= plan.maxProducts) {
            throw IllegalStateException("Plan limit reached (${plan.maxProducts} products on ${plan.tier}). Upgrade plan to add more.")
        }

        val prod = Product(
            id = newId("prd"),
            userId = user.id,
            name = name.trim(),
            sku = sku.trim().ifEmpty { "SKU-${1000 + random.nextInt(9000)}" },
            category = category.trim().ifEmpty { "General" },
            purchasePrice = maxOf(0.0, BusinessCalculator.round2(purchasePrice)),
            sellingPrice = maxOf(0.0, BusinessCalculator.round2(sellingPrice)),
            stock = maxOf(0, stock),
            lowStockThreshold = maxOf(0, lowStockThreshold),
            unit = unit.trim().ifEmpty { "pcs" },
            createdAt = now,
            updatedAt = now
        )
        products.add(prod)
        save()
        return prod
    }

    @Synchronized
    fun adjustStock(userId: String, productId: String, delta: Int) {
        val idx = products.indexOfFirst { it.id == productId && it.userId == userId }
        if (idx < 0) throw IllegalStateException("Product not found.")
        val next = products[idx].stock + delta
        require(next >= 0) { "Stock cannot go below zero." }
        products[idx] = products[idx].copy(stock = next, updatedAt = nowIso())
        save()
    }

    @Synchronized
    fun deleteProduct(userId: String, productId: String) {
        products.removeAll { it.id == productId && it.userId == userId }
        save()
    }

    // -------------------------------------------------------------------------
    // CUSTOMERS, KHATA & SUPPLIERS
    // -------------------------------------------------------------------------
    @Synchronized
    fun saveCustomer(
        user: UserProfile,
        existingId: String?,
        name: String,
        mobileRaw: String,
        address: String,
        initialCredit: Double
    ): Customer {
        val mobile = BusinessCalculator.normalizeMobile(mobileRaw)
        require(name.isNotBlank() && mobile.isNotEmpty()) { "Customer name and 10-digit mobile required." }
        val now = nowIso()

        if (existingId != null) {
            val idx = customers.indexOfFirst { it.id == existingId && it.userId == user.id }
            if (idx < 0) throw IllegalStateException("Customer not found.")
            val updated = customers[idx].copy(
                name = name.trim(),
                mobile = mobile,
                address = address.trim(),
                updatedAt = now
            )
            customers[idx] = updated
            save()
            return updated
        }

        val plan = plans.find { it.tier == user.plan }
        val currentCount = customers.count { it.userId == user.id }
        if (plan?.maxCustomers != null && currentCount >= plan.maxCustomers) {
            throw IllegalStateException("Plan limit reached (${plan.maxCustomers} customers on ${plan.tier}). Upgrade for unlimited customers.")
        }

        val credit = maxOf(0.0, BusinessCalculator.round2(initialCredit))
        val cust = Customer(
            id = newId("cus"),
            userId = user.id,
            name = name.trim(),
            mobile = mobile,
            address = address.trim(),
            totalCredit = credit,
            totalReceived = 0.0,
            balance = credit,
            createdAt = now,
            updatedAt = now
        )
        customers.add(cust)
        if (credit > 0.0) {
            khataEntries.add(
                KhataEntry(
                    id = newId("kht"),
                    userId = user.id,
                    customerId = cust.id,
                    type = "credit",
                    amount = credit,
                    paymentMethod = PaymentMethod.CREDIT,
                    note = "Opening balance",
                    verified = true,
                    date = todayDate(),
                    createdAt = now
                )
            )
        }
        save()
        return cust
    }

    @Synchronized
    fun deleteCustomer(userId: String, customerId: String) {
        customers.removeAll { it.id == customerId && it.userId == userId }
        khataEntries.removeAll { it.customerId == customerId && it.userId == userId }
        save()
    }

    @Synchronized
    fun addKhataEntry(
        userId: String,
        customerId: String,
        type: String,
        amountRaw: Double,
        method: PaymentMethod,
        gatewayRefId: String?,
        note: String
    ): PaymentNotification? {
        val idx = customers.indexOfFirst { it.id == customerId && it.userId == userId }
        if (idx < 0) throw IllegalStateException("Customer not found.")
        val amount = BusinessCalculator.round2(amountRaw)
        require(amount > 0.0) { "Amount must be greater than zero." }

        val isDigital = type == "payment" && (method == PaymentMethod.UPI || method == PaymentMethod.BANK || method == PaymentMethod.CARD)
        if (isDigital) {
            require(!gatewayRefId.isNullOrBlank() && gatewayRefId.trim().length >= 6) {
                "Verified UTR / Gateway Reference ID (min 6 characters) is required."
            }
        }

        val now = nowIso()
        khataEntries.add(
            KhataEntry(
                id = newId("kht"),
                userId = userId,
                customerId = customerId,
                type = type,
                amount = amount,
                paymentMethod = if (type == "credit") PaymentMethod.CREDIT else method,
                note = note.trim(),
                verified = true,
                date = todayDate(),
                createdAt = now
            )
        )

        val cust = customers[idx]
        val nextCredit = if (type == "credit") BusinessCalculator.round2(cust.totalCredit + amount) else cust.totalCredit
        val nextRecv = if (type == "payment") BusinessCalculator.round2(cust.totalReceived + amount) else cust.totalReceived
        customers[idx] = cust.copy(
            totalCredit = nextCredit,
            totalReceived = nextRecv,
            balance = BusinessCalculator.round2(nextCredit - nextRecv),
            updatedAt = now
        )

        var notification: PaymentNotification? = null
        if (isDigital) {
            val n = PaymentNotification(
                id = newId("pay"),
                userId = userId,
                customerId = cust.id,
                amount = amount,
                method = method,
                payerName = cust.name,
                referenceId = gatewayRefId!!.trim(),
                verified = true,
                announcedTextHi = "आपके बिजनेस मित्र में ₹${formatNum(amount)} का पेमेंट प्राप्त हुआ है।",
                announcedTextEn = "Payment of ₹${formatNum(amount)} received in your Business Mitra.",
                createdAt = now
            )
            notifications.add(n)
            notification = n
        }
        save()
        return notification
    }

    @Synchronized
    fun addSupplier(
        userId: String,
        name: String,
        mobileRaw: String,
        address: String,
        totalBilled: Double,
        totalPaid: Double
    ): Supplier {
        val mobile = BusinessCalculator.normalizeMobile(mobileRaw)
        require(name.isNotBlank() && mobile.isNotEmpty()) { "Supplier name and 10-digit mobile required." }
        val billed = maxOf(0.0, BusinessCalculator.round2(totalBilled))
        val paid = maxOf(0.0, BusinessCalculator.round2(totalPaid))
        val now = nowIso()
        val sup = Supplier(
            id = newId("sup"),
            userId = userId,
            name = name.trim(),
            mobile = mobile,
            address = address.trim(),
            totalBilled = billed,
            totalPaid = paid,
            balance = BusinessCalculator.round2(billed - paid),
            createdAt = now,
            updatedAt = now
        )
        suppliers.add(sup)
        save()
        return sup
    }

    @Synchronized
    fun recordSupplierTransaction(userId: String, supplierId: String, type: String, amountRaw: Double) {
        val idx = suppliers.indexOfFirst { it.id == supplierId && it.userId == userId }
        if (idx < 0) throw IllegalStateException("Supplier not found.")
        val amount = BusinessCalculator.round2(amountRaw)
        require(amount > 0.0) { "Amount must be greater than zero." }
        val s = suppliers[idx]
        val billed = if (type == "bill") BusinessCalculator.round2(s.totalBilled + amount) else s.totalBilled
        val paid = if (type == "payment") BusinessCalculator.round2(s.totalPaid + amount) else s.totalPaid
        suppliers[idx] = s.copy(
            totalBilled = billed,
            totalPaid = paid,
            balance = BusinessCalculator.round2(billed - paid),
            updatedAt = nowIso()
        )
        save()
    }

    // -------------------------------------------------------------------------
    // SALES & VERIFIED PAYMENT CONFIRMATION
    // -------------------------------------------------------------------------
    @Synchronized
    fun createSale(
        userId: String,
        cart: List<Pair<String, Int>>,
        discountRaw: Double,
        paymentMethod: PaymentMethod,
        customerId: String?,
        walkInName: String
    ): Sale {
        require(cart.isNotEmpty()) { "Select at least one product." }
        val cust = customerId?.takeIf { it.isNotBlank() }?.let { cid ->
            customers.find { it.id == cid && it.userId == userId }
        }
        if (paymentMethod == PaymentMethod.CREDIT && cust == null) {
            throw IllegalArgumentException("Select a customer for Credit (Udhar) sale.")
        }

        val items = mutableListOf<SaleItem>()
        var subtotal = 0.0
        var cogs = 0.0

        for ((prodId, qty) in cart) {
            val p = products.find { it.id == prodId && it.userId == userId }
                ?: throw IllegalStateException("Selected product not found.")
            require(qty > 0 && p.stock >= qty) { "Insufficient stock for ${p.name} (Available: ${p.stock})." }
            val lineTotal = BusinessCalculator.round2(qty * p.sellingPrice)
            val lineCogs = BusinessCalculator.round2(qty * p.purchasePrice)
            subtotal = BusinessCalculator.round2(subtotal + lineTotal)
            cogs = BusinessCalculator.round2(cogs + lineCogs)
            items.add(
                SaleItem(
                    productId = p.id,
                    productName = p.name,
                    qty = qty,
                    purchasePrice = p.purchasePrice,
                    sellingPrice = p.sellingPrice,
                    total = lineTotal,
                    cogsTotal = lineCogs
                )
            )
        }

        val discount = minOf(subtotal, maxOf(0.0, BusinessCalculator.round2(discountRaw)))
        val total = maxOf(0.0, BusinessCalculator.round2(subtotal - discount))
        val now = nowIso()

        // Deduct stock atomically
        for (item in items) {
            val idx = products.indexOfFirst { it.id == item.productId && it.userId == userId }
            products[idx] = products[idx].copy(stock = products[idx].stock - item.qty, updatedAt = now)
        }

        val invoiceNum = "BM-${1001 + sales.count { it.userId == userId }}"
        val isDigital = paymentMethod == PaymentMethod.UPI || paymentMethod == PaymentMethod.BANK || paymentMethod == PaymentMethod.CARD
        val status = when {
            paymentMethod == PaymentMethod.CREDIT -> PaymentStatus.CREDIT
            isDigital -> PaymentStatus.PENDING
            else -> PaymentStatus.VERIFIED
        }

        val sale = Sale(
            id = newId("sal"),
            userId = userId,
            invoiceNumber = invoiceNum,
            customerId = cust?.id,
            customerName = cust?.name ?: walkInName.trim().ifEmpty { "Walk-in Customer" },
            customerMobile = cust?.mobile,
            items = items,
            subtotal = subtotal,
            discount = discount,
            totalAmount = total,
            cogsAmount = cogs,
            paymentMethod = paymentMethod,
            paymentStatus = status,
            verifiedAt = if (status == PaymentStatus.VERIFIED) now else null,
            createdAt = now
        )
        sales.add(sale)

        if (paymentMethod == PaymentMethod.CREDIT && cust != null) {
            val cIdx = customers.indexOfFirst { it.id == cust.id }
            val nextCredit = BusinessCalculator.round2(cust.totalCredit + total)
            customers[cIdx] = cust.copy(
                totalCredit = nextCredit,
                balance = BusinessCalculator.round2(nextCredit - cust.totalReceived),
                updatedAt = now
            )
            khataEntries.add(
                KhataEntry(
                    id = newId("kht"),
                    userId = userId,
                    customerId = cust.id,
                    type = "credit",
                    amount = total,
                    paymentMethod = PaymentMethod.CREDIT,
                    note = "Invoice $invoiceNum",
                    invoiceNumber = invoiceNum,
                    verified = true,
                    date = todayDate(),
                    createdAt = now
                )
            )
        }

        save()
        return sale
    }

    @Synchronized
    fun confirmGatewayPayment(
        userId: String,
        saleId: String?,
        amountRaw: Double?,
        payerName: String?,
        referenceId: String
    ): PaymentNotification {
        val ref = referenceId.trim()
        require(ref.length >= 6) { "Enter a valid 6+ character UTR / Gateway Reference ID." }
        val now = nowIso()

        if (saleId != null) {
            val idx = sales.indexOfFirst { it.id == saleId && it.userId == userId }
            if (idx < 0) throw IllegalStateException("Sale record not found.")
            val s = sales[idx]
            if (s.paymentStatus == PaymentStatus.VERIFIED) throw IllegalStateException("Payment already verified.")
            sales[idx] = s.copy(
                paymentStatus = PaymentStatus.VERIFIED,
                paymentReference = ref,
                verifiedAt = now
            )
            val n = PaymentNotification(
                id = newId("pay"),
                userId = userId,
                saleId = s.id,
                amount = s.totalAmount,
                method = s.paymentMethod,
                payerName = s.customerName,
                referenceId = ref,
                verified = true,
                announcedTextHi = "आपके बिजनेस मित्र में ₹${formatNum(s.totalAmount)} का पेमेंट प्राप्त हुआ है।",
                announcedTextEn = "Payment of ₹${formatNum(s.totalAmount)} received in your Business Mitra.",
                createdAt = now
            )
            notifications.add(n)
            save()
            return n
        }

        val amt = BusinessCalculator.round2(amountRaw ?: 0.0)
        require(amt > 0.0) { "Amount must be greater than zero." }
        val n = PaymentNotification(
            id = newId("pay"),
            userId = userId,
            amount = amt,
            method = PaymentMethod.UPI,
            payerName = payerName?.trim()?.ifEmpty { "UPI Customer" } ?: "UPI Customer",
            referenceId = ref,
            verified = true,
            announcedTextHi = "आपके बिजनेस मित्र में ₹${formatNum(amt)} का पेमेंट प्राप्त हुआ है।",
            announcedTextEn = "Payment of ₹${formatNum(amt)} received in your Business Mitra.",
            createdAt = now
        )
        notifications.add(n)
        save()
        return n
    }

    // -------------------------------------------------------------------------
    // EXPENSES
    // -------------------------------------------------------------------------
    @Synchronized
    fun saveExpense(
        userId: String,
        existingId: String?,
        category: String,
        amountRaw: Double,
        notes: String,
        date: String
    ) {
        val amount = BusinessCalculator.round2(amountRaw)
        require(category.isNotBlank() && amount > 0.0) { "Category and positive amount required." }
        val now = nowIso()
        if (existingId != null) {
            val idx = expenses.indexOfFirst { it.id == existingId && it.userId == userId }
            if (idx < 0) throw IllegalStateException("Expense not found.")
            expenses[idx] = expenses[idx].copy(
                category = category.trim(),
                amount = amount,
                notes = notes.trim(),
                date = date.ifBlank { todayDate() },
                updatedAt = now
            )
        } else {
            expenses.add(
                Expense(
                    id = newId("exp"),
                    userId = userId,
                    category = category.trim(),
                    amount = amount,
                    notes = notes.trim(),
                    date = date.ifBlank { todayDate() },
                    createdAt = now,
                    updatedAt = now
                )
            )
        }
        save()
    }

    @Synchronized
    fun deleteExpense(userId: String, expenseId: String) {
        expenses.removeAll { it.id == expenseId && it.userId == userId }
        save()
    }

    // -------------------------------------------------------------------------
    // SUPPORT & BACKUP/RESTORE
    // -------------------------------------------------------------------------
    @Synchronized
    fun submitSupportTicket(user: UserProfile, subject: String, message: String) {
        require(subject.isNotBlank() && message.isNotBlank()) { "Subject and message are required." }
        val now = nowIso()
        supportTickets.add(
            SupportTicket(
                id = newId("tkt"),
                userId = user.id,
                shopName = user.shopName,
                mobile = user.mobile,
                subject = subject.trim(),
                message = message.trim(),
                status = "open",
                createdAt = now,
                updatedAt = now
            )
        )
        save()
    }

    @Synchronized
    fun exportUserBackupJson(user: UserProfile): String {
        val ws = getWorkspace(user.id)
        val obj = JSONObject().apply {
            put("app", "Business Mitra")
            put("exportedAt", nowIso())
            put("products", productsToJson(ws.products))
            put("sales", salesToJson(ws.sales))
            put("expenses", expensesToJson(ws.expenses))
            put("customers", customersToJson(ws.customers))
            put("khataEntries", khataToJson(ws.khataEntries))
            put("suppliers", suppliersToJson(ws.suppliers))
        }
        return obj.toString(2)
    }

    @Synchronized
    fun restoreUserBackupJson(userId: String, jsonText: String) {
        val obj = JSONObject(jsonText)
        val impProducts = jsonToProducts(obj.optJSONArray("products") ?: JSONArray(), userId)
        val impSales = jsonToSales(obj.optJSONArray("sales") ?: JSONArray(), userId)
        val impExpenses = jsonToExpenses(obj.optJSONArray("expenses") ?: JSONArray(), userId)
        val impCustomers = jsonToCustomers(obj.optJSONArray("customers") ?: JSONArray(), userId)
        val impKhata = jsonToKhata(obj.optJSONArray("khataEntries") ?: JSONArray(), userId)
        val impSuppliers = jsonToSuppliers(obj.optJSONArray("suppliers") ?: JSONArray(), userId)

        products.removeAll { it.userId == userId }; products.addAll(impProducts)
        sales.removeAll { it.userId == userId }; sales.addAll(impSales)
        expenses.removeAll { it.userId == userId }; expenses.addAll(impExpenses)
        customers.removeAll { it.userId == userId }; customers.addAll(impCustomers)
        khataEntries.removeAll { it.userId == userId }; khataEntries.addAll(impKhata)
        suppliers.removeAll { it.userId == userId }; suppliers.addAll(impSuppliers)
        save()
    }

    // -------------------------------------------------------------------------
    // ADMIN CONSOLE (FIRST-RUN CLAIM + RBAC)
    // -------------------------------------------------------------------------
    fun needsFirstRunAdminClaim(): Boolean = adminPasscodeHash == null

    @Synchronized
    fun claimAdminPasscode(passcode: String) {
        if (adminPasscodeHash != null) throw IllegalStateException("Admin passcode already claimed.")
        require(passcode.length >= 8) { "Admin passcode must be at least 8 characters." }
        adminPasscodeHash = hashSecret(passcode)
        save()
    }

    fun verifyAdminLogin(passcode: String): Boolean {
        val hash = adminPasscodeHash ?: return false
        return verifySecret(passcode, hash)
    }

    @Synchronized
    fun getAdminOverview(): AdminOverview {
        return AdminOverview(
            totalUsers = users.size,
            activeUsers = users.count { it.profile.status == AccountStatus.ACTIVE },
            totalProducts = products.size,
            totalSalesCount = sales.size,
            totalSalesVolume = BusinessCalculator.round2(sales.sumOf { it.totalAmount }),
            openTickets = supportTickets.count { it.status == "open" },
            users = users.map { it.profile },
            plans = plans.toList(),
            announcements = announcements.toList(),
            tickets = supportTickets.sortedByDescending { it.createdAt }
        )
    }

    @Synchronized
    fun adminUpdateUser(userId: String, status: AccountStatus?, plan: PlanTier?) {
        val idx = users.indexOfFirst { it.profile.id == userId }
        if (idx < 0) return
        val curr = users[idx].profile
        users[idx] = users[idx].copy(
            profile = curr.copy(
                status = status ?: curr.status,
                plan = plan ?: curr.plan,
                updatedAt = nowIso()
            )
        )
        save()
    }

    @Synchronized
    fun adminUpdatePlanPrice(tier: PlanTier, newPrice: Double) {
        val idx = plans.indexOfFirst { it.tier == tier }
        if (idx >= 0) {
            plans[idx] = plans[idx].copy(priceMonthly = maxOf(0.0, BusinessCalculator.round2(newPrice)))
            save()
        }
    }

    @Synchronized
    fun adminBroadcastAnnouncement(title: String, message: String) {
        require(title.isNotBlank() && message.isNotBlank()) { "Title and message required." }
        announcements.add(
            0,
            Announcement(
                id = newId("ann"),
                title = title.trim(),
                message = message.trim(),
                createdAt = nowIso(),
                createdBy = "Administrator"
            )
        )
        save()
    }

    @Synchronized
    fun adminResolveTicket(ticketId: String, reply: String) {
        val idx = supportTickets.indexOfFirst { it.id == ticketId }
        if (idx >= 0) {
            supportTickets[idx] = supportTickets[idx].copy(
                status = "resolved",
                adminReply = reply.trim().ifEmpty { "Resolved by Support." },
                updatedAt = nowIso()
            )
            save()
        }
    }

    private fun formatNum(v: Double): String =
        if (v % 1.0 == 0.0) v.toLong().toString() else "%.2f".format(Locale.US, v)

    // -------------------------------------------------------------------------
    // ATOMIC JSON PERSISTENCE
    // -------------------------------------------------------------------------
    private fun save() {
        val root = JSONObject().apply {
            put("adminPasscodeHash", adminPasscodeHash ?: JSONObject.NULL)
            put("users", JSONArray().apply {
                users.forEach { u ->
                    put(JSONObject().apply {
                        put("pinHash", u.pinHash)
                        put("id", u.profile.id)
                        put("mobile", u.profile.mobile)
                        put("ownerName", u.profile.ownerName)
                        put("shopName", u.profile.shopName)
                        put("shopAddress", u.profile.shopAddress)
                        put("businessCategory", u.profile.businessCategory.name)
                        put("language", u.profile.language.name)
                        put("plan", u.profile.plan.name)
                        put("status", u.profile.status.name)
                        put("voiceAlertEnabled", u.profile.voiceAlertEnabled)
                        put("voiceAlertLanguage", u.profile.voiceAlertLanguage.name)
                        put("notificationSound", u.profile.notificationSound.name)
                        put("notificationsEnabled", u.profile.notificationsEnabled)
                        put("createdAt", u.profile.createdAt)
                        put("updatedAt", u.profile.updatedAt)
                    })
                }
            })
            put("products", productsToJson(products))
            put("sales", salesToJson(sales))
            put("expenses", expensesToJson(expenses))
            put("customers", customersToJson(customers))
            put("khataEntries", khataToJson(khataEntries))
            put("suppliers", suppliersToJson(suppliers))
            put("notifications", notificationsToJson(notifications))
            put("announcements", JSONArray().apply {
                announcements.forEach { a ->
                    put(JSONObject().apply {
                        put("id", a.id); put("title", a.title); put("message", a.message)
                        put("createdAt", a.createdAt); put("createdBy", a.createdBy)
                    })
                }
            })
            put("tickets", JSONArray().apply {
                supportTickets.forEach { t ->
                    put(JSONObject().apply {
                        put("id", t.id); put("userId", t.userId); put("shopName", t.shopName)
                        put("mobile", t.mobile); put("subject", t.subject); put("message", t.message)
                        put("status", t.status); put("adminReply", t.adminReply ?: JSONObject.NULL)
                        put("createdAt", t.createdAt); put("updatedAt", t.updatedAt)
                    })
                }
            })
            put("planPrices", JSONObject().apply {
                plans.forEach { put(it.tier.name, it.priceMonthly) }
            })
        }
        val tmp = File(context.filesDir, "business_mitra_db.${UUID.randomUUID()}.tmp")
        tmp.writeText(root.toString())
        if (dbFile.exists()) dbFile.delete()
        tmp.renameTo(dbFile)
    }

    private fun load() {
        if (!dbFile.exists()) {
            announcements.add(
                Announcement(
                    id = "ann_welcome",
                    title = "Welcome to Business Mitra",
                    message = "Track sales, digital khata, stock, and verified payments in Hindi or English.",
                    createdAt = nowIso(),
                    createdBy = "System"
                )
            )
            save()
            return
        }
        try {
            val root = JSONObject(dbFile.readText())
            adminPasscodeHash = root.optString("adminPasscodeHash", "").takeIf { it.isNotBlank() && it != "null" }

            val uArr = root.optJSONArray("users") ?: JSONArray()
            users.clear()
            for (i in 0 until uArr.length()) {
                val o = uArr.getJSONObject(i)
                val profile = UserProfile(
                    id = o.getString("id"),
                    mobile = o.getString("mobile"),
                    ownerName = o.getString("ownerName"),
                    shopName = o.getString("shopName"),
                    shopAddress = o.optString("shopAddress", "India"),
                    businessCategory = runCatching { BusinessCategory.valueOf(o.optString("businessCategory", "RETAIL")) }.getOrDefault(BusinessCategory.RETAIL),
                    language = runCatching { Language.valueOf(o.optString("language", "EN")) }.getOrDefault(Language.EN),
                    plan = runCatching { PlanTier.valueOf(o.optString("plan", "FREE")) }.getOrDefault(PlanTier.FREE),
                    status = runCatching { AccountStatus.valueOf(o.optString("status", "ACTIVE")) }.getOrDefault(AccountStatus.ACTIVE),
                    voiceAlertEnabled = o.optBoolean("voiceAlertEnabled", true),
                    voiceAlertLanguage = runCatching { Language.valueOf(o.optString("voiceAlertLanguage", "HI")) }.getOrDefault(Language.HI),
                    notificationSound = runCatching { NotificationSound.valueOf(o.optString("notificationSound", "CHIME")) }.getOrDefault(NotificationSound.CHIME),
                    notificationsEnabled = o.optBoolean("notificationsEnabled", true),
                    createdAt = o.optString("createdAt", nowIso()),
                    updatedAt = o.optString("updatedAt", nowIso())
                )
                users.add(StoredUser(profile, o.getString("pinHash")))
            }

            products = jsonToProducts(root.optJSONArray("products") ?: JSONArray(), null).toMutableList()
            sales = jsonToSales(root.optJSONArray("sales") ?: JSONArray(), null).toMutableList()
            expenses = jsonToExpenses(root.optJSONArray("expenses") ?: JSONArray(), null).toMutableList()
            customers = jsonToCustomers(root.optJSONArray("customers") ?: JSONArray(), null).toMutableList()
            khataEntries = jsonToKhata(root.optJSONArray("khataEntries") ?: JSONArray(), null).toMutableList()
            suppliers = jsonToSuppliers(root.optJSONArray("suppliers") ?: JSONArray(), null).toMutableList()

            val nArr = root.optJSONArray("notifications") ?: JSONArray()
            notifications.clear()
            for (i in 0 until nArr.length()) {
                val o = nArr.getJSONObject(i)
                notifications.add(
                    PaymentNotification(
                        id = o.getString("id"),
                        userId = o.getString("userId"),
                        saleId = o.optString("saleId").takeIf { it.isNotBlank() && it != "null" },
                        customerId = o.optString("customerId").takeIf { it.isNotBlank() && it != "null" },
                        amount = o.getDouble("amount"),
                        method = runCatching { PaymentMethod.valueOf(o.optString("method", "UPI")) }.getOrDefault(PaymentMethod.UPI),
                        payerName = o.optString("payerName", "Customer"),
                        referenceId = o.optString("referenceId", ""),
                        verified = o.optBoolean("verified", true),
                        announcedTextHi = o.optString("announcedTextHi", ""),
                        announcedTextEn = o.optString("announcedTextEn", ""),
                        createdAt = o.optString("createdAt", nowIso())
                    )
                )
            }

            val aArr = root.optJSONArray("announcements") ?: JSONArray()
            announcements.clear()
            for (i in 0 until aArr.length()) {
                val o = aArr.getJSONObject(i)
                announcements.add(
                    Announcement(
                        id = o.getString("id"),
                        title = o.getString("title"),
                        message = o.getString("message"),
                        createdAt = o.optString("createdAt", nowIso()),
                        createdBy = o.optString("createdBy", "System")
                    )
                )
            }

            val tArr = root.optJSONArray("tickets") ?: JSONArray()
            supportTickets.clear()
            for (i in 0 until tArr.length()) {
                val o = tArr.getJSONObject(i)
                supportTickets.add(
                    SupportTicket(
                        id = o.getString("id"),
                        userId = o.getString("userId"),
                        shopName = o.optString("shopName", ""),
                        mobile = o.optString("mobile", ""),
                        subject = o.getString("subject"),
                        message = o.getString("message"),
                        status = o.optString("status", "open"),
                        adminReply = o.optString("adminReply").takeIf { it.isNotBlank() && it != "null" },
                        createdAt = o.optString("createdAt", nowIso()),
                        updatedAt = o.optString("updatedAt", nowIso())
                    )
                )
            }

            val pp = root.optJSONObject("planPrices")
            if (pp != null) {
                plans = plans.map { p ->
                    if (pp.has(p.tier.name)) p.copy(priceMonthly = pp.getDouble(p.tier.name)) else p
                }.toMutableList()
            }
        } catch (_: Exception) {
            // Keep safe defaults on corrupt read
        }
    }

    private fun productsToJson(list: List<Product>) = JSONArray().apply {
        list.forEach { p ->
            put(JSONObject().apply {
                put("id", p.id); put("userId", p.userId); put("name", p.name); put("sku", p.sku)
                put("category", p.category); put("purchasePrice", p.purchasePrice)
                put("sellingPrice", p.sellingPrice); put("stock", p.stock)
                put("lowStockThreshold", p.lowStockThreshold); put("unit", p.unit)
                put("createdAt", p.createdAt); put("updatedAt", p.updatedAt)
            })
        }
    }

    private fun jsonToProducts(arr: JSONArray, overrideUserId: String?): List<Product> =
        (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Product(
                id = o.getString("id"),
                userId = overrideUserId ?: o.getString("userId"),
                name = o.getString("name"),
                sku = o.optString("sku", "SKU"),
                category = o.optString("category", "General"),
                purchasePrice = o.optDouble("purchasePrice", 0.0),
                sellingPrice = o.optDouble("sellingPrice", 0.0),
                stock = o.optInt("stock", 0),
                lowStockThreshold = o.optInt("lowStockThreshold", 5),
                unit = o.optString("unit", "pcs"),
                createdAt = o.optString("createdAt", nowIso()),
                updatedAt = o.optString("updatedAt", nowIso())
            )
        }

    private fun salesToJson(list: List<Sale>) = JSONArray().apply {
        list.forEach { s ->
            put(JSONObject().apply {
                put("id", s.id); put("userId", s.userId); put("invoiceNumber", s.invoiceNumber)
                put("customerId", s.customerId ?: JSONObject.NULL)
                put("customerName", s.customerName)
                put("customerMobile", s.customerMobile ?: JSONObject.NULL)
                put("subtotal", s.subtotal); put("discount", s.discount)
                put("totalAmount", s.totalAmount); put("cogsAmount", s.cogsAmount)
                put("paymentMethod", s.paymentMethod.name)
                put("paymentStatus", s.paymentStatus.name)
                put("paymentReference", s.paymentReference ?: JSONObject.NULL)
                put("verifiedAt", s.verifiedAt ?: JSONObject.NULL)
                put("createdAt", s.createdAt)
                put("items", JSONArray().apply {
                    s.items.forEach { it ->
                        put(JSONObject().apply {
                            put("productId", it.productId); put("productName", it.productName)
                            put("qty", it.qty); put("purchasePrice", it.purchasePrice)
                            put("sellingPrice", it.sellingPrice); put("total", it.total)
                            put("cogsTotal", it.cogsTotal)
                        })
                    }
                })
            })
        }
    }

    private fun jsonToSales(arr: JSONArray, overrideUserId: String?): List<Sale> =
        (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            val iArr = o.optJSONArray("items") ?: JSONArray()
            val items = (0 until iArr.length()).map { j ->
                val io = iArr.getJSONObject(j)
                SaleItem(
                    productId = io.getString("productId"),
                    productName = io.getString("productName"),
                    qty = io.getInt("qty"),
                    purchasePrice = io.optDouble("purchasePrice", 0.0),
                    sellingPrice = io.optDouble("sellingPrice", 0.0),
                    total = io.optDouble("total", 0.0),
                    cogsTotal = io.optDouble("cogsTotal", 0.0)
                )
            }
            Sale(
                id = o.getString("id"),
                userId = overrideUserId ?: o.getString("userId"),
                invoiceNumber = o.getString("invoiceNumber"),
                customerId = o.optString("customerId").takeIf { it.isNotBlank() && it != "null" },
                customerName = o.optString("customerName", "Walk-in Customer"),
                customerMobile = o.optString("customerMobile").takeIf { it.isNotBlank() && it != "null" },
                items = items,
                subtotal = o.optDouble("subtotal", 0.0),
                discount = o.optDouble("discount", 0.0),
                totalAmount = o.optDouble("totalAmount", 0.0),
                cogsAmount = o.optDouble("cogsAmount", 0.0),
                paymentMethod = runCatching { PaymentMethod.valueOf(o.optString("paymentMethod", "CASH")) }.getOrDefault(PaymentMethod.CASH),
                paymentStatus = runCatching { PaymentStatus.valueOf(o.optString("paymentStatus", "VERIFIED")) }.getOrDefault(PaymentStatus.VERIFIED),
                paymentReference = o.optString("paymentReference").takeIf { it.isNotBlank() && it != "null" },
                verifiedAt = o.optString("verifiedAt").takeIf { it.isNotBlank() && it != "null" },
                createdAt = o.optString("createdAt", nowIso())
            )
        }

    private fun expensesToJson(list: List<Expense>) = JSONArray().apply {
        list.forEach { e ->
            put(JSONObject().apply {
                put("id", e.id); put("userId", e.userId); put("category", e.category)
                put("amount", e.amount); put("notes", e.notes); put("date", e.date)
                put("createdAt", e.createdAt); put("updatedAt", e.updatedAt)
            })
        }
    }

    private fun jsonToExpenses(arr: JSONArray, overrideUserId: String?): List<Expense> =
        (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Expense(
                id = o.getString("id"),
                userId = overrideUserId ?: o.getString("userId"),
                category = o.getString("category"),
                amount = o.getDouble("amount"),
                notes = o.optString("notes", ""),
                date = o.optString("date", todayDate()),
                createdAt = o.optString("createdAt", nowIso()),
                updatedAt = o.optString("updatedAt", nowIso())
            )
        }

    private fun customersToJson(list: List<Customer>) = JSONArray().apply {
        list.forEach { c ->
            put(JSONObject().apply {
                put("id", c.id); put("userId", c.userId); put("name", c.name)
                put("mobile", c.mobile); put("address", c.address)
                put("totalCredit", c.totalCredit); put("totalReceived", c.totalReceived)
                put("balance", c.balance); put("lastReminderAt", c.lastReminderAt ?: JSONObject.NULL)
                put("createdAt", c.createdAt); put("updatedAt", c.updatedAt)
            })
        }
    }

    private fun jsonToCustomers(arr: JSONArray, overrideUserId: String?): List<Customer> =
        (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Customer(
                id = o.getString("id"),
                userId = overrideUserId ?: o.getString("userId"),
                name = o.getString("name"),
                mobile = o.getString("mobile"),
                address = o.optString("address", ""),
                totalCredit = o.optDouble("totalCredit", 0.0),
                totalReceived = o.optDouble("totalReceived", 0.0),
                balance = o.optDouble("balance", 0.0),
                lastReminderAt = o.optString("lastReminderAt").takeIf { it.isNotBlank() && it != "null" },
                createdAt = o.optString("createdAt", nowIso()),
                updatedAt = o.optString("updatedAt", nowIso())
            )
        }

    private fun khataToJson(list: List<KhataEntry>) = JSONArray().apply {
        list.forEach { k ->
            put(JSONObject().apply {
                put("id", k.id); put("userId", k.userId); put("customerId", k.customerId)
                put("type", k.type); put("amount", k.amount)
                put("paymentMethod", k.paymentMethod.name); put("note", k.note)
                put("invoiceNumber", k.invoiceNumber ?: JSONObject.NULL)
                put("verified", k.verified); put("date", k.date); put("createdAt", k.createdAt)
            })
        }
    }

    private fun jsonToKhata(arr: JSONArray, overrideUserId: String?): List<KhataEntry> =
        (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            KhataEntry(
                id = o.getString("id"),
                userId = overrideUserId ?: o.getString("userId"),
                customerId = o.getString("customerId"),
                type = o.getString("type"),
                amount = o.getDouble("amount"),
                paymentMethod = runCatching { PaymentMethod.valueOf(o.optString("paymentMethod", "CASH")) }.getOrDefault(PaymentMethod.CASH),
                note = o.optString("note", ""),
                invoiceNumber = o.optString("invoiceNumber").takeIf { it.isNotBlank() && it != "null" },
                verified = o.optBoolean("verified", true),
                date = o.optString("date", todayDate()),
                createdAt = o.optString("createdAt", nowIso())
            )
        }

    private fun suppliersToJson(list: List<Supplier>) = JSONArray().apply {
        list.forEach { s ->
            put(JSONObject().apply {
                put("id", s.id); put("userId", s.userId); put("name", s.name)
                put("mobile", s.mobile); put("address", s.address)
                put("totalBilled", s.totalBilled); put("totalPaid", s.totalPaid)
                put("balance", s.balance); put("createdAt", s.createdAt); put("updatedAt", s.updatedAt)
            })
        }
    }

    private fun jsonToSuppliers(arr: JSONArray, overrideUserId: String?): List<Supplier> =
        (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            Supplier(
                id = o.getString("id"),
                userId = overrideUserId ?: o.getString("userId"),
                name = o.getString("name"),
                mobile = o.getString("mobile"),
                address = o.optString("address", ""),
                totalBilled = o.optDouble("totalBilled", 0.0),
                totalPaid = o.optDouble("totalPaid", 0.0),
                balance = o.optDouble("balance", 0.0),
                createdAt = o.optString("createdAt", nowIso()),
                updatedAt = o.optString("updatedAt", nowIso())
            )
        }

    private fun notificationsToJson(list: List<PaymentNotification>) = JSONArray().apply {
        list.forEach { n ->
            put(JSONObject().apply {
                put("id", n.id); put("userId", n.userId)
                put("saleId", n.saleId ?: JSONObject.NULL)
                put("customerId", n.customerId ?: JSONObject.NULL)
                put("amount", n.amount); put("method", n.method.name)
                put("payerName", n.payerName); put("referenceId", n.referenceId)
                put("verified", n.verified); put("announcedTextHi", n.announcedTextHi)
                put("announcedTextEn", n.announcedTextEn); put("createdAt", n.createdAt)
            })
        }
    }
}
