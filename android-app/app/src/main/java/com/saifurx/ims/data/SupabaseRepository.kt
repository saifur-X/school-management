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
import java.util.concurrent.TimeUnit

class SupabaseRepository(private val sessionStore: SessionStore) {

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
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
            } catch (e: Exception) {
                Result.failure(Exception("নেটওয়ার্ক সমস্যা হয়েছে। ইন্টারনেট চেক করুন।"))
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
            } catch (e: Exception) {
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
            } catch (e: Exception) {
                Result.failure(Exception("লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।"))
            }
        }

    suspend fun fetchFreshTeacher(id: Long): StaffRecord? = withContext(Dispatchers.IO) {
        try {
            val arr = executeGetArray("${baseUrl()}/rest/v1/staff?id=eq.$id&select=*&limit=1")
            if (arr.length() > 0) parseStaff(arr.getJSONObject(0)) else null
        } catch (_: Exception) {
            null
        }
    }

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

    suspend fun fetchStudents(token: String? = null): List<StudentRecord> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/students?select=*&order=student_class.asc,roll_no.asc", token)
        List(arr.length()) { i -> parseStudent(arr.getJSONObject(i)) }
    }

    suspend fun fetchStaff(token: String? = null): List<StaffRecord> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/staff?select=*&order=id.asc", token)
        List(arr.length()) { i -> parseStaff(arr.getJSONObject(i)) }
    }

    suspend fun fetchTransactions(token: String? = null): List<ErpTransaction> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/erp_transactions?select=*&order=created_at.desc", token)
        List(arr.length()) { i -> parseTransaction(arr.getJSONObject(i)) }
    }

    suspend fun fetchNotices(token: String? = null): List<NoticeRecord> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/notices?select=*&order=created_at.desc", token)
        List(arr.length()) { i -> parseNotice(arr.getJSONObject(i)) }
    }

    suspend fun fetchClassConfigs(token: String? = null): Map<String, ClassConfig> = withContext(Dispatchers.IO) {
        val arr = executeGetArray("${baseUrl()}/rest/v1/class_configs?select=*", token)
        val map = LinkedHashMap<String, ClassConfig>()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            val cls = o.str("class_name")
            if (cls.isNotBlank()) {
                map[cls] = ClassConfig(
                    className = cls,
                    academicYear = o.str("academic_year", "2026"),
                    startMonth = o.optInt("start_month", 1).coerceIn(1, 12),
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
            val subjects = mutableListOf<Pair<String, Int>>()
            val keys = dataObj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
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
                subjectTotals = subjects
            )
        }
        StudentPortalBundle(attendance = attendance, transactions = transactions, marksheets = marksheets)
    }

    suspend fun publishNotice(
        title: String,
        content: String,
        targetClass: String,
        publishDate: String,
        token: String?
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("title", title.trim())
                put("content", content.trim())
                put("target_class", targetClass.ifBlank { "All" })
                put("publish_date", publishDate.ifBlank { Formatters.todayIso() })
            }.toString()

            val req = Request.Builder()
                .url("${baseUrl()}/rest/v1/notices")
                .post(payload.toRequestBody(jsonMedia))
                .header("apikey", anonKey())
                .header("Authorization", "Bearer ${authBearer(token)}")
                .header("Content-Type", "application/json")
                .header("Prefer", "return=minimal")
                .build()

            client.newCall(req).execute().use { resp ->
                if (resp.isSuccessful) Result.success(Unit)
                else Result.failure(Exception("Notice publish failed (${resp.code})"))
            }
        } catch (e: Exception) {
            Result.failure(Exception("Notice publish failed: ${e.message}"))
        }
    }

    suspend fun deleteNotice(id: Long, token: String?): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val req = Request.Builder()
                .url("${baseUrl()}/rest/v1/notices?id=eq.$id")
                .delete()
                .header("apikey", anonKey())
                .header("Authorization", "Bearer ${authBearer(token)}")
                .build()

            client.newCall(req).execute().use { resp ->
                if (resp.isSuccessful) Result.success(Unit)
                else Result.failure(Exception("Delete failed (${resp.code})"))
            }
        } catch (e: Exception) {
            Result.failure(Exception("Delete failed: ${e.message}"))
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

    private fun executeGetArray(url: String, token: String? = null): JSONArray {
        val req = Request.Builder()
            .url(url)
            .get()
            .header("apikey", anonKey())
            .header("Authorization", "Bearer ${authBearer(token)}")
            .build()

        client.newCall(req).execute().use { resp ->
            val body = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) {
                throw IllegalStateException("HTTP ${resp.code}")
            }
            return if (body.trim().startsWith("[")) JSONArray(body) else JSONArray()
        }
    }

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
            status = o.str("status", "Active"),
            passoutYear = o.str("passout_year"),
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
