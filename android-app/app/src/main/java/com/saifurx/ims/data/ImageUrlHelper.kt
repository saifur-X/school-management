package com.saifurx.ims.data

object ImageUrlHelper {
    private val DRIVE_PATTERNS = listOf(
        Regex("drive\\.google\\.com/file/d/([a-zA-Z0-9_-]+)"),
        Regex("drive\\.google\\.com/open\\?id=([a-zA-Z0-9_-]+)"),
        Regex("drive\\.google\\.com/uc\\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)"),
        Regex("drive\\.google\\.com/thumbnail\\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)"),
        Regex("lh3\\.googleusercontent\\.com/d/([a-zA-Z0-9_-]+)")
    )

    fun normalizeUrl(raw: String?, size: Int = 512): String? {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isBlank()) return null
        for (pattern in DRIVE_PATTERNS) {
            val match = pattern.find(trimmed)
            if (match != null && match.groupValues.size > 1) {
                val id = match.groupValues[1]
                return "https://lh3.googleusercontent.com/d/$id=s$size"
            }
        }
        return if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            trimmed
        } else {
            null
        }
    }
}
