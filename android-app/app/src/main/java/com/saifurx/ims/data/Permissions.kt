package com.saifurx.ims.data

import org.json.JSONObject

object Permissions {
    val ALL_KEYS = listOf(
        "students",
        "attendance",
        "mark_entry",
        "notices",
        "idcard",
        "erp",
        "class_mgmt",
        "staff",
        "profile"
    )

    private val DEFAULT_TEACHER = mapOf(
        "students" to true,
        "attendance" to true,
        "mark_entry" to true,
        "notices" to true,
        "idcard" to true,
        "erp" to false,
        "class_mgmt" to false,
        "staff" to false,
        "profile" to false
    )

    private val ACCOUNTANT_PRESET = mapOf(
        "students" to true,
        "attendance" to false,
        "mark_entry" to false,
        "notices" to true,
        "idcard" to true,
        "erp" to true,
        "class_mgmt" to true,
        "staff" to false,
        "profile" to false
    )

    fun presetForRole(role: String?): Map<String, Boolean> {
        val r = (role ?: "").lowercase()
        return if (r.contains("accountant") || r.contains("clerk")) {
            ACCOUNTANT_PRESET
        } else {
            DEFAULT_TEACHER
        }
    }

    fun resolve(staff: StaffRecord?): Map<String, Boolean> {
        if (staff == null) return ALL_KEYS.associateWith { true }
        val base = presetForRole(staff.role)
        val raw = staff.permissionsJson.trim()
        if (raw.isBlank() || raw == "{}") return base
        return try {
            val obj = JSONObject(raw)
            ALL_KEYS.associateWith { key ->
                if (obj.has(key) && !obj.isNull(key)) obj.optBoolean(key, base[key] ?: false)
                else base[key] ?: false
            }
        } catch (_: Exception) {
            base
        }
    }

    fun hasPermission(session: UserSession?, key: String): Boolean {
        if (session == null) return false
        if (session.role == UserRole.ADMIN) return true
        if (session.role == UserRole.STUDENT) return false
        return resolve(session.teacher)[key] == true
    }
}
