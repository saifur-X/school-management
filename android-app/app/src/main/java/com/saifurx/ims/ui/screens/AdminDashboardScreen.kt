package com.saifurx.ims.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Work
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.NoticeRecord
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.ui.components.AnimatedCounterText
import com.saifurx.ims.ui.components.ClassStrengthChartCard
import com.saifurx.ims.ui.components.FeeCollectionProgressCard
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.LiveClockPill
import com.saifurx.ims.ui.components.PersonAvatar
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.components.SlidingThemeToggle
import com.saifurx.ims.ui.components.StaggeredEntrance
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState

private enum class NavTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Rounded.Home),
    STUDENTS("Students", Icons.Rounded.People),
    ATTEND("Attend", Icons.Rounded.EventAvailable),
    FEES("Fees", Icons.Rounded.AccountBalanceWallet),
    MORE("More", Icons.Rounded.Menu)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminDashboardScreen(
    state: AppUiState,
    onSetTheme: (ThemePreference) -> Unit,
    onRefresh: () -> Unit,
    onPublishNotice: (String, String, String, () -> Unit) -> Unit,
    onDeleteNotice: (Long) -> Unit,
    onLogout: () -> Unit
) {
    val palette = LocalImsPalette.current
    val isTeacher = state.session?.role == UserRole.TEACHER

    val visibleTabs = remember(state.session) {
        buildList {
            add(NavTab.HOME)
            if (state.can("students")) add(NavTab.STUDENTS)
            if (state.can("attendance")) add(NavTab.ATTEND)
            if (state.can("erp")) add(NavTab.FEES)
            add(NavTab.MORE)
        }
    }

    var activeTab by remember { mutableStateOf(NavTab.HOME) }
    var showNoticeDialog by remember { mutableStateOf(false) }
    var showMoreSheet by remember { mutableStateOf(false) }
    var noticeToDelete by remember { mutableStateOf<NoticeRecord?>(null) }

    Scaffold(
        containerColor = palette.canvas,
        topBar = {
            Surface(
                color = palette.card,
                border = BorderStroke(0.5.dp, palette.border),
                shadowElevation = 2.dp
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        SchoolLogoAvatar(
                            logoUrl = state.school.logoUrl,
                            size = 38.dp,
                            cornerRadius = 12.dp
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = state.school.schoolName.ifBlank { "i MS" },
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                fontStyle = FontStyle.Italic,
                                fontFamily = FontFamily.Serif,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = if (isTeacher) {
                                    "${state.session?.teacher?.name.orEmpty()} · ${state.session?.teacher?.role.orEmpty()}"
                                } else {
                                    "Administrator · 100% Native"
                                },
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = palette.textSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        IconButton(onClick = onRefresh) {
                            if (state.isLoading) {
                                CircularProgressIndicator(
                                    color = palette.hotPink,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(18.dp)
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.Rounded.Refresh,
                                    contentDescription = "Refresh",
                                    tint = palette.textPrimary,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                        if (state.can("notices")) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(palette.hotPink)
                                    .clickable { showNoticeDialog = true },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Add,
                                    contentDescription = "Publish Notice",
                                    tint = Color.White,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }
                }
            }
        },
        bottomBar = {
            NativeSlidingBottomBar(
                tabs = visibleTabs,
                activeTab = activeTab,
                onSelectTab = { tab ->
                    if (tab == NavTab.MORE) {
                        showMoreSheet = true
                    } else {
                        activeTab = tab
                    }
                }
            )
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (activeTab) {
                NavTab.HOME -> DashboardHomeContent(
                    state = state,
                    isTeacher = isTeacher,
                    onSetTheme = onSetTheme,
                    onOpenNoticeDialog = { showNoticeDialog = true },
                    onRequestDeleteNotice = { noticeToDelete = it }
                )

                NavTab.STUDENTS -> StudentsDirectoryTab(state = state)

                NavTab.ATTEND -> AttendanceOverviewTab(state = state)

                NavTab.FEES -> FeesOverviewTab(state = state)

                NavTab.MORE -> DashboardHomeContent(
                    state = state,
                    isTeacher = isTeacher,
                    onSetTheme = onSetTheme,
                    onOpenNoticeDialog = { showNoticeDialog = true },
                    onRequestDeleteNotice = { noticeToDelete = it }
                )
            }
        }
    }

    if (showNoticeDialog) {
        PublishNoticeDialog(
            classes = state.activeClasses,
            isSubmitting = state.isSubmitting,
            onDismiss = { showNoticeDialog = false },
            onPublish = { title, content, target ->
                onPublishNotice(title, content, target) {
                    showNoticeDialog = false
                }
            }
        )
    }

    noticeToDelete?.let { notice ->
        AlertDialog(
            onDismissRequest = { noticeToDelete = null },
            containerColor = palette.card,
            title = {
                Text("Delete Notice?", fontWeight = FontWeight.Bold, color = palette.textPrimary)
            },
            text = {
                Text(
                    "আপনি কি \"${notice.title}\" নোটিশটি মুছে ফেলতে চান?",
                    fontSize = 13.sp,
                    color = palette.textSecondary
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteNotice(notice.id)
                        noticeToDelete = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE11D48))
                ) {
                    Text("Delete", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { noticeToDelete = null }) {
                    Text("Cancel", color = palette.textSecondary)
                }
            }
        )
    }

    if (showMoreSheet) {
        ModalBottomSheet(
            onDismissRequest = { showMoreSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = palette.card
        ) {
            MoreMenuSheetContent(
                state = state,
                isTeacher = isTeacher,
                onSetTheme = onSetTheme,
                onLogout = {
                    showMoreSheet = false
                    onLogout()
                }
            )
        }
    }
}

@Composable
private fun DashboardHomeContent(
    state: AppUiState,
    isTeacher: Boolean,
    onSetTheme: (ThemePreference) -> Unit,
    onOpenNoticeDialog: () -> Unit,
    onRequestDeleteNotice: (NoticeRecord) -> Unit
) {
    val palette = LocalImsPalette.current

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Utility row: Live Clock + White/Dark Toggle
        item {
            StaggeredEntrance(index = 0) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    LiveClockPill()
                    SlidingThemeToggle(
                        isDark = palette.isDark,
                        onSelect = onSetTheme
                    )
                }
            }
        }

        // Heading & Quick Action Row
        item {
            StaggeredEntrance(index = 1) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.Bottom) {
                        Text(
                            text = "Dashboard ",
                            fontSize = 24.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Serif,
                            color = palette.textPrimary
                        )
                        Text(
                            text = "Overview",
                            fontSize = 24.sp,
                            fontWeight = FontWeight.Bold,
                            fontStyle = FontStyle.Italic,
                            fontFamily = FontFamily.Serif,
                            color = palette.hotPink
                        )
                    }
                    if (state.can("notices")) {
                        OutlinedButton(
                            onClick = onOpenNoticeDialog,
                            shape = CircleShape,
                            border = BorderStroke(1.3.dp, palette.textPrimary),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                            modifier = Modifier.height(36.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Notifications,
                                contentDescription = null,
                                tint = palette.hotPink,
                                modifier = Modifier.size(14.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Notice",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = palette.textPrimary
                            )
                        }
                    }
                }
            }
        }

        // 2x2 Animated Stat Cards Grid
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    StaggeredEntrance(index = 2, modifier = Modifier.weight(1f)) {
                        KpiStatCard(
                            label = "STUDENTS",
                            icon = Icons.Rounded.People,
                            iconBg = palette.chipBg,
                            iconTint = palette.textPrimary
                        ) {
                            AnimatedCounterText(
                                targetValue = state.activeStudents.size.toLong(),
                                color = palette.textPrimary,
                                fontSize = 22.sp
                            )
                        }
                    }
                    StaggeredEntrance(index = 3, modifier = Modifier.weight(1f)) {
                        KpiStatCard(
                            label = if (isTeacher) "ROLE" else "STAFF",
                            icon = Icons.Rounded.Work,
                            iconBg = palette.pinkTintBg,
                            iconTint = palette.hotPink
                        ) {
                            if (isTeacher) {
                                Text(
                                    text = state.session?.teacher?.role.orEmpty().ifBlank { "Teacher" },
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontFamily = FontFamily.Serif,
                                    color = palette.textPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            } else {
                                AnimatedCounterText(
                                    targetValue = state.staffList.size.toLong(),
                                    color = palette.textPrimary,
                                    fontSize = 22.sp
                                )
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (state.can("erp")) {
                        StaggeredEntrance(index = 4, modifier = Modifier.weight(1f)) {
                            KpiStatCard(
                                label = "COLLECTED",
                                icon = Icons.Rounded.AccountBalanceWallet,
                                iconBg = palette.forestBg,
                                iconTint = Color(0xFFF6EFE2)
                            ) {
                                AnimatedCounterText(
                                    targetValue = state.totalCollectedRevenue,
                                    prefix = "₹",
                                    color = palette.emeraldText,
                                    fontSize = 18.sp
                                )
                            }
                        }
                    }
                    StaggeredEntrance(index = 5, modifier = Modifier.weight(1f)) {
                        KpiStatCard(
                            label = "NOTICES",
                            icon = Icons.Rounded.Notifications,
                            iconBg = palette.chipBg,
                            iconTint = palette.hotPink
                        ) {
                            AnimatedCounterText(
                                targetValue = state.notices.size.toLong(),
                                color = palette.textPrimary,
                                fontSize = 22.sp
                            )
                        }
                    }
                }
            }
        }

        // Native Class-wise Student Strength Bar Chart
        item {
            StaggeredEntrance(index = 6) {
                ClassStrengthChartCard(data = state.classStrengthData)
            }
        }

        // Native Fee Collection Progress Ring (Admin or ERP-permitted Teacher)
        if (state.can("erp")) {
            item {
                StaggeredEntrance(index = 7) {
                    FeeCollectionProgressCard(
                        totalCollected = state.totalCollectedRevenue,
                        totalPending = state.totalPendingDue
                    )
                }
            }
        }

        // School Notice Board Section
        item {
            StaggeredEntrance(index = 8) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    shadowElevation = 2.dp
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Notifications,
                                    contentDescription = null,
                                    tint = palette.hotPink,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = "School Notice Board",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Serif,
                                    color = palette.textPrimary
                                )
                            }
                            if (state.can("notices")) {
                                Text(
                                    text = "+ Create",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.hotPink,
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .clickable { onOpenNoticeDialog() }
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }

                        HorizontalDivider(color = palette.border)

                        if (state.notices.isEmpty()) {
                            FloatingEmptyState(
                                icon = Icons.Rounded.Notifications,
                                title = "কোনো নোটিশ এখনো পাবলিশ করা হয়নি।"
                            )
                        } else {
                            state.notices.forEach { notice ->
                                NoticeCardItem(
                                    notice = notice,
                                    canDelete = !isTeacher,
                                    onDelete = { onRequestDeleteNotice(notice) }
                                )
                            }
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(8.dp)) }
    }
}

