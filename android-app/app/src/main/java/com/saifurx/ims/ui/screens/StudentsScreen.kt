package com.saifurx.ims.ui.screens

import android.app.DatePickerDialog
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Upload
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.PersonAvatar
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import androidx.compose.material.icons.rounded.CheckBox
import androidx.compose.material.icons.rounded.CheckBoxOutlineBlank
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Close
import androidx.compose.runtime.LaunchedEffect
import kotlinx.coroutines.launch
import java.util.Calendar
import java.util.Locale

@Composable
fun StudentsScreen(
    state: AppUiState,
    initialClassFilter: String = "All",
    onInspectStudent: ((StudentRecord) -> Unit)? = null,
    onSaveStudent: (StudentRecord, Boolean, () -> Unit) -> Unit,
    onUpdateStatus: (StudentRecord, String, String, () -> Unit) -> Unit,
    onDeleteStudent: (StudentRecord) -> Unit,
    onPromoteClass: (String) -> Unit,
    onImportCsvText: (String) -> Unit,
    onToast: (String, Boolean) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val isTeacher = state.session?.role == UserRole.TEACHER

    var statusTab by remember { mutableStateOf("Active") }
    var searchQuery by remember { mutableStateOf("") }
    var selectedClass by remember { mutableStateOf(initialClassFilter.ifBlank { "All" }) }
    LaunchedEffect(initialClassFilter) {
        selectedClass = initialClassFilter.ifBlank { "All" }
    }
    var selectMode by remember { mutableStateOf(false) }
    var selectedIds by remember { mutableStateOf(setOf<String>()) }

    var showFormDialog by remember { mutableStateOf(false) }
    var editingStudent by remember { mutableStateOf<StudentRecord?>(null) }
    var statusTarget by remember { mutableStateOf<StudentRecord?>(null) }
    var certTarget by remember { mutableStateOf<StudentRecord?>(null) }
    var deleteTarget by remember { mutableStateOf<StudentRecord?>(null) }
    var promoteConfirmClass by remember { mutableStateOf<String?>(null) }

    val csvImportLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            try {
                val text = context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }.orEmpty()
                if (text.isNotBlank()) onImportCsvText(text)
                else onToast("CSV file is empty.", true)
            } catch (_: Exception) {
                onToast("Unable to read CSV file.", true)
            }
        }
    }

    val filtered = remember(state.students, statusTab, searchQuery, selectedClass) {
        val q = searchQuery.trim().lowercase()
        state.students.filter { st ->
            val stOk = when (statusTab) {
                "Active" -> st.isActive
                "Passout" -> st.status.equals("Passout", ignoreCase = true)
                "Transferred" -> st.status.equals("Transferred", ignoreCase = true)
                else -> true
            }
            val clsOk = selectedClass == "All" || Formatters.isSameClass(st.studentClass, selectedClass)
            val qOk = q.isBlank() ||
                st.name.lowercase().contains(q) ||
                st.rollNo.toString().contains(q) ||
                st.uniqueId.lowercase().contains(q)
            stOk && clsOk && qOk
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Title & Add Student CTA
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text(
                        text = "Students ",
                        fontSize = 23.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.SansSerif,
                        color = palette.textPrimary
                    )
                    Text(
                        text = "Directory",
                        fontSize = 23.sp,
                        fontWeight = FontWeight.Bold,
                        
                        fontFamily = FontFamily.SansSerif,
                        color = palette.hotPink
                    )
                }
                Button(
                    onClick = {
                        editingStudent = null
                        showFormDialog = true
                    },
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                    modifier = Modifier.height(38.dp)
                ) {
                    Icon(Icons.Rounded.Add, null, tint = Color.White, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Admit", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        // Status Tabs: Active | Alumni | Transferred
        item {
            Row(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(palette.chipBg)
                    .border(1.dp, palette.border, CircleShape)
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                listOf("Active" to "Active", "Passout" to "Alumni", "Transferred" to "Transferred").forEach { (id, label) ->
                    val active = statusTab == id
                    val bg = when {
                        !active -> Color.Transparent
                        id == "Passout" -> Color(0xFF047857)
                        id == "Transferred" -> palette.hotPink
                        else -> palette.forestBg
                    }
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(bg)
                            .clickable { statusTab = id }
                            .padding(horizontal = 14.dp, vertical = 7.dp)
                    ) {
                        Text(
                            text = label,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (active) Color.White else palette.textSecondary
                        )
                    }
                }
            }
        }

        // Search Field
        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search name, roll, or Unique ID...", fontSize = 13.sp, color = palette.textMuted) },
                leadingIcon = { Icon(Icons.Rounded.Search, null, tint = palette.textMuted) },
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = palette.card,
                    unfocusedContainerColor = palette.card,
                    focusedBorderColor = palette.hotPink,
                    unfocusedBorderColor = palette.border,
                    focusedTextColor = palette.textPrimary,
                    unfocusedTextColor = palette.textPrimary
                ),
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Action Buttons Strip: Import CSV, Export CSV, Promote Class
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = { csvImportLauncher.launch(arrayOf("text/csv", "text/comma-separated-values", "text/plain", "*/*")) },
                    shape = CircleShape,
                    border = BorderStroke(1.dp, palette.border),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                    modifier = Modifier.height(34.dp)
                ) {
                    Icon(Icons.Rounded.Upload, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                    Spacer(modifier = Modifier.width(5.dp))
                    Text("Import CSV", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                }

                OutlinedButton(
                    onClick = {
                        if (filtered.isEmpty()) {
                            onToast("No student records available to export.", true)
                        } else {
                            val header = "Unique ID,Roll No,Student Name,Class,DOB,Father Name,Phone,Address,Status"
                            val rows = filtered.joinToString("\n") { st ->
                                listOf(
                                    st.uniqueId.ifBlank { "N/A" },
                                    st.rollNo.toString(),
                                    "\"${st.name.replace("\"", "'")}\"",
                                    st.studentClass,
                                    st.dob,
                                    "\"${st.fatherName.replace("\"", "'")}\"",
                                    st.phone,
                                    "\"${st.address.replace("\"", "'")}\"",
                                    st.status.ifBlank { "Active" }
                                ).joinToString(",")
                            }
                            val msg = NativePdfEngine.saveCsvToDownloads(
                                context,
                                "Students_${statusTab}_${Formatters.todayIso()}.csv",
                                "$header\n$rows"
                            )
                            onToast(msg, false)
                        }
                    },
                    shape = CircleShape,
                    border = BorderStroke(1.dp, palette.border),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                    modifier = Modifier.height(34.dp)
                ) {
                    Icon(Icons.Rounded.Download, null, tint = palette.emeraldText, modifier = Modifier.size(14.dp))
                    Spacer(modifier = Modifier.width(5.dp))
                    Text("Export CSV (${filtered.size})", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                }

                OutlinedButton(
                    onClick = {
                        selectMode = !selectMode
                        if (!selectMode) selectedIds = emptySet()
                    },
                    shape = CircleShape,
                    border = BorderStroke(1.dp, if (selectMode) palette.hotPink else palette.border),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                    modifier = Modifier.height(34.dp)
                ) {
                    Icon(
                        if (selectMode) Icons.Rounded.Close else Icons.Rounded.CheckBoxOutlineBlank,
                        null,
                        tint = if (selectMode) palette.hotPink else palette.textSecondary,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        if (selectMode) "Done (${selectedIds.size})" else "Select",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (selectMode) palette.hotPink else palette.textPrimary
                    )
                }

                if (selectedClass != "All" && statusTab == "Active") {
                    Button(
                        onClick = { promoteConfirmClass = selectedClass },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                        modifier = Modifier.height(34.dp)
                    ) {
                        Icon(Icons.Rounded.ArrowUpward, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Promote $selectedClass", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color(0xFFF6F6F3))
                    }
                }
            }
        }

        // Class Filter Chips
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                (listOf("All") + state.activeClasses).forEach { cls ->
                    val selected = selectedClass == cls
                    Surface(
                        shape = CircleShape,
                        color = if (selected) palette.forestBg else palette.card,
                        border = BorderStroke(1.dp, if (selected) palette.forestBg else palette.border),
                        modifier = Modifier
                            .clip(CircleShape)
                            .clickable { selectedClass = cls }
                    ) {
                        Text(
                            text = cls,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (selected) Color(0xFFF6F6F3) else palette.textSecondary,
                            modifier = Modifier.padding(horizontal = 13.dp, vertical = 7.dp)
                        )
                    }
                }
            }
        }

        if (selectMode && filtered.isNotEmpty()) {
            item {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = palette.forestBg,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val allSelected = selectedIds.size == filtered.size && filtered.isNotEmpty()
                        Text(
                            text = if (allSelected) "Clear all" else "Select all (${filtered.size})",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF5EEAD4),
                            modifier = Modifier
                                .clip(CircleShape)
                                .clickable {
                                    selectedIds = if (allSelected) emptySet() else filtered.map { it.id }.toSet()
                                }
                                .padding(horizontal = 8.dp, vertical = 5.dp)
                        )
                        if (selectedIds.isNotEmpty()) {
                            val chosen = filtered.filter { selectedIds.contains(it.id) }
                            Row(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(Color(0x26FFFFFF))
                                    .clickable {
                                        onToast("Generating ${chosen.size} ID cards (9/A4)...", false)
                                        scope.launch {
                                            val msg = NativePdfEngine.generateAndPrintBulkPvcIdCards(context, state.school, chosen)
                                            onToast(msg, false)
                                        }
                                    }
                                    .padding(horizontal = 11.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(Icons.Rounded.Badge, null, tint = Color.White, modifier = Modifier.size(13.dp))
                                Text("ID Sheet (${chosen.size})", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            }
                            Row(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(Color(0x26FFFFFF))
                                    .clickable {
                                        val header = "Unique ID,Roll No,Student Name,Class,DOB,Father Name,Phone,Address,Status"
                                        val rows = chosen.joinToString("\n") { s ->
                                            val safeName = s.name.replace("\"", "'")
                                            val safeFather = s.fatherName.replace("\"", "'")
                                            val safeAddr = s.address.replace("\"", "'")
                                            listOf(
                                                s.uniqueId.ifBlank { "N/A" },
                                                s.rollNo.toString(),
                                                "\"$safeName\"",
                                                s.studentClass,
                                                s.dob,
                                                "\"$safeFather\"",
                                                s.phone,
                                                "\"$safeAddr\"",
                                                s.status.ifBlank { "Active" }
                                            ).joinToString(",")
                                        }
                                        val msg = NativePdfEngine.saveCsvToDownloads(context, "Selected_Students_${Formatters.todayIso()}.csv", "$header\n$rows")
                                        onToast(msg, false)
                                    }
                                    .padding(horizontal = 11.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(Icons.Rounded.Download, null, tint = Color.White, modifier = Modifier.size(13.dp))
                                Text("CSV (${chosen.size})", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            }
                        }
                    }
                }
            }
        }

        if (filtered.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    FloatingEmptyState(
                        icon = Icons.Rounded.People,
                        title = "No students found",
                        subtitle = if (selectedClass != "All") "No records in $selectedClass yet." else "Admit your first student or import a CSV sheet."
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { editingStudent = null; showFormDialog = true },
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                        ) {
                            Icon(Icons.Rounded.Add, null, tint = Color.White, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Admit student", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        OutlinedButton(
                            onClick = { csvImportLauncher.launch(arrayOf("text/csv", "text/comma-separated-values", "text/plain", "*/*")) },
                            shape = CircleShape,
                            border = BorderStroke(1.dp, palette.border)
                        ) {
                            Icon(Icons.Rounded.Upload, null, tint = palette.hotPink, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Import CSV", color = palette.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        } else {
            itemsIndexed(filtered, key = { idx, it -> "${it.id}_$idx" }) { _, st ->
                val isChecked = selectedIds.contains(st.id)
                StudentDetailCard(
                    student = st,
                    statusTab = statusTab,
                    canDelete = !isTeacher,
                    selectMode = selectMode,
                    isSelected = isChecked,
                    onToggleSelect = {
                        selectedIds = if (isChecked) selectedIds - st.id else selectedIds + st.id
                    },
                    onInspect = { onInspectStudent?.invoke(st) },
                    onCall = { phone ->
                        context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone")))
                    },
                    onEdit = {
                        editingStudent = st
                        showFormDialog = true
                    },
                    onStatus = { statusTarget = st },
                    onCertificate = { certTarget = st },
                    onPrintTc = {
                        onToast("Preparing TC PDF...", false)
                        scope.launch {
                            val msg = NativePdfEngine.generateAndPrintTC(context, state.school, st)
                            onToast(msg, false)
                        }
                    },
                    onDelete = { deleteTarget = st }
                )
            }
        }

        item { Spacer(modifier = Modifier.height(10.dp)) }
    }

    if (showFormDialog) {
        StudentAdmissionDialog(
            initial = editingStudent,
            knownClasses = state.allKnownClasses,
            nextRollProvider = { cls -> state.nextRollForClass(cls) },
            isSubmitting = state.isSubmitting,
            onDismiss = { showFormDialog = false },
            onSave = { rec, isEdit ->
                onSaveStudent(rec, isEdit) { showFormDialog = false }
            }
        )
    }

    statusTarget?.let { st ->
        StudentStatusDialog(
            student = st,
            isSubmitting = state.isSubmitting,
            onDismiss = { statusTarget = null },
            onConfirm = { action, reason ->
                onUpdateStatus(st, action, reason) { statusTarget = null }
            }
        )
    }

    certTarget?.let { st ->
        var certType by remember(st.id) { mutableStateOf("BONAFIDE") }
        var purpose by remember(st.id) { mutableStateOf("Scholarship / Bank Account / Official Verification") }
        AlertDialog(
            onDismissRequest = { certTarget = null },
            containerColor = palette.card,
            title = {
                Text(
                    "Generate Official Certificate",
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.SansSerif,
                    color = palette.textPrimary
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("${st.name} (${st.studentClass} · Roll #${st.rollNo})", fontSize = 12.sp, color = palette.textSecondary)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("BONAFIDE" to "Bonafide", "CHARACTER" to "Character").forEach { (id, lbl) ->
                            val sel = certType == id
                            Surface(
                                shape = CircleShape,
                                color = if (sel) palette.forestBg else palette.chipBg,
                                modifier = Modifier.weight(1f).clip(CircleShape).clickable { certType = id }
                            ) {
                                Text(
                                    lbl,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (sel) Color(0xFFF6F6F3) else palette.textSecondary,
                                    modifier = Modifier.padding(vertical = 9.dp, horizontal = 10.dp)
                                )
                            }
                        }
                    }
                    if (certType == "BONAFIDE") {
                        OutlinedTextField(
                            value = purpose,
                            onValueChange = { purpose = it },
                            label = { Text("Purpose (e.g. Scholarship / Bank / Aadhaar)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val target = st
                        val cType = certType
                        val pText = purpose
                        certTarget = null
                        onToast("Generating $cType Certificate PDF...", false)
                        scope.launch {
                            val msg = NativePdfEngine.generateAndPrintCertificate(context, state.school, target, cType, pText)
                            onToast(msg, false)
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) {
                    Text("Print / Save PDF", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { certTarget = null }) { Text("Cancel", color = palette.textSecondary) }
            }
        )
    }

    deleteTarget?.let { st ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            containerColor = palette.card,
            title = { Text("Delete Student?", fontWeight = FontWeight.Bold, color = palette.textPrimary) },
            text = {
                Text(
                    "Permanently delete ${st.name} (${st.studentClass}) along with all fee, attendance, and exam records?",
                    fontSize = 13.sp,
                    color = palette.textSecondary
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteStudent(st)
                        deleteTarget = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE11D48))
                ) {
                    Text("Delete", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { deleteTarget = null }) { Text("Cancel", color = palette.textSecondary) }
            }
        )
    }

    promoteConfirmClass?.let { cls ->
        val next = if (Formatters.isSameClass(cls, "Class 12")) "Passout (Alumni)" else (Formatters.NEXT_CLASS_MAP[cls] ?: "Higher Class")
        AlertDialog(
            onDismissRequest = { promoteConfirmClass = null },
            containerColor = palette.card,
            title = { Text("Promote $cls?", fontWeight = FontWeight.Bold, color = palette.textPrimary) },
            text = {
                Text(
                    "Promote all active students of $cls to $next?",
                    fontSize = 13.sp,
                    color = palette.textSecondary
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onPromoteClass(cls)
                        promoteConfirmClass = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) {
                    Text("Confirm Promote", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { promoteConfirmClass = null }) { Text("Cancel", color = palette.textSecondary) }
            }
        )
    }
}

@Composable
private fun StudentDetailCard(
    student: StudentRecord,
    statusTab: String,
    canDelete: Boolean,
    selectMode: Boolean = false,
    isSelected: Boolean = false,
    onToggleSelect: () -> Unit = {},
    onInspect: () -> Unit = {},
    onCall: (String) -> Unit,
    onEdit: () -> Unit,
    onStatus: () -> Unit,
    onCertificate: () -> Unit,
    onPrintTc: () -> Unit,
    onDelete: () -> Unit
) {
    val palette = LocalImsPalette.current
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .clickable { if (selectMode) onToggleSelect() else onInspect() },
        shape = RoundedCornerShape(18.dp),
        color = if (isSelected) palette.pinkTintBg else palette.card,
        border = BorderStroke(if (isSelected) 1.4.dp else 0.8.dp, if (isSelected) palette.hotPink else palette.border),
        shadowElevation = 0.dp
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (selectMode) {
                    Icon(
                        imageVector = if (isSelected) Icons.Rounded.CheckBox else Icons.Rounded.CheckBoxOutlineBlank,
                        contentDescription = "Select",
                        tint = if (isSelected) palette.hotPink else palette.textMuted,
                        modifier = Modifier.size(22.dp)
                    )
                }
                PersonAvatar(photoUrl = student.photoUrl, size = 46.dp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = student.name,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${student.studentClass} · Roll #${student.rollNo} · ID: ${student.uniqueId.ifBlank { "N/A" }}",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = palette.pinkTintText,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    val extra = when (statusTab) {
                        "Passout" -> "Passout Year: ${student.passoutYear.ifBlank { "N/A" }}"
                        "Transferred" -> "Reason: ${student.tcReason.ifBlank { "Relocation" }}"
                        else -> "DOB: ${student.dob.ifBlank { "N/A" }} · ${student.phone.ifBlank { "No phone" }}"
                    }
                    Text(extra, fontSize = 11.sp, color = palette.textMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (statusTab == "Active") {
                    if (student.phone.isNotBlank()) {
                        SmallActionChip(
                            icon = Icons.Rounded.Call,
                            label = "Call",
                            bg = palette.emeraldTintBg,
                            fg = palette.emeraldText,
                            onClick = { onCall(student.phone) }
                        )
                    }
                    SmallActionChip(
                        icon = Icons.Rounded.Edit,
                        label = "Edit",
                        bg = palette.forestBg,
                        fg = Color(0xFFF6F6F3),
                        onClick = onEdit
                    )
                    SmallActionChip(
                        icon = Icons.Rounded.Print,
                        label = "Cert",
                        bg = palette.pinkTintBg,
                        fg = palette.pinkTintText,
                        onClick = onCertificate
                    )
                    SmallActionChip(
                        icon = Icons.Rounded.Description,
                        label = "TC",
                        bg = palette.chipBg,
                        fg = palette.textPrimary,
                        onClick = onStatus
                    )
                } else {
                    SmallActionChip(
                        icon = Icons.Rounded.Print,
                        label = "Print TC PDF",
                        bg = palette.forestBg,
                        fg = Color(0xFFF6F6F3),
                        onClick = onPrintTc
                    )
                }
                Spacer(modifier = Modifier.weight(1f))
                if (canDelete) {
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(palette.roseTintBg)
                            .clickable { onDelete() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Rounded.Delete, "Delete", tint = palette.roseText, modifier = Modifier.size(16.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun SmallActionChip(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    bg: Color,
    fg: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .clip(CircleShape)
            .background(bg)
            .clickable { onClick() }
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(icon, null, tint = fg, modifier = Modifier.size(13.dp))
        Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = fg)
    }
}

@Composable
private fun StudentAdmissionDialog(
    initial: StudentRecord?,
    knownClasses: List<String>,
    nextRollProvider: (String) -> Int,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSave: (StudentRecord, Boolean) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val isEditing = initial != null

    var name by remember { mutableStateOf(initial?.name.orEmpty()) }
    var studentClass by remember { mutableStateOf(initial?.studentClass?.ifBlank { "Class 1" } ?: "Class 1") }
    var customClass by remember { mutableStateOf("") }
    var addingCustom by remember { mutableStateOf(false) }
    var dob by remember { mutableStateOf(initial?.dob.orEmpty()) }
    var fatherName by remember { mutableStateOf(initial?.fatherName.orEmpty()) }
    var motherName by remember { mutableStateOf(initial?.motherName.orEmpty()) }
    var phone by remember { mutableStateOf(initial?.phone.orEmpty()) }
    var bloodGroup by remember { mutableStateOf(initial?.bloodGroup.orEmpty()) }
    var gender by remember { mutableStateOf(initial?.gender?.ifBlank { "Male" } ?: "Male") }
    var category by remember { mutableStateOf(initial?.category?.ifBlank { "General" } ?: "General") }
    var religion by remember { mutableStateOf(initial?.religion.orEmpty()) }
    var aadhar by remember { mutableStateOf(initial?.aadharNo.orEmpty()) }
    var photoUrl by remember { mutableStateOf(initial?.photoUrl.orEmpty()) }
    var address by remember { mutableStateOf(initial?.address.orEmpty()) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = {
            Text(
                text = if (isEditing) "Update Student Profile" else "New Student Admission",
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.SansSerif,
                color = palette.textPrimary
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Class * (Auto Roll #${if (isEditing) initial?.rollNo else nextRollProvider(studentClass)})",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = palette.textPrimary
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    knownClasses.forEach { cls ->
                        val sel = !addingCustom && Formatters.isSameClass(studentClass, cls)
                        Surface(
                            shape = CircleShape,
                            color = if (sel) palette.forestBg else palette.chipBg,
                            modifier = Modifier
                                .clip(CircleShape)
                                .clickable {
                                    addingCustom = false
                                    studentClass = cls
                                }
                        ) {
                            Text(
                                cls,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (sel) Color.White else palette.textSecondary,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    }
                    Surface(
                        shape = CircleShape,
                        color = if (addingCustom) palette.hotPink else palette.pinkTintBg,
                        modifier = Modifier
                            .clip(CircleShape)
                            .clickable { addingCustom = !addingCustom }
                    ) {
                        Text(
                            "+ Custom",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (addingCustom) Color.White else palette.pinkTintText,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }
                if (addingCustom) {
                    OutlinedTextField(
                        value = customClass,
                        onValueChange = { customClass = it; studentClass = it },
                        label = { Text("Custom Class Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Student Name *") }, singleLine = true, modifier = Modifier.fillMaxWidth())

                OutlinedTextField(
                    value = dob,
                    onValueChange = { dob = it },
                    label = { Text("Date of Birth (YYYY-MM-DD) *") },
                    trailingIcon = {
                        IconButton(onClick = {
                            val cal = Calendar.getInstance()
                            DatePickerDialog(
                                context,
                                { _, y, m, d -> dob = String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, d) },
                                cal.get(Calendar.YEAR) - 10, cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH)
                            ).show()
                        }) {
                            Icon(Icons.Rounded.CalendarToday, "Pick DOB", tint = palette.hotPink, modifier = Modifier.size(18.dp))
                        }
                    },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(value = fatherName, onValueChange = { fatherName = it }, label = { Text("Father's Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = motherName, onValueChange = { motherName = it }, label = { Text("Mother's Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("Guardian Mobile") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                // Gender chips
                Text("Gender", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("Male", "Female", "Other").forEach { g ->
                        val active = gender == g
                        Surface(
                            shape = CircleShape,
                            color = if (active) palette.forestBg else palette.chipBg,
                            modifier = Modifier.clip(CircleShape).clickable { gender = g }
                        ) {
                            Text(g, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color.White else palette.textSecondary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                        }
                    }
                }

                // Blood Group chips
                Text("Blood Group", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Formatters.BLOOD_GROUPS.forEach { bg ->
                        val active = bloodGroup == bg
                        Surface(
                            shape = CircleShape,
                            color = if (active) palette.hotPink else palette.chipBg,
                            modifier = Modifier.clip(CircleShape).clickable { bloodGroup = if (active) "" else bg }
                        ) {
                            Text(bg, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color.White else palette.textSecondary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
                        }
                    }
                }

                OutlinedTextField(value = category, onValueChange = { category = it }, label = { Text("Category (General/OBC/SC/ST)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = religion, onValueChange = { religion = it }, label = { Text("Religion") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = aadhar, onValueChange = { aadhar = it }, label = { Text("Govt ID / Aadhar No") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = photoUrl, onValueChange = { photoUrl = it }, label = { Text("Photo URL (Google Drive / Link)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = address, onValueChange = { address = it }, label = { Text("Residential Address") }, maxLines = 2, modifier = Modifier.fillMaxWidth())
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val rec = StudentRecord(
                        id = initial?.id ?: "",
                        uniqueId = initial?.uniqueId.orEmpty(),
                        rollNo = initial?.rollNo ?: nextRollProvider(studentClass),
                        name = name,
                        fatherName = fatherName,
                        motherName = motherName,
                        dob = dob,
                        studentClass = studentClass.ifBlank { "Class 1" },
                        phone = phone,
                        bloodGroup = bloodGroup,
                        address = address,
                        gender = gender,
                        photoUrl = photoUrl,
                        aadharNo = aadhar,
                        religion = religion,
                        category = category
                    )
                    onSave(rec, isEditing)
                },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) {
                Text(if (isSubmitting) "Saving..." else if (isEditing) "Update" else "Complete Admission", color = Color.White, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) }
        }
    )
}

@Composable
private fun StudentStatusDialog(
    student: StudentRecord,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onConfirm: (String, String) -> Unit
) {
    val palette = LocalImsPalette.current
    var action by remember { mutableStateOf("Transferred") }
    var reason by remember { mutableStateOf("Family Relocation") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = { Text("Update Status / Issue TC", fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("${student.name} (${student.studentClass} · Roll #${student.rollNo})", fontSize = 12.sp, color = palette.textSecondary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("Transferred" to "Transferred (TC)", "Passout" to "Passout (Alumni)").forEach { (id, lbl) ->
                        val active = action == id
                        Surface(
                            shape = CircleShape,
                            color = if (active) (if (id == "Transferred") palette.hotPink else palette.forestBg) else palette.chipBg,
                            modifier = Modifier.weight(1f).clip(CircleShape).clickable { action = id }
                        ) {
                            Text(
                                lbl,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (active) Color.White else palette.textSecondary,
                                modifier = Modifier.padding(vertical = 10.dp, horizontal = 8.dp)
                            )
                        }
                    }
                }
                if (action == "Transferred") {
                    OutlinedTextField(
                        value = reason,
                        onValueChange = { reason = it },
                        label = { Text("Reason for Transfer") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(action, reason) },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) {
                Text(if (isSubmitting) "Saving..." else "Confirm", color = Color.White, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) }
        }
    )
}
