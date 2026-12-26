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

    fun isServiceRoleKey(rawKey: String): Boolean {
        val key = rawKey.trim()
        if (key.isBlank()) return false
        if (key.startsWith("sb_secret_")) return true
        val parts = key.split(".")
        if (parts.size != 3) return false
        return try {
            val payloadBytes = android.util.Base64.decode(
                parts[1],
                android.util.Base64.URL_SAFE or android.util.Base64.NO_WRAP or android.util.Base64.NO_PADDING
            )
            val payload = JSONObject(String(payloadBytes, Charsets.UTF_8))
            payload.optString("role", "") == "service_role"
        } catch (_: Exception) {
            false
        }
    }

    fun getMasterSupabaseUrl(): String {
        val buildVal = BuildConfig.SUPABASE_URL.trim().trimEnd('/')
        if (buildVal.isNotBlank()) return buildVal
        return (prefs.getString("custom_supabase_url", "") ?: "").trim().trimEnd('/')
    }

    fun getMasterSupabaseAnonKey(): String {
        val buildVal = BuildConfig.SUPABASE_ANON_KEY.trim()
        if (buildVal.isNotBlank()) return buildVal
        return (prefs.getString("custom_supabase_key", "") ?: "").trim()
    }

    fun getActiveSchoolCode(): String =
        (prefs.getString("active_school_code", "") ?: "").trim().uppercase()

    fun getActiveSchoolPrefix(): String =
        (prefs.getString("active_school_prefix", "") ?: "").trim().uppercase()

    fun hasActiveCustomDb(): Boolean {
        val u = (prefs.getString("active_school_url", "") ?: "").trim()
        val k = (prefs.getString("active_school_anon_key", "") ?: "").trim()
        return u.startsWith("https://") && k.length > 20 && !isServiceRoleKey(k)
    }

    fun saveActiveSchoolRoute(
        clientCode: String,
        supabaseUrl: String,
        supabaseAnonKey: String,
        schoolPrefix: String = ""
    ) {
        val cleanKey = supabaseAnonKey.trim()
        if (cleanKey.isNotBlank() && isServiceRoleKey(cleanKey)) {
            throw SecurityException("Security block: service_role key cannot be used in the app.")
        }
        val cleanCode = clientCode.trim().uppercase()
        val pfx = if (schoolPrefix.isNotBlank()) IdSystem.normalizeSchoolPrefix(schoolPrefix)
        else IdSystem.extractPrefixFromId(cleanCode)
        prefs.edit()
            .putString("active_school_code", cleanCode)
            .putString("active_school_prefix", pfx)
            .putString("active_school_url", supabaseUrl.trim().trimEnd('/'))
            .putString("active_school_anon_key", cleanKey)
            .apply()
    }

    fun clearActiveSchoolRoute() {
        prefs.edit()
            .remove("active_school_code")
            .remove("active_school_prefix")
            .remove("active_school_url")
            .remove("active_school_anon_key")
            .remove("school_cache")
            .remove("profile_edit_allowed")
            .remove("template_settings_cache")
            .apply()
    }

    fun getSupabaseUrl(): String {
        if (hasActiveCustomDb()) {
            return (prefs.getString("active_school_url", "") ?: "").trim().trimEnd('/')
        }
        return getMasterSupabaseUrl()
    }

    fun getSupabaseAnonKey(): String {
        if (hasActiveCustomDb()) {
            return (prefs.getString("active_school_anon_key", "") ?: "").trim()
        }
        return getMasterSupabaseAnonKey()
    }

    fun isUsingBuiltInConfig(): Boolean {
        return BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_ANON_KEY.isNotBlank()
    }

    fun isConfigured(): Boolean {
        return getSupabaseUrl().startsWith("https://") && getSupabaseAnonKey().length > 20
    }

    fun isMasterConfigured(): Boolean {
        return getMasterSupabaseUrl().startsWith("https://") && getMasterSupabaseAnonKey().length > 20
    }

    fun saveCustomSupabaseConfig(url: String, anonKey: String) {
        val cleanKey = anonKey.trim()
        if (isServiceRoleKey(cleanKey)) {
            throw SecurityException("Security block: service_role key cannot be used. Paste only the public anon key.")
        }
        prefs.edit()
            .putString("custom_supabase_url", url.trim().trimEnd('/'))
            .putString("custom_supabase_key", cleanKey)
            .apply()
    }

    // ==================== INSTAGRAM-STYLE SAVED ACCOUNTS (NO PASSWORDS!) ====================

    fun readSavedAccounts(): List<SavedAccountEntry> {
        val raw = prefs.getString("saved_accounts_v1", null) ?: return emptyList()
        return try {
            val arr = org.json.JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    val uid = o.optString("userId", "").trim().uppercase()
                    if (uid.isBlank()) continue
                    val role = runCatching { UserRole.valueOf(o.optString("role", "STUDENT")) }.getOrDefault(UserRole.STUDENT)
                    add(
                        SavedAccountEntry(
                            userId = uid,
                            role = role,
                            schoolPrefix = o.optString("schoolPrefix", ""),
                            clientCode = o.optString("clientCode", ""),
                            initials = o.optString("initials", uid.take(2))
                        )
                    )
                }
            }.take(5)
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveAccountToDevice(userId: String, displayLabel: String, role: UserRole, schoolPrefix: String, clientCode: String): List<SavedAccountEntry> {
        val cleanId = userId.trim().uppercase()
        if (cleanId.isBlank()) return readSavedAccounts()
        val initials = displayLabel.replace(Regex("[^A-Za-z0-9\\s]"), " ").trim()
            .split(Regex("\\s+")).filter { it.isNotBlank() }.take(2)
            .joinToString("") { it.first().toString() }.uppercase().ifBlank { cleanId.take(2) }
        val entry = SavedAccountEntry(
            userId = cleanId,
            role = role,
            schoolPrefix = schoolPrefix.ifBlank { IdSystem.extractPrefixFromId(cleanId) }.uppercase(),
            clientCode = clientCode.uppercase(),
            initials = initials.take(2)
        )
        val merged = (listOf(entry) + readSavedAccounts().filterNot { it.userId == cleanId }).take(5)
        persistSavedAccounts(merged)
        return merged
    }

    fun removeSavedAccount(userId: String): List<SavedAccountEntry> {
        val cleanId = userId.trim().uppercase()
        val next = readSavedAccounts().filterNot { it.userId == cleanId }
        persistSavedAccounts(next)
        return next
    }

    private fun persistSavedAccounts(list: List<SavedAccountEntry>) {
        val arr = org.json.JSONArray()
        list.forEach { e ->
            arr.put(JSONObject().apply {
                put("userId", e.userId)
                put("role", e.role.name)
                put("schoolPrefix", e.schoolPrefix)
                put("clientCode", e.clientCode)
                put("initials", e.initials)
            })
        }
        prefs.edit().putString("saved_accounts_v1", arr.toString()).apply()
    }

    // ==================== OWNER SESSION (COMPLETELY SEPARATE FROM SCHOOLS) ====================

    fun saveOwnerSession(ownerId: String, actor: String) {
        prefs.edit()
            .putBoolean("owner_sess_active", true)
            .putString("owner_sess_id", ownerId.trim().uppercase())
            .putString("owner_sess_actor", actor.ifBlank { "Software Owner" })
            .apply()
    }

    fun isOwnerSessionActive(): Boolean = prefs.getBoolean("owner_sess_active", false)
    fun getOwnerSessionId(): String = prefs.getString("owner_sess_id", "OWNER") ?: "OWNER"
    fun getOwnerSessionActor(): String = prefs.getString("owner_sess_actor", "Software Owner") ?: "Software Owner"

    fun clearOwnerSession() {
        prefs.edit()
            .remove("owner_sess_active")
            .remove("owner_sess_id")
            .remove("owner_sess_actor")
            .apply()
    }

    fun saveSoftwareBrandCache(brand: SoftwareBrandConfig) {
        val o = JSONObject().apply {
            put("software_name", brand.softwareName)
            put("software_logo_url", brand.softwareLogoUrl)
            put("software_tagline", brand.softwareTagline)
            put("maintenance_mode", brand.maintenanceMode)
            put("maintenance_message", brand.maintenanceMessage)
            put("support_name", brand.supportName)
            put("support_phone", brand.supportPhone)
        }
        prefs.edit().putString("software_brand_cache", o.toString()).apply()
    }

    fun loadSoftwareBrandCache(): SoftwareBrandConfig {
        val raw = prefs.getString("software_brand_cache", null) ?: return SoftwareBrandConfig()
        return try {
            val o = JSONObject(raw)
            SoftwareBrandConfig(
                softwareName = o.optString("software_name", "i MS School ERP").ifBlank { "i MS School ERP" },
                softwareLogoUrl = o.optString("software_logo_url", ""),
                softwareTagline = o.optString("software_tagline", "Cloud School Management Platform").ifBlank { "Cloud School Management Platform" },
                maintenanceMode = o.optBoolean("maintenance_mode", false),
                maintenanceMessage = o.optString("maintenance_message", "System is undergoing scheduled technical maintenance."),
                supportName = o.optString("support_name", "Software Provider"),
                supportPhone = o.optString("support_phone", "")
            )
        } catch (_: Exception) {
            SoftwareBrandConfig()
        }
    }

    private fun scopedKey(base: String): String {
        val code = getActiveSchoolCode().replace(Regex("[^A-Z0-9_-]"), "")
        return if (code.isNotBlank()) "${base}__$code" else base
    }

    fun saveTemplateSettingsCache(tpl: TemplateSettings) {
        val o = JSONObject().apply {
            put("id_card_template", tpl.idCardTemplate)
            put("marksheet_template", tpl.marksheetTemplate)
            put("academic_session", tpl.academicSession)
            put("school_motto", tpl.schoolMotto)
            put("principal_label", tpl.principalLabel)
            put("show_seal", tpl.showSeal)
        }
        prefs.edit().putString(scopedKey("template_settings_cache"), o.toString()).apply()
    }

    fun loadTemplateSettingsCache(): TemplateSettings {
        val raw = prefs.getString(scopedKey("template_settings_cache"), null)
            ?: prefs.getString("template_settings_cache", null)
            ?: return TemplateSettings()
        return try {
            val o = JSONObject(raw)
            TemplateSettings(
                idCardTemplate = o.optString("id_card_template", "royal_navy").ifBlank { "royal_navy" },
                marksheetTemplate = o.optString("marksheet_template", "imperial_gold").ifBlank { "imperial_gold" },
                academicSession = o.optString("academic_session", "2026-27").ifBlank { "2026-27" },
                schoolMotto = o.optString("school_motto", "Knowledge · Discipline · Excellence"),
                principalLabel = o.optString("principal_label", "Principal / Headmaster").ifBlank { "Principal / Headmaster" },
                showSeal = o.optBoolean("show_seal", true)
            )
        } catch (_: Exception) {
            TemplateSettings()
        }
    }

    fun isProfileEditAllowed(): Boolean = prefs.getBoolean("profile_edit_allowed", false)

    fun setProfileEditAllowed(allowed: Boolean) {
        prefs.edit().putBoolean("profile_edit_allowed", allowed).apply()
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
        prefs.edit().putString(scopedKey("school_cache"), json.toString()).apply()
    }

    fun loadSchoolCache(): SchoolSettings? {
        val raw = prefs.getString(scopedKey("school_cache"), null) ?: return null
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
            put("isIdAuth", session.isIdAuth)
            put("loginId", session.loginId)
            put("clientCode", session.clientCode)
            put("schoolPrefix", session.schoolPrefix)
            session.teacher?.let { t ->
                put("teacher", JSONObject().apply {
                    put("id", t.id)
                    put("staff_id_code", t.staffIdCode)
                    put("name", t.name)
                    put("role", t.role)
                    put("phone", t.phone)
                    put("salary", t.salary)
                    put("status", t.status)
                    put("permissionsJson", t.permissionsJson)
                    put("client_code", t.clientCode)
                    put("school_prefix", t.schoolPrefix)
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
                    put("portal_password_hash", s.portalPasswordHash)
                    put("client_code", s.clientCode)
                    put("school_prefix", s.schoolPrefix)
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
                    staffIdCode = t.optString("staff_id_code", ""),
                    name = t.optString("name", ""),
                    role = t.optString("role", "Teacher"),
                    phone = t.optString("phone", ""),
                    salary = t.optDouble("salary", 0.0),
                    status = t.optString("status", "Active"),
                    permissionsJson = t.optString("permissionsJson", "{}"),
                    clientCode = t.optString("client_code", ""),
                    schoolPrefix = t.optString("school_prefix", "")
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
                    portalPasswordHash = s.optString("portal_password_hash", ""),
                    clientCode = s.optString("client_code", ""),
                    schoolPrefix = s.optString("school_prefix", ""),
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
                isIdAuth = o.optBoolean("isIdAuth", false),
                loginId = o.optString("loginId", ""),
                clientCode = o.optString("clientCode", ""),
                schoolPrefix = o.optString("schoolPrefix", ""),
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
