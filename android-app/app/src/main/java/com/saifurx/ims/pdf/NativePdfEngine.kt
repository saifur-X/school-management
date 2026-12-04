package com.saifurx.ims.pdf

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.saifurx.ims.BuildConfig
import com.saifurx.ims.data.AdmitCardConfig
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.ImageUrlHelper
import com.saifurx.ims.data.NoticeRecord
import com.saifurx.ims.data.ReceiptDocument
import com.saifurx.ims.data.SchoolSettings
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.SubjectConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToLong

object NativePdfEngine {

    private const val COLOR_FOREST = 0xFF16382B.toInt()
    private const val COLOR_CREAM = 0xFFF6EFE2.toInt()
    private const val COLOR_CREAM_SOFT = 0xFFFAF5EA.toInt()
    private const val COLOR_PINK = 0xFFFF3EA5.toInt()
    private const val COLOR_SLATE = 0xFF1E293B.toInt()
    private const val COLOR_MUTED = 0xFF475569.toInt()
    private const val COLOR_LINE = 0xFFCBD5E1.toInt()
    private const val COLOR_GREEN = 0xFF047857.toInt()
    private const val COLOR_ROSE = 0xFFBE123C.toInt()

    private val imgClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .followRedirects(true)
            .followSslRedirects(true)
            .connectTimeout(12, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .build()
    }

    // ==================== IMAGE LOADING & DRAWING HELPERS ====================

