package com.saifurx.ims.ui.screens

import android.content.Intent
import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.Image
import com.saifurx.ims.ocr.UtrOcrHelper

import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.ReceiptLong
import com.saifurx.ims.data.UpiPaymentRequest
import java.net.URLEncoder
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.ErpTransaction
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.MonthBadgeKind
import com.saifurx.ims.data.ReceiptDocument
import com.saifurx.ims.data.ReceiptLineItem
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.AnimatedCounterText
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.tnumStyle
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlinx.coroutines.launch
import kotlin.math.max
import kotlin.math.roundToLong

@Composable
fun ErpBillingScreen(
    state: AppUiState,
    initialMode: String = "billing",
    initialStudentId: String? = null,
    navNonce: Int = 0,
    onInspectStudent: ((StudentRecord) -> Unit)? = null,
    onSaveFeeOverride: (String, Double, Double) -> Unit,
    onCollectPayment: (StudentRecord, List<String>, Double, Double, Double, Double, (ReceiptDocument) -> Unit) -> Unit,
    onUpdateTx: (ErpTransaction, () -> Unit) -> Unit,
    onApproveUpi: (UpiPaymentRequest) -> Unit,
    onRejectUpi: (UpiPaymentRequest) -> Unit,
    onToast: (String, Boolean) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var erpViewMode by remember { mutableStateOf(initialMode.ifBlank { "billing" }) } // "billing" | "paid" | "defaulters" | "upi"
    var selectedClass by remember { mutableStateOf(state.activeClasses.firstOrNull().orEmpty()) }
    LaunchedEffect(state.activeClasses) {
        if (selectedClass.isBlank() && state.activeClasses.isNotEmpty()) {
            selectedClass = state.activeClasses.first()
        }
    }
    var selectedStudentId by remember { mutableStateOf<String?>(initialStudentId) }
    LaunchedEffect(navNonce, initialMode, initialStudentId) {
        if (initialMode.isNotBlank()) erpViewMode = initialMode
        if (!initialStudentId.isNullOrBlank()) {
            val found = state.activeStudents.firstOrNull { it.id == initialStudentId }
            if (found != null) {
                selectedClass = found.studentClass
                selectedStudentId = found.id
            }
        }
    }
    var selectedFeeHeads by remember { mutableStateOf(listOf("Tuition Fee")) }

    var agreedMonthlyStr by remember { mutableStateOf("0") }
    var agreedAdmissionStr by remember { mutableStateOf("0") }
    var discountStr by remember { mutableStateOf("0") }
    var receivingStr by remember { mutableStateOf("0") }
    var editingTx by remember { mutableStateOf<ErpTransaction?>(null) }
    var previewScreenshotBmp by remember { mutableStateOf<Pair<String, Bitmap>?>(null) }

    val classStudents = remember(selectedClass, state.activeStudents) {
        if (selectedClass.isBlank()) emptyList()
        else state.activeStudents.filter { Formatters.isSameClass(it.studentClass, selectedClass) }
    }

    val selectedStudent = remember(selectedStudentId, state.activeStudents) {
        state.activeStudents.firstOrNull { it.id == selectedStudentId }
    }

    val studentTx = remember(selectedStudent?.id, state.transactions) {
        if (selectedStudent == null) emptyList()
        else state.transactions.filter { it.studentId == selectedStudent.id }
    }

    val selectedClassCfg = remember(selectedStudent?.studentClass, state.classConfigs) {
        state.findClassConfig(selectedStudent?.studentClass)
    }

    fun recomputeSuggestedDue(
        st: StudentRecord?,
        heads: List<String>,
        monthly: Double,
        admission: Double,
        txs: List<ErpTransaction>
    ): Double {
        if (st == null) return 0.0
        val cfg = state.findClassConfig(st.studentClass)
        var totalDue = 0.0
        heads.forEach { head ->
            val expected = Formatters.expectedFeeForHead(head, cfg, monthly, admission)
            val settled = txs.filter { it.feeType == head }.sumOf { it.effectiveSettled }
            totalDue += max(0.0, expected - settled)
        }
        return totalDue
    }

    LaunchedEffect(selectedStudent?.id, state.transactions, state.classConfigs) {
        val st = selectedStudent
        if (st != null) {
            val cfg = state.findClassConfig(st.studentClass)
            val mFee = st.agreedMonthlyFee ?: (cfg?.tuitionFee ?: 0.0)
            val aFee = st.agreedAdmissionFee ?: (cfg?.admissionFee ?: 0.0)
            agreedMonthlyStr = mFee.roundToLong().toString()
            agreedAdmissionStr = aFee.roundToLong().toString()
            val due = recomputeSuggestedDue(st, selectedFeeHeads, mFee, aFee, studentTx)
            discountStr = "0"
            receivingStr = due.roundToLong().toString()
        }
    }

    val currentArrears = remember(selectedStudent, selectedFeeHeads, agreedMonthlyStr, agreedAdmissionStr, studentTx) {
        recomputeSuggestedDue(
            selectedStudent,
            selectedFeeHeads,
            agreedMonthlyStr.toDoubleOrNull() ?: 0.0,
            agreedAdmissionStr.toDoubleOrNull() ?: 0.0,
            studentTx
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Header + 3-Tab Switcher (Billing | Defaulters | UPI Verification)
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("ERP Billing & ", fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                    Text("Fees", fontSize = 22.sp, fontWeight = FontWeight.Bold,  fontFamily = FontFamily.SansSerif, color = palette.hotPink)
                }
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(
                        "billing" to "Collect",
                        "paid" to "Paid (${state.transactions.size})",
                        "defaulters" to "Defaulters (${state.pendingDuesList.size})",
                        "upi" to "UPI Queue (${state.pendingUpiCount})"
                    ).forEach { (id, lbl) ->
                        val sel = erpViewMode == id
                        Surface(
                            shape = CircleShape,
                            color = if (sel) (if (id == "upi") palette.hotPink else palette.forestBg) else palette.card,
                            border = BorderStroke(1.dp, if (sel) Color.Transparent else palette.border),
                            modifier = Modifier.clip(CircleShape).clickable { erpViewMode = id }
                        ) {
                            Text(
                                lbl,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (sel) Color.White else palette.textSecondary,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                            )
                        }
                    }
                }
            }
        }

        // Top Summary Cards
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Surface(
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(20.dp),
                    color = palette.forestBg,
                    border = BorderStroke(1.dp, palette.forestBorder)
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text("COLLECTED", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFF94A3B8))
                        Spacer(modifier = Modifier.height(4.dp))
                        AnimatedCounterText(
                            targetValue = state.totalCollectedRevenue,
                            prefix = "₹",
                            color = Color(0xFFFFFFFF),
                            fontSize = 19.sp
                        )
                    }
                }
                Surface(
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(20.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border)
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text("PENDING DUES", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                        Spacer(modifier = Modifier.height(4.dp))
                        AnimatedCounterText(
                            targetValue = state.totalPendingDue,
                            prefix = "₹",
                            color = palette.pinkTintText,
                            fontSize = 19.sp
                        )
                    }
                }
            }
        }

        if (erpViewMode == "paid") {
            if (state.transactions.isEmpty()) {
                item {
                    FloatingEmptyState(
                        icon = Icons.Rounded.ReceiptLong,
                        title = "No paid transactions yet",
                        subtitle = "Collected fees and verified UPI receipts appear here."
                    )
                }
            } else {
                items(state.transactions) { tx ->
                    val st = state.students.firstOrNull { it.id == tx.studentId }
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = palette.card,
                        border = BorderStroke(0.8.dp, palette.border),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .clickable(enabled = st != null && onInspectStudent != null) {
                                if (st != null) onInspectStudent?.invoke(st)
                            }
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(st?.name ?: "Student", fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text(
                                    "${st?.studentClass ?: ""} · ${tx.feeType} · ${tx.createdAt.take(10)}",
                                    fontSize = 11.sp,
                                    color = palette.textSecondary
                                )
                            }
                            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(
                                    Formatters.formatInr(tx.effectivePaid.roundToLong()),
                                    fontSize = 14.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.emeraldText,
                                    style = tnumStyle()
                                )
                                if (st != null) {
                                    Row(
                                        modifier = Modifier
                                            .clip(CircleShape)
                                            .background(palette.cardAlt)
                                            .clickable {
                                                val doc = ReceiptDocument(
                                                    invoiceNo = "INV-${tx.id.take(8).uppercase()}",
                                                    date = tx.createdAt.take(10).ifBlank { Formatters.todayDisplay() },
                                                    student = st,
                                                    items = listOf(ReceiptLineItem(tx.feeType, tx.amount, tx.discount, tx.effectivePaid)),
                                                    totalPaid = tx.effectivePaid
                                                )
                                                onToast("Preparing receipt PDF...", false)
                                                scope.launch { onToast(NativePdfEngine.generateAndPrintFeeReceipt(context, state.school, doc), false) }
                                            }
                                            .padding(horizontal = 8.dp, vertical = 3.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                                    ) {
                                        Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(11.dp))
                                        Text("Receipt", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else if (erpViewMode == "upi") {
            if (state.upiPayments.isEmpty()) {
                item {
                    FloatingEmptyState(
                        icon = Icons.Rounded.QrCode2,
                        title = "No UPI payment requests yet.",
                        subtitle = "Configure your School UPI ID in School Profile so students can pay via UPI QR."
                    )
                }
            } else {
                items(state.upiPayments) { req ->
                    val isPending = req.status.equals("Pending", ignoreCase = true)
                    val isApproved = req.status.equals("Approved", ignoreCase = true)
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, if (isPending) palette.hotPink.copy(alpha = 0.45f) else palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(req.studentName.ifBlank { "Student" }, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    Text("${req.studentClass} · ${req.feeType}", fontSize = 11.sp, color = palette.textSecondary)
                                }
                                Text(
                                    Formatters.formatInr(req.amount.roundToLong()),
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontFamily = FontFamily.SansSerif,
                                    color = palette.emeraldText
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                val isDupUtr = state.upiPayments.count {
                                    it.utrNumber.equals(req.utrNumber, ignoreCase = true) && !it.status.equals("Rejected", true)
                                } > 1
                                Column {
                                    Text("UTR: ${req.utrNumber}", fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    if (isDupUtr) {
                                        Text("⚠ Duplicate UTR detected", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.roseText)
                                    }
                                }
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(
                                            when {
                                                isApproved -> palette.emeraldTintBg
                                                isPending -> palette.amberTintBg
                                                else -> palette.roseTintBg
                                            }
                                        )
                                        .padding(horizontal = 9.dp, vertical = 3.dp)
                                ) {
                                    Text(
                                        req.status.uppercase(),
                                        fontSize = 9.5.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = when {
                                            isApproved -> palette.emeraldText
                                            isPending -> palette.amberText
                                            else -> palette.roseText
                                        }
                                    )
                                }
                            }
                            val ssBmp = remember(req.id, req.screenshotData) {
                                if (req.screenshotData.isNotBlank()) UtrOcrHelper.decodeScreenshotBitmap(req.screenshotData) else null
                            }
                            if (isPending && ssBmp != null) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(palette.cardAlt)
                                        .border(1.dp, palette.border, RoundedCornerShape(14.dp))
                                        .clickable { previewScreenshotBmp = "${req.studentName} · UTR ${req.utrNumber}" to ssBmp }
                                        .padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Image(
                                        bitmap = ssBmp.asImageBitmap(),
                                        contentDescription = "Payment Screenshot",
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier
                                            .size(56.dp)
                                            .clip(RoundedCornerShape(10.dp))
                                            .border(1.dp, palette.hotPink.copy(alpha = 0.4f), RoundedCornerShape(10.dp))
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                            Icon(Icons.Rounded.Image, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                                            Text("Payment Screenshot Attached", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                        }
                                        Text("Tap to inspect full screenshot · Auto-deletes after verify", fontSize = 10.sp, color = palette.textMuted)
                                    }
                                }
                            } else if (!isPending) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(palette.cardAlt)
                                        .padding(horizontal = 10.dp, vertical = 4.dp)
                                ) {
                                    Icon(Icons.Rounded.DeleteSweep, null, tint = palette.emeraldText, modifier = Modifier.size(13.dp))
                                    Text(
                                        "Verified · Screenshot auto-deleted ✓",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = palette.textSecondary
                                    )
                                }
                            }
                            if (isPending) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(
                                        onClick = { onApproveUpi(req) },
                                        enabled = !state.isSubmitting,
                                        shape = CircleShape,
                                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF047857)),
                                        modifier = Modifier.weight(1f).height(38.dp)
                                    ) {
                                        Icon(Icons.Rounded.CheckCircle, null, tint = Color.White, modifier = Modifier.size(15.dp))
                                        Spacer(modifier = Modifier.width(5.dp))
                                        Text("Verify & Mark Paid", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                    OutlinedButton(
                                        onClick = { onRejectUpi(req) },
                                        enabled = !state.isSubmitting,
                                        shape = CircleShape,
                                        border = BorderStroke(1.dp, palette.roseText),
                                        modifier = Modifier.height(38.dp)
                                    ) {
                                        Icon(Icons.Rounded.Close, null, tint = palette.roseText, modifier = Modifier.size(15.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("Reject", color = palette.roseText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else if (erpViewMode == "defaulters") {
            if (state.pendingDuesList.isEmpty()) {
                item {
                    FloatingEmptyState(
                        icon = Icons.Rounded.AccountBalanceWallet,
                        title = "All student fees are cleared!"
                    )
                }
            } else {
                items(state.pendingDuesList.sortedByDescending { it.pendingAmount }) { dueItem ->
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = palette.card,
                        border = BorderStroke(0.8.dp, palette.border),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .clickable(enabled = onInspectStudent != null) { onInspectStudent?.invoke(dueItem.student) }
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(dueItem.student.name, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text("${dueItem.student.studentClass} · Roll #${dueItem.student.rollNo} · ${dueItem.feeType}", fontSize = 11.sp, color = palette.textSecondary)
                                Text(
                                    "Due: ${Formatters.formatInr(dueItem.pendingAmount.roundToLong())}",
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = palette.pinkTintText
                                )
                            }
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp), horizontalAlignment = Alignment.End) {
                                Button(
                                    onClick = {
                                        erpViewMode = "billing"
                                        selectedClass = dueItem.student.studentClass
                                        selectedStudentId = dueItem.student.id
                                        selectedFeeHeads = listOf(dueItem.feeType)
                                    },
                                    shape = CircleShape,
                                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                    modifier = Modifier.height(30.dp)
                                ) {
                                    Text("Collect", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                                if (dueItem.student.phone.isNotBlank()) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                        Row(
                                            modifier = Modifier
                                                .clip(CircleShape)
                                                .background(palette.emeraldTintBg)
                                                .clickable {
                                                    val digits = dueItem.student.phone.replace(Regex("[^0-9]"), "")
                                                    val waNum = if (digits.length == 10) "91$digits" else digits
                                                    val upiNote = if (state.school.upiId.isNotBlank()) " You can also pay via UPI ID: ${state.school.upiId}." else ""
                                                    val msg = "Dear Parent, gentle reminder that ${dueItem.feeType} of ${Formatters.formatInr(dueItem.pendingAmount.roundToLong())} is pending for ${dueItem.student.name} (${dueItem.student.studentClass}, Roll #${dueItem.student.rollNo}).$upiNote - ${state.school.schoolName.ifBlank { "i MS School" }}"
                                                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$waNum?text=${URLEncoder.encode(msg, "UTF-8")}")))
                                                }
                                                .padding(horizontal = 8.dp, vertical = 4.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                                        ) {
                                            Icon(Icons.Rounded.Chat, null, tint = palette.emeraldText, modifier = Modifier.size(12.dp))
                                            Text("WA", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.emeraldText)
                                        }
                                        Row(
                                            modifier = Modifier
                                                .clip(CircleShape)
                                                .background(palette.chipBg)
                                                .clickable {
                                                    context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:${dueItem.student.phone}")))
                                                }
                                                .padding(horizontal = 8.dp, vertical = 4.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                                        ) {
                                            Icon(Icons.Rounded.Call, null, tint = palette.textPrimary, modifier = Modifier.size(12.dp))
                                            Text("Call", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else {
            // Step 1: Select Class & Student
            item {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("1. SELECT CLASS", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            state.activeClasses.forEach { cls ->
                                val active = Formatters.isSameClass(selectedClass, cls)
                                Surface(
                                    shape = CircleShape,
                                    color = if (active) palette.forestBg else palette.cardAlt,
                                    border = BorderStroke(1.dp, if (active) palette.forestBg else palette.border),
                                    modifier = Modifier.clip(CircleShape).clickable {
                                        selectedClass = cls
                                        selectedStudentId = null
                                    }
                                ) {
                                    Text(cls, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (active) Color(0xFFF6F6F3) else palette.textSecondary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                                }
                            }
                        }

                        Text("2. SELECT STUDENT", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                        if (classStudents.isEmpty()) {
                            Text("Select a class with active students.", fontSize = 12.sp, color = palette.textMuted)
                        } else {
                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                classStudents.forEach { st ->
                                    val active = selectedStudentId == st.id
                                    Surface(
                                        shape = CircleShape,
                                        color = if (active) palette.hotPink else palette.chipBg,
                                        modifier = Modifier.clip(CircleShape).clickable {
                                            selectedStudentId = st.id
                                            selectedFeeHeads = listOf("Tuition Fee")
                                        }
                                    ) {
                                        Text(
                                            "#${st.rollNo} ${st.name}",
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = if (active) Color.White else palette.textPrimary,
                                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (selectedStudent != null) {
                // 12-Month Status Tracker & Admission Pill
                item {
                    val mFee = agreedMonthlyStr.toDoubleOrNull() ?: 0.0
                    val aFee = agreedAdmissionStr.toDoubleOrNull() ?: 0.0
                    val admSettled = studentTx.filter { it.feeType == "Admission Fee" }.sumOf { it.effectiveSettled }
                    val admDue = max(0.0, aFee - admSettled)
                    val admPaid = aFee > 0.0 && admDue <= 0.0
                    val badges = state.computeMonthBadgesForStudent(
                        selectedStudent.copy(agreedMonthlyFee = mFee, agreedAdmissionFee = aFee),
                        studentTx
                    )

                    Surface(
                        shape = RoundedCornerShape(22.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    "Fee Tracker (${selectedClassCfg?.academicYear ?: "2026"})",
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.SansSerif,
                                    color = palette.textPrimary
                                )
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(if (admPaid) palette.emeraldTintBg else palette.pinkTintBg)
                                        .padding(horizontal = 10.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        if (admPaid) "Adm: PAID" else "Adm Due: ${Formatters.formatInr(admDue.roundToLong())}",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (admPaid) palette.emeraldText else palette.pinkTintText
                                    )
                                }
                            }

                            badges.chunked(4).forEach { rowItems ->
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    rowItems.forEach { b ->
                                        val (bg, fg) = when (b.kind) {
                                            MonthBadgeKind.PAID -> palette.emeraldTintBg to palette.emeraldText
                                            MonthBadgeKind.PARTIAL -> palette.amberTintBg to palette.amberText
                                            MonthBadgeKind.DUE -> palette.pinkTintBg to palette.pinkTintText
                                            MonthBadgeKind.UPCOMING -> palette.cardAlt to palette.textSecondary
                                            MonthBadgeKind.NA -> palette.chipBg to palette.textMuted
                                        }
                                        Column(
                                            modifier = Modifier
                                                .weight(1f)
                                                .clip(RoundedCornerShape(12.dp))
                                                .background(bg)
                                                .border(1.dp, fg.copy(alpha = 0.25f), RoundedCornerShape(12.dp))
                                                .padding(vertical = 8.dp, horizontal = 3.dp),
                                            horizontalAlignment = Alignment.CenterHorizontally
                                        ) {
                                            Text(b.shortMonth, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = fg)
                                            Text(b.label, fontSize = 9.5.sp, fontWeight = FontWeight.ExtraBold, color = fg)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Collect Payment Card
                item {
                    Surface(
                        shape = RoundedCornerShape(22.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text("Collect Payment", fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)

                            // Fee Heads Multi-Select with Live PAID / DUE Status per Category
                            val mVal = agreedMonthlyStr.toDoubleOrNull() ?: 0.0
                            val aVal = agreedAdmissionStr.toDoubleOrNull() ?: 0.0
                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Formatters.FEE_HEADS.forEach { head ->
                                    val expectedHead = Formatters.expectedFeeForHead(head, selectedClassCfg, mVal, aVal)
                                    val settledHead = studentTx.filter { it.feeType.equals(head, ignoreCase = true) }.sumOf { it.effectiveSettled }
                                    val dueHead = max(0.0, expectedHead - settledHead)
                                    val isHeadPaid = (expectedHead > 0.0 && dueHead <= 0.0) || (settledHead > 0.0 && dueHead <= 0.0)
                                    val sel = selectedFeeHeads.contains(head)

                                    val bg = when {
                                        sel -> palette.forestBg
                                        isHeadPaid -> palette.emeraldTintBg
                                        else -> palette.cardAlt
                                    }
                                    val fg = when {
                                        sel -> Color(0xFFF6F6F3)
                                        isHeadPaid -> palette.emeraldText
                                        else -> palette.textSecondary
                                    }
                                    val bdr = when {
                                        sel -> palette.forestBg
                                        isHeadPaid -> palette.emeraldText.copy(alpha = 0.45f)
                                        else -> palette.border
                                    }
                                    val chipText = when {
                                        isHeadPaid -> "$head · ✓ Paid"
                                        dueHead > 0.0 -> "$head · Due ₹${dueHead.roundToLong()}"
                                        else -> head
                                    }

                                    Surface(
                                        shape = CircleShape,
                                        color = bg,
                                        border = BorderStroke(1.dp, bdr),
                                        modifier = Modifier.clip(CircleShape).clickable {
                                            val next = if (sel) selectedFeeHeads - head else selectedFeeHeads + head
                                            selectedFeeHeads = if (next.isEmpty()) listOf(head) else next
                                            val due = recomputeSuggestedDue(
                                                selectedStudent,
                                                selectedFeeHeads,
                                                agreedMonthlyStr.toDoubleOrNull() ?: 0.0,
                                                agreedAdmissionStr.toDoubleOrNull() ?: 0.0,
                                                studentTx
                                            )
                                            discountStr = "0"
                                            receivingStr = due.roundToLong().toString()
                                        }
                                    ) {
                                        Text(chipText, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = fg, modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp))
                                    }
                                }
                            }

                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(palette.cardAlt)
                                    .border(1.dp, palette.border, RoundedCornerShape(14.dp))
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text("SELECTED ARREARS", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                                    Text(
                                        Formatters.formatInr(currentArrears.roundToLong()),
                                        fontSize = 20.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontFamily = FontFamily.SansSerif,
                                        color = palette.pinkTintText
                                    )
                                }
                                OutlinedTextField(
                                    value = discountStr,
                                    onValueChange = { v ->
                                        discountStr = v
                                        val d = v.toDoubleOrNull() ?: 0.0
                                        receivingStr = max(0.0, currentArrears - d).roundToLong().toString()
                                    },
                                    label = { Text("Discount ₹", fontSize = 11.sp) },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    singleLine = true,
                                    modifier = Modifier.width(120.dp)
                                )
                            }

                            OutlinedTextField(
                                value = receivingStr,
                                onValueChange = { receivingStr = it },
                                label = { Text("Amount Receiving Now (₹)") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )

                            Button(
                                onClick = {
                                    onCollectPayment(
                                        selectedStudent,
                                        selectedFeeHeads,
                                        agreedMonthlyStr.toDoubleOrNull() ?: 0.0,
                                        agreedAdmissionStr.toDoubleOrNull() ?: 0.0,
                                        receivingStr.toDoubleOrNull() ?: 0.0,
                                        discountStr.toDoubleOrNull() ?: 0.0
                                    ) { receipt ->
                                        scope.launch {
                                            val msg = NativePdfEngine.generateAndPrintFeeReceipt(context, state.school, receipt)
                                            onToast(msg, false)
                                        }
                                    }
                                },
                                enabled = !state.isSubmitting,
                                shape = CircleShape,
                                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                                modifier = Modifier.fillMaxWidth().height(48.dp)
                            ) {
                                Icon(Icons.Rounded.Print, null, tint = Color.White, modifier = Modifier.size(17.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    if (state.isSubmitting) "Processing..." else "Collect & Print Receipt PDF",
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp
                                )
                            }
                        }
                    }
                }

                // Custom Fee Override Card
                item {
                    Surface(
                        shape = RoundedCornerShape(22.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Icon(Icons.Rounded.Settings, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                                Text("Custom Student Fee Override", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                OutlinedTextField(
                                    value = agreedMonthlyStr,
                                    onValueChange = { agreedMonthlyStr = it },
                                    label = { Text("Monthly ₹", fontSize = 11.sp) },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                                OutlinedTextField(
                                    value = agreedAdmissionStr,
                                    onValueChange = { agreedAdmissionStr = it },
                                    label = { Text("Admission ₹", fontSize = 11.sp) },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            OutlinedButton(
                                onClick = {
                                    onSaveFeeOverride(
                                        selectedStudent.id,
                                        agreedMonthlyStr.toDoubleOrNull() ?: 0.0,
                                        agreedAdmissionStr.toDoubleOrNull() ?: 0.0
                                    )
                                },
                                shape = CircleShape,
                                border = BorderStroke(1.2.dp, palette.textPrimary),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Rounded.Save, null, tint = palette.textPrimary, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Save Student Fee Profile", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            }
                        }
                    }
                }

                // Transaction History Card
                item {
                    Surface(
                        shape = RoundedCornerShape(22.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text("Transaction History (${studentTx.size})", fontSize = 15.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                            if (studentTx.isEmpty()) {
                                Text("No transactions recorded yet.", fontSize = 12.sp, color = palette.textMuted)
                            } else {
                                studentTx.forEach { tx ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(14.dp))
                                            .background(palette.cardAlt)
                                            .padding(12.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(tx.feeType, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                            Text(
                                                "Date: ${tx.createdAt.take(10)} · Paid: ${Formatters.formatInr(tx.effectivePaid.roundToLong())}",
                                                fontSize = 11.sp,
                                                color = palette.emeraldText,
                                                fontWeight = FontWeight.SemiBold
                                            )
                                            if (tx.pendingAmount > 0.0) {
                                                Text(
                                                    "Balance: ${Formatters.formatInr(tx.pendingAmount.roundToLong())}",
                                                    fontSize = 10.sp,
                                                    color = palette.pinkTintText
                                                )
                                            }
                                        }
                                        Box(
                                            modifier = Modifier
                                                .size(34.dp)
                                                .clip(CircleShape)
                                                .background(palette.forestBg)
                                                .clickable {
                                                    val doc = ReceiptDocument(
                                                        invoiceNo = "INV-${tx.id.take(8).uppercase()}",
                                                        date = tx.createdAt.take(10).ifBlank { Formatters.todayDisplay() },
                                                        student = selectedStudent,
                                                        items = listOf(ReceiptLineItem(tx.feeType, tx.amount, tx.discount, tx.effectivePaid)),
                                                        totalPaid = tx.effectivePaid
                                                    )
                                                    onToast("Preparing receipt PDF...", false)
                                                    scope.launch {
                                                        val msg = NativePdfEngine.generateAndPrintFeeReceipt(context, state.school, doc)
                                                        onToast(msg, false)
                                                    }
                                                },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Rounded.Print, "Print Receipt", tint = Color(0xFFF6F6F3), modifier = Modifier.size(16.dp))
                                        }
                                        Box(
                                            modifier = Modifier
                                                .size(34.dp)
                                                .clip(CircleShape)
                                                .background(palette.chipBg)
                                                .clickable { editingTx = tx },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Rounded.Edit, "Edit Payment", tint = palette.textPrimary, modifier = Modifier.size(16.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(10.dp)) }
    }

    editingTx?.let { tx ->
        EditTransactionDialog(
            tx = tx,
            isSubmitting = state.isSubmitting,
            onDismiss = { editingTx = null },
            onSave = { updated ->
                onUpdateTx(updated) { editingTx = null }
            }
        )
    }

    previewScreenshotBmp?.let { (caption, bmp) ->
        AlertDialog(
            onDismissRequest = { previewScreenshotBmp = null },
            containerColor = palette.card,
            title = {
                Text(
                    text = caption,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = palette.textPrimary
                )
            },
            text = {
                Image(
                    bitmap = bmp.asImageBitmap(),
                    contentDescription = "Full Payment Screenshot",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(380.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color.Black)
                )
            },
            confirmButton = {
                Button(
                    onClick = { previewScreenshotBmp = null },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) {
                    Text("Close", color = Color.White, fontWeight = FontWeight.Bold)
                }
            }
        )
    }
}

@Composable
private fun EditTransactionDialog(
    tx: ErpTransaction,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSave: (ErpTransaction) -> Unit
) {
    val palette = LocalImsPalette.current
    var amountStr by remember { mutableStateOf(tx.amount.roundToLong().toString()) }
    var discountStr by remember { mutableStateOf(tx.discount.roundToLong().toString()) }
    var paidStr by remember { mutableStateOf(tx.effectivePaid.roundToLong().toString()) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = { Text("Edit Payment (${tx.feeType})", fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(value = amountStr, onValueChange = { amountStr = it }, label = { Text("Payable Amount (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
                OutlinedTextField(value = discountStr, onValueChange = { discountStr = it }, label = { Text("Discount (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
                OutlinedTextField(value = paidStr, onValueChange = { paidStr = it }, label = { Text("Paid Amount (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(
                        tx.copy(
                            amount = amountStr.toDoubleOrNull() ?: tx.amount,
                            discount = discountStr.toDoubleOrNull() ?: tx.discount,
                            paidAmount = paidStr.toDoubleOrNull() ?: tx.effectivePaid
                        )
                    )
                },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) {
                Text(if (isSubmitting) "Updating..." else "Update Payment", color = Color.White, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) }
        }
    )
}
