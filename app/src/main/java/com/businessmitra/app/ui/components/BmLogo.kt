package com.businessmitra.app.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.businessmitra.app.ui.theme.EmeraldBrand
import com.businessmitra.app.ui.theme.EmeraldMint
import com.businessmitra.app.ui.theme.NavyBrand
import kotlinx.coroutines.delay

@Composable
fun BmLogo(
    size: Dp = 40.dp,
    lightBackground: Boolean = false
) {
    Canvas(modifier = Modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val s = w / 64f

        drawRoundRect(
            color = if (lightBackground) Color.White else NavyBrand,
            cornerRadius = CornerRadius(16f * s, 16f * s)
        )
        drawRoundRect(
            color = EmeraldBrand.copy(alpha = if (lightBackground) 0.25f else 0.45f),
            topLeft = Offset(4f * s, 4f * s),
            size = Size(56f * s, 56f * s),
            cornerRadius = CornerRadius(13f * s, 13f * s),
            style = Stroke(width = 1.5f * s)
        )

        val bColor = if (lightBackground) NavyBrand else Color.White
        val bPath = Path().apply {
            moveTo(14f * s, 45f * s)
            lineTo(14f * s, 19f * s)
            lineTo(27.5f * s, 19f * s)
            cubicTo(32.2f * s, 19f * s, 35f * s, 21.5f * s, 35f * s, 25.4f * s)
            cubicTo(35f * s, 28.2f * s, 33.4f * s, 30.3f * s, 30.8f * s, 31.2f * s)
            cubicTo(34f * s, 32f * s, 36f * s, 34.4f * s, 36f * s, 37.8f * s)
            cubicTo(36f * s, 42.3f * s, 32.7f * s, 45f * s, 27.6f * s, 45f * s)
            close()
        }
        drawPath(bPath, color = bColor)

        // M monogram in Emerald Green
        val mPath = Path().apply {
            moveTo(39f * s, 45f * s)
            lineTo(39f * s, 23.5f * s)
            lineTo(45.5f * s, 32.8f * s)
            lineTo(52f * s, 23.5f * s)
            lineTo(52f * s, 45f * s)
            lineTo(46.8f * s, 45f * s)
            lineTo(46.8f * s, 35.2f * s)
            lineTo(45.5f * s, 37.1f * s)
            lineTo(44.2f * s, 35.2f * s)
            lineTo(44.2f * s, 45f * s)
            close()
        }
        drawPath(mPath, color = EmeraldBrand)

        // Upward growth chevron
        val chevron = Path().apply {
            moveTo(41f * s, 18f * s)
            lineTo(45.5f * s, 14f * s)
            lineTo(50f * s, 18f * s)
        }
        drawPath(
            chevron,
            color = EmeraldBrand,
            style = Stroke(width = 2.6f * s, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )
    }
}

@Composable
fun SplashScreen(onFinished: () -> Unit) {
    val alpha = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        alpha.animateTo(1f, animationSpec = tween(400))
        delay(1000)
        onFinished()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(NavyBrand)
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier.alpha(alpha.value),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(24.dp))
                    .background(Color.White.copy(alpha = 0.1f))
                    .border(1.dp, Color.White.copy(alpha = 0.18f), RoundedCornerShape(24.dp))
                    .padding(14.dp)
            ) {
                BmLogo(size = 76.dp, lightBackground = true)
            }
            Spacer(modifier = Modifier.height(22.dp))
            Text(
                text = "Business Mitra",
                fontSize = 30.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "आपका कारोबार, आपका डिजिटल साथी।",
                fontSize = 16.sp,
                fontWeight = FontWeight.Medium,
                color = EmeraldMint,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Your Business, Your Digital Partner",
                fontSize = 13.sp,
                color = Color(0xFFCBD5E1),
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(30.dp))
            LinearProgressIndicator(
                modifier = Modifier
                    .width(176.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(4.dp)),
                color = EmeraldBrand,
                trackColor = Color.White.copy(alpha = 0.16f)
            )
        }
    }
}
