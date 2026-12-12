package com.businessmitra.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.businessmitra.app.model.*
import com.businessmitra.app.ui.theme.*
import com.businessmitra.app.utils.formatInr

@Composable
fun AdminScreen(
    needsFirstRunClaim: Boolean,
    authenticated: Boolean,
    overview: AdminOverview?,
    errorMessage: String?,
    onAuthenticate: (String) -> Unit,
    onUpdateUser: (String, AccountStatus?, PlanTier?) -> Unit,
    onUpdatePlanPrice: (PlanTier, Double) -> Unit,
    onBroadcast: (String, String) -> Unit,
    onResolveTicket: (String, String) -> Unit,
    onBack: () -> Unit
) {
    if (!authenticated || overview == null) {
        var passcode by remember { mutableStateOf("") }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(CanvasBg)
                .padding(24.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SurfaceWhite, RoundedCornerShape(24.dp))
                    .border(1.dp, SlateBorder, RoundedCornerShape(24.dp))
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                TextButton(onClick = onBack) { Text("← Back to App", color = TextMuted) }
                Text(
                    text = if (needsFirstRunClaim) "First-Run Admin Setup" else "Administrator Login",
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    color = NavyBrand
                )
                Text(
                    text = if (needsFirstRunClaim) "Create an 8+ character admin passcode to claim console access." else "Enter your administrator passcode.",
                    fontSize = 13.sp,
                    color = TextMuted
                )
                if (!errorMessage.isNullOrBlank()) {
                    Text(errorMessage, color = CrimsonError, fontSize = 12.sp)
                }
                OutlinedTextField(
                    value = passcode,
                    onValueChange = { passcode = it },
                    label = { Text("Admin Passcode") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = { onAuthenticate(passcode) },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NavyBrand)
                ) {
                    Text(if (needsFirstRunClaim) "Claim & Open Admin" else "Unlock Admin Console")
                }
            }
        }
        return
    }

    var annTitle by remember { mutableStateOf("") }
    var annMsg by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(NavyBrand)
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Business Mitra Admin", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 18.sp)
            TextButton(onClick = onBack) { Text("Exit Admin", color = EmeraldMint) }
        }

        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                StatTile("Shops", overview.totalUsers.toString(), Modifier.weight(1f))
                StatTile("Active", overview.activeUsers.toString(), Modifier.weight(1f))
                StatTile("Volume", formatInr(overview.totalSalesVolume), Modifier.weight(1f))
            }

            // Registered Users
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SurfaceWhite, RoundedCornerShape(18.dp))
                    .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Registered Users", fontWeight = FontWeight.Bold, color = NavyBrand)
                overview.users.forEach { u ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(u.shopName, fontWeight = FontWeight.SemiBold, color = NavyBrand)
                            Text("${u.ownerName} · ${u.mobile} · ${u.plan.name}", fontSize = 12.sp, color = TextMuted)
                        }
                        OutlinedButton(onClick = {
                            val next = if (u.status == AccountStatus.ACTIVE) AccountStatus.SUSPENDED else AccountStatus.ACTIVE
                            onUpdateUser(u.id, next, null)
                        }) {
                            Text(if (u.status == AccountStatus.ACTIVE) "Suspend" else "Activate", fontSize = 11.sp)
                        }
                    }
                    HorizontalDivider(color = Color(0xFFF1F5F9))
                }
            }

            // Announcements
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SurfaceWhite, RoundedCornerShape(18.dp))
                    .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Broadcast Announcement", fontWeight = FontWeight.Bold, color = NavyBrand)
                OutlinedTextField(value = annTitle, onValueChange = { annTitle = it }, label = { Text("Title") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = annMsg, onValueChange = { annMsg = it }, label = { Text("Message") }, modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = { onBroadcast(annTitle, annMsg); annTitle = ""; annMsg = "" },
                    colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)
                ) { Text("Send Announcement") }
            }

            // Support Tickets
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SurfaceWhite, RoundedCornerShape(18.dp))
                    .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Support Requests (${overview.openTickets} open)", fontWeight = FontWeight.Bold, color = NavyBrand)
                overview.tickets.forEach { tkt ->
                    Column(Modifier.fillMaxWidth()) {
                        Text("${tkt.shopName}: ${tkt.subject} (${tkt.status})", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                        Text(tkt.message, fontSize = 12.sp, color = TextMuted)
                        if (tkt.status == "open") {
                            OutlinedButton(onClick = { onResolveTicket(tkt.id, "Resolved by Business Mitra Support") }) {
                                Text("Mark Resolved", fontSize = 11.sp)
                            }
                        }
                    }
                    HorizontalDivider(color = Color(0xFFF1F5F9))
                }
            }
        }
    }
}

@Composable
private fun StatTile(label: String, value: String, modifier: Modifier) {
    Column(
        modifier = modifier
            .background(SurfaceWhite, RoundedCornerShape(14.dp))
            .border(1.dp, SlateBorder, RoundedCornerShape(14.dp))
            .padding(12.dp)
    ) {
        Text(label, fontSize = 11.sp, color = TextMuted)
        Text(value, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = NavyBrand)
    }
}
