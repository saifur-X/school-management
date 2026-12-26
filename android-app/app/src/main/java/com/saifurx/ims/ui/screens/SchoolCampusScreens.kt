package com.saifurx.ims.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Event
import androidx.compose.material.icons.rounded.ExitToApp
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.CalendarEventRecord
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.LibraryBookRecord
import com.saifurx.ims.data.TemplateCatalog
import com.saifurx.ims.data.TemplatePalette
import com.saifurx.ims.data.TemplateSettings
import com.saifurx.ims.data.VisitorLogRecord
import com.saifurx.ims.ui.components.SectionHelpCard
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import com.saifurx.ims.viewmodel.AppViewModel

private fun parseHexColor(hex: String, fallback: Color = Color(0xFF0F2744)): Color =
    runCatching { Color(android.graphics.Color.parseColor(hex)) }.getOrDefault(fallback)

// ==================== 1. ACADEMIC CALENDAR ====================

@Composable
fun AcademicCalendarScreen(state: AppUiState, vm: AppViewModel) {
    val palette = LocalImsPalette.current
    val categories = listOf("All", "Holiday", "Exam", "PTM", "Event")
    var selectedCategory by remember { mutableStateOf("All") }
    var showAdd by remember { mutableStateOf(false) }

    val filtered = state.calendarEvents.filter {
        selectedCategory == "All" || it.category.equals(selectedCategory, ignoreCase = true)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.canvas)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        SectionHelpCard("calendar")

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("Academic Calendar", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                Text("${state.calendarEvents.size} cloud-synced events", fontSize = 11.5.sp, color = palette.textMuted)
            }
            Button(
                onClick = { showAdd = true },
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(16.dp), tint = Color.White)
                Spacer(Modifier.width(4.dp))
                Text("Add Event", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            categories.forEach { cat ->
                FilterChip(
                    selected = selectedCategory == cat,
                    onClick = { selectedCategory = cat },
                    label = { Text(cat, fontSize = 12.sp) }
                )
            }
        }

        if (filtered.isEmpty()) {
            EmptyCampusCard(
                icon = Icons.Rounded.CalendarMonth,
                title = "No calendar events yet",
                subtitle = "Publish holidays, exam dates, and PTM schedules directly to this school's Supabase database."
            )
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(filtered, key = { it.id.ifBlank { "${it.title}_${it.eventDate}" } }) { ev ->
                    val badgeBg = when (ev.category.lowercase()) {
                        "holiday" -> palette.roseTintBg
                        "exam" -> palette.amberTintBg
                        "ptm" -> palette.pinkTintBg
                        else -> palette.emeraldTintBg
                    }
                    val badgeFg = when (ev.category.lowercase()) {
                        "holiday" -> palette.roseText
                        "exam" -> palette.amberText
                        "ptm" -> palette.pinkTintText
                        else -> palette.emeraldText
                    }
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Surface(shape = RoundedCornerShape(12.dp), color = badgeBg) {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)
                                ) {
                                    Icon(Icons.Rounded.Event, contentDescription = null, tint = badgeFg, modifier = Modifier.size(18.dp))
                                    Text(ev.category, fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = badgeFg)
                                }
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(ev.title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text(ev.eventDate, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = palette.hotPink)
                                if (ev.note.isNotBlank()) {
                                    Text(ev.note, fontSize = 11.5.sp, color = palette.textSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                }
                            }
                            if (ev.id.isNotBlank()) {
                                IconButton(onClick = { vm.deleteCalendarEvent(ev.id) }) {
                                    Icon(Icons.Rounded.Delete, contentDescription = "Delete", tint = palette.roseText, modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAdd) {
        var title by remember { mutableStateOf("") }
        var date by remember { mutableStateOf(Formatters.todayIso()) }
        var category by remember { mutableStateOf("Event") }
        var note by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showAdd = false },
            title = { Text("Add Calendar Event", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Title *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = date, onValueChange = { date = it }, label = { Text("Date (YYYY-MM-DD) *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                        listOf("Holiday", "Exam", "PTM", "Event").forEach { c ->
                            FilterChip(selected = category == c, onClick = { category = c }, label = { Text(c, fontSize = 11.sp) })
                        }
                    }
                    OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("Note (optional)") }, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(
                    onClick = { vm.addCalendarEvent(title, date, category, note) { showAdd = false } },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Save", color = Color.White) }
            },
            dismissButton = { TextButton(onClick = { showAdd = false }) { Text("Cancel") } }
        )
    }
}

// ==================== 2. VISITOR & GATE PASS ====================

@Composable
fun VisitorGatePassScreen(state: AppUiState, vm: AppViewModel) {
    val palette = LocalImsPalette.current
    var showAdd by remember { mutableStateOf(false) }
    val insideCount = state.visitorLogs.count { it.status.equals("Inside", ignoreCase = true) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.canvas)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        SectionHelpCard("visitors")

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("Visitor & Gate Pass", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                Text("$insideCount inside campus · ${state.visitorLogs.size} total logs", fontSize = 11.5.sp, color = palette.textMuted)
            }
            Button(
                onClick = { showAdd = true },
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(16.dp), tint = Color.White)
                Spacer(Modifier.width(4.dp))
                Text("New Pass", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
        }

        if (state.visitorLogs.isEmpty()) {
            EmptyCampusCard(
                icon = Icons.Rounded.People,
                title = "No visitor logs yet",
                subtitle = "Issue campus gate passes with check-in & exit timestamps synced to this school's Supabase DB."
            )
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(state.visitorLogs, key = { it.id.ifBlank { it.passNo } }) { v ->
                    val inside = v.status.equals("Inside", ignoreCase = true)
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, if (inside) palette.hotPink.copy(alpha = 0.4f) else palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("${v.passNo} · ${v.name}", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = if (inside) palette.emeraldTintBg else palette.chipBg
                                ) {
                                    Text(
                                        v.status,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (inside) palette.emeraldText else palette.textMuted,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                    )
                                }
                            }
                            Text(
                                "Purpose: ${v.purpose} · Meeting: ${v.meetingWith}",
                                fontSize = 12.sp,
                                color = palette.textSecondary
                            )
                            Text(
                                "Phone: ${v.phone.ifBlank { "-" }} · In: ${v.inTime.ifBlank { "-" }} ${if (v.outTime.isNotBlank()) "· Out: ${v.outTime}" else ""}",
                                fontSize = 11.sp,
                                color = palette.textMuted
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                if (inside && v.id.isNotBlank()) {
                                    OutlinedButton(onClick = { vm.markVisitorExited(v.id) }) {
                                        Icon(Icons.Rounded.ExitToApp, contentDescription = null, modifier = Modifier.size(15.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text("Mark Exit", fontSize = 11.5.sp)
                                    }
                                }
                                if (v.id.isNotBlank()) {
                                    TextButton(onClick = { vm.deleteVisitorLog(v.id) }) {
                                        Text("Delete", color = palette.roseText, fontSize = 11.5.sp)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAdd) {
        var name by remember { mutableStateOf("") }
        var phone by remember { mutableStateOf("") }
        var purpose by remember { mutableStateOf("Parent Inquiry") }
        var meeting by remember { mutableStateOf("Principal") }
        var proof by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showAdd = false },
            title = { Text("Issue Gate Pass", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Visitor Name *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("Phone Number") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = purpose, onValueChange = { purpose = it }, label = { Text("Purpose") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = meeting, onValueChange = { meeting = it }, label = { Text("Meeting With") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = proof, onValueChange = { proof = it }, label = { Text("ID Proof / Note") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(
                    onClick = { vm.addVisitorLog(name, phone, purpose, meeting, proof) { showAdd = false } },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Issue Pass", color = Color.White) }
            },
            dismissButton = { TextButton(onClick = { showAdd = false }) { Text("Cancel") } }
        )
    }
}

// ==================== 3. LIBRARY CATALOG & CIRCULATION ====================

@Composable
fun LibraryManagerScreen(state: AppUiState, vm: AppViewModel) {
    val palette = LocalImsPalette.current
    var tabIdx by remember { mutableIntStateOf(0) }
    var showAddBook by remember { mutableStateOf(false) }
    var issueTarget by remember { mutableStateOf<LibraryBookRecord?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.canvas)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        SectionHelpCard("library")

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("School Library", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                val outCnt = state.libraryIssues.count { !it.returned }
                Text("${state.libraryBooks.size} titles · $outCnt issued out", fontSize = 11.5.sp, color = palette.textMuted)
            }
            Button(
                onClick = { showAddBook = true },
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(16.dp), tint = Color.White)
                Spacer(Modifier.width(4.dp))
                Text("Add Book", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
        }

        TabRow(selectedTabIndex = tabIdx, containerColor = palette.card) {
            Tab(selected = tabIdx == 0, onClick = { tabIdx = 0 }, text = { Text("Catalog (${state.libraryBooks.size})", fontSize = 12.5.sp) })
            Tab(selected = tabIdx == 1, onClick = { tabIdx = 1 }, text = { Text("Issued (${state.libraryIssues.size})", fontSize = 12.5.sp) })
        }

        if (tabIdx == 0) {
            if (state.libraryBooks.isEmpty()) {
                EmptyCampusCard(
                    icon = Icons.Rounded.MenuBook,
                    title = "No books in catalog",
                    subtitle = "Add library titles and track available copies vs student issues in real time."
                )
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxSize()) {
                    items(state.libraryBooks, key = { it.id.ifBlank { it.code } }) { book ->
                        val activeOut = state.libraryIssues.count { it.bookId == book.id && !it.returned }
                        val available = (book.copies - activeOut).coerceAtLeast(0)
                        Surface(
                            shape = RoundedCornerShape(16.dp),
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
                                    Text(book.title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    Text("${book.author.ifBlank { "Unknown" }} · Code: ${book.code}", fontSize = 11.5.sp, color = palette.textSecondary)
                                    Text(
                                        "Available: $available / ${book.copies}",
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (available > 0) palette.emeraldText else palette.roseText
                                    )
                                }
                                Button(
                                    onClick = { issueTarget = book },
                                    enabled = available > 0,
                                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                                    shape = RoundedCornerShape(10.dp)
                                ) { Text("Issue", fontSize = 11.5.sp, color = Color.White) }
                                IconButton(onClick = { vm.deleteLibraryBook(book.id) }) {
                                    Icon(Icons.Rounded.Delete, contentDescription = "Delete", tint = palette.roseText, modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                }
            }
        } else {
            if (state.libraryIssues.isEmpty()) {
                EmptyCampusCard(
                    icon = Icons.Rounded.MenuBook,
                    title = "No issued books",
                    subtitle = "Issue any available title from the Catalog tab to start tracking returns."
                )
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxSize()) {
                    items(state.libraryIssues, key = { it.id.ifBlank { "${it.bookId}_${it.studentName}" } }) { iss ->
                        Surface(
                            shape = RoundedCornerShape(16.dp),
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
                                    Text(iss.bookTitle, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    Text("Issued to: ${iss.studentName}", fontSize = 12.sp, color = palette.textSecondary)
                                    Text(
                                        "On ${iss.issuedAt}${if (iss.dueDate.isNotBlank()) " · Due ${iss.dueDate}" else ""}",
                                        fontSize = 11.sp,
                                        color = palette.textMuted
                                    )
                                }
                                if (iss.returned) {
                                    Surface(shape = RoundedCornerShape(999.dp), color = palette.emeraldTintBg) {
                                        Text(
                                            "Returned",
                                            fontSize = 10.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = palette.emeraldText,
                                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                                        )
                                    }
                                } else {
                                    OutlinedButton(onClick = { vm.returnLibraryIssue(iss.id) }) {
                                        Text("Return", fontSize = 11.5.sp)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAddBook) {
        var title by remember { mutableStateOf("") }
        var author by remember { mutableStateOf("") }
        var code by remember { mutableStateOf("") }
        var copies by remember { mutableStateOf("5") }
        AlertDialog(
            onDismissRequest = { showAddBook = false },
            title = { Text("Add Book to Library", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Book Title *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = author, onValueChange = { author = it }, label = { Text("Author") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = code, onValueChange = { code = it.uppercase() }, label = { Text("Book Code * (e.g. BK-101)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = copies, onValueChange = { copies = it.filter { ch -> ch.isDigit() } }, label = { Text("Total Copies") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(
                    onClick = { vm.addLibraryBook(title, author, code, copies.toIntOrNull() ?: 1) { showAddBook = false } },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Save Book", color = Color.White) }
            },
            dismissButton = { TextButton(onClick = { showAddBook = false }) { Text("Cancel") } }
        )
    }

    if (issueTarget != null) {
        val book = issueTarget!!
        var studentName by remember { mutableStateOf("") }
        var dueDate by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { issueTarget = null },
            title = { Text("Issue \"${book.title}\"", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = studentName, onValueChange = { studentName = it }, label = { Text("Student Name / ID *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = dueDate, onValueChange = { dueDate = it }, label = { Text("Return Due Date (YYYY-MM-DD)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(
                    onClick = { vm.issueLibraryBook(book, studentName, dueDate) { issueTarget = null } },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Confirm Issue", color = Color.White) }
            },
            dismissButton = { TextButton(onClick = { issueTarget = null }) { Text("Cancel") } }
        )
    }
}

// ==================== 4. TEMPLATE STUDIO (6 ID + 5 MARKSHEET THEMES) ====================

@Composable
fun TemplateStudioScreen(state: AppUiState, vm: AppViewModel) {
    val palette = LocalImsPalette.current
    var draft by remember(state.templateSettings) { mutableStateOf(state.templateSettings) }
    val idPalette = TemplateCatalog.idTheme(draft.idCardTemplate)
    val msPalette = TemplateCatalog.marksheetTheme(draft.marksheetTemplate)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.canvas)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        SectionHelpCard("templates")

        Text("School Template Studio", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
        Text("Live palettes apply automatically to every native PDF ID Card & Marksheet generated for this school.", fontSize = 12.sp, color = palette.textSecondary)

        // Live Preview Row
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            val idPrimary = parseHexColor(idPalette.primaryHex)
            val idAccent = parseHexColor(idPalette.accentHex)
            Surface(
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.5.dp, idAccent),
                modifier = Modifier.weight(1f)
            ) {
                Column {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Brush.horizontalGradient(listOf(idPrimary, idAccent.copy(alpha = 0.85f))))
                            .padding(8.dp)
                    ) {
                        Column {
                            Text(state.school.schoolName.ifBlank { "Your School Name" }, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 10.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("ID CARD · ${draft.academicSession}", color = Color.White.copy(alpha = 0.85f), fontSize = 8.5.sp)
                        }
                    }
                    Column(modifier = Modifier.background(Color.White).padding(8.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Icon(Icons.Rounded.Badge, contentDescription = null, tint = idPrimary, modifier = Modifier.size(22.dp))
                        Text("Student Name", fontWeight = FontWeight.Bold, fontSize = 10.sp, color = Color(0xFF0F172A))
                        Text("ID: ${state.connectedSchoolPrefix.ifBlank { "IMS" }}260001", fontSize = 8.5.sp, color = idAccent)
                    }
                }
            }

            val msPrimary = parseHexColor(msPalette.primaryHex)
            val msAccent = parseHexColor(msPalette.accentHex)
            Surface(
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.5.dp, msAccent),
                modifier = Modifier.weight(1f)
            ) {
                Column {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(msPrimary)
                            .padding(8.dp)
                    ) {
                        Column {
                            Text("PROGRESS REPORT", color = msAccent, fontWeight = FontWeight.ExtraBold, fontSize = 9.sp)
                            Text(msPalette.name, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    Column(modifier = Modifier.background(Color.White).padding(8.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Text("Grade: A+ · 94%", fontWeight = FontWeight.Bold, fontSize = 10.sp, color = Color(0xFF0F172A))
                        Text(draft.schoolMotto, fontSize = 8.sp, color = Color(0xFF64748B), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            if (draft.showSeal) Icon(Icons.Rounded.Verified, contentDescription = null, tint = msAccent, modifier = Modifier.size(12.dp))
                            Text(draft.principalLabel, fontSize = 8.sp, color = msPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }

        // ID Card Themes
        ThemePickerSection(
            title = "ID Card Color Palette (6 Styles)",
            palettes = TemplateCatalog.ID_CARD_THEMES,
            selectedId = draft.idCardTemplate,
            onSelect = { draft = draft.copy(idCardTemplate = it) }
        )

        // Marksheet Themes
        ThemePickerSection(
            title = "Marksheet Color Palette (5 Styles)",
            palettes = TemplateCatalog.MARKSHEET_THEMES,
            selectedId = draft.marksheetTemplate,
            onSelect = { draft = draft.copy(marksheetTemplate = it) }
        )

        Surface(
            shape = RoundedCornerShape(16.dp),
            color = palette.card,
            border = BorderStroke(1.dp, palette.border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Print Labels & Seal", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                OutlinedTextField(
                    value = draft.academicSession,
                    onValueChange = { draft = draft.copy(academicSession = it) },
                    label = { Text("Academic Session") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = draft.schoolMotto,
                    onValueChange = { draft = draft.copy(schoolMotto = it) },
                    label = { Text("School Motto / Tagline") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = draft.principalLabel,
                    onValueChange = { draft = draft.copy(principalLabel = it) },
                    label = { Text("Principal Signature Label") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Show Official Seal / Stamp on PDFs", fontSize = 13.sp, color = palette.textPrimary)
                    Switch(checked = draft.showSeal, onCheckedChange = { draft = draft.copy(showSeal = it) })
                }
            }
        }

        Button(
            onClick = { vm.saveTemplateSettings(draft) },
            enabled = !state.isSubmitting,
            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) {
            Icon(Icons.Rounded.Save, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("Save & Sync Templates", color = Color.White, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(16.dp))
    }
}

@Composable
private fun ThemePickerSection(
    title: String,
    palettes: List<TemplatePalette>,
    selectedId: String,
    onSelect: (String) -> Unit
) {
    val ims = LocalImsPalette.current
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(Icons.Rounded.Palette, contentDescription = null, tint = ims.hotPink, modifier = Modifier.size(16.dp))
            Text(title, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = ims.textPrimary)
        }
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            palettes.forEach { tp ->
                val selected = tp.id == selectedId
                val pColor = parseHexColor(tp.primaryHex)
                val aColor = parseHexColor(tp.accentHex)
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = ims.card,
                    border = BorderStroke(if (selected) 2.dp else 1.dp, if (selected) ims.hotPink else ims.border),
                    modifier = Modifier
                        .clip(RoundedCornerShape(14.dp))
                        .clickable { onSelect(tp.id) }
                ) {
                    Column(
                        modifier = Modifier.padding(10.dp).width(105.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(modifier = Modifier.size(18.dp).clip(CircleShape).background(pColor))
                            Box(modifier = Modifier.size(18.dp).clip(CircleShape).background(aColor))
                            if (selected) {
                                Spacer(Modifier.weight(1f))
                                Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = ims.hotPink, modifier = Modifier.size(15.dp))
                            }
                        }
                        Text(tp.name, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = ims.textPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
        }
    }
}

@Composable
private fun EmptyCampusCard(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    subtitle: String
) {
    val palette = LocalImsPalette.current
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(icon, contentDescription = null, tint = palette.textMuted, modifier = Modifier.size(40.dp))
            Text(title, fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
            Text(subtitle, fontSize = 12.sp, color = palette.textSecondary)
        }
    }
}
