package com.saifurx.ims.ui.screens

import android.app.DatePickerDialog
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AssignmentInd
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.saifurx.ims.data.AdmitCardConfig
import com.saifurx.ims.data.AdmitCardSubjectSlot
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.ImageUrlHelper
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.PersonAvatar
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlinx.coroutines.launch
import java.util.Calendar
import java.util.Locale

@Composable
fun AdmitCardScreen(
    state: AppUiState,
    onToast: (String, Boolean) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var selectedClass by remember { mutableStateOf(state.activeClasses.firstOrNull().orEmpty()) }
    var selectedStudentId by remember { mutableStateOf<String?>(null) }
    var examName by remember { mutableStateOf("Annual Examination 2026") }
    var startDate by remember { mutableStateOf(Formatters.todayIso()) }
    var timing by remember { mutableStateOf("10:30 AM - 01:30 PM") }
    var venue by remember { mutableStateOf("Main School Campus") }
    var schedule by remember { mutableStateOf(listOf<AdmitCardSubjectSlot>()) }
    var isPrinting by remember { mutableStateOf(false) }

    LaunchedEffect(state.activeClasses) {
        if (selectedClass.isBlank() && state.activeClasses.isNotEmpty()) {
            selectedClass = state.activeClasses.first()
        }
    }

    LaunchedEffect(selectedClass, state.classConfigs) {
        val subs = state.subjectsForClass(selectedClass)
        schedule = subs.map { AdmitCardSubjectSlot(subject = it.name, date = "", time = "") }
    }

    val classStudents = remember(selectedClass, state.activeStudents) {
        state.activeStudents.filter { Formatters.isSameClass(it.studentClass, selectedClass) }
    }
    val selectedStudent = remember(selectedStudentId, classStudents) {
        classStudents.firstOrNull { it.id == selectedStudentId } ?: classStudents.firstOrNull()
    }

    val currentConfig = AdmitCardConfig(
        examName = examName.ifBlank { "Examination" },
        startDate = startDate,
        timing = timing,
        venue = venue,
        schedule = schedule
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.Bottom) {
                Text("Exam ", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif, color = palette.textPrimary)
                Text("Admit Cards", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontStyle = FontStyle.Italic, fontFamily = FontFamily.Serif, color = palette.hotPink)
            }
        }

        // Exam Details Card
        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("1. SELECT CLASS & EXAM", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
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
                                Text(cls, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (sel) Color(0xFFF6EFE2) else palette.textSecondary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                            }
                        }
                    }

                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Term 1 Exam 2026", "Term 2 Exam 2026", "Annual Examination 2026").forEach { preset ->
                            Surface(
                                shape = CircleShape,
                                color = if (examName == preset) palette.hotPink else palette.chipBg,
                                modifier = Modifier.clip(CircleShape).clickable { examName = preset }
                            ) {
                                Text(preset, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = if (examName == preset) Color.White else palette.textSecondary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
                            }
                        }
                    }

                    OutlinedTextField(value = examName, onValueChange = { examName = it }, label = { Text("Examination Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = startDate,
                            onValueChange = { startDate = it },
                            label = { Text("Start Date") },
                            trailingIcon = {
                                IconButton(onClick = {
                                    val cal = Calendar.getInstance()
                                    DatePickerDialog(context, { _, y, m, d ->
                                        startDate = String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, d)
                                    }, cal.get(Calendar.YEAR), cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH)).show()
                                }) {
                                    Icon(Icons.Rounded.CalendarToday, "Date", tint = palette.hotPink, modifier = Modifier.size(16.dp))
                                }
                            },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(value = timing, onValueChange = { timing = it }, label = { Text("Exam Time") }, singleLine = true, modifier = Modifier.weight(1f))
                    }

                    OutlinedTextField(value = venue, onValueChange = { venue = it }, label = { Text("Venue / Exam Hall") }, singleLine = true, modifier = Modifier.fillMaxWidth())

                    // Optional Subject Dates
                    if (schedule.isNotEmpty()) {
                        HorizontalDivider(color = palette.border)
                        Text("SUBJECT SCHEDULE (OPTIONAL DATES)", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                        schedule.forEachIndexed { idx, slot ->
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(slot.subject, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                OutlinedTextField(
                                    value = slot.date,
                                    onValueChange = { v ->
                                        schedule = schedule.toMutableList().also { it[idx] = slot.copy(date = v) }
                                    },
                                    placeholder = { Text("DD/MM", fontSize = 10.sp) },
                                    singleLine = true,
                                    modifier = Modifier.width(96.dp)
                                )
                                OutlinedTextField(
                                    value = slot.time,
                                    onValueChange = { v ->
                                        schedule = schedule.toMutableList().also { it[idx] = slot.copy(time = v) }
                                    },
                                    placeholder = { Text("10:30 AM", fontSize = 10.sp) },
                                    singleLine = true,
                                    modifier = Modifier.width(96.dp)
                                )
                            }
                        }
                    }

                    HorizontalDivider(color = palette.border)
                    Text("2. SELECT STUDENT FOR PREVIEW", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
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
                FloatingEmptyState(
                    icon = Icons.Rounded.AssignmentInd,
                    title = "No students available for Admit Card generation."
                )
            }
        } else {
            // Live Print-Faithful Admit Card Preview (with School Logo + Watermark + Student Photo)
            item {
                val logoResolved = remember(state.school.logoUrl) { ImageUrlHelper.normalizeUrl(state.school.logoUrl, 400) }

                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = Color.White,
                    border = BorderStroke(2.dp, Color(0xFF16382B)),
                    shadowElevation = 6.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(modifier = Modifier.fillMaxWidth()) {
                        // Subtle School Logo Watermark behind card content
                        if (logoResolved != null) {
                            AsyncImage(
                                model = logoResolved,
                                contentDescription = null,
                                contentScale = ContentScale.Fit,
                                modifier = Modifier
                                    .size(160.dp)
                                    .align(Alignment.Center)
                                    .alpha(0.08f)
                            )
                        }

                        Column(modifier = Modifier.fillMaxWidth()) {
                            // Cream School Header
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(Color(0xFFF6EFE2))
                                    .padding(12.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 38.dp, cornerRadius = 10.dp)
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = (state.school.schoolName.ifBlank { "i MS SCHOOL" }).uppercase(),
                                            fontSize = 12.5.sp,
                                            fontWeight = FontWeight.Black,
                                            color = Color(0xFF16382B),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        if (state.school.address.isNotBlank()) {
                                            Text(
                                                text = state.school.address,
                                                fontSize = 9.sp,
                                                color = Color(0xFF486357),
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(Color(0xFF16382B))
                                        .padding(horizontal = 14.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = "ADMIT CARD — ${examName.uppercase()}",
                                        fontSize = 9.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color(0xFFF6EFE2),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            Box(modifier = Modifier.fillMaxWidth().height(2.5.dp).background(Color(0xFF881D3D)))

                            // Candidate Details + Real Photo
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.Top
                            ) {
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text(selectedStudent.name, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color(0xFF16382B))
                                    Text("${selectedStudent.studentClass} · Roll #${selectedStudent.rollNo} · ID: ${selectedStudent.uniqueId.ifBlank { "N/A" }}", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFF7A1634))
                                    Text("Father: ${selectedStudent.fatherName.ifBlank { "N/A" }}", fontSize = 10.5.sp, color = Color(0xFF334155))
                                    Text("DOB: ${selectedStudent.dob.ifBlank { "N/A" }}", fontSize = 10.5.sp, color = Color(0xFF334155))
                                    Text("Start: $startDate · $timing", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color(0xFF16382B))
                                    if (venue.isNotBlank()) {
                                        Text("Venue: $venue", fontSize = 10.sp, color = Color(0xFF475569))
                                    }
                                }
                                PersonAvatar(photoUrl = selectedStudent.photoUrl, size = 66.dp, borderColor = Color(0xFF16382B))
                            }

                            HorizontalDivider(color = Color(0x2616382B))

                            // Signatures Preview
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("Candidate", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFF475569))
                                Text("Exam Controller", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFF475569))
                                Text("Principal", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFF16382B))
                            }
                        }
                    }
                }
            }

            // Print Single & Bulk Action Buttons
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = {
                            if (isPrinting) return@Button
                            isPrinting = true
                            scope.launch {
                                try {
                                    val msg = NativePdfEngine.generateAndPrintAdmitCards(
                                        context, state.school, currentConfig, listOf(selectedStudent)
                                    )
                                    onToast(msg, false)
                                } finally {
                                    isPrinting = false
                                }
                            }
                        },
                        enabled = !isPrinting,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        if (isPrinting) {
                            CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Preparing Admit Card PDF...", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        } else {
                            Icon(Icons.Rounded.Print, null, tint = Color.White, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Print Student Admit Card PDF", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                    }

                    Button(
                        onClick = {
                            if (isPrinting || classStudents.isEmpty()) return@Button
                            isPrinting = true
                            scope.launch {
                                try {
                                    val msg = NativePdfEngine.generateAndPrintAdmitCards(
                                        context, state.school, currentConfig, classStudents
                                    )
                                    onToast(msg, false)
                                } finally {
                                    isPrinting = false
                                }
                            }
                        },
                        enabled = !isPrinting && classStudents.isNotEmpty(),
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            "Bulk Print All $selectedClass Admit Cards (${classStudents.size})",
                            color = Color(0xFFF6EFE2),
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(10.dp)) }
    }
}
