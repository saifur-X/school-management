package com.saifurx.ims.data

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

enum class UserRole { ADMIN, TEACHER, STUDENT }

enum class ThemePreference { SYSTEM, LIGHT, DARK }

data class SubjectConfig(
    val name: String = "",
    val oral: Int = 20,
    val theory: Int = 80
) {
    val maxTotal: Int get() = oral + theory
}

data class SchoolSettings(
    val schoolName: String = "",
    val address: String = "",
    val phone: String = "",
    val alternatePhone: String = "",
    val email: String = "",
    val website: String = "",
    val logoUrl: String = "",
    val coverUrl: String = "",
    val estdYear: String = "",
    val regNo: String = "",
    val principalName: String = "",
    val board: String = "",
    val medium: String = "",
    val upiId: String = ""
)

data class SoftwareBrandConfig(
    val softwareName: String = "i MS School ERP",
    val softwareLogoUrl: String = "",
    val softwareTagline: String = "Cloud School Management Platform",
    val maintenanceMode: Boolean = false,
    val maintenanceMessage: String = "System is undergoing scheduled technical maintenance. All school data is safe.",
    val supportName: String = "Software Provider",
    val supportPhone: String = ""
)

data class TemplatePalette(
    val id: String,
    val name: String,
    val primaryHex: String,
    val accentHex: String
)

data class TemplateSettings(
    val idCardTemplate: String = "royal_navy",
    val marksheetTemplate: String = "imperial_gold",
    val academicSession: String = "2026-27",
    val schoolMotto: String = "Knowledge · Discipline · Excellence",
    val principalLabel: String = "Principal / Headmaster",
    val showSeal: Boolean = true
)

object TemplateCatalog {
    val ID_CARD_THEMES = listOf(
        TemplatePalette("royal_navy", "Royal Navy", "#0F2744", "#C9A227"),
        TemplatePalette("emerald_pine", "Emerald Heritage", "#0E1F1C", "#0D6E5E"),
        TemplatePalette("crimson_scholar", "Oxford Crimson", "#5C1A24", "#B8892D"),
        TemplatePalette("swiss_ivory", "Swiss Minimal", "#1E293B", "#1D4ED8"),
        TemplatePalette("heritage_amber", "Heritage Amber", "#232830", "#B45309"),
        TemplatePalette("executive_indigo", "Executive Indigo", "#111827", "#3730A3")
    )

    val MARKSHEET_THEMES = listOf(
        TemplatePalette("imperial_gold", "Imperial Gold", "#0F2744", "#B5891B"),
        TemplatePalette("modern_pine", "Modern Pine", "#0E1F1C", "#0D6E5E"),
        TemplatePalette("oxford_crimson", "Oxford Honours", "#5C1A24", "#A97C24"),
        TemplatePalette("swiss_clean", "Swiss Ink-Saver", "#0F172A", "#1D4ED8"),
        TemplatePalette("heritage_scroll", "Heritage Parchment", "#2B2118", "#B45309")
    )

    fun idTheme(id: String): TemplatePalette =
        ID_CARD_THEMES.firstOrNull { it.id == id } ?: ID_CARD_THEMES.first()

    fun marksheetTheme(id: String): TemplatePalette =
        MARKSHEET_THEMES.firstOrNull { it.id == id } ?: MARKSHEET_THEMES.first()
}

data class SchoolRouteInfo(
    val clientCode: String,
    val schoolPrefix: String = "",
    val schoolName: String = "",
    val principalName: String = "",
    val adminLoginId: String = "",
    val adminPasswordHash: String = "",
    val supabaseUrl: String = "",
    val supabaseAnonKey: String = "",
    val dbQuotaMb: Int = 500,
    val hasCustomDb: Boolean = false,
    val status: String = "active",
    val expiryDate: String = "",
    val plan: String = "Pro",
    val profileEditAllowed: Boolean = false,
    val templateSettings: TemplateSettings = TemplateSettings()
)

