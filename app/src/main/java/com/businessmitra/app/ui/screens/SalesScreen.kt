package com.businessmitra.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.businessmitra.app.i18n.stringsFor
import com.businessmitra.app.model.*
import com.businessmitra.app.ui.theme.*
import com.businessmitra.app.utils.ExportHelper
import com.businessmitra.app.utils.formatInr
import com.businessmitra.app.viewmodel.SalesSubTab

@Composable
fun SalesScreen(
    user: UserProfile,
    workspace: WorkspaceData,
    language: Language,
    subTab: SalesSubTab,
    lowStockOnly: Boolean,
    onChangeSubTab: (SalesSubTab) -> Unit,
    onClearLowStockFilter: () -> Unit,
    onCreateSale: (List<Pair<String, Int>>, Double, PaymentMethod, String?, String, (Sale) -> Unit) -> Unit,
    onVerifySalePayment: (String, String) -> Unit,
    onSaveExpense: (String?, String, Double, String, String) -> Unit,
    onDeleteExpense: (String) -> Unit,
    onSaveProduct: (String?, String, String, String, Double, Double, Int, Int, String) -> Unit,
    onAdjustStock: (String, Int) -> Unit,
    onDeleteProduct: (String) -> Unit
) {
    val t = stringsFor(language)
    val context = LocalContext.current

    var activeInvoice by remember { mutableStateOf<Sale?>(null) }
    var verifySale by remember { mutableStateOf<Sale?>(null) }
    var verifyRef by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 3-Segment Switcher
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFFE2E8F0), RoundedCornerShape(12.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            listOf(
                SalesSubTab.POS to t.salesTab,
                SalesSubTab.EXPENSES to t.expensesTab,
                SalesSubTab.INVENTORY to t.inventoryTab
            ).forEach { (tab, label) ->
                val active = subTab == tab
                Button(
                    onClick = { onChangeSubTab(tab) },
                    modifier = Modifier.weight(1f).height(42.dp),
                    shape = RoundedCornerShape(9.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (active) SurfaceWhite else Color.Transparent,
                        contentColor = if (active) NavyBrand else TextMuted
                    ),
                    elevation = ButtonDefaults.buttonElevation(0.dp),
                    contentPadding = PaddingValues(horizontal = 4.dp)
                ) {
                    Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                }
            }
        }

        when (subTab) {
            SalesSubTab.POS -> {
                var query by remember { mutableStateOf("") }
                var cart by remember { mutableStateOf<Map<String, Int>>(emptyMap()) }
                var discountStr by remember { mutableStateOf("0") }
                var method by remember { mutableStateOf(PaymentMethod.CASH) }
                var selectedCustomerId by remember { mutableStateOf<String?>(null) }
                var walkInName by remember { mutableStateOf("") }
                var custMenu by remember { mutableStateOf(false) }
                var payMenu by remember { mutableStateOf(false) }

                val filteredProducts = workspace.products.filter {
                    query.isBlank() || it.name.contains(query, true) || it.sku.contains(query, true)
                }

                // Product Picker
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SurfaceWhite, RoundedCornerShape(18.dp))
                        .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(t.selectProducts, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it },
                        placeholder = { Text(if (language == Language.HI) "उत्पाद या SKU खोजें" else "Search product or SKU") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (filteredProducts.isEmpty()) {
                        Text(
                            text = if (language == Language.HI) "पहले स्टॉक टैब से उत्पाद जोड़ें।" else "Add products in Stock & Products tab first.",
                            fontSize = 13.sp,
                            color = TextMuted
                        )
                    } else {
                        filteredProducts.forEach { prod ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(1.dp, SlateBorder, RoundedCornerShape(12.dp))
                                    .clickable(enabled = prod.stock > 0) {
                                        val curr = cart[prod.id] ?: 0
                                        if (curr < prod.stock) cart = cart + (prod.id to (curr + 1))
                                    }
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(prod.name, fontWeight = FontWeight.SemiBold, color = NavyBrand)
                                    Text("${prod.stock} ${prod.unit} · ${prod.sku}", fontSize = 12.sp, color = TextMuted)
                                }
                                Text(formatInr(prod.sellingPrice), fontWeight = FontWeight.Bold, color = EmeraldBrand)
                            }
                        }
                    }
                }

                // Cart Summary
                val cartItems = cart.entries.mapNotNull { (pid, qty) ->
                    workspace.products.find { it.id == pid }?.let { it to qty }
                }
                val subtotal = cartItems.sumOf { (p, q) -> p.sellingPrice * q }
                val discount = minOf(subtotal, discountStr.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0)
                val grandTotal = maxOf(0.0, subtotal - discount)

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SurfaceWhite, RoundedCornerShape(18.dp))
                        .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(t.cartItems, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                    cartItems.forEach { (p, qty) ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("${p.name} × $qty", modifier = Modifier.weight(1f), fontSize = 14.sp)
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                IconButton(onClick = {
                                    cart = if (qty <= 1) cart - p.id else cart + (p.id to (qty - 1))
                                }) { Icon(Icons.Default.Remove, contentDescription = "Decrease") }
                                Text(qty.toString(), fontWeight = FontWeight.Bold)
                                IconButton(onClick = {
                                    if (qty < p.stock) cart = cart + (p.id to (qty + 1))
                                }) { Icon(Icons.Default.Add, contentDescription = "Increase") }
                            }
                            Text(formatInr(p.sellingPrice * qty), fontWeight = FontWeight.Bold, color = NavyBrand)
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedTextField(
                            value = discountStr,
                            onValueChange = { discountStr = it },
                            label = { Text(t.discount) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            modifier = Modifier.weight(1f)
                        )
                        Box(modifier = Modifier.weight(1f)) {
                            OutlinedButton(
                                onClick = { payMenu = true },
                                modifier = Modifier.fillMaxWidth().height(56.dp),
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Text("${t.paymentMethod}: ${method.label}", fontSize = 12.sp, color = NavyBrand)
                            }
                            DropdownMenu(expanded = payMenu, onDismissRequest = { payMenu = false }) {
                                PaymentMethod.entries.forEach { m ->
                                    DropdownMenuItem(text = { Text(m.label) }, onClick = { method = m; payMenu = false })
                                }
                            }
                        }
                    }

                    Box(modifier = Modifier.fillMaxWidth()) {
                        val custLabel = workspace.customers.find { it.id == selectedCustomerId }?.name ?: t.walkInCustomer
                        OutlinedButton(
                            onClick = { custMenu = true },
                            modifier = Modifier.fillMaxWidth().height(48.dp),
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text("${t.selectCustomer}: $custLabel", color = NavyBrand)
                        }
                        DropdownMenu(expanded = custMenu, onDismissRequest = { custMenu = false }) {
                            DropdownMenuItem(text = { Text(t.walkInCustomer) }, onClick = { selectedCustomerId = null; custMenu = false })
                            workspace.customers.forEach { c ->
                                DropdownMenuItem(text = { Text("${c.name} (${c.mobile})") }, onClick = { selectedCustomerId = c.id; custMenu = false })
                            }
                        }
                    }

                    if (selectedCustomerId == null) {
                        OutlinedTextField(
                            value = walkInName,
                            onValueChange = { walkInName = it },
                            label = { Text(if (language == Language.HI) "ग्राहक का नाम (वैकल्पिक)" else "Customer name (optional)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(t.grandTotal, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                        Text(formatInr(grandTotal), fontWeight = FontWeight.Bold, fontSize = 18.sp, color = EmeraldBrand)
                    }

                    Button(
                        onClick = {
                            onCreateSale(
                                cart.map { it.key to it.value },
                                discount,
                                method,
                                selectedCustomerId,
                                walkInName
                            ) { created ->
                                cart = emptyMap()
                                discountStr = "0"
                                walkInName = ""
                                activeInvoice = created
                            }
                        },
                        enabled = cartItems.isNotEmpty(),
                        modifier = Modifier.fillMaxWidth().height(50.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)
                    ) {
                        Text(t.completeSale, fontWeight = FontWeight.SemiBold)
                    }
                }

                // Sales History
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SurfaceWhite, RoundedCornerShape(18.dp))
                        .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(t.salesHistory, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                    workspace.sales.forEach { sale ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, SlateBorder, RoundedCornerShape(12.dp))
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text("${sale.invoiceNumber} · ${sale.customerName}", fontWeight = FontWeight.Bold, color = NavyBrand)
                                Text(formatInr(sale.totalAmount), fontWeight = FontWeight.Bold, color = EmeraldBrand)
                            }
                            Text("${sale.paymentMethod.name} · ${sale.paymentStatus.name}", fontSize = 12.sp, color = TextMuted)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                if (sale.paymentStatus == PaymentStatus.PENDING) {
                                    OutlinedButton(onClick = { verifySale = sale; verifyRef = "" }) {
                                        Text(t.verifyPayment, fontSize = 12.sp, color = AmberWarning)
                                    }
                                }
                                OutlinedButton(onClick = { activeInvoice = sale }) {
                                    Text(t.invoice, fontSize = 12.sp, color = NavyBrand)
                                }
                                OutlinedButton(onClick = {
                                    val msg = "${user.shopName} Invoice ${sale.invoiceNumber}: ${formatInr(sale.totalAmount)} (${sale.paymentMethod.name})"
                                    ExportHelper.shareWhatsAppMessage(context, sale.customerMobile, msg)
                                }) {
                                    Text("WhatsApp", fontSize = 12.sp, color = EmeraldBrand)
                                }
                            }
                        }
                    }
                }
            }

            SalesSubTab.EXPENSES -> {
                val categories = listOf("Rent", "Electricity", "Staff Salary", "Transport", "Packaging", "Inventory Purchase", "Other")
                var expCat by remember { mutableStateOf(categories.first()) }
                var catOpen by remember { mutableStateOf(false) }
                var expAmt by remember { mutableStateOf("") }
                var expNotes by remember { mutableStateOf("") }
                var expDate by remember { mutableStateOf(java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(java.util.Date())) }
                var editingId by remember { mutableStateOf<String?>(null) }
                var deleteConfirm by remember { mutableStateOf<Expense?>(null) }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SurfaceWhite, RoundedCornerShape(18.dp))
                        .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(if (editingId != null) t.editExpense else t.addExpense, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                    Box(Modifier.fillMaxWidth()) {
                        OutlinedButton(onClick = { catOpen = true }, modifier = Modifier.fillMaxWidth().height(48.dp)) {
                            Text("${t.expenseCategory}: $expCat", color = NavyBrand)
                        }
                        DropdownMenu(expanded = catOpen, onDismissRequest = { catOpen = false }) {
                            categories.forEach { c ->
                                DropdownMenuItem(text = { Text(c) }, onClick = { expCat = c; catOpen = false })
                            }
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = expAmt,
                            onValueChange = { expAmt = it },
                            label = { Text(t.amount) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = expDate,
                            onValueChange = { expDate = it },
                            label = { Text(t.date) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    OutlinedTextField(
                        value = expNotes,
                        onValueChange = { expNotes = it },
                        label = { Text(t.notes) },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                onSaveExpense(editingId, expCat, expAmt.toDoubleOrNull() ?: 0.0, expNotes, expDate)
                                editingId = null; expAmt = ""; expNotes = ""
                            },
                            modifier = Modifier.weight(1f).height(48.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)
                        ) { Text(t.saveExpense) }
                        if (editingId != null) {
                            OutlinedButton(onClick = { editingId = null; expAmt = ""; expNotes = "" }, modifier = Modifier.height(48.dp)) {
                                Text(t.cancel)
                            }
                        }
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SurfaceWhite, RoundedCornerShape(18.dp))
                        .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(t.expenseReport, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                    workspace.expenses.forEach { exp ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(exp.category, fontWeight = FontWeight.SemiBold, color = NavyBrand)
                                Text("${exp.date} · ${exp.notes}", fontSize = 12.sp, color = TextMuted)
                            }
                            Text(formatInr(exp.amount), fontWeight = FontWeight.Bold, color = AmberWarning)
                            IconButton(onClick = {
                                editingId = exp.id; expCat = exp.category; expAmt = exp.amount.toString(); expDate = exp.date; expNotes = exp.notes
                            }) { Icon(Icons.Default.Edit, contentDescription = t.edit) }
                            IconButton(onClick = { deleteConfirm = exp }) {
                                Icon(Icons.Default.Delete, contentDescription = t.delete, tint = CrimsonError)
                            }
                        }
                        HorizontalDivider(color = Color(0xFFF1F5F9))
                    }
                }

                deleteConfirm?.let { exp ->
                    AlertDialog(
                        onDismissRequest = { deleteConfirm = null },
                        title = { Text(t.deleteConfirm) },
                        text = { Text("${exp.category} · ${formatInr(exp.amount)}") },
                        confirmButton = {
                            Button(onClick = { onDeleteExpense(exp.id); deleteConfirm = null }, colors = ButtonDefaults.buttonColors(containerColor = CrimsonError)) {
                                Text(t.delete)
                            }
                        },
                        dismissButton = { OutlinedButton(onClick = { deleteConfirm = null }) { Text(t.cancel) } }
                    )
                }
            }

            SalesSubTab.INVENTORY -> {
                var search by remember { mutableStateOf("") }
                var showProdDialog by remember { mutableStateOf(false) }
                var editProd by remember { mutableStateOf<Product?>(null) }
                var adjustProd by remember { mutableStateOf<Product?>(null) }

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        placeholder = { Text(if (language == Language.HI) "उत्पाद खोजें..." else "Search products...") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = { editProd = null; showProdDialog = true },
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand),
                        modifier = Modifier.height(52.dp)
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null)
                    }
                }

                if (lowStockOnly) {
                    OutlinedButton(onClick = onClearLowStockFilter) {
                        Text(if (language == Language.HI) "कम स्टॉक फ़िल्टर हटाएँ" else "Clear Low Stock Filter", color = CrimsonError)
                    }
                }

                val list = workspace.products.filter {
                    (!lowStockOnly || it.stock <= it.lowStockThreshold) &&
                        (search.isBlank() || it.name.contains(search, true) || it.sku.contains(search, true))
                }

                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    list.forEach { p ->
                        val isLow = p.stock <= p.lowStockThreshold
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(SurfaceWhite, RoundedCornerShape(16.dp))
                                .border(1.dp, SlateBorder, RoundedCornerShape(16.dp))
                                .padding(14.dp)
                        ) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(p.name, fontWeight = FontWeight.Bold, color = NavyBrand)
                                Text("${p.stock} ${p.unit}", fontWeight = FontWeight.Bold, color = if (isLow) CrimsonError else EmeraldBrand)
                            }
                            Text("${p.sku} · Buy ${formatInr(p.purchasePrice)} · Sell ${formatInr(p.sellingPrice)}", fontSize = 12.sp, color = TextMuted)
                            Spacer(Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(onClick = { adjustProd = p }) { Text(t.adjustStock, fontSize = 12.sp) }
                                OutlinedButton(onClick = { editProd = p; showProdDialog = true }) { Text(t.edit, fontSize = 12.sp) }
                                OutlinedButton(onClick = { onDeleteProduct(p.id) }) { Text(t.delete, fontSize = 12.sp, color = CrimsonError) }
                            }
                        }
                    }
                }

                if (showProdDialog) {
                    ProductFormDialog(
                        existing = editProd,
                        language = language,
                        onDismiss = { showProdDialog = false },
                        onSave = { name, sku, cat, buy, sell, stock, low, unit ->
                            onSaveProduct(editProd?.id, name, sku, cat, buy, sell, stock, low, unit)
                            showProdDialog = false
                        }
                    )
                }

                adjustProd?.let { p ->
                    var deltaStr by remember { mutableStateOf("10") }
                    AlertDialog(
                        onDismissRequest = { adjustProd = null },
                        title = { Text("${t.adjustStock}: ${p.name}") },
                        text = {
                            OutlinedTextField(
                                value = deltaStr,
                                onValueChange = { deltaStr = it },
                                label = { Text("Quantity") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                            )
                        },
                        confirmButton = {
                            Button(onClick = {
                                val d = deltaStr.toIntOrNull() ?: 0
                                if (d > 0) onAdjustStock(p.id, d)
                                adjustProd = null
                            }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)) { Text("+ Restock") }
                        },
                        dismissButton = {
                            OutlinedButton(onClick = {
                                val d = deltaStr.toIntOrNull() ?: 0
                                if (d > 0) onAdjustStock(p.id, -d)
                                adjustProd = null
                            }) { Text("- Reduce") }
                        }
                    )
                }
            }
        }
    }

    // Invoice Dialog with Print PDF + WhatsApp Share
    activeInvoice?.let { sale ->
        AlertDialog(
            onDismissRequest = { activeInvoice = null },
            title = { Text("${user.shopName} · ${sale.invoiceNumber}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("${sale.customerName} · ${sale.paymentMethod.name} (${sale.paymentStatus.name})", fontSize = 12.sp, color = TextMuted)
                    HorizontalDivider()
                    sale.items.forEach {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${it.productName} × ${it.qty}", fontSize = 13.sp)
                            Text(formatInr(it.total), fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                        }
                    }
                    HorizontalDivider()
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(t.grandTotal, fontWeight = FontWeight.Bold)
                        Text(formatInr(sale.totalAmount), fontWeight = FontWeight.Bold, color = EmeraldBrand)
                    }
                }
            },
            confirmButton = {
                Button(onClick = {
                    val html = ExportHelper.buildInvoiceHtml(user, sale)
                    ExportHelper.printHtmlAsPdf(context, "Invoice_${sale.invoiceNumber}", html)
                }, colors = ButtonDefaults.buttonColors(containerColor = NavyBrand)) { Text(t.printPdf) }
            },
            dismissButton = {
                TextButton(onClick = {
                    val msg = "${user.shopName}\nInvoice: ${sale.invoiceNumber}\nTotal: ${formatInr(sale.totalAmount)}"
                    ExportHelper.shareWhatsAppMessage(context, sale.customerMobile, msg)
                }) { Text("WhatsApp", color = EmeraldBrand) }
            }
        )
    }

    // Gateway Verification Dialog
    verifySale?.let { sale ->
        AlertDialog(
            onDismissRequest = { verifySale = null },
            title = { Text(t.verifyPayment) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("${sale.invoiceNumber} (${formatInr(sale.totalAmount)})", fontSize = 13.sp)
                    OutlinedTextField(
                        value = verifyRef,
                        onValueChange = { verifyRef = it },
                        label = { Text("Verified UTR / Gateway Ref ID") },
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(onClick = {
                    onVerifySalePayment(sale.id, verifyRef)
                    verifySale = null
                }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)) { Text(t.confirmGatewayPayment) }
            },
            dismissButton = { OutlinedButton(onClick = { verifySale = null }) { Text(t.cancel) } }
        )
    }
}