@Composable
private fun KpiStatCard(
    label: String,
    icon: ImageVector,
    iconBg: Color,
    iconTint: Color,
    valueContent: @Composable () -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border),
        shadowElevation = 2.dp
    ) {
        Row(
            modifier = Modifier.padding(13.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(13.dp))
                    .background(iconBg),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = iconTint,
                    modifier = Modifier.size(19.dp)
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = label,
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.7.sp,
                    color = palette.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(2.dp))
                valueContent()
            }
        }
    }
}

@Composable
private fun NoticeCardItem(
    notice: NoticeRecord,
    canDelete: Boolean,
    onDelete: () -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = palette.cardAlt,
        border = BorderStroke(1.dp, palette.border)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Text(
                    text = notice.title,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = palette.textPrimary,
                    modifier = Modifier
                        .weight(1f)
                        .padding(end = 8.dp)
                )
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(palette.card)
                        .border(1.dp, palette.border, CircleShape)
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = notice.publishDate.ifBlank { "Today" },
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        color = palette.textSecondary
                    )
                }
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = notice.content,
                fontSize = 12.sp,
                lineHeight = 18.sp,
                color = palette.textSecondary
            )
            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = palette.border)
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Audience: ${notice.targetClass.ifBlank { "All" }}",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textPrimary
                )
                if (canDelete) {
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(palette.roseTintBg)
                            .clickable { onDelete() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Delete,
                            contentDescription = "Delete Notice",
                            tint = palette.roseText,
                            modifier = Modifier.size(15.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentsDirectoryTab(state: AppUiState) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    var query by remember { mutableStateOf("") }
    var selectedClass by remember { mutableStateOf("All") }

    val filtered = remember(state.activeStudents, query, selectedClass) {
        val q = query.trim().lowercase()
        state.activeStudents.filter { st ->
            val clsMatch = selectedClass == "All" || Formatters.isSameClass(st.studentClass, selectedClass)
            val qMatch = q.isBlank() ||
                st.name.lowercase().contains(q) ||
                st.rollNo.toString().contains(q) ||
                st.uniqueId.lowercase().contains(q)
            clsMatch && qMatch
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Students Directory",
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Serif,
                    color = palette.textPrimary
                )
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(palette.pinkTintBg)
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = "${filtered.size} Active",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = palette.pinkTintText
                    )
                }
            }
        }

        item {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Search name, roll, or Unique ID...", fontSize = 13.sp, color = palette.textMuted) },
                leadingIcon = { Icon(Icons.Rounded.Search, null, tint = palette.textMuted) },
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = palette.card,
                    unfocusedContainerColor = palette.card,
                    focusedBorderColor = palette.hotPink,
                    unfocusedBorderColor = palette.border,
                    focusedTextColor = palette.textPrimary,
                    unfocusedTextColor = palette.textPrimary
                ),
                modifier = Modifier.fillMaxWidth()
            )
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                (listOf("All") + state.activeClasses).forEach { cls ->
                    val selected = selectedClass == cls
                    Surface(
                        shape = CircleShape,
                        color = if (selected) palette.forestBg else palette.card,
                        border = BorderStroke(1.dp, if (selected) palette.forestBg else palette.border),
                        modifier = Modifier
                            .clip(CircleShape)
                            .clickable { selectedClass = cls }
                    ) {
                        Text(
                            text = cls,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (selected) Color(0xFFF6EFE2) else palette.textSecondary,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                        )
                    }
                }
            }
        }

        if (filtered.isEmpty()) {
            item {
                FloatingEmptyState(
                    icon = Icons.Rounded.People,
                    title = "কোনো স্টুডেন্ট পাওয়া যায়নি।",
                    subtitle = "Phase 2-e native Admission & Edit form add hobe."
                )
            }
        } else {
            items(filtered, key = { it.id }) { st ->
                StudentRowCard(
                    student = st,
                    onCall = { phoneNum ->
                        val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phoneNum"))
                        context.startActivity(intent)
                    }
                )
            }
        }
    }
}