data class SavedAccountEntry(
    val userId: String,
    val role: UserRole,
    val schoolPrefix: String = "",
    val clientCode: String = "",
    val initials: String = ""
)

data class CalendarEventRecord(
    val id: String = "",
    val clientCode: String = "",
    val title: String = "",
    val eventDate: String = "",
    val category: String = "Event",
    val note: String = ""
)

data class VisitorLogRecord(
    val id: String = "",
    val clientCode: String = "",
    val passNo: String = "",
    val name: String = "",
    val phone: String = "",
    val purpose: String = "Parent Inquiry",
    val meetingWith: String = "Principal",
    val idProof: String = "",
    val inTime: String = "",
    val outTime: String = "",
    val visitDate: String = "",
    val status: String = "Inside"
)

data class LibraryBookRecord(
    val id: String = "",
    val clientCode: String = "",
    val title: String = "",
    val author: String = "",
    val code: String = "",
    val copies: Int = 1
)

data class LibraryIssueRecord(
    val id: String = "",
    val clientCode: String = "",
    val bookId: String = "",
    val bookTitle: String = "",
    val studentName: String = "",
    val issuedAt: String = "",
    val dueDate: String = "",
    val returned: Boolean = false,
    val returnedAt: String = ""
)

data class SchoolLicenseRecord(
    val id: String = "",
    val clientCode: String = "",
    val schoolPrefix: String = "",
    val adminLoginId: String = "",
    val adminPasswordHash: String = "",
    val licenseKey: String = "",
    val schoolName: String = "",
    val logoUrl: String = "",
    val coverUrl: String = "",
    val estdYear: String = "",
    val principalName: String = "",
    val address: String = "",
    val city: String = "",
    val regNo: String = "",
    val board: String = "",
    val medium: String = "",
    val upiId: String = "",
    val contactName: String = "",
    val contactPhone: String = "",
    val alternatePhone: String = "",
    val contactEmail: String = "",
    val website: String = "",
    val supabaseUrl: String = "",
    val supabaseAnonKey: String = "",
    val dbQuotaMb: Int = 500,
    val plan: String = "Pro",
    val price: Double = 0.0,
    val status: String = "pending_activation",
    val expiryDate: String = "",
    val activationCount: Int = 0,
    val enabledModulesJson: String = "{}",
    val templateSettings: TemplateSettings = TemplateSettings(),
    val notes: String = ""
) {
    val hasPersonalDb: Boolean
        get() = supabaseUrl.trim().startsWith("https://") && supabaseAnonKey.trim().length > 20
}

data class DbTableSizeItem(
    val tableName: String,
    val rowEstimate: Long,
    val bytes: Long
)

data class SchoolStorageStats(
    val ok: Boolean = false,
    val status: String = "idle", // healthy | warning | critical | missing_db | error
    val source: String = "none", // exact_postgres | estimated | none
    val error: String = "",
    val quotaMb: Int = 500,
    val usedBytes: Long = 0L,
    val freeBytes: Long = 0L,
    val usedPct: Double = 0.0,
    val fileUsedBytes: Long = 0L,
    val totalRows: Long = 0L,
    val counts: Map<String, Long> = emptyMap(),
    val tables: List<DbTableSizeItem> = emptyList()
)

data class DeveloperControlsRecord(
    val softwareName: String = "i MS School ERP",
    val softwareLogoUrl: String = "",
    val softwareTagline: String = "Cloud School Management Platform",
    val devOwnerId: String = "OWNER",
    val devOwnerEmail: String = "",
    val devPasskeyHash: String = "",
    val devSupportName: String = "Software Provider",
    val devSupportPhone: String = "",
    val devSupportEmail: String = "",
    val maintenanceMode: Boolean = false,
    val maintenanceMessage: String = "System is undergoing scheduled technical maintenance. All school data is safe."
)

