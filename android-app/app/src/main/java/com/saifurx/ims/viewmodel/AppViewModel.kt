package com.saifurx.ims.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.saifurx.ims.data.ClassConfig
import com.saifurx.ims.data.ClassStrengthItem
import com.saifurx.ims.data.ErpTransaction
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.MonthBadgeKind
import com.saifurx.ims.data.MonthFeeBadge
import com.saifurx.ims.data.NoticeRecord
import com.saifurx.ims.data.Permissions
import com.saifurx.ims.data.SchoolSettings
import com.saifurx.ims.data.SessionStore
import com.saifurx.ims.data.StaffRecord
import com.saifurx.ims.data.StudentPortalBundle
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.SupabaseRepository
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.data.UserSession
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlin.math.max
import kotlin.math.roundToLong

data class AppUiState(
    val initialized: Boolean = false,
    val isConfigured: Boolean = false,
    val isUsingBuiltInConfig: Boolean = false,
    val themePref: ThemePreference = ThemePreference.SYSTEM,
    val session: UserSession? = null,
    val school: SchoolSettings = SchoolSettings(),
    val students: List<StudentRecord> = emptyList(),
    val staffList: List<StaffRecord> = emptyList(),
    val transactions: List<ErpTransaction> = emptyList(),
    val notices: List<NoticeRecord> = emptyList(),
    val classConfigs: Map<String, ClassConfig> = emptyMap(),
    val studentPortal: StudentPortalBundle = StudentPortalBundle(),
    val isLoading: Boolean = false,
    val isSubmitting: Boolean = false,
    val authError: String? = null,
    val toastMessage: String? = null,
    val toastIsError: Boolean = false
) {
    val activeStudents: List<StudentRecord>
        get() = students.filter { it.isActive }

    val activeClasses: List<String>
        get() {
            val unique = activeStudents.mapNotNull { it.studentClass.trim().ifBlank { null } }.distinct()
            return unique.sortedBy { cls ->
                val idx = Formatters.DEFAULT_CLASSES.indexOfFirst { Formatters.isSameClass(it, cls) }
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

    val totalPendingDue: Long
        get() {
            val currentMonth = Formatters.currentMonthOneBased()
            var total = 0.0
            for (st in activeStudents) {
                val cfg = findClassConfig(st.studentClass)
                val startMonth = (cfg?.startMonth ?: 1).coerceIn(1, 12)
                val activeMonths = max(1, currentMonth - startMonth + 1)
                val studentTx = transactions.filter { it.studentId == st.id }
                val monthlyFee = st.agreedMonthlyFee ?: (cfg?.tuitionFee ?: 0.0)
                val admFee = st.agreedAdmissionFee ?: (cfg?.admissionFee ?: 0.0)
                val tuitionSettled = studentTx.filter { it.feeType == "Tuition Fee" }.sumOf { it.effectiveSettled }
                val admSettled = studentTx.filter { it.feeType == "Admission Fee" }.sumOf { it.effectiveSettled }
                total += max(0.0, monthlyFee * activeMonths - tuitionSettled)
                total += max(0.0, admFee - admSettled)
            }
            return total.roundToLong()
        }

    fun findClassConfig(cls: String?): ClassConfig? {
        if (cls.isNullOrBlank()) return null
        classConfigs[cls]?.let { return it }
        return classConfigs.entries.firstOrNull { Formatters.isSameClass(it.key, cls) }?.value
    }

    fun can(permissionKey: String): Boolean = Permissions.hasPermission(session, permissionKey)

    fun computeStudentMonthBadges(st: StudentRecord): List<MonthFeeBadge> {
        val cfg = findClassConfig(st.studentClass)
        val startM = (cfg?.startMonth ?: 1) - 1
        val currentMonthIdx = Formatters.currentMonthOneBased() - 1
        val feePerMonth = st.agreedMonthlyFee ?: (cfg?.tuitionFee ?: 0.0)
        val tuitionSettled = studentPortal.transactions
            .filter { it.feeType == "Tuition Fee" }
            .sumOf { it.effectiveSettled }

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
}

class AppViewModel(application: Application) : AndroidViewModel(application) {
    private val store = SessionStore(application)
    private val repo = SupabaseRepository(store)

    private val _ui = MutableStateFlow(
        AppUiState(
            isConfigured = store.isConfigured(),
            isUsingBuiltInConfig = store.isUsingBuiltInConfig(),
            themePref = store.getThemePreference(),
            school = store.loadSchoolCache() ?: SchoolSettings()
        )
    )
    val ui: StateFlow<AppUiState> = _ui.asStateFlow()

    init {
        bootstrap()
    }

    private fun bootstrap() {
        val savedSession = store.loadSession()
        _ui.update {
            it.copy(
                initialized = true,
                session = savedSession,
                isConfigured = store.isConfigured(),
                isUsingBuiltInConfig = store.isUsingBuiltInConfig()
            )
        }
        if (store.isConfigured()) {
            refreshSchoolBrand()
            if (savedSession != null) {
                refreshPortalData(savedSession)
            }
        }
    }

    fun setTheme(pref: ThemePreference) {
        store.setThemePreference(pref)
        _ui.update { it.copy(themePref = pref) }
    }

    fun clearAuthError() {
        _ui.update { it.copy(authError = null) }
    }

    fun dismissToast() {
        _ui.update { it.copy(toastMessage = null) }
    }

    fun showToast(msg: String, isError: Boolean = false) {
        _ui.update { it.copy(toastMessage = msg, toastIsError = isError) }
    }

    fun saveServerConfig(url: String, anonKey: String) {
        val cleanUrl = url.trim().trimEnd('/')
        val cleanKey = anonKey.trim()
        if (!cleanUrl.startsWith("https://") || cleanKey.length < 20) {
            showToast("Sothik Supabase URL (https://...) ar Anon Key dao!", isError = true)
            return
        }
        store.saveCustomSupabaseConfig(cleanUrl, cleanKey)
        _ui.update { it.copy(isConfigured = true, authError = null) }
        showToast("Supabase server connected!")
        refreshSchoolBrand()
    }

    fun refreshSchoolBrand() {
        viewModelScope.launch {
            val fresh = repo.fetchSchoolSettings(_ui.value.session?.accessToken)
            if (fresh != null) {
                store.saveSchoolCache(fresh)
                _ui.update { it.copy(school = fresh) }
            }
        }
    }

    fun loginAdmin(email: String, password: String) {
        if (email.isBlank() || password.isBlank()) {
            _ui.update { it.copy(authError = "ইমেইল এবং পাসওয়ার্ড দিন।") }
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true, authError = null) }
            val result = repo.adminLogin(email, password)
            result.onSuccess { session ->
                store.saveSession(session)
                _ui.update { it.copy(session = session, isSubmitting = false, authError = null) }
                refreshPortalData(session)
            }.onFailure { err ->
                _ui.update { it.copy(isSubmitting = false, authError = err.message ?: "Login failed") }
            }
        }
    }

    fun loginTeacher(phone: String, password: String) {
        if (phone.isBlank() || password.isBlank()) {
            _ui.update { it.copy(authError = "মোবাইল নম্বর এবং পাসওয়ার্ড দিন।") }
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true, authError = null) }
            val result = repo.teacherLogin(phone, password)
            result.onSuccess { session ->
                store.saveSession(session)
                _ui.update { it.copy(session = session, isSubmitting = false, authError = null) }
                refreshPortalData(session)
            }.onFailure { err ->
                _ui.update { it.copy(isSubmitting = false, authError = err.message ?: "Login failed") }
            }
        }
    }

    fun loginStudent(uniqueId: String, dob: String) {
        if (uniqueId.isBlank() || dob.isBlank()) {
            _ui.update { it.copy(authError = "ইউনিক আইডি এবং জন্মতারিখ দিন।") }
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true, authError = null) }
            val result = repo.studentLogin(uniqueId, dob)
            result.onSuccess { session ->
                store.saveSession(session)
                _ui.update { it.copy(session = session, isSubmitting = false, authError = null) }
                refreshPortalData(session)
            }.onFailure { err ->
                _ui.update { it.copy(isSubmitting = false, authError = err.message ?: "Login failed") }
            }
        }
    }

    fun refreshAll() {
        val current = _ui.value.session ?: return
        refreshPortalData(current)
    }

    private fun refreshPortalData(session: UserSession) {
        viewModelScope.launch {
            _ui.update { it.copy(isLoading = true) }
            try {
                if (session.role == UserRole.STUDENT && session.student != null) {
                    val schoolDef = async { repo.fetchSchoolSettings() }
                    val cfgDef = async { repo.fetchClassConfigs() }
                    val noticeDef = async { repo.fetchNotices() }
                    val bundleDef = async { repo.fetchStudentPortalData(session.student.id) }

                    val freshSchool = schoolDef.await()
                    if (freshSchool != null) store.saveSchoolCache(freshSchool)

                    _ui.update {
                        it.copy(
                            school = freshSchool ?: it.school,
                            classConfigs = cfgDef.await(),
                            notices = noticeDef.await(),
                            studentPortal = bundleDef.await(),
                            isLoading = false
                        )
                    }
                } else {
                    // Sync teacher permissions live so Admin toggles apply immediately
                    var activeSession = session
                    if (session.role == UserRole.TEACHER && session.teacher != null) {
                        val freshTeacher = repo.fetchFreshTeacher(session.teacher.id)
                        if (freshTeacher != null) {
                            if (!freshTeacher.isActive) {
                                logout()
                                showToast("আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।", isError = true)
                                return@launch
                            }
                            activeSession = session.copy(teacher = freshTeacher)
                            store.saveSession(activeSession)
                        }
                    }

                    val token = activeSession.accessToken.ifBlank { null }
                    val schoolDef = async { repo.fetchSchoolSettings(token) }
                    val studentsDef = async { repo.fetchStudents(token) }
                    val staffDef = async {
                        if (Permissions.hasPermission(activeSession, "staff") || activeSession.role == UserRole.ADMIN) {
                            repo.fetchStaff(token)
                        } else emptyList()
                    }
                    val txDef = async { repo.fetchTransactions(token) }
                    val noticesDef = async { repo.fetchNotices(token) }
                    val cfgDef = async { repo.fetchClassConfigs(token) }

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
                            isLoading = false
                        )
                    }
                }
            } catch (e: Exception) {
                _ui.update { it.copy(isLoading = false) }
                showToast("ডাটা লোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।", isError = true)
            }
        }
    }

    fun publishNotice(title: String, content: String, targetClass: String, onDone: () -> Unit) {
        if (title.isBlank() || content.isBlank()) {
            showToast("নোটিশের শিরোনাম ও বিস্তারিত আবশ্যক!", isError = true)
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.publishNotice(
                title = title,
                content = content,
                targetClass = targetClass,
                publishDate = Formatters.todayIso(),
                token = _ui.value.session?.accessToken
            )
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("নতুন নোটিশ সফলভাবে পাবলিশ হয়েছে!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Notice publish failed", isError = true)
            }
        }
    }

    fun deleteNotice(id: Long) {
        viewModelScope.launch {
            val res = repo.deleteNotice(id, _ui.value.session?.accessToken)
            res.onSuccess {
                showToast("নোটিশ মুছে ফেলা হয়েছে!")
                _ui.update { state -> state.copy(notices = state.notices.filterNot { it.id == id }) }
            }.onFailure { err ->
                showToast(err.message ?: "Delete failed", isError = true)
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
                authError = null
            )
        }
        if (current?.role == UserRole.ADMIN && current.accessToken.isNotBlank()) {
            viewModelScope.launch { repo.logoutAdmin(current.accessToken) }
        }
    }
}
