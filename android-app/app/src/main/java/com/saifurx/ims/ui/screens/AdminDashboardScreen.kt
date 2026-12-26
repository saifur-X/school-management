package com.saifurx.ims.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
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
import com.saifurx.ims.ui.components.PulseLiveDot
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.components.ShimmerProgressBar
import com.saifurx.ims.ui.components.SlidingThemeToggle
import com.saifurx.ims.ui.components.StaggeredEntrance
import com.saifurx.ims.ui.components.bouncyPress
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import com.saifurx.ims.viewmodel.AppViewModel
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Search
import com.saifurx.ims.ui.components.ActionRequiredRail
import com.saifurx.ims.ui.components.ClassRecoveryBreakdownContent
import com.saifurx.ims.ui.components.CommandPaletteContent
import com.saifurx.ims.ui.components.DashboardSkeletonSection
import com.saifurx.ims.ui.components.RecentActivityCard
import com.saifurx.ims.ui.components.SectionHelpCard
import com.saifurx.ims.ui.components.StaffInspectorSheetContent
import com.saifurx.ims.ui.components.StudentInspectorSheetContent
import com.saifurx.ims.ui.components.SyncStatusPill
import com.saifurx.ims.ui.components.TriageActionItem
import com.saifurx.ims.ui.components.tnumStyle
import androidx.compose.material.icons.rounded.Cake
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.Palette
import com.saifurx.ims.data.Formatters
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

private enum class AppSection(val title: String) {
    HOME("Overview"),
    STUDENTS("Students"),
    ATTENDANCE("Attendance"),
    ERP("ERP Billing"),
    MARK_ENTRY("Mark Entry"),
    ADMIT_CARDS("Exam Admit Cards"),
    ID_CARDS("PVC ID Cards"),
    TEMPLATES("Template Studio"),
    CALENDAR("Academic Calendar"),
    VISITORS("Visitor & Gate Pass"),
    LIBRARY("School Library"),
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
    var showCommandPalette by remember { mutableStateOf(false) }
    var showRecoverySheet by remember { mutableStateOf(false) }
    var inspectedStudent by remember { mutableStateOf<StudentRecord?>(null) }
    var inspectedStaff by remember { mutableStateOf<StaffRecord?>(null) }
    var noticeToDelete by remember { mutableStateOf<NoticeRecord?>(null) }

    var studentsClassFilter by remember { mutableStateOf("All") }
    var attendanceTargetClass by remember { mutableStateOf<String?>(null) }
    var erpTargetMode by remember { mutableStateOf("billing") }
    var erpTargetStudentId by remember { mutableStateOf<String?>(null) }
    var erpNavNonce by remember { mutableStateOf(0) }

    val openStudentInspector: (StudentRecord) -> Unit = { st ->
        inspectedStudent = st
        vm.loadStudentInspector(st)
    }

