package com.saifurx.ims.data

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

enum class UserRole { ADMIN, TEACHER, STUDENT }

enum class ThemePreference { SYSTEM, LIGHT, DARK }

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
    val medium: String = ""
)

data class ClassConfig(
    val className: String,
    val academicYear: String = "2026",
    val startMonth: Int = 1,
    val admissionFee: Double = 0.0,
    val tuitionFee: Double = 0.0,
    val exam1Fee: Double = 0.0,
    val exam2Fee: Double = 0.0,
    val exam3Fee: Double = 0.0,
    val customFee: Double = 0.0
)

data class StudentRecord(
    val id: Long,
    val uniqueId: String = "",
    val rollNo: Int = 0,
    val name: String = "",
    val fatherName: String = "",
    val motherName: String = "",
    val dob: String = "",
    val studentClass: String = "",
    val phone: String = "",
    val bloodGroup: String = "",
    val address: String = "",
    val gender: String = "Male",
    val photoUrl: String = "",
    val status: String = "Active",
    val passoutYear: String = "",
    val tcReason: String = "",
    val agreedMonthlyFee: Double? = null,
    val agreedAdmissionFee: Double? = null
) {
    val isActive: Boolean
        get() = status.isBlank() || status.trim().equals("active", ignoreCase = true)
}

data class StaffRecord(
    val id: Long,
    val name: String = "",
    val role: String = "Teacher",
    val phone: String = "",
    val salary: Double = 0.0,
    val status: String = "Active",
    val permissionsJson: String = "{}"
) {
    val isActive: Boolean
        get() = status.isBlank() || status.trim().equals("active", ignoreCase = true)
}

data class ErpTransaction(
    val id: Long,
    val studentId: Long,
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

data class NoticeRecord(
    val id: Long,
    val title: String = "",
    val content: String = "",
    val targetClass: String = "All",
    val publishDate: String = ""
)

data class AttendanceRecord(
    val id: Long = 0L,
    val studentId: Long = 0L,
    val className: String = "",
    val date: String = "",
    val status: String = ""
)

data class MarksheetRecord(
    val id: Long = 0L,
    val studentId: Long = 0L,
    val className: String = "",
    val examName: String = "",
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
    val marksheets: List<MarksheetRecord> = emptyList()
)

data class UserSession(
    val role: UserRole,
    val adminEmail: String = "",
    val accessToken: String = "",
    val refreshToken: String = "",
    val teacher: StaffRecord? = null,
    val student: StudentRecord? = null
)

object Formatters {
    val MONTHS_SHORT = listOf(
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    )

    val DEFAULT_CLASSES = listOf(
        "Nursery", "KG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5",
        "Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12"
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

    fun todayIso(): String {
        return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    }

    fun currentMonthOneBased(): Int {
        return Calendar.getInstance().get(Calendar.MONTH) + 1
    }

    fun isSameClass(c1: String?, c2: String?): Boolean {
        if (c1.isNullOrBlank() || c2.isNullOrBlank()) return false
        return c1.trim().equals(c2.trim(), ignoreCase = true)
    }
}
