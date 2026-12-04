package com.saifurx.ims.data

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

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(25, TimeUnit.SECONDS)
        .build()

    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    private fun baseUrl(): String = sessionStore.getSupabaseUrl()
    private fun anonKey(): String = sessionStore.getSupabaseAnonKey()
    private fun enc(v: String): String = URLEncoder.encode(v, "UTF-8")

    private fun authBearer(accessToken: String? = null): String {
        return if (!accessToken.isNullOrBlank()) accessToken else anonKey()
    }

    private fun JSONObject.str(key: String, fallback: String = ""): String {
        if (!has(key) || isNull(key)) return fallback
        val v = optString(key, fallback)
        return if (v == "null") fallback else v
    }

    private fun JSONObject.nullableDouble(key: String): Double? {
        if (!has(key) || isNull(key)) return null
        val s = optString(key, "")
        if (s.isBlank() || s == "null") return null
        return s.toDoubleOrNull()
    }

    // ==================== AUTH ====================

    suspend fun adminLogin(email: String, password: String): Result<UserSession> =
        withContext(Dispatchers.IO) {
            try {
                if (!sessionStore.isConfigured()) {
                    return@withContext Result.failure(Exception("Supabase server configured noy!"))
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
                        return@withContext Result.failure(Exception("ভুল অ্যাডমিন ইমেইল অথবা পাসওয়ার্ড!"))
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
                Result.failure(Exception("নেটওয়ার্ক সমস্যা হয়েছে। ইন্টারনেট চেক করুন।"))
            }
        }

    suspend fun updateAdminPassword(newPassword: String, accessToken: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            try {
                val payload = JSONObject().apply { put("password", newPassword) }.toString()
                val req = Request.Builder()
                    .url("${baseUrl()}/auth/v1/user")
                    .put(payload.toRequestBody(jsonMedia))
                    .header("apikey", anonKey())
                    .header("Authorization", "Bearer $accessToken")
                    .header("Content-Type", "application/json")
                    .build()
                client.newCall(req).execute().use { resp ->
                    if (resp.isSuccessful) Result.success(Unit)
                    else Result.failure(Exception("Password update failed (${resp.code}). Re-login kore try koro."))
                }
            } catch (e: Exception) {
                Result.failure(Exception("Password update failed: ${e.message}"))
            }
        }

    suspend fun teacherLogin(phone: String, password: String): Result<UserSession> =
        withContext(Dispatchers.IO) {
            try {
                if (!sessionStore.isConfigured()) {
                    return@withContext Result.failure(Exception("Supabase server configured noy!"))
                }
                val url = "${baseUrl()}/rest/v1/staff?phone=eq.${enc(phone.trim())}&password=eq.${enc(password.trim())}&select=*&limit=1"
                val arr = executeGetArray(url)
                if (arr.length() == 0) {
                    return@withContext Result.failure(Exception("মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়!"))
                }
                val staff = parseStaff(arr.getJSONObject(0))
                if (!staff.isActive) {
                    return@withContext Result.failure(Exception("আপনার অ্যাকাউন্টটি নিষ্ক্রিয় রয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।"))
                }
                Result.success(UserSession(role = UserRole.TEACHER, teacher = staff))
            } catch (_: Exception) {
                Result.failure(Exception("লগইন করা যায়নি। ইন্টারনেট চেক করুন।"))
            }
        }

    suspend fun studentLogin(uniqueId: String, dob: String): Result<UserSession> =
        withContext(Dispatchers.IO) {
            try {
                if (!sessionStore.isConfigured()) {
                    return@withContext Result.failure(Exception("Supabase server configured noy!"))
                }
                val url = "${baseUrl()}/rest/v1/students?unique_id=eq.${enc(uniqueId.trim())}&dob=eq.${enc(dob.trim())}&select=*&limit=1"
                val arr = executeGetArray(url)
                if (arr.length() == 0) {
                    return@withContext Result.failure(Exception("ইউনিক আইডি অথবা জন্মতারিখ সঠিক নয়!"))
                }
                val student = parseStudent(arr.getJSONObject(0))
                if (!student.isActive) {
                    return@withContext Result.failure(Exception("এই শিক্ষার্থীর প্রোফাইলটি বর্তমানে সক্রিয় নেই।"))
                }
                Result.success(UserSession(role = UserRole.STUDENT, student = student))
            } catch (_: Exception) {
                Result.failure(Exception("লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।"))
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
                medium = o.str("medium")
            )
        } catch (_: Exception) {
            null
        }
    }

    suspend fun saveSchoolSettings(school: SchoolSettings, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            val payload = JSONObject().apply {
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
            executeUpsert("${baseUrl()}/rest/v1/school_settings?on_conflict=id", payload.toString(), token)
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
            executePatch("${baseUrl()}/rest/v1/students?id=eq.${student.id}", payload.toString(), token)
        }

    suspend fun updateStudentFields(studentId: Long, fields: JSONObject, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            executePatch("${baseUrl()}/rest/v1/students?id=eq.$studentId", fields.toString(), token)
        }

    suspend fun deleteStudentCascade(studentId: Long, token: String?): Result<Unit> =
        withContext(Dispatchers.IO) {
            executeDelete("${baseUrl()}/rest/v1/erp_transactions?student_id=eq.$studentId", token)
            executeDelete("${baseUrl()}/rest/v1/attendance?student_id=eq.$studentId", token)
            executeDelete("${baseUrl()}/rest/v1/marksheets?student_id=eq.$studentId", token)
            executeDelete("${baseUrl()}/rest/v1/students?id=eq.$studentId", token)
        }

    // ==================== STAFF & PERMISSIONS ====================

    suspend fun fetchFreshTeacher(id: Long): StaffRecord? = withContext(Dispatchers.IO) {
        try {
            val arr = executeGetArray("${baseUrl()}/rest/v1/staff?id=eq.$id&select=*&limit=1")
            if (arr.length() > 0) parseStaff(arr.getJSONObject(0)) else null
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
            val payload = JSONObject().apply {
                put("name", staff.name.trim())
                put("role", staff.role.ifBlank { "Teacher" })
                put("phone", staff.phone.trim())
                put("password", staff.password.trim())
                put("salary", staff.salary)
                put("status", staff.status.ifBlank { "Active" })
                put("permissions", Permissions.toJsonObject(perms))
            }
            if (staff.id > 0L) {
                executePatch("${baseUrl()}/rest/v1/staff?id=eq.${staff.id}", payload.toString(), token)
            } else {
                executePost("${baseUrl()}/rest/v1/staff", payload.toString(), token)
            }
        }

    suspend fun updateStaffPermissionsAndStatus(
        staffId: Long,
        status: String,
        perms: Map<String, Boolean>,
        token: String?
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("status", status)
            put("permissions", Permissions.toJsonObject(perms))
        }
        executePatch("${baseUrl()}/rest/v1/staff?id=eq.$staffId", payload.toString(), token)
    }

    suspend fun deleteStaff(staffId: Long, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        executeDelete("${baseUrl()}/rest/v1/staff?id=eq.$staffId", token)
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
            put("admission_fee", config.admissionFee)
            put("tuition_fee", config.tuitionFee)
            put("exam1_fee", config.exam1Fee)
            put("exam2_fee", config.exam2Fee)
            put("exam3_fee", config.exam3Fee)
            put("custom_fee", config.customFee)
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
            val arr = JSONArray()
            items.forEach { tx ->
                arr.put(JSONObject().apply {
                    put("student_id", tx.studentId)
                    put("fee_type", tx.feeType)
                    put("amount", tx.amount)
                    put("discount", tx.discount)
                    put("final_amount", tx.finalAmount)
                    put("paid_amount", tx.paidAmount ?: tx.finalAmount)
                    put("pending_amount", tx.pendingAmount)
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
                put("amount", tx.amount)
                put("discount", tx.discount)
                put("final_amount", net)
                put("paid_amount", paid)
                put("pending_amount", pending)
                put("status", status)
            }
            executePatch("${baseUrl()}/rest/v1/erp_transactions?id=eq.${tx.id}", payload.toString(), token)
        }

    // ==================== ATTENDANCE ====================

    suspend fun fetchDailyAttendance(className: String, date: String, token: String?): Map<Long, String> =
        withContext(Dispatchers.IO) {
            val arr = executeGetArray(
                "${baseUrl()}/rest/v1/attendance?class_name=eq.${enc(className)}&date=eq.${enc(date)}&select=*",
                token
            )
            val map = LinkedHashMap<Long, String>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                map[o.optLong("student_id", 0L)] = o.str("status")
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
                    id = o.optLong("id", 0L),
                    studentId = o.optLong("student_id", 0L),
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
                arr.put(JSONObject().apply {
                    put("student_id", rec.studentId)
                    put("class_name", rec.className)
                    put("date", rec.date)
                    put("status", rec.status)
                })
            }
            executeUpsert("${baseUrl()}/rest/v1/attendance?on_conflict=student_id,date", arr.toString(), token)
        }

    // ==================== MARKSHEETS ====================

    suspend fun fetchClassMarksheets(className: String, examName: String, token: String?): Map<Long, Map<String, Int>> =
        withContext(Dispatchers.IO) {
            val arr = executeGetArray(
                "${baseUrl()}/rest/v1/marksheets?class_name=eq.${enc(className)}&exam_name=eq.${enc(examName)}&select=*",
                token
            )
            val result = LinkedHashMap<Long, Map<String, Int>>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val sid = o.optLong("student_id", 0L)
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
        marksByStudent: Map<Long, Map<String, Int>>,
        token: String?
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val arr = JSONArray()
        marksByStudent.forEach { (studentId, marksMap) ->
            val dataObj = JSONObject()
            marksMap.forEach { (k, v) -> dataObj.put(k, v) }
            arr.put(JSONObject().apply {
                put("student_id", studentId)
                put("class_name", className)
                put("exam_name", examName.trim())
                put("marks_data", dataObj)
            })
        }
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

    suspend fun deleteNotice(id: Long, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        executeDelete("${baseUrl()}/rest/v1/notices?id=eq.$id", token)
    }

    // ==================== STUDENT PORTAL BUNDLE ====================

    suspend fun fetchStudentPortalData(studentId: Long): StudentPortalBundle = withContext(Dispatchers.IO) {
        val attArr = executeGetArray("${baseUrl()}/rest/v1/attendance?student_id=eq.$studentId&select=*")
        val txArr = executeGetArray("${baseUrl()}/rest/v1/erp_transactions?student_id=eq.$studentId&select=*&order=created_at.desc")
        val marksArr = executeGetArray("${baseUrl()}/rest/v1/marksheets?student_id=eq.$studentId&select=*")

        val attendance = List(attArr.length()) { i ->
            val o = attArr.getJSONObject(i)
            AttendanceRecord(
                id = o.optLong("id", 0L),
                studentId = o.optLong("student_id", studentId),
                className = o.str("class_name"),
                date = o.str("date"),
                status = o.str("status")
            )
        }
        val transactions = List(txArr.length()) { i -> parseTransaction(txArr.getJSONObject(i)) }
        val marksheets = List(marksArr.length()) { i ->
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
                id = o.optLong("id", 0L),
                studentId = o.optLong("student_id", studentId),
                className = o.str("class_name"),
                examName = o.str("exam_name", "Examination"),
                marksMap = mMap,
                subjectTotals = subjects
            )
        }
        StudentPortalBundle(attendance = attendance, transactions = transactions, marksheets = marksheets)
    }

    // ==================== SYSTEM RESET ====================

    suspend fun performSystemReset(selection: ResetSelection, token: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            try {
                // Delete dependent tables first to satisfy foreign key constraints
                if (selection.erpTransactions || selection.students) {
                    executeDelete("${baseUrl()}/rest/v1/erp_transactions?id=gt.0", token)
                }
                if (selection.attendance || selection.students) {
                    executeDelete("${baseUrl()}/rest/v1/attendance?id=gt.0", token)
                    executeDelete("${baseUrl()}/rest/v1/attendance_day_types?date=neq.1900-01-01", token)
                }
                if (selection.marksheets || selection.students) {
                    executeDelete("${baseUrl()}/rest/v1/marksheets?id=gt.0", token)
                }
                if (selection.students) {
                    executeDelete("${baseUrl()}/rest/v1/students?id=gt.0", token)
                }
                if (selection.notices) {
                    executeDelete("${baseUrl()}/rest/v1/notices?id=gt.0", token)
                }
                if (selection.staff) {
                    executeDelete("${baseUrl()}/rest/v1/staff?id=gt.0", token)
                }
                if (selection.classConfigs) {
                    executeDelete("${baseUrl()}/rest/v1/class_configs?class_name=neq.__keep_none__", token)
                }
                if (selection.schoolSettings) {
                    executeDelete("${baseUrl()}/rest/v1/school_settings?id=eq.1", token)
                }
                Result.success(Unit)
            } catch (e: Exception) {
                Result.failure(Exception("System reset failed: ${e.message}"))
            }
        }

    // ==================== LOW-LEVEL HTTP HELPERS ====================

    private fun executeGetArray(url: String, token: String? = null): JSONArray {
        val req = Request.Builder()
            .url(url)
            .get()
            .header("apikey", anonKey())
            .header("Authorization", "Bearer ${authBearer(token)}")
            .build()
        client.newCall(req).execute().use { resp ->
            val body = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) throw IllegalStateException("HTTP ${resp.code}")
            return if (body.trim().startsWith("[")) JSONArray(body) else JSONArray()
        }
    }

    private fun executePost(url: String, jsonBody: String, token: String?): Result<Unit> {
        return try {
            val req = Request.Builder()
                .url(url)
                .post(jsonBody.toRequestBody(jsonMedia))
                .header("apikey", anonKey())
                .header("Authorization", "Bearer ${authBearer(token)}")
                .header("Content-Type", "application/json")
                .header("Prefer", "return=minimal")
                .build()
            client.newCall(req).execute().use { resp ->
                if (resp.isSuccessful) Result.success(Unit)
                else Result.failure(Exception("Save error (${resp.code})"))
            }
        } catch (e: Exception) {
            Result.failure(Exception("Network error: ${e.message}"))
        }
    }

    private fun executeUpsert(url: String, jsonBody: String, token: String?): Result<Unit> {
        return try {
            val req = Request.Builder()
                .url(url)
                .post(jsonBody.toRequestBody(jsonMedia))
                .header("apikey", anonKey())
                .header("Authorization", "Bearer ${authBearer(token)}")
                .header("Content-Type", "application/json")
                .header("Prefer", "resolution=merge-duplicates,return=minimal")
                .build()
            client.newCall(req).execute().use { resp ->
                if (resp.isSuccessful) Result.success(Unit)
                else Result.failure(Exception("Sync error (${resp.code})"))
            }
        } catch (e: Exception) {
            Result.failure(Exception("Network error: ${e.message}"))
        }
    }

    private fun executePatch(url: String, jsonBody: String, token: String?): Result<Unit> {
        return try {
            val req = Request.Builder()
                .url(url)
                .patch(jsonBody.toRequestBody(jsonMedia))
                .header("apikey", anonKey())
                .header("Authorization", "Bearer ${authBearer(token)}")
                .header("Content-Type", "application/json")
                .header("Prefer", "return=minimal")
                .build()
            client.newCall(req).execute().use { resp ->
                if (resp.isSuccessful) Result.success(Unit)
                else Result.failure(Exception("Update error (${resp.code})"))
            }
        } catch (e: Exception) {
            Result.failure(Exception("Network error: ${e.message}"))
        }
    }

    private fun executeDelete(url: String, token: String?): Result<Unit> {
        return try {
            val req = Request.Builder()
                .url(url)
                .delete()
                .header("apikey", anonKey())
                .header("Authorization", "Bearer ${authBearer(token)}")
                .build()
            client.newCall(req).execute().use { resp ->
                if (resp.isSuccessful) Result.success(Unit)
                else Result.failure(Exception("Delete error (${resp.code})"))
            }
        } catch (e: Exception) {
            Result.failure(Exception("Network error: ${e.message}"))
        }
    }

    // ==================== PARSERS ====================

    private fun parseStudent(o: JSONObject): StudentRecord {
        return StudentRecord(
            id = o.optLong("id", 0L),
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
            id = o.optLong("id", 0L),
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
            id = o.optLong("id", 0L),
            studentId = o.optLong("student_id", 0L),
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
            id = o.optLong("id", 0L),
            title = o.str("title"),
            content = o.str("content"),
            targetClass = o.str("target_class", "All"),
            publishDate = o.str("publish_date")
        )
    }
}
