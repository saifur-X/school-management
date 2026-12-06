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
    Color(0xFF2563EB),
    Color(0xFF0F172A),
    Color(0xFF0284C7),
    Color(0xFF4F46E5),
    Color(0xFF0D9488),
    Color(0xFF3B82F6),
    Color(0xFF334155)
)

private val DarkBarColors = listOf(
    Color(0xFF3B82F6),
    Color(0xFF38BDF8),
    Color(0xFF818CF8),
    Color(0xFF2DD4BF),
    Color(0xFF60A5FA),
    Color(0xFF34D399),
    Color(0xFF94A3B8)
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
        shape = RoundedCornerShape(24.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border),
        shadowElevation = 2.dp
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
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
                        Icon(
                            imageVector = Icons.Rounded.BarChart,
                            contentDescription = null,
                            tint = palette.hotPink,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "Class-wise Strength",
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.SansSerif,
                            color = palette.textPrimary
                        )
                    }
                    Text(
                        text = "Active student distribution across classes",
                        fontSize = 11.sp,
                        color = palette.textSecondary,
                        modifier = Modifier.padding(top = 2.dp)
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(palette.pinkTintBg)
                        .border(1.dp, palette.hotPink.copy(alpha = 0.3f), CircleShape)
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

            Spacer(modifier = Modifier.height(16.dp))

            if (data.isEmpty()) {
                FloatingEmptyState(
                    icon = Icons.Rounded.BarChart,
                    title = "No active student data to visualize yet.",
                    subtitle = "Add students to view the live class-wise strength chart."
                )
            } else {
                val maxCount = max(1, data.maxOf { it.count })
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState())
                        .padding(top = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.Bottom
                ) {
                    data.forEachIndexed { idx, item ->
                        val ratio = item.count.toFloat() / maxCount.toFloat()
                        val animatedRatio by animateFloatAsState(
                            targetValue = if (animateBars) ratio else 0f,
                            animationSpec = tween(
                                durationMillis = 750,
                                delayMillis = idx * 45,
                                easing = FastOutSlowInEasing
                            ),
                            label = "barHeight_$idx"
                        )
                        val barColor = barColors[idx % barColors.size]

                        Column(
                            modifier = Modifier.width(52.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = item.count.toString(),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = palette.textPrimary
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Box(
                                modifier = Modifier
                                    .height(126.dp)
                                    .width(34.dp),
                                contentAlignment = Alignment.BottomCenter
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height((126f * animatedRatio).coerceAtLeast(8f).dp)
                                        .clip(RoundedCornerShape(topStart = 10.dp, topEnd = 10.dp))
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

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        color = palette.forestBg,
        border = BorderStroke(1.dp, palette.forestBorder),
        shadowElevation = 4.dp
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.TrendingUp,
                            contentDescription = null,
                            tint = palette.hotPink,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "Fee Collection",
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.SansSerif,
                            color = palette.forestText
                        )
                    }
                    Text(
                        text = "Collected revenue vs pending dues",
                        fontSize = 11.sp,
                        color = palette.forestText.copy(alpha = 0.72f),
                        modifier = Modifier.padding(top = 2.dp)
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(palette.hotPink)
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = "LIVE",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White
                    )
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(148.dp),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.size(136.dp)) {
                    val strokePx = 13.dp.toPx()
                    val diameter = size.minDimension - strokePx
                    val topLeft = Offset(strokePx / 2f, strokePx / 2f)

                    drawArc(
                        color = Color(0x26E2E8F0),
                        startAngle = 0f,
                        sweepAngle = 360f,
                        useCenter = false,
                        topLeft = topLeft,
                        size = Size(diameter, diameter),
                        style = Stroke(width = strokePx, cap = StrokeCap.Round)
                    )
                    drawArc(
                        brush = Brush.sweepGradient(
                            colors = listOf(Color(0xFF3B82F6), Color(0xFF10B981), Color(0xFF3B82F6))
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
                        color = Color(0xFFFFFFFF),
                        fontSize = 28.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        text = "COLLECTED",
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.2.sp,
                        color = palette.forestText.copy(alpha = 0.72f)
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))
            HorizontalDivider(color = palette.forestText.copy(alpha = 0.14f))
            Spacer(modifier = Modifier.height(12.dp))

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
                            .size(9.dp)
                            .clip(CircleShape)
                            .background(palette.hotPink)
                    )
                    Text(
                        text = "Collected Revenue",
                        fontSize = 12.sp,
                        color = palette.forestText.copy(alpha = 0.82f)
                    )
                }
                AnimatedCounterText(
                    targetValue = totalCollected,
                    prefix = "₹",
                    color = Color(0xFFFFFFFF),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.SansSerif
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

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
                            .size(9.dp)
                            .clip(CircleShape)
                            .background(palette.forestText.copy(alpha = 0.48f))
                    )
                    Text(
                        text = "Pending Arrears",
                        fontSize = 12.sp,
                        color = palette.forestText.copy(alpha = 0.82f)
                    )
                }
                AnimatedCounterText(
                    targetValue = totalPending,
                    prefix = "₹",
                    color = Color(0xFFFCA5A5),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.SansSerif
                )
            }
        }
    }
}
