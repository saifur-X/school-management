package com.saifurx.ims.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.NoticeRecord
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlinx.coroutines.delay
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.roundToLong

fun tnumStyle(base: TextStyle = TextStyle.Default): TextStyle =
    base.copy(fontFeatureSettings = "tnum")

@Composable
fun SyncStatusPill(
    lastSyncedAtMs: Long,
    isLoading: Boolean,
    onRefresh: () -> Unit,
    modifier: Modifier = Modifier
) {
    val palette = LocalImsPalette.current
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(lastSyncedAtMs) {
        nowMs = System.currentTimeMillis()
        while (true) {
            delay(30_000L)
            nowMs = System.currentTimeMillis()
        }
    }

    val label = remember(lastSyncedAtMs, isLoading, nowMs) {
        when {
            isLoading -> "Syncing..."
            lastSyncedAtMs <= 0L -> "Tap to sync"
            else -> {
                val secs = max(0L, (nowMs - lastSyncedAtMs) / 1000L)
                when {
                    secs < 45L -> "Synced just now"
                    secs < 3600L -> "Synced ${secs / 60L}m ago"
                    else -> "Synced ${secs / 3600L}h ago"
                }
            }
        }
    }

    Row(
        modifier = modifier
            .clip(CircleShape)
            .background(palette.cardAlt)
            .border(0.7.dp, palette.border, CircleShape)
            .clickable { onRefresh() }
            .padding(horizontal = 9.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        if (isLoading) {
            CircularProgressIndicator(
                color = palette.hotPink,
                strokeWidth = 1.6.dp,
                modifier = Modifier.size(10.dp)
            )
        } else if (lastSyncedAtMs > 0L) {
            PulseLiveDot(color = palette.emeraldText, size = 5.dp)
        } else {
            Box(
                modifier = Modifier
                    .size(6.dp)
                    .clip(CircleShape)
                    .background(palette.amberText)
            )
        }
        Text(
            text = label,
            fontSize = 10.sp,
            fontWeight = FontWeight.Medium,
            color = palette.textSecondary,
            maxLines = 1
        )
        if (!isLoading) {
            Icon(
                imageVector = Icons.Rounded.Sync,
                contentDescription = "Refresh",
                tint = palette.textMuted,
                modifier = Modifier.size(11.dp)
            )
        }
    }
}

@Composable
fun ShimmerBox(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 12.dp
) {
    val palette = LocalImsPalette.current
    val baseCol = if (palette.isDark) Color(0xFF172421) else Color(0xFFE5EAEE)
    val hiCol = if (palette.isDark) Color(0xFF21332F) else Color(0xFFF3F6F8)
    val transition = rememberInfiniteTransition(label = "shimmer")
    val x by transition.animateFloat(
        initialValue = -200f,
        targetValue = 700f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1250, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmerX"
    )
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(cornerRadius))
            .background(
                Brush.linearGradient(
                    colors = listOf(baseCol, hiCol, baseCol),
                    start = Offset(x, 0f),
                    end = Offset(x + 280f, 120f)
                )
            )
    )
}

@Composable
fun DashboardSkeletonSection() {
    val palette = LocalImsPalette.current
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(0.8.dp, palette.border),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            ShimmerBox(modifier = Modifier.fillMaxWidth(0.38f).height(14.dp), cornerRadius = 6.dp)
            ShimmerBox(modifier = Modifier.fillMaxWidth(0.65f).height(28.dp), cornerRadius = 8.dp)
            ShimmerBox(modifier = Modifier.fillMaxWidth().height(8.dp), cornerRadius = 4.dp)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ShimmerBox(modifier = Modifier.weight(1f).height(54.dp))
                ShimmerBox(modifier = Modifier.weight(1f).height(54.dp))
            }
        }
    }
}

data class TriageActionItem(
    val title: String,
    val subtitle: String,
    val badge: String,
    val icon: ImageVector,
    val tint: Color,
    val tintBg: Color,
    val onClick: () -> Unit
)

