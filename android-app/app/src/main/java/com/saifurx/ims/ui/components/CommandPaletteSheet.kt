package com.saifurx.ims.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AssignmentInd
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.Business
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.EventAvailable
import androidx.compose.material.icons.rounded.Grade
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Work
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.NoticeRecord
import com.saifurx.ims.data.StaffRecord
import com.saifurx.ims.data.StudentRecord
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import kotlin.math.roundToLong

private data class PaletteResultItem(
    val group: String,
    val title: String,
    val subtitle: String,
    val badge: String,
    val icon: ImageVector,
    val tint: Color,
    val tintBg: Color,
    val onClick: () -> Unit
)

@Composable
fun CommandPaletteContent(
    state: AppUiState,
    onDismiss: () -> Unit,
    onInspectStudent: (StudentRecord) -> Unit,
    onInspectStaff: (StaffRecord) -> Unit,
    onOpenNotice: (NoticeRecord) -> Unit,
    onOpenUpiQueue: () -> Unit,
    onJumpSection: (String) -> Unit,
    onOpenNewNotice: () -> Unit,
    onSetTheme: (ThemePreference) -> Unit,
    onRefresh: () -> Unit
) {
    val palette = LocalImsPalette.current
    var query by remember { mutableStateOf("") }

    val allResults = remember(query, state.students, state.staffList, state.upiPayments, state.notices, palette.isDark) {
        val q = query.trim().lowercase()
        val list = mutableListOf<PaletteResultItem>()

        if (state.can("students") || state.can("erp") || state.can("attendance")) {
            val matchedStudents = state.activeStudents.filter { st ->
                q.isBlank() ||
                    st.name.lowercase().contains(q) ||
                    st.uniqueId.lowercase().contains(q) ||
                    st.rollNo.toString() == q ||
                    st.studentClass.lowercase().contains(q) ||
                    st.phone.contains(q)
            }.take(if (q.isBlank()) 4 else 8)
            matchedStudents.forEach { st ->
                list.add(
                    PaletteResultItem(
                        group = "Students",
                        title = st.name,
                        subtitle = "${st.studentClass} · Roll #${st.rollNo} · ID ${st.uniqueId.ifBlank { "N/A" }}",
                        badge = "360°",
                        icon = Icons.Rounded.Person,
                        tint = palette.hotPink,
                        tintBg = palette.pinkTintBg,
                        onClick = { onDismiss(); onInspectStudent(st) }
                    )
                )
            }
        }

        if (state.can("erp")) {
            val matchedUpi = state.upiPayments.filter { upi ->
                (q.isNotBlank() && (upi.utrNumber.lowercase().contains(q) || upi.studentName.lowercase().contains(q))) ||
                    (q.isBlank() && upi.status.equals("Pending", true))
            }.take(4)
            matchedUpi.forEach { upi ->
                list.add(
                    PaletteResultItem(
                        group = "UPI Verifications",
                        title = "${upi.studentName.ifBlank { "Student" }} · ₹${upi.amount.roundToLong()}",
                        subtitle = "${upi.feeType} · UTR ${upi.utrNumber}",
                        badge = upi.status,
                        icon = Icons.Rounded.QrCode2,
                        tint = if (upi.status.equals("Pending", true)) palette.amberText else palette.emeraldText,
                        tintBg = if (upi.status.equals("Pending", true)) palette.amberTintBg else palette.emeraldTintBg,
                        onClick = { onDismiss(); onOpenUpiQueue() }
                    )
                )
            }
        }

        if (state.can("staff") && q.isNotBlank()) {
            state.staffList.filter { stf ->
                stf.name.lowercase().contains(q) || stf.role.lowercase().contains(q) || stf.phone.contains(q)
            }.take(4).forEach { stf ->
                list.add(
                    PaletteResultItem(
                        group = "Staff",
                        title = stf.name,
                        subtitle = "${stf.role} · ${stf.phone}",
                        badge = if (stf.isActive) "Active" else "Paused",
                        icon = Icons.Rounded.Work,
                        tint = palette.textPrimary,
                        tintBg = palette.chipBg,
                        onClick = { onDismiss(); onInspectStaff(stf) }
                    )
                )
            }
        }

        if (q.isNotBlank()) {
            state.notices.filter { n ->
                n.title.lowercase().contains(q) || n.content.lowercase().contains(q)
            }.take(3).forEach { n ->
                list.add(
                    PaletteResultItem(
                        group = "Notices",
                        title = n.title,
                        subtitle = "${n.targetClass.ifBlank { "All" }} · ${n.publishDate}",
                        badge = "PDF",
                        icon = Icons.Rounded.Notifications,
                        tint = palette.hotPink,
                        tintBg = palette.pinkTintBg,
                        onClick = { onDismiss(); onOpenNotice(n) }
                    )
                )
            }
        }

        val actions = buildList {
            if (state.can("students")) add(PaletteResultItem("Actions", "Students directory", "Open & manage admissions", "Go", Icons.Rounded.People, palette.textPrimary, palette.chipBg) { onDismiss(); onJumpSection("STUDENTS") })
            if (state.can("attendance")) add(PaletteResultItem("Actions", "Smart attendance", "Daily sheet & rapid barcode scan", "Go", Icons.Rounded.EventAvailable, palette.hotPink, palette.pinkTintBg) { onDismiss(); onJumpSection("ATTENDANCE") })
            if (state.can("erp")) add(PaletteResultItem("Actions", "Collect fee / ERP billing", "Invoices, dues & receipts", "Go", Icons.Rounded.AccountBalanceWallet, palette.emeraldText, palette.emeraldTintBg) { onDismiss(); onJumpSection("ERP") })
            if (state.can("erp")) add(PaletteResultItem("Actions", "Defaulters list", "Pending fee accounts", "Due", Icons.Rounded.AccountBalanceWallet, palette.roseText, palette.roseTintBg) { onDismiss(); onJumpSection("ERP_DEFAULTERS") })
            if (state.can("mark_entry")) add(PaletteResultItem("Actions", "Mark entry & transcripts", "Marks, ranks & broadsheet PDF", "Go", Icons.Rounded.Grade, palette.amberText, palette.amberTintBg) { onDismiss(); onJumpSection("MARK_ENTRY") })
            if (state.can("mark_entry") || state.can("idcard")) add(PaletteResultItem("Actions", "Exam admit cards", "Single & bulk A4 admit PDFs", "Go", Icons.Rounded.AssignmentInd, palette.textPrimary, palette.chipBg) { onDismiss(); onJumpSection("ADMIT_CARDS") })
            if (state.can("idcard")) add(PaletteResultItem("Actions", "PVC ID cards", "Student & staff CR80 / A4 sheets", "Go", Icons.Rounded.Badge, palette.textPrimary, palette.chipBg) { onDismiss(); onJumpSection("ID_CARDS") })
            if (state.can("erp")) add(PaletteResultItem("Actions", "Accounts & payroll", "Cashbook P&L & salary payslips", "Go", Icons.Rounded.AccountBalance, palette.emeraldText, palette.emeraldTintBg) { onDismiss(); onJumpSection("ACCOUNTS_PAYROLL") })
            if (state.can("attendance") || state.can("mark_entry")) add(PaletteResultItem("Actions", "Homework & timetable", "Daily notes & weekly schedule", "Go", Icons.Rounded.Book, palette.textPrimary, palette.chipBg) { onDismiss(); onJumpSection("HOMEWORK_TIMETABLE") })
            if (state.can("notices")) add(PaletteResultItem("Actions", "Publish new notice", "Send update to classes", "New", Icons.Rounded.Add, palette.hotPink, palette.pinkTintBg) { onDismiss(); onOpenNewNotice() })
            if (state.can("class_mgmt")) add(PaletteResultItem("Actions", "Class & fee config", "Edit fees & subjects", "Go", Icons.Rounded.Settings, palette.textPrimary, palette.chipBg) { onDismiss(); onJumpSection("CLASS_CONFIG") })
            if (state.can("profile")) add(PaletteResultItem("Actions", "School profile & reset", "Branding, UPI ID & maintenance", "Go", Icons.Rounded.Business, palette.textPrimary, palette.chipBg) { onDismiss(); onJumpSection("PROFILE") })
            add(
                PaletteResultItem(
                    "System",
                    if (palette.isDark) "Switch to Light mode" else "Switch to Dark mode",
                    "Change workspace appearance",
                    "Theme",
                    if (palette.isDark) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                    palette.textPrimary,
                    palette.chipBg
                ) {
                    onSetTheme(if (palette.isDark) ThemePreference.LIGHT else ThemePreference.DARK)
                    onDismiss()
                }
            )
            add(PaletteResultItem("System", "Sync database now", "Refresh all live records", "Sync", Icons.Rounded.Refresh, palette.hotPink, palette.pinkTintBg) { onRefresh(); onDismiss() })
        }

        actions.filter { a ->
            q.isBlank() || a.title.lowercase().contains(q) || a.subtitle.lowercase().contains(q)
        }.take(if (q.isBlank()) 8 else 6).forEach { list.add(it) }

        list
    }

    val grouped = remember(allResults) { allResults.groupBy { it.group } }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 6.dp)
            .heightIn(max = 560.dp)
    ) {
        Text(
            text = "Jump to anything",
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            color = palette.textPrimary,
            modifier = Modifier.padding(bottom = 10.dp)
        )

        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            placeholder = { Text("Search student, roll, ID, UTR, action...", fontSize = 13.sp, color = palette.textMuted) },
            leadingIcon = { Icon(Icons.Rounded.Search, null, tint = palette.hotPink, modifier = Modifier.size(19.dp)) },
            trailingIcon = {
                if (query.isNotBlank()) {
                    IconButton(onClick = { query = "" }) {
                        Icon(Icons.Rounded.Close, "Clear", tint = palette.textMuted, modifier = Modifier.size(17.dp))
                    }
                }
            },
            singleLine = true,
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

        Spacer(modifier = Modifier.height(10.dp))

        if (grouped.isEmpty()) {
            FloatingEmptyState(
                icon = Icons.Rounded.Search,
                title = "No matching records for \"$query\"",
                subtitle = "Try searching a student name, Unique ID, roll number, or UTR."
            )
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxWidth(),
                contentPadding = PaddingValues(bottom = 14.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                grouped.forEach { (groupTitle, items) ->
                    item(key = "hdr_$groupTitle") {
                        Text(
                            text = groupTitle.uppercase(),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp,
                            color = palette.textMuted,
                            modifier = Modifier.padding(top = 10.dp, bottom = 4.dp, start = 4.dp)
                        )
                    }
                    items(items, key = { "${it.group}_${it.title}_${it.subtitle}" }) { row ->
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = palette.cardAlt,
                            border = BorderStroke(0.6.dp, palette.border),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .clickable { row.onClick() }
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(32.dp)
                                        .clip(RoundedCornerShape(9.dp))
                                        .background(row.tintBg),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(row.icon, null, tint = row.tint, modifier = Modifier.size(16.dp))
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = row.title,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = palette.textPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = row.subtitle,
                                        fontSize = 11.sp,
                                        color = palette.textMuted,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(palette.card)
                                        .padding(horizontal = 7.dp, vertical = 3.dp)
                                ) {
                                    Text(row.badge, fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                                }
                                Icon(Icons.Rounded.ChevronRight, null, tint = palette.textMuted, modifier = Modifier.size(15.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}
