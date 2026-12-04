package com.saifurx.ims.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.MonthBadgeKind
import androidx.compose.foundation.clickable
import androidx.compose.material.icons.rounded.Print
import androidx.compose.ui.platform.LocalContext
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.AnimatedCounterText
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.PersonAvatar
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.components.SlidingThemeToggle
import com.saifurx.ims.ui.components.StaggeredEntrance
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlinx.coroutines.launch
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.roundToLong

@Composable
fun StudentPortalScreen(
    state: AppUiState,
    onSetTheme: (ThemePreference) -> Unit,
    onRefresh: () -> Unit,
    onToast: (String, Boolean) -> Unit,
    onLogout: () -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val student = state.session?.student ?: return
    val cfg = state.findClassConfig(student.studentClass)
    val aMonthly = student.agreedMonthlyFee ?: (cfg?.tuitionFee ?: 0.0)
    val aAdmission = student.agreedAdmissionFee ?: (cfg?.admissionFee ?: 0.0)
    val totalPaid = state.studentPortal.transactions.sumOf { it.effectivePaid }.roundToLong()

    val activeMonths = max(1, Formatters.currentMonthOneBased() - (cfg?.startMonth ?: 1) + 1)
    val tuitionSettled = state.studentPortal.transactions
        .filter { it.feeType == "Tuition Fee" }
        .sumOf { it.effectiveSettled }
    val admSettled = state.studentPortal.transactions
        .filter { it.feeType == "Admission Fee" }
        .sumOf { it.effectiveSettled }
    val totalDue = (max(0.0, aMonthly * activeMonths - tuitionSettled) + max(0.0, aAdmission - admSettled)).roundToLong()

    val totalDays = state.studentPortal.attendance.size
    val presentDays = state.studentPortal.attendance.count { it.status == "Present" || it.status == "Late" }
    val attPct = if (totalDays > 0) ((presentDays.toDouble() / totalDays.toDouble()) * 100.0).roundToInt() else 100

    val myNotices = state.notices.filter {
        it.targetClass.equals("All", ignoreCase = true) || Formatters.isSameClass(it.targetClass, student.studentClass)
    }
    val monthBadges = state.computeStudentMonthBadges(student)

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.canvas)
            .statusBarsPadding()
            .navigationBarsPadding(),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Top Utility Bar
        item {
            StaggeredEntrance(index = 0) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = onRefresh) {
                        Icon(Icons.Rounded.Refresh, "Refresh", tint = palette.textPrimary)
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        SlidingThemeToggle(isDark = palette.isDark, onSelect = onSetTheme)
                        OutlinedButton(
                            onClick = onLogout,
                            shape = CircleShape,
                            border = BorderStroke(1.2.dp, palette.textPrimary),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                            modifier = Modifier.height(34.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.Logout, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Logout", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        }
                    }
                }
            }
        }

        // School Header Card
        item {
            StaggeredEntrance(index = 1) {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 44.dp, cornerRadius = 14.dp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = state.school.schoolName.ifBlank { "i MS Student Portal" },
                                fontSize = 16.sp,
                                fontWeight = FontWeight.ExtraBold,
                                fontFamily = FontFamily.Serif,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = state.school.address.ifBlank { "Official Student Portal" },
                                fontSize = 11.sp,
                                color = palette.textSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }

        // Student Identity Forest Green Card
        item {
            StaggeredEntrance(index = 2) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.forestBg,
                    border = BorderStroke(1.dp, palette.forestBorder),
                    shadowElevation = 4.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        PersonAvatar(photoUrl = student.photoUrl, size = 60.dp, borderColor = palette.hotPink)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = student.name,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Serif,
                                color = Color(0xFFFFFDF8),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${student.studentClass} · Roll #${student.rollNo}",
                                fontSize = 12.sp,
                                color = Color(0xCCF6EFE2)
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Box(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(palette.hotPink)
                                    .padding(horizontal = 10.dp, vertical = 3.dp)
                            ) {
                                Text(
                                    text = "ID: ${student.uniqueId}",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = Color.White
                                )
                            }
                        }
                    }
                }
            }
        }

        // 3 Student KPI Cards
        item {
            StaggeredEntrance(index = 3) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    StudentMiniKpi(
                        title = "ATTENDANCE",
                        subtitle = "$presentDays / $totalDays days",
                        modifier = Modifier.weight(1f)
                    ) {
                        AnimatedCounterText(
                            targetValue = attPct.toLong(),
                            suffix = "%",
                            formatIndian = false,
                            color = if (attPct >= 75) palette.textPrimary else palette.pinkTintText,
                            fontSize = 20.sp
                        )
                    }
                    StudentMiniKpi(
                        title = "FEES PAID",
                        subtitle = "${state.studentPortal.transactions.size} receipts",
                        modifier = Modifier.weight(1f)
                    ) {
                        AnimatedCounterText(
                            targetValue = totalPaid,
                            prefix = "₹",
                            color = palette.emeraldText,
                            fontSize = 17.sp
                        )
                    }
                    StudentMiniKpi(
                        title = "DUES",
                        subtitle = if (totalDue == 0L) "Cleared" else "Pending",
                        modifier = Modifier.weight(1f)
                    ) {
                        AnimatedCounterText(
                            targetValue = totalDue,
                            prefix = "₹",
                            color = palette.pinkTintText,
                            fontSize = 17.sp
                        )
                    }
                }
            }
        }

        // 12-Month Fee Status Grid
        item {
            StaggeredEntrance(index = 4) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.CalendarToday, null, tint = palette.hotPink, modifier = Modifier.size(17.dp))
                            Text(
                                text = "Month-wise Fee Status",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Serif,
                                color = palette.textPrimary
                            )
                        }
                        Spacer(modifier = Modifier.height(14.dp))
                        monthBadges.chunked(4).forEach { rowItems ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 8.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                rowItems.forEach { badge ->
                                    val (bg, fg) = when (badge.kind) {
                                        MonthBadgeKind.PAID -> palette.emeraldTintBg to palette.emeraldText
                                        MonthBadgeKind.PARTIAL -> palette.amberTintBg to palette.amberText
                                        MonthBadgeKind.DUE -> palette.pinkTintBg to palette.pinkTintText
                                        MonthBadgeKind.UPCOMING -> palette.cardAlt to palette.textSecondary
                                        MonthBadgeKind.NA -> palette.chipBg to palette.textMuted
                                    }
                                    Column(
                                        modifier = Modifier
                                            .weight(1f)
                                            .clip(RoundedCornerShape(14.dp))
                                            .background(bg)
                                            .border(1.dp, fg.copy(alpha = 0.28f), RoundedCornerShape(14.dp))
                                            .padding(vertical = 10.dp, horizontal = 4.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Text(badge.shortMonth, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = fg)
                                        Spacer(modifier = Modifier.height(3.dp))
                                        Text(badge.label, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = fg)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Student Notice Board
        item {
            StaggeredEntrance(index = 5) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.Notifications, null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                            Text(
                                text = "Official Notice Board",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Serif,
                                color = palette.textPrimary
                            )
                        }
                        if (myNotices.isEmpty()) {
                            FloatingEmptyState(
                                icon = Icons.Rounded.Notifications,
                                title = "No notices published yet."
                            )
                        } else {
                            myNotices.forEach { n ->
                                Surface(
                                    shape = RoundedCornerShape(16.dp),
                                    color = palette.cardAlt,
                                    border = BorderStroke(1.dp, palette.border),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(modifier = Modifier.padding(14.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Text(n.title, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                            Text(n.publishDate, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.pinkTintText)
                                        }
                                        Spacer(modifier = Modifier.height(6.dp))
                                        Text(n.content, fontSize = 12.sp, color = palette.textSecondary, lineHeight = 18.sp)
                                        Spacer(modifier = Modifier.height(10.dp))
                                        Row(
                                            modifier = Modifier
                                                .clip(CircleShape)
                                                .background(palette.hotPink)
                                                .clickable {
                                                    onToast("Preparing notice PDF...", false)
                                                    scope.launch {
                                                        val msg = NativePdfEngine.generateAndPrintNotice(context, state.school, n)
                                                        onToast(msg, false)
                                                    }
                                                }
                                                .padding(horizontal = 12.dp, vertical = 6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                                        ) {
                                            Icon(Icons.Rounded.Print, null, tint = Color.White, modifier = Modifier.size(13.dp))
                                            Text("Download Official PDF", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Academic Results Card
        item {
            StaggeredEntrance(index = 6) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.Description, null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                            Text(
                                text = "Academic Results",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Serif,
                                color = palette.textPrimary
                            )
                        }
                        if (state.studentPortal.marksheets.isEmpty()) {
                            FloatingEmptyState(
                                icon = Icons.Rounded.Description,
                                title = "No exam results published yet."
                            )
                        } else {
                            state.studentPortal.marksheets.forEach { ms ->
                                Surface(
                                    shape = RoundedCornerShape(16.dp),
                                    color = palette.cardAlt,
                                    border = BorderStroke(1.dp, palette.border),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(modifier = Modifier.padding(14.dp)) {
                                        Text(ms.examName, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                        Spacer(modifier = Modifier.height(8.dp))
                                        ms.subjectTotals.forEachIndexed { idx, (sub, total) ->
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(vertical = 5.dp),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(sub, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
                                                Box(
                                                    modifier = Modifier
                                                        .clip(CircleShape)
                                                        .background(palette.chipBg)
                                                        .padding(horizontal = 10.dp, vertical = 3.dp)
                                                ) {
                                                    Text(total.toString(), fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                                                }
                                            }
                                            if (idx < ms.subjectTotals.lastIndex) {
                                                HorizontalDivider(color = palette.border)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentMiniKpi(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    valueContent: @Composable () -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border)
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(title, fontSize = 9.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary, maxLines = 1)
            Spacer(modifier = Modifier.height(6.dp))
            valueContent()
            Spacer(modifier = Modifier.height(2.dp))
            Text(subtitle, fontSize = 10.sp, color = palette.textMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}
