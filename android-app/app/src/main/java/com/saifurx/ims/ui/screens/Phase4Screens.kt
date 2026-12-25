package com.saifurx.ims.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import com.saifurx.ims.BuildConfig
import com.saifurx.ims.pdf.BarcodeHelper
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Grade
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.RestartAlt
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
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
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.ResetSelection
import com.saifurx.ims.data.SchoolSettings
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.PersonAvatar
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlinx.coroutines.launch
import java.util.Locale

// ==============================================================
// 1. MARK ENTRY & A4 LANDSCAPE TRANSCRIPTS SCREEN
// ==============================================================
@Composable
fun MarkEntryScreen(
    state: AppUiState,
    onLoadMarks: (String, String) -> Unit,
    onUpdateMark: (String, String, Int?) -> Unit,
    onSaveAllMarks: (String, String) -> Unit,
    onToast: (String, Boolean) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var selectedClass by remember { mutableStateOf(state.activeClasses.firstOrNull().orEmpty()) }
    var examName by remember { mutableStateOf("Annual Examination 2026") }
    var isPrintingPdf by remember { mutableStateOf(false) }

    LaunchedEffect(state.activeClasses) {
        if (selectedClass.isBlank() && state.activeClasses.isNotEmpty()) {
            selectedClass = state.activeClasses.first()
        }
    }

    LaunchedEffect(selectedClass, examName) {
        if (selectedClass.isNotBlank() && examName.isNotBlank()) {
            onLoadMarks(selectedClass, examName)
        }
    }

    val subjects = remember(selectedClass, state.classConfigs) { state.subjectsForClass(selectedClass) }
    val classStudents = remember(selectedClass, state.activeStudents) {
        state.activeStudents.filter { Formatters.isSameClass(it.studentClass, selectedClass) }
    }
    val rankResults = remember(classStudents, subjects, state.classMarks) {
        Formatters.computeClassRanks(classStudents, subjects, state.classMarks)
    }
    val rankIdMap = remember(rankResults) {
        rankResults.mapValues { it.value.rank }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.Bottom) {
                Text("Mark Entry & ", fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                Text("Transcripts", fontSize = 22.sp, fontWeight = FontWeight.Bold,  fontFamily = FontFamily.SansSerif, color = palette.hotPink)
            }
        }

        // Class selector
        item {
            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                state.activeClasses.forEach { cls ->
                    val sel = Formatters.isSameClass(selectedClass, cls)
                    Surface(
                        shape = CircleShape,
                        color = if (sel) palette.forestBg else palette.card,
                        border = BorderStroke(1.dp, if (sel) palette.forestBg else palette.border),
                        modifier = Modifier.clip(CircleShape).clickable { selectedClass = cls }
                    ) {
                        Text(cls, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (sel) Color(0xFFF6F6F3) else palette.textSecondary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp))
                    }
                }
            }
        }

        // Exam Title + Save / Bulk Print Controls
        item {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = examName,
                        onValueChange = { examName = it },
                        label = { Text("Examination Title") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onSaveAllMarks(selectedClass, examName) },
                            enabled = !state.isSubmitting && classStudents.isNotEmpty(),
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                            modifier = Modifier.weight(1f).height(42.dp)
                        ) {
                            Icon(Icons.Rounded.Save, null, tint = Color.White, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (state.isSubmitting) "Saving..." else "Save All", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = {
                                if (classStudents.isEmpty()) {
                                    onToast("No students to print!", true)
                                } else if (!isPrintingPdf) {
                                    isPrintingPdf = true
                                    onToast("Preparing bulk marksheets PDF...", false)
                                    scope.launch {
                                        try {
                                            val msg = NativePdfEngine.generateAndPrintMarksheets(
                                                context, state.school, examName, subjects, classStudents, state.classMarks, rankIdMap
                                            )
                                            onToast(msg, false)
                                        } finally {
                                            isPrintingPdf = false
                                        }
                                    }
                                }
                            },
                            enabled = classStudents.isNotEmpty(),
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                            modifier = Modifier.weight(1f).height(42.dp)
                        ) {
                            Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Bulk PDF (${classStudents.size})", color = Color(0xFFF6F6F3), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    OutlinedButton(
                        onClick = {
                            if (classStudents.isEmpty()) {
                                onToast("No students to tabulate!", true)
                            } else if (!isPrintingPdf) {
                                isPrintingPdf = true
                                onToast("Generating Class Broadsheet / Tabulation PDF...", false)
                                scope.launch {
                                    try {
                                        val msg = NativePdfEngine.generateAndPrintBroadsheetPdf(
                                            context, state.school, selectedClass, examName, subjects, classStudents, state.classMarks
                                        )
                                        onToast(msg, false)
                                    } finally {
                                        isPrintingPdf = false
                                    }
                                }
                            }
                        },
                        enabled = classStudents.isNotEmpty() && !isPrintingPdf,
                        shape = CircleShape,
                        border = BorderStroke(1.2.dp, palette.textPrimary),
                        modifier = Modifier.fillMaxWidth().height(40.dp)
                    ) {
                        Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Print Master Broadsheet / Rank Sheet PDF", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                    }
                    if (state.marksLoading) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            CircularProgressIndicator(color = palette.hotPink, strokeWidth = 2.dp, modifier = Modifier.size(14.dp))
                            Text("Loading saved marks...", fontSize = 11.sp, color = palette.textMuted)
                        }
                    }
                }
            }
        }

        if (classStudents.isEmpty()) {
            item {
                FloatingEmptyState(icon = Icons.Rounded.Grade, title = "No active students in this class.")
            }
        } else {
            itemsIndexed(classStudents, key = { idx, it -> "${it.id}_$idx" }) { _, st ->
                val stMarks = state.classMarks[st.id].orEmpty()
                var grandTotal = 0
                var maxTotal = 0
                var hasFailed = false
                subjects.forEach { sub ->
                    val subMax = sub.maxTotal
                    val o = stMarks["${sub.name}_oral"] ?: 0
                    val t = stMarks["${sub.name}_theory"] ?: 0
                    val tot = o + t
                    val pct = if (subMax > 0) (tot * 100.0 / subMax) else 0.0
                    if (subMax > 0 && pct < 33.0) hasFailed = true
                    grandTotal += tot
                    maxTotal += subMax
                }
                val overallPct = if (maxTotal > 0) (grandTotal * 100.0 / maxTotal) else 0.0
                val grade = if (hasFailed) "F" else Formatters.calculateGrade(overallPct)
                val passed = !hasFailed && maxTotal > 0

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
                            Column(modifier = Modifier.weight(1f)) {
                                Text("#${st.rollNo} ${st.name}", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Text("$grandTotal/$maxTotal", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                                    Box(
                                        modifier = Modifier
                                            .clip(CircleShape)
                                            .background(if (passed) palette.emeraldTintBg else palette.roseTintBg)
                                            .padding(horizontal = 8.dp, vertical = 2.dp)
                                    ) {
                                        Text(
                                            String.format(Locale.US, "%.0f%% (%s)", overallPct, grade),
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = if (passed) palette.emeraldText else palette.roseText
                                        )
                                    }
                                    val stRank = rankIdMap[st.id]
                                    if (stRank != null) {
                                        Box(
                                            modifier = Modifier
                                                .clip(CircleShape)
                                                .background(palette.pinkTintBg)
                                                .padding(horizontal = 8.dp, vertical = 2.dp)
                                        ) {
                                            Text(
                                                "Rank ${Formatters.ordinal(stRank)}",
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = palette.pinkTintText
                                            )
                                        }
                                    }
                                }
                            }
                            OutlinedButton(
                                onClick = {
                                    if (!isPrintingPdf) {
                                        isPrintingPdf = true
                                        onToast("Preparing marksheet PDF...", false)
                                        scope.launch {
                                            try {
                                                val msg = NativePdfEngine.generateAndPrintMarksheets(
                                                    context, state.school, examName, subjects, listOf(st), state.classMarks, rankIdMap
                                                )
                                                onToast(msg, false)
                                            } finally {
                                                isPrintingPdf = false
                                            }
                                        }
                                    }
                                },
                                shape = CircleShape,
                                border = BorderStroke(1.dp, palette.textPrimary),
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                modifier = Modifier.height(32.dp)
                            ) {
                                Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(13.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("PDF", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            }
                        }

                        HorizontalDivider(color = palette.border)

                        subjects.forEach { sub ->
                            val oralKey = "${sub.name}_oral"
                            val theoryKey = "${sub.name}_theory"
                            val oralVal = stMarks[oralKey]?.toString().orEmpty()
                            val theoryVal = stMarks[theoryKey]?.toString().orEmpty()

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(sub.name, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    Text("Max O:${sub.oral} | T:${sub.theory}", fontSize = 10.sp, color = palette.pinkTintText)
                                }
                                OutlinedTextField(
                                    value = oralVal,
                                    onValueChange = { raw ->
                                        val v = raw.toIntOrNull()
                                        if (raw.isBlank()) onUpdateMark(st.id, oralKey, null)
                                        else if (v != null) {
                                            val clamped = v.coerceIn(0, sub.oral)
                                            if (v > sub.oral) onToast("${sub.name} Oral max ${sub.oral}!", true)
                                            onUpdateMark(st.id, oralKey, clamped)
                                        }
                                    },
                                    label = { Text("Oral", fontSize = 10.sp) },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    singleLine = true,
                                    modifier = Modifier.width(74.dp)
                                )
                                OutlinedTextField(
                                    value = theoryVal,
                                    onValueChange = { raw ->
                                        val v = raw.toIntOrNull()
                                        if (raw.isBlank()) onUpdateMark(st.id, theoryKey, null)
                                        else if (v != null) {
                                            val clamped = v.coerceIn(0, sub.theory)
                                            if (v > sub.theory) onToast("${sub.name} Theory max ${sub.theory}!", true)
                                            onUpdateMark(st.id, theoryKey, clamped)
                                        }
                                    },
                                    label = { Text("Theory", fontSize = 10.sp) },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    singleLine = true,
                                    modifier = Modifier.width(80.dp)
                                )
                            }
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(10.dp)) }
    }
}

