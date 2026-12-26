package com.saifurx.ims.data

import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Calendar

/**
 * i MS School ERP v6.1 — Unified ID System, Salted SHA-256 Auth Hashing,
 * Strict Multi-Tenant Isolation & Instagram-Style Saved Account Helpers.
 * Byte-for-byte compatible with Web lib/idSystem.js.
 */
object IdSystem {
    private val STOP_WORDS = setOf("THE", "OF", "AND", "FOR", "AT", "IN", "A", "AN")
    private val PASS_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    private val random = SecureRandom()

    fun normalizeSchoolPrefix(raw: String?, fallback: String = "IMS"): String {
        val cleaned = (raw ?: "").uppercase().replace(Regex("[^A-Z0-9]"), "")
        if (cleaned.length >= 3) return cleaned.take(3)
        if (cleaned.isNotEmpty()) return cleaned.padEnd(3, 'X')
        return fallback.uppercase().replace(Regex("[^A-Z0-9]"), "").take(3).padEnd(3, 'X')
    }

    fun deriveSchoolPrefix(schoolName: String?, existingPrefixes: List<String> = emptyList()): String {
        val taken = existingPrefixes.map { it.trim().uppercase() }.filter { it.isNotBlank() }.toSet()
        val words = (schoolName ?: "")
            .uppercase()
            .replace(Regex("[^A-Z0-9\\s]"), " ")
            .trim()
            .split(Regex("\\s+"))
            .filter { it.isNotEmpty() && !STOP_WORDS.contains(it) }

        val lettersOnly = words.joinToString("").replace(Regex("[^A-Z]"), "")
        val candidates = mutableListOf<String>()

        if (words.size >= 3) {
            candidates.add("${words[0][0]}${words[1][0]}${words[2][0]}")
        }
        if (words.size >= 2) {
            val c3 = words[1].getOrNull(1) ?: words[0].getOrNull(1) ?: 'S'
            candidates.add("${words[0][0]}${words[1][0]}$c3")
            if (words[0].length >= 2) candidates.add("${words[0].take(2)}${words[1][0]}")
            if (words[1].length >= 2) candidates.add("${words[0][0]}${words[1].take(2)}")
        }
        if (lettersOnly.length >= 3) {
            candidates.add(lettersOnly.take(3))
            val c4 = lettersOnly.getOrNull(3) ?: lettersOnly.getOrNull(1) ?: 'S'
            candidates.add("${lettersOnly[0]}${lettersOnly[2]}$c4")
        }

        for (cand in candidates) {
            val norm = normalizeSchoolPrefix(cand)
            if (norm.length == 3 && !taken.contains(norm)) return norm
        }

        val base = normalizeSchoolPrefix(candidates.firstOrNull() ?: lettersOnly.ifBlank { "SCH" })
        for (i in 2..9) {
            val alt = "${base.take(2)}$i"
            if (!taken.contains(alt)) return alt
        }
        for (c in 'A'..'Z') {
            val alt = "${base.take(2)}$c"
            if (!taken.contains(alt)) return alt
        }
        return base
    }

    private fun twoDigitYear(year: Int = Calendar.getInstance().get(Calendar.YEAR)): String =
        year.toString().takeLast(2)

    fun generateSchoolCode(
        prefix: String,
        existingCodes: List<String> = emptyList(),
        year: Int = Calendar.getInstance().get(Calendar.YEAR)
    ): String {
        val pfx = normalizeSchoolPrefix(prefix)
        val yy = twoDigitYear(year)
        val re = Regex("^${Regex.escape(pfx)}-SCH-$yy(\\d{2,})$", RegexOption.IGNORE_CASE)
        var maxSeq = 0
        for (c in existingCodes) {
            val m = re.find(c.trim().uppercase())
            if (m != null) {
                val n = m.groupValues[1].toIntOrNull() ?: 0
                if (n > maxSeq) maxSeq = n
            }
        }
        return "$pfx-SCH-$yy${(maxSeq + 1).toString().padStart(2, '0')}"
    }

    fun generateAdminLoginId(prefix: String, seq: Int = 1): String {
        val pfx = normalizeSchoolPrefix(prefix)
        return "$pfx-ADM-${seq.toString().padStart(2, '0')}"
    }

    fun generateStudentUniqueId(
        prefix: String,
        existingIds: List<String> = emptyList(),
        year: Int = Calendar.getInstance().get(Calendar.YEAR)
    ): String {
        val pfx = normalizeSchoolPrefix(prefix)
        val yy = twoDigitYear(year)
        val re = Regex("^${Regex.escape(pfx)}$yy(\\d{4,})$", RegexOption.IGNORE_CASE)
        var maxSeq = 0
        for (raw in existingIds) {
            val m = re.find(raw.trim().uppercase())
            if (m != null) {
                val n = m.groupValues[1].toIntOrNull() ?: 0
                if (n > maxSeq) maxSeq = n
            }
        }
        return "$pfx$yy${(maxSeq + 1).toString().padStart(4, '0')}"
    }

    fun generateStaffLoginId(
        prefix: String,
        existingIds: List<String> = emptyList(),
        year: Int = Calendar.getInstance().get(Calendar.YEAR)
    ): String {
        val pfx = normalizeSchoolPrefix(prefix)
        val yy = twoDigitYear(year)
        val re = Regex("^${Regex.escape(pfx)}T$yy(\\d{3,})$", RegexOption.IGNORE_CASE)
        var maxSeq = 0
        for (raw in existingIds) {
            val m = re.find(raw.trim().uppercase())
            if (m != null) {
                val n = m.groupValues[1].toIntOrNull() ?: 0
                if (n > maxSeq) maxSeq = n
            }
        }
        return "${pfx}T$yy${(maxSeq + 1).toString().padStart(3, '0')}"
    }

