package com.saifurx.ims.data

import org.json.JSONObject

data class PermissionModuleMeta(
    val key: String,
    val label: String,
    val desc: String
)

object Permissions {
    val MODULES = listOf(
        PermissionModuleMeta("students", "Students Directory", "Admission, edit profile, promotion & CSV"),
        PermissionModuleMeta("attendance", "Smart Attendance", "Daily sheet, ID scan & monthly 75% register"),
        PermissionModuleMeta("mark_entry", "Mark Entry & Transcripts", "Enter exam marks & print marksheet PDFs"),
        PermissionModuleMeta("notices", "Publish Notices", "Create & publish official school notices"),
        PermissionModuleMeta("idcard", "PVC ID Cards", "Generate & print ISO CR80 student ID cards"),
        PermissionModuleMeta("erp", "ERP Billing & Fees", "Collect fees, track dues & print receipts"),
        PermissionModuleMeta("class_mgmt", "Class & Fee Config", "Configure session, subjects & class fees"),
        PermissionModuleMeta("staff", "Staff & Teachers", "View staff records & salary details"),
        PermissionModuleMeta("profile", "School Profile", "View & edit school branding & contact info")
    )

    val ALL_KEYS = MODULES.map { it.key }

    val DEFAULT_TEACHER = mapOf(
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

    val ACCOUNTANT_PRESET = mapOf(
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

    val ATTENDANCE_ONLY_PRESET = ALL_KEYS.associateWith { it == "attendance" }

    val FULL_ACCESS_PRESET = ALL_KEYS.associateWith { true }

    fun presetForRole(role: String?): Map<String, Boolean> {
        val r = (role ?: "").lowercase()
        return if (r.contains("accountant") || r.contains("clerk")) {
            ACCOUNTANT_PRESET
        } else {
            DEFAULT_TEACHER
        }
    }

    fun resolve(staff: StaffRecord?): Map<String, Boolean> {
        if (staff == null) return FULL_ACCESS_PRESET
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

    fun countEnabled(staff: StaffRecord?): Int = resolve(staff).values.count { it }

    fun toJsonObject(map: Map<String, Boolean>): JSONObject {
        val obj = JSONObject()
        ALL_KEYS.forEach { k -> obj.put(k, map[k] == true) }
        return obj
    }

    fun hasPermission(session: UserSession?, key: String): Boolean {
        if (session == null) return false
        if (session.role == UserRole.ADMIN) return true
        if (session.role == UserRole.STUDENT) return false
        return resolve(session.teacher)[key] == true
    }
}