// ==============================================================
// 2. ISO CR80 PVC ID CARDS SCREEN
// ==============================================================
@Composable
fun IdCardScreen(
    state: AppUiState,
    onToast: (String, Boolean) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var cardType by remember { mutableStateOf("students") } // "students" | "staff"
    var selectedClass by remember { mutableStateOf(state.activeClasses.firstOrNull().orEmpty()) }
    LaunchedEffect(state.activeClasses) {
        if (selectedClass.isBlank() && state.activeClasses.isNotEmpty()) {
            selectedClass = state.activeClasses.first()
        }
    }
    var selectedStudentId by remember { mutableStateOf<String?>(null) }
    var selectedStaffId by remember { mutableStateOf<String?>(null) }
    var isPrintingId by remember { mutableStateOf(false) }

    val classStudents = remember(selectedClass, state.activeStudents) {
        state.activeStudents.filter { Formatters.isSameClass(it.studentClass, selectedClass) }
    }
    val selectedStudent = remember(selectedStudentId, classStudents) {
        classStudents.firstOrNull { it.id == selectedStudentId } ?: classStudents.firstOrNull()
    }
    val activeStaff = remember(state.staffList) { state.staffList.filter { it.isActive } }
    val selectedStaff = remember(selectedStaffId, activeStaff) {
        activeStaff.firstOrNull { it.id == selectedStaffId } ?: activeStaff.firstOrNull()
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("PVC ID ", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                    Text("Cards", fontSize = 23.sp, fontWeight = FontWeight.Bold,  fontFamily = FontFamily.SansSerif, color = palette.hotPink)
                }
                Row(
                    modifier = Modifier.clip(CircleShape).background(palette.chipBg).border(1.dp, palette.border, CircleShape).padding(3.dp),
                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    listOf("students" to "Students", "staff" to "Staff").forEach { (id, lbl) ->
                        val active = cardType == id
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(if (active) palette.forestBg else Color.Transparent)
                                .clickable { cardType = id }
                                .padding(horizontal = 11.dp, vertical = 5.dp)
                        ) {
                            Text(lbl, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color(0xFFF6F6F3) else palette.textSecondary)
                        }
                    }
                }
            }
        }

        if (cardType == "staff") {
            item {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("SELECT STAFF / TEACHER", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            activeStaff.forEach { stf ->
                                val sel = selectedStaff?.id == stf.id
                                Surface(
                                    shape = CircleShape,
                                    color = if (sel) palette.hotPink else palette.chipBg,
                                    modifier = Modifier.clip(CircleShape).clickable { selectedStaffId = stf.id }
                                ) {
                                    Text("${stf.name} (${stf.role})", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (sel) Color.White else palette.textPrimary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                                }
                            }
                        }
                    }
                }
            }
            if (selectedStaff == null) {
                item { FloatingEmptyState(icon = Icons.Rounded.Badge, title = "No active staff members found.") }
            } else {
                item {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        val stfBcVal = selectedStaff.phone.ifBlank { selectedStaff.id.take(8) }
                        val stfBcBmp = remember(stfBcVal) { BarcodeHelper.generateCode128Bitmap(stfBcVal, 480, 90) }
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = Color(0xFF1E302B),
                            border = BorderStroke(2.dp, Color(0xFF162420)),
                            shadowElevation = 8.dp,
                            modifier = Modifier.width(244.dp)
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Column(
                                    modifier = Modifier.fillMaxWidth().background(Color(0xFFF6F6F3)).padding(10.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 30.dp, cornerRadius = 15.dp)
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text((state.school.schoolName.ifBlank { "i MS SCHOOL" }).uppercase(), fontSize = 10.sp, fontWeight = FontWeight.Black, color = Color(0xFF162420), textAlign = TextAlign.Center)
                                }
                                Box(modifier = Modifier.fillMaxWidth().height(2.5.dp).background(Color(0xFF0F6B5D)))
                                Spacer(modifier = Modifier.height(10.dp))
                                Box(modifier = Modifier.clip(CircleShape).background(Color(0xFF0F6B5D)).padding(horizontal = 10.dp, vertical = 3.dp)) {
                                    Text("STAFF IDENTITY", fontSize = 8.5.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                                }
                                Spacer(modifier = Modifier.height(10.dp))
                                val initials = selectedStaff.name.trim().split(" ").take(2).mapNotNull { it.firstOrNull()?.uppercaseChar() }.joinToString("")
                                Box(
                                    modifier = Modifier.size(56.dp).clip(CircleShape).background(Color(0xFFF6F6F3)).border(2.dp, Color(0xFF0F6B5D), CircleShape),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(initials.ifBlank { "ST" }, fontSize = 20.sp, fontWeight = FontWeight.Black, color = Color(0xFF162420))
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(selectedStaff.name, fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = Color(0xFFFFFFFF), textAlign = TextAlign.Center)
                                Spacer(modifier = Modifier.height(4.dp))
                                Box(modifier = Modifier.clip(CircleShape).background(Color(0xFF1F3831)).padding(horizontal = 11.dp, vertical = 3.dp)) {
                                    Text(selectedStaff.role.uppercase(), fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Color(0xFFF6F6F3))
                                }
                                Spacer(modifier = Modifier.height(10.dp))
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF162420)).padding(10.dp),
                                    verticalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    IdRow("Staff ID:", "STF-${selectedStaff.id.take(6)}", Color(0xFF5EEAD4))
                                    IdRow("Mobile:", selectedStaff.phone.ifBlank { "N/A" }, Color(0xFFF6F6F3))
                                    IdRow("Status:", "ACTIVE", Color(0xFF6EE7B7))
                                }
                                Spacer(modifier = Modifier.height(12.dp))
                                Box(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp).height(28.dp).clip(RoundedCornerShape(6.dp)).background(Color(0xFFFFFFFF)).padding(horizontal = 10.dp, vertical = 3.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (stfBcBmp != null) {
                                        Image(bitmap = stfBcBmp.asImageBitmap(), contentDescription = "Staff Barcode", contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize())
                                    } else {
                                        Text(stfBcVal, fontSize = 9.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Black, color = Color.Black)
                                    }
                                }
                                Spacer(modifier = Modifier.height(10.dp))
                                Box(modifier = Modifier.fillMaxWidth().height(5.dp).background(Color(0xFF0F6B5D)))
                            }
                        }

                        Button(
                            onClick = {
                                if (isPrintingId) return@Button
                                isPrintingId = true
                                onToast("Preparing Staff ID Card PDF...", false)
                                scope.launch {
                                    try {
                                        val msg = NativePdfEngine.generateAndPrintStaffIdCard(context, state.school, selectedStaff)
                                        onToast(msg, false)
                                    } finally {
                                        isPrintingId = false
                                    }
                                }
                            },
                            enabled = !isPrintingId,
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                            modifier = Modifier.fillMaxWidth(0.88f).height(46.dp)
                        ) {
                            Icon(Icons.Rounded.Print, null, tint = Color.White, modifier = Modifier.size(17.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Print Staff CR80 ID PDF", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
                        }

                        Button(
                            onClick = {
                                if (isPrintingId || activeStaff.isEmpty()) return@Button
                                isPrintingId = true
                                onToast("Preparing Bulk Staff ID Sheet (9/A4)...", false)
                                scope.launch {
                                    try {
                                        val msg = NativePdfEngine.generateAndPrintBulkStaffIdCards(context, state.school, activeStaff)
                                        onToast(msg, false)
                                    } finally {
                                        isPrintingId = false
                                    }
                                }
                            },
                            enabled = !isPrintingId && activeStaff.isNotEmpty(),
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                            modifier = Modifier.fillMaxWidth(0.88f).height(46.dp)
                        ) {
                            Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(17.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Bulk Print All Staff (9 Cards / A4)", color = Color(0xFFF6F6F3), fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
                        }
                    }
                }
            }
        } else {
        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("1. SELECT CLASS", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        state.activeClasses.forEach { cls ->
                            val sel = Formatters.isSameClass(selectedClass, cls)
                            Surface(
                                shape = CircleShape,
                                color = if (sel) palette.forestBg else palette.cardAlt,
                                border = BorderStroke(1.dp, if (sel) palette.forestBg else palette.border),
                                modifier = Modifier.clip(CircleShape).clickable {
                                    selectedClass = cls
                                    selectedStudentId = null
                                }
                            ) {
                                Text(cls, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (sel) Color(0xFFF6F6F3) else palette.textSecondary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                            }
                        }
                    }

                    Text("2. SELECT STUDENT", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        classStudents.forEach { st ->
                            val sel = selectedStudent?.id == st.id
                            Surface(
                                shape = CircleShape,
                                color = if (sel) palette.hotPink else palette.chipBg,
                                modifier = Modifier.clip(CircleShape).clickable { selectedStudentId = st.id }
                            ) {
                                Text("#${st.rollNo} ${st.name}", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (sel) Color.White else palette.textPrimary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                            }
                        }
                    }
                }
            }
        }

        if (selectedStudent == null) {
            item {
                FloatingEmptyState(icon = Icons.Rounded.Badge, title = "Select a student to preview their ID card.")
            }
        } else {
            item {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    val barcodeVal = selectedStudent.uniqueId.ifBlank { selectedStudent.id.take(8) }
                    val portalLink = state.school.website.ifBlank { BuildConfig.WEB_PORTAL_URL }
                    val qrBitmap = remember(portalLink) { BarcodeHelper.generateQrBitmap(portalLink, 160) }
                    val barcodeBitmap = remember(barcodeVal) { BarcodeHelper.generateCode128Bitmap(barcodeVal, 480, 90) }
                    val schoolPhones = listOf(state.school.phone, state.school.alternatePhone)
                        .filter { it.isNotBlank() }
                        .distinct()
                        .joinToString(" / ")

                    // Live Exact CR80 Preview Card (Matches Chrome PVC ID Card + School Contact & Email)
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = Color(0xFF162420),
                        border = BorderStroke(2.dp, Color(0xFF162420)),
                        shadowElevation = 8.dp,
                        modifier = Modifier.width(244.dp)
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            // Cream Header with Top-Right QR, Centered Circular Logo, Name, Address, Phone & Email
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(Color(0xFFF6F6F3))
                                    .padding(horizontal = 10.dp, vertical = 9.dp)
                            ) {
                                if (qrBitmap != null) {
                                    Box(
                                        modifier = Modifier
                                            .align(Alignment.TopEnd)
                                            .size(26.dp)
                                            .clip(RoundedCornerShape(4.dp))
                                            .background(Color.White)
                                            .border(0.7.dp, Color(0x26162420), RoundedCornerShape(4.dp))
                                            .padding(2.dp)
                                    ) {
                                        Image(
                                            bitmap = qrBitmap.asImageBitmap(),
                                            contentDescription = "School QR",
                                            contentScale = ContentScale.Fit,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    }
                                }

                                Column(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 30.dp, cornerRadius = 15.dp)
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = (state.school.schoolName.ifBlank { "i MS SCHOOL" }).uppercase(),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Black,
                                        color = Color(0xFF162420),
                                        textAlign = TextAlign.Center,
                                        lineHeight = 12.sp
                                    )
                                    if (state.school.address.isNotBlank()) {
                                        Text(
                                            text = state.school.address,
                                            fontSize = 6.8.sp,
                                            color = Color(0xFF475569),
                                            textAlign = TextAlign.Center,
                                            lineHeight = 8.5.sp,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    if (schoolPhones.isNotBlank() || state.school.email.isNotBlank()) {
                                        val contactInfo = listOfNotNull(
                                            schoolPhones.takeIf { it.isNotBlank() }?.let { "Tel: $it" },
                                            state.school.email.takeIf { it.isNotBlank() }?.let { it }
                                        ).joinToString(" · ")
                                        Text(
                                            text = contactInfo,
                                            fontSize = 6.4.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = Color(0xFF162420),
                                            textAlign = TextAlign.Center,
                                            lineHeight = 8.2.sp,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.padding(top = 1.dp)
                                        )
                                    }
                                }
                            }
                            Box(modifier = Modifier.fillMaxWidth().height(2.5.dp).background(Color(0xFF0F6B5D)))

                            Spacer(modifier = Modifier.height(12.dp))
                            PersonAvatar(
                                photoUrl = selectedStudent.photoUrl,
                                size = 60.dp,
                                borderColor = Color(0xFF0F6B5D),
                                isCircle = true
                            )
                            Spacer(modifier = Modifier.height(8.dp))

                            Text(
                                text = selectedStudent.name,
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.SansSerif,
                                color = Color(0xFFFFFFFF),
                                textAlign = TextAlign.Center,
                                modifier = Modifier.padding(horizontal = 10.dp)
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Box(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(Color(0xFF0F6B5D))
                                    .padding(horizontal = 11.dp, vertical = 3.dp)
                            ) {
                                Text(
                                    text = "${selectedStudent.studentClass} · Roll #${selectedStudent.rollNo}",
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                            }

                            Spacer(modifier = Modifier.height(10.dp))
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xCC1E302B))
                                    .border(1.dp, Color(0x26E2E8F0), RoundedCornerShape(12.dp))
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                IdRow("Student ID:", selectedStudent.uniqueId.ifBlank { "N/A" }, Color(0xFF5EEAD4))
                                IdRow("DOB:", selectedStudent.dob.ifBlank { "N/A" }, Color(0xFFF6F6F3))
                                IdRow("Blood Group:", selectedStudent.bloodGroup.ifBlank { "N/A" }, Color(0xFF2DD4BF))
                                IdRow("Emergency:", selectedStudent.phone.ifBlank { "N/A" }, Color(0xFFF6F6F3))
                            }

                            Spacer(modifier = Modifier.height(12.dp))
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp)
                                    .height(28.dp)
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(Color(0xFFFFFFFF))
                                    .padding(horizontal = 10.dp, vertical = 3.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                if (barcodeBitmap != null) {
                                    Image(
                                        bitmap = barcodeBitmap.asImageBitmap(),
                                        contentDescription = "Code-128 Barcode",
                                        contentScale = ContentScale.Fit,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                } else {
                                    Text(
                                        text = barcodeVal,
                                        fontSize = 9.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Black,
                                        color = Color.Black
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.height(10.dp))
                            Box(modifier = Modifier.fillMaxWidth().height(5.dp).background(Color(0xFF0F6B5D)))
                        }
                    }

                    Button(
                        onClick = {
                            if (isPrintingId) return@Button
                            isPrintingId = true
                            onToast("Loading logo & photo for ID Card PDF...", false)
                            scope.launch {
                                try {
                                    val msg = NativePdfEngine.generateAndPrintPvcIdCard(context, state.school, selectedStudent)
                                    onToast(msg, false)
                                } finally {
                                    isPrintingId = false
                                }
                            }
                        },
                        enabled = !isPrintingId,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                        modifier = Modifier.fillMaxWidth(0.85f).height(48.dp)
                    ) {
                        if (isPrintingId) {
                            CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Preparing ID Card PDF...", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        } else {
                            Icon(Icons.Rounded.Print, null, tint = Color.White, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Print / Save ISO CR80 PDF", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                    }

                    Button(
                        onClick = {
                            if (isPrintingId || classStudents.isEmpty()) return@Button
                            isPrintingId = true
                            onToast("Preparing Bulk A4 Sheet (${classStudents.size} ID cards)...", false)
                            scope.launch {
                                try {
                                    val msg = NativePdfEngine.generateAndPrintBulkPvcIdCards(context, state.school, classStudents)
                                    onToast(msg, false)
                                } finally {
                                    isPrintingId = false
                                }
                            }
                        },
                        enabled = !isPrintingId && classStudents.isNotEmpty(),
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                        modifier = Modifier.fillMaxWidth(0.85f).height(46.dp)
                    ) {
                        Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(17.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Bulk Print $selectedClass (9/A4 Sheet)", color = Color(0xFFF6F6F3), fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
                    }
                }
            }
        }
        }
    }
}