@Composable
private fun StudentRowCard(
    student: StudentRecord,
    onCall: (String) -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border),
        shadowElevation = 1.dp
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            PersonAvatar(photoUrl = student.photoUrl, size = 46.dp)
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = student.name,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = palette.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${student.studentClass} · Roll #${student.rollNo} · ID: ${student.uniqueId.ifBlank { "N/A" }}",
                    fontSize = 11.sp,
                    color = palette.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                if (student.fatherName.isNotBlank()) {
                    Text(
                        text = "Guardian: ${student.fatherName}",
                        fontSize = 11.sp,
                        color = palette.textMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            if (student.phone.isNotBlank()) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(palette.emeraldTintBg)
                        .clickable { onCall(student.phone) },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Call,
                        contentDescription = "Call Guardian",
                        tint = palette.emeraldText,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun AttendanceOverviewTab(state: AppUiState) {
    val palette = LocalImsPalette.current
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text(
            text = "Smart Attendance",
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Serif,
            color = palette.textPrimary
        )
        FloatingEmptyState(
            icon = Icons.Rounded.EventAvailable,
            title = "Phase 2 Ready — ${state.activeStudents.size} Active Students across ${state.activeClasses.size} Classes",
            subtitle = "Next step-e ekhane native Daily Attendance marking, Bulk Present, WhatsApp Alert, ar Monthly 75% Register add hobe."
        )
    }
}

@Composable
private fun FeesOverviewTab(state: AppUiState) {
    val palette = LocalImsPalette.current
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text(
                text = "ERP Billing & Fees",
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Serif,
                color = palette.textPrimary
            )
        }
        item {
            FeeCollectionProgressCard(
                totalCollected = state.totalCollectedRevenue,
                totalPending = state.totalPendingDue
            )
        }
        item {
            FloatingEmptyState(
                icon = Icons.Rounded.AccountBalanceWallet,
                title = "${state.transactions.size} Verified Transactions Synced",
                subtitle = "Phase 3-e ekhane native Fee Collection, 12-Month Tracker, Defaulters list, ar Native PDF Receipt add hobe."
            )
        }
    }
}

