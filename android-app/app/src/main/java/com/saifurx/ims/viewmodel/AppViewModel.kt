package com.saifurx.ims.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.saifurx.ims.data.AttendanceRecord
import com.saifurx.ims.data.ExpenseRecord
import com.saifurx.ims.data.HomeworkRecord
import com.saifurx.ims.data.PayrollRecord
import com.saifurx.ims.data.TimetableSlot
import com.saifurx.ims.data.UpiPaymentRequest
import com.saifurx.ims.data.ClassConfig
import com.saifurx.ims.data.ClassStrengthItem
import com.saifurx.ims.data.ErpTransaction
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.MonthBadgeKind
import com.saifurx.ims.data.MonthFeeBadge
import com.saifurx.ims.data.NoticeRecord
import com.saifurx.ims.data.PendingDueItem
import com.saifurx.ims.data.Permissions
import com.saifurx.ims.data.ReceiptDocument
import com.saifurx.ims.data.ReceiptLineItem
import com.saifurx.ims.data.ResetSelection
import com.saifurx.ims.data.SchoolRouteInfo
import com.saifurx.ims.data.SchoolSettings
import com.saifurx.ims.data.SessionStore
import com.saifurx.ims.data.SoftwareBrandConfig
import com.saifurx.ims.data.StaffRecord
import com.saifurx.ims.data.StudentPortalBundle
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.SubjectConfig
import com.saifurx.ims.data.SupabaseRepository
import com.saifurx.ims.data.TemplateSettings
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.data.UserSession
import com.saifurx.ims.pdf.NativePdfEngine
import kotlinx.coroutines.CoroutineExceptionHandler
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.supervisorScope
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.roundToLong
import kotlin.random.Random

data class AppUiState(
    val initialized: Boolean = false,
    val isConfigured: Boolean = false,
    val isUsingBuiltInConfig: Boolean = false,
    val themePref: ThemePreference = ThemePreference.SYSTEM,
    val biometricLockEnabled: Boolean = true,
    val session: UserSession? = null,
    val school: SchoolSettings = SchoolSettings(),

    // v5.5 - v5.7 White-Label Brand, Multi-DB School Routing, Profile Lock & Templates
    val softwareBrand: SoftwareBrandConfig = SoftwareBrandConfig(),
    val connectedSchoolCode: String = "",
    val connectedSchoolHasCustomDb: Boolean = false,
    val connectingSchool: Boolean = false,
    val schoolConnectMessage: String? = null,
    val schoolLicenseStatus: String = "active",
    val profileEditAllowed: Boolean = false,
    val templateSettings: TemplateSettings = TemplateSettings(),

    val students: List<StudentRecord> = emptyList(),
    val staffList: List<StaffRecord> = emptyList(),
    val transactions: List<ErpTransaction> = emptyList(),
    val notices: List<NoticeRecord> = emptyList(),
    val classConfigs: Map<String, ClassConfig> = emptyMap(),
    val studentPortal: StudentPortalBundle = StudentPortalBundle(),

    // Phase 2: Attendance state
    val dailyAttendance: Map<String, String> = emptyMap(),
    val monthlyAttendance: List<AttendanceRecord> = emptyList(),
    val dayType: String = "Class Day",
    val attendanceLoading: Boolean = false,

    // Phase 4: Mark Entry state
    val classMarks: Map<String, Map<String, Int>> = emptyMap(),
    val marksLoading: Boolean = false,

    // v2.4: Finance (UPI, Cashbook, Payroll) & Academics (Homework, Timetable)
    val upiPayments: List<UpiPaymentRequest> = emptyList(),
    val expenses: List<ExpenseRecord> = emptyList(),
    val payrollList: List<PayrollRecord> = emptyList(),
    val staffMonthlyAttendance: List<AttendanceRecord> = emptyList(),
    val homeworkList: List<HomeworkRecord> = emptyList(),
    val timetableList: List<TimetableSlot> = emptyList(),

    // v5.0: Live sync telemetry, today marked classes & 360 inspector state
    val lastSyncedAtMs: Long = 0L,
    val todayMarkedClasses: Set<String> = emptySet(),
    val inspectorStudentId: String? = null,
    val inspectorBundle: StudentPortalBundle = StudentPortalBundle(),
    val inspectorLoading: Boolean = false,

    // Global status & feedback
    val isLoading: Boolean = false,
    val isSubmitting: Boolean = false,
    val authError: String? = null,
    val toastMessage: String? = null,
    val toastIsError: Boolean = false,
    val toastActionLabel: String? = null,
    val toastAction: (() -> Unit)? = null
) {
    val activeStudents: List<StudentRecord>
        get() = students.filter { it.isActive }

    val allKnownClasses: List<String>
        get() {
            val fromConfigs = classConfigs.keys
            val fromStudents = students.mapNotNull { it.studentClass.trim().ifBlank { null } }
            return (Formatters.DEFAULT_CLASSES + fromConfigs + fromStudents).distinct()
        }

    val activeClasses: List<String>
        get() {
            val unique = activeStudents.mapNotNull { it.studentClass.trim().ifBlank { null } }.distinct()
            return unique.sortedBy { cls ->
                val idx = allKnownClasses.indexOfFirst { Formatters.isSameClass(it, cls) }
                if (idx >= 0) idx else 99
            }
        }

    val classStrengthData: List<ClassStrengthItem>
        get() = activeClasses.map { cls ->
            ClassStrengthItem(
                className = cls,
                count = activeStudents.count { Formatters.isSameClass(it.studentClass, cls) }
            )
        }

    val totalCollectedRevenue: Long
        get() = transactions.sumOf { it.effectivePaid }.roundToLong()

    val pendingDuesList: List<PendingDueItem>
        get() {
            val list = mutableListOf<PendingDueItem>()
            val currentMonth = Formatters.currentMonthOneBased()
            for (st in activeStudents) {
                val cfg = findClassConfig(st.studentClass)
                val startMonth = (cfg?.startMonth ?: 1).coerceIn(1, 12)
                val activeMonths = max(1, currentMonth - startMonth + 1)
                val studentTx = transactions.filter { it.studentId == st.id }
                val monthlyFee = st.agreedMonthlyFee ?: (cfg?.tuitionFee ?: 0.0)
                val admFee = st.agreedAdmissionFee ?: (cfg?.admissionFee ?: 0.0)

                val tuitionSettled = studentTx.filter { it.feeType == "Tuition Fee" }.sumOf { it.effectiveSettled }
                val admSettled = studentTx.filter { it.feeType == "Admission Fee" }.sumOf { it.effectiveSettled }

                val tuitionDue = max(0.0, monthlyFee * activeMonths - tuitionSettled)
                val admDue = max(0.0, admFee - admSettled)

                if (tuitionDue > 0.0) list.add(PendingDueItem(st, "Tuition Fee", tuitionDue))
                if (admDue > 0.0) list.add(PendingDueItem(st, "Admission Fee", admDue))

                listOf("Term 1 Exam Fee", "Term 2 Exam Fee", "Term 3 Exam Fee", "Custom Fee").forEach { head ->
                    val otherTx = studentTx.filter { it.feeType.equals(head, ignoreCase = true) }
                    val expected = Formatters.expectedFeeForHead(head, cfg, monthlyFee, admFee).let {
                        if (it > 0.0) it else (otherTx.firstOrNull()?.amount ?: 0.0)
                    }
                    val settled = otherTx.sumOf { it.effectiveSettled }
                    val due = max(0.0, expected - settled)
                    if (expected > 0.0 && due > 0.0) {
                        list.add(PendingDueItem(st, head, due))
                    }
                }
            }
            return list
        }

    val totalPendingDue: Long
        get() = pendingDuesList.sumOf { it.pendingAmount }.roundToLong()

    val totalExpenses: Long
        get() = expenses.sumOf { it.amount }.roundToLong()

    val pendingUpiCount: Int
        get() = upiPayments.count { it.status.equals("Pending", ignoreCase = true) }

    fun findClassConfig(cls: String?): ClassConfig? {
        if (cls.isNullOrBlank()) return null
        classConfigs[cls]?.let { return it }
        return classConfigs.entries.firstOrNull { Formatters.isSameClass(it.key, cls) }?.value
    }

    fun subjectsForClass(cls: String?): List<SubjectConfig> {
        val list = findClassConfig(cls)?.subjects.orEmpty()
        return if (list.isNotEmpty()) list else listOf(
            SubjectConfig("Bengali", 20, 80),
            SubjectConfig("English", 20, 80),
            SubjectConfig("Mathematics", 20, 80)
        )
    }

    fun nextRollForClass(cls: String): Int {
        val inClass = activeStudents.filter { Formatters.isSameClass(it.studentClass, cls) }
        return if (inClass.isEmpty()) 1 else (inClass.maxOf { it.rollNo } + 1)
    }

    fun can(permissionKey: String): Boolean = Permissions.hasPermission(session, permissionKey)

    fun computeMonthBadgesForStudent(st: StudentRecord, studentTx: List<ErpTransaction>): List<MonthFeeBadge> {
        val cfg = findClassConfig(st.studentClass)
        val startM = (cfg?.startMonth ?: 1) - 1
        val currentMonthIdx = Formatters.currentMonthOneBased() - 1
        val feePerMonth = st.agreedMonthlyFee ?: (cfg?.tuitionFee ?: 0.0)
        val tuitionSettled = studentTx.filter { it.feeType == "Tuition Fee" }.sumOf { it.effectiveSettled }

        return Formatters.MONTHS_SHORT.mapIndexed { idx, shortName ->
            when {
                idx < startM || feePerMonth <= 0.0 -> MonthFeeBadge(shortName, "N/A", "", MonthBadgeKind.NA)
                else -> {
                    val avail = max(0.0, tuitionSettled - (idx - startM) * feePerMonth)
                    when {
                        avail >= feePerMonth -> MonthFeeBadge(
                            shortName, "Paid", Formatters.formatInr(feePerMonth.roundToLong()), MonthBadgeKind.PAID
                        )
                        avail > 0.0 -> MonthFeeBadge(
                            shortName, "Partial", Formatters.formatInr(avail.roundToLong()), MonthBadgeKind.PARTIAL
                        )
                        idx <= currentMonthIdx -> MonthFeeBadge(
                            shortName, "Due", Formatters.formatInr(feePerMonth.roundToLong()), MonthBadgeKind.DUE
                        )
                        else -> MonthFeeBadge(shortName, "Upcoming", "", MonthBadgeKind.UPCOMING)
                    }
                }
            }
        }
    }

    fun computeStudentMonthBadges(st: StudentRecord): List<MonthFeeBadge> =
        computeMonthBadgesForStudent(st, studentPortal.transactions)
}

