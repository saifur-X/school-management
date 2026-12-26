package com.saifurx.ims.ui.screens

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
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material.icons.rounded.Work
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.ClassConfig
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.Permissions
import com.saifurx.ims.data.StaffRecord
import com.saifurx.ims.data.SubjectConfig
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.components.SectionHelpCard
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlin.math.roundToLong

// ==============================================================
// STAFF & TEACHERS + PER-TEACHER ACCESS CONTROL TOGGLES
// ==============================================================
@Composable
fun StaffScreen(
    state: AppUiState,
    onInspectStaff: ((StaffRecord) -> Unit)? = null,
    onSaveStaff: (StaffRecord, Map<String, Boolean>, () -> Unit) -> Unit,
    onUpdateStaffAccess: (String, Boolean, Map<String, Boolean>, () -> Unit) -> Unit,
    onDeleteStaff: (String) -> Unit
) {
    val palette = LocalImsPalette.current
    val isAdmin = state.session?.role == UserRole.ADMIN
    var visiblePassIds by remember { mutableStateOf(setOf<String>()) }
    var editingStaff by remember { mutableStateOf<StaffRecord?>(null) }
    var showStaffDialog by remember { mutableStateOf(false) }
    var accessModalStaff by remember { mutableStateOf<StaffRecord?>(null) }
    var deleteTarget by remember { mutableStateOf<StaffRecord?>(null) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { SectionHelpCard("staff") }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("Staff & ", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                    Text("Teachers", fontSize = 23.sp, fontWeight = FontWeight.Bold,  fontFamily = FontFamily.SansSerif, color = palette.hotPink)
                }
                if (isAdmin) {
                    Button(
                        onClick = { editingStaff = null; showStaffDialog = true },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                        modifier = Modifier.height(36.dp)
                    ) {
                        Icon(Icons.Rounded.Add, null, tint = Color.White, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Add Staff", color = Color.White, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        if (state.staffList.isEmpty()) {
            item {
                FloatingEmptyState(icon = Icons.Rounded.Work, title = "No staff or teachers added yet.")
            }
        } else {
            itemsIndexed(state.staffList, key = { idx, it -> "${it.id}_$idx" }) { _, stf ->
                val enabledCount = Permissions.countEnabled(stf)
                val showPw = visiblePassIds.contains(stf.id)

                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = palette.card,
                    border = BorderStroke(0.8.dp, palette.border),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .clickable(enabled = onInspectStaff != null) { onInspectStaff?.invoke(stf) }
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text(stf.name, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    if (!stf.isActive) {
                                        Box(modifier = Modifier.clip(CircleShape).background(palette.roseTintBg).padding(horizontal = 7.dp, vertical = 2.dp)) {
                                            Text("PAUSED", fontSize = 9.sp, fontWeight = FontWeight.ExtraBold, color = palette.roseText)
                                        }
                                    }
                                }
                                if (stf.staffIdCode.isNotBlank()) {
                                    Surface(shape = RoundedCornerShape(6.dp), color = palette.pinkTintBg, modifier = Modifier.padding(top = 2.dp)) {
                                        Text(
                                            "ID: ${stf.staffIdCode}",
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            fontFamily = FontFamily.Monospace,
                                            color = palette.pinkTintText,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                                Text("${stf.role} · Mobile: ${stf.phone}", fontSize = 11.5.sp, color = palette.textSecondary)
                            }
                            Text(
                                Formatters.formatInr(stf.salary.roundToLong()),
                                fontSize = 15.sp,
                                fontWeight = FontWeight.ExtraBold,
                                fontFamily = FontFamily.SansSerif,
                                color = palette.emeraldText
                            )
                        }

                        if (isAdmin) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                // Masked password pill
                                Row(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(palette.cardAlt)
                                        .border(1.dp, palette.border, CircleShape)
                                        .padding(start = 10.dp, end = 4.dp, top = 2.dp, bottom = 2.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = if (showPw) stf.password.ifBlank { "Not set" } else "••••••••",
                                        fontSize = 11.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.textPrimary
                                    )
                                    IconButton(
                                        onClick = {
                                            visiblePassIds = if (showPw) visiblePassIds - stf.id else visiblePassIds + stf.id
                                        },
                                        modifier = Modifier.size(28.dp)
                                    ) {
                                        Icon(
                                            if (showPw) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                            null,
                                            tint = palette.hotPink,
                                            modifier = Modifier.size(14.dp)
                                        )
                                    }
                                }

                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                    OutlinedButton(
                                        onClick = { accessModalStaff = stf },
                                        shape = CircleShape,
                                        border = BorderStroke(1.dp, palette.textPrimary),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                        modifier = Modifier.height(32.dp)
                                    ) {
                                        Icon(Icons.Rounded.Security, null, tint = palette.hotPink, modifier = Modifier.size(13.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("Access $enabledCount/9", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    }
                                    Box(
                                        modifier = Modifier.size(32.dp).clip(CircleShape).background(palette.forestBg).clickable {
                                            editingStaff = stf
                                            showStaffDialog = true
                                        },
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(Icons.Rounded.Edit, "Edit", tint = Color(0xFFF6F6F3), modifier = Modifier.size(15.dp))
                                    }
                                    Box(
                                        modifier = Modifier.size(32.dp).clip(CircleShape).background(palette.roseTintBg).clickable { deleteTarget = stf },
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(Icons.Rounded.Delete, "Delete", tint = palette.roseText, modifier = Modifier.size(15.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showStaffDialog) {
        StaffEditDialog(
            initial = editingStaff,
            isSubmitting = state.isSubmitting,
            onDismiss = { showStaffDialog = false },
            onSave = { stf, perms ->
                onSaveStaff(stf, perms) { showStaffDialog = false }
            }
        )
    }

    accessModalStaff?.let { stf ->
        StaffAccessControlDialog(
            staff = stf,
            isSubmitting = state.isSubmitting,
            onDismiss = { accessModalStaff = null },
            onSave = { active, perms ->
                onUpdateStaffAccess(stf.id, active, perms) { accessModalStaff = null }
            }
        )
    }

    deleteTarget?.let { stf ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            containerColor = palette.card,
            title = { Text("Remove Staff?", fontWeight = FontWeight.Bold, color = palette.textPrimary) },
            text = { Text("Permanently remove ${stf.name} from staff?", fontSize = 13.sp, color = palette.textSecondary) },
            confirmButton = {
                Button(
                    onClick = { onDeleteStaff(stf.id); deleteTarget = null },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE11D48))
                ) { Text("Delete", color = Color.White, fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text("Cancel", color = palette.textSecondary) } }
        )
    }
}

@Composable
private fun StaffEditDialog(
    initial: StaffRecord?,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSave: (StaffRecord, Map<String, Boolean>) -> Unit
) {
    val palette = LocalImsPalette.current
    var name by remember { mutableStateOf(initial?.name.orEmpty()) }
    var role by remember { mutableStateOf(initial?.role?.ifBlank { "Teacher" } ?: "Teacher") }
    var phone by remember { mutableStateOf(initial?.phone.orEmpty()) }
    var password by remember { mutableStateOf(initial?.password.orEmpty()) }
    var salaryStr by remember { mutableStateOf((initial?.salary ?: 0.0).roundToLong().toString()) }
    var perms by remember { mutableStateOf(if (initial != null) Permissions.resolve(initial) else Permissions.DEFAULT_TEACHER) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = {
            Text(
                if (initial != null) "Edit Staff Profile" else "Add New Teacher / Staff",
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.SansSerif,
                color = palette.textPrimary
            )
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Full Name *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Formatters.STAFF_ROLES.forEach { r ->
                        val active = role == r
                        Surface(
                            shape = CircleShape,
                            color = if (active) palette.forestBg else palette.chipBg,
                            modifier = Modifier.clip(CircleShape).clickable {
                                role = r
                                if (initial == null) perms = Permissions.presetForRole(r)
                            }
                        ) {
                            Text(r, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color.White else palette.textSecondary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp))
                        }
                    }
                }
                OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("Mobile Number (Backup Login) *") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = password, onValueChange = { password = it }, label = { Text(if (initial != null) "New Password (blank keeps current)" else "Login Password *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Text(
                    text = if (initial?.staffIdCode?.isNotBlank() == true) "Unique Login ID: ${initial.staffIdCode}" else "A unique 3-letter school-prefixed Teacher ID (e.g. DPST26001) will be generated automatically.",
                    fontSize = 11.sp,
                    color = palette.pinkTintText
                )
                OutlinedTextField(value = salaryStr, onValueChange = { salaryStr = it }, label = { Text("Monthly Salary (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.fillMaxWidth())
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val rec = StaffRecord(
                        id = initial?.id ?: "",
                        staffIdCode = initial?.staffIdCode.orEmpty(),
                        name = name,
                        role = role,
                        phone = phone,
                        password = password,
                        passwordHash = initial?.passwordHash.orEmpty(),
                        salary = salaryStr.toDoubleOrNull() ?: 0.0,
                        status = initial?.status ?: "Active"
                    )
                    onSave(rec, perms)
                },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) {
                Text(if (isSubmitting) "Saving..." else "Save Staff", color = Color.White, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) } }
    )
}

@Composable
private fun StaffAccessControlDialog(
    staff: StaffRecord,
    isSubmitting: Boolean,
    onDismiss: () -> Unit,
    onSave: (Boolean, Map<String, Boolean>) -> Unit
) {
    val palette = LocalImsPalette.current
    var isActive by remember { mutableStateOf(staff.isActive) }
    var perms by remember { mutableStateOf(Permissions.resolve(staff)) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = {
            Column {
                Text("Access Control: ${staff.name}", fontSize = 17.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                Text("${perms.values.count { it }}/${Permissions.MODULES.size} modules enabled", fontSize = 11.sp, color = palette.pinkTintText, fontWeight = FontWeight.Bold)
            }
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Account Active Toggle
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(palette.forestBg)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Login Account Active", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color(0xFFFFFFFF))
                        Text(if (isActive) "Teacher can login" else "Account paused", fontSize = 10.sp, color = Color(0xFFCBD5E1))
                    }
                    Switch(
                        checked = isActive,
                        onCheckedChange = { isActive = it },
                        colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = palette.hotPink)
                    )
                }

                // 1-Tap Role Presets
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(
                        "Teacher" to Permissions.DEFAULT_TEACHER,
                        "Accountant" to Permissions.ACCOUNTANT_PRESET,
                        "Attend Only" to Permissions.ATTENDANCE_ONLY_PRESET,
                        "All Access" to Permissions.FULL_ACCESS_PRESET
                    ).forEach { (label, preset) ->
                        Surface(
                            shape = CircleShape,
                            color = palette.chipBg,
                            modifier = Modifier.clip(CircleShape).clickable { perms = preset }
                        ) {
                            Text(label, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
                        }
                    }
                }

                HorizontalDivider(color = palette.border)

                // Individual 9 Module Toggles
                Permissions.MODULES.forEach { mod ->
                    val on = perms[mod.key] == true
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (on) palette.cardAlt else palette.canvas)
                            .border(1.dp, palette.border, RoundedCornerShape(14.dp))
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(mod.label, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            Text(mod.desc, fontSize = 10.sp, color = palette.textMuted)
                        }
                        Switch(
                            checked = on,
                            onCheckedChange = { perms = perms + (mod.key to it) },
                            colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = palette.hotPink)
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onSave(isActive, perms) },
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) {
                Text(if (isSubmitting) "Saving..." else "Save Permissions", color = Color.White, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) } }
    )
}

// ==============================================================
// CLASS & FEE CONFIGURATION SCREEN
// ==============================================================
@Composable
fun ClassConfigScreen(
    state: AppUiState,
    onSaveConfig: (ClassConfig) -> Unit
) {
    val palette = LocalImsPalette.current
    var selectedClass by remember { mutableStateOf("Class 1") }
    var academicYear by remember { mutableStateOf("2026") }
    var startMonth by remember { mutableStateOf(1) }
    var subjects by remember { mutableStateOf(listOf<SubjectConfig>()) }
    var admFee by remember { mutableStateOf("1000") }
    var tuiFee by remember { mutableStateOf("500") }
    var ex1Fee by remember { mutableStateOf("200") }
    var ex2Fee by remember { mutableStateOf("200") }
    var ex3Fee by remember { mutableStateOf("200") }
    var custFee by remember { mutableStateOf("0") }

    LaunchedEffect(selectedClass, state.classConfigs) {
        val cfg = state.findClassConfig(selectedClass)
        academicYear = cfg?.academicYear ?: "2026"
        startMonth = cfg?.startMonth ?: 1
        subjects = cfg?.subjects ?: emptyList()
        admFee = (cfg?.admissionFee ?: 1000.0).roundToLong().toString()
        tuiFee = (cfg?.tuitionFee ?: 500.0).roundToLong().toString()
        ex1Fee = (cfg?.exam1Fee ?: 200.0).roundToLong().toString()
        ex2Fee = (cfg?.exam2Fee ?: 200.0).roundToLong().toString()
        ex3Fee = (cfg?.exam3Fee ?: 200.0).roundToLong().toString()
        custFee = (cfg?.customFee ?: 0.0).roundToLong().toString()
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { SectionHelpCard("class_config") }

        item {
            Row(verticalAlignment = Alignment.Bottom) {
                Text("Academic & ", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                Text("Fee Config", fontSize = 23.sp, fontWeight = FontWeight.Bold,  fontFamily = FontFamily.SansSerif, color = palette.hotPink)
            }
        }

        // Class selector pills
        item {
            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                state.allKnownClasses.forEach { cls ->
                    val active = Formatters.isSameClass(selectedClass, cls)
                    Surface(
                        shape = CircleShape,
                        color = if (active) palette.forestBg else palette.card,
                        border = BorderStroke(1.dp, if (active) palette.forestBg else palette.border),
                        modifier = Modifier.clip(CircleShape).clickable { selectedClass = cls }
                    ) {
                        Text(cls, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (active) Color(0xFFF6F6F3) else palette.textSecondary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp))
                    }
                }
            }
        }

        // Session & Subjects Card
        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Session & Subjects ($selectedClass)", fontSize = 15.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                    OutlinedTextField(value = academicYear, onValueChange = { academicYear = it }, label = { Text("Academic Year") }, singleLine = true, modifier = Modifier.fillMaxWidth())

                    Text("Session Start Month: ${Formatters.MONTHS_FULL[(startMonth - 1).coerceIn(0, 11)]}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Formatters.MONTHS_SHORT.forEachIndexed { idx, m ->
                            val active = startMonth == idx + 1
                            Surface(
                                shape = CircleShape,
                                color = if (active) palette.hotPink else palette.chipBg,
                                modifier = Modifier.clip(CircleShape).clickable { startMonth = idx + 1 }
                            ) {
                                Text(m, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color.White else palette.textSecondary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
                            }
                        }
                    }

                    HorizontalDivider(color = palette.border)
                    Text("Subjects (Name · Oral Max · Theory Max)", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)

                    subjects.forEachIndexed { idx, sub ->
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedTextField(
                                value = sub.name,
                                onValueChange = { v ->
                                    subjects = subjects.toMutableList().also { it[idx] = sub.copy(name = v) }
                                },
                                placeholder = { Text("Subject", fontSize = 11.sp) },
                                singleLine = true,
                                modifier = Modifier.weight(1f)
                            )
                            OutlinedTextField(
                                value = sub.oral.toString(),
                                onValueChange = { v ->
                                    subjects = subjects.toMutableList().also { it[idx] = sub.copy(oral = v.toIntOrNull() ?: 0) }
                                },
                                label = { Text("O", fontSize = 10.sp) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.width(56.dp)
                            )
                            OutlinedTextField(
                                value = sub.theory.toString(),
                                onValueChange = { v ->
                                    subjects = subjects.toMutableList().also { it[idx] = sub.copy(theory = v.toIntOrNull() ?: 0) }
                                },
                                label = { Text("T", fontSize = 10.sp) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.width(56.dp)
                            )
                            Box(
                                modifier = Modifier.size(32.dp).clip(CircleShape).background(palette.roseTintBg).clickable {
                                    subjects = subjects.toMutableList().also { it.removeAt(idx) }
                                },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Delete, null, tint = palette.roseText, modifier = Modifier.size(15.dp))
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { subjects = subjects + SubjectConfig("", 20, 80) },
                        shape = CircleShape,
                        border = BorderStroke(1.2.dp, palette.textPrimary),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Rounded.Add, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Add Subject", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                    }
                }
            }
        }

        // Default Fee Structure Card
        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Default Fee Structure (₹)", fontSize = 15.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = admFee, onValueChange = { admFee = it }, label = { Text("Admission ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.weight(1f))
                        OutlinedTextField(value = tuiFee, onValueChange = { tuiFee = it }, label = { Text("Monthly Tuition ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = ex1Fee, onValueChange = { ex1Fee = it }, label = { Text("Term 1 Exam ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.weight(1f))
                        OutlinedTextField(value = ex2Fee, onValueChange = { ex2Fee = it }, label = { Text("Term 2 Exam ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = ex3Fee, onValueChange = { ex3Fee = it }, label = { Text("Term 3 Exam ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.weight(1f))
                        OutlinedTextField(value = custFee, onValueChange = { custFee = it }, label = { Text("Custom / Misc ₹") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.weight(1f))
                    }
                }
            }
        }

        item {
            Button(
                onClick = {
                    onSaveConfig(
                        ClassConfig(
                            className = selectedClass,
                            academicYear = academicYear,
                            startMonth = startMonth,
                            subjects = subjects.filter { it.name.isNotBlank() },
                            admissionFee = admFee.toDoubleOrNull() ?: 0.0,
                            tuitionFee = tuiFee.toDoubleOrNull() ?: 0.0,
                            exam1Fee = ex1Fee.toDoubleOrNull() ?: 0.0,
                            exam2Fee = ex2Fee.toDoubleOrNull() ?: 0.0,
                            exam3Fee = ex3Fee.toDoubleOrNull() ?: 0.0,
                            customFee = custFee.toDoubleOrNull() ?: 0.0
                        )
                    )
                },
                enabled = !state.isSubmitting,
                shape = CircleShape,
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Icon(Icons.Rounded.Save, null, tint = Color.White, modifier = Modifier.size(17.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text(if (state.isSubmitting) "Saving..." else "Save Configuration for $selectedClass", color = Color.White, fontWeight = FontWeight.Bold)
            }
        }

        item { Spacer(modifier = Modifier.height(10.dp)) }
    }
}
