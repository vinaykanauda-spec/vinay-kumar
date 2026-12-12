package com.businessmitra.app.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import com.businessmitra.app.data.BusinessRepository
import com.businessmitra.app.model.*
import com.businessmitra.app.utils.VoiceAlertEngine
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class NavTab { HOME, SALES, KHATA, REPORTS, PROFILE }
enum class SalesSubTab { POS, EXPENSES, INVENTORY }

data class BusinessUiState(
    val showSplash: Boolean = true,
    val language: Language = Language.EN,
    val currentUser: UserProfile? = null,
    val workspace: WorkspaceData = WorkspaceData(),
    val activeTab: NavTab = NavTab.HOME,
    val salesSubTab: SalesSubTab = SalesSubTab.POS,
    val lowStockFilterOnly: Boolean = false,
    val showAdminMode: Boolean = false,
    val adminAuthenticated: Boolean = false,
    val adminOverview: AdminOverview? = null,
    val previewOtp: String? = null,
    val toastMessage: String? = null,
    val errorMessage: String? = null
)

class BusinessViewModel(application: Application) : AndroidViewModel(application) {
    private val repo = BusinessRepository(application)
    val voiceEngine = VoiceAlertEngine(application)

    private val _uiState = MutableStateFlow(BusinessUiState())
    val uiState: StateFlow<BusinessUiState> = _uiState.asStateFlow()

    override fun onCleared() {
        super.onCleared()
        voiceEngine.shutdown()
    }

    fun finishSplash() {
        _uiState.update { it.copy(showSplash = false) }
    }

    fun setLanguage(lang: Language) {
        val user = _uiState.value.currentUser
        if (user != null) {
            val updated = repo.updateProfile(user.id, user.copy(language = lang))
            _uiState.update { it.copy(language = lang, currentUser = updated) }
        } else {
            _uiState.update { it.copy(language = lang) }
        }
    }

    fun clearMessages() {
        _uiState.update { it.copy(errorMessage = null, toastMessage = null) }
    }

    private fun refreshWorkspace(user: UserProfile, toast: String? = null) {
        val ws = repo.getWorkspace(user.id)
        _uiState.update {
            it.copy(
                currentUser = user,
                language = user.language,
                workspace = ws,
                toastMessage = toast ?: it.toastMessage,
                errorMessage = null
            )
        }
    }

    private fun handleError(e: Throwable) {
        _uiState.update { it.copy(errorMessage = e.message ?: "Operation failed") }
    }

    // -------------------------------------------------------------------------
    // AUTH
    // -------------------------------------------------------------------------
    fun requestOtp(mobile: String, purpose: String) {
        runCatching { repo.requestOtp(mobile, purpose) }
            .onSuccess { otp -> _uiState.update { it.copy(previewOtp = otp, errorMessage = null) } }
            .onFailure(::handleError)
    }

    fun register(
        mobile: String,
        otp: String,
        pin: String,
        ownerName: String,
        shopName: String,
        shopAddress: String,
        category: BusinessCategory
    ) {
        runCatching {
            repo.register(mobile, otp, pin, ownerName, shopName, shopAddress, category, _uiState.value.language)
        }.onSuccess { user ->
            _uiState.update { it.copy(previewOtp = null) }
            refreshWorkspace(user)
        }.onFailure(::handleError)
    }

    fun loginWithPin(mobile: String, pin: String) {
        runCatching { repo.loginWithPin(mobile, pin) }
            .onSuccess { user -> refreshWorkspace(user) }
            .onFailure(::handleError)
    }

    fun loginWithOtp(mobile: String, otp: String) {
        runCatching { repo.loginWithOtp(mobile, otp) }
            .onSuccess { user ->
                _uiState.update { it.copy(previewOtp = null) }
                refreshWorkspace(user)
            }
            .onFailure(::handleError)
    }

    fun recoverPin(mobile: String, otp: String, newPin: String) {
        runCatching { repo.recoverPin(mobile, otp, newPin) }
            .onSuccess {
                _uiState.update {
                    it.copy(
                        previewOtp = null,
                        errorMessage = null,
                        toastMessage = if (it.language == Language.HI) "पिन बदल गया। अब लॉगिन करें।" else "PIN reset successful. Please login."
                    )
                }
            }
            .onFailure(::handleError)
    }

    fun logout() {
        _uiState.update {
            it.copy(
                currentUser = null,
                workspace = WorkspaceData(),
                activeTab = NavTab.HOME,
                errorMessage = null,
                toastMessage = null
            )
        }
    }

    fun deleteAccount() {
        val user = _uiState.value.currentUser ?: return
        repo.deleteAccount(user.id)
        logout()
    }

