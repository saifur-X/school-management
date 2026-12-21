package com.saifurx.ims.ui.components

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.AssignmentInd
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.AdmitCardConfig
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.Permissions
import com.saifurx.ims.data.ReceiptDocument
import com.saifurx.ims.data.ReceiptLineItem
import com.saifurx.ims.data.StaffRecord
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlinx.coroutines.launch
import java.net.URLEncoder
import kotlin.math.roundToInt
import kotlin.math.roundToLong

@Composable
fun StudentInspectorSheetContent(
    student: StudentRecord,
    state: AppUiState,
    onDismiss: () -> Unit,
    onMarkTodayAttendance: (StudentRecord, String) -> Unit,
    onJumpCollectFee: (StudentRecord) -> Unit,
    onOpenStudentsEdit: () -> Unit,
    onToast: (String, Boolean) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var activeTab by remember { mutableStateOf("overview") }

    val cfg = remember(student.studentClass, state.classConfigs) { state.findClassConfig(student.studentClass) }
    val studentTx = remember(student.id, state.transactions) {
        state.transactions.filter { it.studentId == student.id }
    }
    val studentUpi = remember(student.id, state.upiPayments) {
        state.upiPayments.filter { it.studentId == student.id }
    }
    val feeStatuses = remember(student, cfg, studentTx, studentUpi) {
        Formatters.computeFeeCategoryStatuses(student, cfg, studentTx, studentUpi)
    }
    val totalPaid = remember(studentTx) { studentTx.sumOf { it.effectivePaid }.roundToLong() }
    val totalDue = remember(feeStatuses) { feeStatuses.sumOf { it.due }.roundToLong() }

    val attRecords = state.inspectorBundle.attendance
    val attTotal = attRecords.size
    val attPresent = attRecords.count { it.status == "Present" || it.status == "Late" }
    val attPct = if (attTotal > 0) ((attPresent * 100.0) / attTotal).roundToInt() else 100
    val todayStatus = attRecords.firstOrNull { it.date == Formatters.todayIso() }?.status

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .heightIn(max = 640.dp)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            PersonAvatar(photoUrl = student.photoUrl, size = 56.dp, isCircle = true, borderColor = palette.hotPink)
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = student.name,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = palette.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${student.studentClass} · Roll #${student.rollNo} · ID ${student.uniqueId.ifBlank { "N/A" }}",
                    fontSize = 11.5.sp,
                    color = palette.textSecondary,
                    style = tnumStyle()
                )
                Spacer(modifier = Modifier.height(4.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(if (student.isActive) palette.emeraldTintBg else palette.amberTintBg)
                            .padding(horizontal = 8.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = student.status.ifBlank { "Active" },
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (student.isActive) palette.emeraldText else palette.amberText
                        )
                    }
                    if (state.can("erp")) {
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(if (totalDue == 0L) palette.emeraldTintBg else palette.roseTintBg)
                                .padding(horizontal = 8.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = if (totalDue == 0L) "Fees clear" else "Due ${Formatters.formatInr(totalDue)}",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (totalDue == 0L) palette.emeraldText else palette.roseText,
                                style = tnumStyle()
                            )
                        }
                    }
                }
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (student.phone.isNotBlank()) {
                InspectorMiniBtn(Icons.Rounded.Call, "Call", palette.emeraldTintBg, palette.emeraldText, Modifier.weight(1f)) {
                    context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:${student.phone}")))
                }
                InspectorMiniBtn(Icons.Rounded.Chat, "WhatsApp", palette.emeraldTintBg, palette.emeraldText, Modifier.weight(1f)) {
                    val digits = student.phone.replace(Regex("[^0-9]"), "")
                    val wa = if (digits.length == 10) "91$digits" else digits
                    val msg = "Hello, regarding ${student.name} (${student.studentClass}, Roll #${student.rollNo}). - ${state.school.schoolName.ifBlank { "i MS School" }}"
                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$wa?text=${URLEncoder.encode(msg, "UTF-8")}")))
                }
            }
            if (state.can("erp")) {
                InspectorMiniBtn(Icons.Rounded.AccountBalanceWallet, "Collect", palette.pinkTintBg, palette.hotPink, Modifier.weight(1f)) {
                    onDismiss()
                    onJumpCollectFee(student)
                }
            }
        }

        val tabs = buildList {
            add("overview" to "Overview")
            add("attendance" to "Attend")
            if (state.can("erp")) add("fees" to "Fees")
            add("academics" to "Marks")
            add("docs" to "Docs")
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .clip(RoundedCornerShape(12.dp))
                .background(palette.cardAlt)
                .border(0.7.dp, palette.border, RoundedCornerShape(12.dp))
                .padding(3.dp),
            horizontalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            tabs.forEach { (id, label) ->
                val sel = activeTab == id
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(9.dp))
                        .background(if (sel) palette.card else Color.Transparent)
                        .clickable { activeTab = id }
                        .padding(horizontal = 13.dp, vertical = 7.dp)
                ) {
                    Text(
                        text = label,
                        fontSize = 11.5.sp,
                        fontWeight = if (sel) FontWeight.Bold else FontWeight.Medium,
                        color = if (sel) palette.textPrimary else palette.textMuted
                    )
                }
            }
        }

        when (activeTab) {
            "overview" -> {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = palette.cardAlt,
                    border = BorderStroke(0.7.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        InspectorKvRow("Father's name", student.fatherName.ifBlank { "-" })
                        InspectorKvRow("Mother's name", student.motherName.ifBlank { "-" })
                        InspectorKvRow("Date of birth", student.dob.ifBlank { "-" })
                        InspectorKvRow("Phone", student.phone.ifBlank { "-" })
                        InspectorKvRow("Blood group", student.bloodGroup.ifBlank { "-" })
                        InspectorKvRow("Gender / Cat", "${student.gender.ifBlank { "-" }} · ${student.category.ifBlank { "General" }}")
                        InspectorKvRow("Address", student.address.ifBlank { "-" })
                    }
                }
                if (state.can("students")) {
                    OutlinedButton(
                        onClick = { onDismiss(); onOpenStudentsEdit() },
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(0.8.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Rounded.Edit, null, tint = palette.hotPink, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Open full directory to edit / promote", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                    }
                }
            }

            "attendance" -> {
                if (state.inspectorLoading) {
                    Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = palette.hotPink, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                    }
                } else {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = palette.cardAlt,
                        border = BorderStroke(0.7.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text("Attendance rate", fontSize = 11.sp, color = palette.textMuted)
                                Text("$attPct%", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = if (attPct >= 75) palette.emeraldText else palette.roseText, style = tnumStyle())
                            }
                            Text("$attPresent / $attTotal days present", fontSize = 12.sp, color = palette.textSecondary, style = tnumStyle())
                        }
                    }

                    if (state.can("attendance")) {
                        Text("Mark today (${Formatters.todayIso()})", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf("Present" to palette.forestBg, "Absent" to palette.roseText, "Late" to palette.amberText, "Leave" to Color(0xFF0369A1)).forEach { (stLabel, bgCol) ->
                                val active = todayStatus == stLabel
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(if (active) bgCol else palette.cardAlt)
                                        .border(0.7.dp, if (active) bgCol else palette.border, RoundedCornerShape(10.dp))
                                        .clickable { onMarkTodayAttendance(student, stLabel) }
                                        .padding(vertical = 9.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(stLabel, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color.White else palette.textPrimary)
                                }
                            }
                        }
                    }

                    if (attRecords.isNotEmpty()) {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Recent days", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textMuted)
                            attRecords.sortedByDescending { it.date }.take(10).forEach { rec ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(palette.cardAlt)
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(rec.date, fontSize = 12.sp, fontFamily = FontFamily.Monospace, color = palette.textPrimary)
                                    Text(
                                        rec.status,
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = when (rec.status) {
                                            "Present" -> palette.emeraldText
                                            "Absent" -> palette.roseText
                                            "Late" -> palette.amberText
                                            else -> palette.textSecondary
                                        }
                                    )
                                }
                            }
                        }
                    }
                }
            }

            "fees" -> {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Surface(shape = RoundedCornerShape(12.dp), color = palette.emeraldTintBg, modifier = Modifier.weight(1f)) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text("Paid", fontSize = 10.5.sp, color = palette.emeraldText)
                            Text(Formatters.formatInr(totalPaid), fontSize = 17.sp, fontWeight = FontWeight.Bold, color = palette.emeraldText, style = tnumStyle())
                        }
                    }
                    Surface(shape = RoundedCornerShape(12.dp), color = if (totalDue > 0L) palette.roseTintBg else palette.emeraldTintBg, modifier = Modifier.weight(1f)) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text("Due", fontSize = 10.5.sp, color = if (totalDue > 0L) palette.roseText else palette.emeraldText)
                            Text(Formatters.formatInr(totalDue), fontSize = 17.sp, fontWeight = FontWeight.Bold, color = if (totalDue > 0L) palette.roseText else palette.emeraldText, style = tnumStyle())
                        }
                    }
                }

                feeStatuses.forEach { cat ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(palette.cardAlt)
                            .border(0.7.dp, palette.border, RoundedCornerShape(12.dp))
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(cat.feeType, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                        when {
                            cat.isPaid -> Text("PAID", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = palette.emeraldText)
                            cat.isPendingVerification -> Text("VERIFYING", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = palette.amberText)
                            else -> Text("Due ${Formatters.formatInr(cat.due.roundToLong())}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.roseText, style = tnumStyle())
                        }
                    }
                }

                if (studentTx.isNotEmpty()) {
                    Text("Receipts (${studentTx.size})", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textMuted)
                    studentTx.take(5).forEach { tx ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(palette.cardAlt)
                                .padding(horizontal = 12.dp, vertical = 9.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(tx.feeType, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                                Text("${tx.createdAt.take(10)} · ${Formatters.formatInr(tx.effectivePaid.roundToLong())}", fontSize = 11.sp, color = palette.emeraldText, style = tnumStyle())
                            }
                            Row(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(palette.card)
                                    .border(0.7.dp, palette.border, CircleShape)
                                    .clickable {
                                        val doc = ReceiptDocument(
                                            invoiceNo = "INV-${tx.id.take(8).uppercase()}",
                                            date = tx.createdAt.take(10).ifBlank { Formatters.todayDisplay() },
                                            student = student,
                                            items = listOf(ReceiptLineItem(tx.feeType, tx.amount, tx.discount, tx.effectivePaid)),
                                            totalPaid = tx.effectivePaid
                                        )
                                        onToast("Generating receipt PDF...", false)
                                        scope.launch { onToast(NativePdfEngine.generateAndPrintFeeReceipt(context, state.school, doc), false) }
                                    }
                                    .padding(horizontal = 10.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(13.dp))
                                Text("Receipt", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            }
                        }
                    }
                }
            }

            "academics" -> {
                if (state.inspectorLoading) {
                    Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = palette.hotPink, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                    }
                } else if (state.inspectorBundle.marksheets.isEmpty()) {
                    FloatingEmptyState(icon = Icons.Rounded.Description, title = "No exam marks recorded yet")
                } else {
                    state.inspectorBundle.marksheets.forEach { ms ->
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = palette.cardAlt,
                            border = BorderStroke(0.7.dp, palette.border),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(ms.examName, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                ms.subjectTotals.forEach { (sub, tot) ->
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(sub, fontSize = 12.sp, color = palette.textSecondary)
                                        Text(tot.toString(), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, style = tnumStyle())
                                    }
                                }
                            }
                        }
                    }
                }
            }

            "docs" -> {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    InspectorDocRow("CR80 PVC ID Card", "54 x 85.6 mm print-ready PDF", Icons.Rounded.Badge) {
                        onToast("Generating ID Card PDF...", false)
                        scope.launch { onToast(NativePdfEngine.generateAndPrintPvcIdCard(context, state.school, student), false) }
                    }
                    InspectorDocRow("Exam Admit Card", "A4 PDF with photo & watermark", Icons.Rounded.AssignmentInd) {
                        onToast("Generating Admit Card PDF...", false)
                        val cfgAdmit = AdmitCardConfig(
                            examName = "Annual Examination 2026",
                            startDate = Formatters.todayIso()
                        )
                        scope.launch { onToast(NativePdfEngine.generateAndPrintAdmitCards(context, state.school, cfgAdmit, listOf(student)), false) }
                    }
                    InspectorDocRow("Bonafide Certificate", "Official letterhead A4 PDF", Icons.Rounded.CheckCircle) {
                        onToast("Generating Bonafide PDF...", false)
                        scope.launch { onToast(NativePdfEngine.generateAndPrintCertificate(context, state.school, student, "BONAFIDE"), false) }
                    }
                    InspectorDocRow("Character Certificate", "Conduct verification A4 PDF", Icons.Rounded.Description) {
                        onToast("Generating Character Certificate PDF...", false)
                        scope.launch { onToast(NativePdfEngine.generateAndPrintCertificate(context, state.school, student, "CHARACTER"), false) }
                    }
                    InspectorDocRow("Transfer Certificate (TC)", "School leaving A4 PDF", Icons.Rounded.Print) {
                        onToast("Generating TC PDF...", false)
                        scope.launch { onToast(NativePdfEngine.generateAndPrintTC(context, state.school, student), false) }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))
    }
}

