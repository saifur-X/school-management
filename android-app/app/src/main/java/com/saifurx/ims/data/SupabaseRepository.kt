package com.saifurx.ims.data

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.Calendar
import java.util.concurrent.TimeUnit

class SupabaseRepository(private val sessionStore: SessionStore) {

    var onSessionRefreshed: ((UserSession) -> Unit)? = null
    var onSessionExpired: (() -> Unit)? = null

    private val refreshLock = Any()

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(25, TimeUnit.SECONDS)
        .build()

    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    private fun baseUrl(): String = sessionStore.getSupabaseUrl()
    private fun anonKey(): String = sessionStore.getSupabaseAnonKey()
    private fun enc(v: String): String = URLEncoder.encode(v, "UTF-8")

    private fun isJwtExpiringSoon(jwt: String, bufferSeconds: Long = 120L): Boolean {
        return try {
            val parts = jwt.split(".")
            if (parts.size < 2) return false
            val payloadBytes = Base64.decode(parts[1], Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
            val payload = JSONObject(String(payloadBytes, Charsets.UTF_8))
            val exp = payload.optLong("exp", 0L)
            if (exp <= 0L) false else (System.currentTimeMillis() / 1000L) >= (exp - bufferSeconds)
        } catch (_: Exception) {
            false
        }
    }

    private fun isJwtAuthError(code: Int, body: String): Boolean {
        if (code == 401) return true
        val lower = body.lowercase()
        return lower.contains("jwt expired") || lower.contains("invalid jwt") || lower.contains("pgrst301")
    }

    /**
     * Thread-safe Admin JWT refresh using stored refresh_token.
     * Returns fresh access_token or null if refresh fails.
     */
    fun refreshAdminTokenSync(force: Boolean = false): String? {
        synchronized(refreshLock) {
            val current = sessionStore.loadSession() ?: return null
            if (current.role != UserRole.ADMIN) return null

            // If another thread already refreshed the token while we waited on the lock, reuse it!
            if (!force && current.accessToken.isNotBlank() && !isJwtExpiringSoon(current.accessToken, 90L)) {
                return current.accessToken
            }

            val rToken = current.refreshToken.trim()
            if (rToken.isBlank() || !sessionStore.isConfigured()) {
                return null
            }

            return try {
                val payload = JSONObject().apply {
                    put("refresh_token", rToken)
                }.toString()
                val req = Request.Builder()
                    .url("${baseUrl()}/auth/v1/token?grant_type=refresh_token")
                    .post(payload.toRequestBody(jsonMedia))
                    .header("apikey", anonKey())
                    .header("Content-Type", "application/json")
                    .build()

                client.newCall(req).execute().use { resp ->
                    val body = resp.body?.string().orEmpty()
                    if (!resp.isSuccessful) {
                        if (resp.code == 400 || resp.code == 401) {
                            onSessionExpired?.invoke()
                        }
                        return null
                    }
                    val obj = JSONObject(body)
                    val newAccess = obj.str("access_token")
                    val newRefresh = obj.str("refresh_token").ifBlank { rToken }
                    if (newAccess.isBlank()) return null

                    val updatedSession = current.copy(
                        accessToken = newAccess,
                        refreshToken = newRefresh
                    )
                    sessionStore.saveSession(updatedSession)
                    onSessionRefreshed?.invoke(updatedSession)
                    newAccess
                }
            } catch (_: Exception) {
                null
            }
        }
    }

    suspend fun ensureFreshAdminSession(): UserSession? = withContext(Dispatchers.IO) {
        val current = sessionStore.loadSession() ?: return@withContext null
        if (current.role != UserRole.ADMIN) return@withContext current
        if (current.accessToken.isBlank() || isJwtExpiringSoon(current.accessToken, 120L)) {
            refreshAdminTokenSync(force = true)
        }
        sessionStore.loadSession()
    }

    private fun resolveBearer(passedToken: String?): String {
        val stored = sessionStore.loadSession()
        if (stored?.role == UserRole.ADMIN && !passedToken.isNullOrBlank()) {
            // Always prefer the latest stored Admin access token over a potentially stale passedToken
            val candidate = stored.accessToken.ifBlank { passedToken }
            if (isJwtExpiringSoon(candidate, 120L)) {
                val refreshed = refreshAdminTokenSync(force = false)
                if (!refreshed.isNullOrBlank()) return refreshed
            }
            return candidate
        }
        return if (!passedToken.isNullOrBlank()) passedToken else anonKey()
    }

    private fun canAttemptAdminRefresh(passedToken: String?): Boolean {
        if (passedToken.isNullOrBlank()) return false
        val stored = sessionStore.loadSession() ?: return false
        return stored.role == UserRole.ADMIN && stored.refreshToken.isNotBlank()
    }

    private fun JSONObject.str(key: String, fallback: String = ""): String {
        if (!has(key) || isNull(key)) return fallback
        val v = optString(key, fallback)
        return if (v == "null") fallback else v
    }

    private fun JSONObject.idStr(key: String): String {
        if (!has(key) || isNull(key)) return ""
        val raw = opt(key)?.toString()?.trim().orEmpty()
        return if (raw == "null") "" else raw
    }

    private fun JSONObject.nullableDouble(key: String): Double? {
        if (!has(key) || isNull(key)) return null
        val s = optString(key, "")
        if (s.isBlank() || s == "null") return null
        return s.toDoubleOrNull()
    }

    // Serializes integer-valued doubles as JSON integers (1000 instead of 1000.0) so both Postgres integer & numeric columns accept them
    private fun JSONObject.putNum(key: String, value: Double) {
        if (value % 1.0 == 0.0) put(key, value.toLong()) else put(key, value)
    }

    // Supports both UUID strings and BigInt/Integer primary/foreign keys seamlessly
    private fun JSONObject.putId(key: String, value: String) {
        val clean = value.trim()
        val asLong = clean.toLongOrNull()
        if (asLong != null) put(key, asLong) else put(key, clean)
    }

    private fun extractErrorDetail(body: String, code: Int, fallback: String): String {
        return try {
            val o = JSONObject(body)
            val msg = o.optString("message", "").ifBlank { o.optString("error_description", "") }
                .ifBlank { o.optString("details", "") }
            if (msg.isNotBlank()) "$fallback ($code): $msg" else "$fallback ($code)"
        } catch (_: Exception) {
            "$fallback ($code)"
        }
    }

    // ==================== AUTH ====================

    suspend fun adminLogin(email: String, password: String): Result<UserSession> =
        withContext(Dispatchers.IO) {
            try {
                if (!sessionStore.isConfigured()) {
                    return@withContext Result.failure(Exception("Supabase server is not configured."))
                }
                val payload = JSONObject().apply {
                    put("email", email.trim())
                    put("password", password.trim())
                }.toString()

                val req = Request.Builder()
                    .url("${baseUrl()}/auth/v1/token?grant_type=password")
                    .post(payload.toRequestBody(jsonMedia))
                    .header("apikey", anonKey())
                    .header("Content-Type", "application/json")
                    .build()

                client.newCall(req).execute().use { resp ->
                    val body = resp.body?.string().orEmpty()
                    if (!resp.isSuccessful) {
                        return@withContext Result.failure(Exception("Invalid admin email or password."))
                    }
                    val obj = JSONObject(body)
                    val token = obj.str("access_token")
                    val refresh = obj.str("refresh_token")
                    val userEmail = obj.optJSONObject("user")?.str("email", email.trim()) ?: email.trim()
                    Result.success(
                        UserSession(
                            role = UserRole.ADMIN,
                            adminEmail = userEmail,
                            accessToken = token,
                            refreshToken = refresh
                        )
                    )
                }
            } catch (_: Exception) {
                Result.failure(Exception("Network error. Please check your internet connection."))
            }
        }

    suspend fun updateAdminPassword(newPassword: String, accessToken: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            try {
                val payload = JSONObject().apply { put("password", newPassword) }.toString()
                var bearer = resolveBearer(accessToken)
                for (attempt in 0..1) {
                    val req = Request.Builder()
                        .url("${baseUrl()}/auth/v1/user")
                        .put(payload.toRequestBody(jsonMedia))
                        .header("apikey", anonKey())
                        .header("Authorization", "Bearer $bearer")
                        .header("Content-Type", "application/json")
                        .build()
                    var retry = false
                    var result: Result<Unit>? = null
                    client.newCall(req).execute().use { resp ->
                        val body = resp.body?.string().orEmpty()
                        if (resp.isSuccessful) {
                            result = Result.success(Unit)
                        } else if (attempt == 0 && isJwtAuthError(resp.code, body) && canAttemptAdminRefresh(accessToken)) {
                            val fresh = refreshAdminTokenSync(force = true)
                            if (!fresh.isNullOrBlank()) {
                                bearer = fresh
                                retry = true
                            } else {
                                result = Result.failure(Exception("Session expired. Please sign in again."))
                            }
                        } else {
                            result = Result.failure(Exception(extractErrorDetail(body, resp.code, "Password update failed")))
                        }
                    }
                    if (!retry && result != null) return@withContext result!!
                }
                Result.failure(Exception("Session expired. Please sign in again."))
            } catch (e: Exception) {
                Result.failure(Exception("Password update failed: ${e.message}"))
            }
        }

    suspend fun teacherLogin(phone: String, password: String): Result<UserSession> =
        withContext(Dispatchers.IO) {
            try {
                if (!sessionStore.isConfigured()) {
                    return@withContext Result.failure(Exception("Supabase server is not configured."))
                }
                val url = "${baseUrl()}/rest/v1/staff?phone=eq.${enc(phone.trim())}&password=eq.${enc(password.trim())}&select=*&limit=1"
                val arr = executeGetArray(url)
                if (arr.length() == 0) {
                    return@withContext Result.failure(Exception("Invalid mobile number or password."))
                }
                val staff = parseStaff(arr.getJSONObject(0))
                if (!staff.isActive) {
                    return@withContext Result.failure(Exception("Your account is currently paused. Please contact the administrator."))
                }
                Result.success(UserSession(role = UserRole.TEACHER, teacher = staff))
            } catch (_: Exception) {
                Result.failure(Exception("Unable to sign in. Please check your internet connection."))
            }
        }

    suspend fun studentLogin(uniqueId: String, dob: String): Result<UserSession> =
        withContext(Dispatchers.IO) {
            try {
                if (!sessionStore.isConfigured()) {
                    return@withContext Result.failure(Exception("Supabase server is not configured."))
                }
                val url = "${baseUrl()}/rest/v1/students?unique_id=eq.${enc(uniqueId.trim())}&dob=eq.${enc(dob.trim())}&select=*&limit=1"
                val arr = executeGetArray(url)
                if (arr.length() == 0) {
                    return@withContext Result.failure(Exception("Invalid Unique ID or Date of Birth."))
                }
                val student = parseStudent(arr.getJSONObject(0))
                if (!student.isActive) {
                    return@withContext Result.failure(Exception("This student profile is currently inactive."))
                }
                Result.success(UserSession(role = UserRole.STUDENT, student = student))
            } catch (_: Exception) {
                Result.failure(Exception("Sign in failed. Please verify your details and internet connection."))
            }
        }

    suspend fun logoutAdmin(accessToken: String) = withContext(Dispatchers.IO) {
        if (accessToken.isBlank() || !sessionStore.isConfigured()) return@withContext
        try {
            val req = Request.Builder()
                .url("${baseUrl()}/auth/v1/logout")
                .post("{}".toRequestBody(jsonMedia))
                .header("apikey", anonKey())
                .header("Authorization", "Bearer $accessToken")
                .build()
            client.newCall(req).execute().close()
        } catch (_: Exception) {
        }
    }

    // ==================== WHITE-LABEL BRAND & MULTI-DB SCHOOL ROUTING ====================

    private fun masterGetArray(fullUrl: String): JSONArray {
        val mKey = sessionStore.getMasterSupabaseAnonKey()
        val req = Request.Builder()
            .url(fullUrl)
            .get()
            .header("apikey", mKey)
            .header("Authorization", "Bearer $mKey")
            .build()
        client.newCall(req).execute().use { resp ->
            val body = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) throw Exception(extractErrorDetail(body, resp.code, "Master DB request failed"))
            return JSONArray(body.ifBlank { "[]" })
        }
    }

