package com.businessmitra.app.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.businessmitra.app.i18n.stringsFor
import com.businessmitra.app.model.*
import com.businessmitra.app.ui.theme.*
import com.businessmitra.app.utils.ExportHelper
import com.businessmitra.app.utils.formatInr

@Composable
fun ProfileSettingsScreen(
    user: UserProfile,
    workspace: WorkspaceData,
    language: Language,
    onChangeLanguage: (Language) -> Unit,
    onSaveSettings: (String, String, String, BusinessCategory, Boolean, Language, NotificationSound, Boolean) -> Unit,
    onConfirmPlanUpgrade: (PlanTier) -> Unit,
    onExportBackup: () -> String?,
    onRestoreBackup: (String) -> Unit,
    onSubmitTicket: (String, String) -> Unit,
    onOpenAdmin: () -> Unit,
    onLogout: () -> Unit,
    onDeleteAccount: () -> Unit
) {
    val t = stringsFor(language)
    val context = LocalContext.current

    var ownerName by remember(user) { mutableStateOf(user.ownerName) }
    var shopName by remember(user) { mutableStateOf(user.shopName) }
    var shopAddress by remember(user) { mutableStateOf(user.shopAddress) }
    var category by remember(user) { mutableStateOf(user.businessCategory) }
    var voiceEnabled by remember(user) { mutableStateOf(user.voiceAlertEnabled) }
    var voiceLang by remember(user) { mutableStateOf(user.voiceAlertLanguage) }
    var sound by remember(user) { mutableStateOf(user.notificationSound) }
    var notifEnabled by remember(user) { mutableStateOf(user.notificationsEnabled) }

    var confirmPlan by remember { mutableStateOf<PlanConfig?>(null) }
    var supportSubject by remember { mutableStateOf("") }
    var supportMsg by remember { mutableStateOf("") }
    var showPrivacy by remember { mutableStateOf(false) }
    var showDeleteConfirm by remember { mutableStateOf(false) }

    val restoreLauncher = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
            }.getOrNull()?.let(onRestoreBackup)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Profile & Language Settings
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(SurfaceWhite, RoundedCornerShape(18.dp))
                .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column {
                    Text(t.profileSettings, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                    Text("+91 ${user.mobile} · ${user.plan.name}", fontSize = 12.sp, color = TextMuted)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    FilterChip(selected = language == Language.EN, onClick = { onChangeLanguage(Language.EN) }, label = { Text("EN") })
                    FilterChip(selected = language == Language.HI, onClick = { onChangeLanguage(Language.HI) }, label = { Text("हिंदी") })
                }
            }

            OutlinedTextField(value = ownerName, onValueChange = { ownerName = it }, label = { Text(t.ownerName) }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = shopName, onValueChange = { shopName = it }, label = { Text(t.shopName) }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = shopAddress, onValueChange = { shopAddress = it }, label = { Text(t.shopAddress) }, modifier = Modifier.fillMaxWidth())

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(t.voiceSettings, fontWeight = FontWeight.Medium, fontSize = 14.sp)
                Switch(checked = voiceEnabled, onCheckedChange = { voiceEnabled = it })
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = voiceLang == Language.HI, onClick = { voiceLang = Language.HI }, label = { Text("Voice: Hindi") })
                FilterChip(selected = voiceLang == Language.EN, onClick = { voiceLang = Language.EN }, label = { Text("Voice: English") })
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                NotificationSound.entries.forEach { s ->
                    FilterChip(selected = sound == s, onClick = { sound = s }, label = { Text(s.name, fontSize = 11.sp) })
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(if (language == Language.HI) "ऐप सूचनाएँ" else "In-App Notifications", fontSize = 14.sp)
                Switch(checked = notifEnabled, onCheckedChange = { notifEnabled = it })
            }

            Button(
                onClick = { onSaveSettings(ownerName, shopName, shopAddress, category, voiceEnabled, voiceLang, sound, notifEnabled) },
                modifier = Modifier.fillMaxWidth().height(46.dp),
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)
            ) { Text(t.saveChanges) }
        }

        // Subscription Plans
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(SurfaceWhite, RoundedCornerShape(18.dp))
                .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(t.subscriptionSettings, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
            workspace.plans.forEach { plan ->
                val active = user.plan == plan.tier
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, if (active) EmeraldBrand else SlateBorder, RoundedCornerShape(14.dp))
                        .background(if (active) EmeraldBrand.copy(alpha = 0.06f) else SurfaceWhite, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(if (language == Language.HI) plan.nameHi else plan.nameEn, fontWeight = FontWeight.Bold, color = NavyBrand)
                        Text("${formatInr(plan.priceMonthly)}/mo", fontWeight = FontWeight.Bold, color = EmeraldBrand)
                    }
                    (if (language == Language.HI) plan.featuresHi else plan.featuresEn).forEach { feat ->
                        Text("• $feat", fontSize = 12.sp, color = TextMuted)
                    }
                    if (!active) {
                        Button(
                            onClick = { confirmPlan = plan },
                            modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = NavyBrand)
                        ) { Text("Select ${plan.tier.name}") }
                    }
                }
            }
        }

        // Backup & Recovery
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(SurfaceWhite, RoundedCornerShape(18.dp))
                .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(t.backupRecovery, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = {
                        onExportBackup()?.let { json ->
                            ExportHelper.exportAndShareFile(context, "BusinessMitra_Backup.json", "application/json", json)
                        }
                    },
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = NavyBrand)
                ) { Text("Download", fontSize = 12.sp) }
                OutlinedButton(
                    onClick = { restoreLauncher.launch("application/json") },
                    modifier = Modifier.weight(1f)
                ) { Text("Restore", fontSize = 12.sp) }
            }
        }

        // Help & Support
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(SurfaceWhite, RoundedCornerShape(18.dp))
                .border(1.dp, SlateBorder, RoundedCornerShape(18.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(t.helpSupport, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
            OutlinedTextField(value = supportSubject, onValueChange = { supportSubject = it }, label = { Text("Subject") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = supportMsg, onValueChange = { supportMsg = it }, label = { Text("Message") }, modifier = Modifier.fillMaxWidth())
            Button(
                onClick = {
                    onSubmitTicket(supportSubject, supportMsg)
                    supportSubject = ""; supportMsg = ""
                },
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)
            ) { Text("Submit Request") }
        }

        // Footer Controls
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { showPrivacy = true }, modifier = Modifier.weight(1f)) { Text(t.privacyTerms, fontSize = 11.sp) }
            OutlinedButton(onClick = onOpenAdmin, modifier = Modifier.weight(1f)) { Text(t.adminPanel, fontSize = 11.sp) }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
                onClick = { showDeleteConfirm = true },
                modifier = Modifier.weight(1f)
            ) { Text(t.deleteAccount, color = CrimsonError, fontSize = 12.sp) }
            Button(
                onClick = onLogout,
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(containerColor = NavyBrand)
            ) { Text(t.logout, fontSize = 12.sp) }
        }
    }

    confirmPlan?.let { plan ->
        AlertDialog(
            onDismissRequest = { confirmPlan = null },
            title = { Text("Confirm Subscription") },
            text = { Text("Switch to ${plan.nameEn} (${formatInr(plan.priceMonthly)}/month)?") },
            confirmButton = {
                Button(onClick = { onConfirmPlanUpgrade(plan.tier); confirmPlan = null }, colors = ButtonDefaults.buttonColors(containerColor = EmeraldBrand)) {
                    Text("Confirm")
                }
            },
            dismissButton = { OutlinedButton(onClick = { confirmPlan = null }) { Text(t.cancel) } }
        )
    }

    if (showDeleteConfirm) {
        AlertDialog(
            onDismissRequest = { showDeleteConfirm = false },
            title = { Text(t.deleteAccount) },
            text = { Text("This permanently deletes your shop account, sales, stock, and khata records.") },
            confirmButton = {
                Button(onClick = { showDeleteConfirm = false; onDeleteAccount() }, colors = ButtonDefaults.buttonColors(containerColor = CrimsonError)) {
                    Text(t.deleteAccount)
                }
            },
            dismissButton = { OutlinedButton(onClick = { showDeleteConfirm = false }) { Text(t.cancel) } }
        )
    }

    if (showPrivacy) {
        AlertDialog(
            onDismissRequest = { showPrivacy = false },
            title = { Text(t.privacyTerms) },
            text = {
                Text("Business Mitra isolates each user's business ledger by account ID, verifies digital payments via trusted reference confirmation before voice alerts, and supports full JSON export and account deletion.")
            },
            confirmButton = { Button(onClick = { showPrivacy = false }) { Text(t.close) } }
        )
    }
}