@Composable
private fun ProductFormDialog(
    existing: Product?,
    language: Language,
    onDismiss: () -> Unit,
    onSave: (String, String, String, Double, Double, Int, Int, String) -> Unit
) {
    val t = stringsFor(language)
    var name by remember { mutableStateOf(existing?.name ?: "") }
    var sku by remember { mutableStateOf(existing?.sku ?: "") }
    var category by remember { mutableStateOf(existing?.category ?: "General") }
    var buy by remember { mutableStateOf(existing?.purchasePrice?.toString() ?: "") }
    var sell by remember { mutableStateOf(existing?.sellingPrice?.toString() ?: "") }
    var stock by remember { mutableStateOf(existing?.stock?.toString() ?: "") }
    var low by remember { mutableStateOf(existing?.lowStockThreshold?.toString() ?: "5") }
    var unit by remember { mutableStateOf(existing?.unit ?: "pcs") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (existing != null) t.edit else t.addProduct) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text(t.productName) })
                OutlinedTextField(value = sku, onValueChange = { sku = it }, label = { Text(t.skuBarcode) })
                OutlinedTextField(value = buy, onValueChange = { buy = it }, label = { Text(t.purchasePrice) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
                OutlinedTextField(value = sell, onValueChange = { sell = it }, label = { Text(t.sellingPrice) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
                OutlinedTextField(value = stock, onValueChange = { stock = it }, label = { Text(t.availableStock) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                OutlinedTextField(value = low, onValueChange = { low = it }, label = { Text(t.lowStockLimit) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                OutlinedTextField(value = unit, onValueChange = { unit = it }, label = { Text(t.unit) })
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(
                        name, sku, category,
                        buy.toDoubleOrNull() ?: 0.0,
                        sell.toDoubleOrNull() ?: 0.0,
                        stock.toIntOrNull() ?: 0,
                        low.toIntOrNull() ?: 5,
                        unit
                    )
                },
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)
            ) { Text(t.saveChanges) }
        },
        dismissButton = { OutlinedButton(onClick = onDismiss) { Text(t.cancel) } }
    )
}