    val openErpWith: (String, String?) -> Unit = { mode, studentId ->
        erpTargetMode = mode
        erpTargetStudentId = studentId
        erpNavNonce += 1
        activeSection = AppSection.ERP
    }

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
                AppSection.TEMPLATES -> state.can("idcard") || state.can("mark_entry")
                AppSection.CALENDAR, AppSection.VISITORS, AppSection.LIBRARY -> true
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
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(palette.canvas)
                    .statusBarsPadding()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(11.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        if (isMoreSubSection) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(palette.card)
                                    .border(0.8.dp, palette.border, CircleShape)
                                    .clickable { activeSection = AppSection.HOME },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                                    contentDescription = "Back",
                                    tint = palette.textPrimary,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        } else {
                            SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 36.dp, cornerRadius = 11.dp)
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (isMoreSubSection) activeSection.title else state.school.schoolName.ifBlank { "i MS" },
                                fontSize = 15.sp,
                                fontWeight = FontWeight.SemiBold,
                                letterSpacing = (-0.2).sp,
                                fontFamily = FontFamily.SansSerif,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            SyncStatusPill(
                                lastSyncedAtMs = state.lastSyncedAtMs,
                                isLoading = state.isLoading,
                                onRefresh = onRefresh
                            )
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(palette.card)
                                .border(0.8.dp, palette.border, CircleShape)
                                .clickable { showCommandPalette = true },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Search,
                                contentDescription = "Search & commands",
                                tint = palette.hotPink,
                                modifier = Modifier.size(17.dp)
                            )
                        }
                        val topThemeRot by animateFloatAsState(
                            targetValue = if (palette.isDark) 360f else 0f,
                            animationSpec = spring(dampingRatio = 0.72f, stiffness = Spring.StiffnessLow),
                            label = "topThemeRot"
                        )
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(palette.card)
                                .border(0.8.dp, palette.border, CircleShape)
                                .bouncyPress(pressedScale = 0.9f) {
                                    onSetTheme(if (palette.isDark) ThemePreference.LIGHT else ThemePreference.DARK)
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = if (palette.isDark) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                contentDescription = "Switch Theme",
                                tint = palette.textSecondary,
                                modifier = Modifier
                                    .size(16.dp)
                                    .graphicsLayer { rotationZ = topThemeRot }
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(palette.card)
                                .border(0.8.dp, palette.border, CircleShape)
                                .bouncyPress(pressedScale = 0.9f) { onRefresh() },
                            contentAlignment = Alignment.Center
                        ) {
                            if (state.isLoading) {
                                CircularProgressIndicator(
                                    color = palette.hotPink,
                                    strokeWidth = 1.8.dp,
                                    modifier = Modifier.size(15.dp)
                                )
                            } else {
                                Icon(
                                    Icons.Rounded.Refresh,
                                    "Refresh",
                                    tint = palette.textSecondary,
                                    modifier = Modifier.size(17.dp)
                                )
                            }
                        }
                    }
                }
                HorizontalDivider(thickness = 0.7.dp, color = palette.border)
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
            AnimatedContent(
                targetState = activeSection,
                transitionSpec = {
                    (fadeIn(tween(240, easing = FastOutSlowInEasing)) +
                        slideInVertically(tween(240, easing = FastOutSlowInEasing)) { it / 32 })
                        .togetherWith(
                            fadeOut(tween(150, easing = FastOutSlowInEasing)) +
                                slideOutVertically(tween(150, easing = FastOutSlowInEasing)) { -it / 48 }
                        )
                },
                label = "adminSectionSwitch"
            ) { section ->
                when (section) {
                AppSection.HOME -> DashboardHomeContent(
                    state = state,
                    isTeacher = isTeacher,
                    onSetTheme = onSetTheme,
                    onNavigate = { sec -> activeSection = sec },
                    onOpenNoticeDialog = { showNoticeDialog = true },
                    onOpenCommandPalette = { showCommandPalette = true },
                    onOpenRecoverySheet = { showRecoverySheet = true },
                    onOpenClassStudents = { cls ->
                        studentsClassFilter = cls
                        activeSection = AppSection.STUDENTS
                    },
                    onOpenClassAttendance = { cls ->
                        attendanceTargetClass = cls
                        activeSection = AppSection.ATTENDANCE
                    },
                    onOpenErpMode = { mode -> openErpWith(mode, null) },
                    onInspectStudent = openStudentInspector,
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
                    initialClassFilter = studentsClassFilter,
                    onInspectStudent = openStudentInspector,
                    onSaveStudent = onSaveStudent,
                    onUpdateStatus = onUpdateStudentStatus,
                    onDeleteStudent = onDeleteStudent,
                    onPromoteClass = onPromoteClass,
                    onImportCsvText = onImportCsvText,
                    onToast = onToast
                )

                AppSection.ATTENDANCE -> AttendanceScreen(
                    state = state,
                    initialClass = attendanceTargetClass,
                    onInspectStudent = openStudentInspector,
                    onLoadDaily = onLoadDailyAttendance,
                    onLoadMonthly = onLoadMonthlyAttendance,
                    onSetDayType = onSetDayType,
                    onMarkSingle = onMarkSingleAttendance,
                    onMarkBulk = onMarkBulkAttendance,
                    onToast = onToast
                )

                AppSection.ERP -> ErpBillingScreen(
                    state = state,
                    initialMode = erpTargetMode,
                    initialStudentId = erpTargetStudentId,
                    navNonce = erpNavNonce,
                    onInspectStudent = openStudentInspector,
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

                AppSection.TEMPLATES -> TemplateStudioScreen(
                    state = state,
                    vm = vm
                )

                AppSection.CALENDAR -> AcademicCalendarScreen(
                    state = state,
                    vm = vm
                )

                AppSection.VISITORS -> VisitorGatePassScreen(
                    state = state,
                    vm = vm
                )

                AppSection.LIBRARY -> LibraryManagerScreen(
                    state = state,
                    vm = vm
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
                    onInspectStaff = { inspectedStaff = it },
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

    if (showCommandPalette) {
        ModalBottomSheet(
            onDismissRequest = { showCommandPalette = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = palette.card
        ) {
            CommandPaletteContent(
                state = state,
                onDismiss = { showCommandPalette = false },
                onInspectStudent = openStudentInspector,
                onInspectStaff = { inspectedStaff = it },
                onOpenNotice = { notice ->
                    onToast("Preparing notice PDF...", false)
                    scope.launch { onToast(NativePdfEngine.generateAndPrintNotice(context, state.school, notice), false) }
                },
                onOpenUpiQueue = { openErpWith("upi", null) },
                onJumpSection = { key ->
                    when (key) {
                        "STUDENTS" -> { studentsClassFilter = "All"; activeSection = AppSection.STUDENTS }
                        "ATTENDANCE" -> activeSection = AppSection.ATTENDANCE
                        "ERP" -> openErpWith("billing", null)
                        "ERP_DEFAULTERS" -> openErpWith("defaulters", null)
                        "MARK_ENTRY" -> activeSection = AppSection.MARK_ENTRY
                        "ADMIT_CARDS" -> activeSection = AppSection.ADMIT_CARDS
                        "ID_CARDS" -> activeSection = AppSection.ID_CARDS
                        "ACCOUNTS_PAYROLL" -> activeSection = AppSection.ACCOUNTS_PAYROLL
                        "HOMEWORK_TIMETABLE" -> activeSection = AppSection.HOMEWORK_TIMETABLE
                        "CLASS_CONFIG" -> activeSection = AppSection.CLASS_CONFIG
                        "PROFILE" -> activeSection = AppSection.PROFILE
                    }
                },
                onOpenNewNotice = { showNoticeDialog = true },
                onSetTheme = onSetTheme,
                onRefresh = onRefresh
            )
        }
    }

    if (showRecoverySheet) {
        ModalBottomSheet(
            onDismissRequest = { showRecoverySheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = palette.card
        ) {
            ClassRecoveryBreakdownContent(
                state = state,
                onOpenClassStudents = { cls ->
                    showRecoverySheet = false
                    studentsClassFilter = cls
                    activeSection = AppSection.STUDENTS
                },
                onOpenClassAttendance = { cls ->
                    showRecoverySheet = false
                    attendanceTargetClass = cls
                    activeSection = AppSection.ATTENDANCE
                }
            )
        }
    }

    inspectedStudent?.let { st ->
        ModalBottomSheet(
            onDismissRequest = {
                inspectedStudent = null
                vm.clearStudentInspector()
            },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = palette.card
        ) {
            StudentInspectorSheetContent(
                student = st,
                state = state,
                onDismiss = {
                    inspectedStudent = null
                    vm.clearStudentInspector()
                },
                onMarkTodayAttendance = { s, status -> vm.markStudentAttendanceFromInspector(s, status) },
                onJumpCollectFee = { s -> openErpWith("billing", s.id) },
                onOpenStudentsEdit = {
                    studentsClassFilter = sClassFallback(st.studentClass)
                    activeSection = AppSection.STUDENTS
                },
                onToast = onToast
            )
        }
    }

    inspectedStaff?.let { stf ->
        ModalBottomSheet(
            onDismissRequest = { inspectedStaff = null },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = palette.card
        ) {
            StaffInspectorSheetContent(
                staff = stf,
                isAdmin = !isTeacher,
                onDismiss = { inspectedStaff = null },
                onOpenStaffScreen = { activeSection = AppSection.STAFF },
                onOpenPayroll = { activeSection = AppSection.ACCOUNTS_PAYROLL }
            )
        }
    }
}


private data class QuickActionChip(
    val label: String,
    val icon: ImageVector,
    val onClick: () -> Unit
)

private fun sClassFallback(cls: String): String = cls.ifBlank { "All" }

@Composable
private fun DashboardHomeContent(
    state: AppUiState,
    isTeacher: Boolean,
    onSetTheme: (ThemePreference) -> Unit,
    onNavigate: (AppSection) -> Unit,
    onOpenNoticeDialog: () -> Unit,
    onOpenCommandPalette: () -> Unit,
    onOpenRecoverySheet: () -> Unit,
    onOpenClassStudents: (String) -> Unit,
    onOpenClassAttendance: (String) -> Unit,
    onOpenErpMode: (String) -> Unit,
    onInspectStudent: (StudentRecord) -> Unit,
    onPrintNotice: (NoticeRecord) -> Unit,
    onRequestDeleteNotice: (NoticeRecord) -> Unit
) {
    val palette = LocalImsPalette.current
    val pool = state.totalCollectedRevenue + state.totalPendingDue
    val collectionPct = if (pool > 0L) {
        ((state.totalCollectedRevenue.toDouble() / pool.toDouble()) * 100.0).roundToInt().coerceIn(0, 100)
    } else 100

    val todayLabel = remember {
        SimpleDateFormat("EEE, d MMM", Locale.ENGLISH).format(Date())
    }
    val greeting = remember {
        when (Calendar.getInstance().get(Calendar.HOUR_OF_DAY)) {
            in 4..11 -> "Good morning"
            in 12..16 -> "Good afternoon"
            else -> "Good evening"
        }
    }
    val heroAmbient = rememberInfiniteTransition(label = "heroOrb")
    val heroOrbScale by heroAmbient.animateFloat(
        initialValue = 0.92f,
        targetValue = 1.1f,
        animationSpec = infiniteRepeatable(
            animation = tween(3600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "heroOrbScale"
    )

    val quickActions = buildList {
        if (state.can("attendance")) add(QuickActionChip("Scan QR", Icons.Rounded.QrCodeScanner) { onNavigate(AppSection.ATTENDANCE) })
        if (state.can("erp")) add(QuickActionChip("Collect Fee", Icons.Rounded.AccountBalanceWallet) { onNavigate(AppSection.ERP) })
        if (state.can("students")) add(QuickActionChip("Students", Icons.Rounded.People) { onNavigate(AppSection.STUDENTS) })
        if (state.can("mark_entry")) add(QuickActionChip("Marks", Icons.Rounded.Grade) { onNavigate(AppSection.MARK_ENTRY) })
        if (state.can("mark_entry") || state.can("idcard")) add(QuickActionChip("Admit Card", Icons.Rounded.AssignmentInd) { onNavigate(AppSection.ADMIT_CARDS) })
        if (state.can("idcard")) add(QuickActionChip("ID Cards", Icons.Rounded.Badge) { onNavigate(AppSection.ID_CARDS) })
        if (state.can("erp")) add(QuickActionChip("Accounts", Icons.Rounded.AccountBalance) { onNavigate(AppSection.ACCOUNTS_PAYROLL) })
        if (state.can("notices")) add(QuickActionChip("Notice", Icons.Rounded.Notifications) { onOpenNoticeDialog() })
    }.take(8)

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        // 1. Calm Time-Aware Greeting + Command Search Bar
        item {
            StaggeredEntrance(index = 0) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Bottom
                ) {
                    Column {
                        Text(
                            text = if (isTeacher) {
                                "$greeting, ${state.session?.teacher?.name?.split(" ")?.firstOrNull().orEmpty().ifBlank { "there" }}"
                            } else {
                                greeting
                            },
                            fontSize = 23.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = (-0.5).sp,
                            fontFamily = FontFamily.SansSerif,
                            color = palette.textPrimary
                        )
                        Text(
                            text = if (isTeacher) "Ready for today's classes" else "Institution command overview",
                            fontSize = 12.sp,
                            color = palette.textMuted
                        )
                    }
                    Surface(
                        shape = CircleShape,
                        color = palette.card,
                        border = BorderStroke(0.7.dp, palette.border)
                    ) {
                        Text(
                            text = todayLabel,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = palette.textSecondary,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
                Surface(
                    shape = RoundedCornerShape(13.dp),
                    color = palette.card,
                    border = BorderStroke(0.8.dp, palette.border),
                    modifier = Modifier
                        .fillMaxWidth()
                        .bouncyPress(pressedScale = 0.985f) { onOpenCommandPalette() }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(9.dp)
                    ) {
                        Icon(Icons.Rounded.Search, null, tint = palette.hotPink, modifier = Modifier.size(17.dp))
                        Text(
                            text = "Search student, roll, ID, UTR, or jump...",
                            fontSize = 12.5.sp,
                            color = palette.textMuted,
                            modifier = Modifier.weight(1f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(palette.cardAlt)
                                .border(0.6.dp, palette.border, RoundedCornerShape(6.dp))
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Text("⌘K", fontSize = 9.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
                        }
                    }
                }
            }
        }

        item {
            SectionHelpCard("dashboard")
        }

        // Upcoming Student Birthdays (Next 14 Days)
        item {
            val upcomingBirthdays = remember(state.activeStudents) {
                val todayCal = Calendar.getInstance()
                val curYear = todayCal.get(Calendar.YEAR)
                val todayStart = Calendar.getInstance().apply {
                    set(curYear, todayCal.get(Calendar.MONTH), todayCal.get(Calendar.DAY_OF_MONTH), 0, 0, 0)
                    set(Calendar.MILLISECOND, 0)
                }.timeInMillis
                state.activeStudents.mapNotNull { st ->
                    val parts = st.dob.trim().split("-")
                    if (parts.size < 3) return@mapNotNull null
                    val mo = (parts[1].toIntOrNull() ?: return@mapNotNull null) - 1
                    val dy = parts[2].take(2).toIntOrNull() ?: return@mapNotNull null
                    val nextCal = Calendar.getInstance().apply {
                        set(curYear, mo, dy, 0, 0, 0)
                        set(Calendar.MILLISECOND, 0)
                    }
                    if (nextCal.timeInMillis < todayStart) nextCal.set(Calendar.YEAR, curYear + 1)
                    val diffDays = ((nextCal.timeInMillis - todayStart) / 86_400_000L).toInt()
                    if (diffDays in 0..14) Triple(st, diffDays, "${parts[2].take(2)}/${parts[1]}") else null
                }.sortedBy { it.second }.take(6)
            }
            if (upcomingBirthdays.isNotEmpty()) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                            Icon(Icons.Rounded.Cake, contentDescription = null, tint = Color(0xFFD97706), modifier = Modifier.size(17.dp))
                            Text("Upcoming Birthdays (Next 14 Days)", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            upcomingBirthdays.forEach { (st, days, md) ->
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = palette.amberTintBg,
                                    modifier = Modifier.clip(RoundedCornerShape(12.dp)).clickable { onInspectStudent(st) }
                                ) {
                                    Column(modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)) {
                                        Text(st.name, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, maxLines = 1)
                                        Text(
                                            "${st.studentClass} · ${if (days == 0) "Today!" else "in ${days}d ($md)"}",
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = palette.amberText
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2. Architectural Deep Pine Gradient Hero Balance Card
        item {
            StaggeredEntrance(index = 1) {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = palette.forestBg,
                    border = BorderStroke(1.dp, Color(0xFF2DD4BF).copy(alpha = 0.24f)),
                    shadowElevation = if (palette.isDark) 0.dp else 8.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(
                                Brush.linearGradient(
                                    colors = listOf(palette.forestBg, palette.forestBgEnd)
                                )
                            )
                    ) {
                        // Subtle Breathing Teal Radial Glow Orb
                        Box(
                            modifier = Modifier
                                .size(210.dp)
                                .align(Alignment.TopEnd)
                                .offset(x = 70.dp, y = (-72).dp)
                                .graphicsLayer {
                                    scaleX = heroOrbScale
                                    scaleY = heroOrbScale
                                }
                                .clip(CircleShape)
                                .background(
                                    Brush.radialGradient(
                                        colors = listOf(
                                            Color(0xFF2DD4BF).copy(alpha = 0.24f),
                                            Color.Transparent
                                        )
                                    )
                                )
                        )

                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(20.dp),
                            verticalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            if (state.can("erp")) {
                                Column(verticalArrangement = Arrangement.spacedBy(11.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                                        ) {
                                            PulseLiveDot(color = Color(0xFF5EEAD4), size = 5.dp)
                                            Text(
                                                text = "Fee revenue",
                                                fontSize = 12.5.sp,
                                                fontWeight = FontWeight.Medium,
                                                color = Color(0xFFCCFBF1).copy(alpha = 0.85f)
                                            )
                                        }
                                        Surface(
                                            shape = CircleShape,
                                            color = Color.White.copy(alpha = 0.08f),
                                            border = BorderStroke(0.6.dp, Color(0xFF5EEAD4).copy(alpha = 0.35f))
                                        ) {
                                            Text(
                                                text = "$collectionPct% collected",
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = Color(0xFF5EEAD4),
                                                style = tnumStyle(),
                                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
                                            )
                                        }
                                    }

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.Bottom
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .bouncyPress(pressedScale = 0.96f) { onOpenErpMode("paid") }
                                                .padding(end = 6.dp)
                                        ) {
                                            AnimatedCounterText(
                                                targetValue = state.totalCollectedRevenue,
                                                prefix = "₹",
                                                color = Color.White,
                                                fontSize = 31.sp,
                                                fontWeight = FontWeight.Bold,
                                                fontFamily = FontFamily.SansSerif
                                            )
                                        }
                                        Column(
                                            horizontalAlignment = Alignment.End,
                                            modifier = Modifier
                                                .bouncyPress(pressedScale = 0.94f) { onOpenErpMode("defaulters") }
                                                .padding(horizontal = 6.dp, vertical = 2.dp)
                                        ) {
                                            Text(
                                                text = "Pending →",
                                                fontSize = 10.5.sp,
                                                color = Color(0xFF9EB5AE)
                                            )
                                            AnimatedCounterText(
                                                targetValue = state.totalPendingDue,
                                                prefix = "₹",
                                                color = Color(0xFFFDA4AF),
                                                fontSize = 14.5.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                fontFamily = FontFamily.SansSerif
                                            )
                                        }
                                    }

                                    ShimmerProgressBar(
                                        progress = collectionPct / 100f,
                                        height = 8.dp,
                                        modifier = Modifier.bouncyPress(pressedScale = 0.985f) { onOpenRecoverySheet() }
                                    )
                                }
                            } else {
                                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(
                                        text = state.school.schoolName.ifBlank { "i MS Campus" },
                                        fontSize = 18.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "Campus attendance, academics, and notices",
                                        fontSize = 12.sp,
                                        color = Color(0xFFCCFBF1).copy(alpha = 0.78f)
                                    )
                                }
                            }

                            HorizontalDivider(thickness = 0.7.dp, color = Color(0x28FFFFFF))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                InlineHeroMetric(
                                    value = state.activeStudents.size.toString(),
                                    label = "Students",
                                    accent = false,
                                    onClick = { if (state.can("students")) onOpenClassStudents("All") },
                                    modifier = Modifier.weight(1f)
                                )
                                Box(modifier = Modifier.width(0.8.dp).height(26.dp).background(Color(0x2AFFFFFF)))
                                InlineHeroMetric(
                                    value = state.activeClasses.size.toString(),
                                    label = "Classes",
                                    accent = false,
                                    onClick = onOpenRecoverySheet,
                                    modifier = Modifier.weight(1f)
                                )
                                Box(modifier = Modifier.width(0.8.dp).height(26.dp).background(Color(0x2AFFFFFF)))
                                if (state.can("erp")) {
                                    InlineHeroMetric(
                                        value = state.pendingUpiCount.toString(),
                                        label = "UPI queue",
                                        accent = state.pendingUpiCount > 0,
                                        onClick = { onOpenErpMode("upi") },
                                        modifier = Modifier.weight(1f)
                                    )
                                } else {
                                    InlineHeroMetric(
                                        value = state.notices.size.toString(),
                                        label = "Notices",
                                        accent = false,
                                        onClick = { if (state.can("notices")) onOpenNoticeDialog() },
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        if (state.isLoading && state.students.isEmpty()) {
            item { DashboardSkeletonSection() }
        } else {
            item {
                val unmarkedClasses = state.activeClasses.filter { cls ->
                    state.todayMarkedClasses.none { Formatters.isSameClass(it, cls) }
                }
                val triageItems = buildList {
                    if (state.can("erp") && state.pendingUpiCount > 0) {
                        add(
                            TriageActionItem(
                                title = "Review UPI screenshots",
                                subtitle = "Auto-deletes screenshot after verification",
                                badge = "${state.pendingUpiCount} pending",
                                icon = Icons.Rounded.QrCode2,
                                tint = palette.amberText,
                                tintBg = palette.amberTintBg,
                                onClick = { onOpenErpMode("upi") }
                            )
                        )
                    }
                    if (state.can("attendance") && unmarkedClasses.isNotEmpty()) {
                        val firstCls = unmarkedClasses.first()
                        add(
                            TriageActionItem(
                                title = if (unmarkedClasses.size == 1) "$firstCls attendance unmarked" else "${unmarkedClasses.size} classes unmarked today",
                                subtitle = "Tap to open $firstCls sheet",
                                badge = "Mark",
                                icon = Icons.Rounded.EventAvailable,
                                tint = palette.hotPink,
                                tintBg = palette.pinkTintBg,
                                onClick = { onOpenClassAttendance(firstCls) }
                            )
                        )
                    }
                    if (state.can("erp") && state.pendingDuesList.isNotEmpty()) {
                        add(
                            TriageActionItem(
                                title = "Outstanding fee accounts",
                                subtitle = "Sorted highest due first with WhatsApp alerts",
                                badge = "${state.pendingDuesList.size} due",
                                icon = Icons.Rounded.AccountBalanceWallet,
                                tint = palette.roseText,
                                tintBg = palette.roseTintBg,
                                onClick = { onOpenErpMode("defaulters") }
                            )
                        )
                    }
                }
                if (triageItems.isNotEmpty()) {
                    StaggeredEntrance(index = 2) {
                        ActionRequiredRail(items = triageItems)
                    }
                }
            }
        }

        // 3. Direct-on-Canvas Calm Quick Actions (NO giant box, NO rainbow icons, NO "8 tools" clutter)
        if (quickActions.isNotEmpty()) {
            item {
                StaggeredEntrance(index = 2) {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text(
                            text = "Quick actions",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textSecondary
                        )
                        val rows = quickActions.chunked(4)
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            rows.forEach { rowItems ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    rowItems.forEach { act ->
                                        Column(
                                            modifier = Modifier
                                                .weight(1f)
                                                .bouncyPress(pressedScale = 0.92f) { act.onClick() }
                                                .padding(vertical = 2.dp),
                                            horizontalAlignment = Alignment.CenterHorizontally,
                                            verticalArrangement = Arrangement.spacedBy(7.dp)
                                        ) {
                                            Surface(
                                                shape = RoundedCornerShape(16.dp),
                                                color = palette.card,
                                                border = BorderStroke(0.8.dp, palette.border),
                                                shadowElevation = if (palette.isDark) 0.dp else 2.dp,
                                                modifier = Modifier.size(52.dp)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .fillMaxSize()
                                                        .background(palette.pinkTintBg.copy(alpha = if (palette.isDark) 0.35f else 0.45f)),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Icon(
                                                        imageVector = act.icon,
                                                        contentDescription = act.label,
                                                        tint = palette.hotPink,
                                                        modifier = Modifier.size(21.dp)
                                                    )
                                                }
                                            }
                                            Text(
                                                text = act.label,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Medium,
                                                color = palette.textPrimary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                    repeat(4 - rowItems.size) {
                                        Spacer(modifier = Modifier.weight(1f))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 4. Clean 2x2 Minimal Stat Cards (NO buzzword pills like ACTIVE / TEAM / DUE / BOARD)
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StaggeredEntrance(index = 3, modifier = Modifier.weight(1f)) {
                        KpiStatCard(
                            label = "Active students",
                            caption = "Enrolled",
                            onClick = if (state.can("students")) ({ onNavigate(AppSection.STUDENTS) }) else null
                        ) {
                            AnimatedCounterText(
                                targetValue = state.activeStudents.size.toLong(),
                                color = palette.textPrimary,
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.SansSerif
                            )
                        }
                    }
                    StaggeredEntrance(index = 4, modifier = Modifier.weight(1f)) {
                        KpiStatCard(
                            label = if (isTeacher) "Your role" else "Staff members",
                            caption = if (isTeacher) "Active session" else "Faculty & admin",
                            onClick = if (state.can("staff")) ({ onNavigate(AppSection.STAFF) }) else null
                        ) {
                            if (isTeacher) {
                                Text(
                                    text = state.session?.teacher?.role.orEmpty().ifBlank { "Teacher" },
                                    fontSize = 17.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.SansSerif,
                                    color = palette.textPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            } else {
                                AnimatedCounterText(
                                    targetValue = state.staffList.size.toLong(),
                                    color = palette.textPrimary,
                                    fontSize = 24.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.SansSerif
                                )
                            }
                        }
                    }
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (state.can("erp")) {
                        StaggeredEntrance(index = 5, modifier = Modifier.weight(1f)) {
                            KpiStatCard(
                                label = "Pending accounts",
                                caption = if (state.pendingDuesList.isEmpty()) "All settled" else "Fee balance due",
                                onClick = { onNavigate(AppSection.ERP) }
                            ) {
                                AnimatedCounterText(
                                    targetValue = state.pendingDuesList.size.toLong(),
                                    color = if (state.pendingDuesList.isNotEmpty()) palette.roseText else palette.emeraldText,
                                    fontSize = 24.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.SansSerif
                                )
                            }
                        }
                    }
                    StaggeredEntrance(index = 6, modifier = Modifier.weight(1f)) {
                        KpiStatCard(
                            label = "Notices",
                            caption = "Published",
                            onClick = if (state.can("notices")) ({ onOpenNoticeDialog() }) else null
                        ) {
                            AnimatedCounterText(
                                targetValue = state.notices.size.toLong(),
                                color = palette.textPrimary,
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.SansSerif
                            )
                        }
                    }
                }
            }
        }

        // 5. Interactive Cross-Filtering Analytics
        item {
            StaggeredEntrance(index = 7) {
                ClassStrengthChartCard(
                    data = state.classStrengthData,
                    onClassClick = if (state.can("students")) onOpenClassStudents else null
                )
            }
        }

        if (state.can("erp")) {
            item {
                StaggeredEntrance(index = 8) {
                    FeeCollectionProgressCard(
                        totalCollected = state.totalCollectedRevenue,
                        totalPending = state.totalPendingDue,
                        onCollectedClick = { onOpenErpMode("paid") },
                        onPendingClick = { onOpenErpMode("defaulters") },
                        onRingClick = onOpenRecoverySheet
                    )
                }
            }
        }

        item {
            StaggeredEntrance(index = 8) {
                RecentActivityCard(
                    state = state,
                    onInspectStudent = onInspectStudent,
                    onOpenUpiQueue = { onOpenErpMode("upi") },
                    onOpenNotice = onPrintNotice,
                    onOpenErpPaid = { onOpenErpMode("paid") }
                )
            }
        }

        // 6. Clean Notice Board
        item {
            StaggeredEntrance(index = 8) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    color = palette.card,
                    border = BorderStroke(0.8.dp, palette.border),
                    shadowElevation = 0.dp
                ) {
                    Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                "Notices",
                                fontSize = 15.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                fontFamily = FontFamily.SansSerif,
                                color = palette.textPrimary
                            )
                            if (state.can("notices")) {
                                Text(
                                    text = "+ New notice",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = palette.hotPink,
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .clickable { onOpenNoticeDialog() }
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }

                        if (state.notices.isEmpty()) {
                            FloatingEmptyState(icon = Icons.Rounded.Notifications, title = "No notices published yet")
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

        item { Spacer(modifier = Modifier.height(6.dp)) }
    }
}

@Composable
private fun InlineHeroMetric(
    value: String,
    label: String,
    accent: Boolean,
    onClick: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .then(if (onClick != null) Modifier.bouncyPress(pressedScale = 0.93f) { onClick() } else Modifier)
            .padding(horizontal = 4.dp, vertical = 3.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            text = value,
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.SansSerif,
            style = tnumStyle(),
            color = if (accent) Color(0xFF5EEAD4) else Color.White
        )
        Text(
            text = label,
            fontSize = 10.5.sp,
            color = Color(0xFFCCFBF1).copy(alpha = 0.72f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun KpiStatCard(
    label: String,
    caption: String,
    onClick: (() -> Unit)? = null,
    valueContent: @Composable () -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.bouncyPress(pressedScale = 0.96f) { onClick() } else Modifier),
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(0.8.dp, palette.border),
        shadowElevation = if (palette.isDark) 0.dp else 1.5.dp
    ) {
        Column(
            modifier = Modifier.padding(15.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = label,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                color = palette.textSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            valueContent()
            Text(
                text = caption,
                fontSize = 11.sp,
                color = palette.textMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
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
        shape = RoundedCornerShape(14.dp),
        color = palette.cardAlt,
        border = BorderStroke(0.8.dp, palette.border)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                Text(notice.title, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary, modifier = Modifier.weight(1f).padding(end = 8.dp))
                Text(notice.publishDate.ifBlank { "Today" }, fontSize = 10.5.sp, color = palette.textMuted)
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(notice.content, fontSize = 12.sp, lineHeight = 18.sp, color = palette.textSecondary)
            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(thickness = 0.7.dp, color = palette.border)
            Spacer(modifier = Modifier.height(8.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("For: ${notice.targetClass.ifBlank { "All classes" }}", fontSize = 11.sp, color = palette.textMuted)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Row(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(palette.card)
                            .border(0.8.dp, palette.border, CircleShape)
                            .clickable { onPrintPdf() }
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(13.dp))
                        Text("PDF", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                    }
                    if (canDelete) {
                        Box(
                            modifier = Modifier.size(28.dp).clip(CircleShape).background(palette.roseTintBg).clickable { onDelete() },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Rounded.Delete, "Delete Notice", tint = palette.roseText, modifier = Modifier.size(14.dp))
                        }
                    }
                }
            }
        }
    }
}

// Creative Floating Capsule Navigation Dock with Spring-Sliding Active Pill & Icon Bounce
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

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color.Transparent)
            .navigationBarsPadding()
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = palette.navBarBg.copy(alpha = 0.96f),
            border = BorderStroke(0.9.dp, palette.border),
            shadowElevation = if (palette.isDark) 0.dp else 10.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(62.dp)
                    .padding(horizontal = 6.dp, vertical = 6.dp)
            ) {
                val slotWidth = maxWidth / tabs.size.coerceAtLeast(1)
                val pillOffset by animateDpAsState(
                    targetValue = slotWidth * activeIdx,
                    animationSpec = spring(dampingRatio = 0.72f, stiffness = Spring.StiffnessMedium),
                    label = "navPillSlide"
                )

                // Smooth spring-sliding capsule pill behind active tab
                Box(
                    modifier = Modifier
                        .offset(x = pillOffset)
                        .width(slotWidth)
                        .fillMaxHeight()
                        .padding(horizontal = 3.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(palette.navPillBg)
                        .border(0.7.dp, palette.hotPink.copy(alpha = if (palette.isDark) 0.35f else 0.18f), RoundedCornerShape(18.dp))
                )

                Row(modifier = Modifier.fillMaxSize()) {
                    tabs.forEachIndexed { idx, tab ->
                        val selected = idx == activeIdx
                        val iconScale by animateFloatAsState(
                            targetValue = if (selected) 1.12f else 1f,
                            animationSpec = spring(
                                dampingRatio = Spring.DampingRatioMediumBouncy,
                                stiffness = Spring.StiffnessMedium
                            ),
                            label = "navIconScale"
                        )
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .bouncyPress(pressedScale = 0.9f) { onSelect(tab) },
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
                            Spacer(modifier = Modifier.height(2.5.dp))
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
}

private data class DrawerRowItem(
    val section: AppSection,
    val title: String,
    val subtitle: String,
    val icon: ImageVector
)

// Clean Grouped Settings/Tools Sheet (iOS / Linear / Notion Style — Zero Noisy Badges!)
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
        if (state.can("mark_entry")) add(DrawerRowItem(AppSection.MARK_ENTRY, "Mark entry & transcripts", "Grades, class ranks & broadsheets", Icons.Rounded.Grade))
        if (state.can("mark_entry") || state.can("idcard")) add(DrawerRowItem(AppSection.ADMIT_CARDS, "Exam admit cards", "Single & bulk A4 admit cards", Icons.Rounded.AssignmentInd))
        if (state.can("idcard")) add(DrawerRowItem(AppSection.ID_CARDS, "ID cards", "Student & staff CR80 / A4 sheets", Icons.Rounded.Badge))
        if (state.can("idcard") || state.can("mark_entry")) add(DrawerRowItem(AppSection.TEMPLATES, "Template studio", "6 ID & 5 marksheet color palettes", Icons.Rounded.Palette))
        if (state.can("attendance") || state.can("mark_entry")) add(DrawerRowItem(AppSection.HOMEWORK_TIMETABLE, "Homework & timetable", "Daily notes and class schedules", Icons.Rounded.Book))
    }

    val campusItems = listOf(
        DrawerRowItem(AppSection.CALENDAR, "Academic calendar", "Holidays, exams & PTM events", Icons.Rounded.CalendarMonth),
        DrawerRowItem(AppSection.VISITORS, "Visitor & gate pass", "Check-in & exit timestamp log", Icons.Rounded.People),
        DrawerRowItem(AppSection.LIBRARY, "School library", "Book catalog & issue returns", Icons.Rounded.MenuBook)
    )

    val adminItems = buildList {
        if (state.can("erp")) add(DrawerRowItem(AppSection.ACCOUNTS_PAYROLL, "Accounts & payroll", "Expense cashbook and staff payslips", Icons.Rounded.AccountBalance))
        if (state.can("staff")) add(DrawerRowItem(AppSection.STAFF, "Staff & permissions", "${state.staffList.size} team members", Icons.Rounded.Work))
        if (state.can("class_mgmt")) add(DrawerRowItem(AppSection.CLASS_CONFIG, "Class & fee config", "Subjects, terms and fee structure", Icons.Rounded.Settings))
        if (state.can("profile")) add(DrawerRowItem(AppSection.PROFILE, "School profile", "Branding, UPI ID and reset", Icons.Rounded.Business))
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        // Minimal Institutional Identity Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 44.dp, cornerRadius = 12.dp)
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = state.school.schoolName.ifBlank { "i MS" },
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = palette.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = if (isTeacher) {
                        val tid = state.session?.teacher?.staffIdCode?.takeIf { it.isNotBlank() }?.let { " · $it" }.orEmpty()
                        "${state.session?.teacher?.name.orEmpty()}$tid"
                    } else {
                        state.session?.loginId?.ifBlank { state.session.adminEmail }.orEmpty().ifBlank { "Administrator" }
                    },
                    fontSize = 12.sp,
                    color = palette.textMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        if (academicItems.isNotEmpty()) {
            DrawerGroupCard(
                header = "Academics",
                items = academicItems,
                activeSection = activeSection,
                onNavigate = onNavigate
            )
        }

        DrawerGroupCard(
            header = "Campus",
            items = campusItems,
            activeSection = activeSection,
            onNavigate = onNavigate
        )

        if (adminItems.isNotEmpty()) {
            DrawerGroupCard(
                header = "Operations",
                items = adminItems,
                activeSection = activeSection,
                onNavigate = onNavigate
            )
        }

        // Preferences Group
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Preferences", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textMuted)
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = palette.cardAlt,
                border = BorderStroke(0.8.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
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
                            Icon(Icons.Rounded.Palette, null, tint = palette.textSecondary, modifier = Modifier.size(19.dp))
                            Text("Appearance", fontSize = 13.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                        }
                        SlidingThemeToggle(isDark = palette.isDark, onSelect = onSetTheme)
                    }

                    HorizontalDivider(thickness = 0.7.dp, color = palette.border, modifier = Modifier.padding(horizontal = 14.dp))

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
                            Icon(Icons.Rounded.Fingerprint, null, tint = palette.textSecondary, modifier = Modifier.size(19.dp))
                            Column {
                                Text("Biometric lock", fontSize = 13.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                                Text(
                                    if (state.biometricLockEnabled) "Enabled on launch" else "Disabled",
                                    fontSize = 11.sp,
                                    color = palette.textMuted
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
        }

        // Clean Sign Out Row
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = palette.roseTintBg,
            border = BorderStroke(0.8.dp, palette.roseText.copy(alpha = 0.25f)),
            modifier = Modifier
                .fillMaxWidth()
                .height(46.dp)
                .clip(RoundedCornerShape(14.dp))
                .clickable { onLogout() }
        ) {
            Row(
                modifier = Modifier.fillMaxSize(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.AutoMirrored.Rounded.Logout, null, tint = palette.roseText, modifier = Modifier.size(17.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Sign out", fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp, color = palette.roseText)
            }
        }

        Spacer(modifier = Modifier.height(10.dp))
    }
}

@Composable
private fun DrawerGroupCard(
    header: String,
    items: List<DrawerRowItem>,
    activeSection: AppSection,
    onNavigate: (AppSection) -> Unit
) {
    val palette = LocalImsPalette.current
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(header, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textMuted)
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = palette.cardAlt,
            border = BorderStroke(0.8.dp, palette.border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column {
                items.forEachIndexed { idx, item ->
                    val selected = activeSection == item.section
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(if (selected) palette.pinkTintBg else Color.Transparent)
                            .clickable { onNavigate(item.section) }
                            .padding(horizontal = 14.dp, vertical = 13.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Icon(
                            imageVector = item.icon,
                            contentDescription = null,
                            tint = if (selected) palette.hotPink else palette.textSecondary,
                            modifier = Modifier.size(20.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = item.title,
                                fontSize = 13.5.sp,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                                color = if (selected) palette.pinkTintText else palette.textPrimary
                            )
                            Text(
                                text = item.subtitle,
                                fontSize = 11.sp,
                                color = palette.textMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.ChevronRight,
                            contentDescription = null,
                            tint = palette.textMuted,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    if (idx < items.lastIndex) {
                        HorizontalDivider(thickness = 0.7.dp, color = palette.border, modifier = Modifier.padding(horizontal = 14.dp))
                    }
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