    suspend fun fetchSoftwareBrand(): SoftwareBrandConfig? = withContext(Dispatchers.IO) {
        try {
            if (!sessionStore.isMasterConfigured()) return@withContext null
            val mUrl = sessionStore.getMasterSupabaseUrl()
            val arr = masterGetArray("$mUrl/rest/v1/developer_controls?id=eq.1&select=*&limit=1")
            if (arr.length() == 0) return@withContext null
            val o = arr.getJSONObject(0)
            SoftwareBrandConfig(
                softwareName = o.str("software_name").ifBlank { "i MS School ERP" },
                softwareLogoUrl = o.str("software_logo_url"),
                softwareTagline = o.str("software_tagline").ifBlank { "Cloud School Management Platform" },
                maintenanceMode = o.optBoolean("maintenance_mode", false),
                maintenanceMessage = o.str("maintenance_message").ifBlank {
                    "System is undergoing scheduled technical maintenance. All school data is safe."
                },
                supportName = o.str("dev_support_name").ifBlank { "Software Provider" },
                supportPhone = o.str("dev_support_phone")
            )
        } catch (_: Exception) {
            null
        }
    }

    suspend fun resolveSchoolByCode(rawCode: String): Result<SchoolRouteInfo> = withContext(Dispatchers.IO) {
        val code = rawCode.trim().uppercase()
        if (code.isBlank()) {
            return@withContext Result.failure(Exception("Please enter your School Code."))
        }
        if (!sessionStore.isMasterConfigured()) {
            return@withContext Result.failure(Exception("Server is not configured yet."))
        }
        return@withContext try {
            val mUrl = sessionStore.getMasterSupabaseUrl()
            val arr = masterGetArray("$mUrl/rest/v1/school_licenses?client_code=eq.${enc(code)}&select=*&limit=1")
            if (arr.length() == 0) {
                return@withContext Result.failure(
                    Exception("School Code not found. Please check the code provided by your software provider.")
                )
            }
            val o = arr.getJSONObject(0)
            val customUrl = o.str("supabase_url").trim().trimEnd('/')
            val customKey = o.str("supabase_anon_key").trim()
            if (customKey.isNotBlank() && sessionStore.isServiceRoleKey(customKey)) {
                return@withContext Result.failure(
                    Exception("Security block: this school has an invalid secret key configured. Contact support.")
                )
            }
            val hasCustomDb = customUrl.startsWith("https://") && customKey.length > 20
            val modulesObj = o.optJSONObject("enabled_modules")
            val profileEditAllowed = modulesObj?.optBoolean("profile_edit", false) == true

            val tplObj = o.optJSONObject("template_settings")
            val tpl = if (tplObj != null) {
                TemplateSettings(
                    idCardTemplate = tplObj.str("id_card_template").ifBlank { "royal_navy" },
                    marksheetTemplate = tplObj.str("marksheet_template").ifBlank { "imperial_gold" },
                    academicSession = tplObj.str("academic_session").ifBlank { "2026-27" },
                    schoolMotto = tplObj.str("school_motto").ifBlank { "Knowledge · Discipline · Excellence" },
                    principalLabel = tplObj.str("principal_label").ifBlank { "Principal / Headmaster" },
                    showSeal = tplObj.optBoolean("show_seal", true)
                )
            } else {
                TemplateSettings()
            }

            Result.success(
                SchoolRouteInfo(
                    clientCode = o.str("client_code").ifBlank { code }.uppercase(),
                    supabaseUrl = if (hasCustomDb) customUrl else "",
                    supabaseAnonKey = if (hasCustomDb) customKey else "",
                    hasCustomDb = hasCustomDb,
                    status = o.str("status").ifBlank { "active" }.lowercase(),
                    expiryDate = o.str("expiry_date"),
                    plan = o.str("plan").ifBlank { "Pro" },
                    profileEditAllowed = profileEditAllowed,
                    templateSettings = tpl
                )
            )
        } catch (e: Exception) {
            Result.failure(Exception(e.message ?: "Could not verify School Code."))
        }
    }

