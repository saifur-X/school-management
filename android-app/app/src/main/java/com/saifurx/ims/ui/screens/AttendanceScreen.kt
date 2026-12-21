package com.saifurx.ims.ui.screens

import android.Manifest
import android.app.DatePickerDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DoneAll
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.QrCode
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.PersonAvatar
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import java.net.URLEncoder
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import com.saifurx.ims.data.StudentRecord
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import kotlin.math.roundToInt

private data class AttendancePerson(
    val id: String,
    val name: String,
    val subtitle: String,
    val phone: String,
    val photoUrl: String,
    val uniqueId: String,
    val rollNo: Int,
    val studentClass: String
)

@Composable
fun AttendanceScreen(
    state: AppUiState,
    initialClass: String? = null,
    onInspectStudent: ((StudentRecord) -> Unit)? = null,
    onLoadDaily: (String, String) -> Unit,
    onLoadMonthly: (String, String) -> Unit,
    onSetDayType: (String, String) -> Unit,
    onMarkSingle: (String, String, String, String) -> Unit,
    onMarkBulk: (List<String>, String, String, String) -> Unit,
    onToast: (String, Boolean) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current

    var mode by remember { mutableStateOf("students") } // "students" | "staff"
    var viewMode by remember { mutableStateOf("daily") } // "daily" | "monthly"
    var selectedDate by remember { mutableStateOf(Formatters.todayIso()) }
    var selectedMonth by remember { mutableStateOf(Formatters.currentYearMonth()) }
    var selectedClass by remember { mutableStateOf(initialClass?.takeIf { it.isNotBlank() } ?: state.activeClasses.firstOrNull() ?: "Class 1") }
    LaunchedEffect(initialClass) {
        if (!initialClass.isNullOrBlank()) {
            mode = "students"
            viewMode = "daily"
            selectedClass = initialClass
        }
    }
    var scanInput by remember { mutableStateOf("") }
    var continuousMode by remember { mutableStateOf(true) }

    LaunchedEffect(state.activeClasses) {
        if (state.activeClasses.isNotEmpty() && state.activeClasses.none { Formatters.isSameClass(it, selectedClass) }) {
            selectedClass = state.activeClasses.first()
        }
    }

    val effectiveClassKey = if (mode == "staff") "STAFF" else selectedClass

    LaunchedEffect(effectiveClassKey, selectedDate, selectedMonth, viewMode) {
        if (viewMode == "daily") onLoadDaily(effectiveClassKey, selectedDate)
        else onLoadMonthly(effectiveClassKey, selectedMonth)
    }

    val targets: List<AttendancePerson> = remember(mode, selectedClass, state.activeStudents, state.staffList) {
        if (mode == "staff") {
            state.staffList.filter { it.isActive }.map {
                AttendancePerson(it.id, it.name, it.role, it.phone, "", it.phone, 0, "STAFF")
            }
        } else {
            state.activeStudents.filter { Formatters.isSameClass(it.studentClass, selectedClass) }.map {
                AttendancePerson(it.id, it.name, "${it.studentClass} · Roll #${it.rollNo}", it.phone, it.photoUrl, it.uniqueId, it.rollNo, it.studentClass)
            }
        }
    }

    val presentCount = targets.count { state.dailyAttendance[it.id] == "Present" }
    val absentCount = targets.count { state.dailyAttendance[it.id] == "Absent" }
    val lateCount = targets.count { state.dailyAttendance[it.id] == "Late" }
    val leaveCount = targets.count { state.dailyAttendance[it.id] == "Leave" }
    val ratePct = if (targets.isNotEmpty()) (((presentCount + lateCount) * 100.0) / targets.size).roundToInt() else 0

    fun processScannedCode(rawValue: String): Pair<Boolean, String> {
        val raw = rawValue.trim()
        if (raw.isBlank()) return false to "Empty code"
        val extracted = Regex("[?&](?:id|uid|unique_id)=([A-Za-z0-9_-]+)", RegexOption.IGNORE_CASE)
            .find(raw)?.groupValues?.getOrNull(1) ?: raw

        val outcome: Pair<Boolean, String> = if (mode == "staff") {
            val matchedStaff = targets.firstOrNull {
                it.phone == extracted || it.id == extracted || it.uniqueId.equals(extracted, ignoreCase = true)
            }
            if (matchedStaff != null) {
                onMarkSingle(matchedStaff.id, "STAFF", selectedDate, "Present")
                val m = "${matchedStaff.name} — Marked Present!"
                onToast(m, false)
                true to "✓ $m"
            } else {
                val m = "No staff found: $extracted"
                onToast(m, true)
                false to "✗ $m"
            }
        } else {
            val inCurrent = targets.firstOrNull {
                it.uniqueId.equals(extracted, ignoreCase = true) ||
                    it.rollNo.toString() == extracted ||
                    it.id == extracted
            }
            if (inCurrent != null) {
                onMarkSingle(inCurrent.id, effectiveClassKey, selectedDate, "Present")
                val m = "${inCurrent.name} (Roll #${inCurrent.rollNo}) — Present!"
                onToast(m, false)
                true to "✓ $m"
            } else {
                val acrossSchool = state.activeStudents.firstOrNull {
                    it.uniqueId.equals(extracted, ignoreCase = true) || it.id == extracted
                }
                if (acrossSchool != null) {
                    onMarkSingle(acrossSchool.id, acrossSchool.studentClass, selectedDate, "Present")
                    if (!Formatters.isSameClass(selectedClass, acrossSchool.studentClass)) {
                        selectedClass = acrossSchool.studentClass
                    }
                    val m = "${acrossSchool.name} (${acrossSchool.studentClass}, #${acrossSchool.rollNo}) — Present!"
                    onToast(m, false)
                    true to "✓ $m"
                } else {
                    val m = "No student found: $extracted"
                    onToast(m, true)
                    false to "✗ $m"
                }
            }
        }
        scanInput = ""
        return outcome
    }

    fun handleScanSubmit() {
        processScannedCode(scanInput)
    }

    val barcodeScannerLauncher = rememberLauncherForActivityResult(ScanContract()) { result ->
        val contents = result.contents
        if (!contents.isNullOrBlank()) {
            processScannedCode(contents)
        }
    }

    fun launchCameraScanner() {
        if (continuousMode) {
            ContinuousScanActivity.onLiveScan = { code -> processScannedCode(code) }
            context.startActivity(Intent(context, ContinuousScanActivity::class.java))
        } else {
            val opts = ScanOptions().apply {
                setDesiredBarcodeFormats(
                    ScanOptions.CODE_128,
                    ScanOptions.QR_CODE,
                    ScanOptions.CODE_39,
                    ScanOptions.EAN_13
                )
                setPrompt("Scan ID Card Barcode or QR Code to mark Present")
                setCameraId(0)
                setBeepEnabled(true)
                setBarcodeImageEnabled(false)
                setOrientationLocked(true)
            }
            barcodeScannerLauncher.launch(opts)
        }
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            launchCameraScanner()
        } else {
            onToast("Camera permission is required to scan ID card barcodes.", true)
        }
    }

    fun openBarcodeScanner() {
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
            PackageManager.PERMISSION_GRANTED
        if (granted) launchCameraScanner()
        else cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Heading + Mode / View Switchers
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("Smart ", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                    Text("Attendance", fontSize = 23.sp, fontWeight = FontWeight.Bold,  fontFamily = FontFamily.SansSerif, color = palette.hotPink)
                }

                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    // Students / Staff
                    Row(
                        modifier = Modifier.clip(CircleShape).background(palette.chipBg).border(1.dp, palette.border, CircleShape).padding(3.dp),
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        PillSwitch("Students", mode == "students", palette.forestBg) { mode = "students" }
                        if (state.can("staff")) {
                            PillSwitch("Staff", mode == "staff", palette.forestBg) { mode = "staff" }
                        }
                    }

                    // Daily / Monthly
                    Row(
                        modifier = Modifier.clip(CircleShape).background(palette.chipBg).border(1.dp, palette.border, CircleShape).padding(3.dp),
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        PillSwitch("Daily Sheet", viewMode == "daily", palette.hotPink) { viewMode = "daily" }
                        PillSwitch("Monthly 75%", viewMode == "monthly", palette.hotPink) { viewMode = "monthly" }
                    }
                }
            }
        }

        // Day Schedule Type Selector
        item {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text("Day Schedule Type", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            Text("Date: $selectedDate · ${state.dayType}", fontSize = 11.sp, color = palette.textSecondary)
                        }
                        if (state.attendanceLoading) {
                            CircularProgressIndicator(color = palette.hotPink, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                        }
                    }
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Formatters.DAY_TYPES.forEach { dt ->
                            val active = state.dayType == dt
                            val bg = when {
                                !active -> palette.cardAlt
                                dt == "Holiday" -> palette.hotPink
                                dt == "Exam Day" -> Color(0xFFD97706)
                                dt == "Class Off" -> Color(0xFFEA580C)
                                else -> palette.forestBg
                            }
                            Surface(
                                shape = CircleShape,
                                color = bg,
                                border = BorderStroke(1.dp, if (active) bg else palette.border),
                                modifier = Modifier.clip(CircleShape).clickable { onSetDayType(selectedDate, dt) }
                            ) {
                                Text(
                                    dt,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (active) Color.White else palette.textSecondary,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }
                    if (state.dayType == "Holiday" || state.dayType == "Class Off") {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(palette.pinkTintBg)
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("${state.dayType} marked.", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.pinkTintText)
                            Text(
                                "Mark All Leave",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White,
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(palette.hotPink)
                                    .clickable { onMarkBulk(targets.map { it.id }, effectiveClassKey, selectedDate, "Leave") }
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }
        }

        // Class + Date/Month Controls
        item {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (mode == "students") {
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            state.activeClasses.forEach { cls ->
                                val sel = Formatters.isSameClass(selectedClass, cls)
                                Surface(
                                    shape = CircleShape,
                                    color = if (sel) palette.forestBg else palette.cardAlt,
                                    border = BorderStroke(1.dp, if (sel) palette.forestBg else palette.border),
                                    modifier = Modifier.clip(CircleShape).clickable { selectedClass = cls }
                                ) {
                                    Text(cls, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (sel) Color(0xFFF6F6F3) else palette.textSecondary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (viewMode == "daily") {
                            fun shiftDate(deltaDays: Int) {
                                runCatching {
                                    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
                                    val parsed = fmt.parse(selectedDate) ?: return
                                    val cal = Calendar.getInstance().apply {
                                        time = parsed
                                        add(Calendar.DAY_OF_MONTH, deltaDays)
                                    }
                                    selectedDate = fmt.format(cal.time)
                                }
                            }
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Box(
                                    modifier = Modifier
                                        .size(32.dp)
                                        .clip(CircleShape)
                                        .background(palette.cardAlt)
                                        .border(0.8.dp, palette.border, CircleShape)
                                        .clickable { shiftDate(-1) },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Rounded.ChevronLeft, "Previous day", tint = palette.textPrimary, modifier = Modifier.size(18.dp))
                                }
                                OutlinedButton(
                                    onClick = {
                                        val parts = selectedDate.split("-")
                                        val y = parts.getOrNull(0)?.toIntOrNull() ?: Calendar.getInstance().get(Calendar.YEAR)
                                        val m = (parts.getOrNull(1)?.toIntOrNull() ?: 1) - 1
                                        val d = parts.getOrNull(2)?.toIntOrNull() ?: 1
                                        DatePickerDialog(context, { _, ny, nm, nd ->
                                            selectedDate = String.format(Locale.US, "%04d-%02d-%02d", ny, nm + 1, nd)
                                        }, y, m, d).show()
                                    },
                                    shape = CircleShape,
                                    border = BorderStroke(0.8.dp, palette.border),
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                                    modifier = Modifier.height(32.dp)
                                ) {
                                    Icon(Icons.Rounded.CalendarToday, null, tint = palette.hotPink, modifier = Modifier.size(13.dp))
                                    Spacer(modifier = Modifier.width(5.dp))
                                    Text(selectedDate, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = palette.textPrimary)
                                }
                                Box(
                                    modifier = Modifier
                                        .size(32.dp)
                                        .clip(CircleShape)
                                        .background(palette.cardAlt)
                                        .border(0.8.dp, palette.border, CircleShape)
                                        .clickable { shiftDate(1) },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Rounded.ChevronRight, "Next day", tint = palette.textPrimary, modifier = Modifier.size(18.dp))
                                }
                            }

                            Button(
                                onClick = { onMarkBulk(targets.map { it.id }, effectiveClassKey, selectedDate, "Present") },
                                enabled = !state.isSubmitting && targets.isNotEmpty(),
                                shape = CircleShape,
                                colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                            ) {
                                Icon(Icons.Rounded.DoneAll, null, tint = palette.hotPink, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(5.dp))
                                Text("All Present", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFFF6F6F3))
                            }
                        } else {
                            // Month Picker via DatePicker (uses YYYY-MM)
                            OutlinedButton(
                                onClick = {
                                    val parts = selectedMonth.split("-")
                                    val y = parts.getOrNull(0)?.toIntOrNull() ?: Calendar.getInstance().get(Calendar.YEAR)
                                    val m = (parts.getOrNull(1)?.toIntOrNull() ?: 1) - 1
                                    DatePickerDialog(context, { _, ny, nm, _ ->
                                        selectedMonth = String.format(Locale.US, "%04d-%02d", ny, nm + 1)
                                    }, y, m, 1).show()
                                },
                                shape = CircleShape,
                                border = BorderStroke(1.dp, palette.border),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Icon(Icons.Rounded.CalendarToday, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Month: $selectedMonth", fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = palette.textPrimary)
                            }

                            OutlinedButton(
                                onClick = {
                                    val header = "ID/Roll,Name,Class,Working Days,Present,Absent,Percent,Status"
                                    val rows = targets.joinToString("\n") { p ->
                                        val recs = state.monthlyAttendance.filter { it.studentId == p.id }
                                        val tot = recs.size
                                        val pres = recs.count { it.status == "Present" || it.status == "Late" }
                                        val abs = recs.count { it.status == "Absent" }
                                        val pct = if (tot > 0) ((pres * 100.0) / tot).roundToInt() else 0
                                        "${p.uniqueId.ifBlank { p.rollNo.toString() }},\"${p.name}\",${p.studentClass},$tot,$pres,$abs,$pct%,${if (pct >= 75) "Eligible" else "Shortage"}"
                                    }
                                    val msg = NativePdfEngine.saveCsvToDownloads(context, "Attendance_${effectiveClassKey}_$selectedMonth.csv", "$header\n$rows")
                                    onToast(msg, false)
                                },
                                shape = CircleShape,
                                border = BorderStroke(1.dp, palette.border),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Icon(Icons.Rounded.Download, null, tint = palette.emeraldText, modifier = Modifier.size(14.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Export CSV", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            }
                        }
                    }

                    if (viewMode == "daily") {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (continuousMode) "Camera Mode: Rapid-Fire Continuous" else "Camera Mode: Single Card Scan",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = palette.textSecondary
                            )
                            Surface(
                                shape = CircleShape,
                                color = if (continuousMode) palette.pinkTintBg else palette.chipBg,
                                border = BorderStroke(1.dp, if (continuousMode) palette.hotPink else palette.border),
                                modifier = Modifier.clip(CircleShape).clickable { continuousMode = !continuousMode }
                            ) {
                                Text(
                                    text = if (continuousMode) "⚡ Rapid-Fire ON" else "Single Scan",
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = if (continuousMode) palette.pinkTintText else palette.textSecondary,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                        }
                        OutlinedTextField(
                            value = scanInput,
                            onValueChange = { scanInput = it },
                            placeholder = { Text("Tap QR to Scan Camera or Enter ID...", fontSize = 12.sp, color = palette.textMuted) },
                            leadingIcon = {
                                IconButton(
                                    onClick = { openBarcodeScanner() },
                                    modifier = Modifier
                                        .padding(start = 4.dp)
                                        .size(34.dp)
                                        .clip(CircleShape)
                                        .background(palette.pinkTintBg)
                                ) {
                                    Icon(
                                        Icons.Rounded.QrCode,
                                        contentDescription = "Open Camera Barcode Scanner",
                                        tint = palette.hotPink,
                                        modifier = Modifier.size(19.dp)
                                    )
                                }
                            },
                            trailingIcon = {
                                if (scanInput.isNotBlank()) {
                                    Text(
                                        "MARK",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = palette.hotPink,
                                        modifier = Modifier
                                            .padding(end = 12.dp)
                                            .clickable { handleScanSubmit() }
                                    )
                                } else {
                                    Text(
                                        "SCAN",
                                        fontSize = 10.5.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = Color.White,
                                        modifier = Modifier
                                            .padding(end = 8.dp)
                                            .clip(CircleShape)
                                            .background(palette.hotPink)
                                            .clickable { openBarcodeScanner() }
                                            .padding(horizontal = 10.dp, vertical = 5.dp)
                                    )
                                }
                            },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                            keyboardActions = KeyboardActions(onDone = { handleScanSubmit() }),
                            shape = RoundedCornerShape(14.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = palette.cardAlt,
                                unfocusedContainerColor = palette.cardAlt,
                                focusedBorderColor = palette.hotPink,
                                unfocusedBorderColor = palette.border,
                                focusedTextColor = palette.textPrimary,
                                unfocusedTextColor = palette.textPrimary
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }

        // Daily Stats Strip
        if (viewMode == "daily") {
            item {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    MiniAttStat("Total", targets.size.toString(), palette.textPrimary, Modifier.weight(1f))
                    MiniAttStat("Pres", presentCount.toString(), palette.emeraldText, Modifier.weight(1f))
                    MiniAttStat("Abs", absentCount.toString(), palette.roseText, Modifier.weight(1f))
                    MiniAttStat("Late", lateCount.toString(), palette.amberText, Modifier.weight(1f))
                    MiniAttStat("Rate", "$ratePct%", if (ratePct >= 75) palette.textPrimary else palette.pinkTintText, Modifier.weight(1f))
                }
            }
        }

        if (targets.isEmpty()) {
            item {
                FloatingEmptyState(
                    icon = Icons.Rounded.EventAvailable,
                    title = "No students or staff found."
                )
            }
        } else if (viewMode == "daily") {
            itemsIndexed(targets, key = { idx, it -> "${it.id}_$idx" }) { _, person ->
                val cur = state.dailyAttendance[person.id] ?: "Pending"
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .clickable(enabled = mode == "students" && onInspectStudent != null) {
                                    val found = state.activeStudents.firstOrNull { it.id == person.id }
                                    if (found != null) onInspectStudent?.invoke(found)
                                }
                        ) {
                            PersonAvatar(photoUrl = person.photoUrl, size = 40.dp)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(person.name, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(person.subtitle, fontSize = 11.sp, color = palette.textMuted, maxLines = 1)
                            }
                            if (mode == "students" && cur == "Absent" && person.phone.isNotBlank()) {
                                Row(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(palette.emeraldTintBg)
                                        .border(1.dp, palette.emeraldText.copy(alpha = 0.35f), CircleShape)
                                        .clickable {
                                            val digits = person.phone.replace(Regex("[^0-9]"), "")
                                            val waNum = if (digits.length == 10) "91$digits" else digits
                                            val msg = "Dear Parent, your child ${person.name} (${person.studentClass}, Roll #${person.rollNo}) is absent from school today ($selectedDate). - ${state.school.schoolName.ifBlank { "i MS" }}"
                                            val uri = Uri.parse("https://wa.me/$waNum?text=${URLEncoder.encode(msg, "UTF-8")}")
                                            context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                                        }
                                        .padding(horizontal = 9.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(Icons.Rounded.Chat, null, tint = palette.emeraldText, modifier = Modifier.size(13.dp))
                                    Text("WhatsApp", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.emeraldText)
                                }
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf(
                                "Present" to palette.forestBg,
                                "Absent" to palette.hotPink,
                                "Late" to Color(0xFFD97706),
                                "Leave" to Color(0xFF0369A1)
                            ).forEach { (stLabel, activeBg) ->
                                val selected = cur == stLabel
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(CircleShape)
                                        .background(if (selected) activeBg else palette.chipBg)
                                        .clickable { onMarkSingle(person.id, effectiveClassKey, selectedDate, stLabel) }
                                        .padding(vertical = 7.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        stLabel,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (selected) Color.White else palette.textSecondary
                                    )
                                }
                            }
                        }
                    }
                }
            }
        } else {
            // Monthly 75% Compliance Register
            itemsIndexed(targets, key = { idx, it -> "${it.id}_$idx" }) { _, person ->
                val recs = state.monthlyAttendance.filter { it.studentId == person.id }
                val totalDays = recs.size
                val pres = recs.count { it.status == "Present" || it.status == "Late" }
                val abs = recs.count { it.status == "Absent" }
                val pct = if (totalDays > 0) ((pres * 100.0) / totalDays).roundToInt() else 0
                val shortage = totalDays > 0 && pct < 75

                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(if (person.rollNo > 0) "#${person.rollNo} ${person.name}" else person.name, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("Days: $totalDays · Present: $pres · Absent: $abs", fontSize = 11.sp, color = palette.textSecondary)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text("$pct%", fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                            if (totalDays > 0) {
                                Row(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(if (shortage) palette.pinkTintBg else palette.emeraldTintBg)
                                        .padding(horizontal = 8.dp, vertical = 3.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                                ) {
                                    Icon(
                                        if (shortage) Icons.Rounded.Warning else Icons.Rounded.CheckCircle,
                                        null,
                                        tint = if (shortage) palette.pinkTintText else palette.emeraldText,
                                        modifier = Modifier.size(11.dp)
                                    )
                                    Text(
                                        if (shortage) "Shortage" else "Eligible",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (shortage) palette.pinkTintText else palette.emeraldText
                                    )
                                }
                            } else {
                                Text("No Record", fontSize = 10.sp, color = palette.textMuted)
                            }
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(10.dp)) }
    }
}

@Composable
private fun PillSwitch(label: String, active: Boolean, activeBg: Color, onClick: () -> Unit) {
    val palette = LocalImsPalette.current
    Box(
        modifier = Modifier
            .clip(CircleShape)
            .background(if (active) activeBg else Color.Transparent)
            .clickable { onClick() }
            .padding(horizontal = 12.dp, vertical = 6.dp)
    ) {
        Text(
            label,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = if (active) Color.White else palette.textSecondary
        )
    }
}

@Composable
private fun MiniAttStat(label: String, value: String, color: Color, modifier: Modifier) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border)
    ) {
        Column(
            modifier = Modifier.padding(vertical = 8.dp, horizontal = 4.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(label, fontSize = 9.sp, fontWeight = FontWeight.Bold, color = palette.textMuted)
            Text(value, fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.SansSerif, color = color)
        }
    }
}