@Composable
fun ActionRequiredRail(
    items: List<TriageActionItem>,
    modifier: Modifier = Modifier
) {
    val palette = LocalImsPalette.current
    if (items.isEmpty()) return

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Action required",
                fontSize = 13.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = palette.textSecondary
            )
            Text(
                text = "${items.size} open",
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Medium,
                color = palette.textMuted,
                style = tnumStyle()
            )
        }

        Surface(
            shape = RoundedCornerShape(16.dp),
            color = palette.card,
            border = BorderStroke(0.8.dp, palette.border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column {
                items.forEachIndexed { idx, item ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { item.onClick() }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(item.tintBg),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(item.icon, null, tint = item.tint, modifier = Modifier.size(18.dp))
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = item.title,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = item.subtitle,
                                fontSize = 11.sp,
                                color = palette.textMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(item.tintBg)
                                .padding(horizontal = 8.dp, vertical = 3.dp)
                        ) {
                            Text(
                                text = item.badge,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = item.tint,
                                style = tnumStyle()
                            )
                        }
                        Icon(Icons.Rounded.ChevronRight, null, tint = palette.textMuted, modifier = Modifier.size(16.dp))
                    }
                    if (idx < items.lastIndex) {
                        HorizontalDivider(thickness = 0.7.dp, color = palette.border, modifier = Modifier.padding(horizontal = 14.dp))
                    }
                }
            }
        }
    }
}

private data class ActivityEntry(
    val title: String,
    val subtitle: String,
    val meta: String,
    val icon: ImageVector,
    val tint: Color,
    val tintBg: Color,
    val sortKey: String,
    val onClick: () -> Unit
)

@Composable
fun RecentActivityCard(
    state: AppUiState,
    onInspectStudent: (StudentRecord) -> Unit,
    onOpenUpiQueue: () -> Unit,
    onOpenNotice: (NoticeRecord) -> Unit,
    onOpenErpPaid: () -> Unit
) {
    val palette = LocalImsPalette.current
    val entries = remember(state.transactions, state.upiPayments, state.notices, state.students) {
        val list = mutableListOf<ActivityEntry>()
        if (state.can("erp")) {
            state.transactions.take(4).forEach { tx ->
                val st = state.students.firstOrNull { it.id == tx.studentId }
                list.add(
                    ActivityEntry(
                        title = "${st?.name ?: "Student"} · ${tx.feeType}",
                        subtitle = "Fee recorded${if (tx.pendingAmount > 0.0) " · Bal ₹${tx.pendingAmount.roundToLong()}" else " · Paid"}",
                        meta = "+${Formatters.formatInr(tx.effectivePaid.roundToLong())}",
                        icon = Icons.Rounded.ReceiptLong,
                        tint = palette.emeraldText,
                        tintBg = palette.emeraldTintBg,
                        sortKey = tx.createdAt,
                        onClick = { if (st != null) onInspectStudent(st) else onOpenErpPaid() }
                    )
                )
            }
            state.upiPayments.filter { it.status.equals("Pending", true) }.take(2).forEach { upi ->
                list.add(
                    ActivityEntry(
                        title = "${upi.studentName.ifBlank { "Student" }} · UPI submitted",
                        subtitle = "${upi.feeType} · UTR ${upi.utrNumber}",
                        meta = "Verify",
                        icon = Icons.Rounded.QrCode2,
                        tint = palette.amberText,
                        tintBg = palette.amberTintBg,
                        sortKey = upi.createdAt,
                        onClick = onOpenUpiQueue
                    )
                )
            }
        }
        state.notices.take(2).forEach { n ->
            list.add(
                ActivityEntry(
                    title = n.title,
                    subtitle = "Notice for ${n.targetClass.ifBlank { "All classes" }}",
                    meta = n.publishDate.take(10),
                    icon = Icons.Rounded.Notifications,
                    tint = palette.hotPink,
                    tintBg = palette.pinkTintBg,
                    sortKey = n.publishDate,
                    onClick = { onOpenNotice(n) }
                )
            )
        }
        list.sortedByDescending { it.sortKey }.take(6)
    }

    if (entries.isEmpty()) return

    Surface(
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(0.8.dp, palette.border),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Recent activity",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = FontFamily.SansSerif,
                    color = palette.textPrimary
                )
                Text(
                    text = "Tap any row",
                    fontSize = 11.sp,
                    color = palette.textMuted
                )
            }

            Column {
                entries.forEachIndexed { idx, entry ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .clickable { entry.onClick() }
                            .padding(vertical = 9.dp, horizontal = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(11.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(entry.tintBg),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(entry.icon, null, tint = entry.tint, modifier = Modifier.size(17.dp))
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = entry.title,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = entry.subtitle,
                                fontSize = 11.sp,
                                color = palette.textMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Text(
                            text = entry.meta,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = entry.tint,
                            style = tnumStyle()
                        )
                    }
                    if (idx < entries.lastIndex) {
                        HorizontalDivider(thickness = 0.6.dp, color = palette.border)
                    }
                }
            }
        }
    }
}