data class OwnerAuditLogItem(
    val id: String = "",
    val action: String = "",
    val actor: String = "Owner",
    val summary: String = "",
    val createdAt: String = ""
)

data class ClassConfig(
    val className: String,
    val academicYear: String = "2026",
    val startMonth: Int = 1,
    val subjects: List<SubjectConfig> = emptyList(),
    val admissionFee: Double = 1000.0,
    val tuitionFee: Double = 500.0,
    val exam1Fee: Double = 200.0,
    val exam2Fee: Double = 200.0,
    val exam3Fee: Double = 200.0,
    val customFee: Double = 0.0
)

data class StudentRecord(
    val id: String = "",
    val uniqueId: String = "",
    val rollNo: Int = 0,
    val name: String = "",
    val fatherName: String = "",
    val motherName: String = "",
    val dob: String = "",
    val studentClass: String = "Class 1",
    val phone: String = "",
    val bloodGroup: String = "",
    val address: String = "",
    val gender: String = "Male",
    val photoUrl: String = "",
    val aadharNo: String = "",
    val religion: String = "",
    val category: String = "General",
    val status: String = "Active",
    val passoutYear: String = "",
    val transferDate: String = "",
    val tcReason: String = "",
    val agreedMonthlyFee: Double? = null,
    val agreedAdmissionFee: Double? = null,
    val portalPasswordHash: String = "",
    val clientCode: String = "",
    val schoolPrefix: String = ""
) {
    val isActive: Boolean
        get() = status.isBlank() || status.trim().equals("active", ignoreCase = true)
}

data class StaffRecord(
    val id: String = "",
    val staffIdCode: String = "",
    val name: String = "",
    val role: String = "Teacher",
    val phone: String = "",
    val password: String = "",
    val passwordHash: String = "",
    val salary: Double = 0.0,
    val status: String = "Active",
    val permissionsJson: String = "{}",
    val clientCode: String = "",
    val schoolPrefix: String = ""
) {
    val isActive: Boolean
        get() = status.isBlank() || status.trim().equals("active", ignoreCase = true)
}

data class ErpTransaction(
    val id: String = "",
    val studentId: String = "",
    val feeType: String = "",
    val amount: Double = 0.0,
    val discount: Double = 0.0,
    val finalAmount: Double = 0.0,
    val paidAmount: Double? = null,
    val pendingAmount: Double = 0.0,
    val status: String = "Paid",
    val createdAt: String = ""
) {
    val effectivePaid: Double
        get() = paidAmount ?: finalAmount

    val effectiveSettled: Double
        get() = effectivePaid + discount
}

data class PendingDueItem(
    val student: StudentRecord,
    val feeType: String,
    val pendingAmount: Double
)

data class ReceiptLineItem(
    val feeType: String,
    val payable: Double,
    val discount: Double,
    val paid: Double
)

data class ReceiptDocument(
    val invoiceNo: String,
    val date: String,
    val student: StudentRecord,
    val items: List<ReceiptLineItem>,
    val totalPaid: Double
)

data class NoticeRecord(
    val id: String = "",
    val title: String = "",
    val content: String = "",
    val targetClass: String = "All",
    val publishDate: String = ""
)

data class AttendanceRecord(
    val id: String = "",
    val studentId: String = "",
    val className: String = "",
    val date: String = "",
    val status: String = ""
)

data class MarksheetRecord(
    val id: String = "",
    val studentId: String = "",
    val className: String = "",
    val examName: String = "",
    val marksMap: Map<String, Int> = emptyMap(),
    val subjectTotals: List<Pair<String, Int>> = emptyList()
)

data class ClassStrengthItem(
    val className: String,
    val count: Int
)

data class MonthFeeBadge(
    val shortMonth: String,
    val label: String,
    val subText: String = "",
    val kind: MonthBadgeKind
)

enum class MonthBadgeKind { PAID, PARTIAL, DUE, UPCOMING, NA }