@Composable
private fun IdRow(label: String, value: String, valueColor: Color) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 9.sp, color = Color(0xFF94A3B8))
        Text(value, fontSize = 9.sp, fontWeight = FontWeight.Bold, color = valueColor, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

// ==============================================================
// 3. SCHOOL PROFILE + ADMIN PASSWORD + PASSWORD-PROTECTED SYSTEM RESET
// ==============================================================
@Composable
fun SchoolProfileScreen(
    state: AppUiState,
    onToggleBiometricLock: (Boolean) -> Unit,
    onSaveProfile: (SchoolSettings, () -> Unit) -> Unit,
    onChangePassword: (String, () -> Unit) -> Unit,
    onSystemReset: (String, String, ResetSelection, () -> Unit) -> Unit
) {
    val palette = LocalImsPalette.current
    val isAdmin = state.session?.role == UserRole.ADMIN
    var isEditing by remember { mutableStateOf(false) }
    var showPasswordDialog by remember { mutableStateOf(false) }
    var showResetDialog by remember { mutableStateOf(false) }

    var form by remember(state.school, isEditing) { mutableStateOf(state.school) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("School ", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                    Text("Profile", fontSize = 23.sp, fontWeight = FontWeight.Bold,  fontFamily = FontFamily.SansSerif, color = palette.hotPink)
                }
                if (isAdmin && state.profileEditAllowed) {
                    OutlinedButton(
                        onClick = { isEditing = !isEditing },
                        shape = CircleShape,
                        border = BorderStroke(1.2.dp, palette.textPrimary),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                        modifier = Modifier.height(36.dp)
                    ) {
                        Icon(Icons.Rounded.Edit, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                        Spacer(modifier = Modifier.width(5.dp))
                        Text(if (isEditing) "Cancel" else "Edit", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                    }
                } else {
                    Surface(
                        shape = CircleShape,
                        color = palette.amberTintBg,
                        border = BorderStroke(0.8.dp, palette.amberText.copy(alpha = 0.35f))
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(Icons.Rounded.Lock, null, tint = palette.amberText, modifier = Modifier.size(13.dp))
                            Text("Read-Only", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.amberText)
                        }
                    }
                }
            }
        }

        if (isEditing) {
            item {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedTextField(value = form.schoolName, onValueChange = { form = form.copy(schoolName = it) }, label = { Text("School Name *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = form.address, onValueChange = { form = form.copy(address = it) }, label = { Text("Full Postal Address") }, maxLines = 2, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = form.phone, onValueChange = { form = form.copy(phone = it) }, label = { Text("Primary Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = form.alternatePhone, onValueChange = { form = form.copy(alternatePhone = it) }, label = { Text("Alternate / WhatsApp") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = form.email, onValueChange = { form = form.copy(email = it) }, label = { Text("Official Email") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = form.website, onValueChange = { form = form.copy(website = it) }, label = { Text("Website URL") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = form.upiId, onValueChange = { form = form.copy(upiId = it) }, label = { Text("School UPI ID (For Student UPI QR Fee Pay)") }, placeholder = { Text("e.g. schoolname@okaxis") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = form.principalName, onValueChange = { form = form.copy(principalName = it) }, label = { Text("Principal / Headmaster") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(value = form.board, onValueChange = { form = form.copy(board = it) }, label = { Text("Board") }, singleLine = true, modifier = Modifier.weight(1f))
                            OutlinedTextField(value = form.medium, onValueChange = { form = form.copy(medium = it) }, label = { Text("Medium") }, singleLine = true, modifier = Modifier.weight(1f))
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(value = form.regNo, onValueChange = { form = form.copy(regNo = it) }, label = { Text("Reg No") }, singleLine = true, modifier = Modifier.weight(1f))
                            OutlinedTextField(value = form.estdYear, onValueChange = { form = form.copy(estdYear = it) }, label = { Text("Estd Year") }, singleLine = true, modifier = Modifier.weight(1f))
                        }
                        OutlinedTextField(value = form.logoUrl, onValueChange = { form = form.copy(logoUrl = it) }, label = { Text("Logo Link (Google Drive / URL)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = form.coverUrl, onValueChange = { form = form.copy(coverUrl = it) }, label = { Text("Cover Banner Link") }, singleLine = true, modifier = Modifier.fillMaxWidth())

                        Button(
                            onClick = { onSaveProfile(form) { isEditing = false } },
                            enabled = !state.isSubmitting,
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Icon(Icons.Rounded.Save, null, tint = Color.White, modifier = Modifier.size(17.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(if (state.isSubmitting) "Saving..." else "Save School Settings", color = Color.White, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        } else {
            item {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                            SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 56.dp, cornerRadius = 16.dp)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(state.school.schoolName.ifBlank { "i MS School Portal" }, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                                Text(state.school.address.ifBlank { "Address not set" }, fontSize = 12.sp, color = palette.textSecondary)
                            }
                        }

                        HorizontalDivider(color = palette.border)

                        ProfileInfoRow(Icons.Rounded.Call, "Phone", state.school.phone.ifBlank { "N/A" })
                        ProfileInfoRow(Icons.Rounded.Email, "Email", state.school.email.ifBlank { "N/A" })
                        ProfileInfoRow(Icons.Rounded.Business, "Board & Medium", "${state.school.board.ifBlank { "N/A" }} · ${state.school.medium.ifBlank { "N/A" }}")
                        ProfileInfoRow(Icons.Rounded.LocationOn, "Reg & Estd", "Reg: ${state.school.regNo.ifBlank { "N/A" }} · Estd: ${state.school.estdYear.ifBlank { "N/A" }}")
                        ProfileInfoRow(Icons.Rounded.Badge, "Principal", state.school.principalName.ifBlank { "N/A" })
                        ProfileInfoRow(Icons.Rounded.Key, "School UPI ID", state.school.upiId.ifBlank { "Not configured (Edit to enable UPI QR)" })
                    }
                }
            }
        }

        if (isAdmin) {
            item {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Admin Security & Maintenance", fontSize = 15.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(palette.cardAlt)
                                .border(1.dp, palette.border, RoundedCornerShape(16.dp))
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Rounded.Fingerprint, null, tint = palette.hotPink, modifier = Modifier.size(20.dp))
                                Column {
                                    Text("Fingerprint App Lock", fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    Text("Ask fingerprint when opening app", fontSize = 10.5.sp, color = palette.textMuted)
                                }
                            }
                            Switch(
                                checked = state.biometricLockEnabled,
                                onCheckedChange = onToggleBiometricLock,
                                colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = palette.hotPink)
                            )
                        }
                        OutlinedButton(
                            onClick = { showPasswordDialog = true },
                            shape = CircleShape,
                            border = BorderStroke(1.2.dp, palette.textPrimary),
                            modifier = Modifier.fillMaxWidth().height(44.dp)
                        ) {
                            Icon(Icons.Rounded.Key, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Change Admin Password", fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        }

                        Button(
                            onClick = { showResetDialog = true },
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.roseTintBg, contentColor = palette.roseText),
                            modifier = Modifier.fillMaxWidth().height(44.dp)
                        ) {
                            Icon(Icons.Rounded.RestartAlt, null, modifier = Modifier.size(17.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("System Reset (Password Protected)", fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(10.dp)) }
    }

    if (showPasswordDialog) {
        ChangeAdminPasswordDialog(
            isSubmitting = state.isSubmitting,
            onDismiss = { showPasswordDialog = false },
            onSave = { pw -> onChangePassword(pw) { showPasswordDialog = false } }
        )
    }

    if (showResetDialog) {
        SystemResetDialog(
            state = state,
            onDismiss = { showResetDialog = false },
            onExecute = { pw, txt, sel ->
                onSystemReset(pw, txt, sel) { showResetDialog = false }
            }
        )
    }
}

@Composable
private fun ProfileInfoRow(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, value: String) {
    val palette = LocalImsPalette.current
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Icon(icon, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
        Column {
            Text(label, fontSize = 10.sp, color = palette.textMuted, fontWeight = FontWeight.Bold)
            Text(value, fontSize = 12.5.sp, color = palette.textPrimary, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun ChangeAdminPasswordDialog(
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSave: (String) -> Unit
) {
    val palette = LocalImsPalette.current
    var pw by remember { mutableStateOf("") }
    var confirmPw by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = { Text("Change Admin Password", fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (err != null) Text(err!!, fontSize = 11.sp, color = palette.roseText, fontWeight = FontWeight.Bold)
                OutlinedTextField(value = pw, onValueChange = { pw = it; err = null }, label = { Text("New Password (min 6)") }, visualTransformation = PasswordVisualTransformation(), singleLine = true)
                OutlinedTextField(value = confirmPw, onValueChange = { confirmPw = it; err = null }, label = { Text("Confirm Password") }, visualTransformation = PasswordVisualTransformation(), singleLine = true)
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    when {
                        pw.length < 6 -> err = "Minimum 6 characters required!"
                        pw != confirmPw -> err = "Passwords do not match!"
                        else -> onSave(pw)
                    }
                },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) { Text(if (isSubmitting) "Updating..." else "Update", color = Color.White, fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) } }
    )
}

@Composable
private fun SystemResetDialog(
    state: AppUiState,
    onDismiss: () -> Unit,
    onExecute: (String, String, ResetSelection) -> Unit
) {
    val palette = LocalImsPalette.current
    var sel by remember { mutableStateOf(ResetSelection(students = true, erpTransactions = true, attendance = true, marksheets = true)) }
    var adminPass by remember { mutableStateOf("") }
    var confirmText by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Rounded.Warning, null, tint = Color(0xFFE11D48), modifier = Modifier.size(22.dp))
                Text("System Data Reset", fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.roseText)
            }
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("Select modules to wipe permanently:", fontSize = 11.5.sp, color = palette.textSecondary)
                ResetCheckRow("Students (${state.students.size})", sel.students) { sel = sel.copy(students = it) }
                ResetCheckRow("Fee Transactions (${state.transactions.size})", sel.erpTransactions) { sel = sel.copy(erpTransactions = it) }
                ResetCheckRow("Attendance Records", sel.attendance) { sel = sel.copy(attendance = it) }
                ResetCheckRow("Exam Marksheets", sel.marksheets) { sel = sel.copy(marksheets = it) }
                ResetCheckRow("School Notices (${state.notices.size})", sel.notices) { sel = sel.copy(notices = it) }
                ResetCheckRow("Staff & Teachers (${state.staffList.size})", sel.staff) { sel = sel.copy(staff = it) }
                ResetCheckRow("Class & Fee Configs", sel.classConfigs) { sel = sel.copy(classConfigs = it) }
                ResetCheckRow("School Profile Branding", sel.schoolSettings) { sel = sel.copy(schoolSettings = it) }

                HorizontalDivider(color = palette.border, modifier = Modifier.padding(vertical = 4.dp))
                OutlinedTextField(
                    value = adminPass,
                    onValueChange = { adminPass = it },
                    label = { Text("Admin Password *") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = confirmText,
                    onValueChange = { confirmText = it },
                    label = { Text("Type RESET to confirm *") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onExecute(adminPass, confirmText, sel) },
                enabled = !state.isSubmitting && sel.hasAnySelected && confirmText.trim().equals("RESET", ignoreCase = true) && adminPass.isNotBlank(),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE11D48))
            ) { Text(if (state.isSubmitting) "Resetting..." else "Confirm Reset", color = Color.White, fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) } }
    )
}

@Composable
private fun ResetCheckRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    val palette = LocalImsPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onChange(!checked) },
        verticalAlignment = Alignment.CenterVertically
    ) {
        Checkbox(
            checked = checked,
            onCheckedChange = onChange,
            colors = CheckboxDefaults.colors(checkedColor = Color(0xFFE11D48))
        )
        Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
    }
}
