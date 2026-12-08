package com.saifurx.ims.ui.screens

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.AssignmentInd
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Grade
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Work
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.TrendingUp
import kotlin.math.roundToInt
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
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.ClassConfig
import com.saifurx.ims.data.ErpTransaction
import com.saifurx.ims.data.NoticeRecord
import com.saifurx.ims.data.ReceiptDocument
import com.saifurx.ims.data.ResetSelection
import com.saifurx.ims.data.SchoolSettings
import com.saifurx.ims.data.StaffRecord
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.AnimatedCounterText
import com.saifurx.ims.ui.components.ClassStrengthChartCard
import com.saifurx.ims.ui.components.FeeCollectionProgressCard
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.LiveClockPill
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.components.SlidingThemeToggle
import com.saifurx.ims.ui.components.StaggeredEntrance
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import com.saifurx.ims.viewmodel.AppViewModel
import kotlinx.coroutines.launch

private enum class AppSection(val title: String) {
    HOME("Overview"),
    STUDENTS("Students"),
    ATTENDANCE("Attendance"),
    ERP("ERP Billing"),
    MARK_ENTRY("Mark Entry"),
    ADMIT_CARDS("Exam Admit Cards"),
    ID_CARDS("PVC ID Cards"),
    ACCOUNTS_PAYROLL("Accounts & Payroll"),
    HOMEWORK_TIMETABLE("Classroom Tools"),
    STAFF("Staff & Teachers"),
    CLASS_CONFIG("Class & Fee Config"),
    PROFILE("School Profile")
}

