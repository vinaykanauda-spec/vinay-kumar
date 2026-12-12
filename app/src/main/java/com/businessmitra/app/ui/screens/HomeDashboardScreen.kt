package com.businessmitra.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.businessmitra.app.i18n.stringsFor
import com.businessmitra.app.model.*
import com.businessmitra.app.ui.theme.*
import com.businessmitra.app.utils.formatInr
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun HomeDashboardScreen(
    user: UserProfile,
    workspace: WorkspaceData,
    language: Language,
    onNewSale: () -> Unit,
    onAddExpense: () -> Unit,
    onAddCustomer: () -> Unit,
    onAddProduct: () -> Unit,
    onViewReports: () -> Unit,
    onViewLowStock: () -> Unit,
    onOpenVoiceAlerts: () -> Unit
) {
    val t = stringsFor(language)
    val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    val todaySales = workspace.sales.filter { it.createdAt.take(10) == today }.sumOf { it.totalAmount }
    val todayExpenses = workspace.expenses.filter { it.date == today }.sumOf { it.amount }
    val accounting = BusinessCalculator.computeAccounting(
        workspace.sales,
        workspace.expenses,
        workspace.products,
        workspace.customers,
        workspace.suppliers
    )
    val lowStock = workspace.products.filter { it.stock <= it.lowStockThreshold }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Shop Hero Card
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(NavyBrand, RoundedCornerShape(22.dp))
                .padding(18.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("${user.businessCategory.label} · ${user.plan.name}", fontSize = 12.sp, color = EmeraldMint)
                Spacer(Modifier.height(4.dp))
                Text(user.shopName, fontSize = 21.sp, fontWeight = FontWeight.Bold, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(
                    text = if (language == Language.HI) "नमस्ते, ${user.ownerName}" else "Welcome, ${user.ownerName}",
                    fontSize = 13.sp,
                    color = Color(0xFFCBD5E1)
                )
            }
            FilledTonalButton(
                onClick = onOpenVoiceAlerts,
                colors = ButtonDefaults.filledTonalButtonColors(containerColor = Color.White.copy(alpha = 0.14f), contentColor = Color.White),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Default.VolumeUp, contentDescription = null, tint = EmeraldMint, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(if (language == Language.HI) "अलर्ट" else "Alerts", fontSize = 12.sp)
            }
        }

        // Latest Announcement
        workspace.announcements.firstOrNull()?.let { ann ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SurfaceWhite, RoundedCornerShape(14.dp))
                    .border(1.dp, SlateBorder, RoundedCornerShape(14.dp))
                    .padding(12.dp)
            ) {
                Text("${ann.title}: ${ann.message}", fontSize = 13.sp, color = NavyBrand)
            }
        }

        // Quick Actions Row
        Text(t.quickActions, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = NavyBrand)
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Button(
                onClick = onNewSale,
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.height(44.dp)
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(t.newSale, maxLines = 1)
            }
            QuickActionBtn(t.addExpense, Icons.Default.Receipt, onAddExpense)
            QuickActionBtn(t.addCustomer, Icons.Default.PersonAdd, onAddCustomer)
            QuickActionBtn(t.addProduct, Icons.Default.Inventory2, onAddProduct)
            QuickActionBtn(t.viewReports, Icons.Default.BarChart, onViewReports)
        }

        // 8 Live KPI Cards (2-column grid)
        val kpis = listOf(
            Triple(t.todaySales, formatInr(todaySales), EmeraldBrand),
            Triple(t.todayExpenses, formatInr(todayExpenses), AmberWarning),
            Triple(t.totalIncome, formatInr(accounting.revenue), NavyBrand),
            Triple(t.estimatedProfit, formatInr(accounting.netProfit), if (accounting.netProfit >= 0) EmeraldBrand else CrimsonError),
            Triple(t.customerOutstanding, formatInr(accounting.customerOutstanding), NavyBrand),
            Triple(t.supplierOutstanding, formatInr(accounting.supplierOutstanding), TextPrimary),
            Triple(t.totalProducts, workspace.products.size.toString(), NavyBrand),
            Triple(t.lowStockAlerts, lowStock.size.toString(), if (lowStock.isNotEmpty()) CrimsonError else TextMuted)
        )

        kpis.chunked(2).forEachIndexed { rowIdx, pair ->
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                pair.forEachIndexed { colIdx, (label, value, color) ->
                    val isLowStockCard = rowIdx == 3 && colIdx == 1
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .background(SurfaceWhite, RoundedCornerShape(16.dp))
                            .border(1.dp, SlateBorder, RoundedCornerShape(16.dp))
                            .then(if (isLowStockCard) Modifier.clickable { onViewLowStock() } else Modifier)
                            .padding(14.dp)
                    ) {
                        Text(label, fontSize = 12.sp, color = TextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Spacer(Modifier.height(6.dp))
                        Text(value, fontSize = 19.sp, fontWeight = FontWeight.Bold, color = color)
                    }
                }
            }
        }

        // Recent Sales
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(SurfaceWhite, RoundedCornerShape(18.dp))
                .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(t.recentActivity, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
            if (workspace.sales.isEmpty()) {
                Text(t.noActivityYet, fontSize = 13.sp, color = TextMuted)
            } else {
                workspace.sales.take(5).forEach { sale ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${sale.invoiceNumber} · ${sale.customerName}", fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = NavyBrand)
                            Text("${sale.paymentMethod.name} · ${sale.paymentStatus.name}", fontSize = 12.sp, color = TextMuted)
                        }
                        Text(formatInr(sale.totalAmount), fontWeight = FontWeight.Bold, fontSize = 14.sp, color = EmeraldBrand)
                    }
                    HorizontalDivider(color = Color(0xFFF1F5F9))
                }
            }
        }
    }
}

@Composable
private fun QuickActionBtn(label: String, icon: ImageVector, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier.height(44.dp),
        colors = ButtonDefaults.outlinedButtonColors(containerColor = SurfaceWhite, contentColor = NavyBrand)
    ) {
        Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp))
        Spacer(Modifier.width(6.dp))
        Text(label, fontSize = 13.sp, maxLines = 1)
    }
}