data class StudentPortalBundle(
    val attendance: List<AttendanceRecord> = emptyList(),
    val transactions: List<ErpTransaction> = emptyList(),
    val marksheets: List<MarksheetRecord> = emptyList(),
    val upiPayments: List<UpiPaymentRequest> = emptyList(),
    val homework: List<HomeworkRecord> = emptyList(),
    val timetable: List<TimetableSlot> = emptyList()
)

data class FeeCategoryStatus(
    val feeType: String,
    val expected: Double,
    val settled: Double,
    val due: Double,
    val isPaid: Boolean,
    val isPendingVerification: Boolean
)

data class UpiPaymentRequest(
    val id: String = "",
    val studentId: String = "",
    val studentName: String = "",
    val studentClass: String = "",
    val feeType: String = "Tuition Fee",
    val amount: Double = 0.0,
    val utrNumber: String = "",
    val status: String = "Pending",
    val createdAt: String = "",
    val screenshotData: String = "",
    val screenshotUrl: String = "",
    val verifiedAt: String = ""
) {
    val hasScreenshot: Boolean
        get() = screenshotData.isNotBlank() || screenshotUrl.isNotBlank()
}

data class ExpenseRecord(
    val id: String = "",
    val title: String = "",
    val category: String = "General",
    val amount: Double = 0.0,
    val expenseDate: String = "",
    val notes: String = ""
)

data class PayrollRecord(
    val id: String = "",
    val staffId: String = "",
    val staffName: String = "",
    val staffRole: String = "Teacher",
    val salaryMonth: String = "",
    val baseSalary: Double = 0.0,
    val bonus: Double = 0.0,
    val deduction: Double = 0.0,
    val netSalary: Double = 0.0,
    val presentDays: Int = 0,
    val absentDays: Int = 0,
    val status: String = "Paid",
    val paidDate: String = ""
)

data class HomeworkRecord(
    val id: String = "",
    val className: String = "",
    val subject: String = "",
    val title: String = "",
    val description: String = "",
    val attachmentUrl: String = "",
    val dueDate: String = "",
    val teacherName: String = "",
    val createdAt: String = ""
)

data class TimetableSlot(
    val id: String = "",
    val className: String = "",
    val dayOfWeek: String = "Monday",
    val periodNo: Int = 1,
    val timeSlot: String = "",
    val subject: String = "",
    val teacherName: String = ""
)

data class StudentRankResult(
    val student: StudentRecord,
    val grandTotal: Int,
    val maxTotal: Int,
    val percentage: Double,
    val grade: String,
    val passed: Boolean,
    val rank: Int? // null if failed
)

data class UserSession(
    val role: UserRole,
    val adminEmail: String = "",
    val accessToken: String = "",
    val refreshToken: String = "",
    val isIdAuth: Boolean = false,
    val loginId: String = "",
    val clientCode: String = "",
    val schoolPrefix: String = "",
    val teacher: StaffRecord? = null,
    val student: StudentRecord? = null
)

data class ResetSelection(
    val students: Boolean = false,
    val erpTransactions: Boolean = false,
    val attendance: Boolean = false,
    val marksheets: Boolean = false,
    val notices: Boolean = false,
    val staff: Boolean = false,
    val classConfigs: Boolean = false,
    val schoolSettings: Boolean = false
) {
    val hasAnySelected: Boolean
        get() = students || erpTransactions || attendance || marksheets || notices || staff || classConfigs || schoolSettings
}


data class AdmitCardSubjectSlot(
    val subject: String,
    val date: String = "",
    val time: String = ""
)

data class AdmitCardConfig(
    val examName: String = "Annual Examination 2026",
    val startDate: String = "",
    val timing: String = "10:30 AM - 01:30 PM",
    val venue: String = "Main School Campus",
    val instructions: String = "1. Bring this Admit Card to every examination session.\n2. Report to the exam hall 15 minutes before the scheduled time.\n3. Electronic gadgets and calculators are strictly prohibited.",
    val schedule: List<AdmitCardSubjectSlot> = emptyList()
)