private data class BottomTabDef(
    val section: AppSection?, // null = More drawer
    val label: String,
    val icon: ImageVector
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminDashboardScreen(
    state: AppUiState,
    vm: AppViewModel,
    onSetTheme: (ThemePreference) -> Unit,
    onToggleBiometricLock: (Boolean) -> Unit,
    onRefresh: () -> Unit,
    onPublishNotice: (String, String, String, () -> Unit) -> Unit,
    onDeleteNotice: (String) -> Unit,
    onSaveStudent: (StudentRecord, Boolean, () -> Unit) -> Unit,
    onUpdateStudentStatus: (StudentRecord, String, String, () -> Unit) -> Unit,
    onDeleteStudent: (StudentRecord) -> Unit,
    onPromoteClass: (String) -> Unit,
    onImportCsvText: (String) -> Unit,
    onLoadDailyAttendance: (String, String) -> Unit,
    onLoadMonthlyAttendance: (String, String) -> Unit,
    onSetDayType: (String, String) -> Unit,
    onMarkSingleAttendance: (String, String, String, String) -> Unit,
    onMarkBulkAttendance: (List<String>, String, String, String) -> Unit,
    onSaveFeeOverride: (String, Double, Double) -> Unit,
    onCollectPayment: (StudentRecord, List<String>, Double, Double, Double, Double, (ReceiptDocument) -> Unit) -> Unit,
    onUpdateTx: (ErpTransaction, () -> Unit) -> Unit,
    onSaveClassConfig: (ClassConfig) -> Unit,
    onSaveStaff: (StaffRecord, Map<String, Boolean>, () -> Unit) -> Unit,
    onUpdateStaffAccess: (String, Boolean, Map<String, Boolean>, () -> Unit) -> Unit,
    onDeleteStaff: (String) -> Unit,
    onLoadClassMarks: (String, String) -> Unit,
    onUpdateMark: (String, String, Int?) -> Unit,
    onSaveAllMarks: (String, String) -> Unit,
    onSaveSchoolProfile: (SchoolSettings, () -> Unit) -> Unit,
    onChangeAdminPassword: (String, () -> Unit) -> Unit,
    onSystemReset: (String, String, ResetSelection, () -> Unit) -> Unit,
    onToast: (String, Boolean) -> Unit,
    onLogout: () -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val isTeacher = state.session?.role == UserRole.TEACHER

    var activeSection by remember { mutableStateOf(AppSection.HOME) }
    var showNoticeDialog by remember { mutableStateOf(false) }
    var showMoreSheet by remember { mutableStateOf(false) }
    var noticeToDelete by remember { mutableStateOf<NoticeRecord?>(null) }

    // Pressing Android Back on any sub-tab returns smoothly to Home
    BackHandler(enabled = activeSection != AppSection.HOME) {
        activeSection = AppSection.HOME
    }

    // Redirect teacher back to Home immediately if Admin revokes access to current module
    LaunchedEffect(state.session, activeSection) {
        if (isTeacher && activeSection != AppSection.HOME) {
            val allowed = when (activeSection) {
                AppSection.HOME -> true
                AppSection.STUDENTS -> state.can("students")
                AppSection.ATTENDANCE -> state.can("attendance")
                AppSection.ERP, AppSection.ACCOUNTS_PAYROLL -> state.can("erp")
                AppSection.MARK_ENTRY -> state.can("mark_entry")
                AppSection.ADMIT_CARDS -> state.can("mark_entry") || state.can("idcard")
                AppSection.ID_CARDS -> state.can("idcard")
                AppSection.HOMEWORK_TIMETABLE -> state.can("attendance") || state.can("mark_entry")
                AppSection.STAFF -> state.can("staff")
                AppSection.CLASS_CONFIG -> state.can("class_mgmt")
                AppSection.PROFILE -> state.can("profile")
            }
            if (!allowed) activeSection = AppSection.HOME
        }
    }

    val bottomTabs = remember(state.session) {
        buildList {
            add(BottomTabDef(AppSection.HOME, "Home", Icons.Rounded.Home))
            if (state.can("students")) add(BottomTabDef(AppSection.STUDENTS, "Students", Icons.Rounded.People))
            if (state.can("attendance")) add(BottomTabDef(AppSection.ATTENDANCE, "Attend", Icons.Rounded.EventAvailable))
            if (state.can("erp")) {
                add(BottomTabDef(AppSection.ERP, "Fees", Icons.Rounded.AccountBalanceWallet))
            } else if (state.can("idcard")) {
                add(BottomTabDef(AppSection.ID_CARDS, "ID Card", Icons.Rounded.Badge))
            }
            add(BottomTabDef(null, "More", Icons.Rounded.Menu))
        }
    }

    val isMoreSubSection = bottomTabs.none { it.section == activeSection }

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
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        if (isMoreSubSection) {
                            IconButton(
                                onClick = { activeSection = AppSection.HOME },
                                modifier = Modifier.size(36.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                                    contentDescription = "Back",
                                    tint = palette.textPrimary
                                )
                            }
                        } else {
                            SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 38.dp, cornerRadius = 12.dp)
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (isMoreSubSection) activeSection.title else state.school.schoolName.ifBlank { "i MS ERP" },
                                fontSize = 15.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                fontFamily = FontFamily.SansSerif,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(6.dp)
                                        .clip(CircleShape)
                                        .background(palette.emeraldText)
                                )
                                Text(
                                    text = if (isTeacher) {
                                        "${state.session?.teacher?.name.orEmpty()} · ${state.session?.teacher?.role.orEmpty()}"
                                    } else {
                                        "Admin ERP · Live Sync"
                                    },
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = palette.textSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }

                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(palette.chipBg)
                                .clickable {
                                    onSetTheme(if (palette.isDark) ThemePreference.LIGHT else ThemePreference.DARK)
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = if (palette.isDark) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                contentDescription = "Toggle Theme",
                                tint = palette.textPrimary,
                                modifier = Modifier.size(17.dp)
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(palette.chipBg)
                                .clickable { onRefresh() },
                            contentAlignment = Alignment.Center
                        ) {
                            if (state.isLoading) {
                                CircularProgressIndicator(color = palette.hotPink, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                            } else {
                                Icon(Icons.Rounded.Refresh, "Refresh", tint = palette.textPrimary, modifier = Modifier.size(18.dp))
                            }
                        }
                        if (state.can("notices") && activeSection == AppSection.HOME) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(palette.hotPink)
                                    .clickable { showNoticeDialog = true },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Add, "Notice", tint = Color.White, modifier = Modifier.size(19.dp))
                            }
                        }
                    }
                }
            }
        },
        bottomBar = {
            NativeSlidingBottomBar(
                tabs = bottomTabs,
                activeSection = activeSection,
                isMoreActive = isMoreSubSection,
                onSelect = { tab ->
                    if (tab.section == null) showMoreSheet = true
                    else activeSection = tab.section
                }
            )
        }
    ) { innerPadding ->
        Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
            when (activeSection) {
                AppSection.HOME -> DashboardHomeContent(
                    state = state,
                    isTeacher = isTeacher,
                    onSetTheme = onSetTheme,
                    onNavigate = { sec -> activeSection = sec },
                    onOpenNoticeDialog = { showNoticeDialog = true },
                    onPrintNotice = { notice ->
                        onToast("Preparing notice PDF...", false)
                        scope.launch {
                            val msg = NativePdfEngine.generateAndPrintNotice(context, state.school, notice)
                            onToast(msg, false)
                        }
                    },
                    onRequestDeleteNotice = { noticeToDelete = it }
                )

                AppSection.STUDENTS -> StudentsScreen(
                    state = state,
                    onSaveStudent = onSaveStudent,
                    onUpdateStatus = onUpdateStudentStatus,
                    onDeleteStudent = onDeleteStudent,
                    onPromoteClass = onPromoteClass,
                    onImportCsvText = onImportCsvText,
                    onToast = onToast
                )

                AppSection.ATTENDANCE -> AttendanceScreen(
                    state = state,
                    onLoadDaily = onLoadDailyAttendance,
                    onLoadMonthly = onLoadMonthlyAttendance,
                    onSetDayType = onSetDayType,
                    onMarkSingle = onMarkSingleAttendance,
                    onMarkBulk = onMarkBulkAttendance,
                    onToast = onToast
                )

                AppSection.ERP -> ErpBillingScreen(
                    state = state,
                    onSaveFeeOverride = onSaveFeeOverride,
                    onCollectPayment = onCollectPayment,
                    onUpdateTx = onUpdateTx,
                    onApproveUpi = vm::approveUpiPayment,
                    onRejectUpi = vm::rejectUpiPayment,
                    onToast = onToast
                )

                AppSection.MARK_ENTRY -> MarkEntryScreen(
                    state = state,
                    onLoadMarks = onLoadClassMarks,
                    onUpdateMark = onUpdateMark,
                    onSaveAllMarks = onSaveAllMarks,
                    onToast = onToast
                )

                AppSection.ADMIT_CARDS -> AdmitCardScreen(
                    state = state,
                    onToast = onToast
                )

                AppSection.ID_CARDS -> IdCardScreen(
                    state = state,
                    onToast = onToast
                )

                AppSection.ACCOUNTS_PAYROLL -> AccountsPayrollScreen(
                    state = state,
                    vm = vm
                )

                AppSection.HOMEWORK_TIMETABLE -> HomeworkTimetableScreen(
                    state = state,
                    vm = vm
                )

                AppSection.STAFF -> StaffScreen(
                    state = state,
                    onSaveStaff = onSaveStaff,
                    onUpdateStaffAccess = onUpdateStaffAccess,
                    onDeleteStaff = onDeleteStaff
                )

                AppSection.CLASS_CONFIG -> ClassConfigScreen(
                    state = state,
                    onSaveConfig = onSaveClassConfig
                )

                AppSection.PROFILE -> SchoolProfileScreen(
                    state = state,
                    onToggleBiometricLock = onToggleBiometricLock,
                    onSaveProfile = onSaveSchoolProfile,
                    onChangePassword = onChangeAdminPassword,
                    onSystemReset = onSystemReset
                )
            }
        }
    }

    if (showNoticeDialog) {
        PublishNoticeDialog(
            classes = state.allKnownClasses,
            isSubmitting = state.isSubmitting,
            onDismiss = { showNoticeDialog = false },
            onPublish = { title, content, target ->
                onPublishNotice(title, content, target) { showNoticeDialog = false }
            }
        )
    }

    noticeToDelete?.let { notice ->
        AlertDialog(
            onDismissRequest = { noticeToDelete = null },
            containerColor = palette.card,
            title = { Text("Delete Notice?", fontWeight = FontWeight.Bold, color = palette.textPrimary) },
            text = { Text("Are you sure you want to delete \"${notice.title}\"?", fontSize = 13.sp, color = palette.textSecondary) },
            confirmButton = {
                Button(
                    onClick = { onDeleteNotice(notice.id); noticeToDelete = null },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE11D48))
                ) { Text("Delete", color = Color.White, fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { noticeToDelete = null }) { Text("Cancel", color = palette.textSecondary) } }
        )
    }

    if (showMoreSheet) {
        ModalBottomSheet(
            onDismissRequest = { showMoreSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = palette.card
        ) {
            MoreNavigationDrawerSheet(
                state = state,
                activeSection = activeSection,
                isTeacher = isTeacher,
                onSetTheme = onSetTheme,
                onToggleBiometricLock = onToggleBiometricLock,
                onNavigate = { sec ->
                    activeSection = sec
                    showMoreSheet = false
                },
                onLogout = {
                    showMoreSheet = false
                    onLogout()
                }
            )
        }
    }
}

