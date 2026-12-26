package com.saifurx.ims.ui.screens

import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.CloudUpload
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.MonthBadgeKind
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.ocr.UtrOcrHelper
import com.saifurx.ims.pdf.BarcodeHelper
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.AnimatedCounterText
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.PersonAvatar
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.components.SectionHelpCard
import com.saifurx.ims.ui.components.SlidingThemeToggle
import com.saifurx.ims.ui.components.StaggeredEntrance
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlinx.coroutines.launch
import java.net.URLEncoder
import kotlin.math.roundToInt
import kotlin.math.roundToLong

@Composable
fun StudentPortalScreen(
    state: AppUiState,
    onSetTheme: (ThemePreference) -> Unit,
    onToggleBiometricLock: (Boolean) -> Unit,
    onRefresh: () -> Unit,
    onSubmitUpiPayment: (String, Double, String, String, () -> Unit) -> Unit,
    onChangeStudentPassword: (String, () -> Unit) -> Unit = { _, done -> done() },
    onToast: (String, Boolean) -> Unit,
    onLogout: () -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val student = state.session?.student ?: return
    val cfg = state.findClassConfig(student.studentClass)
    val totalPaid = state.studentPortal.transactions.sumOf { it.effectivePaid }.roundToLong()

    val categoryStatuses = remember(student, cfg, state.studentPortal.transactions, state.studentPortal.upiPayments) {
        Formatters.computeFeeCategoryStatuses(
            student = student,
            config = cfg,
            transactions = state.studentPortal.transactions,
            upiRequests = state.studentPortal.upiPayments
        )
    }
    val unpaidCategories = remember(categoryStatuses) {
        categoryStatuses.filter { !it.isPaid }
    }
    val totalDue = remember(categoryStatuses) {
        categoryStatuses.sumOf { it.due }.roundToLong()
    }

    val totalDays = state.studentPortal.attendance.size
    val presentDays = state.studentPortal.attendance.count { it.status == "Present" || it.status == "Late" }
    val attPct = if (totalDays > 0) ((presentDays.toDouble() / totalDays.toDouble()) * 100.0).roundToInt() else 100

    val myNotices = state.notices.filter {
        it.targetClass.equals("All", ignoreCase = true) || Formatters.isSameClass(it.targetClass, student.studentClass)
    }
    val monthBadges = state.computeStudentMonthBadges(student)

    // UPI Verification & Screenshot OCR states
    var selectedFeeType by remember { mutableStateOf(unpaidCategories.firstOrNull()?.feeType ?: "Tuition Fee") }
    var payAmountStr by remember { mutableStateOf("") }
    var utrInput by remember { mutableStateOf("") }
    var screenshotData by remember { mutableStateOf("") }
    var screenshotPreview by remember { mutableStateOf<Bitmap?>(null) }
    var isScanningOcr by remember { mutableStateOf(false) }
    var ocrAutoDetected by remember { mutableStateOf(false) }

    LaunchedEffect(unpaidCategories, selectedFeeType) {
        val current = unpaidCategories.firstOrNull { it.feeType.equals(selectedFeeType, ignoreCase = true) }
        val activeCat = current ?: unpaidCategories.firstOrNull()
        if (activeCat != null && current == null) {
            selectedFeeType = activeCat.feeType
            val suggested = activeCat.due.roundToLong()
            if (suggested > 0L) payAmountStr = suggested.toString()
        } else if (payAmountStr.isBlank() && activeCat != null) {
            val suggested = activeCat.due.roundToLong()
            if (suggested > 0L) payAmountStr = suggested.toString()
        }
    }

    val screenshotPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            isScanningOcr = true
            ocrAutoDetected = false
            scope.launch {
                try {
                    val result = UtrOcrHelper.scanAndCompressScreenshot(context, uri)
                    screenshotData = result.compressedBase64DataUrl.orEmpty()
                    screenshotPreview = result.previewBitmap
                    if (!result.extractedUtr.isNullOrBlank()) {
                        utrInput = result.extractedUtr
                        ocrAutoDetected = true
                        onToast("UTR auto-detected from screenshot: ${result.extractedUtr}", false)
                    } else {
                        onToast("Screenshot attached! UTR not clearly visible — please type UTR manually.", false)
                    }
                } catch (_: Exception) {
                    onToast("Could not scan screenshot. Please try another image.", true)
                } finally {
                    isScanningOcr = false
                }
            }
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.canvas)
            .statusBarsPadding()
            .navigationBarsPadding(),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Top Utility Bar
        item {
            StaggeredEntrance(index = 0) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = onRefresh) {
                            if (state.isLoading) {
                                CircularProgressIndicator(color = palette.hotPink, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
                            } else {
                                Icon(Icons.Rounded.Refresh, "Refresh", tint = palette.textPrimary)
                            }
                        }
                        IconButton(onClick = { onToggleBiometricLock(!state.biometricLockEnabled) }) {
                            Icon(
                                Icons.Rounded.Fingerprint,
                                contentDescription = "Toggle Fingerprint Lock",
                                tint = if (state.biometricLockEnabled) palette.hotPink else palette.textMuted
                            )
                        }
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        SlidingThemeToggle(isDark = palette.isDark, onSelect = onSetTheme)
                        OutlinedButton(
                            onClick = onLogout,
                            shape = CircleShape,
                            border = BorderStroke(1.2.dp, palette.textPrimary),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                            modifier = Modifier.height(34.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.Logout, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Logout", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        }
                    }
                }
            }
        }

        // School Header Card
        item {
            StaggeredEntrance(index = 1) {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 44.dp, cornerRadius = 14.dp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = state.school.schoolName.ifBlank { "i MS Student Portal" },
                                fontSize = 16.sp,
                                fontWeight = FontWeight.ExtraBold,
                                fontFamily = FontFamily.SansSerif,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = state.school.address.ifBlank { "Official Student Portal" },
                                fontSize = 11.sp,
                                color = palette.textSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }

        // Help Guide Card
        item {
            SectionHelpCard("student_portal")
        }

        // Student Identity Card
        item {
            StaggeredEntrance(index = 2) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.forestBg,
                    border = BorderStroke(1.dp, Color(0xFF2DD4BF).copy(alpha = 0.25f)),
                    shadowElevation = if (palette.isDark) 0.dp else 6.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(
                                androidx.compose.ui.graphics.Brush.linearGradient(
                                    colors = listOf(palette.forestBg, palette.forestBgEnd)
                                )
                            )
                    ) {
                        Row(
                            modifier = Modifier.padding(18.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            PersonAvatar(photoUrl = student.photoUrl, size = 62.dp, borderColor = Color(0xFF5EEAD4))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = student.name,
                                    fontSize = 18.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    letterSpacing = (-0.2).sp,
                                    fontFamily = FontFamily.SansSerif,
                                    color = Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${student.studentClass} · Roll #${student.rollNo}",
                                    fontSize = 12.sp,
                                    color = Color(0xFFCCFBF1).copy(alpha = 0.85f)
                                )
                                Spacer(modifier = Modifier.height(7.dp))
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(palette.hotPink)
                                        .border(0.8.dp, Color(0xFF5EEAD4).copy(alpha = 0.45f), CircleShape)
                                        .padding(horizontal = 10.dp, vertical = 3.dp)
                                ) {
                                    Text(
                                        text = "ID: ${student.uniqueId}",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Monospace,
                                        color = Color.White
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // 3 Student KPI Cards
        item {
            StaggeredEntrance(index = 3) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    StudentMiniKpi(
                        title = "ATTENDANCE",
                        subtitle = "$presentDays / $totalDays days",
                        modifier = Modifier.weight(1f)
                    ) {
                        AnimatedCounterText(
                            targetValue = attPct.toLong(),
                            suffix = "%",
                            formatIndian = false,
                            color = if (attPct >= 75) palette.textPrimary else palette.pinkTintText,
                            fontSize = 20.sp
                        )
                    }
                    StudentMiniKpi(
                        title = "FEES PAID",
                        subtitle = "${state.studentPortal.transactions.size} receipts",
                        modifier = Modifier.weight(1f)
                    ) {
                        AnimatedCounterText(
                            targetValue = totalPaid,
                            prefix = "₹",
                            color = palette.emeraldText,
                            fontSize = 17.sp
                        )
                    }
                    StudentMiniKpi(
                        title = "TOTAL DUE",
                        subtitle = if (totalDue == 0L) "All Paid ✓" else "Pending",
                        modifier = Modifier.weight(1f)
                    ) {
                        AnimatedCounterText(
                            targetValue = totalDue,
                            prefix = "₹",
                            color = if (totalDue == 0L) palette.emeraldText else palette.pinkTintText,
                            fontSize = 17.sp
                        )
                    }
                }
            }
        }

        // Category-wise Fee Status Card (Paid categories NEVER show Due!)
        if (categoryStatuses.isNotEmpty()) {
            item {
                StaggeredEntrance(index = 4) {
                    Surface(
                        shape = RoundedCornerShape(24.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(Icons.Rounded.ReceiptLong, null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                                Text(
                                    text = "Fee Category Status",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.SansSerif,
                                    color = palette.textPrimary
                                )
                            }
                            categoryStatuses.forEach { cat ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (cat.isPaid) palette.emeraldTintBg else palette.cardAlt)
                                        .border(
                                            1.dp,
                                            if (cat.isPaid) palette.emeraldText.copy(alpha = 0.35f) else palette.border,
                                            RoundedCornerShape(14.dp)
                                        )
                                        .padding(horizontal = 12.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = cat.feeType,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = palette.textPrimary
                                        )
                                        Text(
                                            text = if (cat.isPaid) {
                                                "Paid: ${Formatters.formatInr(cat.settled.roundToLong())} · No Due"
                                            } else {
                                                "Paid: ${Formatters.formatInr(cat.settled.roundToLong())} / ${Formatters.formatInr(cat.expected.roundToLong())}"
                                            },
                                            fontSize = 10.5.sp,
                                            color = if (cat.isPaid) palette.emeraldText else palette.textSecondary
                                        )
                                    }
                                    when {
                                        cat.isPaid -> {
                                            Row(
                                                modifier = Modifier
                                                    .clip(CircleShape)
                                                    .background(Color(0xFF059669))
                                                    .padding(horizontal = 10.dp, vertical = 4.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                                            ) {
                                                Icon(Icons.Rounded.CheckCircle, null, tint = Color.White, modifier = Modifier.size(12.dp))
                                                Text("PAID", fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                                            }
                                        }
                                        cat.isPendingVerification -> {
                                            Box(
                                                modifier = Modifier
                                                    .clip(CircleShape)
                                                    .background(palette.amberTintBg)
                                                    .border(1.dp, palette.amberText.copy(alpha = 0.4f), CircleShape)
                                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                                            ) {
                                                Text("VERIFYING", fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = palette.amberText)
                                            }
                                        }
                                        else -> {
                                            Box(
                                                modifier = Modifier
                                                    .clip(CircleShape)
                                                    .background(palette.pinkTintBg)
                                                    .clickable {
                                                        selectedFeeType = cat.feeType
                                                        payAmountStr = cat.due.roundToLong().toString()
                                                    }
                                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                                            ) {
                                                Text(
                                                    "DUE ${Formatters.formatInr(cat.due.roundToLong())}",
                                                    fontSize = 10.sp,
                                                    fontWeight = FontWeight.ExtraBold,
                                                    color = palette.pinkTintText
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // UPI QR Payment & Screenshot OCR Verification Card
        if (state.school.upiId.isNotBlank()) {
            item {
                val activeCatStatus = categoryStatuses.firstOrNull { it.feeType.equals(selectedFeeType, ignoreCase = true) }
                val allFeesPaid = unpaidCategories.isEmpty()
                val payAmt = payAmountStr.toDoubleOrNull() ?: 0.0
                val upiUri = remember(state.school.upiId, state.school.schoolName, payAmt, student.uniqueId, selectedFeeType) {
                    val pa = URLEncoder.encode(state.school.upiId.trim(), "UTF-8")
                    val pn = URLEncoder.encode(state.school.schoolName.ifBlank { "i MS School" }, "UTF-8")
                    val tn = URLEncoder.encode("${selectedFeeType.take(12)}_${student.uniqueId}", "UTF-8")
                    val am = if (payAmt > 0.0) "&am=${payAmt.roundToLong()}" else ""
                    "upi://pay?pa=$pa&pn=$pn$am&cu=INR&tn=$tn"
                }
                val upiQrBmp = remember(upiUri) { BarcodeHelper.generateQrBitmap(upiUri, 260) }

                StaggeredEntrance(index = 4) {
                    Surface(
                        shape = RoundedCornerShape(24.dp),
                        color = palette.card,
                        border = BorderStroke(1.2.dp, if (allFeesPaid) palette.emeraldText.copy(alpha = 0.5f) else palette.hotPink.copy(alpha = 0.45f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(Icons.Rounded.QrCode2, null, tint = palette.hotPink, modifier = Modifier.size(19.dp))
                                Text(
                                    "UPI Fee Payment & Verification",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.SansSerif,
                                    color = palette.textPrimary
                                )
                            }

                            if (allFeesPaid) {
                                Surface(
                                    shape = RoundedCornerShape(16.dp),
                                    color = palette.emeraldTintBg,
                                    border = BorderStroke(1.dp, palette.emeraldText.copy(alpha = 0.4f)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(14.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        Icon(Icons.Rounded.CheckCircle, null, tint = palette.emeraldText, modifier = Modifier.size(26.dp))
                                        Column {
                                            Text("All Fees Paid!", fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, color = palette.emeraldText)
                                            Text("No pending dues in any fee category.", fontSize = 11.5.sp, color = palette.textSecondary)
                                        }
                                    }
                                }
                            } else {
                                // Select Fee Category Chips (Paid categories locked with ✓ Paid)
                                Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text(
                                        "SELECT FEE CATEGORY TO PAY",
                                        fontSize = 9.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.textSecondary
                                    )
                                    Row(
                                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        categoryStatuses.forEach { cat ->
                                            val isSelected = selectedFeeType.equals(cat.feeType, ignoreCase = true) && !cat.isPaid
                                            val chipBg = when {
                                                cat.isPaid -> palette.emeraldTintBg
                                                isSelected -> palette.hotPink
                                                cat.isPendingVerification -> palette.amberTintBg
                                                else -> palette.chipBg
                                            }
                                            val chipFg = when {
                                                cat.isPaid -> palette.emeraldText
                                                isSelected -> Color.White
                                                cat.isPendingVerification -> palette.amberText
                                                else -> palette.textPrimary
                                            }
                                            Surface(
                                                shape = CircleShape,
                                                color = chipBg,
                                                border = BorderStroke(1.dp, if (isSelected) palette.hotPink else palette.border),
                                                modifier = Modifier
                                                    .clip(CircleShape)
                                                    .clickable(enabled = !cat.isPaid) {
                                                        selectedFeeType = cat.feeType
                                                        payAmountStr = cat.due.roundToLong().coerceAtLeast(1L).toString()
                                                    }
                                            ) {
                                                Text(
                                                    text = when {
                                                        cat.isPaid -> "${cat.feeType} ✓ Paid"
                                                        cat.isPendingVerification -> "${cat.feeType} (Verifying)"
                                                        else -> "${cat.feeType} · ₹${cat.due.roundToLong()}"
                                                    },
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    color = chipFg,
                                                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp)
                                                )
                                            }
                                        }
                                    }
                                }

                                if (activeCatStatus?.isPendingVerification == true) {
                                    Surface(
                                        shape = RoundedCornerShape(14.dp),
                                        color = palette.amberTintBg,
                                        border = BorderStroke(1.dp, palette.amberText.copy(alpha = 0.4f)),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Text(
                                            text = "Your $selectedFeeType payment screenshot & UTR are submitted and awaiting Admin verification.",
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = palette.amberText,
                                            modifier = Modifier.padding(12.dp)
                                        )
                                    }
                                } else {
                                    Text(
                                        "UPI ID: ${state.school.upiId}",
                                        fontSize = 11.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.textSecondary
                                    )

                                    if (upiQrBmp != null) {
                                        Box(
                                            modifier = Modifier
                                                .size(160.dp)
                                                .clip(RoundedCornerShape(16.dp))
                                                .background(Color.White)
                                                .border(1.dp, palette.border, RoundedCornerShape(16.dp))
                                                .padding(8.dp)
                                        ) {
                                            Image(
                                                bitmap = upiQrBmp.asImageBitmap(),
                                                contentDescription = "UPI QR",
                                                contentScale = ContentScale.Fit,
                                                modifier = Modifier.fillMaxSize()
                                            )
                                        }
                                    }

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        OutlinedTextField(
                                            value = payAmountStr,
                                            onValueChange = { payAmountStr = it },
                                            label = { Text("Amount (₹)") },
                                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                            singleLine = true,
                                            modifier = Modifier.weight(1f)
                                        )
                                        Button(
                                            onClick = {
                                                runCatching {
                                                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(upiUri)))
                                                }.onFailure {
                                                    onToast("No UPI app found. Scan the QR code above.", true)
                                                }
                                            },
                                            shape = CircleShape,
                                            colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                                            modifier = Modifier.height(50.dp)
                                        ) {
                                            Text("Pay via App", color = Color(0xFFF6F6F3), fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }

                                    // Screenshot Upload + Automatic OCR UTR Detection Box
                                    Surface(
                                        shape = RoundedCornerShape(16.dp),
                                        color = palette.cardAlt,
                                        border = BorderStroke(1.dp, palette.hotPink.copy(alpha = 0.35f)),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(12.dp),
                                            verticalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                                ) {
                                                    Icon(Icons.Rounded.AutoAwesome, null, tint = palette.hotPink, modifier = Modifier.size(15.dp))
                                                    Text(
                                                        "Payment Screenshot (Auto-UTR)",
                                                        fontSize = 12.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = palette.textPrimary
                                                    )
                                                }
                                                if (screenshotPreview != null) {
                                                    IconButton(
                                                        onClick = {
                                                            screenshotPreview = null
                                                            screenshotData = ""
                                                            ocrAutoDetected = false
                                                        },
                                                        modifier = Modifier.size(26.dp)
                                                    ) {
                                                        Icon(Icons.Rounded.Close, "Remove", tint = palette.roseText, modifier = Modifier.size(16.dp))
                                                    }
                                                }
                                            }

                                            OutlinedButton(
                                                onClick = { screenshotPicker.launch("image/*") },
                                                enabled = !isScanningOcr,
                                                shape = RoundedCornerShape(14.dp),
                                                border = BorderStroke(1.2.dp, palette.hotPink),
                                                modifier = Modifier.fillMaxWidth().height(44.dp)
                                            ) {
                                                if (isScanningOcr) {
                                                    CircularProgressIndicator(color = palette.hotPink, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                                                    Spacer(modifier = Modifier.width(8.dp))
                                                    Text("Reading UTR from Screenshot...", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.hotPink)
                                                } else {
                                                    Icon(Icons.Rounded.CloudUpload, null, tint = palette.hotPink, modifier = Modifier.size(17.dp))
                                                    Spacer(modifier = Modifier.width(6.dp))
                                                    Text(
                                                        if (screenshotPreview == null) "Upload Payment Screenshot" else "Change Screenshot",
                                                        fontSize = 12.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = palette.hotPink
                                                    )
                                                }
                                            }

                                            screenshotPreview?.let { bmp ->
                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                                ) {
                                                    Image(
                                                        bitmap = bmp.asImageBitmap(),
                                                        contentDescription = "Payment Screenshot",
                                                        contentScale = ContentScale.Crop,
                                                        modifier = Modifier
                                                            .size(58.dp)
                                                            .clip(RoundedCornerShape(10.dp))
                                                            .border(1.dp, palette.border, RoundedCornerShape(10.dp))
                                                    )
                                                    Column(modifier = Modifier.weight(1f)) {
                                                        Text(
                                                            text = if (ocrAutoDetected) "UTR Auto-Detected ✓" else "Screenshot Attached",
                                                            fontSize = 11.5.sp,
                                                            fontWeight = FontWeight.Bold,
                                                            color = if (ocrAutoDetected) palette.emeraldText else palette.textPrimary
                                                        )
                                                        Text(
                                                            text = "Screenshot auto-deletes right after Admin verifies.",
                                                            fontSize = 10.sp,
                                                            color = palette.textMuted
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }

                                    OutlinedTextField(
                                        value = utrInput,
                                        onValueChange = { utrInput = it },
                                        label = { Text("12-Digit UTR / Ref No (Auto-filled from Screenshot) *") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )

                                    Button(
                                        onClick = {
                                            onSubmitUpiPayment(selectedFeeType, payAmt, utrInput, screenshotData) {
                                                utrInput = ""
                                                screenshotData = ""
                                                screenshotPreview = null
                                                ocrAutoDetected = false
                                            }
                                        },
                                        enabled = !state.isSubmitting && !isScanningOcr,
                                        shape = CircleShape,
                                        colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                                        modifier = Modifier.fillMaxWidth().height(46.dp)
                                    ) {
                                        Text(
                                            if (state.isSubmitting) "Submitting..." else "Submit $selectedFeeType for Verification",
                                            color = Color.White,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 12.5.sp
                                        )
                                    }
                                }
                            }

                            if (state.studentPortal.upiPayments.isNotEmpty()) {
                                HorizontalDivider(color = palette.border)
                                Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text("RECENT VERIFICATIONS", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = palette.textMuted)
                                    state.studentPortal.upiPayments.take(4).forEach { upi ->
                                        val isDone = upi.status.equals("Approved", true) || upi.status.equals("Rejected", true)
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(12.dp))
                                                .background(palette.cardAlt)
                                                .padding(horizontal = 10.dp, vertical = 8.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    "${upi.feeType} · ₹${upi.amount.roundToLong()}",
                                                    fontSize = 11.5.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    color = palette.textPrimary
                                                )
                                                Text(
                                                    "UTR: ${upi.utrNumber}" + if (isDone) " · Screenshot deleted ✓" else "",
                                                    fontSize = 10.sp,
                                                    fontFamily = FontFamily.Monospace,
                                                    color = palette.textMuted
                                                )
                                            }
                                            Text(
                                                text = if (upi.status.equals("Approved", true)) "PAID ✓" else upi.status.uppercase(),
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = when {
                                                    upi.status.equals("Approved", true) -> palette.emeraldText
                                                    upi.status.equals("Rejected", true) -> palette.roseText
                                                    else -> palette.amberText
                                                }
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 12-Month Tuition Fee Status Grid
        item {
            StaggeredEntrance(index = 5) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.CalendarToday, null, tint = palette.hotPink, modifier = Modifier.size(17.dp))
                            Text(
                                text = "Month-wise Tuition Status",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.SansSerif,
                                color = palette.textPrimary
                            )
                        }
                        Spacer(modifier = Modifier.height(14.dp))
                        monthBadges.chunked(4).forEach { rowItems ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 8.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                rowItems.forEach { badge ->
                                    val (bg, fg) = when (badge.kind) {
                                        MonthBadgeKind.PAID -> palette.emeraldTintBg to palette.emeraldText
                                        MonthBadgeKind.PARTIAL -> palette.amberTintBg to palette.amberText
                                        MonthBadgeKind.DUE -> palette.pinkTintBg to palette.pinkTintText
                                        MonthBadgeKind.UPCOMING -> palette.cardAlt to palette.textSecondary
                                        MonthBadgeKind.NA -> palette.chipBg to palette.textMuted
                                    }
                                    Column(
                                        modifier = Modifier
                                            .weight(1f)
                                            .clip(RoundedCornerShape(14.dp))
                                            .background(bg)
                                            .border(1.dp, fg.copy(alpha = 0.28f), RoundedCornerShape(14.dp))
                                            .padding(vertical = 10.dp, horizontal = 4.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Text(badge.shortMonth, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = fg)
                                        Spacer(modifier = Modifier.height(3.dp))
                                        Text(badge.label, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = fg)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Student Notice Board
        item {
            StaggeredEntrance(index = 6) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.Notifications, null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                            Text(
                                text = "Official Notice Board",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.SansSerif,
                                color = palette.textPrimary
                            )
                        }
                        if (myNotices.isEmpty()) {
                            FloatingEmptyState(
                                icon = Icons.Rounded.Notifications,
                                title = "No notices published yet."
                            )
                        } else {
                            myNotices.forEach { n ->
                                Surface(
                                    shape = RoundedCornerShape(16.dp),
                                    color = palette.cardAlt,
                                    border = BorderStroke(1.dp, palette.border),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(modifier = Modifier.padding(14.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Text(n.title, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, modifier = Modifier.weight(1f))
                                            Text(n.publishDate, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.pinkTintText)
                                        }
                                        Spacer(modifier = Modifier.height(6.dp))
                                        Text(n.content, fontSize = 12.sp, color = palette.textSecondary, lineHeight = 18.sp)
                                        Spacer(modifier = Modifier.height(10.dp))
                                        Row(
                                            modifier = Modifier
                                                .clip(CircleShape)
                                                .background(palette.hotPink)
                                                .clickable {
                                                    onToast("Preparing notice PDF...", false)
                                                    scope.launch {
                                                        val msg = NativePdfEngine.generateAndPrintNotice(context, state.school, n)
                                                        onToast(msg, false)
                                                    }
                                                }
                                                .padding(horizontal = 12.dp, vertical = 6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                                        ) {
                                            Icon(Icons.Rounded.Print, null, tint = Color.White, modifier = Modifier.size(13.dp))
                                            Text("Download Official PDF", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Academic Results Card
        item {
            StaggeredEntrance(index = 7) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.Description, null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                            Text(
                                text = "Academic Results",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.SansSerif,
                                color = palette.textPrimary
                            )
                        }
                        if (state.studentPortal.marksheets.isEmpty()) {
                            FloatingEmptyState(
                                icon = Icons.Rounded.Description,
                                title = "No exam results published yet."
                            )
                        } else {
                            state.studentPortal.marksheets.forEach { ms ->
                                Surface(
                                    shape = RoundedCornerShape(16.dp),
                                    color = palette.cardAlt,
                                    border = BorderStroke(1.dp, palette.border),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(modifier = Modifier.padding(14.dp)) {
                                        Text(ms.examName, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                        Spacer(modifier = Modifier.height(8.dp))
                                        ms.subjectTotals.forEachIndexed { idx, (sub, total) ->
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(vertical = 5.dp),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(sub, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
                                                Box(
                                                    modifier = Modifier
                                                        .clip(CircleShape)
                                                        .background(palette.chipBg)
                                                        .padding(horizontal = 10.dp, vertical = 3.dp)
                                                ) {
                                                    Text(total.toString(), fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                                                }
                                            }
                                            if (idx < ms.subjectTotals.lastIndex) {
                                                HorizontalDivider(color = palette.border)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Homework & Study Notes Card
        item {
            StaggeredEntrance(index = 7) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.Book, null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                            Text("Homework & Study Notes", fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                        }
                        if (state.studentPortal.homework.isEmpty()) {
                            FloatingEmptyState(icon = Icons.Rounded.Book, title = "No homework assigned yet.")
                        } else {
                            state.studentPortal.homework.forEach { hw ->
                                Surface(shape = RoundedCornerShape(16.dp), color = palette.cardAlt, border = BorderStroke(1.dp, palette.border), modifier = Modifier.fillMaxWidth()) {
                                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                            Text(hw.subject.ifBlank { "Homework" }, fontSize = 10.5.sp, fontWeight = FontWeight.ExtraBold, color = palette.pinkTintText)
                                            if (hw.dueDate.isNotBlank()) Text("Due: ${hw.dueDate}", fontSize = 10.sp, color = palette.textMuted)
                                        }
                                        Text(hw.title, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                        if (hw.description.isNotBlank()) Text(hw.description, fontSize = 12.sp, color = palette.textSecondary)
                                        if (hw.attachmentUrl.isNotBlank()) {
                                            Row(
                                                modifier = Modifier.clip(CircleShape).background(palette.forestBg).clickable {
                                                    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(hw.attachmentUrl))) }
                                                }.padding(horizontal = 10.dp, vertical = 5.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                                            ) {
                                                Icon(Icons.Rounded.Link, null, tint = Color(0xFFFBBF24), modifier = Modifier.size(13.dp))
                                                Text("Open Notes / Video", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFFF6F6F3))
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Weekly Class Timetable Card
        item {
            var studentDay by remember { mutableStateOf("Monday") }
            val dayPeriods = state.studentPortal.timetable.filter { it.dayOfWeek.equals(studentDay, ignoreCase = true) }.sortedBy { it.periodNo }
            StaggeredEntrance(index = 8) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.Schedule, null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                            Text("Weekly Class Timetable", fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                        }
                        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Formatters.WEEK_DAYS.forEach { d ->
                                val sel = studentDay == d
                                Surface(
                                    shape = CircleShape,
                                    color = if (sel) palette.forestBg else palette.chipBg,
                                    modifier = Modifier.clip(CircleShape).clickable { studentDay = d }
                                ) {
                                    Text(d.take(3), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (sel) Color(0xFFF6F6F3) else palette.textSecondary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
                                }
                            }
                        }
                        if (dayPeriods.isEmpty()) {
                            Text("No periods listed for $studentDay.", fontSize = 12.sp, color = palette.textMuted)
                        } else {
                            dayPeriods.forEach { slot ->
                                Row(
                                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(palette.cardAlt).padding(10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column {
                                        Text("P${slot.periodNo} · ${slot.subject}", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                        Text(slot.teacherName.ifBlank { "Class Teacher" }, fontSize = 11.sp, color = palette.textSecondary)
                                    }
                                    Text(slot.timeSlot, fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = palette.pinkTintText)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Self-service Student Portal Password Change (replaces default DOB login)
        item {
            var newPw by remember { mutableStateOf("") }
            var confirmPw by remember { mutableStateOf("") }
            var showPw by remember { mutableStateOf(false) }
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.Lock, contentDescription = null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                        Column {
                            Text("Change My Portal Password", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            Text("Your Login ID: ${student.uniqueId} · Replaces default DOB login", fontSize = 11.sp, color = palette.textSecondary)
                        }
                    }
                    OutlinedTextField(
                        value = newPw,
                        onValueChange = { newPw = it },
                        label = { Text("New Password (min 4 chars)") },
                        trailingIcon = {
                            IconButton(onClick = { showPw = !showPw }) {
                                Icon(if (showPw) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, contentDescription = null, modifier = Modifier.size(18.dp))
                            }
                        },
                        visualTransformation = if (showPw) VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = confirmPw,
                        onValueChange = { confirmPw = it },
                        label = { Text("Confirm New Password") },
                        visualTransformation = if (showPw) VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        onClick = {
                            when {
                                newPw.trim().length < 4 -> onToast("Password must be at least 4 characters.", true)
                                newPw != confirmPw -> onToast("Passwords do not match.", true)
                                else -> onChangeStudentPassword(newPw.trim()) {
                                    newPw = ""
                                    confirmPw = ""
                                }
                            }
                        },
                        enabled = !state.isSubmitting,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Update Password", color = Color.White, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentMiniKpi(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    valueContent: @Composable () -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border)
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(title, fontSize = 9.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary, maxLines = 1)
            Spacer(modifier = Modifier.height(6.dp))
            valueContent()
            Spacer(modifier = Modifier.height(2.dp))
            Text(subtitle, fontSize = 10.sp, color = palette.textMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}
