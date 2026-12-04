package com.saifurx.ims.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.saifurx.ims.data.AttendanceRecord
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
import com.saifurx.ims.data.SchoolSettings
import com.saifurx.ims.data.SessionStore
import com.saifurx.ims.data.StaffRecord
import com.saifurx.ims.data.StudentPortalBundle
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.SubjectConfig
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
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.roundToLong
import kotlin.random.Random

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

    // Phase 2: Attendance state
    val dailyAttendance: Map<Long, String> = emptyMap(),
    val monthlyAttendance: List<AttendanceRecord> = emptyList(),
    val dayType: String = "Class Day",
    val attendanceLoading: Boolean = false,

    // Phase 4: Mark Entry state
    val classMarks: Map<Long, Map<String, Int>> = emptyMap(),
    val marksLoading: Boolean = false,

    // Global status & feedback
    val isLoading: Boolean = false,
    val isSubmitting: Boolean = false,
    val authError: String? = null,
    val toastMessage: String? = null,
    val toastIsError: Boolean = false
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
                    val otherTx = studentTx.filter { it.feeType == head }
                    if (otherTx.isNotEmpty()) {
                        val expected = Formatters.expectedFeeForHead(head, cfg, monthlyFee, admFee).let {
                            if (it > 0.0) it else otherTx.first().amount
                        }
                        val settled = otherTx.sumOf { it.effectiveSettled }
                        val due = max(0.0, expected - settled)
                        if (due > 0.0) list.add(PendingDueItem(st, head, due))
                    }
                }
            }
            return list
        }

    val totalPendingDue: Long
        get() = pendingDuesList.sumOf { it.pendingAmount }.roundToLong()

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

    private fun token(): String? = _ui.value.session?.accessToken?.ifBlank { null }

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
            if (savedSession != null) refreshPortalData(savedSession)
        }
    }

    fun setTheme(pref: ThemePreference) {
        store.setThemePreference(pref)
        _ui.update { it.copy(themePref = pref) }
    }

    fun clearAuthError() = _ui.update { it.copy(authError = null) }
    fun dismissToast() = _ui.update { it.copy(toastMessage = null) }
    fun showToast(msg: String, isError: Boolean = false) =
        _ui.update { it.copy(toastMessage = msg, toastIsError = isError) }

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
            val fresh = repo.fetchSchoolSettings(token())
            if (fresh != null) {
                store.saveSchoolCache(fresh)
                _ui.update { it.copy(school = fresh) }
            }
        }
    }

    // ==================== AUTH ====================

    fun loginAdmin(email: String, password: String) {
        if (email.isBlank() || password.isBlank()) {
            _ui.update { it.copy(authError = "ইমেইল এবং পাসওয়ার্ড দিন।") }
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true, authError = null) }
            repo.adminLogin(email, password).onSuccess { session ->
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
            repo.teacherLogin(phone, password).onSuccess { session ->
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
            repo.studentLogin(uniqueId, dob).onSuccess { session ->
                store.saveSession(session)
                _ui.update { it.copy(session = session, isSubmitting = false, authError = null) }
                refreshPortalData(session)
            }.onFailure { err ->
                _ui.update { it.copy(isSubmitting = false, authError = err.message ?: "Login failed") }
            }
        }
    }

    fun changeAdminPassword(newPass: String, onDone: () -> Unit) {
        val tok = token()
        if (tok.isNullOrBlank()) {
            showToast("Re-login kore try koro.", isError = true)
            return
        }
        if (newPass.length < 6) {
            showToast("Password kompokkhe 6 character hote hobe!", isError = true)
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.updateAdminPassword(newPass, tok)
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Admin password successfully updated!")
                onDone()
            }.onFailure { err ->
                showToast(err.message ?: "Update failed", isError = true)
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
            viewModelScope.launch { repo.logoutAdmin(current.accessToken) }
        }
    }

    // ==================== REFRESH PORTAL ====================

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

                    val tok = activeSession.accessToken.ifBlank { null }
                    val schoolDef = async { repo.fetchSchoolSettings(tok) }
                    val studentsDef = async { repo.fetchStudents(tok) }
                    val staffDef = async {
                        if (Permissions.hasPermission(activeSession, "staff") || activeSession.role == UserRole.ADMIN) {
                            repo.fetchStaff(tok)
                        } else emptyList()
                    }
                    val txDef = async { repo.fetchTransactions(tok) }
                    val noticesDef = async { repo.fetchNotices(tok) }
                    val cfgDef = async { repo.fetchClassConfigs(tok) }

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
            } catch (_: Exception) {
                _ui.update { it.copy(isLoading = false) }
                showToast("ডাটা লোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।", isError = true)
            }
        }
    }

    // ==================== PHASE 2: STUDENTS CRUD, PROMOTION, STATUS, CSV ====================

    fun saveStudent(student: StudentRecord, isEditing: Boolean, onDone: () -> Unit) {
        if (student.name.isBlank() || student.studentClass.isBlank() || student.dob.isBlank()) {
            showToast("নাম, ক্লাস এবং জন্মতারিখ আবশ্যক!", isError = true)
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = if (isEditing && student.id > 0L) {
                repo.updateStudent(student, token())
            } else {
                val roll = _ui.value.nextRollForClass(student.studentClass)
                val uid = repo.getNextUniqueId(token())
                repo.insertStudent(student, roll, uid, token())
            }
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast(if (isEditing) "স্টুডেন্ট প্রোফাইল আপডেট হয়েছে!" else "নতুন স্টুডেন্ট ভর্তি সম্পন্ন!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Save failed", isError = true)
            }
        }
    }

    fun updateStudentStatus(student: StudentRecord, newStatus: String, reason: String, onDone: () -> Unit) {
        viewModelScope.launch {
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
                showToast("স্টুডেন্ট $newStatus হিসেবে সেভ হয়েছে!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Status update failed", isError = true)
            }
        }
    }

    fun deleteStudent(student: StudentRecord) {
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.deleteStudentCascade(student.id, token())
            if (res.isSuccess) {
                val remaining = _ui.value.activeStudents.filter {
                    Formatters.isSameClass(it.studentClass, student.studentClass) && it.id != student.id
                }
                remaining.forEachIndexed { idx, st ->
                    repo.updateStudentFields(st.id, JSONObject().put("roll_no", idx + 1), token())
                }
                showToast("স্টুডেন্ট মুছে ফেলা হয়েছে!")
                refreshAll()
            } else {
                showToast(res.exceptionOrNull()?.message ?: "Delete failed", isError = true)
            }
            _ui.update { it.copy(isSubmitting = false) }
        }
    }

    fun promoteClass(currentClass: String) {
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val classSts = _ui.value.activeStudents.filter { Formatters.isSameClass(it.studentClass, currentClass) }
            if (classSts.isEmpty()) {
                _ui.update { it.copy(isSubmitting = false) }
                showToast("এই ক্লাসে কোনো অ্যাক্টিভ স্টুডেন্ট নেই!", isError = true)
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
                showToast("Class 12-এর সবাই Passout হয়েছে!")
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
                showToast("$currentClass থেকে $targetClass আপগ্রেড সম্পন্ন!")
            }
            _ui.update { it.copy(isSubmitting = false) }
            refreshAll()
        }
    }

    fun importStudentsFromCsvText(csvText: String) {
        viewModelScope.launch {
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
        viewModelScope.launch {
            _ui.update { it.copy(attendanceLoading = true) }
            try {
                val recordsDef = async { repo.fetchDailyAttendance(className, date, token()) }
                val dayDef = async { repo.fetchDayType(date, token()) }
                _ui.update {
                    it.copy(
                        dailyAttendance = recordsDef.await(),
                        dayType = dayDef.await(),
                        attendanceLoading = false
                    )
                }
            } catch (_: Exception) {
                _ui.update { it.copy(attendanceLoading = false) }
            }
        }
    }

    fun loadMonthlyAttendance(className: String, yearMonth: String) {
        if (className.isBlank() || yearMonth.isBlank()) return
        viewModelScope.launch {
            _ui.update { it.copy(attendanceLoading = true) }
            try {
                val list = repo.fetchMonthlyAttendance(className, yearMonth, token())
                _ui.update { it.copy(monthlyAttendance = list, attendanceLoading = false) }
            } catch (_: Exception) {
                _ui.update { it.copy(attendanceLoading = false) }
            }
        }
    }

    fun setDayType(date: String, type: String) {
        _ui.update { it.copy(dayType = type) }
        viewModelScope.launch {
            repo.saveDayType(date, type, token())
            showToast("আজকের দিনটি \"$type\" হিসেবে চিহ্নিত হয়েছে!")
        }
    }

    fun markSingleAttendance(personId: Long, className: String, date: String, status: String) {
        _ui.update { state ->
            state.copy(dailyAttendance = state.dailyAttendance + (personId to status))
        }
        viewModelScope.launch {
            val res = repo.upsertAttendanceBatch(
                listOf(AttendanceRecord(studentId = personId, className = className, date = date, status = status)),
                token()
            )
            if (res.isFailure) showToast("Attendance save failed!", isError = true)
        }
    }

    fun markBulkAttendance(ids: List<Long>, className: String, date: String, status: String) {
        if (ids.isEmpty()) {
            showToast("উপস্থিতি মার্ক করার মতো কেউ নেই!", isError = true)
            return
        }
        val updated = _ui.value.dailyAttendance.toMutableMap()
        ids.forEach { updated[it] = status }
        _ui.update { it.copy(dailyAttendance = updated, isSubmitting = true) }

        viewModelScope.launch {
            val batch = ids.map { AttendanceRecord(studentId = it, className = className, date = date, status = status) }
            val res = repo.upsertAttendanceBatch(batch, token())
            _ui.update { it.copy(isSubmitting = false) }
            if (res.isSuccess) showToast("সবাইকে সফলভাবে $status মার্ক করা হয়েছে!")
            else showToast("Bulk attendance failed!", isError = true)
        }
    }

    // ==================== PHASE 3: ERP BILLING, CLASS CONFIG, STAFF ====================

    fun saveStudentAgreedFees(studentId: Long, monthlyFee: Double, admissionFee: Double) {
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val payload = JSONObject().apply {
                put("agreed_monthly_fee", monthlyFee)
                put("agreed_admission_fee", admissionFee)
            }
            val res = repo.updateStudentFields(studentId, payload, token())
            _ui.update { it.copy(isSubmitting = false) }
            if (res.isSuccess) {
                showToast("স্টুডেন্টের নির্দিষ্ট ফিস প্রোফাইল সেভ হয়েছে!")
                refreshAll()
            } else {
                showToast("Fee override save failed!", isError = true)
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
            showToast("সঠিক অ্যামাউন্ট বা ডিসকাউন্ট দিন!", isError = true)
            return
        }
        viewModelScope.launch {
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
                showToast("অফিসিয়াল রসিদ তৈরি হয়েছে!")
                onReceiptReady(doc)
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Payment failed", isError = true)
            }
        }
    }

    fun updateTransaction(tx: ErpTransaction, onDone: () -> Unit) {
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.updateTransaction(tx, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("পেমেন্ট সফলভাবে আপডেট হয়েছে!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Update failed", isError = true)
            }
        }
    }

    fun saveClassConfig(config: ClassConfig) {
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.saveClassConfig(config, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("${config.className} configuration সেভ হয়েছে!")
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Save failed", isError = true)
            }
        }
    }

    fun saveStaff(staff: StaffRecord, perms: Map<String, Boolean>, onDone: () -> Unit) {
        if (staff.name.isBlank() || staff.phone.isBlank() || staff.password.isBlank()) {
            showToast("নাম, মোবাইল নম্বর ও পাসওয়ার্ড আবশ্যক!", isError = true)
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.saveStaff(staff, perms, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast(if (staff.id > 0L) "Staff profile updated!" else "New staff added!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Staff save failed", isError = true)
            }
        }
    }

    fun updateStaffAccess(staffId: Long, isActive: Boolean, perms: Map<String, Boolean>, onDone: () -> Unit) {
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val statusStr = if (isActive) "Active" else "Inactive"
            val res = repo.updateStaffPermissionsAndStatus(staffId, statusStr, perms, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("Staff permissions updated!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Access update failed", isError = true)
            }
        }
    }

    fun deleteStaff(staffId: Long) {
        viewModelScope.launch {
            val res = repo.deleteStaff(staffId, token())
            res.onSuccess {
                showToast("Staff removed.")
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Delete failed", isError = true)
            }
        }
    }

    // ==================== PHASE 4: MARK ENTRY, SCHOOL PROFILE, SYSTEM RESET ====================

    fun loadClassMarks(className: String, examName: String) {
        if (className.isBlank() || examName.isBlank()) return
        viewModelScope.launch {
            _ui.update { it.copy(marksLoading = true) }
            try {
                val map = repo.fetchClassMarksheets(className, examName, token())
                _ui.update { it.copy(classMarks = map, marksLoading = false) }
            } catch (_: Exception) {
                _ui.update { it.copy(classMarks = emptyMap(), marksLoading = false) }
            }
        }
    }

    fun updateLocalMark(studentId: Long, key: String, value: Int?) {
        _ui.update { state ->
            val current = state.classMarks[studentId]?.toMutableMap() ?: mutableMapOf()
            if (value == null) current.remove(key) else current[key] = value
            state.copy(classMarks = state.classMarks + (studentId to current))
        }
    }

    fun saveAllMarks(className: String, examName: String) {
        val data = _ui.value.classMarks
        if (data.isEmpty()) {
            showToast("কোনো মার্কস ইনপুট দেওয়া হয়নি!", isError = true)
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.saveMarksheetsBatch(className, examName, data, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                showToast("সব মার্কস ডাটাবেসে সেভ হয়েছে!")
            }.onFailure { err ->
                showToast(err.message ?: "Marks save failed", isError = true)
            }
        }
    }

    fun saveSchoolProfile(updated: SchoolSettings, onDone: () -> Unit) {
        if (updated.schoolName.isBlank()) {
            showToast("School name আবশ্যক!", isError = true)
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.saveSchoolSettings(updated, token())
            _ui.update { it.copy(isSubmitting = false) }
            res.onSuccess {
                store.saveSchoolCache(updated)
                _ui.update { it.copy(school = updated) }
                showToast("স্কুল প্রোফাইল আপডেট হয়েছে!")
                onDone()
            }.onFailure { err ->
                showToast(err.message ?: "Profile save failed", isError = true)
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
            showToast("Admin session পাওয়া যায়নি!", isError = true)
            return
        }
        if (!selection.hasAnySelected) {
            showToast("অন্তত ১টি অপশন সিলেক্ট করো!", isError = true)
            return
        }
        if (confirmText.trim().uppercase() != "RESET") {
            showToast("Confirm korte 'RESET' likho!", isError = true)
            return
        }
        if (adminPassword.isBlank()) {
            showToast("Admin password dao!", isError = true)
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val verify = repo.adminLogin(email, adminPassword)
            if (verify.isFailure) {
                _ui.update { it.copy(isSubmitting = false) }
                showToast("ভুল অ্যাডমিন পাসওয়ার্ড!", isError = true)
                return@launch
            }
            val freshToken = verify.getOrNull()?.accessToken ?: token().orEmpty()
            val resetRes = repo.performSystemReset(selection, freshToken)
            _ui.update { it.copy(isSubmitting = false) }
            resetRes.onSuccess {
                showToast("System reset successfully completed!")
                onDone()
                refreshAll()
            }.onFailure { err ->
                showToast(err.message ?: "Reset failed", isError = true)
            }
        }
    }

    // ==================== NOTICES ====================

    fun publishNotice(title: String, content: String, targetClass: String, onDone: () -> Unit) {
        if (title.isBlank() || content.isBlank()) {
            showToast("নোটিশের শিরোনাম ও বিস্তারিত আবশ্যক!", isError = true)
            return
        }
        viewModelScope.launch {
            _ui.update { it.copy(isSubmitting = true) }
            val res = repo.publishNotice(title, content, targetClass, Formatters.todayIso(), token())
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
            val res = repo.deleteNotice(id, token())
            res.onSuccess {
                showToast("নোটিশ মুছে ফেলা হয়েছে!")
                _ui.update { state -> state.copy(notices = state.notices.filterNot { it.id == id }) }
            }.onFailure { err ->
                showToast(err.message ?: "Delete failed", isError = true)
            }
        }
    }
}