private data class QuickActionChip(
    val label: String,
    val icon: ImageVector,
    val iconBg: Color,
    val iconTint: Color,
    val onClick: () -> Unit
)

@Composable
private fun DashboardHomeContent(
    state: AppUiState,
    isTeacher: Boolean,
    onSetTheme: (ThemePreference) -> Unit,
    onNavigate: (AppSection) -> Unit,
    onOpenNoticeDialog: () -> Unit,
    onPrintNotice: (NoticeRecord) -> Unit,
    onRequestDeleteNotice: (NoticeRecord) -> Unit
) {
    val palette = LocalImsPalette.current
    val pool = state.totalCollectedRevenue + state.totalPendingDue
    val collectionPct = if (pool > 0L) {
        ((state.totalCollectedRevenue.toDouble() / pool.toDouble()) * 100.0).roundToInt().coerceIn(0, 100)
    } else 100

    val quickActions = buildList {
        if (state.can("attendance")) {
            add(QuickActionChip("Scan QR", Icons.Rounded.QrCodeScanner, palette.pinkTintBg, palette.hotPink) {
                onNavigate(AppSection.ATTENDANCE)
            })
        }
        if (state.can("erp")) {
            add(QuickActionChip("Collect Fee", Icons.Rounded.AccountBalanceWallet, palette.emeraldTintBg, palette.emeraldText) {
                onNavigate(AppSection.ERP)
            })
        }
        if (state.can("students")) {
            add(QuickActionChip("Students", Icons.Rounded.People, palette.pinkTintBg, palette.pinkTintText) {
                onNavigate(AppSection.STUDENTS)
            })
        }
        if (state.can("mark_entry")) {
            add(QuickActionChip("Mark Entry", Icons.Rounded.Grade, palette.amberTintBg, palette.amberText) {
                onNavigate(AppSection.MARK_ENTRY)
            })
        }
        if (state.can("mark_entry") || state.can("idcard")) {
            add(QuickActionChip("Admit Card", Icons.Rounded.AssignmentInd, palette.pinkTintBg, palette.hotPink) {
                onNavigate(AppSection.ADMIT_CARDS)
            })
        }
        if (state.can("idcard")) {
            add(QuickActionChip("ID Cards", Icons.Rounded.Badge, palette.chipBg, palette.textPrimary) {
                onNavigate(AppSection.ID_CARDS)
            })
        }
        if (state.can("erp")) {
            add(QuickActionChip("Accounts", Icons.Rounded.AccountBalance, palette.emeraldTintBg, palette.emeraldText) {
                onNavigate(AppSection.ACCOUNTS_PAYROLL)
            })
        }
        if (state.can("notices")) {
            add(QuickActionChip("Notice", Icons.Rounded.Notifications, palette.amberTintBg, palette.amberText) {
                onOpenNoticeDialog()
            })
        }
    }.take(8)

    val heroGradient = Brush.linearGradient(
        colors = listOf(
            Color(0xFF17153B),
            Color(0xFF2E236C),
            Color(0xFF4338CA)
        )
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Clean Executive Greeting + Live Clock Row
        item {
            StaggeredEntrance(index = 0) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                        Text(
                            text = if (isTeacher) "Hi, ${state.session?.teacher?.name?.split(" ")?.firstOrNull().orEmpty().ifBlank { "Staff" }}" else "Overview",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = FontFamily.SansSerif,
                            color = palette.textPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "Real-time campus & financial summary",
                            fontSize = 11.sp,
                            color = palette.textSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    LiveClockPill()
                }
            }
        }

        // 2. Signature Stripe/RazorpayX Obsidian-to-Indigo Executive Card
        item {
            StaggeredEntrance(index = 1) {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = Color.Transparent,
                    border = BorderStroke(1.dp, Color(0x38A5B4FC)),
                    shadowElevation = 6.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(heroGradient)
                            .padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(Color(0x2EFFFFFF))
                                        .padding(horizontal = 9.dp, vertical = 3.dp)
                                ) {
                                    Text(
                                        text = if (isTeacher) "STAFF WORKSPACE" else "EXECUTIVE ERP",
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        letterSpacing = 0.9.sp,
                                        color = Color(0xFFE0E7FF)
                                    )
                                }
                            }
                            if (state.can("erp")) {
                                Row(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(Color(0x2E10B981))
                                        .border(1.dp, Color(0x6634D399), CircleShape)
                                        .padding(horizontal = 9.dp, vertical = 3.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(Icons.Rounded.TrendingUp, null, tint = Color(0xFF34D399), modifier = Modifier.size(12.dp))
                                    Text(
                                        text = "$collectionPct% Collected",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color(0xFF6EE7B7)
                                    )
                                }
                            }
                        }

                        if (state.can("erp")) {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = "Total Fee Revenue",
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = Color(0xFFC7D2FE)
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.Bottom
                                ) {
                                    AnimatedCounterText(
                                        targetValue = state.totalCollectedRevenue,
                                        prefix = "₹",
                                        color = Color.White,
                                        fontSize = 29.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontFamily = FontFamily.SansSerif
                                    )
                                    Column(horizontalAlignment = Alignment.End) {
                                        Text(
                                            text = "PENDING DUES",
                                            fontSize = 8.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            letterSpacing = 0.8.sp,
                                            color = Color(0xFFC7D2FE)
                                        )
                                        AnimatedCounterText(
                                            targetValue = state.totalPendingDue,
                                            prefix = "₹",
                                            color = Color(0xFFFCA5A5),
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = FontFamily.SansSerif
                                        )
                                    }
                                }
                                // Smooth Indigo -> Emerald Gradient Progress Bar
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(6.dp)
                                        .clip(CircleShape)
                                        .background(Color(0x2EFFFFFF))
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth((collectionPct / 100f).coerceIn(0.05f, 1f))
                                            .fillMaxHeight()
                                            .clip(CircleShape)
                                            .background(
                                                Brush.horizontalGradient(
                                                    listOf(Color(0xFF818CF8), Color(0xFF34D399))
                                                )
                                            )
                                    )
                                }
                            }
                        } else {
                            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(
                                    text = state.school.schoolName.ifBlank { "i MS Enterprise ERP" },
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color.White,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "Attendance, marks & notices synced in real time",
                                    fontSize = 11.5.sp,
                                    color = Color(0xFFC7D2FE)
                                )
                            }
                        }

                        // Frosted 3-Slot Live Telemetry Strip
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            BannerQuickStatPill(
                                label = "Students",
                                value = state.activeStudents.size.toString(),
                                highlight = false,
                                modifier = Modifier.weight(1f)
                            )
                            BannerQuickStatPill(
                                label = "Classes",
                                value = state.activeClasses.size.toString(),
                                highlight = false,
                                modifier = Modifier.weight(1f)
                            )
                            if (state.can("erp")) {
                                BannerQuickStatPill(
                                    label = "UPI Queue",
                                    value = state.pendingUpiCount.toString(),
                                    highlight = state.pendingUpiCount > 0,
                                    modifier = Modifier.weight(1f)
                                )
                            } else {
                                BannerQuickStatPill(
                                    label = "Notices",
                                    value = state.notices.size.toString(),
                                    highlight = false,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
            }
        }

        // 3. RazorpayX / Zoho One Style 4-Column Quick Actions Grid Card
        if (quickActions.isNotEmpty()) {
            item {
                StaggeredEntrance(index = 2) {
                    Surface(
                        shape = RoundedCornerShape(20.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        shadowElevation = 1.dp,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Quick Actions",
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.textPrimary
                                )
                                Text(
                                    text = "${quickActions.size} tools",
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = palette.textMuted
                                )
                            }

                            quickActions.chunked(4).forEach { rowActions ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    rowActions.forEach { act ->
                                        Column(
                                            modifier = Modifier
                                                .weight(1f)
                                                .clip(RoundedCornerShape(14.dp))
                                                .clickable { act.onClick() }
                                                .padding(vertical = 6.dp, horizontal = 2.dp),
                                            horizontalAlignment = Alignment.CenterHorizontally,
                                            verticalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(44.dp)
                                                    .clip(RoundedCornerShape(14.dp))
                                                    .background(act.iconBg),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(act.icon, null, tint = act.iconTint, modifier = Modifier.size(20.dp))
                                            }
                                            Text(
                                                text = act.label,
                                                fontSize = 10.5.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = palette.textPrimary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                    repeat(4 - rowActions.size) {
                                        Spacer(modifier = Modifier.weight(1f))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 4. Structured 2x2 SaaS KPI Metric Grid
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StaggeredEntrance(index = 3, modifier = Modifier.weight(1f)) {
                        KpiStatCard("STUDENTS", "ACTIVE", Icons.Rounded.People, palette.pinkTintBg, palette.hotPink) {
                            AnimatedCounterText(targetValue = state.activeStudents.size.toLong(), color = palette.textPrimary, fontSize = 23.sp, fontFamily = FontFamily.SansSerif)
                        }
                    }
                    StaggeredEntrance(index = 4, modifier = Modifier.weight(1f)) {
                        KpiStatCard(if (isTeacher) "ROLE" else "STAFF", if (isTeacher) "VERIFIED" else "TEAM", Icons.Rounded.Work, palette.chipBg, palette.textPrimary) {
                            if (isTeacher) {
                                Text(
                                    text = state.session?.teacher?.role.orEmpty().ifBlank { "Teacher" },
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontFamily = FontFamily.SansSerif,
                                    color = palette.textPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            } else {
                                AnimatedCounterText(targetValue = state.staffList.size.toLong(), color = palette.textPrimary, fontSize = 23.sp, fontFamily = FontFamily.SansSerif)
                            }
                        }
                    }
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (state.can("erp")) {
                        StaggeredEntrance(index = 5, modifier = Modifier.weight(1f)) {
                            KpiStatCard("DEFAULTERS", "DUE", Icons.Rounded.AccountBalanceWallet, palette.roseTintBg, palette.roseText) {
                                AnimatedCounterText(targetValue = state.pendingDuesList.size.toLong(), color = palette.roseText, fontSize = 23.sp, fontFamily = FontFamily.SansSerif)
                            }
                        }
                    }
                    StaggeredEntrance(index = 6, modifier = Modifier.weight(1f)) {
                        KpiStatCard("NOTICES", "BOARD", Icons.Rounded.Notifications, palette.amberTintBg, palette.amberText) {
                            AnimatedCounterText(targetValue = state.notices.size.toLong(), color = palette.textPrimary, fontSize = 23.sp, fontFamily = FontFamily.SansSerif)
                        }
                    }
                }
            }
        }

        // 5. Clean White/Carbon Analytics Charts
        item {
            StaggeredEntrance(index = 7) {
                ClassStrengthChartCard(data = state.classStrengthData)
            }
        }

        if (state.can("erp")) {
            item {
                StaggeredEntrance(index = 8) {
                    FeeCollectionProgressCard(
                        totalCollected = state.totalCollectedRevenue,
                        totalPending = state.totalPendingDue
                    )
                }
            }
        }

        // 6. Official Notice Board
        item {
            StaggeredEntrance(index = 8) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(20.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    shadowElevation = 1.dp
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Box(
                                    modifier = Modifier
                                        .size(30.dp)
                                        .clip(RoundedCornerShape(9.dp))
                                        .background(palette.pinkTintBg),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Rounded.Notifications, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                                }
                                Text("Official Notice Board", fontSize = 15.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                            }
                            if (state.can("notices")) {
                                Surface(
                                    shape = CircleShape,
                                    color = palette.pinkTintBg,
                                    modifier = Modifier.clip(CircleShape).clickable { onOpenNoticeDialog() }
                                ) {
                                    Text(
                                        "+ Create",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.pinkTintText,
                                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp)
                                    )
                                }
                            }
                        }

                        HorizontalDivider(color = palette.border)

                        if (state.notices.isEmpty()) {
                            FloatingEmptyState(icon = Icons.Rounded.Notifications, title = "No notices published yet.")
                        } else {
                            state.notices.forEach { notice ->
                                NoticeCardItem(
                                    notice = notice,
                                    canDelete = !isTeacher,
                                    onPrintPdf = { onPrintNotice(notice) },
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
    badge: String,
    icon: ImageVector,
    iconBg: Color,
    iconTint: Color,
    valueContent: @Composable () -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border),
        shadowElevation = 1.dp
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier.size(36.dp).clip(RoundedCornerShape(10.dp)).background(iconBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, null, tint = iconTint, modifier = Modifier.size(18.dp))
                }
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(palette.cardAlt)
                        .border(1.dp, palette.border, CircleShape)
                        .padding(horizontal = 7.dp, vertical = 2.dp)
                ) {
                    Text(badge, fontSize = 8.5.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 0.6.sp, color = palette.textMuted)
                }
            }
            Column {
                valueContent()
                Spacer(modifier = Modifier.height(2.dp))
                Text(label, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.8.sp, color = palette.textSecondary, maxLines = 1)
            }
        }
    }
}

@Composable
private fun NoticeCardItem(
    notice: NoticeRecord,
    canDelete: Boolean,
    onPrintPdf: () -> Unit,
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
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                Text(notice.title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, modifier = Modifier.weight(1f).padding(end = 8.dp))
                Box(
                    modifier = Modifier.clip(CircleShape).background(palette.card).border(1.dp, palette.border, CircleShape).padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Text(notice.publishDate.ifBlank { "Today" }, fontSize = 10.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                }
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(notice.content, fontSize = 12.sp, lineHeight = 18.sp, color = palette.textSecondary)
            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = palette.border)
            Spacer(modifier = Modifier.height(8.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Audience: ${notice.targetClass.ifBlank { "All" }}", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Row(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(palette.card)
                            .border(1.dp, palette.textPrimary, CircleShape)
                            .clickable { onPrintPdf() }
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(13.dp))
                        Text("Letterhead PDF", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                    }
                    if (canDelete) {
                        Box(
                            modifier = Modifier.size(30.dp).clip(CircleShape).background(palette.roseTintBg).clickable { onDelete() },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Rounded.Delete, "Delete Notice", tint = palette.roseText, modifier = Modifier.size(15.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun NativeSlidingBottomBar(
    tabs: List<BottomTabDef>,
    activeSection: AppSection,
    isMoreActive: Boolean,
    onSelect: (BottomTabDef) -> Unit
) {
    val palette = LocalImsPalette.current
    val activeIdx = if (isMoreActive) {
        tabs.lastIndex
    } else {
        tabs.indexOfFirst { it.section == activeSection }.coerceAtLeast(0)
    }

    Surface(
        color = palette.navBarBg,
        border = BorderStroke(1.dp, palette.border),
        shadowElevation = 8.dp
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

            Box(
                modifier = Modifier
                    .offset(x = pillOffset)
                    .width(slotWidth)
                    .fillMaxHeight()
                    .padding(horizontal = 3.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(palette.navPillBg)
                    .then(
                        if (palette.isDark) Modifier.border(1.dp, palette.hotPink.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
                        else Modifier
                    )
            )

            Row(modifier = Modifier.fillMaxSize()) {
                tabs.forEachIndexed { idx, tab ->
                    val selected = idx == activeIdx
                    val iconScale by animateFloatAsState(
                        targetValue = if (selected) 1.14f else 1f,
                        animationSpec = spring(dampingRatio = 0.48f, stiffness = Spring.StiffnessMedium),
                        label = "iconBounce_$idx"
                    )
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(16.dp))
                            .clickable { onSelect(tab) },
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = tab.icon,
                            contentDescription = tab.label,
                            tint = if (selected) palette.hotPink else palette.navInactiveText,
                            modifier = Modifier.size(20.dp).graphicsLayer { scaleX = iconScale; scaleY = iconScale }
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

private data class BentoMenuItem(
    val section: AppSection,
    val title: String,
    val subtitle: String,
    val icon: ImageVector,
    val iconBg: Color,
    val iconTint: Color,
    val badge: String
)

@Composable
private fun MoreNavigationDrawerSheet(
    state: AppUiState,
    activeSection: AppSection,
    isTeacher: Boolean,
    onSetTheme: (ThemePreference) -> Unit,
    onToggleBiometricLock: (Boolean) -> Unit,
    onNavigate: (AppSection) -> Unit,
    onLogout: () -> Unit
) {
    val palette = LocalImsPalette.current

    val academicItems = buildList {
        if (state.can("mark_entry")) {
            add(
                BentoMenuItem(
                    section = AppSection.MARK_ENTRY,
                    title = "Mark Entry",
                    subtitle = "Grades & Rank PDF",
                    icon = Icons.Rounded.Grade,
                    iconBg = palette.pinkTintBg,
                    iconTint = palette.hotPink,
                    badge = "PDF"
                )
            )
        }
        if (state.can("mark_entry") || state.can("idcard")) {
            add(
                BentoMenuItem(
                    section = AppSection.ADMIT_CARDS,
                    title = "Admit Cards",
                    subtitle = "Single & Bulk A4",
                    icon = Icons.Rounded.AssignmentInd,
                    iconBg = palette.emeraldTintBg,
                    iconTint = palette.emeraldText,
                    badge = "A4"
                )
            )
        }
        if (state.can("idcard")) {
            add(
                BentoMenuItem(
                    section = AppSection.ID_CARDS,
                    title = "PVC ID Cards",
                    subtitle = "CR80 & 9/A4 Sheet",
                    icon = Icons.Rounded.Badge,
                    iconBg = palette.amberTintBg,
                    iconTint = palette.amberText,
                    badge = "CR80"
                )
            )
        }
        if (state.can("attendance") || state.can("mark_entry")) {
            add(
                BentoMenuItem(
                    section = AppSection.HOMEWORK_TIMETABLE,
                    title = "Classroom",
                    subtitle = "Notes & Timetable",
                    icon = Icons.Rounded.Book,
                    iconBg = palette.chipBg,
                    iconTint = palette.textPrimary,
                    badge = if (state.homeworkList.isNotEmpty()) "${state.homeworkList.size} HW" else "LIVE"
                )
            )
        }
    }

    val adminItems = buildList {
        if (state.can("erp")) {
            add(
                BentoMenuItem(
                    section = AppSection.ACCOUNTS_PAYROLL,
                    title = "Accounts",
                    subtitle = "Cashbook & Payroll",
                    icon = Icons.Rounded.AccountBalance,
                    iconBg = palette.emeraldTintBg,
                    iconTint = palette.emeraldText,
                    badge = "P&L"
                )
            )
        }
        if (state.can("staff")) {
            add(
                BentoMenuItem(
                    section = AppSection.STAFF,
                    title = "Staff & Roles",
                    subtitle = "Access Control",
                    icon = Icons.Rounded.Work,
                    iconBg = palette.pinkTintBg,
                    iconTint = palette.hotPink,
                    badge = if (state.staffList.isNotEmpty()) "${state.staffList.size}" else "ROLES"
                )
            )
        }
        if (state.can("class_mgmt")) {
            add(
                BentoMenuItem(
                    section = AppSection.CLASS_CONFIG,
                    title = "Class & Fees",
                    subtitle = "Subjects & Config",
                    icon = Icons.Rounded.Settings,
                    iconBg = palette.amberTintBg,
                    iconTint = palette.amberText,
                    badge = if (state.activeClasses.isNotEmpty()) "${state.activeClasses.size} Cls" else "SETUP"
                )
            )
        }
        if (state.can("profile")) {
            add(
                BentoMenuItem(
                    section = AppSection.PROFILE,
                    title = "School Profile",
                    subtitle = "Branding & Reset",
                    icon = Icons.Rounded.Business,
                    iconBg = palette.chipBg,
                    iconTint = palette.textPrimary,
                    badge = "SETUP"
                )
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Forest Green Institutional Command Banner (30% Secondary Accent)
        StaggeredEntrance(index = 0) {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = palette.forestBg,
                border = BorderStroke(1.dp, palette.hotPink.copy(alpha = 0.45f)),
                shadowElevation = 4.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 15.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 48.dp, cornerRadius = 15.dp)
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(palette.hotPink)
                                        .padding(horizontal = 8.dp, vertical = 2.dp)
                                ) {
                                    Text(
                                        text = if (isTeacher) "STAFF" else "ADMIN",
                                        fontSize = 8.5.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        letterSpacing = 0.8.sp,
                                        color = Color.White
                                    )
                                }
                                Text(
                                    text = "COMMAND HUB",
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                    letterSpacing = 1.sp,
                                    color = Color(0xFFC7D2FE)
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = state.school.schoolName.ifBlank { "i MS" },
                                fontSize = 15.5.sp,
                                fontWeight = FontWeight.Bold,
                                
                                fontFamily = FontFamily.SansSerif,
                                color = Color.White,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                                lineHeight = 19.sp
                            )
                            Text(
                                text = if (isTeacher) {
                                    "${state.session?.teacher?.name.orEmpty()} · ${state.session?.teacher?.role.orEmpty()}"
                                } else {
                                    state.session?.adminEmail.orEmpty().ifBlank { "Administrator" }
                                },
                                fontSize = 11.sp,
                                color = Color(0xFFE0E7FF),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.padding(top = 2.dp)
                            )
                        }
                    }

                    // Compact Live Quick-Stats Strip inside Hero Banner
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 14.dp, end = 14.dp, bottom = 14.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        BannerQuickStatPill(
                            label = "Students",
                            value = state.activeStudents.size.toString(),
                            highlight = false,
                            modifier = Modifier.weight(1f)
                        )
                        BannerQuickStatPill(
                            label = "Classes",
                            value = state.activeClasses.size.toString(),
                            highlight = false,
                            modifier = Modifier.weight(1f)
                        )
                        if (state.can("erp")) {
                            BannerQuickStatPill(
                                label = "UPI Queue",
                                value = state.pendingUpiCount.toString(),
                                highlight = state.pendingUpiCount > 0,
                                modifier = Modifier.weight(1f)
                            )
                        } else {
                            BannerQuickStatPill(
                                label = "Notices",
                                value = state.notices.size.toString(),
                                highlight = false,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(2.5.dp)
                            .background(palette.hotPink)
                    )
                }
            }
        }

        // 2. Academics & Exams Bento Grid
        if (academicItems.isNotEmpty()) {
            MenuSectionLabel(title = "ACADEMICS & EXAMS")
            BentoMenuGrid(
                items = academicItems,
                activeSection = activeSection,
                startStaggerIndex = 1,
                onNavigate = onNavigate
            )
        }

        // 3. Finance & Administration Bento Grid
        if (adminItems.isNotEmpty()) {
            MenuSectionLabel(title = "FINANCE & ADMINISTRATION")
            BentoMenuGrid(
                items = adminItems,
                activeSection = activeSection,
                startStaggerIndex = 1 + academicItems.size,
                onNavigate = onNavigate
            )
        }

        // 4. Unified Preferences & Security Control Deck
        MenuSectionLabel(title = "PREFERENCES & SECURITY")
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = palette.cardAlt,
            border = BorderStroke(1.dp, palette.border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(RoundedCornerShape(11.dp))
                                .background(palette.chipBg),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Rounded.Palette, null, tint = palette.textPrimary, modifier = Modifier.size(18.dp))
                        }
                        Column {
                            Text("App Theme", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            Text("Switch light or dark look", fontSize = 10.5.sp, color = palette.textMuted)
                        }
                    }
                    SlidingThemeToggle(isDark = palette.isDark, onSelect = onSetTheme)
                }

                HorizontalDivider(color = palette.border, modifier = Modifier.padding(horizontal = 14.dp))

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(RoundedCornerShape(11.dp))
                                .background(if (state.biometricLockEnabled) palette.pinkTintBg else palette.chipBg),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                Icons.Rounded.Fingerprint,
                                null,
                                tint = if (state.biometricLockEnabled) palette.hotPink else palette.textMuted,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Column {
                            Text("Fingerprint App Lock", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            Text(
                                text = if (state.biometricLockEnabled) "Active on every launch" else "Currently turned off",
                                fontSize = 10.5.sp,
                                color = if (state.biometricLockEnabled) palette.pinkTintText else palette.textMuted
                            )
                        }
                    }
                    Switch(
                        checked = state.biometricLockEnabled,
                        onCheckedChange = onToggleBiometricLock,
                        colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = palette.hotPink)
                    )
                }
            }
        }

        // 5. Crisp Logout Action Button
        Surface(
            shape = CircleShape,
            color = palette.roseTintBg,
            border = BorderStroke(1.dp, palette.roseText.copy(alpha = 0.32f)),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .clip(CircleShape)
                .clickable { onLogout() }
        ) {
            Row(
                modifier = Modifier.fillMaxSize(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.AutoMirrored.Rounded.Logout, null, tint = palette.roseText, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Logout Securely", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = palette.roseText)
            }
        }

        Spacer(modifier = Modifier.height(8.dp))
    }
}

@Composable
private fun BannerQuickStatPill(
    label: String,
    value: String,
    highlight: Boolean,
    modifier: Modifier = Modifier
) {
    val palette = LocalImsPalette.current
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(if (highlight) palette.hotPink.copy(alpha = 0.22f) else Color(0x1FFFFFFF))
            .border(
                1.dp,
                if (highlight) palette.hotPink.copy(alpha = 0.6f) else Color(0x2EFFFFFF),
                RoundedCornerShape(12.dp)
            )
            .padding(horizontal = 10.dp, vertical = 7.dp)
    ) {
        Text(
            text = value,
            fontSize = 15.sp,
            fontWeight = FontWeight.ExtraBold,
            fontFamily = FontFamily.SansSerif,
            color = if (highlight) Color(0xFFA5B4FC) else Color.White
        )
        Text(
            text = label,
            fontSize = 9.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = Color(0xFFC7D2FE),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun MenuSectionLabel(title: String) {
    val palette = LocalImsPalette.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(palette.hotPink)
        )
        Text(
            text = title,
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 1.2.sp,
            color = palette.textSecondary
        )
        HorizontalDivider(
            color = palette.border,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun BentoMenuGrid(
    items: List<BentoMenuItem>,
    activeSection: AppSection,
    startStaggerIndex: Int,
    onNavigate: (AppSection) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        val rows = items.chunked(2)
        rows.forEachIndexed { rowIdx, pair ->
            if (pair.size == 2) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    pair.forEachIndexed { colIdx, item ->
                        StaggeredEntrance(
                            index = (startStaggerIndex + rowIdx * 2 + colIdx).coerceAtMost(8),
                            modifier = Modifier.weight(1f)
                        ) {
                            BentoMenuTile(
                                item = item,
                                selected = activeSection == item.section,
                                isWide = false,
                                onClick = { onNavigate(item.section) }
                            )
                        }
                    }
                }
            } else {
                val single = pair.first()
                StaggeredEntrance(
                    index = (startStaggerIndex + rowIdx * 2).coerceAtMost(8),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    BentoMenuTile(
                        item = single,
                        selected = activeSection == single.section,
                        isWide = true,
                        onClick = { onNavigate(single.section) }
                    )
                }
            }
        }
    }
}

@Composable
private fun BentoMenuTile(
    item: BentoMenuItem,
    selected: Boolean,
    isWide: Boolean,
    onClick: () -> Unit
) {
    val palette = LocalImsPalette.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.96f else 1f,
        animationSpec = spring(dampingRatio = 0.6f, stiffness = Spring.StiffnessMedium),
        label = "bentoScale"
    )

    Surface(
        shape = RoundedCornerShape(18.dp),
        color = if (selected) palette.forestBg else palette.cardAlt,
        border = BorderStroke(
            width = if (selected) 1.5.dp else 1.dp,
            color = if (selected) palette.hotPink else palette.border
        ),
        shadowElevation = if (selected) 4.dp else 0.dp,
        modifier = Modifier
            .fillMaxWidth()
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .clip(RoundedCornerShape(18.dp))
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick
            )
    ) {
        if (isWide) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 13.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (selected) palette.hotPink.copy(alpha = 0.22f) else item.iconBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = item.icon,
                        contentDescription = null,
                        tint = if (selected) palette.hotPink else item.iconTint,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = item.title,
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (selected) Color.White else palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = item.subtitle,
                        fontSize = 10.5.sp,
                        color = if (selected) Color(0xFFE0E7FF) else palette.textMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (selected) palette.hotPink else palette.card)
                        .border(
                            1.dp,
                            if (selected) palette.hotPink else palette.border,
                            CircleShape
                        )
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = if (selected) "OPEN" else item.badge,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (selected) Color.White else palette.textSecondary
                    )
                }
                Icon(
                    imageVector = Icons.Rounded.ChevronRight,
                    contentDescription = null,
                    tint = if (selected) palette.hotPink else palette.textMuted,
                    modifier = Modifier.size(18.dp)
                )
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(13.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Top
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (selected) palette.hotPink.copy(alpha = 0.22f) else item.iconBg),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = item.icon,
                            contentDescription = null,
                            tint = if (selected) palette.hotPink else item.iconTint,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(if (selected) palette.hotPink else palette.card)
                            .border(
                                1.dp,
                                if (selected) palette.hotPink else palette.border,
                                CircleShape
                            )
                            .padding(horizontal = 7.dp, vertical = 2.5.dp)
                    ) {
                        Text(
                            text = if (selected) "ACTIVE" else item.badge,
                            fontSize = 8.5.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = if (selected) Color.White else palette.textSecondary
                        )
                    }
                }

                Column {
                    Text(
                        text = item.title,
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (selected) Color.White else palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = item.subtitle,
                        fontSize = 10.5.sp,
                        color = if (selected) Color(0xFFE0E7FF) else palette.textMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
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
        title = { Text("Publish Official Notice", fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Notice Title *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    (listOf("All") + classes).forEach { cls ->
                        val active = target == cls
                        Surface(
                            shape = CircleShape,
                            color = if (active) palette.forestBg else palette.chipBg,
                            modifier = Modifier.clip(CircleShape).clickable { target = cls }
                        ) {
                            Text(cls, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color(0xFFF8FAFC) else palette.textSecondary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
                        }
                    }
                }
                OutlinedTextField(value = content, onValueChange = { content = it }, label = { Text("Notice Content *") }, minLines = 3, maxLines = 5, modifier = Modifier.fillMaxWidth())
            }
        },
        confirmButton = {
            Button(
                onClick = { onPublish(title, content, target) },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) { Text(if (isSubmitting) "Publishing..." else "Publish", color = Color.White, fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) } }
    )
}
