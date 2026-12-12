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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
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

@Composable
fun KhataScreen(
    user: UserProfile,
    workspace: WorkspaceData,
    language: Language,
    onSaveCustomer: (String?, String, String, String, Double) -> Unit,
    onDeleteCustomer: (String) -> Unit,
    onAddKhataEntry: (String, String, Double, PaymentMethod, String?, String) -> Unit,
    onAddSupplier: (String, String, String, Double, Double) -> Unit,
    onSupplierTx: (String, String, Double) -> Unit
) {
    val t = stringsFor(language)
    val context = LocalContext.current

    var section by remember { mutableStateOf("customers") }
    var search by remember { mutableStateOf("") }
    var selectedCustomerId by remember { mutableStateOf<String?>(null) }

    var showCustomerDialog by remember { mutableStateOf(false) }
    var editingCustomer by remember { mutableStateOf<Customer?>(null) }
    var entryDialogType by remember { mutableStateOf<String?>(null) }
    var showSupplierDialog by remember { mutableStateOf(false) }
    var supTxTarget by remember { mutableStateOf<Pair<Supplier, String>?>(null) }

    val filteredCustomers = workspace.customers.filter {
        search.isBlank() || it.name.contains(search, true) || it.mobile.contains(search)
    }
    val selectedCustomer = workspace.customers.find { it.id == selectedCustomerId } ?: filteredCustomers.firstOrNull()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(
                modifier = Modifier
                    .background(Color(0xFFE2E8F0), RoundedCornerShape(12.dp))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                listOf("customers" to t.customersTab, "suppliers" to t.suppliersTab).forEach { (id, label) ->
                    val active = section == id
                    Button(
                        onClick = { section = id },
                        modifier = Modifier.height(40.dp),
                        shape = RoundedCornerShape(9.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (active) SurfaceWhite else Color.Transparent,
                            contentColor = if (active) NavyBrand else TextMuted
                        ),
                        elevation = ButtonDefaults.buttonElevation(0.dp)
                    ) { Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold) }
                }
            }

            Button(
                onClick = {
                    if (section == "customers") {
                        editingCustomer = null; showCustomerDialog = true
                    } else {
                        showSupplierDialog = true
                    }
                },
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand),
                modifier = Modifier.height(44.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(4.dp))
                Text(if (section == "customers") t.addCustomer else "Supplier", fontSize = 12.sp)
            }
        }

        if (section == "customers") {
            OutlinedTextField(
                value = search,
                onValueChange = { search = it },
                placeholder = { Text(t.searchCustomers) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            // Customer list
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SurfaceWhite, RoundedCornerShape(18.dp))
                    .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (filteredCustomers.isEmpty()) {
                    Text(if (language == Language.HI) "कोई ग्राहक नहीं मिला।" else "No customers added yet.", color = TextMuted, fontSize = 13.sp)
                } else {
                    filteredCustomers.forEach { c ->
                        val active = selectedCustomer?.id == c.id
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(if (active) EmeraldBrand.copy(alpha = 0.1f) else Color.Transparent, RoundedCornerShape(12.dp))
                                .clickable { selectedCustomerId = c.id }
                                .padding(10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(c.name, fontWeight = FontWeight.Bold, color = NavyBrand)
                                Text(c.mobile, fontSize = 12.sp, color = TextMuted)
                            }
                            Text(
                                text = formatInr(c.balance),
                                fontWeight = FontWeight.Bold,
                                color = if (c.balance > 0) CrimsonError else EmeraldBrand
                            )
                        }
                    }
                }
            }

            // Selected customer ledger
            selectedCustomer?.let { cust ->
                val entries = workspace.khataEntries.filter { it.customerId == cust.id }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SurfaceWhite, RoundedCornerShape(18.dp))
                        .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column {
                            Text(cust.name, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = NavyBrand)
                            Text("${cust.mobile} · ${cust.address}", fontSize = 12.sp, color = TextMuted)
                        }
                        Row {
                            IconButton(onClick = { editingCustomer = cust; showCustomerDialog = true }) { Icon(Icons.Default.Edit, contentDescription = t.edit) }
                            IconButton(onClick = { onDeleteCustomer(cust.id) }) { Icon(Icons.Default.Delete, contentDescription = t.delete, tint = CrimsonError) }
                        }
                    }

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        BalanceChip(t.creditGiven, formatInr(cust.totalCredit), NavyBrand, Modifier.weight(1f))
                        BalanceChip(t.paymentReceived, formatInr(cust.totalReceived), EmeraldBrand, Modifier.weight(1f))
                        BalanceChip(t.remainingBalance, formatInr(cust.balance), if (cust.balance > 0) CrimsonError else EmeraldBrand, Modifier.weight(1f))
                    }

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { entryDialogType = "credit" },
                            modifier = Modifier.weight(1f).height(44.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = NavyBrand)
                        ) { Text(t.giveCredit, fontSize = 12.sp, maxLines = 1) }
                        Button(
                            onClick = { entryDialogType = "payment" },
                            modifier = Modifier.weight(1f).height(44.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)
                        ) { Text(t.receivePayment, fontSize = 12.sp, maxLines = 1) }
                    }

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = {
                                val msg = "Hello ${cust.name}, your balance at ${user.shopName} is ${formatInr(cust.balance)}."
                                ExportHelper.shareWhatsAppMessage(context, cust.mobile, msg)
                            },
                            modifier = Modifier.weight(1f)
                        ) { Text(t.sendReminder, fontSize = 12.sp) }
                        OutlinedButton(
                            onClick = {
                                val msg = "${user.shopName} Khata Statement for ${cust.name}\nCredit: ${formatInr(cust.totalCredit)}\nReceived: ${formatInr(cust.totalReceived)}\nBalance: ${formatInr(cust.balance)}"
                                ExportHelper.shareWhatsAppMessage(context, cust.mobile, msg)
                            },
                            modifier = Modifier.weight(1f)
                        ) { Text(t.shareStatement, fontSize = 12.sp, color = EmeraldBrand) }
                    }

                    Text(t.ledgerHistory, fontWeight = FontWeight.Bold, color = NavyBrand)
                    entries.forEach { e ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Column {
                                Text(if (e.type == "credit") "Credit Given" else "Payment Received", fontSize = 13.sp, fontWeight = FontWeight.Medium)
                                Text("${e.date} · ${e.paymentMethod.name} · ${e.note}", fontSize = 11.sp, color = TextMuted)
                            }
                            Text(
                                text = "${if (e.type == "credit") "+" else "-"}${formatInr(e.amount)}",
                                fontWeight = FontWeight.Bold,
                                color = if (e.type == "credit") CrimsonError else EmeraldBrand
                            )
                        }
                        HorizontalDivider(color = Color(0xFFF1F5F9))
                    }
                }
            }
        } else {
            // Suppliers List
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SurfaceWhite, RoundedCornerShape(18.dp))
                    .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                workspace.suppliers.forEach { sup ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(sup.name, fontWeight = FontWeight.Bold, color = NavyBrand)
                            Text("${sup.mobile} · Balance: ${formatInr(sup.balance)}", fontSize = 12.sp, color = TextMuted)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(onClick = { supTxTarget = sup to "bill" }) { Text("+Bill", fontSize = 11.sp) }
                            Button(onClick = { supTxTarget = sup to "payment" }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)) {
                                Text("Pay", fontSize = 11.sp)
                            }
                        }
                    }
                    HorizontalDivider(color = Color(0xFFF1F5F9))
                }
            }
        }
    }

    if (showCustomerDialog) {
        var name by remember { mutableStateOf(editingCustomer?.name ?: "") }
        var mobile by remember { mutableStateOf(editingCustomer?.mobile ?: "") }
        var address by remember { mutableStateOf(editingCustomer?.address ?: "") }
        var initial by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showCustomerDialog = false },
            title = { Text(if (editingCustomer != null) t.edit else t.addCustomer) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name") })
                    OutlinedTextField(value = mobile, onValueChange = { mobile = it.filter(Char::isDigit).take(10) }, label = { Text(t.mobileNumber) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                    OutlinedTextField(value = address, onValueChange = { address = it }, label = { Text("Address") })
                    if (editingCustomer == null) {
                        OutlinedTextField(value = initial, onValueChange = { initial = it }, label = { Text("Opening Balance (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
                    }
                }
            },
            confirmButton = {
                Button(onClick = {
                    onSaveCustomer(editingCustomer?.id, name, mobile, address, initial.toDoubleOrNull() ?: 0.0)
                    showCustomerDialog = false
                }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)) { Text(t.saveChanges) }
            },
            dismissButton = { OutlinedButton(onClick = { showCustomerDialog = false }) { Text(t.cancel) } }
        )
    }

    if (entryDialogType != null && selectedCustomer != null) {
        var amt by remember { mutableStateOf("") }
        var method by remember { mutableStateOf(PaymentMethod.CASH) }
        var refId by remember { mutableStateOf("") }
        var note by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { entryDialogType = null },
            title = { Text("${if (entryDialogType == "credit") t.giveCredit else t.receivePayment} · ${selectedCustomer.name}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = amt, onValueChange = { amt = it }, label = { Text(t.amount) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
                    if (entryDialogType == "payment") {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf(PaymentMethod.CASH, PaymentMethod.UPI, PaymentMethod.BANK).forEach { m ->
                                FilterChip(selected = method == m, onClick = { method = m }, label = { Text(m.label) })
                            }
                        }
                        if (method != PaymentMethod.CASH) {
                            OutlinedTextField(value = refId, onValueChange = { refId = it }, label = { Text("Verified UTR / Gateway Ref ID *") })
                        }
                    }
                    OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text(t.notes) })
                }
            },
            confirmButton = {
                Button(onClick = {
                    onAddKhataEntry(selectedCustomer.id, entryDialogType!!, amt.toDoubleOrNull() ?: 0.0, method, refId.takeIf { it.isNotBlank() }, note)
                    entryDialogType = null
                }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)) { Text(t.saveChanges) }
            },
            dismissButton = { OutlinedButton(onClick = { entryDialogType = null }) { Text(t.cancel) } }
        )
    }

    if (showSupplierDialog) {
        var name by remember { mutableStateOf("") }
        var mobile by remember { mutableStateOf("") }
        var address by remember { mutableStateOf("") }
        var billed by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showSupplierDialog = false },
            title = { Text("Add Supplier") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Supplier Name") })
                    OutlinedTextField(value = mobile, onValueChange = { mobile = it.filter(Char::isDigit).take(10) }, label = { Text(t.mobileNumber) })
                    OutlinedTextField(value = address, onValueChange = { address = it }, label = { Text("Address") })
                    OutlinedTextField(value = billed, onValueChange = { billed = it }, label = { Text("Opening Payable (₹)") })
                }
            },
            confirmButton = {
                Button(onClick = {
                    onAddSupplier(name, mobile, address, billed.toDoubleOrNull() ?: 0.0, 0.0)
                    showSupplierDialog = false
                }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)) { Text(t.saveChanges) }
            },
            dismissButton = { OutlinedButton(onClick = { showSupplierDialog = false }) { Text(t.cancel) } }
        )
    }

    supTxTarget?.let { (sup, txType) ->
        var amt by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { supTxTarget = null },
            title = { Text("${sup.name} · ${if (txType == "bill") "Add Bill" else "Pay Supplier"}") },
            text = { OutlinedTextField(value = amt, onValueChange = { amt = it }, label = { Text(t.amount) }) },
            confirmButton = {
                Button(onClick = {
                    onSupplierTx(sup.id, txType, amt.toDoubleOrNull() ?: 0.0)
                    supTxTarget = null
                }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)) { Text(t.saveChanges) }
            },
            dismissButton = { OutlinedButton(onClick = { supTxTarget = null }) { Text(t.cancel) } }
        )
    }
}

@Composable
private fun BalanceChip(label: String, value: String, color: Color, modifier: Modifier) {
    Column(
        modifier = modifier
            .background(CanvasBg, RoundedCornerShape(12.dp))
            .border(1.dp, SlateBorder, RoundedCornerShape(12.dp))
            .padding(10.dp)
    ) {
        Text(label, fontSize = 11.sp, color = TextMuted, maxLines = 1)
        Text(value, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = color)
    }
}