class AppViewModel(application: Application) : AndroidViewModel(application) {
    private val store = SessionStore(application)
    private val repo = SupabaseRepository(store)

    // Safety net: prevents any unexpected background exception from ever crashing the UI process
    private val safeHandler = CoroutineExceptionHandler { _, _ ->
        _ui.update { it.copy(isLoading = false, isSubmitting = false, attendanceLoading = false, marksLoading = false) }
        showToast("Something went wrong. Please try again.", isError = true)
    }

    private val _ui = MutableStateFlow(
        AppUiState(
            isConfigured = store.isConfigured(),
            isUsingBuiltInConfig = store.isUsingBuiltInConfig(),
            themePref = store.getThemePreference(),
            biometricLockEnabled = store.isBiometricLockEnabled(),
            school = store.loadSchoolCache() ?: SchoolSettings(),
            softwareBrand = store.loadSoftwareBrandCache(),
            connectedSchoolCode = store.getActiveSchoolCode(),
            connectedSchoolHasCustomDb = store.hasActiveCustomDb(),
            profileEditAllowed = store.isProfileEditAllowed(),
            templateSettings = store.loadTemplateSettingsCache()
        )
    )
    val ui: StateFlow<AppUiState> = _ui.asStateFlow()

    init {
        NativePdfEngine.applyTemplateSettings(store.loadTemplateSettingsCache())
        repo.onSessionRefreshed = { freshSession ->
            _ui.update { it.copy(session = freshSession) }
        }
        repo.onSessionExpired = {
            store.clearSession()
            _ui.update {
                it.copy(
                    session = null,
                    isLoading = false,
                    isSubmitting = false,
                    toastMessage = "Admin session expired. Please sign in again.",
                    toastIsError = true
                )
            }
        }
        bootstrap()
    }

    private fun token(): String? = _ui.value.session?.accessToken?.ifBlank { null }

    private fun bootstrap() {
        val savedSession = store.loadSession()
        val activeCode = store.getActiveSchoolCode()
        _ui.update {
            it.copy(
                initialized = true,
                session = savedSession,
                isConfigured = store.isConfigured(),
                isUsingBuiltInConfig = store.isUsingBuiltInConfig(),
                connectedSchoolCode = activeCode,
                connectedSchoolHasCustomDb = store.hasActiveCustomDb()
            )
        }
        if (store.isMasterConfigured()) {
            refreshSoftwareBrand()
            if (activeCode.isNotBlank()) {
                connectSchoolCode(activeCode, silent = true)
            }
        }
        if (store.isConfigured() && savedSession != null) {
            refreshSchoolBrand()
            refreshPortalData(savedSession)
        }
    }

    fun setTheme(pref: ThemePreference) {
        store.setThemePreference(pref)
        _ui.update { it.copy(themePref = pref) }
    }

    fun setBiometricLockEnabled(enabled: Boolean) {
        store.setBiometricLockEnabled(enabled)
        _ui.update { it.copy(biometricLockEnabled = enabled) }
        showToast(
            if (enabled) "Fingerprint App Lock enabled!" else "Fingerprint App Lock turned off.",
            isError = false
        )
    }