object Formatters {
    val MONTHS_SHORT = listOf(
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    )

    val MONTHS_FULL = listOf(
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    )

    val DEFAULT_CLASSES = listOf(
        "Nursery", "KG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5",
        "Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12"
    )

    val FEE_HEADS = listOf(
        "Admission Fee", "Tuition Fee", "Term 1 Exam Fee",
        "Term 2 Exam Fee", "Term 3 Exam Fee", "Custom Fee"
    )

    val BLOOD_GROUPS = listOf("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-")

    val STAFF_ROLES = listOf("Teacher", "Senior Teacher", "Assistant Teacher", "Accountant", "Clerk")

    val DAY_TYPES = listOf("Class Day", "Exam Day", "Class Off", "Holiday")

    val EXPENSE_CATEGORIES = listOf("Electricity", "Stationery", "Maintenance", "Salary", "Events", "Internet", "Misc")

    val WEEK_DAYS = listOf("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday")

    fun ordinal(n: Int): String {
        val mod100 = n % 100
        val suffix = when {
            mod100 in 11..13 -> "th"
            n % 10 == 1 -> "st"
            n % 10 == 2 -> "nd"
            n % 10 == 3 -> "rd"
            else -> "th"
        }
        return "$n$suffix"
    }

    fun computeClassRanks(
        students: List<StudentRecord>,
        subjects: List<SubjectConfig>,
        marksByStudent: Map<String, Map<String, Int>>
    ): Map<String, StudentRankResult> {
        val raw = students.map { st ->
            val m = marksByStudent[st.id].orEmpty()
            var grandTotal = 0
            var maxTotal = 0
            var hasFailed = false
            subjects.forEach { sub ->
                val subMax = sub.maxTotal
                val o = m["${sub.name}_oral"] ?: 0
                val t = m["${sub.name}_theory"] ?: 0
                val tot = o + t
                val pct = if (subMax > 0) (tot * 100.0 / subMax) else 0.0
                if (subMax > 0 && pct < 33.0) hasFailed = true
                grandTotal += tot
                maxTotal += subMax
            }
            val pct = if (maxTotal > 0) (grandTotal * 100.0 / maxTotal) else 0.0
            val passed = !hasFailed && maxTotal > 0 && grandTotal > 0
            val grade = if (hasFailed) "F" else calculateGrade(pct)
            StudentRankResult(st, grandTotal, maxTotal, pct, grade, passed, null)
        }
        val passedSorted = raw.filter { it.passed }.sortedByDescending { it.grandTotal }
        val rankMap = HashMap<String, Int>()
        var currentRank = 0
        var prevScore = -1
        passedSorted.forEachIndexed { idx, item ->
            if (item.grandTotal != prevScore) {
                currentRank = idx + 1
                prevScore = item.grandTotal
            }
            rankMap[item.student.id] = currentRank
        }
        return raw.associate { item ->
            item.student.id to item.copy(rank = rankMap[item.student.id])
        }
    }

    val NEXT_CLASS_MAP = mapOf(
        "Nursery" to "KG",
        "KG" to "Class 1",
        "Class 1" to "Class 2",
        "Class 2" to "Class 3",
        "Class 3" to "Class 4",
        "Class 4" to "Class 5",
        "Class 5" to "Class 6",
        "Class 6" to "Class 7",
        "Class 7" to "Class 8",
        "Class 8" to "Class 9",
        "Class 9" to "Class 10",
        "Class 10" to "Class 11",
        "Class 11" to "Class 12"
    )