    private suspend fun fetchBitmap(rawUrl: String?, maxPx: Int = 512): Bitmap? =
        withContext(Dispatchers.IO) {
            val urls = ImageUrlHelper.candidateUrls(rawUrl, maxPx)
            for (u in urls) {
                try {
                    val req = Request.Builder()
                        .url(u)
                        .header("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36")
                        .header("Accept", "image/*,*/*;q=0.8")
                        .build()
                    imgClient.newCall(req).execute().use { resp ->
                        if (!resp.isSuccessful) return@use
                        val ct = resp.header("Content-Type")?.lowercase().orEmpty()
                        if (ct.contains("text/html")) return@use
                        val bytes = resp.body?.bytes() ?: return@use
                        if (bytes.size < 64) return@use

                        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return@use

                        var sample = 1
                        val largest = max(bounds.outWidth, bounds.outHeight)
                        while (largest / sample > maxPx * 2) sample *= 2

                        val decodeOpts = BitmapFactory.Options().apply {
                            inSampleSize = sample
                            inPreferredConfig = Bitmap.Config.ARGB_8888
                        }
                        val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, decodeOpts)
                        if (bmp != null) return@withContext bmp
                    }
                } catch (_: Exception) {
                }
            }
            null
        }

    private fun drawBitmapFit(
        canvas: Canvas,
        bmp: Bitmap,
        target: RectF,
        alpha: Int = 255
    ) {
        if (bmp.width <= 0 || bmp.height <= 0) return
        val scale = min(target.width() / bmp.width.toFloat(), target.height() / bmp.height.toFloat())
        val dw = bmp.width * scale
        val dh = bmp.height * scale
        val left = target.left + (target.width() - dw) / 2f
        val top = target.top + (target.height() - dh) / 2f
        val dest = RectF(left, top, left + dw, top + dh)
        val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
            this.alpha = alpha.coerceIn(0, 255)
        }
        canvas.drawBitmap(bmp, null, dest, p)
    }

    private fun drawBitmapCenterCropRect(
        canvas: Canvas,
        bmp: Bitmap,
        target: RectF,
        cornerRadius: Float = 6f
    ) {
        if (bmp.width <= 0 || bmp.height <= 0) return
        val targetRatio = target.width() / target.height()
        val bmpRatio = bmp.width.toFloat() / bmp.height.toFloat()
        val srcRect = if (bmpRatio > targetRatio) {
            val cropW = (bmp.height * targetRatio).toInt().coerceAtLeast(1)
            val startX = ((bmp.width - cropW) / 2).coerceAtLeast(0)
            Rect(startX, 0, startX + cropW, bmp.height)
        } else {
            val cropH = (bmp.width / targetRatio).toInt().coerceAtLeast(1)
            val startY = ((bmp.height - cropH) / 2).coerceAtLeast(0)
            Rect(0, startY, bmp.width, startY + cropH)
        }
        val path = Path().apply { addRoundRect(target, cornerRadius, cornerRadius, Path.Direction.CW) }
        canvas.save()
        canvas.clipPath(path)
        canvas.drawBitmap(bmp, srcRect, target, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
        canvas.restore()
    }

    private fun drawBitmapCircleCrop(
        canvas: Canvas,
        bmp: Bitmap,
        cx: Float,
        cy: Float,
        radius: Float
    ) {
        if (bmp.width <= 0 || bmp.height <= 0) return
        val size = min(bmp.width, bmp.height)
        val left = (bmp.width - size) / 2
        val top = (bmp.height - size) / 2
        val src = Rect(left, top, left + size, top + size)
        val dst = RectF(cx - radius, cy - radius, cx + radius, cy + radius)
        val path = Path().apply { addCircle(cx, cy, radius, Path.Direction.CW) }
        canvas.save()
        canvas.clipPath(path)
        canvas.drawBitmap(bmp, src, dst, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
        canvas.restore()
    }

    private fun drawLogoWatermark(
        canvas: Canvas,
        logoBmp: Bitmap?,
        centerX: Float,
        centerY: Float,
        boxSize: Float,
        alpha: Int = 20
    ) {
        if (logoBmp == null) return
        val half = boxSize / 2f
        val rect = RectF(centerX - half, centerY - half, centerX + half, centerY + half)
        drawBitmapFit(canvas, logoBmp, rect, alpha = alpha)
    }

    // ==================== 1. FEE RECEIPT PDF (A4 Portrait) ====================
    suspend fun generateAndPrintFeeReceipt(
        context: Context,
        school: SchoolSettings,
        receipt: ReceiptDocument
    ): String {
        val logoBmp = fetchBitmap(school.logoUrl, 360)
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
        val page = doc.startPage(pageInfo)
        val c = page.canvas

        drawLogoWatermark(c, logoBmp, 297.5f, 430f, 240f, alpha = 15)

        val forestPaint = paint(COLOR_FOREST, 17f, bold = true)
        val bodyPaint = paint(COLOR_SLATE, 11f)
        val boldPaint = paint(COLOR_SLATE, 11f, bold = true)
        val mutedPaint = paint(COLOR_MUTED, 9.5f)
        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 1.2f
            color = COLOR_FOREST
        }

        c.drawRoundRect(RectF(24f, 24f, 571f, 818f), 12f, 12f, strokePaint)

        val textStartX = if (logoBmp != null) {
            drawBitmapFit(c, logoBmp, RectF(40f, 42f, 92f, 94f))
            102f
        } else 42f

        c.drawText((school.schoolName.ifBlank { "i MS SCHOOL PORTAL" }).uppercase(), textStartX, 62f, forestPaint)
        c.drawText(school.address.ifBlank { "School Address" }, textStartX, 80f, mutedPaint)
        val contact = listOfNotNull(
            school.phone.takeIf { it.isNotBlank() }?.let { "Tel: $it" },
            school.email.takeIf { it.isNotBlank() }?.let { "Email: $it" }
        ).joinToString("  |  ")
        if (contact.isNotBlank()) c.drawText(contact, textStartX, 94f, mutedPaint)

        fillPaint.color = COLOR_FOREST
        c.drawRoundRect(RectF(445f, 44f, 553f, 66f), 11f, 11f, fillPaint)
        c.drawText("FEE RECEIPT", 464f, 59f, paint(COLOR_CREAM, 10f, bold = true))
        c.drawText("#${receipt.invoiceNo}", 455f, 82f, boldPaint)
        c.drawText("Date: ${receipt.date}", 455f, 96f, mutedPaint)

        fillPaint.color = COLOR_PINK
        c.drawRect(42f, 112f, 553f, 115f, fillPaint)

        fillPaint.color = COLOR_CREAM_SOFT
        c.drawRoundRect(RectF(42f, 128f, 553f, 200f), 10f, 10f, fillPaint)
        strokePaint.color = COLOR_LINE
        c.drawRoundRect(RectF(42f, 128f, 553f, 200f), 10f, 10f, strokePaint)

        c.drawText("Student Name: ${receipt.student.name}", 56f, 152f, boldPaint)
        c.drawText("Class & Roll: ${receipt.student.studentClass} (Roll #${receipt.student.rollNo})", 320f, 152f, boldPaint)
        c.drawText("Unique ID: ${receipt.student.uniqueId.ifBlank { "N/A" }}", 56f, 178f, bodyPaint)
        c.drawText("Guardian Phone: ${receipt.student.phone.ifBlank { "N/A" }}", 320f, 178f, bodyPaint)

        var y = 224f
        fillPaint.color = COLOR_CREAM
        c.drawRect(42f, y, 553f, y + 28f, fillPaint)
        c.drawRect(42f, y, 553f, y + 28f, strokePaint)
        c.drawText("Particulars", 54f, y + 18f, boldPaint)
        c.drawText("Payable", 300f, y + 18f, boldPaint)
        c.drawText("Discount", 385f, y + 18f, boldPaint)
        c.drawText("Paid Now", 470f, y + 18f, boldPaint)
        y += 28f

        receipt.items.forEach { item ->
            c.drawRect(42f, y, 553f, y + 26f, strokePaint)
            c.drawText(item.feeType, 54f, y + 17f, bodyPaint)
            c.drawText(Formatters.formatInr(item.payable.roundToLong()), 300f, y + 17f, bodyPaint)
            c.drawText(Formatters.formatInr(item.discount.roundToLong()), 385f, y + 17f, bodyPaint)
            c.drawText(Formatters.formatInr(item.paid.roundToLong()), 470f, y + 17f, boldPaint)
            y += 26f
        }

        fillPaint.color = COLOR_FOREST
        c.drawRect(42f, y, 553f, y + 32f, fillPaint)
        c.drawText("TOTAL RECEIVED", 330f, y + 20f, paint(COLOR_CREAM, 11f, bold = true))
        c.drawText(
            Formatters.formatInr(receipt.totalPaid.roundToLong()),
            470f,
            y + 20f,
            paint(Color.WHITE, 12f, bold = true)
        )

        val footerY = (y + 110f).coerceAtLeast(460f)
        c.drawText("Payment Verified — Computer generated official receipt.", 42f, footerY, paint(COLOR_GREEN, 10f, bold = true))
        strokePaint.color = COLOR_SLATE
        c.drawLine(400f, footerY - 12f, 545f, footerY - 12f, strokePaint)
        c.drawText("Authorized Signatory", 422f, footerY + 4f, boldPaint)

        doc.finishPage(page)
        val fileName = "FeeReceipt_${receipt.invoiceNo}.pdf"
        return finalizeAndPrint(context, doc, fileName, PrintAttributes.MediaSize.ISO_A4)
    }

    // ==================== 2. TRANSFER CERTIFICATE PDF (A4 Portrait) ====================
    suspend fun generateAndPrintTC(
        context: Context,
        school: SchoolSettings,
        student: StudentRecord
    ): String {
        val logoBmp = fetchBitmap(school.logoUrl, 360)
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
        val page = doc.startPage(pageInfo)
        val c = page.canvas

        drawLogoWatermark(c, logoBmp, 297.5f, 440f, 260f, alpha = 18)

        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = COLOR_FOREST
            strokeWidth = 3f
        }
        c.drawRect(24f, 24f, 571f, 818f, strokePaint)
        strokePaint.strokeWidth = 1f
        c.drawRect(31f, 31f, 564f, 811f, strokePaint)

        val centerBold = paint(COLOR_FOREST, 19f, bold = true).apply { textAlign = Paint.Align.CENTER }
        val centerMuted = paint(COLOR_MUTED, 10f).apply { textAlign = Paint.Align.CENTER }
        val bodyPaint = paint(COLOR_SLATE, 12f)
        val boldPaint = paint(COLOR_SLATE, 12f, bold = true)

        var headerY = 74f
        if (logoBmp != null) {
            drawBitmapFit(c, logoBmp, RectF(268f, 44f, 327f, 103f))
            headerY = 124f
        }

        c.drawText((school.schoolName.ifBlank { "SCHOOL NAME" }).uppercase(), 297.5f, headerY, centerBold)
        c.drawText(school.address.ifBlank { "" }, 297.5f, headerY + 18f, centerMuted)
        val aff = listOfNotNull(
            school.board.takeIf { it.isNotBlank() }?.let { "Affiliated to: $it" },
            school.regNo.takeIf { it.isNotBlank() }?.let { "Reg No: $it" }
        ).joinToString("  |  ")
        if (aff.isNotBlank()) c.drawText(aff, 297.5f, headerY + 34f, centerMuted)

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_FOREST }
        val badgeText = if (student.status.equals("Passout", ignoreCase = true)) {
            "SCHOOL LEAVING / CHARACTER CERTIFICATE"
        } else {
            "TRANSFER CERTIFICATE (TC)"
        }
        val badgeTop = headerY + 46f
        c.drawRoundRect(RectF(140f, badgeTop, 455f, badgeTop + 26f), 13f, 13f, fillPaint)
        c.drawText(badgeText, 297.5f, badgeTop + 17f, paint(COLOR_CREAM, 10.5f, bold = true).apply { textAlign = Paint.Align.CENTER })

        val metaY = badgeTop + 56f
        c.drawText("Certificate No: TC-${student.uniqueId.ifBlank { "0000" }}", 52f, metaY, boldPaint)
        c.drawText("Date of Issue: ${Formatters.todayDisplay()}", 400f, metaY, boldPaint)

        val para = "This is to certify that ${student.name}, son/daughter of ${student.fatherName.ifBlank { "N/A" }} " +
            "and ${student.motherName.ifBlank { "N/A" }}, bearing Student Unique ID ${student.uniqueId.ifBlank { "N/A" }}, " +
            "was a bonafide student of this institution in ${student.studentClass} (Roll No. #${student.rollNo}). " +
            "According to our school admission register, his/her Date of Birth is ${student.dob.ifBlank { "N/A" }}."

        var y = drawWrappedText(c, para, 52f, metaY + 38f, 490f, 22f, bodyPaint)
        y += 24f

        fillPaint.color = COLOR_CREAM_SOFT
        c.drawRoundRect(RectF(52f, y, 543f, y + 96f), 10f, 10f, fillPaint)
        strokePaint.color = COLOR_LINE
        c.drawRoundRect(RectF(52f, y, 543f, y + 96f), 10f, 10f, strokePaint)

        c.drawText("Current Status: ${student.status}", 68f, y + 30f, boldPaint)
        c.drawText("Reason / Year: ${student.tcReason.ifBlank { student.passoutYear.ifBlank { "Completed Session" } }}", 300f, y + 30f, boldPaint)
        c.drawText("Conduct & Character: Good", 68f, y + 66f, bodyPaint)
        c.drawText("Fee Dues Cleared: Yes", 300f, y + 66f, bodyPaint)

        y += 136f
        c.drawText("We wish him/her every success in future academic endeavours.", 52f, y, bodyPaint)

        val sigY = 720f
        strokePaint.color = COLOR_SLATE
        c.drawLine(64f, sigY, 200f, sigY, strokePaint)
        c.drawText("Class Teacher / Clerk", 76f, sigY + 18f, boldPaint)

        c.drawLine(385f, sigY, 530f, sigY, strokePaint)
        c.drawText("Principal / Headmaster", 395f, sigY + 18f, boldPaint)
        if (school.principalName.isNotBlank()) {
            c.drawText(school.principalName, 405f, sigY + 34f, paint(COLOR_MUTED, 10f))
        }

        doc.finishPage(page)
        val fileName = "TC_${student.name.replace(Regex("[^a-zA-Z0-9]"), "_")}.pdf"
        return finalizeAndPrint(context, doc, fileName, PrintAttributes.MediaSize.ISO_A4)
    }

    // ==================== 3. OFFICIAL NOTICE LETTERHEAD PDF (A4 Portrait) ====================
    suspend fun generateAndPrintNotice(
        context: Context,
        school: SchoolSettings,
        notice: NoticeRecord
    ): String {
        val logoBmp = fetchBitmap(school.logoUrl, 360)
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
        val page = doc.startPage(pageInfo)
        val c = page.canvas

        drawLogoWatermark(c, logoBmp, 297.5f, 440f, 250f, alpha = 15)

        val centerTitle = paint(COLOR_FOREST, 19f, bold = true).apply { textAlign = Paint.Align.CENTER }
        val centerSub = paint(COLOR_MUTED, 10f).apply { textAlign = Paint.Align.CENTER }
        val boldPaint = paint(COLOR_SLATE, 11.5f, bold = true)
        val bodyPaint = paint(COLOR_SLATE, 12f)

        var headerY = 64f
        if (logoBmp != null) {
            drawBitmapFit(c, logoBmp, RectF(272f, 32f, 323f, 83f))
            headerY = 104f
        }

        c.drawText((school.schoolName.ifBlank { "OFFICIAL SCHOOL NOTICE" }).uppercase(), 297.5f, headerY, centerTitle)
        c.drawText(school.address, 297.5f, headerY + 18f, centerSub)
        val contact = listOfNotNull(
            school.phone.takeIf { it.isNotBlank() }?.let { "Tel: $it" },
            school.email.takeIf { it.isNotBlank() }?.let { "Email: $it" }
        ).joinToString("  |  ")
        if (contact.isNotBlank()) c.drawText(contact, 297.5f, headerY + 33f, centerSub)

        val divY = headerY + 46f
        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_FOREST }
        c.drawRect(42f, divY, 553f, divY + 3f, fillPaint)
        fillPaint.color = COLOR_PINK
        c.drawRect(42f, divY + 3f, 553f, divY + 5f, fillPaint)

        c.drawText("Audience: ${notice.targetClass.ifBlank { "All Classes" }}", 42f, divY + 30f, boldPaint)
        c.drawText("Date: ${notice.publishDate.ifBlank { Formatters.todayIso() }}", 440f, divY + 30f, boldPaint)

        c.drawText("NOTICE", 297.5f, divY + 66f, paint(COLOR_FOREST, 15f, bold = true).apply { textAlign = Paint.Align.CENTER })
        c.drawText(notice.title, 297.5f, divY + 94f, paint(COLOR_SLATE, 14f, bold = true).apply { textAlign = Paint.Align.CENTER })

        var y = divY + 130f
        notice.content.split("\n").forEach { line ->
            y = drawWrappedText(c, line, 46f, y, 503f, 20f, bodyPaint)
            y += 6f
        }

        val sigY = (y + 90f).coerceAtLeast(680f).coerceAtMost(760f)
        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_SLATE; strokeWidth = 1.2f }
        c.drawLine(385f, sigY, 545f, sigY, strokePaint)
        c.drawText("Principal / Head of Institution", 392f, sigY + 16f, boldPaint)
        if (school.principalName.isNotBlank()) {
            c.drawText(school.principalName, 410f, sigY + 32f, paint(COLOR_MUTED, 10f))
        }

        doc.finishPage(page)
        val fileName = "Notice_${notice.id.take(8).ifBlank { "Official" }}.pdf"
        return finalizeAndPrint(context, doc, fileName, PrintAttributes.MediaSize.ISO_A4)
    }

    // ==================== 4. MARKSHEET / TRANSCRIPT PDF (A4 Landscape + School Logo + Watermark) ====================
    suspend fun generateAndPrintMarksheets(
        context: Context,
        school: SchoolSettings,
        examName: String,
        subjects: List<SubjectConfig>,
        students: List<StudentRecord>,
        marksByStudent: Map<String, Map<String, Int>>
    ): String {
        val logoBmp = fetchBitmap(school.logoUrl, 480)
        val doc = PdfDocument()

        students.forEachIndexed { pageIndex, st ->
            val pageInfo = PdfDocument.PageInfo.Builder(842, 595, pageIndex + 1).create()
            val page = doc.startPage(pageInfo)
            val c = page.canvas

            // Centered subtle School Logo Watermark (drawn first so text & tables stay crystal clear)
            drawLogoWatermark(c, logoBmp, 421f, 330f, 265f, alpha = 20)

            val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                color = COLOR_FOREST
                strokeWidth = 3f
            }
            c.drawRoundRect(RectF(20f, 20f, 822f, 575f), 10f, 10f, strokePaint)

            val centerTitle = paint(COLOR_FOREST, 19.5f, bold = true).apply { textAlign = Paint.Align.CENTER }
            val centerMuted = paint(COLOR_MUTED, 9.5f).apply { textAlign = Paint.Align.CENTER }
            val boldPaint = paint(COLOR_SLATE, 10.5f, bold = true)
            val bodyPaint = paint(COLOR_SLATE, 10.5f)
            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG)

            // Real School Logo in Top Header (left of centered title for clean balanced letterhead)
            if (logoBmp != null) {
                fillPaint.color = Color.WHITE
                c.drawRoundRect(RectF(42f, 34f, 100f, 92f), 10f, 10f, fillPaint)
                strokePaint.strokeWidth = 1f
                strokePaint.color = COLOR_LINE
                c.drawRoundRect(RectF(42f, 34f, 100f, 92f), 10f, 10f, strokePaint)
                drawBitmapFit(c, logoBmp, RectF(46f, 38f, 96f, 88f))
            }

            c.drawText((school.schoolName.ifBlank { "i MS SCHOOL PORTAL" }).uppercase(), 421f, 54f, centerTitle)
            c.drawText(
                listOfNotNull(
                    school.address.takeIf { it.isNotBlank() },
                    school.phone.takeIf { it.isNotBlank() }?.let { "Contact: $it" }
                ).joinToString(" | "),
                421f, 70f, centerMuted
            )

            fillPaint.color = COLOR_FOREST
            c.drawRoundRect(RectF(215f, 79f, 627f, 101f), 11f, 11f, fillPaint)
            c.drawText(
                "OFFICIAL ACADEMIC TRANSCRIPT — ${examName.uppercase()}",
                421f, 94f,
                paint(COLOR_CREAM, 10f, bold = true).apply { textAlign = Paint.Align.CENTER }
            )

            // Student Info Strip
            fillPaint.color = 0xE6FAF5EA.toInt() // slightly translucent so watermark still breathes cleanly
            c.drawRoundRect(RectF(38f, 112f, 804f, 158f), 8f, 8f, fillPaint)
            strokePaint.strokeWidth = 1f
            strokePaint.color = COLOR_LINE
            c.drawRoundRect(RectF(38f, 112f, 804f, 158f), 8f, 8f, strokePaint)

            c.drawText("Student: ${st.name}", 50f, 131f, boldPaint)
            c.drawText("Roll No: #${st.rollNo}", 340f, 131f, boldPaint)
            c.drawText("Class: ${st.studentClass}", 560f, 131f, boldPaint)
            c.drawText("Father: ${st.fatherName.ifBlank { "N/A" }}", 50f, 149f, bodyPaint)
            c.drawText("DOB: ${st.dob.ifBlank { "N/A" }}", 340f, 149f, bodyPaint)
            c.drawText("Unique ID: ${st.uniqueId.ifBlank { "N/A" }}", 560f, 149f, bodyPaint)

            // Marks Table
            var y = 172f
            val cols = floatArrayOf(38f, 260f, 345f, 430f, 515f, 600f, 715f, 804f)
            val headers = listOf("Subject", "Oral Max", "Oral Obt", "Theory Max", "Theory Obt", "Total", "Grade")
            fillPaint.color = 0xEBEFE6D5.toInt()
            c.drawRect(cols.first(), y, cols.last(), y + 24f, fillPaint)
            strokePaint.color = COLOR_SLATE
            c.drawRect(cols.first(), y, cols.last(), y + 24f, strokePaint)
            headers.forEachIndexed { idx, h ->
                c.drawText(h, cols[idx] + 8f, y + 16f, boldPaint)
                if (idx > 0) c.drawLine(cols[idx], y, cols[idx], y + 24f, strokePaint)
            }
            y += 24f

            val m = marksByStudent[st.id].orEmpty()
            var grandTotal = 0
            var maxTotal = 0
            var failedAny = false

            subjects.forEach { sub ->
                val oralMax = sub.oral
                val theoryMax = sub.theory
                val subMax = oralMax + theoryMax
                val oral = m["${sub.name}_oral"] ?: 0
                val theory = m["${sub.name}_theory"] ?: 0
                val total = oral + theory
                val pct = if (subMax > 0) (total * 100.0 / subMax) else 0.0
                if (subMax > 0 && pct < 33.0) failedAny = true
                grandTotal += total
                maxTotal += subMax

                val rowH = 23f
                c.drawRect(cols.first(), y, cols.last(), y + rowH, strokePaint)
                val vals = listOf(
                    sub.name,
                    oralMax.toString(),
                    oral.toString(),
                    theoryMax.toString(),
                    theory.toString(),
                    "$total / $subMax",
                    Formatters.calculateGrade(pct)
                )
                vals.forEachIndexed { idx, v ->
                    c.drawText(v, cols[idx] + 8f, y + 15.5f, if (idx == 0 || idx >= 5) boldPaint else bodyPaint)
                    if (idx > 0) c.drawLine(cols[idx], y, cols[idx], y + rowH, strokePaint)
                }
                y += rowH
            }

            val overallPct = if (maxTotal > 0) (grandTotal * 100.0 / maxTotal) else 0.0
            val finalGrade = if (failedAny) "F" else Formatters.calculateGrade(overallPct)
            val passed = !failedAny && maxTotal > 0

            y += 12f
            fillPaint.color = 0xE6FAF5EA.toInt()
            c.drawRoundRect(RectF(38f, y, 804f, y + 36f), 8f, 8f, fillPaint)
            strokePaint.color = COLOR_LINE
            c.drawRoundRect(RectF(38f, y, 804f, y + 36f), 8f, 8f, strokePaint)

            c.drawText("Grand Total: $grandTotal / $maxTotal", 52f, y + 22f, boldPaint)
            c.drawText(String.format(java.util.Locale.US, "Percentage: %.1f%%", overallPct), 270f, y + 22f, boldPaint)
            c.drawText("Final Grade: $finalGrade", 470f, y + 22f, paint(COLOR_FOREST, 11.5f, bold = true))
            c.drawText(
                "Result: ${if (passed) "PASSED" else "NEEDS IMPROVEMENT"}",
                625f, y + 22f,
                paint(if (passed) COLOR_GREEN else COLOR_ROSE, 11f, bold = true)
            )

            // Signature Footer
            val sigY = 538f
            strokePaint.color = COLOR_SLATE
            c.drawLine(70f, sigY, 210f, sigY, strokePaint)
            c.drawText("Class Teacher", 104f, sigY + 15f, boldPaint)

            c.drawText("Computer-generated academic transcript", 421f, sigY + 8f, centerMuted)

            c.drawLine(630f, sigY, 770f, sigY, strokePaint)
            c.drawText("Principal Signature", 654f, sigY + 15f, boldPaint)

            doc.finishPage(page)
        }

        val fileName = if (students.size == 1) {
            "Marksheet_${students.first().name.replace(Regex("[^a-zA-Z0-9]"), "_")}.pdf"
        } else {
            "Bulk_Marksheets_${examName.replace(Regex("[^a-zA-Z0-9]"), "_")}.pdf"
        }
        return finalizeAndPrint(context, doc, fileName, PrintAttributes.MediaSize.ISO_A4.asLandscape())
    }

    // ==================== 5. ISO CR80 PVC ID CARD PDF (Exact Chrome Match: QR + Logo + School Phone/Email + Photo + Real Code-128 Barcode) ====================
    suspend fun generateAndPrintPvcIdCard(
        context: Context,
        school: SchoolSettings,
        student: StudentRecord
    ): String {
        val (logoBmp, photoBmp) = coroutineScope {
            val lDef = async { fetchBitmap(school.logoUrl, 320) }
            val pDef = async { fetchBitmap(student.photoUrl, 400) }
            lDef.await() to pDef.await()
        }

        val barcodeVal = student.uniqueId.ifBlank { student.id.take(8) }
        val portalLink = school.website.ifBlank { BuildConfig.WEB_PORTAL_URL }
        val qrBmp = BarcodeHelper.generateQrBitmap(portalLink, 180)
        val code128Bmp = BarcodeHelper.generateCode128Bitmap(barcodeVal, 520, 100)

        val doc = PdfDocument()
        val w = 153
        val h = 243
        val pageInfo = PdfDocument.PageInfo.Builder(w, h, 1).create()
        val page = doc.startPage(pageInfo)
        val c = page.canvas

        val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }

        // Forest green full card background
        fill.color = COLOR_FOREST
        c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), fill)

        // Cream top header (fits Logo + Top-Right QR + School Name + Address + Contact Phone & Email)
        val headerH = 66f
        fill.color = COLOR_CREAM
        c.drawRect(0f, 0f, w.toFloat(), headerH, fill)
        fill.color = COLOR_PINK
        c.drawRect(0f, headerH - 2f, w.toFloat(), headerH + 0.5f, fill)

        // Top-right compact QR Code box (matches Chrome design)
        if (qrBmp != null) {
            val qrRect = RectF(w - 22f, 4.5f, w - 4.5f, 22f)
            fill.color = Color.WHITE
            c.drawRoundRect(qrRect, 2.5f, 2.5f, fill)
            stroke.color = COLOR_LINE
            stroke.strokeWidth = 0.45f
            c.drawRoundRect(qrRect, 2.5f, 2.5f, stroke)
            drawBitmapFit(c, qrBmp, RectF(qrRect.left + 1.2f, qrRect.top + 1.2f, qrRect.right - 1.2f, qrRect.bottom - 1.2f))
        }

        // Centered circular School Logo at top of cream header
        val logoCy = 13.5f
        val logoR = 8.8f
        if (logoBmp != null) {
            fill.color = Color.WHITE
            c.drawCircle(76.5f, logoCy, logoR + 1.1f, fill)
            stroke.color = COLOR_LINE
            stroke.strokeWidth = 0.5f
            c.drawCircle(76.5f, logoCy, logoR + 1.1f, stroke)
            drawBitmapCircleCrop(c, logoBmp, 76.5f, logoCy, logoR)
        } else {
            fill.color = COLOR_FOREST
            c.drawCircle(76.5f, logoCy, logoR, fill)
            c.drawText(
                "iMS",
                76.5f,
                logoCy + 2.5f,
                paint(COLOR_CREAM, 6.0f, bold = true).apply { textAlign = Paint.Align.CENTER }
            )
        }

        val centerSchool = paint(COLOR_FOREST, 6.9f, bold = true).apply { textAlign = Paint.Align.CENTER }
        val centerAddr = paint(COLOR_MUTED, 4.6f).apply { textAlign = Paint.Align.CENTER }
        val centerContact = paint(COLOR_FOREST, 4.4f, bold = true).apply { textAlign = Paint.Align.CENTER }

        var hy = drawWrappedText(
            c,
            (school.schoolName.ifBlank { "i MS SCHOOL" }).uppercase(),
            76.5f,
            30.5f,
            136f,
            7.4f,
            centerSchool
        )
        if (school.address.isNotBlank()) {
            hy = drawWrappedText(c, school.address.take(72), 76.5f, min(hy + 0.5f, 44f), 140f, 5.4f, centerAddr)
        }

        // School Phone / Alternate Phone & Email ID in cream school section
        val phones = listOf(school.phone, school.alternatePhone).filter { it.isNotBlank() }.distinct().joinToString(" / ")
        val contactLine = listOfNotNull(
            phones.takeIf { it.isNotBlank() }?.let { "Tel: $it" },
            school.email.takeIf { it.isNotBlank() }?.let { "Email: $it" }
        ).joinToString(" | ")
        if (contactLine.isNotBlank()) {
            drawWrappedText(c, contactLine.take(74), 76.5f, min(hy + 0.5f, 55.5f), 142f, 5.2f, centerContact)
        }

        // Student circular Photo with Hot Pink ring
        val photoCy = 92f
        val photoRadius = 19.5f
        fill.color = COLOR_PINK
        c.drawCircle(76.5f, photoCy, photoRadius + 2.0f, fill)
        fill.color = 0xFF0E241B.toInt()
        c.drawCircle(76.5f, photoCy, photoRadius, fill)

        if (photoBmp != null) {
            drawBitmapCircleCrop(c, photoBmp, 76.5f, photoCy, photoRadius)
        } else {
            val initials = student.name.trim().split(" ").take(2).mapNotNull { it.firstOrNull()?.uppercaseChar() }.joinToString("")
            c.drawText(
                initials.ifBlank { "ST" },
                76.5f,
                photoCy + 5f,
                paint(COLOR_CREAM, 12f, bold = true).apply { textAlign = Paint.Align.CENTER }
            )
        }

        // Student Name (Serif Bold) & Hot Pink Class/Roll Pill
        val namePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = 0xFFFFFDF8.toInt()
            textSize = 9.3f
            typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
        c.drawText(student.name.take(24), 76.5f, 123.5f, namePaint)

        fill.color = COLOR_PINK
        c.drawRoundRect(RectF(33f, 128f, 120f, 140f), 6.0f, 6.0f, fill)
        c.drawText(
            "${student.studentClass} · Roll #${student.rollNo}",
            76.5f,
            136.2f,
            paint(Color.WHITE, 6.3f, bold = true).apply { textAlign = Paint.Align.CENTER }
        )

        // Dark info box
        fill.color = 0xCC0E241B.toInt()
        c.drawRoundRect(RectF(12f, 146f, 141f, 200f), 8f, 8f, fill)
        stroke.color = 0x26F6EFE2
        stroke.strokeWidth = 0.6f
        c.drawRoundRect(RectF(12f, 146f, 141f, 200f), 8f, 8f, stroke)

        val lblP = paint(0xA6F6EFE2.toInt(), 5.8f)
        val valP = paint(COLOR_CREAM, 6.0f, bold = true).apply { textAlign = Paint.Align.RIGHT }
        val pinkValP = paint(0xFFFF8DC7.toInt(), 6.2f, bold = true).apply { textAlign = Paint.Align.RIGHT }

        c.drawText("Student ID:", 19f, 158.5f, lblP)
        c.drawText(student.uniqueId.ifBlank { "N/A" }, 134f, 158.5f, pinkValP)

        c.drawText("DOB:", 19f, 170.5f, lblP)
        c.drawText(student.dob.ifBlank { "N/A" }, 134f, 170.5f, valP)

        c.drawText("Blood Group:", 19f, 182.5f, lblP)
        c.drawText(student.bloodGroup.ifBlank { "N/A" }, 134f, 182.5f, pinkValP)

        c.drawText("Emergency:", 19f, 194.5f, lblP)
        c.drawText(student.phone.ifBlank { "N/A" }, 134f, 194.5f, valP)

        // Real Scannable ZXing Code-128 Barcode inside White Strip
        val bcBox = RectF(15f, 208f, 138f, 232f)
        fill.color = 0xFFFFFDF8.toInt()
        c.drawRoundRect(bcBox, 4f, 4f, fill)
        if (code128Bmp != null) {
            drawBitmapFit(c, code128Bmp, RectF(bcBox.left + 8f, bcBox.top + 3f, bcBox.right - 8f, bcBox.bottom - 3f))
        } else {
            drawSimpleBarcode(c, barcodeVal, 24f, 211f, 105f, 17f)
        }

        // Bottom Hot Pink Accent Strip
        fill.color = COLOR_PINK
        c.drawRect(0f, h - 4f, w.toFloat(), h.toFloat(), fill)

        doc.finishPage(page)
        val fileName = "IDCard_${student.name.replace(Regex("[^a-zA-Z0-9]"), "_")}.pdf"
        val cr80 = PrintAttributes.MediaSize("ISO_CR80", "PVC ID Card (54x85.6mm)", 2126, 3370)
        return finalizeAndPrint(context, doc, fileName, cr80)
    }

    // ==================== 6. ADMIT CARD PDF (A4 Portrait, 2 Cards/Page, Single or Bulk, Logo + Photo + Watermark) ====================
    suspend fun generateAndPrintAdmitCards(
        context: Context,
        school: SchoolSettings,
        config: AdmitCardConfig,
        students: List<StudentRecord>
    ): String {
        val logoBmp = fetchBitmap(school.logoUrl, 400)
        val photoMap: Map<String, Bitmap?> = coroutineScope {
            students.map { st ->
                async { st.id to fetchBitmap(st.photoUrl, 360) }
            }.awaitAll().toMap()
        }

        val doc = PdfDocument()
        val pairs = students.chunked(2)

        pairs.forEachIndexed { pageIdx, pair ->
            val pageInfo = PdfDocument.PageInfo.Builder(595, 842, pageIdx + 1).create()
            val page = doc.startPage(pageInfo)
            val c = page.canvas

            // Draw top Admit Card
            drawSingleAdmitCard(
                canvas = c,
                topOffset = 20f,
                cardHeight = 388f,
                school = school,
                config = config,
                student = pair[0],
                logoBmp = logoBmp,
                photoBmp = photoMap[pair[0].id]
            )

            // Dashed cut line + second Admit Card if present
            if (pair.size > 1) {
                val cutPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    style = Paint.Style.STROKE
                    color = COLOR_MUTED
                    strokeWidth = 0.9f
                    pathEffect = DashPathEffect(floatArrayOf(6f, 5f), 0f)
                }
                c.drawLine(24f, 421f, 571f, 421f, cutPaint)

                drawSingleAdmitCard(
                    canvas = c,
                    topOffset = 434f,
                    cardHeight = 388f,
                    school = school,
                    config = config,
                    student = pair[1],
                    logoBmp = logoBmp,
                    photoBmp = photoMap[pair[1].id]
                )
            }

            doc.finishPage(page)
        }

        val fileName = if (students.size == 1) {
            "AdmitCard_${students.first().name.replace(Regex("[^a-zA-Z0-9]"), "_")}.pdf"
        } else {
            "Bulk_AdmitCards_${config.examName.replace(Regex("[^a-zA-Z0-9]"), "_")}.pdf"
        }
        return finalizeAndPrint(context, doc, fileName, PrintAttributes.MediaSize.ISO_A4)
    }

    private fun drawSingleAdmitCard(
        canvas: Canvas,
        topOffset: Float,
        cardHeight: Float,
        school: SchoolSettings,
        config: AdmitCardConfig,
        student: StudentRecord,
        logoBmp: Bitmap?,
        photoBmp: Bitmap?
    ) {
        val left = 24f
        val right = 571f
        val bottom = topOffset + cardHeight
        val centerX = (left + right) / 2f

        val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }

        // Card base + watermark
        fill.color = Color.WHITE
        canvas.drawRoundRect(RectF(left, topOffset, right, bottom), 10f, 10f, fill)
        drawLogoWatermark(canvas, logoBmp, centerX, topOffset + cardHeight * 0.56f, 165f, alpha = 18)

        // Outer Forest Green Border
        stroke.color = COLOR_FOREST
        stroke.strokeWidth = 2.2f
        canvas.drawRoundRect(RectF(left, topOffset, right, bottom), 10f, 10f, stroke)

        // Cream Header Band
        fill.color = COLOR_CREAM
        canvas.drawRoundRect(RectF(left + 1.5f, topOffset + 1.5f, right - 1.5f, topOffset + 66f), 8f, 8f, fill)
        fill.color = COLOR_PINK
        canvas.drawRect(left + 1.5f, topOffset + 64f, right - 1.5f, topOffset + 66.5f, fill)

        if (logoBmp != null) {
            fill.color = Color.WHITE
            canvas.drawRoundRect(RectF(left + 14f, topOffset + 10f, left + 58f, topOffset + 54f), 8f, 8f, fill)
            drawBitmapFit(canvas, logoBmp, RectF(left + 16f, topOffset + 12f, left + 56f, topOffset + 52f))
        }

        val titleP = paint(COLOR_FOREST, 14f, bold = true).apply { textAlign = Paint.Align.CENTER }
        val subP = paint(COLOR_MUTED, 8.2f).apply { textAlign = Paint.Align.CENTER }
        canvas.drawText((school.schoolName.ifBlank { "i MS SCHOOL PORTAL" }).uppercase(), centerX + 10f, topOffset + 25f, titleP)
        val addrLine = listOfNotNull(
            school.address.takeIf { it.isNotBlank() },
            school.phone.takeIf { it.isNotBlank() }?.let { "Tel: $it" }
        ).joinToString(" | ")
        if (addrLine.isNotBlank()) canvas.drawText(addrLine.take(78), centerX + 10f, topOffset + 38f, subP)

        // Admit Card Badge Pill
        fill.color = COLOR_FOREST
        canvas.drawRoundRect(RectF(centerX - 135f, topOffset + 44f, centerX + 135f, topOffset + 60f), 8f, 8f, fill)
        canvas.drawText(
            "ADMIT CARD — ${config.examName.uppercase().take(30)}",
            centerX,
            topOffset + 55f,
            paint(COLOR_CREAM, 8.2f, bold = true).apply { textAlign = Paint.Align.CENTER }
        )

        // Student Details Box (Left) + Student Photo Box (Right)
        val infoTop = topOffset + 75f
        val photoBox = RectF(right - 88f, infoTop, right - 16f, infoTop + 88f)
        fill.color = 0xE6FAF5EA.toInt()
        canvas.drawRoundRect(RectF(left + 14f, infoTop, right - 98f, infoTop + 88f), 8f, 8f, fill)
        stroke.color = COLOR_LINE
        stroke.strokeWidth = 0.9f
        canvas.drawRoundRect(RectF(left + 14f, infoTop, right - 98f, infoTop + 88f), 8f, 8f, stroke)

        val boldP = paint(COLOR_SLATE, 9.2f, bold = true)
        val regP = paint(COLOR_SLATE, 9.0f)
        val mutedP = paint(COLOR_MUTED, 8.0f)

        canvas.drawText("Candidate: ${student.name}", left + 24f, infoTop + 18f, boldP)
        canvas.drawText("Roll No: #${student.rollNo}", left + 280f, infoTop + 18f, paint(COLOR_FOREST, 9.5f, bold = true))

        canvas.drawText("Class: ${student.studentClass}", left + 24f, infoTop + 36f, boldP)
        canvas.drawText("Unique ID: ${student.uniqueId.ifBlank { "N/A" }}", left + 280f, infoTop + 36f, regP)

        canvas.drawText("Father's Name: ${student.fatherName.ifBlank { "N/A" }}", left + 24f, infoTop + 54f, regP)
        canvas.drawText("DOB: ${student.dob.ifBlank { "N/A" }}", left + 280f, infoTop + 54f, regP)

        val examMeta = listOfNotNull(
            config.startDate.takeIf { it.isNotBlank() }?.let { "Start: $it" },
            config.timing.takeIf { it.isNotBlank() }?.let { "Time: $it" },
            config.venue.takeIf { it.isNotBlank() }?.let { "Venue: $it" }
        ).joinToString("  |  ")
        canvas.drawText(examMeta.take(78), left + 24f, infoTop + 75f, paint(COLOR_FOREST, 8.2f, bold = true))

        // Student Photo Frame
        fill.color = COLOR_CREAM_SOFT
        canvas.drawRoundRect(photoBox, 8f, 8f, fill)
        if (photoBmp != null) {
            drawBitmapCenterCropRect(canvas, photoBmp, RectF(photoBox.left + 2f, photoBox.top + 2f, photoBox.right - 2f, photoBox.bottom - 2f), 6f)
        } else {
            canvas.drawText(
                "PHOTO",
                photoBox.centerX(),
                photoBox.centerY() + 3f,
                paint(COLOR_MUTED, 8.5f, bold = true).apply { textAlign = Paint.Align.CENTER }
            )
        }
        stroke.color = COLOR_FOREST
        stroke.strokeWidth = 1.2f
        canvas.drawRoundRect(photoBox, 8f, 8f, stroke)

        // Subject Timetable Strip (2-column compact grid, max 8 subjects so it always fits cleanly)
        var y = infoTop + 98f
        val validSlots = config.schedule.filter { it.subject.isNotBlank() }.take(8)
        if (validSlots.isNotEmpty()) {
            canvas.drawText("EXAMINATION SCHEDULE", left + 14f, y + 8f, paint(COLOR_FOREST, 8.2f, bold = true))
            y += 13f
            val colWidth = (right - left - 28f) / 2f
            val rowH = 17f
            validSlots.chunked(2).forEach { rowPair ->
                rowPair.forEachIndexed { colIdx, slot ->
                    val rx = left + 14f + colIdx * colWidth
                    val rBox = RectF(rx, y, rx + colWidth - 4f, y + rowH)
                    fill.color = 0xE6FAF5EA.toInt()
                    canvas.drawRect(rBox, fill)
                    stroke.color = COLOR_LINE
                    stroke.strokeWidth = 0.7f
                    canvas.drawRect(rBox, stroke)
                    canvas.drawText(slot.subject.take(18), rx + 6f, y + 11.5f, paint(COLOR_SLATE, 8.0f, bold = true))
                    val dt = listOf(slot.date, slot.time).filter { it.isNotBlank() }.joinToString(" · ")
                    canvas.drawText(
                        dt.ifBlank { "As scheduled" }.take(24),
                        rx + colWidth - 10f,
                        y + 11.5f,
                        paint(COLOR_MUTED, 7.6f).apply { textAlign = Paint.Align.RIGHT }
                    )
                }
                y += rowH
            }
            y += 6f
        } else {
            y += 8f
        }

        // Instructions Box
        val instrLines = config.instructions.lines().filter { it.isNotBlank() }.take(3)
        if (instrLines.isNotEmpty()) {
            canvas.drawText("IMPORTANT INSTRUCTIONS:", left + 14f, y + 8f, paint(COLOR_PINK, 7.8f, bold = true))
            var iy = y + 19f
            instrLines.forEach { ln ->
                canvas.drawText(ln.take(96), left + 14f, iy, mutedP)
                iy += 10.5f
            }
        }

        // Bottom 3 Signature Lines
        val sigY = bottom - 24f
        stroke.color = COLOR_SLATE
        stroke.strokeWidth = 0.9f
        canvas.drawLine(left + 20f, sigY, left + 145f, sigY, stroke)
        canvas.drawText("Candidate Signature", left + 82.5f, sigY + 12f, paint(COLOR_SLATE, 8.0f, bold = true).apply { textAlign = Paint.Align.CENTER })

        canvas.drawLine(centerX - 62f, sigY, centerX + 62f, sigY, stroke)
        canvas.drawText("Exam Controller", centerX, sigY + 12f, paint(COLOR_SLATE, 8.0f, bold = true).apply { textAlign = Paint.Align.CENTER })

        canvas.drawLine(right - 145f, sigY, right - 20f, sigY, stroke)
        canvas.drawText("Principal Signature", right - 82.5f, sigY + 12f, paint(COLOR_SLATE, 8.0f, bold = true).apply { textAlign = Paint.Align.CENTER })
    }

    // ==================== 7. NATIVE CSV EXPORT TO DOWNLOADS ====================
    fun saveCsvToDownloads(context: Context, fileName: String, csvContent: String): String {
        val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        val bytes = csvContent.toByteArray(Charsets.UTF_8)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                put(MediaStore.Downloads.MIME_TYPE, "text/csv")
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
            }
            val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            if (uri != null) {
                context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
            }
            return "Saved to Downloads/$safeName"
        } else {
            val outFile = File(context.cacheDir, safeName)
            FileOutputStream(outFile).use { it.write(bytes) }
            shareFile(context, outFile, "text/csv", "Export CSV")
            return "Ready to save/share: $safeName"
        }
    }

    // ==================== INTERNALS ====================

    private suspend fun finalizeAndPrint(
        context: Context,
        doc: PdfDocument,
        fileName: String,
        mediaSize: PrintAttributes.MediaSize
    ): String {
        val cacheFile = withContext(Dispatchers.IO) {
            val f = File(context.cacheDir, fileName)
            FileOutputStream(f).use { out -> doc.writeTo(out) }
            doc.close()

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                try {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                        put(MediaStore.Downloads.MIME_TYPE, "application/pdf")
                        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    }
                    val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    if (uri != null) {
                        context.contentResolver.openOutputStream(uri)?.use { out ->
                            FileInputStream(f).use { inp -> inp.copyTo(out) }
                        }
                    }
                } catch (_: Exception) {
                }
            }
            f
        }

        withContext(Dispatchers.Main) {
            try {
                val printManager = context.getSystemService(Context.PRINT_SERVICE) as PrintManager
                val attrs = PrintAttributes.Builder()
                    .setMediaSize(mediaSize)
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .build()
                printManager.print(fileName, FilePdfPrintAdapter(cacheFile, fileName), attrs)
            } catch (_: Exception) {
                shareFile(context, cacheFile, "application/pdf", fileName)
            }
        }
        return "PDF ready: $fileName"
    }

    private fun shareFile(context: Context, file: File, mime: String, title: String) {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = mime
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(intent, title))
    }

    private fun paint(color: Int, textSize: Float, bold: Boolean = false): Paint {
        return Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = color
            this.textSize = textSize
            this.typeface = Typeface.create(Typeface.SANS_SERIF, if (bold) Typeface.BOLD else Typeface.NORMAL)
        }
    }

    private fun drawWrappedText(
        canvas: Canvas,
        text: String,
        x: Float,
        startY: Float,
        maxWidth: Float,
        lineHeight: Float,
        paint: Paint
    ): Float {
        if (text.isBlank()) return startY + lineHeight
        val words = text.split(" ")
        var line = StringBuilder()
        var y = startY
        for (word in words) {
            val candidate = if (line.isEmpty()) word else "$line $word"
            if (paint.measureText(candidate) <= maxWidth) {
                line = StringBuilder(candidate)
            } else {
                canvas.drawText(line.toString(), x, y, paint)
                y += lineHeight
                line = StringBuilder(word)
            }
        }
        if (line.isNotEmpty()) {
            canvas.drawText(line.toString(), x, y, paint)
            y += lineHeight
        }
        return y
    }

    private fun drawSimpleBarcode(canvas: Canvas, value: String, left: Float, top: Float, width: Float, height: Float) {
        val p = Paint().apply { color = Color.BLACK }
        val bits = StringBuilder("11010010")
        value.forEach { ch ->
            val code = ch.code
            for (b in 6 downTo 0) {
                bits.append(if (((code shr b) and 1) == 1) '1' else '0')
            }
            bits.append('0')
        }
        bits.append("11001101")
        val barW = width / bits.length.toFloat()
        bits.forEachIndexed { idx, ch ->
            if (ch == '1') {
                val x = left + idx * barW
                canvas.drawRect(x, top, x + barW * 0.92f, top + height, p)
            }
        }
    }

    private class FilePdfPrintAdapter(
        private val file: File,
        private val docName: String
    ) : PrintDocumentAdapter() {
        override fun onLayout(
            oldAttributes: PrintAttributes?,
            newAttributes: PrintAttributes?,
            cancellationSignal: CancellationSignal?,
            callback: LayoutResultCallback?,
            extras: Bundle?
        ) {
            if (cancellationSignal?.isCanceled == true) {
                callback?.onLayoutCancelled()
                return
            }
            val info = PrintDocumentInfo.Builder(docName)
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN)
                .build()
            callback?.onLayoutFinished(info, true)
        }

        override fun onWrite(
            pages: Array<out PageRange>?,
            destination: ParcelFileDescriptor?,
            cancellationSignal: CancellationSignal?,
            callback: WriteResultCallback?
        ) {
            try {
                FileInputStream(file).use { input ->
                    FileOutputStream(destination?.fileDescriptor).use { output ->
                        input.copyTo(output)
                    }
                }
                callback?.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
            } catch (e: Exception) {
                callback?.onWriteFailed(e.message)
            }
        }
    }
}