    fun clearAuthError() = _ui.update { it.copy(authError = null) }
    fun dismissToast() = _ui.update { it.copy(toastMessage = null, toastActionLabel = null, toastAction = null) }
    fun showToast(msg: String, isError: Boolean = false) =
        _ui.update { it.copy(toastMessage = msg, toastIsError = isError, toastActionLabel = null, toastAction = null) }
    fun showUndoToast(msg: String, actionLabel: String = "Undo", action: () -> Unit) =
        _ui.update { it.copy(toastMessage = msg, toastIsError = false, toastActionLabel = actionLabel, toastAction = action) }

    fun saveServerConfig(url: String, anonKey: String) {
        val cleanUrl = url.trim().trimEnd('/')
        val cleanKey = anonKey.trim()
        if (!cleanUrl.startsWith("https://") || cleanKey.length < 20) {
            showToast("Please enter a valid Supabase URL (https://...) and Anon Key.", isError = true)
            return
        }
        if (store.isServiceRoleKey(cleanKey)) {
            showToast("Security block: Paste ONLY the public anon key, never service_role.", isError = true)
            return
        }
        try {
            store.saveCustomSupabaseConfig(cleanUrl, cleanKey)
            _ui.update { it.copy(isConfigured = true, authError = null) }
            showToast("Supabase server connected!")
            refreshSoftwareBrand()
        } catch (e: Exception) {
            showToast(e.message ?: "Invalid key.", isError = true)
        }
    }

    fun refreshSoftwareBrand() {
        viewModelScope.launch(safeHandler) {
            val brand = repo.fetchSoftwareBrand()
            if (brand != null) {
                store.saveSoftwareBrandCache(brand)
                _ui.update { it.copy(softwareBrand = brand) }
            }
        }
    }

    fun connectSchoolCode(rawCode: String, silent: Boolean = false) {
        val code = rawCode.trim().uppercase()
        if (code.isBlank()) {
            if (!silent) _ui.update { it.copy(authError = "Please enter your School Code.") }
            return
        }
        viewModelScope.launch(safeHandler) {
            if (!silent) _ui.update { it.copy(connectingSchool = true, authError = null, schoolConnectMessage = null) }
            repo.resolveSchoolByCode(code).onSuccess { route ->
                runCatching {
                    store.saveActiveSchoolRoute(
                        clientCode = route.clientCode,
                        supabaseUrl = if (route.hasCustomDb) route.supabaseUrl else "",
                        supabaseAnonKey = if (route.hasCustomDb) route.supabaseAnonKey else ""
                    )
                    store.setProfileEditAllowed(route.profileEditAllowed)
                    store.saveTemplateSettingsCache(route.templateSettings)
                    NativePdfEngine.applyTemplateSettings(route.templateSettings)
                }
                val msg = if (route.hasCustomDb) {
                    "Connected to private server (${route.clientCode})"
                } else {
                    "School Code verified (${route.clientCode})"
                }
                _ui.update {
                    it.copy(
                        connectingSchool = false,
                        isConfigured = store.isConfigured(),
                        connectedSchoolCode = route.clientCode,
                        connectedSchoolHasCustomDb = route.hasCustomDb,
                        schoolConnectMessage = msg,
                        schoolLicenseStatus = route.status,
                        profileEditAllowed = route.profileEditAllowed,
                        templateSettings = route.templateSettings
                    )
                }
            }.onFailure { err ->
                _ui.update {
                    it.copy(
                        connectingSchool = false,
                        authError = if (silent) it.authError else (err.message ?: "School Code not found.")
                    )
                }
            }
        }
    }

    fun switchSchool() {
        store.clearActiveSchoolRoute()
        NativePdfEngine.applyTemplateSettings(TemplateSettings())
        _ui.update {
            it.copy(
                connectedSchoolCode = "",
                connectedSchoolHasCustomDb = false,
                schoolConnectMessage = null,
                schoolLicenseStatus = "active",
                profileEditAllowed = false,
                templateSettings = TemplateSettings(),
                school = SchoolSettings(),
                authError = null,
                isConfigured = store.isConfigured()
            )
        }
    }

    fun refreshSchoolBrand() {
        viewModelScope.launch(safeHandler) {
            val fresh = repo.fetchSchoolSettings(token())
            if (fresh != null) {
                store.saveSchoolCache(fresh)
                _ui.update { it.copy(school = fresh) }
            }
        }
    }

    // ==================== AUTH ====================

    private fun isSchoolSuspended(): Boolean {
        if (_ui.value.schoolLicenseStatus.equals("suspended", ignoreCase = true)) {
            _ui.update { it.copy(authError = "This school portal is currently suspended. Contact your software provider.") }
            return true
        }
        return false
    }

