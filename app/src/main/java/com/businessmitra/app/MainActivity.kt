package com.businessmitra.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.businessmitra.app.i18n.stringsFor
import com.businessmitra.app.model.Language
import com.businessmitra.app.ui.components.BmLogo
import com.businessmitra.app.ui.components.SplashScreen
import com.businessmitra.app.ui.screens.*
import com.businessmitra.app.ui.theme.*
import com.businessmitra.app.utils.formatInr
import com.businessmitra.app.viewmodel.BusinessViewModel
import com.businessmitra.app.viewmodel.NavTab
import com.businessmitra.app.viewmodel.SalesSubTab

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            BusinessMitraTheme {
                BusinessMitraApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BusinessMitraApp(vm: BusinessViewModel = viewModel()) {
    val state by vm.uiState.collectAsState()
    var showVoiceModal by remember { mutableStateOf(false) }

    if (state.showSplash) {
        SplashScreen(onFinished = vm::finishSplash)
        return
    }

    if (state.showAdminMode) {
        AdminScreen(
            needsFirstRunClaim = vm.needsFirstRunAdminClaim(),
            authenticated = state.adminAuthenticated,
            overview = state.adminOverview,
            errorMessage = state.errorMessage,
            onAuthenticate = vm::authenticateAdmin,
            onUpdateUser = vm::adminUpdateUser,
            onUpdatePlanPrice = vm::adminUpdatePlanPrice,
            onBroadcast = vm::adminBroadcast,
            onResolveTicket = vm::adminResolveTicket,
            onBack = vm::closeAdminConsole
        )
        return
    }

    val user = state.currentUser
    if (user == null) {
        AuthScreen(
            language = state.language,
            previewOtp = state.previewOtp,
            errorMessage = state.errorMessage,
            toastMessage = state.toastMessage,
            onChangeLanguage = vm::setLanguage,
            onRequestOtp = vm::requestOtp,
            onLoginPin = vm::loginWithPin,
            onLoginOtp = vm::loginWithOtp,
            onRegister = vm::register,
            onRecover = vm::recoverPin,
            onOpenAdmin = vm::openAdminConsole,
            onClearMessages = vm::clearMessages
        )
        return
    }

    val t = stringsFor(user.language)

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        BmLogo(size = 30.dp)
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = when (state.activeTab) {
                                NavTab.HOME -> t.navHome
                                NavTab.SALES -> t.navSales
                                NavTab.KHATA -> t.navKhata
                                NavTab.REPORTS -> t.navReports
                                NavTab.PROFILE -> t.navProfile
                            },
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp,
                            color = NavyBrand
                        )
                    }
                },
                actions = {
                    IconButton(onClick = { showVoiceModal = true }) {
                        Icon(Icons.Default.VolumeUp, contentDescription = t.voiceAlertsTitle, tint = EmeraldBrand)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = SurfaceWhite)
            )
        },
        bottomBar = {
            NavigationBar(containerColor = SurfaceWhite) {
                val navItems = listOf(
                    Triple(NavTab.HOME, t.navHome, Icons.Default.Home),
                    Triple(NavTab.SALES, t.navSales, Icons.Default.ShoppingBag),
                    Triple(NavTab.KHATA, t.navKhata, Icons.Default.MenuBook),
                    Triple(NavTab.REPORTS, t.navReports, Icons.Default.BarChart),
                    Triple(NavTab.PROFILE, t.navProfile, Icons.Default.Person)
                )
                navItems.forEach { (tab, label, icon) ->
                    NavigationBarItem(
                        selected = state.activeTab == tab,
                        onClick = { vm.selectTab(tab) },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label, fontSize = 11.sp, maxLines = 1) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = EmeraldBrand,
                            selectedTextColor = EmeraldBrand,
                            indicatorColor = EmeraldBrand.copy(alpha = 0.12f)
                        )
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.padding(innerPadding).fillMaxSize()) {
            Column(modifier = Modifier.fillMaxSize()) {
                if (!state.errorMessage.isNullOrBlank()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFFFEF2F2))
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(state.errorMessage!!, color = CrimsonError, fontSize = 13.sp, modifier = Modifier.weight(1f))
                        TextButton(onClick = vm::clearMessages) { Text(t.close) }
                    }
                }
                if (!state.toastMessage.isNullOrBlank()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(EmeraldBrand)
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(state.toastMessage!!, color = Color.White, fontSize = 13.sp, modifier = Modifier.weight(1f))
                        TextButton(onClick = vm::clearMessages) { Text("OK", color = Color.White) }
                    }
                }

                when (state.activeTab) {
                    NavTab.HOME -> HomeDashboardScreen(
                        user = user,
                        workspace = state.workspace,
                        language = user.language,
                        onNewSale = { vm.selectSalesSubTab(SalesSubTab.POS) },
                        onAddExpense = { vm.selectSalesSubTab(SalesSubTab.EXPENSES) },
                        onAddCustomer = { vm.selectTab(NavTab.KHATA) },
                        onAddProduct = { vm.selectSalesSubTab(SalesSubTab.INVENTORY) },
                        onViewReports = { vm.selectTab(NavTab.REPORTS) },
                        onViewLowStock = { vm.selectSalesSubTab(SalesSubTab.INVENTORY, lowOnly = true) },
                        onOpenVoiceAlerts = { showVoiceModal = true }
                    )

                    NavTab.SALES -> SalesScreen(
                        user = user,
                        workspace = state.workspace,
                        language = user.language,
                        subTab = state.salesSubTab,
                        lowStockOnly = state.lowStockFilterOnly,
                        onChangeSubTab = { vm.selectSalesSubTab(it) },
                        onClearLowStockFilter = vm::clearLowStockFilter,
                        onCreateSale = vm::createSale,
                        onVerifySalePayment = { saleId, ref -> vm.confirmGatewayPayment(saleId, null, null, ref) },
                        onSaveExpense = vm::saveExpense,
                        onDeleteExpense = vm::deleteExpense,
                        onSaveProduct = vm::saveProduct,
                        onAdjustStock = vm::adjustStock,
                        onDeleteProduct = vm::deleteProduct
                    )

                    NavTab.KHATA -> KhataScreen(
                        user = user,
                        workspace = state.workspace,
                        language = user.language,
                        onSaveCustomer = vm::saveCustomer,
                        onDeleteCustomer = vm::deleteCustomer,
                        onAddKhataEntry = vm::addKhataEntry,
                        onAddSupplier = vm::addSupplier,
                        onSupplierTx = vm::recordSupplierTransaction
                    )

                    NavTab.REPORTS -> ReportsScreen(
                        user = user,
                        workspace = state.workspace,
                        language = user.language
                    )

                    NavTab.PROFILE -> ProfileSettingsScreen(
                        user = user,
                        workspace = state.workspace,
                        language = user.language,
                        onChangeLanguage = vm::setLanguage,
                        onSaveSettings = vm::updateSettings,
                        onConfirmPlanUpgrade = vm::confirmPlanUpgrade,
                        onExportBackup = vm::exportBackupJson,
                        onRestoreBackup = vm::restoreBackupJson,
                        onSubmitTicket = vm::submitSupportTicket,
                        onOpenAdmin = vm::openAdminConsole,
                        onLogout = vm::logout,
                        onDeleteAccount = vm::deleteAccount
                    )
                }
            }
        }
    }

    if (showVoiceModal) {
        var amountStr by remember { mutableStateOf("500") }
        var payerName by remember { mutableStateOf("") }
        var refId by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showVoiceModal = false },
            title = { Text(t.voiceAlertsTitle) },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(t.voiceAlertsDesc, fontSize = 12.sp, color = TextMuted)
                    OutlinedButton(onClick = vm::testVoiceAlert, modifier = Modifier.fillMaxWidth()) {
                        Text(if (user.language == Language.HI) "आवाज टेस्ट करें (₹500)" else "Test Voice Alert (₹500)")
                    }
                    HorizontalDivider()
                    OutlinedTextField(
                        value = amountStr,
                        onValueChange = { amountStr = it },
                        label = { Text(t.amount) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal)
                    )
                    OutlinedTextField(value = payerName, onValueChange = { payerName = it }, label = { Text("Payer Name") })
                    OutlinedTextField(value = refId, onValueChange = { refId = it }, label = { Text("Verified UTR / Gateway Ref ID *") })
                    Button(
                        onClick = {
                            vm.confirmGatewayPayment(null, amountStr.toDoubleOrNull(), payerName, refId)
                            refId = ""
                        },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)
                    ) { Text(t.confirmGatewayPayment) }

                    Text(t.notificationHistory, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = NavyBrand)
                    state.workspace.notifications.take(5).forEach { n ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${n.payerName} (${n.referenceId})", fontSize = 12.sp, modifier = Modifier.weight(1f))
                            Text("+${formatInr(n.amount)}", fontWeight = FontWeight.Bold, color = EmeraldBrand, fontSize = 12.sp)
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showVoiceModal = false }) { Text(t.close) } }
        )
    }
}
