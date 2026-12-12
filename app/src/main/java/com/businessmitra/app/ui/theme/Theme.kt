package com.businessmitra.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val EmeraldBrand = Color(0xFF168B68)
val EmeraldBrandDark = Color(0xFF116E52)
val EmeraldMint = Color(0xFF5CD6B0)
val NavyBrand = Color(0xFF183153)
val NavyDark = Color(0xFF10233E)
val CanvasBg = Color(0xFFF6F8F9)
val SurfaceWhite = Color(0xFFFFFFFF)
val SlateBorder = Color(0xFFE2E8F0)
val TextPrimary = Color(0xFF1E293B)
val TextMuted = Color(0xFF64748B)
val AmberWarning = Color(0xFFB45309)
val CrimsonError = Color(0xFFDC2626)

private val BusinessMitraColorScheme = lightColorScheme(
    primary = EmeraldBrand,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFD1FAE5),
    onPrimaryContainer = NavyBrand,
    secondary = NavyBrand,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFE2E8F0),
    onSecondaryContainer = NavyBrand,
    background = CanvasBg,
    onBackground = TextPrimary,
    surface = SurfaceWhite,
    onSurface = TextPrimary,
    surfaceVariant = Color(0xFFF1F5F9),
    onSurfaceVariant = TextMuted,
    outline = SlateBorder,
    error = CrimsonError,
    onError = Color.White
)

private val BusinessMitraTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 34.sp,
        color = NavyBrand
    ),
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        color = NavyBrand
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp,
        color = NavyBrand
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = TextPrimary
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp,
        lineHeight = 16.sp
    )
)

@Composable
fun BusinessMitraTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = BusinessMitraColorScheme,
        typography = BusinessMitraTypography,
        content = content
    )
}
