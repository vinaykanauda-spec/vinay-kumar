package com.businessmitra.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.businessmitra.app.i18n.stringsFor
import com.businessmitra.app.model.BusinessCategory
import com.businessmitra.app.model.Language
import com.businessmitra.app.ui.components.BmLogo
import com.businessmitra.app.ui.theme.*

@Composable
fun AuthScreen(
    language: Language,
    previewOtp: String?,
    errorMessage: String?,
    toastMessage: String?,
    onChangeLanguage: (Language) -> Unit,
    onRequestOtp: (String, String) -> Unit,
    onLoginPin: (String, String) -> Unit,
    onLoginOtp: (String, String) -> Unit,
    onRegister: (String, String, String, String, String, String, BusinessCategory) -> Unit,
    onRecover: (String, String, String) -> Unit,
    onOpenAdmin: () -> Unit,
    onClearMessages: () -> Unit
) {
    val t = stringsFor(language)
    var mode by remember { mutableStateOf("login") }
    var loginWithOtp by remember { mutableStateOf(false) }

    var mobile by remember { mutableStateOf("") }
    var pin by remember { mutableStateOf("") }
    var otp by remember { mutableStateOf("") }
    var ownerName by remember { mutableStateOf("") }
    var shopName by remember { mutableStateOf("") }
    var shopAddress by remember { mutableStateOf("") }
    var category by remember { mutableStateOf(BusinessCategory.GROCERY) }
    var catExpanded by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CanvasBg)
            .verticalScroll(rememberScrollState())
    ) {
        // Top Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(SurfaceWhite)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                BmLogo(size = 36.dp)
                Spacer(Modifier.width(10.dp))
                Text(t.appName, fontWeight = FontWeight.Bold, fontSize = 17.sp, color = NavyBrand)
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton(onClick = { onChangeLanguage(if (language == Language.EN) Language.HI else Language.EN) }) {
                    Text(if (language == Language.EN) "हिंदी" else "EN", color = NavyBrand, fontWeight = FontWeight.Bold)
                }
                TextButton(onClick = onOpenAdmin) {
                    Text(t.adminPanel, color = EmeraldBrand, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                }
            }
        }

        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            // Brand Hero Card
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(NavyBrand, RoundedCornerShape(24.dp))
                    .padding(20.dp)
            ) {
                Text(t.welcomeTitle, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Color.White)
                Spacer(Modifier.height(6.dp))
                Text(t.tagline, fontSize = 13.sp, fontWeight = FontWeight.Medium, color = EmeraldMint)
                Spacer(Modifier.height(4.dp))
                Text(t.welcomeSub, fontSize = 13.sp, color = Color(0xFFCBD5E1))
            }

            // Form Card
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SurfaceWhite, RoundedCornerShape(24.dp))
                    .border(1.dp, SlateBorder, RoundedCornerShape(24.dp))
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Segmented Mode Tabs
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFFF1F5F9), RoundedCornerShape(12.dp))
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    listOf("login" to t.loginTab, "register" to t.registerTab, "recover" to t.recoverTab).forEach { (id, label) ->
                        val active = mode == id
                        Button(
                            onClick = {
                                mode = id
                                onClearMessages()
                            },
                            modifier = Modifier.weight(1f).height(44.dp),
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (active) SurfaceWhite else Color.Transparent,
                                contentColor = if (active) NavyBrand else TextMuted
                            ),
                            elevation = ButtonDefaults.buttonElevation(0.dp)
                        ) {
                            Text(label, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                        }
                    }
                }

                if (!errorMessage.isNullOrBlank()) {
                    Text(
                        text = errorMessage,
                        color = CrimsonError,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFFFEF2F2), RoundedCornerShape(12.dp))
                            .padding(12.dp)
                    )
                }

                if (!toastMessage.isNullOrBlank()) {
                    Text(
                        text = toastMessage,
                        color = EmeraldBrandDark,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFFECFDF5), RoundedCornerShape(12.dp))
                            .padding(12.dp)
                    )
                }

                if (!previewOtp.isNullOrBlank()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFFF1F5F9), RoundedCornerShape(12.dp))
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (language == Language.HI) "सत्यापन OTP कोड:" else "Verification OTP:",
                            fontSize = 12.sp,
                            color = NavyBrand
                        )
                        Text(text = previewOtp, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = NavyBrand)
                    }
                }

                if (mode == "register") {
                    OutlinedTextField(
                        value = shopName,
                        onValueChange = { shopName = it },
                        label = { Text(t.shopName) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = ownerName,
                        onValueChange = { ownerName = it },
                        label = { Text(t.ownerName) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Box(modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(
                            onClick = { catExpanded = true },
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text("${t.businessCategory}: ${category.label}", color = NavyBrand)
                        }
                        DropdownMenu(expanded = catExpanded, onDismissRequest = { catExpanded = false }) {
                            BusinessCategory.entries.forEach { cat ->
                                DropdownMenuItem(
                                    text = { Text(cat.label) },
                                    onClick = { category = cat; catExpanded = false }
                                )
                            }
                        }
                    }
                    OutlinedTextField(
                        value = shopAddress,
                        onValueChange = { shopAddress = it },
                        label = { Text(t.shopAddress) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = mobile,
                        onValueChange = { mobile = it.filter { ch -> ch.isDigit() }.take(10) },
                        label = { Text(t.mobileNumber) },
                        prefix = { Text("+91 ") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    if (mode != "login" || loginWithOtp) {
                        OutlinedButton(
                            onClick = { onRequestOtp(mobile, mode) },
                            enabled = mobile.length == 10,
                            modifier = Modifier.height(54.dp),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text(t.sendOtp, fontSize = 12.sp, color = NavyBrand)
                        }
                    }
                }

                if (mode != "login" || loginWithOtp) {
                    OutlinedTextField(
                        value = otp,
                        onValueChange = { otp = it.filter { ch -> ch.isDigit() }.take(6) },
                        label = { Text(t.otpLabel) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                if (mode != "login" || !loginWithOtp) {
                    OutlinedTextField(
                        value = pin,
                        onValueChange = { pin = it.take(12) },
                        label = { Text(if (mode == "recover") t.newPin else t.pinLabel) },
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Button(
                    onClick = {
                        when (mode) {
                            "login" -> if (loginWithOtp) onLoginOtp(mobile, otp) else onLoginPin(mobile, pin)
                            "register" -> onRegister(mobile, otp, pin, ownerName, shopName, shopAddress, category)
                            "recover" -> onRecover(mobile, otp, pin)
                        }
                    },
                    modifier = Modifier.fillMaxWidth().height(50.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (mode == "recover") NavyBrand else EmeraldBrand
                    )
                ) {
                    Text(
                        text = when (mode) {
                            "login" -> if (loginWithOtp) t.loginWithOtp else t.loginWithPin
                            "register" -> t.createAccount
                            else -> t.resetPin
                        },
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 15.sp
                    )
                }

                if (mode == "login") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        TextButton(onClick = { loginWithOtp = !loginWithOtp; onClearMessages() }) {
                            Text(if (loginWithOtp) t.usePinInstead else t.useOtpInstead, color = EmeraldBrand, fontSize = 12.sp)
                        }
                        TextButton(onClick = { mode = "recover"; onClearMessages() }) {
                            Text(t.forgotPin, color = TextMuted, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}