    fun extractPrefixFromId(rawId: String?): String {
        val id = (rawId ?: "").trim().uppercase()
        if (id.isEmpty()) return ""
        if (Regex("^ADM-[A-Z0-9]{3}-").containsMatchIn(id)) return id.substring(4, 7)
        if (Regex("^SCH-[A-Z0-9]{3}-").containsMatchIn(id)) return id.substring(4, 7)
        Regex("^([A-Z0-9]{3})-(?:ADM|SCH|STF)-").find(id)?.let { return it.groupValues[1] }
        Regex("^([A-Z]{3})T\\d{4,}$").find(id)?.let { return it.groupValues[1] }
        Regex("^([A-Z]{3})\\d{5,}$").find(id)?.let { return it.groupValues[1] }
        Regex("^([A-Z]{3})-").find(id)?.let { m ->
            val p = m.groupValues[1]
            if (p != "IMS" && p != "ADM" && p != "SCH" && p != "DEV") return p
        }
        return ""
    }

    data class RoleHint(val role: UserRole, val label: String, val prefix: String)

    fun inferRoleHintFromId(rawId: String?): RoleHint? {
        val id = (rawId ?: "").trim().uppercase()
        if (id.isEmpty()) return null
        if (id.contains("-ADM-") || id.startsWith("ADM-") || id.endsWith("-ADMIN")) {
            return RoleHint(UserRole.ADMIN, "School Admin ID", extractPrefixFromId(id))
        }
        if (Regex("^[A-Z]{3}T\\d{4,}$").matches(id) || id.contains("-STF-")) {
            return RoleHint(UserRole.TEACHER, "Teacher / Staff ID", extractPrefixFromId(id))
        }
        if (Regex("^[A-Z]{3}\\d{5,}$").matches(id)) {
            return RoleHint(UserRole.STUDENT, "Student ID", extractPrefixFromId(id))
        }
        if (Regex("^\\d{10}$").matches(id)) {
            return RoleHint(UserRole.TEACHER, "Staff Mobile ID", "")
        }
        if (Regex("^\\d{4,9}$").matches(id)) {
            return RoleHint(UserRole.STUDENT, "Legacy Student ID", "")
        }
        return null
    }

    /** Exact matching SHA-256 salted hash for Web lib/idSystem.js credentials */
    fun hashCredential(plain: String): String {
        val text = "ims-id-auth-v6:${plain.trim()}"
        val digest = MessageDigest.getInstance("SHA-256").digest(text.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun verifyCredential(plain: String, storedHash: String): Boolean {
        if (plain.isBlank() || storedHash.isBlank()) return false
        return hashCredential(plain) == storedHash.trim().lowercase()
    }

    /** Exact matching SHA-256 salted hash for Owner Master Password (Web developerControl.js hashPasskey) */
    fun hashOwnerPasskey(plain: String): String {
        val text = "ims-dev-salt-v1:${plain.trim()}"
        val digest = MessageDigest.getInstance("SHA-256").digest(text.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun verifyOwnerPasskey(plain: String, storedHash: String): Boolean {
        if (plain.isBlank() || storedHash.isBlank()) return false
        val h = storedHash.trim().lowercase()
        return hashOwnerPasskey(plain) == h || hashCredential(plain) == h
    }

    fun generateSimplePassword(prefix: String = "IMS"): String {
        val pfx = normalizeSchoolPrefix(prefix)
        val tail = buildString {
            repeat(4) { append(PASS_CHARS[random.nextInt(PASS_CHARS.length)]) }
        }
        return "$pfx@$tail"
    }

    fun generateLicenseKey(plan: String = "Pro"): String {
        val p = plan.replace(Regex("[^a-zA-Z]"), "").take(3).uppercase().padEnd(3, 'X')
        fun seg(): String = buildString {
            repeat(4) { append(PASS_CHARS[random.nextInt(PASS_CHARS.length)]) }
        }
        return "IMS-$p-${seg()}-${seg()}-${seg()}"
    }

    fun rowMatchesSchool(
        rowClientCode: String?,
        rowPrefix: String?,
        activeClientCode: String,
        activePrefix: String
    ): Boolean {
        val rCode = (rowClientCode ?: "").trim().uppercase()
        val rPfx = (rowPrefix ?: "").trim().uppercase()
        val tCode = activeClientCode.trim().uppercase()
        val tPfx = activePrefix.trim().uppercase()
        if (rCode.isEmpty() && rPfx.isEmpty()) return true
        if (tCode.isNotEmpty() && rCode.isNotEmpty() && rCode == tCode) return true
        if (tPfx.isNotEmpty() && rPfx.isNotEmpty() && rPfx == tPfx) return true
        return false
    }

    fun formatBytes(bytes: Long): String {
        val b = bytes.coerceAtLeast(0L).toDouble()
        return when {
            b < 1024.0 -> "${b.toLong()} B"
            b < 1024.0 * 1024.0 -> String.format("%.1f KB", b / 1024.0)
            b < 1024.0 * 1024.0 * 1024.0 -> String.format("%.2f MB", b / (1024.0 * 1024.0))
            else -> String.format("%.2f GB", b / (1024.0 * 1024.0 * 1024.0))
        }
    }
}
