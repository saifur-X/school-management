package com.saifurx.ims.data

object ImageUrlHelper {
    private val DRIVE_PATTERNS = listOf(
        Regex("drive\\.google\\.com/file/d/([a-zA-Z0-9_-]{10,})"),
        Regex("drive\\.google\\.com/open\\?[^#\\s]*id=([a-zA-Z0-9_-]{10,})"),
        Regex("drive\\.google\\.com/uc\\?[^#\\s]*id=([a-zA-Z0-9_-]{10,})"),
        Regex("drive\\.google\\.com/thumbnail\\?[^#\\s]*id=([a-zA-Z0-9_-]{10,})"),
        Regex("lh3\\.googleusercontent\\.com/d/([a-zA-Z0-9_-]{10,})"),
        Regex("docs\\.google\\.com/uc\\?[^#\\s]*id=([a-zA-Z0-9_-]{10,})")
    )

    fun extractDriveId(raw: String?): String? {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isBlank()) return null
        for (pattern in DRIVE_PATTERNS) {
            val match = pattern.find(trimmed)
            if (match != null && match.groupValues.size > 1) {
                return match.groupValues[1]
            }
        }
        return null
    }

    fun normalizeUrl(raw: String?, size: Int = 600): String? {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isBlank() || trimmed.contains("via.placeholder.com")) return null
        val driveId = extractDriveId(trimmed)
        if (driveId != null) {
            return "https://drive.google.com/thumbnail?id=$driveId&sz=w$size"
        }
        return if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            trimmed
        } else {
            null
        }
    }

    fun candidateUrls(raw: String?, size: Int = 600): List<String> {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isBlank() || trimmed.contains("via.placeholder.com")) return emptyList()
        val driveId = extractDriveId(trimmed)
        return if (driveId != null) {
            listOf(
                "https://drive.google.com/thumbnail?id=$driveId&sz=w$size",
                "https://lh3.googleusercontent.com/d/$driveId=s$size",
                "https://drive.google.com/uc?export=view&id=$driveId"
            )
        } else if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            listOf(trimmed)
        } else {
            emptyList()
        }
    }
}