@Composable
private fun NativeSlidingBottomBar(
    tabs: List<NavTab>,
    activeTab: NavTab,
    onSelectTab: (NavTab) -> Unit
) {
    val palette = LocalImsPalette.current
    val activeIdx = tabs.indexOf(activeTab).coerceAtLeast(0)

    Surface(
        color = palette.navBarBg,
        shadowElevation = 12.dp
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 8.dp, vertical = 8.dp)
                .height(54.dp)
        ) {
            val slotWidth = maxWidth / tabs.size.coerceAtLeast(1)
            val pillOffset by animateDpAsState(
                targetValue = slotWidth * activeIdx,
                animationSpec = spring(dampingRatio = 0.72f, stiffness = Spring.StiffnessMedium),
                label = "bottomBarPill"
            )

            // Gliding Active Pill
            Box(
                modifier = Modifier
                    .offset(x = pillOffset)
                    .width(slotWidth)
                    .fillMaxHeight()
                    .padding(horizontal = 3.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(palette.navPillBg)
                    .then(
                        if (palette.isDark) {
                            Modifier.border(1.dp, palette.hotPink.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
                        } else Modifier
                    )
            )

            Row(modifier = Modifier.fillMaxSize()) {
                tabs.forEach { tab ->
                    val selected = tab == activeTab
                    val iconScale by animateFloatAsState(
                        targetValue = if (selected) 1.14f else 1f,
                        animationSpec = spring(dampingRatio = 0.48f, stiffness = Spring.StiffnessMedium),
                        label = "iconBounce_${tab.name}"
                    )

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(16.dp))
                            .clickable { onSelectTab(tab) },
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = tab.icon,
                            contentDescription = tab.label,
                            tint = if (selected) palette.hotPink else palette.navInactiveText,
                            modifier = Modifier
                                .size(20.dp)
                                .graphicsLayer {
                                    scaleX = iconScale
                                    scaleY = iconScale
                                }
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = tab.label,
                            fontSize = 10.sp,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                            color = if (selected) palette.navActiveText else palette.navInactiveText,
                            maxLines = 1
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun MoreMenuSheetContent(
    state: AppUiState,
    isTeacher: Boolean,
    onSetTheme: (ThemePreference) -> Unit,
    onLogout: () -> Unit
) {
    val palette = LocalImsPalette.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 48.dp, cornerRadius = 15.dp)
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = state.school.schoolName.ifBlank { "i MS" },
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Serif,
                    color = palette.textPrimary
                )
                Text(
                    text = if (isTeacher) {
                        "${state.session?.teacher?.name} (${state.session?.teacher?.role})"
                    } else {
                        state.session?.adminEmail.orEmpty().ifBlank { "Administrator" }
                    },
                    fontSize = 12.sp,
                    color = palette.textSecondary
                )
            }
        }

        HorizontalDivider(color = palette.border)

        // School Info Summary
        if (state.school.address.isNotBlank() || state.school.phone.isNotBlank()) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = palette.cardAlt,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (state.school.address.isNotBlank()) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.LocationOn, null, tint = palette.hotPink, modifier = Modifier.size(15.dp))
                            Text(state.school.address, fontSize = 12.sp, color = palette.textPrimary)
                        }
                    }
                    if (state.school.phone.isNotBlank()) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.Call, null, tint = palette.emeraldText, modifier = Modifier.size(15.dp))
                            Text(state.school.phone, fontSize = 12.sp, fontFamily = FontFamily.Monospace, color = palette.textPrimary)
                        }
                    }
                    if (state.school.email.isNotBlank()) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.Email, null, tint = palette.hotPink, modifier = Modifier.size(15.dp))
                            Text(state.school.email, fontSize = 12.sp, color = palette.textSecondary)
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "App Theme",
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                color = palette.textPrimary
            )
            SlidingThemeToggle(isDark = palette.isDark, onSelect = onSetTheme)
        }

        Button(
            onClick = onLogout,
            shape = CircleShape,
            colors = ButtonDefaults.buttonColors(
                containerColor = palette.roseTintBg,
                contentColor = palette.roseText
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
        ) {
            Icon(Icons.AutoMirrored.Rounded.Logout, null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Logout Securely", fontWeight = FontWeight.Bold, fontSize = 13.sp)
        }

        Spacer(modifier = Modifier.height(8.dp))
    }
}

@Composable
private fun PublishNoticeDialog(
    classes: List<String>,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onPublish: (String, String, String) -> Unit
) {
    val palette = LocalImsPalette.current
    var title by remember { mutableStateOf("") }
    var content by remember { mutableStateOf("") }
    var target by remember { mutableStateOf("All") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = {
            Text(
                text = "Publish Official Notice",
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Serif,
                color = palette.textPrimary
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Notice Title *") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    (listOf("All") + classes).forEach { cls ->
                        val active = target == cls
                        Surface(
                            shape = CircleShape,
                            color = if (active) palette.forestBg else palette.chipBg,
                            modifier = Modifier
                                .clip(CircleShape)
                                .clickable { target = cls }
                        ) {
                            Text(
                                text = cls,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (active) Color(0xFFF6EFE2) else palette.textSecondary,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
                OutlinedTextField(
                    value = content,
                    onValueChange = { content = it },
                    label = { Text("Notice Content *") },
                    minLines = 3,
                    maxLines = 5,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onPublish(title, content, target) },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) {
                Text(if (isSubmitting) "Publishing..." else "Publish", color = Color.White, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = palette.textSecondary)
            }
        }
    )
}