    // ==================== SCHOOL SETTINGS ====================

    suspend fun fetchSchoolSettings(token: String? = null): SchoolSettings? = withContext(Dispatchers.IO) {
        try {
            if (!sessionStore.isConfigured()) return@withContext null
            val arr = executeGetArray("${baseUrl()}/rest/v1/school_settings?id=eq.1&select=*&limit=1", token)
            if (arr.length() == 0) return@withContext null
            val o = arr.getJSONObject(0)
            SchoolSettings(
                schoolName = o.str("school_name"),
                address = o.str("address"),
                phone = o.str("phone"),
                alternatePhone = o.str("alternate_phone"),
                email = o.str("email"),
                website = o.str("website"),
                logoUrl = o.str("logo_url"),
                coverUrl = o.str("cover_url"),
                estdYear = o.str("estd_year"),
                regNo = o.str("reg_no"),
                principalName = o.str("principal_name"),
                board = o.str("board"),
                medium = o.str("medium"),
                upiId = o.str("upi_id")
            )
        } catch (_: Exception) {
            null
        }
    }

    suspend fun saveSchoolSettings(school: SchoolSettings, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val basePayload = JSONObject().apply {
                put("id", 1)
                put("school_name", school.schoolName.trim())
                put("address", school.address.trim())
                put("phone", school.phone.trim())
                put("alternate_phone", school.alternatePhone.trim())
                put("email", school.email.trim())
                put("website", school.website.trim())
                put("logo_url", ImageUrlHelper.normalizeUrl(school.logoUrl, 800) ?: school.logoUrl.trim())
                put("cover_url", ImageUrlHelper.normalizeUrl(school.coverUrl, 1600) ?: school.coverUrl.trim())
                put("estd_year", school.estdYear.trim())
                put("reg_no", school.regNo.trim())
                put("principal_name", school.principalName.trim())
                put("board", school.board.trim())
                put("medium", school.medium.trim())
            }
            val withUpi = JSONObject(basePayload.toString()).apply {
                put("upi_id", school.upiId.trim())
            }
            val res = executeUpsert("${baseUrl()}/rest/v1/school_settings?on_conflict=id", withUpi.toString(), token)
            if (res.isFailure && (res.exceptionOrNull()?.message?.contains("upi_id", ignoreCase = true) == true)) {
                executeUpsert("${baseUrl()}/rest/v1/school_settings?on_conflict=id", basePayload.toString(), token)
            } else {
                res
            }
        }

    // ==================== STUDENTS ====================