@Composable
fun ClassRecoveryBreakdownContent(
    state: AppUiState,
    onOpenClassStudents: (String) -> Unit,
    onOpenClassAttendance: (String) -> Unit
) {
    val palette = LocalImsPalette.current
    val rows = remember(state.activeClasses, state.activeStudents, state.transactions, state.classConfigs, state.todayMarkedClasses) {
        state.activeClasses.map { cls ->
            val sts = state.activeStudents.filter { Formatters.isSameClass(it.studentClass, cls) }
            val cfg = state.findClassConfig(cls)
            val currentMonth = Formatters.currentMonthOneBased()
            val startM = (cfg?.startMonth ?: 1).coerceIn(1, 12)
            val activeMonths = max(1, currentMonth - startM + 1)
            var expectedTotal = 0.0
            var collectedTotal = 0.0
            sts.forEach { st ->
                val aM = st.agreedMonthlyFee ?: (cfg?.tuitionFee ?: 0.0)
                val aA = st.agreedAdmissionFee ?: (cfg?.admissionFee ?: 0.0)
                expectedTotal += aM * activeMonths + aA
                collectedTotal += state.transactions.filter { it.studentId == st.id }.sumOf { it.effectivePaid }
            }
            val pct = if (expectedTotal > 0.0) ((collectedTotal / expectedTotal) * 100.0).roundToInt().coerceIn(0, 100) else 100
            val pending = max(0.0, expectedTotal - collectedTotal).roundToLong()
            val attDone = state.todayMarkedClasses.any { Formatters.isSameClass(it, cls) }
            Triple(cls, Triple(sts.size, pct, attDone), collectedTotal.roundToLong() to pending)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Class recovery breakdown",
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold,
            color = palette.textPrimary
        )
        Text(
            text = "Tap any class to inspect students or mark today's attendance.",
            fontSize = 12.sp,
            color = palette.textMuted
        )

        if (rows.isEmpty()) {
            FloatingEmptyState(icon = Icons.Rounded.AccountBalanceWallet, title = "No active classes yet")
        } else {
            rows.forEach { (cls, meta, money) ->
                val (count, pct, attDone) = meta
                val (collected, pending) = money
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = palette.cardAlt,
                    border = BorderStroke(0.8.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier
                            .clickable { onOpenClassStudents(cls) }
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(cls, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text("$count students · Collected ${Formatters.formatInr(collected)}", fontSize = 11.sp, color = palette.textSecondary, style = tnumStyle())
                            }
                            Text(
                                text = "$pct%",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (pct >= 75) palette.emeraldText else palette.hotPink,
                                style = tnumStyle()
                            )
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(5.dp)
                                .clip(CircleShape)
                                .background(palette.border)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth((pct / 100f).coerceIn(0.03f, 1f))
                                    .fillMaxHeight()
                                    .clip(CircleShape)
                                    .background(if (pct >= 75) palette.emeraldText else palette.hotPink)
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (pending > 0L) "Pending: ${Formatters.formatInr(pending)}" else "Fully settled",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium,
                                color = if (pending > 0L) palette.roseText else palette.emeraldText,
                                style = tnumStyle()
                            )
                            Row(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(if (attDone) palette.emeraldTintBg else palette.amberTintBg)
                                    .clickable { onOpenClassAttendance(cls) }
                                    .padding(horizontal = 9.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(Icons.Rounded.EventAvailable, null, tint = if (attDone) palette.emeraldText else palette.amberText, modifier = Modifier.size(12.dp))
                                Text(
                                    text = if (attDone) "Att marked" else "Mark today",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (attDone) palette.emeraldText else palette.amberText
                                )
                            }
                        }
                    }
                }
            }
        }
        Spacer(modifier = Modifier.height(10.dp))
    }
}