@Composable
fun StaffInspectorSheetContent(
    staff: StaffRecord,
    isAdmin: Boolean,
    onDismiss: () -> Unit,
    onOpenStaffScreen: () -> Unit,
    onOpenPayroll: () -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    var showPassword by remember { mutableStateOf(false) }
    val enabledCount = Permissions.countEnabled(staff)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 18.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(50.dp)
                    .clip(CircleShape)
                    .background(palette.pinkTintBg),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = staff.name.trim().split(" ").take(2).mapNotNull { it.firstOrNull()?.uppercaseChar() }.joinToString("").ifBlank { "S" },
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = palette.hotPink
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(staff.name, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                Text("${staff.role} · ${if (staff.isActive) "Active" else "Paused"}", fontSize = 12.sp, color = if (staff.isActive) palette.emeraldText else palette.roseText)
            }
            Text(
                Formatters.formatInr(staff.salary.roundToLong()),
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                color = palette.emeraldText,
                style = tnumStyle()
            )
        }

        Surface(
            shape = RoundedCornerShape(14.dp),
            color = palette.cardAlt,
            border = BorderStroke(0.7.dp, palette.border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                InspectorKvRow("Login mobile", staff.phone.ifBlank { "-" })
                InspectorKvRow("Permissions", "$enabledCount / ${Permissions.MODULES.size} modules enabled")
                if (isAdmin) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Password", fontSize = 12.sp, color = palette.textMuted)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = if (showPassword) staff.password.ifBlank { "Not set" } else "••••••••",
                                fontSize = 12.5.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                color = palette.textPrimary
                            )
                            IconButton(onClick = { showPassword = !showPassword }, modifier = Modifier.size(28.dp)) {
                                Icon(if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (staff.phone.isNotBlank()) {
                InspectorMiniBtn(Icons.Rounded.Call, "Call", palette.emeraldTintBg, palette.emeraldText, Modifier.weight(1f)) {
                    context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:${staff.phone}")))
                }
            }
            if (isAdmin) {
                InspectorMiniBtn(Icons.Rounded.Security, "Access", palette.pinkTintBg, palette.hotPink, Modifier.weight(1f)) {
                    onDismiss()
                    onOpenStaffScreen()
                }
                InspectorMiniBtn(Icons.Rounded.AccountBalanceWallet, "Payroll", palette.chipBg, palette.textPrimary, Modifier.weight(1f)) {
                    onDismiss()
                    onOpenPayroll()
                }
            }
        }
        Spacer(modifier = Modifier.height(6.dp))
    }
}