    fun formatInr(amount: Long, withSymbol: Boolean = true): String {
        val negative = amount < 0
        val digits = kotlin.math.abs(amount).toString()
        val grouped = if (digits.length <= 3) {
            digits
        } else {
            val lastThree = digits.takeLast(3)
            val rest = digits.dropLast(3)
            val sb = StringBuilder()
            var count = 0
            for (i in rest.length - 1 downTo 0) {
                sb.append(rest[i])
                count++
                if (count == 2 && i > 0) {
                    sb.append(',')
                    count = 0
                }
            }
            sb.reverse().append(',').append(lastThree).toString()
        }
        val sign = if (negative) "-" else ""
        val prefix = if (withSymbol) "₹" else ""
        return "$sign$prefix$grouped"
    }

    fun todayIso(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    fun todayDisplay(): String = SimpleDateFormat("dd/MM/yyyy", Locale.ENGLISH).format(Date())

    fun currentYearMonth(): String = SimpleDateFormat("yyyy-MM", Locale.US).format(Date())

    fun currentYear(): String = SimpleDateFormat("yyyy", Locale.US).format(Date())

    fun currentMonthOneBased(): Int = Calendar.getInstance().get(Calendar.MONTH) + 1

    fun isSameClass(c1: String?, c2: String?): Boolean {
        if (c1.isNullOrBlank() || c2.isNullOrBlank()) return false
        return c1.trim().equals(c2.trim(), ignoreCase = true)
    }

    fun calculateGrade(pct: Double): String = when {
        pct >= 80.0 -> "A+"
        pct >= 70.0 -> "A"
        pct >= 60.0 -> "A-"
        pct >= 50.0 -> "B"
        pct >= 40.0 -> "C"
        pct >= 33.0 -> "D"
        else -> "F"
    }

    fun computeFeeCategoryStatuses(
        student: StudentRecord,
        config: ClassConfig?,
        transactions: List<ErpTransaction>,
        upiRequests: List<UpiPaymentRequest> = emptyList()
    ): List<FeeCategoryStatus> {
        val agreedMonthly = student.agreedMonthlyFee ?: (config?.tuitionFee ?: 0.0)
        val agreedAdmission = student.agreedAdmissionFee ?: (config?.admissionFee ?: 0.0)
        return FEE_HEADS.mapNotNull { head ->
            val expected = expectedFeeForHead(head, config, agreedMonthly, agreedAdmission)
            val settled = transactions
                .filter { it.feeType.equals(head, ignoreCase = true) }
                .sumOf { it.effectiveSettled }
            val due = kotlin.math.max(0.0, expected - settled)
            val isPaid = (expected > 0.0 && due <= 0.0) || (settled > 0.0 && due <= 0.0)
            val isPendingVer = !isPaid && upiRequests.any {
                it.feeType.equals(head, ignoreCase = true) && it.status.equals("Pending", ignoreCase = true)
            }
            if (expected > 0.0 || settled > 0.0 || isPendingVer || head == "Tuition Fee") {
                FeeCategoryStatus(
                    feeType = head,
                    expected = expected,
                    settled = settled,
                    due = if (isPaid) 0.0 else due,
                    isPaid = isPaid,
                    isPendingVerification = isPendingVer
                )
            } else {
                null
            }
        }
    }

    fun expectedFeeForHead(
        feeType: String,
        config: ClassConfig?,
        agreedMonthly: Double,
        agreedAdmission: Double
    ): Double {
        return when (feeType) {
            "Tuition Fee" -> {
                val startM = (config?.startMonth ?: 1).coerceIn(1, 12)
                val activeMonths = kotlin.math.max(1, currentMonthOneBased() - startM + 1)
                agreedMonthly * activeMonths
            }
            "Admission Fee" -> agreedAdmission
            "Term 1 Exam Fee" -> config?.exam1Fee ?: 0.0
            "Term 2 Exam Fee" -> config?.exam2Fee ?: 0.0
            "Term 3 Exam Fee" -> config?.exam3Fee ?: 0.0
            else -> config?.customFee ?: 0.0
        }
    }
}
