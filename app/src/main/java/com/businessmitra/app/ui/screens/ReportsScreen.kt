package com.businessmitra.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.businessmitra.app.i18n.stringsFor
import com.businessmitra.app.model.*
import com.businessmitra.app.ui.theme.*
import com.businessmitra.app.utils.ExportHelper
import com.businessmitra.app.utils.formatInr
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

@Composable
fun ReportsScreen(
    user: UserProfile,
    workspace: WorkspaceData,
    language: Language
) {
    val t = stringsFor(language)
    val context = LocalContext.current
    var period by remember { mutableStateOf("monthly") }
    var reportTab by remember { mutableStateOf("pnl") }

    val cutoffDate = remember(period) {
        val cal = Calendar.getInstance()
        when (period) {
            "daily" -> {}
            "weekly" -> cal.add(Calendar.DAY_OF_YEAR, -7)
            "monthly" -> cal.add(Calendar.DAY_OF_YEAR, -30)
            else -> cal.add(Calendar.YEAR, -1)
        }
        SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.time)
    }

    val filteredSales = workspace.sales.filter { it.createdAt.take(10) >= cutoffDate }
    val filteredExpenses = workspace.expenses.filter { it.date >= cutoffDate }
    val accounting = BusinessCalculator.computeAccounting(
        filteredSales, filteredExpenses, workspace.products, workspace.customers, workspace.suppliers
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Period Selector
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFFE2E8F0), RoundedCornerShape(12.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            listOf(
                "daily" to t.dailyReport,
                "weekly" to t.weeklyReport,
                "monthly" to t.monthlyReport,
                "yearly" to t.yearlyReport
            ).forEach { (id, label) ->
                val active = period == id
                Button(
                    onClick = { period = id },
                    modifier = Modifier.weight(1f).height(40.dp),
                    shape = RoundedCornerShape(9.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (active) SurfaceWhite else Color.Transparent,
                        contentColor = if (active) NavyBrand else TextMuted
                    ),
                    elevation = ButtonDefaults.buttonElevation(0.dp),
                    contentPadding = PaddingValues(horizontal = 4.dp)
                ) { Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 1) }
            }
        }

        // Export Actions
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(
                onClick = {
                    val xml = ExportHelper.buildExcelSpreadsheetXml(
                        user, accounting, filteredSales, filteredExpenses, workspace.products, workspace.customers
                    )
                    ExportHelper.exportAndShareFile(
                        context,
                        "BusinessMitra_${period}_Report.xls",
                        "application/vnd.ms-excel",
                        xml
                    )
                },
                modifier = Modifier.weight(1f).height(44.dp),
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand),
                shape = RoundedCornerShape(12.dp)
            ) { Text(t.exportExcel, fontSize = 12.sp) }

            Button(
                onClick = {
                    val html = """
                        <html><body style="font-family:sans-serif;padding:24px;color:#183153;">
                        <h2>${user.shopName} — Profit &amp; Loss ($period)</h2>
                        <p>Total Revenue: ${formatInr(accounting.revenue)}</p>
                        <p>Cost of Goods Sold (COGS): ${formatInr(accounting.cogs)}</p>
                        <p>Gross Profit: ${formatInr(accounting.grossProfit)}</p>
                        <p>Operating Expenses: ${formatInr(accounting.operatingExpenses)}</p>
                        <hr/>
                        <h3>Actual Net Profit: ${formatInr(accounting.netProfit)}</h3>
                        </body></html>
                    """.trimIndent()
                    ExportHelper.printHtmlAsPdf(context, "BusinessMitra_${period}_Report", html)
                },
                modifier = Modifier.weight(1f).height(44.dp),
                colors = ButtonDefaults.buttonColors(containerColor = NavyBrand),
                shape = RoundedCornerShape(12.dp)
            ) { Text(t.exportPdf, fontSize = 12.sp) }
        }

        // Report Tabs
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            listOf(
                "pnl" to t.pnlReport,
                "sales" to t.salesHistory,
                "expenses" to t.expenseReport,
                "stock" to t.stockReport,
                "dues" to t.customerDueReport
            ).forEach { (id, label) ->
                FilterChip(
                    selected = reportTab == id,
                    onClick = { reportTab = id },
                    label = { Text(label) }
                )
            }
        }

        // Report Body
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(SurfaceWhite, RoundedCornerShape(18.dp))
                .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            when (reportTab) {
                "pnl" -> {
                    Text("${user.shopName} · ${t.pnlReport}", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                    PnlRow(t.revenue, formatInr(accounting.revenue), NavyBrand)
                    PnlRow(t.cogs, "-${formatInr(accounting.cogs)}", TextMuted)
                    HorizontalDivider()
                    PnlRow(t.grossProfit, formatInr(accounting.grossProfit), NavyBrand)
                    PnlRow(t.operatingExpenses, "-${formatInr(accounting.operatingExpenses)}", AmberWarning)
                    HorizontalDivider()
                    PnlRow(
                        t.netProfit,
                        formatInr(accounting.netProfit),
                        if (accounting.netProfit >= 0) EmeraldBrand else CrimsonError
                    )
                }
                "sales" -> {
                    filteredSales.forEach { s ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${s.invoiceNumber} · ${s.customerName}", fontSize = 13.sp)
                            Text(formatInr(s.totalAmount), fontWeight = FontWeight.Bold, color = EmeraldBrand)
                        }
                        HorizontalDivider(color = Color(0xFFF1F5F9))
                    }
                }
                "expenses" -> {
                    filteredExpenses.forEach { e ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${e.date} · ${e.category}", fontSize = 13.sp)
                            Text(formatInr(e.amount), fontWeight = FontWeight.Bold, color = AmberWarning)
                        }
                        HorizontalDivider(color = Color(0xFFF1F5F9))
                    }
                }
                "stock" -> {
                    PnlRow("Stock Cost Valuation", formatInr(accounting.stockCostValuation), NavyBrand)
                    PnlRow("Potential Retail Value", formatInr(accounting.stockRetailValuation), EmeraldBrand)
                    HorizontalDivider()
                    workspace.products.forEach { p ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${p.name} (${p.sku})", fontSize = 13.sp)
                            Text("${p.stock} ${p.unit}", fontWeight = FontWeight.Bold, color = if (p.stock <= p.lowStockThreshold) CrimsonError else EmeraldBrand)
                        }
                    }
                }
                "dues" -> {
                    PnlRow(t.customerOutstanding, formatInr(accounting.customerOutstanding), CrimsonError)
                    HorizontalDivider()
                    workspace.customers.forEach { c ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${c.name} (${c.mobile})", fontSize = 13.sp)
                            Text(formatInr(c.balance), fontWeight = FontWeight.Bold, color = if (c.balance > 0) CrimsonError else EmeraldBrand)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PnlRow(label: String, value: String, color: Color) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 14.sp, color = TextPrimary)
        Text(value, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = color)
    }
}