@Composable
private fun InspectorMiniBtn(
    icon: ImageVector,
    label: String,
    bg: Color,
    fg: Color,
    modifier: Modifier,
    onClick: () -> Unit
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(bg)
            .clickable { onClick() }
            .padding(vertical = 10.dp, horizontal = 8.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, null, tint = fg, modifier = Modifier.size(15.dp))
        Spacer(modifier = Modifier.width(5.dp))
        Text(label, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = fg)
    }
}

@Composable
private fun InspectorKvRow(label: String, value: String) {
    val palette = LocalImsPalette.current
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 12.sp, color = palette.textMuted)
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            text = value,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = palette.textPrimary,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            style = tnumStyle()
        )
    }
}

@Composable
private fun InspectorDocRow(
    title: String,
    subtitle: String,
    icon: ImageVector,
    onClick: () -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = palette.cardAlt,
        border = BorderStroke(0.7.dp, palette.border),
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 13.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier.size(34.dp).clip(RoundedCornerShape(10.dp)).background(palette.pinkTintBg),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, null, tint = palette.hotPink, modifier = Modifier.size(17.dp))
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(title, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Text(subtitle, fontSize = 11.sp, color = palette.textMuted)
            }
            Icon(Icons.Rounded.Print, null, tint = palette.textSecondary, modifier = Modifier.size(16.dp))
        }
    }
}
