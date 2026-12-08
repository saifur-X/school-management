package com.saifurx.ims.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.TrendingUp
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.ClassStrengthItem
import com.saifurx.ims.ui.theme.LocalImsPalette
import kotlin.math.max
import kotlin.math.roundToInt

private val LightBarColors = listOf(
    Color(0xFF7C3AED),
    Color(0xFF9333EA),
    Color(0xFF0D9488),
    Color(0xFF7C3AED),
    Color(0xFF0284C7),
    Color(0xFF6D28D9),
    Color(0xFF059669)
)

private val DarkBarColors = listOf(
    Color(0xFF9333EA),
    Color(0xFFA855F7),
    Color(0xFF2DD4BF),
    Color(0xFFA78BFA),
    Color(0xFF38BDF8),
    Color(0xFF34D399),
    Color(0xFF93C5FD)
)

@Composable
fun ClassStrengthChartCard(
    data: List<ClassStrengthItem>,
    modifier: Modifier = Modifier
) {
    val palette = LocalImsPalette.current
    val barColors = if (palette.isDark) DarkBarColors else LightBarColors
    var animateBars by remember { mutableStateOf(false) }
    LaunchedEffect(data) { animateBars = true }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border),
        shadowElevation = 1.dp
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(RoundedCornerShape(9.dp))
                                .background(palette.pinkTintBg),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.BarChart,
                                contentDescription = null,
                                tint = palette.hotPink,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                        Text(
                            text = "Class Strength",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.SansSerif,
                            color = palette.textPrimary
                        )
                    }
                    Text(
                        text = "Active enrollment across classes",
                        fontSize = 11.sp,
                        color = palette.textSecondary,
                        modifier = Modifier.padding(top = 3.dp)
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(palette.pinkTintBg)
                        .padding(horizontal = 10.dp, vertical = 5.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        AnimatedCounterText(
                            targetValue = data.size.toLong(),
                            formatIndian = false,
                            color = palette.pinkTintText,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.SansSerif
                        )
                        Text(
                            text = " Classes",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = palette.pinkTintText
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (data.isEmpty()) {
                FloatingEmptyState(
                    icon = Icons.Rounded.BarChart,
                    title = "No active student data yet.",
                    subtitle = "Add students to view class-wise distribution."
                )
            } else {
                val maxCount = max(1, data.maxOf { it.count })
                Box(modifier = Modifier.fillMaxWidth()) {
                    // Subtle Stripe-style horizontal reference grid lines
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 24.dp, bottom = 22.dp)
                            .height(116.dp),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        repeat(4) {
                            HorizontalDivider(
                                thickness = 0.6.dp,
                                color = palette.border.copy(alpha = 0.7f)
                            )
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                            .padding(top = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.Bottom
                    ) {
                        data.forEachIndexed { idx, item ->
                            val ratio = item.count.toFloat() / maxCount.toFloat()
                            val animatedRatio by animateFloatAsState(
                                targetValue = if (animateBars) ratio else 0f,
                                animationSpec = tween(
                                    durationMillis = 700,
                                    delayMillis = idx * 40,
                                    easing = FastOutSlowInEasing
                                ),
                                label = "barHeight_$idx"
                            )
                            val barColor = barColors[idx % barColors.size]

                            Column(
                                modifier = Modifier.width(48.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    text = item.count.toString(),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.textPrimary
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Box(
                                    modifier = Modifier
                                        .height(116.dp)
                                        .width(28.dp),
                                    contentAlignment = Alignment.BottomCenter
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height((116f * animatedRatio).coerceAtLeast(8f).dp)
                                            .clip(RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp))
                                            .background(barColor)
                                    )
                                }
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = item.className.replace("Class ", "C"),
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = palette.textSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun FeeCollectionProgressCard(
    totalCollected: Long,
    totalPending: Long,
    modifier: Modifier = Modifier
) {
    val palette = LocalImsPalette.current
    val pool = totalCollected + totalPending
    val targetPct = if (pool > 0L) ((totalCollected.toDouble() / pool.toDouble()) * 100.0).roundToInt() else 100

    var started by remember { mutableStateOf(false) }
    LaunchedEffect(targetPct) { started = true }

    val sweepProgress by animateFloatAsState(
        targetValue = if (started) (targetPct / 100f).coerceIn(0f, 1f) else 0f,
        animationSpec = tween(durationMillis = 850, easing = FastOutSlowInEasing),
        label = "donutSweep"
    )

    val ringTrackColor = if (palette.isDark) Color(0xFF2B1E47) else Color(0xFFF3E8FF)

    // Clean Stripe/Zoho Light/Dark Card (no duplicate dark hero slab!)
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border),
        shadowElevation = 1.dp
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(RoundedCornerShape(9.dp))
                            .background(palette.emeraldTintBg),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.TrendingUp,
                            contentDescription = null,
                            tint = palette.emeraldText,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                    Column {
                        Text(
                            text = "Collection Analytics",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.SansSerif,
                            color = palette.textPrimary
                        )
                        Text(
                            text = "Revenue vs pending arrears",
                            fontSize = 11.sp,
                            color = palette.textSecondary
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(palette.emeraldTintBg)
                        .padding(horizontal = 9.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = "LIVE",
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = palette.emeraldText
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Box(
                    modifier = Modifier.size(116.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Canvas(modifier = Modifier.size(108.dp)) {
                        val strokePx = 11.dp.toPx()
                        val diameter = size.minDimension - strokePx
                        val topLeft = Offset(strokePx / 2f, strokePx / 2f)

                        drawArc(
                            color = ringTrackColor,
                            startAngle = 0f,
                            sweepAngle = 360f,
                            useCenter = false,
                            topLeft = topLeft,
                            size = Size(diameter, diameter),
                            style = Stroke(width = strokePx, cap = StrokeCap.Round)
                        )
                        drawArc(
                            brush = Brush.sweepGradient(
                                colors = listOf(Color(0xFF7C3AED), Color(0xFFA855F7), Color(0xFFF59E0B), Color(0xFF7C3AED))
                            ),
                            startAngle = -90f,
                            sweepAngle = 360f * sweepProgress,
                            useCenter = false,
                            topLeft = topLeft,
                            size = Size(diameter, diameter),
                            style = Stroke(width = strokePx, cap = StrokeCap.Round)
                        )
                    }

                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        AnimatedCounterText(
                            targetValue = targetPct.toLong(),
                            suffix = "%",
                            formatIndian = false,
                            color = palette.textPrimary,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = FontFamily.SansSerif
                        )
                        Text(
                            text = "PAID",
                            fontSize = 8.5.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.8.sp,
                            color = palette.textMuted
                        )
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(palette.emeraldTintBg)
                            .padding(horizontal = 12.dp, vertical = 9.dp)
                    ) {
                        Text(
                            text = "Collected Revenue",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.emeraldText
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        AnimatedCounterText(
                            targetValue = totalCollected,
                            prefix = "₹",
                            color = palette.textPrimary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = FontFamily.SansSerif
                        )
                    }

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(palette.roseTintBg)
                            .padding(horizontal = 12.dp, vertical = 9.dp)
                    ) {
                        Text(
                            text = "Pending Arrears",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.roseText
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        AnimatedCounterText(
                            targetValue = totalPending,
                            prefix = "₹",
                            color = palette.roseText,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = FontFamily.SansSerif
                        )
                    }
                }
            }
        }
    }
}
