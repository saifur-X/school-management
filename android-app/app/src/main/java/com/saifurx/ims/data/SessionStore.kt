package com.saifurx.ims.data

import android.content.Context
import com.saifurx.ims.BuildConfig
import org.json.JSONObject

class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("ims_native_prefs", Context.MODE_PRIVATE)

    fun getThemePreference(): ThemePreference {
        return when (prefs.getString("theme_pref", "SYSTEM")) {
            "LIGHT" -> ThemePreference.LIGHT
            "DARK" -> ThemePreference.DARK
            else -> ThemePreference.SYSTEM
        }
    }

    fun setThemePreference(pref: ThemePreference) {
        prefs.edit().putString("theme_pref", pref.name).apply()
    }

    fun isBiometricLockEnabled(): Boolean {
        return prefs.getBoolean("biometric_lock_enabled", true)
    }

    fun setBiometricLockEnabled(enabled: Boolean) {
        prefs.edit().putBoolean("biometric_lock_enabled", enabled).apply()
    }

    fun getSupabaseUrl(): String {
        val buildVal = BuildConfig.SUPABASE_URL.trim().trimEnd('/')
        if (buildVal.isNotBlank()) return buildVal
        return (prefs.getString("custom_supabase_url", "") ?: "").trim().trimEnd('/')
    }

    fun getSupabaseAnonKey(): String {
        val buildVal = BuildConfig.SUPABASE_ANON_KEY.trim()
        if (buildVal.isNotBlank()) return buildVal
        return (prefs.getString("custom_supabase_key", "") ?: "").trim()
    }

    fun isUsingBuiltInConfig(): Boolean {
        return BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_ANON_KEY.isNotBlank()
    }

    fun isConfigured(): Boolean {
        return getSupabaseUrl().startsWith("https://") && getSupabaseAnonKey().length > 20
    }

    fun saveCustomSupabaseConfig(url: String, anonKey: String) {
        prefs.edit()
            .putString("custom_supabase_url", url.trim().trimEnd('/'))
            .putString("custom_supabase_key", anonKey.trim())
            .apply()
    }

    fun saveSchoolCache(school: SchoolSettings) {
        val json = JSONObject().apply {
            put("school_name", school.schoolName)
            put("address", school.address)
            put("phone", school.phone)
            put("alternate_phone", school.alternatePhone)
            put("email", school.email)
            put("website", school.website)
            put("logo_url", school.logoUrl)
            put("cover_url", school.coverUrl)
            put("estd_year", school.estdYear)
            put("reg_no", school.regNo)
            put("principal_name", school.principalName)
            put("board", school.board)
            put("medium", school.medium)
            put("upi_id", school.upiId)
        }
        prefs.edit().putString("school_cache", json.toString()).apply()
    }

    fun loadSchoolCache(): SchoolSettings? {
        val raw = prefs.getString("school_cache", null) ?: return null
        return try {
            val o = JSONObject(raw)
            SchoolSettings(
                schoolName = o.optString("school_name", ""),
                address = o.optString("address", ""),
                phone = o.optString("phone", ""),
                alternatePhone = o.optString("alternate_phone", ""),
                email = o.optString("email", ""),
                website = o.optString("website", ""),
                logoUrl = o.optString("logo_url", ""),
                coverUrl = o.optString("cover_url", ""),
                estdYear = o.optString("estd_year", ""),
                regNo = o.optString("reg_no", ""),
                principalName = o.optString("principal_name", ""),
                board = o.optString("board", ""),
                medium = o.optString("medium", ""),
                upiId = o.optString("upi_id", "")
            )
        } catch (_: Exception) {
            null
        }
    }

    fun saveSession(session: UserSession) {
        val root = JSONObject().apply {
            put("role", session.role.name)
            put("adminEmail", session.adminEmail)
            put("accessToken", session.accessToken)
            put("refreshToken", session.refreshToken)
            session.teacher?.let { t ->
                put("teacher", JSONObject().apply {
                    put("id", t.id)
                    put("name", t.name)
                    put("role", t.role)
                    put("phone", t.phone)
                    put("salary", t.salary)
                    put("status", t.status)
                    put("permissionsJson", t.permissionsJson)
                })
            }
            session.student?.let { s ->
                put("student", JSONObject().apply {
                    put("id", s.id)
                    put("unique_id", s.uniqueId)
                    put("roll_no", s.rollNo)
                    put("name", s.name)
                    put("father_name", s.fatherName)
                    put("mother_name", s.motherName)
                    put("dob", s.dob)
                    put("student_class", s.studentClass)
                    put("phone", s.phone)
                    put("blood_group", s.bloodGroup)
                    put("address", s.address)
                    put("gender", s.gender)
                    put("photo_url", s.photoUrl)
                    put("status", s.status)
                    if (s.agreedMonthlyFee != null) put("agreed_monthly_fee", s.agreedMonthlyFee)
                    if (s.agreedAdmissionFee != null) put("agreed_admission_fee", s.agreedAdmissionFee)
                })
            }
        }
        prefs.edit().putString("user_session", root.toString()).apply()
    }

    fun loadSession(): UserSession? {
        val raw = prefs.getString("user_session", null) ?: return null
        return try {
            val o = JSONObject(raw)
            val role = UserRole.valueOf(o.getString("role"))
            val teacher = o.optJSONObject("teacher")?.let { t ->
                StaffRecord(
                    id = t.optString("id", "").takeIf { it != "0" && it != "null" } ?: "",
                    name = t.optString("name", ""),
                    role = t.optString("role", "Teacher"),
                    phone = t.optString("phone", ""),
                    salary = t.optDouble("salary", 0.0),
                    status = t.optString("status", "Active"),
                    permissionsJson = t.optString("permissionsJson", "{}")
                )
            }
            val student = o.optJSONObject("student")?.let { s ->
                StudentRecord(
                    id = s.optString("id", "").takeIf { it != "0" && it != "null" } ?: "",
                    uniqueId = s.optString("unique_id", ""),
                    rollNo = s.optInt("roll_no", 0),
                    name = s.optString("name", ""),
                    fatherName = s.optString("father_name", ""),
                    motherName = s.optString("mother_name", ""),
                    dob = s.optString("dob", ""),
                    studentClass = s.optString("student_class", ""),
                    phone = s.optString("phone", ""),
                    bloodGroup = s.optString("blood_group", ""),
                    address = s.optString("address", ""),
                    gender = s.optString("gender", "Male"),
                    photoUrl = s.optString("photo_url", ""),
                    status = s.optString("status", "Active"),
                    agreedMonthlyFee = if (s.has("agreed_monthly_fee") && !s.isNull("agreed_monthly_fee")) s.optDouble("agreed_monthly_fee") else null,
                    agreedAdmissionFee = if (s.has("agreed_admission_fee") && !s.isNull("agreed_admission_fee")) s.optDouble("agreed_admission_fee") else null
                )
            }
            if (role == UserRole.STUDENT && (student == null || student.id.isBlank())) return null
            if (role == UserRole.TEACHER && (teacher == null || teacher.id.isBlank())) return null
            UserSession(
                role = role,
                adminEmail = o.optString("adminEmail", ""),
                accessToken = o.optString("accessToken", ""),
                refreshToken = o.optString("refreshToken", ""),
                teacher = teacher,
                student = student
            )
        } catch (_: Exception) {
            null
        }
    }

    fun clearSession() {
        prefs.edit().remove("user_session").apply()
    }
}