    suspend fun fetchStudents(token: String? = null): List<StudentRecord> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/students?select=*&order=student_class.asc,roll_no.asc", token)
        List(arr.length()) { i -> parseStudent(arr.getJSONObject(i)) }
    }

    suspend fun getNextUniqueId(token: String?): Int = withContext(Dispatchers.IO) {
        try {
            val arr = executeGetArray("${baseUrl()}/rest/v1/students?unique_id=not.is.null&select=unique_id&order=unique_id.asc&limit=1", token)
            if (arr.length() > 0) {
                val lowest = arr.getJSONObject(0).optInt("unique_id", 100000)
                if (lowest > 1000) lowest - 1 else 99999
            } else 99999
        } catch (_: Exception) {
            99999
        }
    }

    suspend fun insertStudent(student: StudentRecord, rollNo: Int, uniqueId: Int, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val cleanClass = student.studentClass.trim()
            val payload = JSONObject().apply {
                put("name", student.name.trim())
                put("father_name", student.fatherName.trim())
                put("mother_name", student.motherName.trim())
                if (student.dob.isNotBlank()) put("dob", student.dob.trim())
                put("unique_id", uniqueId)
                put("roll_no", rollNo)
                put("student_class", cleanClass)
                put("phone", student.phone.trim())
                put("blood_group", student.bloodGroup.trim())
                put("address", student.address.trim())
                put("gender", student.gender.ifBlank { "Male" })
                put("status", "Active")
                val normPhoto = ImageUrlHelper.normalizeUrl(student.photoUrl, 1000)
                if (normPhoto != null) put("photo_url", normPhoto) else put("photo_url", JSONObject.NULL)
                put("email", "student_${cleanClass.replace(" ", "")}_$rollNo@school.com")
                put("aadhar_no", student.aadharNo.trim())
                put("religion", student.religion.trim())
                put("category", student.category.ifBlank { "General" })
            }
            executePost("${baseUrl()}/rest/v1/students", payload.toString(), token)
        }

    suspend fun updateStudent(student: StudentRecord, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val payload = JSONObject().apply {
                put("name", student.name.trim())
                put("father_name", student.fatherName.trim())
                put("mother_name", student.motherName.trim())
                if (student.dob.isNotBlank()) put("dob", student.dob.trim())
                put("student_class", student.studentClass.trim())
                put("phone", student.phone.trim())
                put("blood_group", student.bloodGroup.trim())
                put("address", student.address.trim())
                put("gender", student.gender.ifBlank { "Male" })
                val normPhoto = ImageUrlHelper.normalizeUrl(student.photoUrl, 1000)
                if (normPhoto != null) put("photo_url", normPhoto) else put("photo_url", JSONObject.NULL)
                put("aadhar_no", student.aadharNo.trim())
                put("religion", student.religion.trim())
                put("category", student.category.ifBlank { "General" })
            }
            executePatch("${baseUrl()}/rest/v1/students?id=eq.${enc(student.id)}", payload.toString(), token)
        }

    suspend fun updateStudentFields(studentId: String, fields: JSONObject, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            executePatch("${baseUrl()}/rest/v1/students?id=eq.${enc(studentId)}", fields.toString(), token)
        }

    suspend fun deleteStudentCascade(studentId: String, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val eid = enc(studentId)
            executeDelete("${baseUrl()}/rest/v1/erp_transactions?student_id=eq.$eid", token)
            executeDelete("${baseUrl()}/rest/v1/attendance?student_id=eq.$eid", token)
            executeDelete("${baseUrl()}/rest/v1/marksheets?student_id=eq.$eid", token)
            executeDelete("${baseUrl()}/rest/v1/students?id=eq.$eid", token)
        }

    // ==================== STAFF & PERMISSIONS ====================

    suspend fun fetchFreshTeacher(id: String): StaffRecord? = withContext(Dispatchers.IO) {
        if (id.isBlank()) return@withContext null
        try {
            val arr = executeGetArray("${baseUrl()}/rest/v1/staff?id=eq.${enc(id)}&select=*&limit=1")
            if (arr.length() > 0) parseStaff(arr.getJSONObject(0)) else null
        } catch (_: Exception) {
            null
        }
    }

    suspend fun fetchFreshStudent(id: String): StudentRecord? = withContext(Dispatchers.IO) {
        if (id.isBlank()) return@withContext null
        try {
            val arr = executeGetArray("${baseUrl()}/rest/v1/students?id=eq.${enc(id)}&select=*&limit=1")
            if (arr.length() > 0) parseStudent(arr.getJSONObject(0)) else null
        } catch (_: Exception) {
            null
        }
    }

    suspend fun fetchStaff(token: String? = null): List<StaffRecord> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/staff?select=*&order=id.asc", token)
        List(arr.length()) { i -> parseStaff(arr.getJSONObject(i)) }
    }

    suspend fun saveStaff(staff: StaffRecord, perms: Map<String, Boolean>, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val basePayload = JSONObject().apply {
                put("name", staff.name.trim())
                put("role", staff.role.ifBlank { "Teacher" })
                put("phone", staff.phone.trim())
                put("password", staff.password.trim())
                putNum("salary", staff.salary)
                put("status", staff.status.ifBlank { "Active" })
            }
            val fullPayload = JSONObject(basePayload.toString()).apply {
                put("permissions", Permissions.toJsonObject(perms))
            }
            val res = if (staff.id.isNotBlank()) {
                executePatch("${baseUrl()}/rest/v1/staff?id=eq.${enc(staff.id)}", fullPayload.toString(), token)
            } else {
                executePost("${baseUrl()}/rest/v1/staff", fullPayload.toString(), token)
            }
            if (res.isFailure && (res.exceptionOrNull()?.message?.contains("permissions", ignoreCase = true) == true)) {
                if (staff.id.isNotBlank()) {
                    executePatch("${baseUrl()}/rest/v1/staff?id=eq.${enc(staff.id)}", basePayload.toString(), token)
                } else {
                    executePost("${baseUrl()}/rest/v1/staff", basePayload.toString(), token)
                }
            } else {
                res
            }
        }

    suspend fun updateStaffPermissionsAndStatus(
        staffId: String,
        status: String,
        perms: Map<String, Boolean>,
        token: String?
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("status", status)
            put("permissions", Permissions.toJsonObject(perms))
        }
        executePatch("${baseUrl()}/rest/v1/staff?id=eq.${enc(staffId)}", payload.toString(), token)
    }

    suspend fun deleteStaff(staffId: String, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        executeDelete("${baseUrl()}/rest/v1/staff?id=eq.${enc(staffId)}", token)
    }

    // ==================== CLASS CONFIGS ====================

    suspend fun fetchClassConfigs(token: String? = null): Map<String, ClassConfig> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/class_configs?select=*", token)
        val map = LinkedHashMap<String, ClassConfig>()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            val cls = o.str("class_name")
            if (cls.isNotBlank()) {
                val subjList = mutableListOf<SubjectConfig>()
                val sArr = o.optJSONArray("subjects")
                if (sArr != null) {
                    for (j in 0 until sArr.length()) {
                        val sObj = sArr.optJSONObject(j) ?: continue
                        val sName = sObj.str("name")
                        if (sName.isNotBlank()) {
                            subjList.add(
                                SubjectConfig(
                                    name = sName,
                                    oral = sObj.optInt("oral", 20),
                                    theory = sObj.optInt("theory", 80)
                                )
                            )
                        }
                    }
                }
                map[cls] = ClassConfig(
                    className = cls,
                    academicYear = o.str("academic_year", "2026"),
                    startMonth = o.optInt("start_month", 1).coerceIn(1, 12),
                    subjects = subjList,
                    admissionFee = o.optDouble("admission_fee", 0.0),
                    tuitionFee = o.optDouble("tuition_fee", 0.0),
                    exam1Fee = o.optDouble("exam1_fee", 0.0),
                    exam2Fee = o.optDouble("exam2_fee", 0.0),
                    exam3Fee = o.optDouble("exam3_fee", 0.0),
                    customFee = o.optDouble("custom_fee", 0.0)
                )
            }
        }
        map
    }

    suspend fun saveClassConfig(config: ClassConfig, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        val subjArr = JSONArray()
        config.subjects.filter { it.name.isNotBlank() }.forEach { s ->
            subjArr.put(JSONObject().apply {
                put("name", s.name.trim())
                put("oral", s.oral)
                put("theory", s.theory)
            })
        }
        val payload = JSONObject().apply {
            put("class_name", config.className.trim())
            put("academic_year", config.academicYear.ifBlank { "2026" })
            put("start_month", config.startMonth.coerceIn(1, 12))
            put("subjects", subjArr)
            putNum("admission_fee", config.admissionFee)
            putNum("tuition_fee", config.tuitionFee)
            putNum("exam1_fee", config.exam1Fee)
            putNum("exam2_fee", config.exam2Fee)
            putNum("exam3_fee", config.exam3Fee)
            putNum("custom_fee", config.customFee)
        }
        executeUpsert("${baseUrl()}/rest/v1/class_configs?on_conflict=class_name", payload.toString(), token)
    }

    // ==================== ERP TRANSACTIONS ====================

    suspend fun fetchTransactions(token: String? = null): List<ErpTransaction> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/erp_transactions?select=*&order=created_at.desc", token)
        List(arr.length()) { i -> parseTransaction(arr.getJSONObject(i)) }
    }

    suspend fun insertTransactions(items: List<ErpTransaction>, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            if (items.any { it.studentId.isBlank() }) {
                return@withContext Result.failure(Exception("Invalid student ID. Please refresh and try again."))
            }
            val arr = JSONArray()
            items.forEach { tx ->
                arr.put(JSONObject().apply {
                    putId("student_id", tx.studentId)
                    put("fee_type", tx.feeType)
                    putNum("amount", tx.amount)
                    putNum("discount", tx.discount)
                    putNum("final_amount", tx.finalAmount)
                    putNum("paid_amount", tx.paidAmount ?: tx.finalAmount)
                    putNum("pending_amount", tx.pendingAmount)
                    put("status", tx.status)
                })
            }
            executePost("${baseUrl()}/rest/v1/erp_transactions", arr.toString(), token)
        }

    suspend fun updateTransaction(tx: ErpTransaction, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val net = kotlin.math.max(0.0, tx.amount - tx.discount)
            val paid = tx.paidAmount ?: 0.0
            val pending = kotlin.math.max(0.0, net - paid)
            val status = if (pending <= 0.0) "Paid" else "Pending"
            val payload = JSONObject().apply {
                putNum("amount", tx.amount)
                putNum("discount", tx.discount)
                putNum("final_amount", net)
                putNum("paid_amount", paid)
                putNum("pending_amount", pending)
                put("status", status)
            }
            executePatch("${baseUrl()}/rest/v1/erp_transactions?id=eq.${enc(tx.id)}", payload.toString(), token)
        }

    // ==================== ATTENDANCE ====================

    suspend fun fetchMarkedClassesForDate(date: String, token: String?): Set<String> =
        withContext(Dispatchers.IO) {
            try {
                val arr = executeGetArray(
                    "${baseUrl()}/rest/v1/attendance?date=eq.${enc(date)}&select=class_name",
                    token
                )
                val set = LinkedHashSet<String>()
                for (i in 0 until arr.length()) {
                    val c = arr.getJSONObject(i).str("class_name").trim()
                    if (c.isNotBlank()) set.add(c)
                }
                set
            } catch (_: Exception) {
                emptySet()
            }
        }

    suspend fun fetchDailyAttendance(className: String, date: String, token: String?): Map<String, String> =
        withContext(Dispatchers.IO) {
            val arr = executeGetArray(
                "${baseUrl()}/rest/v1/attendance?class_name=eq.${enc(className)}&date=eq.${enc(date)}&select=*",
                token
            )
            val map = LinkedHashMap<String, String>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val sid = o.idStr("student_id")
                if (sid.isNotBlank()) map[sid] = o.str("status")
            }
            map
        }

    suspend fun fetchMonthlyAttendance(className: String, yearMonth: String, token: String?): List<AttendanceRecord> =
        withContext(Dispatchers.IO) {
            val parts = yearMonth.split("-")
            val yr = parts.getOrNull(0)?.toIntOrNull() ?: 2026
            val mo = (parts.getOrNull(1)?.toIntOrNull() ?: 1).coerceIn(1, 12)
            val cal = Calendar.getInstance()
            cal.set(yr, mo - 1, 1)
            val maxDay = cal.getActualMaximum(Calendar.DAY_OF_MONTH)
            val startDate = "$yearMonth-01"
            val endDate = "$yearMonth-${maxDay.toString().padStart(2, '0')}"

            val arr = executeGetArray(
                "${baseUrl()}/rest/v1/attendance?class_name=eq.${enc(className)}&date=gte.$startDate&date=lte.$endDate&select=*",
                token
            )
            List(arr.length()) { i ->
                val o = arr.getJSONObject(i)
                AttendanceRecord(
                    id = o.idStr("id"),
                    studentId = o.idStr("student_id"),
                    className = o.str("class_name"),
                    date = o.str("date"),
                    status = o.str("status")
                )
            }
        }

    suspend fun fetchDayType(date: String, token: String?): String = withContext(Dispatchers.IO) {
        try {
            val arr = executeGetArray("${baseUrl()}/rest/v1/attendance_day_types?date=eq.${enc(date)}&select=day_type&limit=1", token)
            if (arr.length() > 0) arr.getJSONObject(0).str("day_type", "Class Day") else "Class Day"
        } catch (_: Exception) {
            "Class Day"
        }
    }

    suspend fun saveDayType(date: String, dayType: String, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val payload = JSONObject().apply {
                put("date", date)
                put("day_type", dayType)
            }
            executeUpsert("${baseUrl()}/rest/v1/attendance_day_types?on_conflict=date", payload.toString(), token)
        }

    suspend fun upsertAttendanceBatch(records: List<AttendanceRecord>, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val arr = JSONArray()
            records.forEach { rec ->
                if (rec.studentId.isNotBlank()) {
                    arr.put(JSONObject().apply {
                        putId("student_id", rec.studentId)
                        put("class_name", rec.className)
                        put("date", rec.date)
                        put("status", rec.status)
                    })
                }
            }
            if (arr.length() == 0) return@withContext Result.failure(Exception("No valid records to save."))
            executeUpsert("${baseUrl()}/rest/v1/attendance?on_conflict=student_id,date", arr.toString(), token)
        }

    // ==================== MARKSHEETS ====================

    suspend fun fetchClassMarksheets(className: String, examName: String, token: String?): Map<String, Map<String, Int>> =
        withContext(Dispatchers.IO) {
            val arr = executeGetArray(
                "${baseUrl()}/rest/v1/marksheets?class_name=eq.${enc(className)}&exam_name=eq.${enc(examName)}&select=*",
                token
            )
            val result = LinkedHashMap<String, Map<String, Int>>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val sid = o.idStr("student_id")
                if (sid.isBlank()) continue
                val dataObj = o.optJSONObject("marks_data") ?: JSONObject()
                val m = LinkedHashMap<String, Int>()
                val keys = dataObj.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    if (!dataObj.isNull(k)) {
                        val v = dataObj.optString(k, "").toIntOrNull()
                        if (v != null) m[k] = v
                    }
                }
                result[sid] = m
            }
            result
        }

    suspend fun saveMarksheetsBatch(
        className: String,
        examName: String,
        marksByStudent: Map<String, Map<String, Int>>,
        token: String?
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val arr = JSONArray()
        marksByStudent.forEach { (studentId, marksMap) ->
            if (studentId.isNotBlank()) {
                val dataObj = JSONObject()
                marksMap.forEach { (k, v) -> dataObj.put(k, v) }
                arr.put(JSONObject().apply {
                    putId("student_id", studentId)
                    put("class_name", className)
                    put("exam_name", examName.trim())
                    put("marks_data", dataObj)
                })
            }
        }
        if (arr.length() == 0) return@withContext Result.failure(Exception("No marks to save."))
        executeUpsert("${baseUrl()}/rest/v1/marksheets?on_conflict=student_id,exam_name", arr.toString(), token)
    }

    // ==================== NOTICES ====================

    suspend fun fetchNotices(token: String? = null): List<NoticeRecord> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/notices?select=*&order=created_at.desc", token)
        List(arr.length()) { i -> parseNotice(arr.getJSONObject(i)) }
    }

    suspend fun publishNotice(
        title: String,
        content: String,
        targetClass: String,
        publishDate: String,
        token: String?
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("title", title.trim())
            put("content", content.trim())
            put("target_class", targetClass.ifBlank { "All" })
            put("publish_date", publishDate.ifBlank { Formatters.todayIso() })
        }
        executePost("${baseUrl()}/rest/v1/notices", payload.toString(), token)
    }

    suspend fun deleteNotice(id: String, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        executeDelete("${baseUrl()}/rest/v1/notices?id=eq.${enc(id)}", token)
    }

    // ==================== STUDENT PORTAL BUNDLE (Each table safely isolated) ====================

    suspend fun fetchStudentPortalData(studentId: String, studentClass: String = ""): StudentPortalBundle = withContext(Dispatchers.IO) {
        if (studentId.isBlank()) return@withContext StudentPortalBundle()
        val eid = enc(studentId)

        val attendance = try {
            val attArr = executeGetArray("${baseUrl()}/rest/v1/attendance?student_id=eq.$eid&select=*")
            List(attArr.length()) { i ->
                val o = attArr.getJSONObject(i)
                AttendanceRecord(
                    id = o.idStr("id"),
                    studentId = o.idStr("student_id").ifBlank { studentId },
                    className = o.str("class_name"),
                    date = o.str("date"),
                    status = o.str("status")
                )
            }
        } catch (_: Exception) {
            emptyList()
        }

        val transactions = try {
            val txArr = executeGetArray("${baseUrl()}/rest/v1/erp_transactions?student_id=eq.$eid&select=*&order=created_at.desc")
            List(txArr.length()) { i -> parseTransaction(txArr.getJSONObject(i)) }
        } catch (_: Exception) {
            emptyList()
        }

        val marksheets = try {
            val marksArr = executeGetArray("${baseUrl()}/rest/v1/marksheets?student_id=eq.$eid&select=*")
            List(marksArr.length()) { i ->
                val o = marksArr.getJSONObject(i)
                val dataObj = o.optJSONObject("marks_data") ?: JSONObject()
                val mMap = LinkedHashMap<String, Int>()
                val subjects = mutableListOf<Pair<String, Int>>()
                val keys = dataObj.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    val v = dataObj.optInt(k, 0)
                    mMap[k] = v
                    if (k.endsWith("_theory")) {
                        val sub = k.removeSuffix("_theory")
                        val theory = dataObj.optInt("${sub}_theory", 0)
                        val oral = dataObj.optInt("${sub}_oral", 0)
                        subjects.add(sub to (theory + oral))
                    }
                }
                MarksheetRecord(
                    id = o.idStr("id"),
                    studentId = o.idStr("student_id").ifBlank { studentId },
                    className = o.str("class_name"),
                    examName = o.str("exam_name", "Examination"),
                    marksMap = mMap,
                    subjectTotals = subjects
                )
            }
        } catch (_: Exception) {
            emptyList()
        }

        val upiPayments = try {
            val uArr = executeGetArray("${baseUrl()}/rest/v1/upi_payments?student_id=eq.$eid&select=*&order=created_at.desc")
            List(uArr.length()) { i -> parseUpiPayment(uArr.getJSONObject(i)) }
        } catch (_: Exception) {
            emptyList()
        }

        val homework = try {
            if (studentClass.isNotBlank()) {
                val hArr = executeGetArray("${baseUrl()}/rest/v1/homework?class_name=eq.${enc(studentClass)}&select=*&order=created_at.desc")
                List(hArr.length()) { i -> parseHomework(hArr.getJSONObject(i)) }
            } else emptyList()
        } catch (_: Exception) {
            emptyList()
        }

        val timetable = try {
            if (studentClass.isNotBlank()) {
                val tArr = executeGetArray("${baseUrl()}/rest/v1/timetables?class_name=eq.${enc(studentClass)}&select=*&order=period_no.asc")
                List(tArr.length()) { i -> parseTimetableSlot(tArr.getJSONObject(i)) }
            } else emptyList()
        } catch (_: Exception) {
            emptyList()
        }

        StudentPortalBundle(
            attendance = attendance,
            transactions = transactions,
            marksheets = marksheets,
            upiPayments = upiPayments,
            homework = homework,
            timetable = timetable
        )
    }

    // ==================== V2.4: UPI PAYMENTS, EXPENSES, PAYROLL, HOMEWORK, TIMETABLE ====================

    suspend fun fetchUpiPayments(token: String? = null): List<UpiPaymentRequest> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/upi_payments?select=*&order=created_at.desc", token)
        List(arr.length()) { i -> parseUpiPayment(arr.getJSONObject(i)) }
    }

    suspend fun submitUpiPayment(req: UpiPaymentRequest): Result<Unit> = withContext(Dispatchers.IO) {
        val basePayload = JSONObject().apply {
            put("student_id", req.studentId)
            put("student_name", req.studentName.trim())
            put("student_class", req.studentClass.trim())
            put("fee_type", req.feeType.ifBlank { "Tuition Fee" })
            putNum("amount", req.amount)
            put("utr_number", req.utrNumber.trim())
            put("status", "Pending")
        }
        val fullPayload = JSONObject(basePayload.toString()).apply {
            if (req.screenshotData.isNotBlank()) put("screenshot_data", req.screenshotData)
            if (req.screenshotUrl.isNotBlank()) put("screenshot_url", req.screenshotUrl)
        }
        val res = executePost("${baseUrl()}/rest/v1/upi_payments", fullPayload.toString(), null)
        if (res.isFailure && (res.exceptionOrNull()?.message?.contains("screenshot", ignoreCase = true) == true)) {
            executePost("${baseUrl()}/rest/v1/upi_payments", basePayload.toString(), null)
        } else {
            res
        }
    }

    suspend fun updateUpiPaymentStatus(
        id: String,
        status: String,
        token: String?,
        deleteScreenshot: Boolean = true
    ): Result<Unit> =
        withContext(Dispatchers.IO) {
            val fullPayload = JSONObject().apply {
                put("status", status)
                if (deleteScreenshot) {
                    put("screenshot_data", JSONObject.NULL)
                    put("screenshot_url", JSONObject.NULL)
                    put("verified_at", java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US).apply {
                        timeZone = java.util.TimeZone.getTimeZone("UTC")
                    }.format(java.util.Date()))
                }
            }
            val res = executePatch("${baseUrl()}/rest/v1/upi_payments?id=eq.${enc(id)}", fullPayload.toString(), token)
            if (res.isFailure && (
                res.exceptionOrNull()?.message?.contains("screenshot", ignoreCase = true) == true ||
                res.exceptionOrNull()?.message?.contains("verified_at", ignoreCase = true) == true
            )) {
                val fallbackPayload = JSONObject().apply { put("status", status) }
                executePatch("${baseUrl()}/rest/v1/upi_payments?id=eq.${enc(id)}", fallbackPayload.toString(), token)
            } else {
                res
            }
        }

    suspend fun fetchExpenses(token: String? = null): List<ExpenseRecord> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/school_expenses?select=*&order=expense_date.desc,id.desc", token)
        List(arr.length()) { i -> parseExpense(arr.getJSONObject(i)) }
    }

    suspend fun insertExpense(exp: ExpenseRecord, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("title", exp.title.trim())
            put("category", exp.category.ifBlank { "Misc" })
            putNum("amount", exp.amount)
            put("expense_date", exp.expenseDate.ifBlank { Formatters.todayIso() })
            put("notes", exp.notes.trim())
        }
        executePost("${baseUrl()}/rest/v1/school_expenses", payload.toString(), token)
    }

    suspend fun deleteExpense(id: String, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        executeDelete("${baseUrl()}/rest/v1/school_expenses?id=eq.${enc(id)}", token)
    }

    suspend fun fetchPayrollForMonth(yearMonth: String, token: String? = null): List<PayrollRecord> =
        withContext(Dispatchers.IO) {
            val arr = executeGetArray(
                "${baseUrl()}/rest/v1/staff_payroll?salary_month=eq.${enc(yearMonth)}&select=*&order=id.asc",
                token
            )
            List(arr.length()) { i -> parsePayroll(arr.getJSONObject(i)) }
        }

    suspend fun upsertPayroll(rec: PayrollRecord, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("staff_id", rec.staffId)
            put("staff_name", rec.staffName.trim())
            put("staff_role", rec.staffRole.ifBlank { "Teacher" })
            put("salary_month", rec.salaryMonth)
            putNum("base_salary", rec.baseSalary)
            putNum("bonus", rec.bonus)
            putNum("deduction", rec.deduction)
            putNum("net_salary", rec.netSalary)
            put("present_days", rec.presentDays)
            put("absent_days", rec.absentDays)
            put("status", rec.status.ifBlank { "Paid" })
            put("paid_date", rec.paidDate.ifBlank { Formatters.todayIso() })
        }
        executeUpsert("${baseUrl()}/rest/v1/staff_payroll?on_conflict=staff_id,salary_month", payload.toString(), token)
    }

    suspend fun fetchHomework(token: String? = null): List<HomeworkRecord> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/homework?select=*&order=created_at.desc", token)
        List(arr.length()) { i -> parseHomework(arr.getJSONObject(i)) }
    }

    suspend fun insertHomework(hw: HomeworkRecord, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("class_name", hw.className.trim())
            put("subject", hw.subject.trim())
            put("title", hw.title.trim())
            put("description", hw.description.trim())
            put("attachment_url", hw.attachmentUrl.trim())
            put("due_date", hw.dueDate.trim())
            put("teacher_name", hw.teacherName.trim())
        }
        executePost("${baseUrl()}/rest/v1/homework", payload.toString(), token)
    }

    suspend fun deleteHomework(id: String, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        executeDelete("${baseUrl()}/rest/v1/homework?id=eq.${enc(id)}", token)
    }

    suspend fun fetchTimetables(token: String? = null): List<TimetableSlot> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/timetables?select=*&order=period_no.asc", token)
        List(arr.length()) { i -> parseTimetableSlot(arr.getJSONObject(i)) }
    }

    suspend fun insertTimetableSlot(slot: TimetableSlot, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("class_name", slot.className.trim())
            put("day_of_week", slot.dayOfWeek.ifBlank { "Monday" })
            put("period_no", slot.periodNo)
            put("time_slot", slot.timeSlot.trim())
            put("subject", slot.subject.trim())
            put("teacher_name", slot.teacherName.trim())
        }
        executePost("${baseUrl()}/rest/v1/timetables", payload.toString(), token)
    }

    suspend fun deleteTimetableSlot(id: String, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        executeDelete("${baseUrl()}/rest/v1/timetables?id=eq.${enc(id)}", token)
    }

    // ==================== SYSTEM RESET (UUID & BigInt Safe: id=not.is.null) ====================

    suspend fun performSystemReset(selection: ResetSelection, token: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            try {
                if (selection.erpTransactions || selection.students) {
                    executeDelete("${baseUrl()}/rest/v1/erp_transactions?id=not.is.null", token)
                    runCatching { executeDelete("${baseUrl()}/rest/v1/upi_payments?id=not.is.null", token) }
                }
                if (selection.attendance || selection.students) {
                    executeDelete("${baseUrl()}/rest/v1/attendance?id=not.is.null", token)
                    executeDelete("${baseUrl()}/rest/v1/attendance_day_types?date=not.is.null", token)
                }
                if (selection.marksheets || selection.students) {
                    executeDelete("${baseUrl()}/rest/v1/marksheets?id=not.is.null", token)
                }
                if (selection.students) {
                    executeDelete("${baseUrl()}/rest/v1/students?id=not.is.null", token)
                }
                if (selection.notices) {
                    executeDelete("${baseUrl()}/rest/v1/notices?id=not.is.null", token)
                }
                if (selection.staff) {
                    runCatching { executeDelete("${baseUrl()}/rest/v1/staff_payroll?id=not.is.null", token) }
                    executeDelete("${baseUrl()}/rest/v1/staff?id=not.is.null", token)
                }
                if (selection.classConfigs) {
                    executeDelete("${baseUrl()}/rest/v1/class_configs?class_name=not.is.null", token)
                }
                if (selection.schoolSettings) {
                    executeDelete("${baseUrl()}/rest/v1/school_settings?id=eq.1", token)
                }
                Result.success(Unit)
            } catch (e: Exception) {
                Result.failure(Exception("System reset failed: ${e.message}"))
            }
        }

    // ==================== LOW-LEVEL HTTP HELPERS (AUTO JWT REFRESH & 401 RETRY) ====================

    private fun executeGetArray(url: String, token: String? = null): JSONArray {
        var bearer = resolveBearer(token)
        var lastError = "Request error"
        for (attempt in 0..1) {
            val req = Request.Builder()
                .url(url)
                .get()
                .header("apikey", anonKey())
                .header("Authorization", "Bearer $bearer")
                .build()
            var retry = false
            var parsed: JSONArray? = null
            client.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (resp.isSuccessful) {
                    parsed = if (body.trim().startsWith("[")) JSONArray(body) else JSONArray()
                } else if (attempt == 0 && isJwtAuthError(resp.code, body) && canAttemptAdminRefresh(token)) {
                    val fresh = refreshAdminTokenSync(force = true)
                    if (!fresh.isNullOrBlank()) {
                        bearer = fresh
                        retry = true
                    } else {
                        lastError = extractErrorDetail(body, resp.code, "Session expired")
                    }
                } else {
                    lastError = extractErrorDetail(body, resp.code, "Request error")
                }
            }
            if (parsed != null) return parsed!!
            if (!retry) throw IllegalStateException(lastError)
        }
        throw IllegalStateException(lastError)
    }

    private fun executeWrite(
        method: String,
        url: String,
        jsonBody: String?,
        token: String?,
        preferHeader: String?,
        errorPrefix: String
    ): Result<Unit> {
        return try {
            var bearer = resolveBearer(token)
            for (attempt in 0..1) {
                val builder = Request.Builder()
                    .url(url)
                    .header("apikey", anonKey())
                    .header("Authorization", "Bearer $bearer")
                if (jsonBody != null) {
                    builder.header("Content-Type", "application/json")
                }
                if (!preferHeader.isNullOrBlank()) {
                    builder.header("Prefer", preferHeader)
                }
                when (method) {
                    "POST" -> builder.post((jsonBody ?: "{}").toRequestBody(jsonMedia))
                    "PATCH" -> builder.patch((jsonBody ?: "{}").toRequestBody(jsonMedia))
                    "DELETE" -> builder.delete()
                }
                var retry = false
                var outcome: Result<Unit>? = null
                client.newCall(builder.build()).execute().use { resp ->
                    val body = resp.body?.string().orEmpty()
                    if (resp.isSuccessful) {
                        outcome = Result.success(Unit)
                    } else if (attempt == 0 && isJwtAuthError(resp.code, body) && canAttemptAdminRefresh(token)) {
                        val fresh = refreshAdminTokenSync(force = true)
                        if (!fresh.isNullOrBlank()) {
                            bearer = fresh
                            retry = true
                        } else {
                            outcome = Result.failure(Exception("Session expired. Please sign in again."))
                        }
                    } else {
                        outcome = Result.failure(Exception(extractErrorDetail(body, resp.code, errorPrefix)))
                    }
                }
                if (!retry && outcome != null) return outcome!!
            }
            Result.failure(Exception("Session expired. Please sign in again."))
        } catch (e: Exception) {
            Result.failure(Exception("Network error: ${e.message}"))
        }
    }

    private fun executePost(url: String, jsonBody: String, token: String?): Result<Unit> =
        executeWrite("POST", url, jsonBody, token, "return=minimal", "Save error")

    private fun executeUpsert(url: String, jsonBody: String, token: String?): Result<Unit> =
        executeWrite("POST", url, jsonBody, token, "resolution=merge-duplicates,return=minimal", "Sync error")

    private fun executePatch(url: String, jsonBody: String, token: String?): Result<Unit> =
        executeWrite("PATCH", url, jsonBody, token, "return=minimal", "Update error")

    private fun executeDelete(url: String, token: String?): Result<Unit> =
        executeWrite("DELETE", url, null, token, null, "Delete error")

    // ==================== PARSERS ====================

    private fun parseStudent(o: JSONObject): StudentRecord {
        return StudentRecord(
            id = o.idStr("id"),
            uniqueId = o.str("unique_id"),
            rollNo = o.optInt("roll_no", 0),
            name = o.str("name"),
            fatherName = o.str("father_name"),
            motherName = o.str("mother_name"),
            dob = o.str("dob"),
            studentClass = o.str("student_class"),
            phone = o.str("phone"),
            bloodGroup = o.str("blood_group"),
            address = o.str("address"),
            gender = o.str("gender", "Male"),
            photoUrl = o.str("photo_url"),
            aadharNo = o.str("aadhar_no"),
            religion = o.str("religion"),
            category = o.str("category", "General"),
            status = o.str("status", "Active"),
            passoutYear = o.str("passout_year"),
            transferDate = o.str("transfer_date"),
            tcReason = o.str("tc_reason"),
            agreedMonthlyFee = o.nullableDouble("agreed_monthly_fee"),
            agreedAdmissionFee = o.nullableDouble("agreed_admission_fee")
        )
    }

    private fun parseStaff(o: JSONObject): StaffRecord {
        val permStr = when {
            !o.has("permissions") || o.isNull("permissions") -> "{}"
            o.optJSONObject("permissions") != null -> o.optJSONObject("permissions").toString()
            else -> o.str("permissions", "{}")
        }
        return StaffRecord(
            id = o.idStr("id"),
            name = o.str("name"),
            role = o.str("role", "Teacher"),
            phone = o.str("phone"),
            password = o.str("password"),
            salary = o.optDouble("salary", 0.0),
            status = o.str("status", "Active"),
            permissionsJson = permStr
        )
    }

    private fun parseTransaction(o: JSONObject): ErpTransaction {
        return ErpTransaction(
            id = o.idStr("id"),
            studentId = o.idStr("student_id"),
            feeType = o.str("fee_type"),
            amount = o.optDouble("amount", 0.0),
            discount = o.optDouble("discount", 0.0),
            finalAmount = o.optDouble("final_amount", 0.0),
            paidAmount = o.nullableDouble("paid_amount"),
            pendingAmount = o.optDouble("pending_amount", 0.0),
            status = o.str("status", "Paid"),
            createdAt = o.str("created_at")
        )
    }

    private fun parseNotice(o: JSONObject): NoticeRecord {
        return NoticeRecord(
            id = o.idStr("id"),
            title = o.str("title"),
            content = o.str("content"),
            targetClass = o.str("target_class", "All"),
            publishDate = o.str("publish_date")
        )
    }

    private fun parseUpiPayment(o: JSONObject): UpiPaymentRequest {
        return UpiPaymentRequest(
            id = o.idStr("id"),
            studentId = o.idStr("student_id"),
            studentName = o.str("student_name"),
            studentClass = o.str("student_class"),
            feeType = o.str("fee_type", "Tuition Fee"),
            amount = o.optDouble("amount", 0.0),
            utrNumber = o.str("utr_number"),
            status = o.str("status", "Pending"),
            createdAt = o.str("created_at"),
            screenshotData = o.str("screenshot_data"),
            screenshotUrl = o.str("screenshot_url"),
            verifiedAt = o.str("verified_at")
        )
    }

    private fun parseExpense(o: JSONObject): ExpenseRecord {
        return ExpenseRecord(
            id = o.idStr("id"),
            title = o.str("title"),
            category = o.str("category", "Misc"),
            amount = o.optDouble("amount", 0.0),
            expenseDate = o.str("expense_date"),
            notes = o.str("notes")
        )
    }

    private fun parsePayroll(o: JSONObject): PayrollRecord {
        return PayrollRecord(
            id = o.idStr("id"),
            staffId = o.idStr("staff_id"),
            staffName = o.str("staff_name"),
            staffRole = o.str("staff_role", "Teacher"),
            salaryMonth = o.str("salary_month"),
            baseSalary = o.optDouble("base_salary", 0.0),
            bonus = o.optDouble("bonus", 0.0),
            deduction = o.optDouble("deduction", 0.0),
            netSalary = o.optDouble("net_salary", 0.0),
            presentDays = o.optInt("present_days", 0),
            absentDays = o.optInt("absent_days", 0),
            status = o.str("status", "Paid"),
            paidDate = o.str("paid_date")
        )
    }

    private fun parseHomework(o: JSONObject): HomeworkRecord {
        return HomeworkRecord(
            id = o.idStr("id"),
            className = o.str("class_name"),
            subject = o.str("subject"),
            title = o.str("title"),
            description = o.str("description"),
            attachmentUrl = o.str("attachment_url"),
            dueDate = o.str("due_date"),
            teacherName = o.str("teacher_name"),
            createdAt = o.str("created_at")
        )
    }

    private fun parseTimetableSlot(o: JSONObject): TimetableSlot {
        return TimetableSlot(
            id = o.idStr("id"),
            className = o.str("class_name"),
            dayOfWeek = o.str("day_of_week", "Monday"),
            periodNo = o.optInt("period_no", 1),
            timeSlot = o.str("time_slot"),
            subject = o.str("subject"),
            teacherName = o.str("teacher_name")
        )
    }
}
