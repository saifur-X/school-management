package com.saifurx.ims.pdf

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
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
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.NoticeRecord
import com.saifurx.ims.data.ReceiptDocument
import com.saifurx.ims.data.SchoolSettings
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.SubjectConfig
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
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

    // ==================== 1. FEE RECEIPT PDF (A4 Portrait) ====================
    fun generateAndPrintFeeReceipt(
        context: Context,
        school: SchoolSettings,
        receipt: ReceiptDocument
    ): String {
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
        val page = doc.startPage(pageInfo)
        val c = page.canvas

        val forestPaint = paint(COLOR_FOREST, 18f, bold = true)
        val bodyPaint = paint(COLOR_SLATE, 11f)
        val boldPaint = paint(COLOR_SLATE, 11f, bold = true)
        val mutedPaint = paint(COLOR_MUTED, 9.5f)
        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 1.2f
            color = COLOR_FOREST
        }

        // Outer border
        c.drawRoundRect(RectF(24f, 24f, 571f, 818f), 12f, 12f, strokePaint)

        // Header
        c.drawText((school.schoolName.ifBlank { "i MS SCHOOL PORTAL" }).uppercase(), 42f, 64f, forestPaint)
        c.drawText(school.address.ifBlank { "School Address" }, 42f, 82f, mutedPaint)
        val contact = listOfNotNull(
            school.phone.takeIf { it.isNotBlank() }?.let { "Tel: $it" },
            school.email.takeIf { it.isNotBlank() }?.let { "Email: $it" }
        ).joinToString("  |  ")
        if (contact.isNotBlank()) c.drawText(contact, 42f, 96f, mutedPaint)

        // Receipt Badge
        fillPaint.color = COLOR_FOREST
        c.drawRoundRect(RectF(445f, 44f, 553f, 66f), 11f, 11f, fillPaint)
        c.drawText("FEE RECEIPT", 464f, 59f, paint(COLOR_CREAM, 10f, bold = true))
        c.drawText("#${receipt.invoiceNo}", 455f, 82f, boldPaint)
        c.drawText("Date: ${receipt.date}", 455f, 96f, mutedPaint)

        // Pink Divider
        fillPaint.color = COLOR_PINK
        c.drawRect(42f, 112f, 553f, 115f, fillPaint)

        // Student Info Box
        fillPaint.color = COLOR_CREAM_SOFT
        c.drawRoundRect(RectF(42f, 128f, 553f, 200f), 10f, 10f, fillPaint)
        strokePaint.color = COLOR_LINE
        c.drawRoundRect(RectF(42f, 128f, 553f, 200f), 10f, 10f, strokePaint)

        c.drawText("Student Name: ${receipt.student.name}", 56f, 152f, boldPaint)
        c.drawText("Class & Roll: ${receipt.student.studentClass} (Roll #${receipt.student.rollNo})", 320f, 152f, boldPaint)
        c.drawText("Unique ID: ${receipt.student.uniqueId.ifBlank { "N/A" }}", 56f, 178f, bodyPaint)
        c.drawText("Guardian Phone: ${receipt.student.phone.ifBlank { "N/A" }}", 320f, 178f, bodyPaint)

        // Table Header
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

        // Total Row
        fillPaint.color = COLOR_FOREST
        c.drawRect(42f, y, 553f, y + 32f, fillPaint)
        c.drawText("TOTAL RECEIVED", 330f, y + 20f, paint(COLOR_CREAM, 11f, bold = true))
        c.drawText(
            Formatters.formatInr(receipt.totalPaid.roundToLong()),
            470f,
            y + 20f,
            paint(Color.WHITE, 12f, bold = true)
        )

        // Footer Signature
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
    fun generateAndPrintTC(
        context: Context,
        school: SchoolSettings,
        student: StudentRecord
    ): String {
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
        val page = doc.startPage(pageInfo)
        val c = page.canvas

        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = COLOR_FOREST
            strokeWidth = 3f
        }
        c.drawRect(24f, 24f, 571f, 818f, strokePaint)
        strokePaint.strokeWidth = 1f
        c.drawRect(31f, 31f, 564f, 811f, strokePaint)

        val centerBold = paint(COLOR_FOREST, 20f, bold = true).apply { textAlign = Paint.Align.CENTER }
        val centerMuted = paint(COLOR_MUTED, 10f).apply { textAlign = Paint.Align.CENTER }
        val bodyPaint = paint(COLOR_SLATE, 12f)
        val boldPaint = paint(COLOR_SLATE, 12f, bold = true)

        c.drawText((school.schoolName.ifBlank { "SCHOOL NAME" }).uppercase(), 297.5f, 82f, centerBold)
        c.drawText(school.address.ifBlank { "" }, 297.5f, 102f, centerMuted)
        val aff = listOfNotNull(
            school.board.takeIf { it.isNotBlank() }?.let { "Affiliated to: $it" },
            school.regNo.takeIf { it.isNotBlank() }?.let { "Reg No: $it" }
        ).joinToString("  |  ")
        if (aff.isNotBlank()) c.drawText(aff, 297.5f, 118f, centerMuted)

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_FOREST }
        val badgeText = if (student.status.equals("Passout", ignoreCase = true)) {
            "SCHOOL LEAVING / CHARACTER CERTIFICATE"
        } else {
            "TRANSFER CERTIFICATE (TC)"
        }
        c.drawRoundRect(RectF(140f, 136f, 455f, 162f), 13f, 13f, fillPaint)
        c.drawText(badgeText, 297.5f, 153f, paint(COLOR_CREAM, 10.5f, bold = true).apply { textAlign = Paint.Align.CENTER })

        c.drawText("Certificate No: TC-${student.uniqueId.ifBlank { "0000" }}", 52f, 200f, boldPaint)
        c.drawText("Date of Issue: ${Formatters.todayDisplay()}", 400f, 200f, boldPaint)

        val para = "This is to certify that ${student.name}, son/daughter of ${student.fatherName.ifBlank { "N/A" }} " +
            "and ${student.motherName.ifBlank { "N/A" }}, bearing Student Unique ID ${student.uniqueId.ifBlank { "N/A" }}, " +
            "was a bonafide student of this institution in ${student.studentClass} (Roll No. #${student.rollNo}). " +
            "According to our school admission register, his/her Date of Birth is ${student.dob.ifBlank { "N/A" }}."

        var y = drawWrappedText(c, para, 52f, 242f, 490f, 22f, bodyPaint)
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
    fun generateAndPrintNotice(
        context: Context,
        school: SchoolSettings,
        notice: NoticeRecord
    ): String {
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
        val page = doc.startPage(pageInfo)
        val c = page.canvas

        val centerTitle = paint(COLOR_FOREST, 20f, bold = true).apply { textAlign = Paint.Align.CENTER }
        val centerSub = paint(COLOR_MUTED, 10f).apply { textAlign = Paint.Align.CENTER }
        val boldPaint = paint(COLOR_SLATE, 11.5f, bold = true)
        val bodyPaint = paint(COLOR_SLATE, 12f)

        c.drawText((school.schoolName.ifBlank { "OFFICIAL SCHOOL NOTICE" }).uppercase(), 297.5f, 64f, centerTitle)
        c.drawText(school.address, 297.5f, 82f, centerSub)
        val contact = listOfNotNull(
            school.phone.takeIf { it.isNotBlank() }?.let { "Tel: $it" },
            school.email.takeIf { it.isNotBlank() }?.let { "Email: $it" }
        ).joinToString("  |  ")
        if (contact.isNotBlank()) c.drawText(contact, 297.5f, 97f, centerSub)

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_FOREST }
        c.drawRect(42f, 112f, 553f, 115f, fillPaint)
        fillPaint.color = COLOR_PINK
        c.drawRect(42f, 115f, 553f, 117f, fillPaint)

        c.drawText("Audience: ${notice.targetClass.ifBlank { "All Classes" }}", 42f, 144f, boldPaint)
        c.drawText("Date: ${notice.publishDate.ifBlank { Formatters.todayIso() }}", 440f, 144f, boldPaint)

        c.drawText("NOTICE", 297.5f, 184f, paint(COLOR_FOREST, 15f, bold = true).apply { textAlign = Paint.Align.CENTER })
        c.drawText(notice.title, 297.5f, 212f, paint(COLOR_SLATE, 14f, bold = true).apply { textAlign = Paint.Align.CENTER })

        var y = 250f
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

    // ==================== 4. MARKSHEET / TRANSCRIPT PDF (A4 Landscape, Single or Bulk) ====================
    fun generateAndPrintMarksheets(
        context: Context,
        school: SchoolSettings,
        examName: String,
        subjects: List<SubjectConfig>,
        students: List<StudentRecord>,
        marksByStudent: Map<String, Map<String, Int>>
    ): String {
        val doc = PdfDocument()
        students.forEachIndexed { pageIndex, st ->
            val pageInfo = PdfDocument.PageInfo.Builder(842, 595, pageIndex + 1).create()
            val page = doc.startPage(pageInfo)
            val c = page.canvas

            val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                color = COLOR_FOREST
                strokeWidth = 3f
            }
            c.drawRoundRect(RectF(20f, 20f, 822f, 575f), 10f, 10f, strokePaint)

            val centerTitle = paint(COLOR_FOREST, 20f, bold = true).apply { textAlign = Paint.Align.CENTER }
            val centerMuted = paint(COLOR_MUTED, 9.5f).apply { textAlign = Paint.Align.CENTER }
            val boldPaint = paint(COLOR_SLATE, 10.5f, bold = true)
            val bodyPaint = paint(COLOR_SLATE, 10.5f)
            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG)

            c.drawText((school.schoolName.ifBlank { "i MS SCHOOL PORTAL" }).uppercase(), 421f, 54f, centerTitle)
            c.drawText(
                listOfNotNull(school.address.takeIf { it.isNotBlank() }, school.phone.takeIf { it.isNotBlank() }?.let { "Contact: $it" }).joinToString(" | "),
                421f, 70f, centerMuted
            )

            fillPaint.color = COLOR_FOREST
            c.drawRoundRect(RectF(220f, 78f, 622f, 100f), 11f, 11f, fillPaint)
            c.drawText(
                "OFFICIAL ACADEMIC TRANSCRIPT — ${examName.uppercase()}",
                421f, 93f,
                paint(COLOR_CREAM, 10f, bold = true).apply { textAlign = Paint.Align.CENTER }
            )

            // Student Info Strip
            fillPaint.color = COLOR_CREAM_SOFT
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
            fillPaint.color = COLOR_CREAM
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
            fillPaint.color = COLOR_CREAM_SOFT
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

    // ==================== 5. ISO CR80 PVC ID CARD PDF (54 x 85.6 mm = 153 x 243 pt) ====================
    fun generateAndPrintPvcIdCard(
        context: Context,
        school: SchoolSettings,
        student: StudentRecord
    ): String {
        val doc = PdfDocument()
        // ISO CR80 exact dimensions in PostScript points (1 mm = 2.8346 pt)
        val w = 153
        val h = 243
        val pageInfo = PdfDocument.PageInfo.Builder(w, h, 1).create()
        val page = doc.startPage(pageInfo)
        val c = page.canvas

        val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        // Forest green full card background
        fill.color = COLOR_FOREST
        c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), fill)

        // Cream top header
        fill.color = COLOR_CREAM
        c.drawRect(0f, 0f, w.toFloat(), 54f, fill)
        // Hot pink header underline
        fill.color = COLOR_PINK
        c.drawRect(0f, 52f, w.toFloat(), 55f, fill)

        val centerSchool = paint(COLOR_FOREST, 7.5f, bold = true).apply { textAlign = Paint.Align.CENTER }
        val centerAddr = paint(COLOR_MUTED, 5.2f).apply { textAlign = Paint.Align.CENTER }
        drawWrappedText(c, (school.schoolName.ifBlank { "i MS SCHOOL" }).uppercase(), 76.5f, 19f, 134f, 9f, centerSchool, centered = true)
        if (school.address.isNotBlank()) {
            drawWrappedText(c, school.address.take(65), 76.5f, 39f, 136f, 6.5f, centerAddr, centered = true)
        }

        // Student circular monogram badge with Hot Pink ring
        fill.color = COLOR_PINK
        c.drawCircle(76.5f, 84f, 21.5f, fill)
        fill.color = 0xFF0E241B.toInt()
        c.drawCircle(76.5f, 84f, 19.5f, fill)
        val initials = student.name.trim().split(" ").take(2).mapNotNull { it.firstOrNull()?.uppercaseChar() }.joinToString("")
        c.drawText(
            initials.ifBlank { "ST" },
            76.5f,
            89f,
            paint(COLOR_CREAM, 13f, bold = true).apply { textAlign = Paint.Align.CENTER }
        )

        // Student Name & Class Pill
        c.drawText(
            student.name.take(24),
            76.5f,
            118f,
            paint(Color.WHITE, 9.5f, bold = true).apply { textAlign = Paint.Align.CENTER }
        )
        fill.color = COLOR_PINK
        c.drawRoundRect(RectF(32f, 123f, 121f, 136f), 6.5f, 6.5f, fill)
        c.drawText(
            "${student.studentClass} · Roll #${student.rollNo}",
            76.5f,
            132f,
            paint(Color.WHITE, 6.5f, bold = true).apply { textAlign = Paint.Align.CENTER }
        )

        // Dark info box
        fill.color = 0xFF0E241B.toInt()
        c.drawRoundRect(RectF(12f, 143f, 141f, 200f), 8f, 8f, fill)
        val lblP = paint(0xB3F6EFE2.toInt(), 6f)
        val valP = paint(COLOR_CREAM, 6.2f, bold = true).apply { textAlign = Paint.Align.RIGHT }
        val pinkValP = paint(0xFFFF8DC7.toInt(), 6.5f, bold = true).apply { textAlign = Paint.Align.RIGHT }

        c.drawText("Student ID:", 19f, 156f, lblP)
        c.drawText(student.uniqueId.ifBlank { "N/A" }, 134f, 156f, pinkValP)

        c.drawText("DOB:", 19f, 169f, lblP)
        c.drawText(student.dob.ifBlank { "N/A" }, 134f, 169f, valP)

        c.drawText("Blood Group:", 19f, 182f, lblP)
        c.drawText(student.bloodGroup.ifBlank { "N/A" }, 134f, 182f, pinkValP)

        c.drawText("Emergency:", 19f, 195f, lblP)
        c.drawText(student.phone.ifBlank { "N/A" }, 134f, 195f, valP)

        // Crisp Vector Barcode Strip at bottom
        fill.color = Color.WHITE
        c.drawRoundRect(RectF(16f, 207f, 137f, 232f), 4f, 4f, fill)
        drawSimpleBarcode(c, student.uniqueId.ifBlank { student.id.take(8) }, 24f, 210f, 105f, 15f)
        c.drawText(
            student.uniqueId.ifBlank { "ID-${student.id.take(8)}" },
            76.5f,
            230.5f,
            paint(Color.BLACK, 5.2f, bold = true).apply { textAlign = Paint.Align.CENTER }
        )

        // Bottom hot pink accent footer
        fill.color = COLOR_PINK
        c.drawRect(0f, h - 4f, w.toFloat(), h.toFloat(), fill)

        doc.finishPage(page)
        val fileName = "IDCard_${student.name.replace(Regex("[^a-zA-Z0-9]"), "_")}.pdf"
        val cr80 = PrintAttributes.MediaSize("ISO_CR80", "PVC ID Card (54x85.6mm)", 2126, 3370)
        return finalizeAndPrint(context, doc, fileName, cr80)
    }

    // ==================== 6. NATIVE CSV EXPORT TO DOWNLOADS ====================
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

    private fun finalizeAndPrint(
        context: Context,
        doc: PdfDocument,
        fileName: String,
        mediaSize: PrintAttributes.MediaSize
    ): String {
        val cacheFile = File(context.cacheDir, fileName)
        FileOutputStream(cacheFile).use { out -> doc.writeTo(out) }
        doc.close()

        // Also save copy directly to Downloads on Android 10+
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
                        FileInputStream(cacheFile).use { inp -> inp.copyTo(out) }
                    }
                }
            } catch (_: Exception) {
            }
        }

        // Launch Native Android Print Manager (supports Save as PDF & Wireless Printers!)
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
        paint: Paint,
        centered: Boolean = false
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