    fun loginAdmin(email: String, password: String) {
        if (isSchoolSuspended()) return
        if (email.isBlank() || password.isBlank()) {
            _ui.update { it.copy(authError = "Please enter your email and password.") }
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true, authError = null) }
            repo.adminLogin(email, password).onSuccess { session ->
                store.saveSession(session)
                _ui.update { it.copy(session = session, isSubmitting = false, authError = null) }
                refreshPortalData(session)
            }.onFailure { err ->
                _ui.update { it.copy(isSubmitting = false, authError = err.message ?: "Sign in failed.") }
            }
        }
    }

    fun loginTeacher(phone: String, password: String) {
        if (isSchoolSuspended()) return
        if (phone.isBlank() || password.isBlank()) {
            _ui.update { it.copy(authError = "Please enter your mobile number and password.") }
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true, authError = null) }
            repo.teacherLogin(phone, password).onSuccess { session ->
                store.saveSession(session)
                _ui.update { it.copy(session = session, isSubmitting = false, authError = null) }
                refreshPortalData(session)
            }.onFailure { err ->
                _ui.update { it.copy(isSubmitting = false, authError = err.message ?: "Sign in failed.") }
            }
        }
    }

    fun loginStudent(uniqueId: String, dob: String) {
        if (isSchoolSuspended()) return
        if (uniqueId.isBlank() || dob.isBlank()) {
            _ui.update { it.copy(authError = "Please enter your Unique ID and Date of Birth.") }
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true, authError = null) }
            repo.studentLogin(uniqueId, dob).onSuccess { session ->
                store.saveSession(session)
                _ui.update { it.copy(session = session, isSubmitting = false, authError = null) }
                refreshPortalData(session)
            }.onFailure { err ->
                _ui.update { it.copy(isSubmitting = false, authError = err.message ?: "Sign in failed.") }
            }
        }
    }

    fun changeAdminPassword(newPass: String, onDone: () -> Unit) {
        val tok = token()
        if (tok.isNullOrBlank()) {
            showToast("Please sign in again to change your password.", isError = true)
            return
        }
        if (newPass.length < 6) {
            showToast("Password must be at least 6 characters.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.updateAdminPassword(newPass, tok)
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Admin password updated successfully!")
                onDone()
            }.onFailure { err ->
                showToast(err.message ?: "Password update failed.", isError = true)
            }
        }
    }

    fun logout() {
        val current = _ui.value.session
        store.clearSession()
        _ui.update {
            it.copy(
                session = null,
                students = emptyList(),
                staffList = emptyList(),
                transactions = emptyList(),
                notices = emptyList(),
                studentPortal = StudentPortalBundle(),
                dailyAttendance = emptyMap(),
                monthlyAttendance = emptyList(),
                classMarks = emptyMap(),
                authError = null
            )
        }
        if (current?.role == UserRole.ADMIN && current.accessToken.isNotBlank()) {
            viewModelScope.launch(safeHandler) { repo.logoutAdmin(current.accessToken) }
        }
    }

    // ==================== REFRESH PORTAL (Crash-proof supervisorScope) ====================

    fun refreshAll() {
        val current = _ui.value.session ?: return
        refreshPortalData(current)
    }

    private fun refreshPortalData(session: UserSession) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isLoading = true) }
            supervisorScope {
                try {
                    if (session.role == UserRole.STUDENT && session.student != null) {
                        val freshStudent = runCatching { repo.fetchFreshStudent(session.student.id) }.getOrNull()
                        if (freshStudent != null && !freshStudent.isActive) {
                            logout()
                            showToast("Your student profile is currently inactive.", isError = true)
                            return@supervisorScope
                        }
                        val activeStudent = freshStudent ?: session.student
                        val updatedSession = session.copy(student = activeStudent)
                        if (freshStudent != null) store.saveSession(updatedSession)

                        val schoolDef = async { runCatching { repo.fetchSchoolSettings() }.getOrNull() }
                        val cfgDef = async { runCatching { repo.fetchClassConfigs() }.getOrElse { _ui.value.classConfigs } }
                        val noticeDef = async { runCatching { repo.fetchNotices() }.getOrElse { _ui.value.notices } }
                        val bundleDef = async { runCatching { repo.fetchStudentPortalData(activeStudent.id, activeStudent.studentClass) }.getOrElse { StudentPortalBundle() } }

                        val freshSchool = schoolDef.await()
                        if (freshSchool != null) store.saveSchoolCache(freshSchool)

                        _ui.update {
                            it.copy(
                                session = updatedSession,
                                school = freshSchool ?: it.school,
                                classConfigs = cfgDef.await(),
                                notices = noticeDef.await(),
                                studentPortal = bundleDef.await(),
                                lastSyncedAtMs = System.currentTimeMillis(),
                                isLoading = false
                            )
                        }
                    } else {
                        var activeSession = if (session.role == UserRole.ADMIN) {
                            val refreshed = runCatching { repo.ensureFreshAdminSession() }.getOrNull()
                            if (refreshed == null && store.loadSession() == null) {
                                _ui.update { it.copy(isLoading = false) }
                                return@supervisorScope
                            }
                            refreshed ?: session
                        } else {
                            session
                        }
                        if (session.role == UserRole.TEACHER && session.teacher != null) {
                            val freshTeacher = runCatching { repo.fetchFreshTeacher(session.teacher.id) }.getOrNull()
                            if (freshTeacher != null) {
                                if (!freshTeacher.isActive) {
                                    logout()
                                    showToast("Your account has been paused by the administrator.", isError = true)
                                    return@supervisorScope
                                }
                                activeSession = session.copy(teacher = freshTeacher)
                                store.saveSession(activeSession)
                            }
                        }

                        val tok = activeSession.accessToken.ifBlank { null }
                        val schoolDef = async { runCatching { repo.fetchSchoolSettings(tok) }.getOrNull() }
                        val studentsDef = async { runCatching { repo.fetchStudents(tok) }.getOrElse { _ui.value.students } }
                        val staffDef = async {
                            if (Permissions.hasPermission(activeSession, "staff") || activeSession.role == UserRole.ADMIN) {
                                runCatching { repo.fetchStaff(tok) }.getOrElse { _ui.value.staffList }
                            } else emptyList()
                        }
                        val txDef = async { runCatching { repo.fetchTransactions(tok) }.getOrElse { _ui.value.transactions } }
                        val noticesDef = async { runCatching { repo.fetchNotices(tok) }.getOrElse { _ui.value.notices } }
                        val cfgDef = async { runCatching { repo.fetchClassConfigs(tok) }.getOrElse { _ui.value.classConfigs } }
                        val upiDef = async { runCatching { repo.fetchUpiPayments(tok) }.getOrElse { _ui.value.upiPayments } }
                        val expDef = async { runCatching { repo.fetchExpenses(tok) }.getOrElse { _ui.value.expenses } }
                        val hwDef = async { runCatching { repo.fetchHomework(tok) }.getOrElse { _ui.value.homeworkList } }
                        val ttDef = async { runCatching { repo.fetchTimetables(tok) }.getOrElse { _ui.value.timetableList } }
                        val todayMarkedDef = async { runCatching { repo.fetchMarkedClassesForDate(Formatters.todayIso(), tok) }.getOrElse { _ui.value.todayMarkedClasses } }

                        val freshSchool = schoolDef.await()
                        if (freshSchool != null) store.saveSchoolCache(freshSchool)

                        _ui.update {
                            it.copy(
                                session = activeSession,
                                school = freshSchool ?: it.school,
                                students = studentsDef.await(),
                                staffList = staffDef.await(),
                                transactions = txDef.await(),
                                notices = noticesDef.await(),
                                classConfigs = cfgDef.await(),
                                upiPayments = upiDef.await(),
                                expenses = expDef.await(),
                                homeworkList = hwDef.await(),
                                timetableList = ttDef.await(),
                                todayMarkedClasses = todayMarkedDef.await(),
                                lastSyncedAtMs = System.currentTimeMillis(),
                                isLoading = false
                            )
                        }
                    }
                } catch (_: Exception) {
                    _ui.update { it.copy(isLoading = false) }
                    showToast("Failed to refresh data. Please try again.", isError = true)
                }
            }
        }
    }

    // ==================== PHASE 2: STUDENTS CRUD, PROMOTION, STATUS, CSV ====================

    fun saveStudent(student: StudentRecord, isEditing: Boolean, onDone: () -> Unit) {
        if (student.name.isBlank() || student.studentClass.isBlank() || student.dob.isBlank()) {
            showToast("Student name, class, and date of birth are required.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = if (isEditing && student.id.isNotBlank()) {
                repo.updateStudent(student, token())
            } else {
                val roll = _ui.value.nextRollForClass(student.studentClass)
                val dbUid = repo.getNextUniqueId(token())
                val existingNumericIds = _ui.value.students.mapNotNull { it.uniqueId.trim().toIntOrNull() }
                val localLowest = existingNumericIds.minOrNull()?.let { if (it > 1000) it - 1 else 99999 } ?: 99999
                var uid = minOf(dbUid, localLowest)
                while (existingNumericIds.contains(uid) && uid > 1000) uid -= 1
                repo.insertStudent(student, roll, uid, token())
            }
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast(if (isEditing) "Student profile updated!" else "Student admission completed!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Failed to save student.", isError = true)
            }
        }
    }

    fun updateStudentStatus(student: StudentRecord, newStatus: String, reason: String, onDone: () -> Unit) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val payload = JSONObject().apply {
                put("status", newStatus)
                if (newStatus == "Passout") {
                    put("passout_year", Formatters.currentYear())
                } else {
                    put("transfer_date", Formatters.todayIso())
                    put("tc_reason", reason.ifBlank { "Relocation" })
                }
            }
            val res = repo.updateStudentFields(student.id, payload, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Student marked as $newStatus!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Status update failed.", isError = true)
            }
        }
    }

    fun deleteStudent(student: StudentRecord) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.deleteStudentCascade(student.id, token())
            if (res.isSuccess) {
                val remaining = _ui.value.activeStudents.filter {
                    Formatters.isSameClass(it.studentClass, student.studentClass) && it.id != student.id
                }
                remaining.forEachIndexed { idx, st ->
                    repo.updateStudentFields(st.id, JSONObject().put("roll_no", idx + 1), token())
                }
                showToast("Student deleted successfully!")
                refreshAll()
            } else {
                showToast(res.exceptionOrNull()?.message ?: "Delete failed.", isError = true)
            }
            _ui.update { it.copy(isSubmitting = false) }
        }
    }

    fun promoteClass(currentClass: String) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val classSts = _ui.value.activeStudents.filter { Formatters.isSameClass(it.studentClass, currentClass) }
            if (classSts.isEmpty()) {
                _ui.update { it.copy(isSubmitting = false) }
                showToast("No active students found in this class.", isError = true)
                return@launch
            }
            if (Formatters.isSameClass(currentClass, "Class 12")) {
                val yr = Formatters.currentYear()
                classSts.forEach { st ->
                    repo.updateStudentFields(
                        st.id,
                        JSONObject().put("status", "Passout").put("passout_year", yr),
                        token()
                    )
                }
                showToast("All Class 12 students moved to Alumni!")
            } else {
                val targetClass = Formatters.NEXT_CLASS_MAP[currentClass] ?: "Higher Class"
                val startRoll = _ui.value.nextRollForClass(targetClass)
                classSts.forEachIndexed { idx, st ->
                    repo.updateStudentFields(
                        st.id,
                        JSONObject().put("student_class", targetClass).put("roll_no", startRoll + idx),
                        token()
                    )
                }
                showToast("Promoted $currentClass to $targetClass!")
            }
            _ui.update { it.copy(isSubmitting = false) }
            refreshAll()
        }
    }

    fun importStudentsFromCsvText(csvText: String) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val rows = csvText.lines().drop(1).filter { it.isNotBlank() }
            var nextUid = repo.getNextUniqueId(token())
            val classOffsets = mutableMapOf<String, Int>()
            var imported = 0
            for (row in rows) {
                val cols = row.split(",").map { it.trim().trim('"') }
                if (cols.size >= 2 && cols[0].isNotBlank()) {
                    val cls = cols.getOrNull(1)?.ifBlank { "Class 1" } ?: "Class 1"
                    val offset = classOffsets[cls] ?: 0
                    val roll = _ui.value.nextRollForClass(cls) + offset
                    classOffsets[cls] = offset + 1
                    val st = StudentRecord(
                        name = cols[0],
                        studentClass = cls,
                        dob = cols.getOrNull(2)?.ifBlank { "2010-01-01" } ?: "2010-01-01",
                        fatherName = cols.getOrNull(3).orEmpty(),
                        phone = cols.getOrNull(4).orEmpty()
                    )
                    val r = repo.insertStudent(st, roll, nextUid, token())
                    if (r.isSuccess) {
                        nextUid -= 1
                        imported++
                    }
                }
            }
            _ui.update { it.copy(isSubmitting = false) }
            showToast("$imported students imported successfully!")
            refreshAll()
        }
    }

    // ==================== PHASE 2: SMART ATTENDANCE ====================

    fun loadDailyAttendance(className: String, date: String) {
        if (className.isBlank() || date.isBlank()) return
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(attendanceLoading = true) }
            supervisorScope {
                val recordsDef = async { runCatching { repo.fetchDailyAttendance(className, date, token()) }.getOrElse { emptyMap() } }
                val dayDef = async { runCatching { repo.fetchDayType(date, token()) }.getOrElse { "Class Day" } }
                _ui.update {
                    it.copy(
                        dailyAttendance = recordsDef.await(),
                        dayType = dayDef.await(),
                        attendanceLoading = false
                    )
                }
            }
        }
    }

    fun loadMonthlyAttendance(className: String, yearMonth: String) {
        if (className.isBlank() || yearMonth.isBlank()) return
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(attendanceLoading = true) }
            val list = runCatching { repo.fetchMonthlyAttendance(className, yearMonth, token()) }.getOrElse { emptyList() }
            _ui.update { it.copy(monthlyAttendance = list, attendanceLoading = false) }
        }
    }

    fun setDayType(date: String, type: String) {
        _ui.update { it.copy(dayType = type) }
        viewModelScope.launch(safeHandler) {
            repo.saveDayType(date, type, token())
            showToast("Day marked as \"$type\"!")
        }
    }

    fun markSingleAttendance(personId: String, className: String, date: String, status: String) {
        if (personId.isBlank()) return
        val prevStatus = _ui.value.dailyAttendance[personId]
        val isToday = date == Formatters.todayIso()
        _ui.update { state ->
            state.copy(
                dailyAttendance = state.dailyAttendance + (personId to status),
                todayMarkedClasses = if (isToday) state.todayMarkedClasses + className else state.todayMarkedClasses
            )
        }
        viewModelScope.launch(safeHandler) {
            val res = repo.upsertAttendanceBatch(
                listOf(AttendanceRecord(studentId = personId, className = className, date = date, status = status)),
                token()
            )
            if (res.isFailure) {
                _ui.update { state ->
                    val rolled = state.dailyAttendance.toMutableMap()
                    if (prevStatus == null) rolled.remove(personId) else rolled[personId] = prevStatus
                    state.copy(dailyAttendance = rolled)
                }
                showToast(res.exceptionOrNull()?.message ?: "Failed to save attendance.", isError = true)
            } else if (prevStatus != null && prevStatus != status) {
                showUndoToast("Marked $status", "Undo") {
                    markSingleAttendance(personId, className, date, prevStatus)
                }
            }
        }
    }

    fun loadStudentInspector(student: StudentRecord) {
        if (student.id.isBlank()) return
        _ui.update {
            it.copy(
                inspectorStudentId = student.id,
                inspectorLoading = true,
                inspectorBundle = StudentPortalBundle()
            )
        }
        viewModelScope.launch(safeHandler) {
            val bundle = runCatching {
                repo.fetchStudentPortalData(student.id, student.studentClass)
            }.getOrElse { StudentPortalBundle() }
            if (_ui.value.inspectorStudentId == student.id) {
                _ui.update { it.copy(inspectorBundle = bundle, inspectorLoading = false) }
            }
        }
    }

    fun markStudentAttendanceFromInspector(student: StudentRecord, status: String) {
        val today = Formatters.todayIso()
        val existingAtt = _ui.value.inspectorBundle.attendance.toMutableList()
        val idx = existingAtt.indexOfFirst { it.date == today }
        val newRec = AttendanceRecord(studentId = student.id, className = student.studentClass, date = today, status = status)
        if (idx >= 0) existingAtt[idx] = newRec else existingAtt.add(0, newRec)
        _ui.update { state ->
            state.copy(
                inspectorBundle = state.inspectorBundle.copy(attendance = existingAtt),
                todayMarkedClasses = state.todayMarkedClasses + student.studentClass
            )
        }
        viewModelScope.launch(safeHandler) {
            val res = repo.upsertAttendanceBatch(listOf(newRec), token())
            if (res.isSuccess) showToast("${student.name} marked $status today")
            else showToast(res.exceptionOrNull()?.message ?: "Failed to update attendance", isError = true)
        }
    }

    fun clearStudentInspector() {
        _ui.update { it.copy(inspectorStudentId = null, inspectorLoading = false) }
    }

    fun markBulkAttendance(ids: List<String>, className: String, date: String, status: String) {
        val validIds = ids.filter { it.isNotBlank() }
        if (validIds.isEmpty()) {
            showToast("No students or staff to mark.", isError = true)
            return
        }
        val updated = _ui.value.dailyAttendance.toMutableMap()
        validIds.forEach { updated[it] = status }
        _ui.update {
            it.copy(
                dailyAttendance = updated,
                todayMarkedClasses = if (date == Formatters.todayIso()) it.todayMarkedClasses + className else it.todayMarkedClasses,
                isSubmitting = true
            )
        }

        viewModelScope.launch(safeHandler) {
            val batch = validIds.map { AttendanceRecord(studentId = it, className = className, date = date, status = status) }
            val res = repo.upsertAttendanceBatch(batch, token())
            _ui.update { it.copy(isSubmitting = false) }
            if (res.isSuccess) showToast("Marked all as $status!")
            else showToast(res.exceptionOrNull()?.message ?: "Bulk attendance failed.", isError = true)
        }
    }

    // ==================== PHASE 3: ERP BILLING, CLASS CONFIG, STAFF ====================

    fun saveStudentAgreedFees(studentId: String, monthlyFee: Double, admissionFee: Double) {
        if (studentId.isBlank()) return
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val payload = JSONObject().apply {
                if (monthlyFee % 1.0 == 0.0) put("agreed_monthly_fee", monthlyFee.toLong()) else put("agreed_monthly_fee", monthlyFee)
                if (admissionFee % 1.0 == 0.0) put("agreed_admission_fee", admissionFee.toLong()) else put("agreed_admission_fee", admissionFee)
            }
            val res = repo.updateStudentFields(studentId, payload, token())
            _ui.update { it.copy(isSubmitting = false) }
            if (res.isSuccess) {
                showToast("Student fee profile saved!")
                refreshAll()
            } else {
                showToast(res.exceptionOrNull()?.message ?: "Failed to save fee profile.", isError = true)
            }
        }
    }

    fun collectFeePayment(
        student: StudentRecord,
        selectedFeeHeads: List<String>,
        agreedMonthly: Double,
        agreedAdmission: Double,
        paidAmountNow: Double,
        discountNow: Double,
        onReceiptReady: (ReceiptDocument) -> Unit
    ) {
        if (selectedFeeHeads.isEmpty() || (paidAmountNow <= 0.0 && discountNow <= 0.0)) {
            showToast("Please enter a valid payment amount or discount.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val cfg = _ui.value.findClassConfig(student.studentClass)
            val studentTx = _ui.value.transactions.filter { it.studentId == student.id }
            val toInsert = mutableListOf<ErpTransaction>()
            val receiptLines = mutableListOf<ReceiptLineItem>()

            var remaining = paidAmountNow
            var discountApplied = false

            selectedFeeHeads.forEachIndexed { idx, feeHead ->
                val payable = Formatters.expectedFeeForHead(feeHead, cfg, agreedMonthly, agreedAdmission)
                val alreadySettled = studentTx.filter { it.feeType == feeHead }.sumOf { it.effectiveSettled }
                val due = max(0.0, payable - alreadySettled)
                val allocate = if (feeHead == "Tuition Fee" || idx == selectedFeeHeads.lastIndex) {
                    remaining
                } else {
                    minOf(remaining, due)
                }
                if (allocate > 0.0 || (!discountApplied && discountNow > 0.0)) {
                    val disc = if (!discountApplied && discountNow > 0.0) {
                        discountApplied = true
                        discountNow
                    } else 0.0
                    val net = max(0.0, payable - disc)
                    val newSettled = alreadySettled + allocate
                    val pending = max(0.0, net - newSettled)
                    toInsert.add(
                        ErpTransaction(
                            studentId = student.id,
                            feeType = feeHead,
                            amount = payable,
                            discount = disc,
                            finalAmount = net,
                            paidAmount = allocate,
                            pendingAmount = pending,
                            status = if (newSettled >= net) "Paid" else "Pending"
                        )
                    )
                    receiptLines.add(ReceiptLineItem(feeHead, payable, disc, allocate))
                    remaining = max(0.0, remaining - allocate)
                }
            }

            val res = repo.insertTransactions(toInsert, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                val inv = "INV-${Random.nextInt(100000, 999999)}"
                val doc = ReceiptDocument(
                    invoiceNo = inv,
                    date = Formatters.todayDisplay(),
                    student = student,
                    items = receiptLines,
                    totalPaid = paidAmountNow
                )
                showToast("Official fee receipt generated!")
                onReceiptReady(doc)
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Payment failed.", isError = true)
            }
        }
    }

    fun updateTransaction(tx: ErpTransaction, onDone: () -> Unit) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.updateTransaction(tx, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Payment updated successfully!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Update failed.", isError = true)
            }
        }
    }

    fun saveClassConfig(config: ClassConfig) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.saveClassConfig(config, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("${config.className} configuration saved!")
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Save failed.", isError = true)
            }
        }
    }

    fun saveStaff(staff: StaffRecord, perms: Map<String, Boolean>, onDone: () -> Unit) {
        if (staff.name.isBlank() || staff.phone.isBlank() || staff.password.isBlank()) {
            showToast("Name, mobile number, and password are required.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.saveStaff(staff, perms, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast(if (staff.id.isNotBlank()) "Staff profile updated!" else "New staff member added!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Staff save failed.", isError = true)
            }
        }
    }

    fun updateStaffAccess(staffId: String, isActive: Boolean, perms: Map<String, Boolean>, onDone: () -> Unit) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val statusStr = if (isActive) "Active" else "Inactive"
            val res = repo.updateStaffPermissionsAndStatus(staffId, statusStr, perms, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Staff permissions updated!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Access update failed.", isError = true)
            }
        }
    }

    fun deleteStaff(staffId: String) {
        viewModelScope.launch(safeHandler) {
            val res = repo.deleteStaff(staffId, token())
            res.onSuccess {
                showToast("Staff member removed.")
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Delete failed.", isError = true)
            }
        }
    }

    // ==================== PHASE 4: MARK ENTRY, SCHOOL PROFILE, SYSTEM RESET ====================

    fun loadClassMarks(className: String, examName: String) {
        if (className.isBlank() || examName.isBlank()) return
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(marksLoading = true) }
            val map = runCatching { repo.fetchClassMarksheets(className, examName, token()) }.getOrElse { emptyMap() }
            _ui.update { it.copy(classMarks = map, marksLoading = false) }
        }
    }

    fun updateLocalMark(studentId: String, key: String, value: Int?) {
        if (studentId.isBlank()) return
        _ui.update { state ->
            val current = state.classMarks[studentId]?.toMutableMap() ?: mutableMapOf()
            if (value == null) current.remove(key) else current[key] = value
            state.copy(classMarks = state.classMarks + (studentId to current))
        }
    }

    fun saveAllMarks(className: String, examName: String) {
        val data = _ui.value.classMarks
        if (data.isEmpty()) {
            showToast("No marks entered yet.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.saveMarksheetsBatch(className, examName, data, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("All marks saved to database!")
            }.onFailure { err ->
                showToast(err.message ?: "Failed to save marks.", isError = true)
            }
        }
    }

    fun saveSchoolProfile(updated: SchoolSettings, onDone: () -> Unit) {
        if (!_ui.value.profileEditAllowed) {
            showToast("School profile editing is locked by your software provider.", isError = true)
            return
        }
        if (updated.schoolName.isBlank()) {
            showToast("School name is required.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.saveSchoolSettings(updated, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                store.saveSchoolCache(updated)
                _ui.update { it.copy(school = updated) }
                showToast("School profile updated!")
                onDone()
            }.onFailure { err ->
                showToast(err.message ?: "Failed to save school profile.", isError = true)
            }
        }
    }

    fun executeSystemReset(
        adminPassword: String,
        confirmText: String,
        selection: ResetSelection,
        onDone: () -> Unit
    ) {
        val email = _ui.value.session?.adminEmail.orEmpty()
        if (email.isBlank()) {
            showToast("Admin session not found.", isError = true)
            return
        }
        if (!selection.hasAnySelected) {
            showToast("Please select at least one module to reset.", isError = true)
            return
        }
        if (confirmText.trim().uppercase() != "RESET") {
            showToast("Please type RESET to confirm.", isError = true)
            return
        }
        if (adminPassword.isBlank()) {
            showToast("Please enter your admin password.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val verify = repo.adminLogin(email, adminPassword)
            if (verify.isFailure) {
                _ui.update { it.copy(isSubmitting = false) }
                showToast("Incorrect admin password.", isError = true)
                return@launch
            }
            val freshToken = verify.getOrNull()?.accessToken ?: token().orEmpty()
            val resetRes = repo.performSystemReset(selection, freshToken)
            _ui.update { it.copy(isSubmitting = false) }
            resetRes.onSuccess {
                showToast("System reset completed successfully!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "System reset failed.", isError = true)
            }
        }
    }

    // ==================== NOTICES ====================

    fun publishNotice(title: String, content: String, targetClass: String, onDone: () -> Unit) {
        if (title.isBlank() || content.isBlank()) {
            showToast("Notice title and content are required.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.publishNotice(title, content, targetClass, Formatters.todayIso(), token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Notice published successfully!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Notice publish failed.", isError = true)
            }
        }
    }

    fun deleteNotice(id: String) {
        val removed = _ui.value.notices.firstOrNull { it.id == id }
        _ui.update { state -> state.copy(notices = state.notices.filterNot { it.id == id }) }
        viewModelScope.launch(safeHandler) {
            val res = repo.deleteNotice(id, token())
            res.onSuccess {
                if (removed != null) {
                    showUndoToast("Notice deleted", "Undo") {
                        publishNotice(removed.title, removed.content, removed.targetClass) {}
                    }
                } else {
                    showToast("Notice deleted")
                }
            }.onFailure { err ->
                if (removed != null) {
                    _ui.update { state -> state.copy(notices = listOf(removed) + state.notices) }
                }
                showToast(err.message ?: "Delete failed.", isError = true)
            }
        }
    }

    // ==================== V2.4: UPI VERIFICATION, EXPENSES, PAYROLL, HOMEWORK, TIMETABLE ====================

    fun submitStudentUpiPayment(
        feeType: String,
        amount: Double,
        utrNumber: String,
        screenshotData: String = "",
        onDone: () -> Unit
    ) {
        val st = _ui.value.session?.student ?: return
        val cleanHead = feeType.ifBlank { "Tuition Fee" }
        val cleanUtr = utrNumber.trim()
        if (amount <= 0.0 || cleanUtr.length < 6) {
            showToast("Enter a valid amount and UTR / Transaction Reference number.", isError = true)
            return
        }
        val statuses = Formatters.computeFeeCategoryStatuses(
            st,
            _ui.value.findClassConfig(st.studentClass),
            _ui.value.studentPortal.transactions,
            _ui.value.studentPortal.upiPayments
        )
        val targetStatus = statuses.firstOrNull { it.feeType.equals(cleanHead, ignoreCase = true) }
        if (targetStatus?.isPaid == true) {
            showToast("$cleanHead is already PAID! No due remaining.", isError = true)
            return
        }
        if (targetStatus?.isPendingVerification == true) {
            showToast("$cleanHead verification is already pending Admin approval.", isError = true)
            return
        }
        if (_ui.value.studentPortal.upiPayments.any {
                it.utrNumber.equals(cleanUtr, ignoreCase = true) && !it.status.equals("Rejected", ignoreCase = true)
            }
        ) {
            showToast("This UTR number has already been submitted.", isError = true)
            return
        }

        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val req = UpiPaymentRequest(
                studentId = st.id,
                studentName = st.name,
                studentClass = st.studentClass,
                feeType = cleanHead,
                amount = amount,
                utrNumber = cleanUtr,
                screenshotData = screenshotData
            )
            val res = repo.submitUpiPayment(req)
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Payment submitted for $cleanHead! Screenshot will auto-delete after verification.")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Failed to submit UPI payment.", isError = true)
            }
        }
    }

    fun approveUpiPayment(req: UpiPaymentRequest) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val cleanHead = req.feeType.ifBlank { "Tuition Fee" }
            val st = _ui.value.students.firstOrNull { it.id == req.studentId }
            val cfg = _ui.value.findClassConfig(st?.studentClass ?: req.studentClass)
            val aMonthly = st?.agreedMonthlyFee ?: (cfg?.tuitionFee ?: 0.0)
            val aAdm = st?.agreedAdmissionFee ?: (cfg?.admissionFee ?: 0.0)
            val expected = Formatters.expectedFeeForHead(cleanHead, cfg, aMonthly, aAdm)
            val alreadySettled = _ui.value.transactions
                .filter { it.studentId == req.studentId && it.feeType.equals(cleanHead, ignoreCase = true) }
                .sumOf { it.effectiveSettled }
            val remainingAfterPay = kotlin.math.max(0.0, expected - (alreadySettled + req.amount))
            val tx = ErpTransaction(
                studentId = req.studentId,
                feeType = cleanHead,
                amount = kotlin.math.max(expected, req.amount),
                discount = 0.0,
                finalAmount = kotlin.math.max(expected, req.amount),
                paidAmount = req.amount,
                pendingAmount = remainingAfterPay,
                status = if (remainingAfterPay <= 0.0) "Paid" else "Pending"
            )
            val ins = repo.insertTransactions(listOf(tx), token())
            if (ins.isSuccess) {
                repo.updateUpiPaymentStatus(req.id, "Approved", token(), deleteScreenshot = true)
                showToast("$cleanHead marked PAID & screenshot auto-deleted!")
                refreshAll()
            } else {
                showToast(ins.exceptionOrNull()?.message ?: "Failed to approve payment.", isError = true)
            }
            _ui.update { it.copy(isSubmitting = false) }
        }
    }

    fun rejectUpiPayment(req: UpiPaymentRequest) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.updateUpiPaymentStatus(req.id, "Rejected", token(), deleteScreenshot = true)
            _ui.update { it.copy(isSubmitting = false) }
            if (res.isSuccess) {
                showToast("Request rejected & screenshot deleted.")
                refreshAll()
            } else {
                showToast(res.exceptionOrNull()?.message ?: "Action failed.", isError = true)
            }
        }
    }

    fun addExpense(title: String, category: String, amount: Double, date: String, notes: String, onDone: () -> Unit) {
        if (title.isBlank() || amount <= 0.0) {
            showToast("Enter a valid expense title and amount.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.insertExpense(
                ExpenseRecord(title = title, category = category, amount = amount, expenseDate = date, notes = notes),
                token()
            )
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Expense recorded in Cashbook!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Failed to save expense. Run v2.4 SQL migration.", isError = true)
            }
        }
    }

    fun deleteExpense(id: String) {
        viewModelScope.launch(safeHandler) {
            val res = repo.deleteExpense(id, token())
            if (res.isSuccess) {
                showToast("Expense removed.")
                _ui.update { s -> s.copy(expenses = s.expenses.filterNot { it.id == id }) }
            } else {
                showToast(res.exceptionOrNull()?.message ?: "Delete failed.", isError = true)
            }
        }
    }

    fun loadPayrollMonth(yearMonth: String) {
        if (yearMonth.isBlank()) return
        viewModelScope.launch(safeHandler) {
            supervisorScope {
                val payDef = async { runCatching { repo.fetchPayrollForMonth(yearMonth, token()) }.getOrElse { emptyList() } }
                val attDef = async { runCatching { repo.fetchMonthlyAttendance("STAFF", yearMonth, token()) }.getOrElse { emptyList() } }
                _ui.update {
                    it.copy(
                        payrollList = payDef.await(),
                        staffMonthlyAttendance = attDef.await()
                    )
                }
            }
        }
    }

    fun payStaffSalary(
        staff: StaffRecord,
        yearMonth: String,
        bonus: Double,
        deduction: Double,
        presentDays: Int,
        absentDays: Int,
        onReady: (PayrollRecord) -> Unit
    ) {
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val net = max(0.0, staff.salary + bonus - deduction)
            val rec = PayrollRecord(
                staffId = staff.id,
                staffName = staff.name,
                staffRole = staff.role,
                salaryMonth = yearMonth,
                baseSalary = staff.salary,
                bonus = bonus,
                deduction = deduction,
                netSalary = net,
                presentDays = presentDays,
                absentDays = absentDays,
                status = "Paid",
                paidDate = Formatters.todayIso()
            )
            val res = repo.upsertPayroll(rec, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Salary marked Paid for ${staff.name}!")
                loadPayrollMonth(yearMonth)
                onReady(rec)
            }.onFailure { err ->
                showToast(err.message ?: "Payroll save failed. Run v2.4 SQL migration.", isError = true)
            }
        }
    }

    fun postHomework(
        className: String,
        subject: String,
        title: String,
        description: String,
        attachmentUrl: String,
        dueDate: String,
        onDone: () -> Unit
    ) {
        if (className.isBlank() || title.isBlank()) {
            showToast("Class and Homework title are required.", isError = true)
            return
        }
        val poster = _ui.value.session?.teacher?.name?.ifBlank { "Administrator" } ?: "Administrator"
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.insertHomework(
                HomeworkRecord(
                    className = className,
                    subject = subject,
                    title = title,
                    description = description,
                    attachmentUrl = attachmentUrl,
                    dueDate = dueDate,
                    teacherName = poster
                ),
                token()
            )
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Homework / Study Note posted!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Failed to post homework. Run v2.4 SQL migration.", isError = true)
            }
        }
    }

    fun deleteHomework(id: String) {
        viewModelScope.launch(safeHandler) {
            val res = repo.deleteHomework(id, token())
            if (res.isSuccess) {
                showToast("Homework deleted.")
                _ui.update { s -> s.copy(homeworkList = s.homeworkList.filterNot { it.id == id }) }
            }
        }
    }

    fun addTimetableSlot(
        className: String,
        dayOfWeek: String,
        periodNo: Int,
        timeSlot: String,
        subject: String,
        teacherName: String,
        onDone: () -> Unit
    ) {
        if (className.isBlank() || subject.isBlank()) {
            showToast("Class and Subject are required.", isError = true)
            return
        }
        viewModelScope.launch(safeHandler) {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.insertTimetableSlot(
                TimetableSlot(
                    className = className,
                    dayOfWeek = dayOfWeek,
                    periodNo = periodNo,
                    timeSlot = timeSlot,
                    subject = subject,
                    teacherName = teacherName
                ),
                token()
            )
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Timetable period added!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Failed to save timetable. Run v2.4 SQL migration.", isError = true)
            }
        }
    }

    fun deleteTimetableSlot(id: String) {
        viewModelScope.launch(safeHandler) {
            val res = repo.deleteTimetableSlot(id, token())
            if (res.isSuccess) {
                showToast("Period removed.")
                _ui.update { s -> s.copy(timetableList = s.timetableList.filterNot { it.id == id }) }
            }
        }
    }
}
