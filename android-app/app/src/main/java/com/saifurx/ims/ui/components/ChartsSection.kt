package com.saifurx.ims.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BarChart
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

@Composable
fun ClassStrengthChartCard(
    data: List<ClassStrengthItem>,
    onClassClick: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val palette = LocalImsPalette.current
    var animateBars by remember { mutableStateOf(false) }
    LaunchedEffect(data) { animateBars = true }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(0.8.dp, palette.border),
        shadowElevation = if (palette.isDark) 0.dp else 1.dp
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Class enrollment",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.SansSerif,
                        color = palette.textPrimary
                    )
                    Text(
                        text = if (onClassClick != null) "Tap any bar to open class list" else "Active students per class",
                        fontSize = 11.5.sp,
                        color = palette.textMuted,
                        modifier = Modifier.padding(top = 1.dp)
                    )
                }
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = palette.pinkTintBg,
                    border = BorderStroke(0.7.dp, palette.hotPink.copy(alpha = 0.25f))
                ) {
                    Text(
                        text = "${data.size} classes",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = palette.pinkTintText,
                        style = tnumStyle(),
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            if (data.isEmpty()) {
                FloatingEmptyState(
                    icon = Icons.Rounded.BarChart,
                    title = "No student data yet",
                    subtitle = "Enroll students to see class distribution."
                )
            } else {
                val maxCount = max(1, data.maxOf { it.count })
                val trackColor = if (palette.isDark) Color(0xFF1A2825) else Color(0xFFF1F5F9)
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
                            animationSpec = spring(
                                dampingRatio = 0.72f,
                                stiffness = Spring.StiffnessLow
                            ),
                            label = "barHeight_$idx"
                        )
                        val isTop = item.count == maxCount
                        val barBrush = if (isTop) {
                            Brush.verticalGradient(
                                colors = listOf(palette.accentGlow, palette.hotPink)
                            )
                        } else {
                            Brush.verticalGradient(
                                colors = if (palette.isDark) {
                                    listOf(Color(0xFF2B4D46), Color(0xFF1F3833))
                                } else {
                                    listOf(Color(0xFF9AC5BC), Color(0xFFBBD7D1))
                                }
                            )
                        }

                        Column(
                            modifier = Modifier
                                .width(48.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .bouncyPress(enabled = onClassClick != null, pressedScale = 0.94f) {
                                    onClassClick?.invoke(item.className)
                                }
                                .padding(vertical = 4.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = item.count.toString(),
                                fontSize = 11.5.sp,
                                fontWeight = if (isTop) FontWeight.Bold else FontWeight.Medium,
                                color = if (isTop) palette.hotPink else palette.textSecondary,
                                style = tnumStyle()
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Box(
                                modifier = Modifier
                                    .height(114.dp)
                                    .width(28.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(trackColor),
                                contentAlignment = Alignment.BottomCenter
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height((114f * animatedRatio).coerceAtLeast(8f).dp)
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(barBrush)
                                )
                            }
                            Spacer(modifier = Modifier.height(7.dp))
                            Text(
                                text = item.className.replace("Class ", "C"),
                                fontSize = 10.5.sp,
                                fontWeight = if (isTop) FontWeight.SemiBold else FontWeight.Medium,
                                color = if (isTop) palette.textPrimary else palette.textMuted,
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
    onCollectedClick: (() -> Unit)? = null,
    onPendingClick: (() -> Unit)? = null,
    onRingClick: (() -> Unit)? = null,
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

    val ringTrackColor = if (palette.isDark) Color(0xFF1F2F2C) else Color(0xFFE7EDF0)

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(0.8.dp, palette.border),
        shadowElevation = if (palette.isDark) 0.dp else 1.dp
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "Collection breakdown",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.SansSerif,
                        color = palette.textPrimary
                    )
                    Text(
                        text = "Tap figures to drill down",
                        fontSize = 11.5.sp,
                        color = palette.textMuted,
                        modifier = Modifier.padding(top = 1.dp)
                    )
                }
                if (onRingClick != null) {
                    Text(
                        text = "By class →",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = palette.hotPink,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { onRingClick() }
                            .padding(horizontal = 7.dp, vertical = 4.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(108.dp)
                        .clip(RoundedCornerShape(54.dp))
                        .bouncyPress(enabled = onRingClick != null, pressedScale = 0.95f) {
                            onRingClick?.invoke()
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Canvas(modifier = Modifier.size(100.dp)) {
                        val strokePx = 10.dp.toPx()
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
                        // Subtle outer glow arc
                        drawArc(
                            color = palette.accentGlow.copy(alpha = 0.22f),
                            startAngle = -90f,
                            sweepAngle = 360f * sweepProgress,
                            useCenter = false,
                            topLeft = topLeft,
                            size = Size(diameter, diameter),
                            style = Stroke(width = strokePx + 6.dp.toPx(), cap = StrokeCap.Round)
                        )
                        drawArc(
                            brush = Brush.sweepGradient(
                                colors = listOf(palette.hotPink, palette.accentGlow, palette.hotPink)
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
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.SansSerif
                        )
                        Text(text = "paid", fontSize = 10.sp, color = palette.textMuted)
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .bouncyPress(enabled = onCollectedClick != null, pressedScale = 0.97f) {
                                onCollectedClick?.invoke()
                            }
                            .background(palette.cardAlt)
                            .padding(horizontal = 12.dp, vertical = 9.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(modifier = Modifier.size(7.dp).clip(RoundedCornerShape(2.dp)).background(palette.hotPink))
                            Text("Collected", fontSize = 11.5.sp, color = palette.textSecondary)
                        }
                        Spacer(modifier = Modifier.height(2.dp))
                        AnimatedCounterText(
                            targetValue = totalCollected,
                            prefix = "₹",
                            color = palette.textPrimary,
                            fontSize = 16.5.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.SansSerif
                        )
                    }

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .bouncyPress(enabled = onPendingClick != null, pressedScale = 0.97f) {
                                onPendingClick?.invoke()
                            }
                            .background(palette.cardAlt)
                            .padding(horizontal = 12.dp, vertical = 9.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(modifier = Modifier.size(7.dp).clip(RoundedCornerShape(2.dp)).background(palette.roseText))
                            Text("Pending", fontSize = 11.5.sp, color = palette.textSecondary)
                        }
                        Spacer(modifier = Modifier.height(2.dp))
                        AnimatedCounterText(
                            targetValue = totalPending,
                            prefix = "₹",
                            color = palette.roseText,
                            fontSize = 16.5.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.SansSerif
                        )
                    }
                }
            }
        }
    }
}
