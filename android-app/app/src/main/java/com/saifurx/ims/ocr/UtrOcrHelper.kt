package com.saifurx.ims.ocr

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.coroutines.resume
import kotlin.math.max

data class ScreenshotScanResult(
    val extractedUtr: String?,
    val rawText: String,
    val compressedBase64DataUrl: String?,
    val previewBitmap: Bitmap?
)

object UtrOcrHelper {

    suspend fun scanAndCompressScreenshot(context: Context, uri: Uri): ScreenshotScanResult {
        val bitmap = withContext(Dispatchers.IO) { decodeScaledBitmap(context, uri, 1080) }
            ?: return ScreenshotScanResult(null, "", null, null)

        val rawText = runMlKitOcr(bitmap)
        val utr = extractUtrFromText(rawText)
        val compressedDataUrl = withContext(Dispatchers.IO) { compressToDataUrl(bitmap, maxDim = 760, quality = 60) }

        return ScreenshotScanResult(
            extractedUtr = utr,
            rawText = rawText,
            compressedBase64DataUrl = compressedDataUrl,
            previewBitmap = bitmap
        )
    }

    private suspend fun runMlKitOcr(bitmap: Bitmap): String = suspendCancellableCoroutine { cont ->
        try {
            val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            val image = InputImage.fromBitmap(bitmap, 0)
            recognizer.process(image)
                .addOnSuccessListener { visionText ->
                    runCatching { recognizer.close() }
                    if (cont.isActive) cont.resume(visionText.text.orEmpty())
                }
                .addOnFailureListener {
                    runCatching { recognizer.close() }
                    if (cont.isActive) cont.resume("")
                }
        } catch (_: Exception) {
            if (cont.isActive) cont.resume("")
        }
    }

    /**
     * Smart Indian UPI UTR / Ref No extractor (PhonePe, GPay, Paytm, BHIM, FamPay, SBI, HDFC, ICICI).
     */
    fun extractUtrFromText(rawText: String): String? {
        if (rawText.isBlank()) return null
        val normalized = rawText
            .replace("", "
")
            .replace(Regex("[\u200B-\u200D\uFEFF]"), "")

        // 1. High-priority labeled UTR / UPI Ref / RRN / Transaction ID (allows spaces/dashes between digits)
        val labeledPatterns = listOf(
            Regex(
                "(?:UTR(?:\s*(?:No|Number|ID))?|UPI\s*(?:Ref(?:erence)?|Transaction|Txn)\s*(?:No|Number|ID)?|Ref(?:erence)?\s*(?:No|Number|ID)|Bank\s*Ref(?:\s*No)?|RRN)\s*[:\-#.]?\s*\n?\s*([0-9][0-9\s\-]{10,16}[0-9])",
                setOf(RegexOption.IGNORE_CASE, RegexOption.MULTILINE)
            )
        )
        for (pat in labeledPatterns) {
            val matches = pat.findAll(normalized)
            for (m in matches) {
                val digitsOnly = m.groupValues.getOrNull(1).orEmpty().replace(Regex("[^0-9]"), "")
                if (digitsOnly.length == 12) return digitsOnly
                if (digitsOnly.length in 12..16) return digitsOnly.take(12)
            }
        }

        // 2. Look at lines near UTR/Ref/Transaction keywords
        val lines = normalized.lines().map { it.trim() }.filter { it.isNotBlank() }
        val keywordRegex = Regex("(utr|upi\s*ref|ref\s*no|reference|transaction\s*id|txn\s*id|rrn)", RegexOption.IGNORE_CASE)
        for (i in lines.indices) {
            if (keywordRegex.containsMatchIn(lines[i])) {
                val window = buildString {
                    append(lines[i])
                    if (i + 1 < lines.size) append(" ").append(lines[i + 1])
                }
                val spaced12 = Regex("\b([0-9]{4}[\s\-]?[0-9]{4}[\s\-]?[0-9]{4})\b").find(window)
                if (spaced12 != null) {
                    val clean = spaced12.groupValues[1].replace(Regex("[^0-9]"), "")
                    if (clean.length == 12) return clean
                }
            }
        }

        // 3. Any standalone 12-digit numeric UTR (NPCI RRNs are 12 digits; deprioritize 91XXXXXXXXXX mobile numbers)
        val allTwelve = Regex("(?<!\d)(\d{12})(?!\d)").findAll(normalized)
            .map { it.groupValues[1] }
            .distinct()
            .toList()
        val nonPhone = allTwelve.firstOrNull { !it.startsWith("91") }
        if (nonPhone != null) return nonPhone
        if (allTwelve.isNotEmpty()) return allTwelve.first()

        // 4. Spaced 12-digit groups anywhere (e.g. 4321 5678 9012)
        val grouped = Regex("(?<!\d)(\d{4}[\s\-]\d{4}[\s\-]\d{4})(?!\d)").find(normalized)
        if (grouped != null) {
            val clean = grouped.groupValues[1].replace(Regex("[^0-9]"), "")
            if (clean.length == 12) return clean
        }

        // 5. Fallback: PhonePe / GPay alphanumeric transaction IDs (e.g. T250112... or CICAg...)
        val alphaTxn = Regex("\b(T\d{14,22}|CIC[A-Za-z0-9]{10,24})\b").find(normalized)
        if (alphaTxn != null) return alphaTxn.groupValues[1]

        return null
    }

    fun decodeScreenshotBitmap(dataUrl: String?): Bitmap? {
        if (dataUrl.isNullOrBlank()) return null
        return try {
            val cleanBase64 = if (dataUrl.contains(",")) dataUrl.substringAfter(",") else dataUrl
            val bytes = Base64.decode(cleanBase64.trim(), Base64.DEFAULT)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } catch (_: Exception) {
            null
        }
    }

    private fun decodeScaledBitmap(context: Context, uri: Uri, maxDim: Int): Bitmap? {
        return try {
            val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts) }
            val largest = max(opts.outWidth, opts.outHeight)
            if (largest <= 0) return null
            var sample = 1
            while (largest / sample > maxDim * 2) sample *= 2
            val decodeOpts = BitmapFactory.Options().apply {
                inSampleSize = sample
                inPreferredConfig = Bitmap.Config.ARGB_8888
            }
            context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, decodeOpts) }
        } catch (_: Exception) {
            null
        }
    }

    private fun compressToDataUrl(source: Bitmap, maxDim: Int, quality: Int): String? {
        return try {
            val w = source.width
            val h = source.height
            val scaled = if (max(w, h) > maxDim) {
                val ratio = maxDim.toFloat() / max(w, h).toFloat()
                Bitmap.createScaledBitmap(source, (w * ratio).toInt().coerceAtLeast(1), (h * ratio).toInt().coerceAtLeast(1), true)
            } else {
                source
            }
            val out = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.JPEG, quality, out)
            val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
            "data:image/jpeg;base64,$b64"
        } catch (_: Exception) {
            null
        }
    }
}