    // -------------------------------------------------------------------------
    // NAVIGATION & QUICK ACTIONS
    // -------------------------------------------------------------------------
    fun selectTab(tab: NavTab) {
        _uiState.update { it.copy(activeTab = tab) }
    }

    fun selectSalesSubTab(sub: SalesSubTab, lowOnly: Boolean = false) {
        _uiState.update { it.copy(activeTab = NavTab.SALES, salesSubTab = sub, lowStockFilterOnly = lowOnly) }
    }

    fun clearLowStockFilter() {
        _uiState.update { it.copy(lowStockFilterOnly = false) }
    }

    // -------------------------------------------------------------------------
    // PRODUCTS, SALES, VERIFIED PAYMENTS & EXPENSES
    // -------------------------------------------------------------------------
    fun saveProduct(
        existingId: String?,
        name: String,
        sku: String,
        category: String,
        purchasePrice: Double,
        sellingPrice: Double,
        stock: Int,
        lowStockThreshold: Int,
        unit: String
    ) {
        val user = _uiState.value.currentUser ?: return
        runCatching {
            repo.saveProduct(user, existingId, name, sku, category, purchasePrice, sellingPrice, stock, lowStockThreshold, unit)
        }.onSuccess {
            refreshWorkspace(user, if (user.language == Language.HI) "उत्पाद सहेजा गया।" else "Product saved.")
        }.onFailure(::handleError)
    }

    fun adjustStock(productId: String, delta: Int) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.adjustStock(user.id, productId, delta) }
            .onSuccess { refreshWorkspace(user, if (user.language == Language.HI) "स्टॉक अपडेट हुआ।" else "Stock updated.") }
            .onFailure(::handleError)
    }

    fun deleteProduct(productId: String) {
        val user = _uiState.value.currentUser ?: return
        repo.deleteProduct(user.id, productId)
        refreshWorkspace(user)
    }

    fun createSale(
        cart: List<Pair<String, Int>>,
        discount: Double,
        method: PaymentMethod,
        customerId: String?,
        walkInName: String,
        onCreated: (Sale) -> Unit
    ) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.createSale(user.id, cart, discount, method, customerId, walkInName) }
            .onSuccess { sale ->
                refreshWorkspace(user, "${sale.invoiceNumber} saved.")
                onCreated(sale)
            }
            .onFailure(::handleError)
    }

    fun confirmGatewayPayment(saleId: String?, amount: Double?, payerName: String?, referenceId: String) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.confirmGatewayPayment(user.id, saleId, amount, payerName, referenceId) }
            .onSuccess { notif ->
                if (user.voiceAlertEnabled) {
                    voiceEngine.announcePayment(notif.amount, user.voiceAlertLanguage, user.notificationSound)
                }
                val banner = if (user.voiceAlertLanguage == Language.HI) notif.announcedTextHi else notif.announcedTextEn
                refreshWorkspace(user, banner)
            }
            .onFailure(::handleError)
    }

    fun testVoiceAlert() {
        val user = _uiState.value.currentUser ?: return
        voiceEngine.announcePayment(500.0, user.voiceAlertLanguage, user.notificationSound)
    }

    fun saveExpense(existingId: String?, category: String, amount: Double, notes: String, date: String) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.saveExpense(user.id, existingId, category, amount, notes, date) }
            .onSuccess { refreshWorkspace(user, if (user.language == Language.HI) "खर्च सहेजा गया।" else "Expense saved.") }
            .onFailure(::handleError)
    }

    fun deleteExpense(expenseId: String) {
        val user = _uiState.value.currentUser ?: return
        repo.deleteExpense(user.id, expenseId)
        refreshWorkspace(user)
    }

    // -------------------------------------------------------------------------
    // CUSTOMERS, KHATA & SUPPLIERS
    // -------------------------------------------------------------------------
    fun saveCustomer(existingId: String?, name: String, mobile: String, address: String, initialCredit: Double) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.saveCustomer(user, existingId, name, mobile, address, initialCredit) }
            .onSuccess { refreshWorkspace(user, if (user.language == Language.HI) "ग्राहक सहेजा गया।" else "Customer saved.") }
            .onFailure(::handleError)
    }

    fun deleteCustomer(customerId: String) {
        val user = _uiState.value.currentUser ?: return
        repo.deleteCustomer(user.id, customerId)
        refreshWorkspace(user)
    }

    fun addKhataEntry(
        customerId: String,
        type: String,
        amount: Double,
        method: PaymentMethod,
        gatewayRefId: String?,
        note: String
    ) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.addKhataEntry(user.id, customerId, type, amount, method, gatewayRefId, note) }
            .onSuccess { notif ->
                if (notif != null && user.voiceAlertEnabled) {
                    voiceEngine.announcePayment(notif.amount, user.voiceAlertLanguage, user.notificationSound)
                }
                refreshWorkspace(user, if (user.language == Language.HI) "खाता एंट्री सहेजी गई।" else "Ledger entry saved.")
            }
            .onFailure(::handleError)
    }

    fun addSupplier(name: String, mobile: String, address: String, billed: Double, paid: Double) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.addSupplier(user.id, name, mobile, address, billed, paid) }
            .onSuccess { refreshWorkspace(user, "Supplier saved.") }
            .onFailure(::handleError)
    }

    fun recordSupplierTransaction(supplierId: String, type: String, amount: Double) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.recordSupplierTransaction(user.id, supplierId, type, amount) }
            .onSuccess { refreshWorkspace(user) }
            .onFailure(::handleError)
    }

    // -------------------------------------------------------------------------
    // PROFILE, SUBSCRIPTION, BACKUP & SUPPORT
    // -------------------------------------------------------------------------
    fun updateSettings(
        ownerName: String,
        shopName: String,
        shopAddress: String,
        category: BusinessCategory,
        voiceEnabled: Boolean,
        voiceLang: Language,
        sound: NotificationSound,
        notifEnabled: Boolean
    ) {
        val user = _uiState.value.currentUser ?: return
        val updated = repo.updateProfile(
            user.id,
            user.copy(
                ownerName = ownerName.trim(),
                shopName = shopName.trim(),
                shopAddress = shopAddress.trim(),
                businessCategory = category,
                voiceAlertEnabled = voiceEnabled,
                voiceAlertLanguage = voiceLang,
                notificationSound = sound,
                notificationsEnabled = notifEnabled
            )
        )
        refreshWorkspace(updated, if (updated.language == Language.HI) "सेटिंग्स सहेजी गईं।" else "Settings saved.")
    }

    fun confirmPlanUpgrade(tier: PlanTier) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.upgradeSubscription(user.id, tier, confirmed = true) }
            .onSuccess { updated ->
                refreshWorkspace(updated, "Plan updated to ${tier.name}.")
            }
            .onFailure(::handleError)
    }

    fun exportBackupJson(): String? {
        val user = _uiState.value.currentUser ?: return null
        return repo.exportUserBackupJson(user)
    }

    fun restoreBackupJson(json: String) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.restoreUserBackupJson(user.id, json) }
            .onSuccess { refreshWorkspace(user, "Backup restored.") }
            .onFailure(::handleError)
    }

    fun submitSupportTicket(subject: String, message: String) {
        val user = _uiState.value.currentUser ?: return
        runCatching { repo.submitSupportTicket(user, subject, message) }
            .onSuccess { refreshWorkspace(user, "Support request sent.") }
            .onFailure(::handleError)
    }

    // -------------------------------------------------------------------------
    // ADMIN CONSOLE
    // -------------------------------------------------------------------------
    fun openAdminConsole() {
        _uiState.update { it.copy(showAdminMode = true, errorMessage = null) }
    }

    fun closeAdminConsole() {
        _uiState.update { it.copy(showAdminMode = false, adminAuthenticated = false, adminOverview = null) }
    }

    fun needsFirstRunAdminClaim(): Boolean = repo.needsFirstRunAdminClaim()

    fun authenticateAdmin(passcode: String) {
        runCatching {
            if (repo.needsFirstRunAdminClaim()) {
                repo.claimAdminPasscode(passcode)
            } else {
                if (!repo.verifyAdminLogin(passcode)) throw IllegalArgumentException("Invalid administrator passcode.")
            }
            repo.getAdminOverview()
        }.onSuccess { overview ->
            _uiState.update { it.copy(adminAuthenticated = true, adminOverview = overview, errorMessage = null) }
        }.onFailure(::handleError)
    }

    fun adminUpdateUser(userId: String, status: AccountStatus?, plan: PlanTier?) {
        repo.adminUpdateUser(userId, status, plan)
        _uiState.update { it.copy(adminOverview = repo.getAdminOverview()) }
    }

    fun adminUpdatePlanPrice(tier: PlanTier, price: Double) {
        repo.adminUpdatePlanPrice(tier, price)
        _uiState.update { it.copy(adminOverview = repo.getAdminOverview()) }
    }

    fun adminBroadcast(title: String, message: String) {
        runCatching { repo.adminBroadcastAnnouncement(title, message) }
            .onSuccess { _uiState.update { it.copy(adminOverview = repo.getAdminOverview(), toastMessage = "Announcement sent.") } }
            .onFailure(::handleError)
    }

    fun adminResolveTicket(ticketId: String, reply: String) {
        repo.adminResolveTicket(ticketId, reply)
        _uiState.update { it.copy(adminOverview = repo.getAdminOverview()) }
    }
}
