package com.saifurx.ims.ui.screens

import android.app.DatePickerDialog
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalance
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Schedule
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
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.StaffRecord
import com.saifurx.ims.pdf.NativePdfEngine
import com.saifurx.ims.ui.components.FloatingEmptyState
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import com.saifurx.ims.viewmodel.AppViewModel
import kotlinx.coroutines.launch
import java.util.Calendar
import java.util.Locale
import kotlin.math.max
import kotlin.math.roundToLong

// ==============================================================
// 1. ACCOUNTS, EXPENSE CASHBOOK & STAFF SALARY PAYROLL SCREEN
// ==============================================================
@Composable
fun AccountsPayrollScreen(
    state: AppUiState,
    vm: AppViewModel
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var subTab by remember { mutableStateOf("cashbook") } // "cashbook" | "payroll"
    var showAddExpense by remember { mutableStateOf(false) }
    var payrollMonth by remember { mutableStateOf(Formatters.currentYearMonth()) }
    var payTarget by remember { mutableStateOf<StaffRecord?>(null) }

    LaunchedEffect(subTab, payrollMonth) {
        if (subTab == "payroll") vm.loadPayrollMonth(payrollMonth)
    }

    val netBalance = state.totalCollectedRevenue - state.totalExpenses

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("Accounts & ", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif, color = palette.textPrimary)
                    Text("Payroll", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontStyle = FontStyle.Italic, fontFamily = FontFamily.Serif, color = palette.hotPink)
                }
                Row(
                    modifier = Modifier.clip(CircleShape).background(palette.chipBg).border(1.dp, palette.border, CircleShape).padding(3.dp),
                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    listOf("cashbook" to "Expense Cashbook", "payroll" to "Staff Payroll").forEach { (id, lbl) ->
                        val active = subTab == id
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(if (active) palette.forestBg else Color.Transparent)
                                .clickable { subTab = id }
                                .padding(horizontal = 14.dp, vertical = 7.dp)
                        ) {
                            Text(lbl, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (active) Color(0xFFF6EFE2) else palette.textSecondary)
                        }
                    }
                }
            }
        }

        if (subTab == "cashbook") {
            // 3 Cashbook KPI cards
            item {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    CashKpi("FEE INCOME", Formatters.formatInr(state.totalCollectedRevenue), palette.emeraldText, Modifier.weight(1f))
                    CashKpi("EXPENSES", Formatters.formatInr(state.totalExpenses), palette.roseText, Modifier.weight(1f))
                    CashKpi("NET BAL", Formatters.formatInr(netBalance), palette.textPrimary, Modifier.weight(1f))
                }
            }

            item {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { showAddExpense = true },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                        modifier = Modifier.weight(1f).height(42.dp)
                    ) {
                        Icon(Icons.Rounded.Add, null, tint = Color.White, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(5.dp))
                        Text("Add Expense", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                    Button(
                        onClick = {
                            vm.showToast("Generating Cashbook P&L PDF...", false)
                            scope.launch {
                                val msg = NativePdfEngine.generateAndPrintCashbookPdf(
                                    context, state.school, state.totalCollectedRevenue, state.expenses
                                )
                                vm.showToast(msg, false)
                            }
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                        modifier = Modifier.weight(1f).height(42.dp)
                    ) {
                        Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(5.dp))
                        Text("P&L PDF", color = Color(0xFFF6EFE2), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }

            if (state.expenses.isEmpty()) {
                item {
                    FloatingEmptyState(
                        icon = Icons.Rounded.AccountBalance,
                        title = "No school expenses recorded yet.",
                        subtitle = "Track electricity, stationery, maintenance, and event spending here."
                    )
                }
            } else {
                itemsIndexed(state.expenses, key = { idx, it -> "${it.id}_$idx" }) { _, exp ->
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
                                Text(exp.title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text("${exp.category} · ${exp.expenseDate}", fontSize = 11.sp, color = palette.textSecondary)
                                if (exp.notes.isNotBlank()) Text(exp.notes, fontSize = 10.5.sp, color = palette.textMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Text(Formatters.formatInr(exp.amount.roundToLong()), fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, color = palette.roseText)
                            Box(
                                modifier = Modifier.size(30.dp).clip(CircleShape).background(palette.roseTintBg).clickable { vm.deleteExpense(exp.id) },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Delete, "Delete", tint = palette.roseText, modifier = Modifier.size(15.dp))
                            }
                        }
                    }
                }
            }
        } else {
            // STAFF PAYROLL SUB-TAB
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text("Salary Payroll Month", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textSecondary)
                            Text(payrollMonth, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Monospace, color = palette.textPrimary)
                        }
                        OutlinedButton(
                            onClick = {
                                val parts = payrollMonth.split("-")
                                val y = parts.getOrNull(0)?.toIntOrNull() ?: Calendar.getInstance().get(Calendar.YEAR)
                                val m = (parts.getOrNull(1)?.toIntOrNull() ?: 1) - 1
                                DatePickerDialog(context, { _, ny, nm, _ ->
                                    payrollMonth = String.format(Locale.US, "%04d-%02d", ny, nm + 1)
                                }, y, m, 1).show()
                            },
                            shape = CircleShape,
                            border = BorderStroke(1.dp, palette.border)
                        ) {
                            Icon(Icons.Rounded.CalendarToday, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Change Month", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        }
                    }
                }
            }

            val activeStaff = state.staffList.filter { it.isActive }
            if (activeStaff.isEmpty()) {
                item { FloatingEmptyState(icon = Icons.Rounded.Payments, title = "No active staff members found.") }
            } else {
                itemsIndexed(activeStaff, key = { idx, it -> "${it.id}_$idx" }) { _, stf ->
                    val existing = state.payrollList.firstOrNull { it.staffId == stf.id }
                    val stfAtt = state.staffMonthlyAttendance.filter { it.studentId == stf.id }
                    val presentDays = stfAtt.count { it.status == "Present" || it.status == "Late" }
                    val absentDays = stfAtt.count { it.status == "Absent" }

                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, if (existing != null) palette.emeraldText.copy(alpha = 0.35f) else palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(stf.name, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                    Text("${stf.role} · Att: ${presentDays}P / ${absentDays}A", fontSize = 11.sp, color = palette.textSecondary)
                                }
                                Column(horizontalAlignment = Alignment.End) {
                                    Text(
                                        Formatters.formatInr((existing?.netSalary ?: stf.salary).roundToLong()),
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontFamily = FontFamily.Serif,
                                        color = palette.emeraldText
                                    )
                                    Box(
                                        modifier = Modifier
                                            .clip(CircleShape)
                                            .background(if (existing != null) palette.emeraldTintBg else palette.amberTintBg)
                                            .padding(horizontal = 8.dp, vertical = 2.dp)
                                    ) {
                                        Text(
                                            if (existing != null) "PAID" else "UNPAID",
                                            fontSize = 9.5.sp,
                                            fontWeight = FontWeight.ExtraBold,
                                            color = if (existing != null) palette.emeraldText else palette.amberText
                                        )
                                    }
                                }
                            }

                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = { payTarget = stf },
                                    shape = CircleShape,
                                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                                    modifier = Modifier.weight(1f).height(36.dp)
                                ) {
                                    Text(if (existing != null) "Update Pay" else "Pay Salary", color = Color.White, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                }
                                if (existing != null) {
                                    OutlinedButton(
                                        onClick = {
                                            vm.showToast("Preparing Payslip PDF...", false)
                                            scope.launch {
                                                val msg = NativePdfEngine.generateAndPrintPayslipPdf(context, state.school, existing)
                                                vm.showToast(msg, false)
                                            }
                                        },
                                        shape = CircleShape,
                                        border = BorderStroke(1.dp, palette.textPrimary),
                                        modifier = Modifier.height(36.dp)
                                    ) {
                                        Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(14.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("Payslip PDF", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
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

    if (showAddExpense) {
        var title by remember { mutableStateOf("") }
        var category by remember { mutableStateOf(Formatters.EXPENSE_CATEGORIES.first()) }
        var amountStr by remember { mutableStateOf("") }
        var date by remember { mutableStateOf(Formatters.todayIso()) }
        var notes by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showAddExpense = false },
            containerColor = palette.card,
            title = { Text("Record School Expense", fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif, color = palette.textPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Expense Title *") }, singleLine = true)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Formatters.EXPENSE_CATEGORIES.forEach { cat ->
                            val sel = category == cat
                            Surface(
                                shape = CircleShape,
                                color = if (sel) palette.forestBg else palette.chipBg,
                                modifier = Modifier.clip(CircleShape).clickable { category = cat }
                            ) {
                                Text(cat, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = if (sel) Color(0xFFF6EFE2) else palette.textSecondary, modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp))
                            }
                        }
                    }
                    OutlinedTextField(value = amountStr, onValueChange = { amountStr = it }, label = { Text("Amount (₹) *") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
                    OutlinedTextField(value = date, onValueChange = { date = it }, label = { Text("Date (YYYY-MM-DD)") }, singleLine = true)
                    OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text("Notes (Optional)") }, singleLine = true)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        vm.addExpense(title, category, amountStr.toDoubleOrNull() ?: 0.0, date, notes) { showAddExpense = false }
                    },
                    enabled = !state.isSubmitting,
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Save Expense", color = Color.White, fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { showAddExpense = false }) { Text("Cancel", color = palette.textSecondary) } }
        )
    }

    payTarget?.let { stf ->
        val existing = state.payrollList.firstOrNull { it.staffId == stf.id }
        val stfAtt = state.staffMonthlyAttendance.filter { it.studentId == stf.id }
        val pres = stfAtt.count { it.status == "Present" || it.status == "Late" }
        val abs = stfAtt.count { it.status == "Absent" }
        var bonusStr by remember(stf.id) { mutableStateOf((existing?.bonus ?: 0.0).roundToLong().toString()) }
        var dedStr by remember(stf.id) { mutableStateOf((existing?.deduction ?: 0.0).roundToLong().toString()) }
        val net = max(0.0, stf.salary + (bonusStr.toDoubleOrNull() ?: 0.0) - (dedStr.toDoubleOrNull() ?: 0.0))

        AlertDialog(
            onDismissRequest = { payTarget = null },
            containerColor = palette.card,
            title = { Text("Salary Pay: ${stf.name}", fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif, color = palette.textPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Month: $payrollMonth · Base: ${Formatters.formatInr(stf.salary.roundToLong())} · Att: ${pres}P/${abs}A", fontSize = 11.5.sp, color = palette.textSecondary)
                    OutlinedTextField(value = bonusStr, onValueChange = { bonusStr = it }, label = { Text("Bonus / Allowance (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
                    OutlinedTextField(value = dedStr, onValueChange = { dedStr = it }, label = { Text("Leave / Other Deduction (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
                    Text("Net Payable: ${Formatters.formatInr(net.roundToLong())}", fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = palette.emeraldText)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        vm.payStaffSalary(stf, payrollMonth, bonusStr.toDoubleOrNull() ?: 0.0, dedStr.toDoubleOrNull() ?: 0.0, pres, abs) { rec ->
                            payTarget = null
                            scope.launch {
                                val msg = NativePdfEngine.generateAndPrintPayslipPdf(context, state.school, rec)
                                vm.showToast(msg, false)
                            }
                        }
                    },
                    enabled = !state.isSubmitting,
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Mark Paid & Print Slip", color = Color.White, fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { payTarget = null }) { Text("Cancel", color = palette.textSecondary) } }
        )
    }
}

@Composable
private fun CashKpi(label: String, value: String, color: Color, modifier: Modifier) {
    val palette = LocalImsPalette.current
    Surface(modifier = modifier, shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.border)) {
        Column(modifier = Modifier.padding(11.dp)) {
            Text(label, fontSize = 8.5.sp, fontWeight = FontWeight.Bold, color = palette.textMuted)
            Spacer(modifier = Modifier.height(3.dp))
            Text(value, fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Serif, color = color, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

// ==============================================================
// 2. HOMEWORK, STUDY NOTES & WEEKLY TIMETABLE SCREEN
// ==============================================================
@Composable
fun HomeworkTimetableScreen(
    state: AppUiState,
    vm: AppViewModel
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var subTab by remember { mutableStateOf("homework") } // "homework" | "timetable"
    var selectedClass by remember { mutableStateOf(state.activeClasses.firstOrNull() ?: "Class 1") }
    LaunchedEffect(state.activeClasses) {
        if (state.activeClasses.isNotEmpty() && state.activeClasses.none { Formatters.isSameClass(it, selectedClass) }) {
            selectedClass = state.activeClasses.first()
        }
    }
    var selectedDay by remember { mutableStateOf("Monday") }
    var showHwDialog by remember { mutableStateOf(false) }
    var showTtDialog by remember { mutableStateOf(false) }

    val classHomework = remember(selectedClass, state.homeworkList) {
        state.homeworkList.filter { Formatters.isSameClass(it.className, selectedClass) }
    }
    val classTimetable = remember(selectedClass, state.timetableList) {
        state.timetableList.filter { Formatters.isSameClass(it.className, selectedClass) }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("Classroom ", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif, color = palette.textPrimary)
                    Text("Tools", fontSize = 23.sp, fontWeight = FontWeight.Bold, fontStyle = FontStyle.Italic, fontFamily = FontFamily.Serif, color = palette.hotPink)
                }
                Row(
                    modifier = Modifier.clip(CircleShape).background(palette.chipBg).border(1.dp, palette.border, CircleShape).padding(3.dp),
                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    listOf("homework" to "Homework & Notes", "timetable" to "Class Timetable").forEach { (id, lbl) ->
                        val active = subTab == id
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(if (active) palette.forestBg else Color.Transparent)
                                .clickable { subTab = id }
                                .padding(horizontal = 14.dp, vertical = 7.dp)
                        ) {
                            Text(lbl, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (active) Color(0xFFF6EFE2) else palette.textSecondary)
                        }
                    }
                }
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    state.allKnownClasses.forEach { cls ->
                        val active = Formatters.isSameClass(selectedClass, cls)
                        Surface(
                            shape = CircleShape,
                            color = if (active) palette.hotPink else palette.card,
                            border = BorderStroke(1.dp, if (active) palette.hotPink else palette.border),
                            modifier = Modifier.clip(CircleShape).clickable { selectedClass = cls }
                        ) {
                            Text(cls, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color.White else palette.textSecondary, modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp))
                        }
                    }
                }
            }
        }

        if (subTab == "homework") {
            item {
                Button(
                    onClick = { showHwDialog = true },
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                    modifier = Modifier.fillMaxWidth().height(44.dp)
                ) {
                    Icon(Icons.Rounded.Add, null, tint = Color.White, modifier = Modifier.size(17.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Post Homework / Study Note for $selectedClass", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }

            if (classHomework.isEmpty()) {
                item {
                    FloatingEmptyState(
                        icon = Icons.Rounded.Book,
                        title = "No homework posted for $selectedClass yet.",
                        subtitle = "Share daily homework, Google Drive PDF notes, or YouTube video lessons."
                    )
                }
            } else {
                itemsIndexed(classHomework, key = { idx, it -> "${it.id}_$idx" }) { _, hw ->
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Box(modifier = Modifier.clip(CircleShape).background(palette.pinkTintBg).padding(horizontal = 9.dp, vertical = 3.dp)) {
                                    Text(hw.subject.ifBlank { "General" }, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold, color = palette.pinkTintText)
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                    if (hw.dueDate.isNotBlank()) Text("Due: ${hw.dueDate}", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = palette.textMuted)
                                    Box(
                                        modifier = Modifier.size(28.dp).clip(CircleShape).background(palette.roseTintBg).clickable { vm.deleteHomework(hw.id) },
                                        contentAlignment = Alignment.Center
                                    ) { Icon(Icons.Rounded.Delete, null, tint = palette.roseText, modifier = Modifier.size(14.dp)) }
                                }
                            }
                            Text(hw.title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            if (hw.description.isNotBlank()) Text(hw.description, fontSize = 12.sp, color = palette.textSecondary, lineHeight = 17.sp)
                            if (hw.attachmentUrl.isNotBlank()) {
                                Row(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(palette.forestBg)
                                        .clickable {
                                            runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(hw.attachmentUrl))) }
                                        }
                                        .padding(horizontal = 11.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(Icons.Rounded.Link, null, tint = palette.hotPink, modifier = Modifier.size(13.dp))
                                    Text("Open Notes / Video Link", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFFF6EFE2))
                                }
                            }
                        }
                    }
                }
            }
        } else {
            // TIMETABLE SUB-TAB
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Formatters.WEEK_DAYS.forEach { day ->
                            val sel = selectedDay == day
                            Surface(
                                shape = CircleShape,
                                color = if (sel) palette.forestBg else palette.card,
                                border = BorderStroke(1.dp, if (sel) palette.forestBg else palette.border),
                                modifier = Modifier.clip(CircleShape).clickable { selectedDay = day }
                            ) {
                                Text(day.take(3), fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = if (sel) Color(0xFFF6EFE2) else palette.textSecondary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                            }
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { showTtDialog = true },
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                            modifier = Modifier.weight(1f).height(42.dp)
                        ) {
                            Icon(Icons.Rounded.Add, null, tint = Color.White, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(5.dp))
                            Text("Add Period", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = {
                                vm.showToast("Generating Timetable PDF...", false)
                                scope.launch {
                                    val msg = NativePdfEngine.generateAndPrintTimetablePdf(context, state.school, selectedClass, classTimetable)
                                    vm.showToast(msg, false)
                                }
                            },
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                            modifier = Modifier.weight(1f).height(42.dp)
                        ) {
                            Icon(Icons.Rounded.Print, null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(5.dp))
                            Text("Print PDF", color = Color(0xFFF6EFE2), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            val daySlots = classTimetable.filter { it.dayOfWeek.equals(selectedDay, ignoreCase = true) }.sortedBy { it.periodNo }
            if (daySlots.isEmpty()) {
                item {
                    FloatingEmptyState(
                        icon = Icons.Rounded.Schedule,
                        title = "No periods scheduled for $selectedClass on $selectedDay."
                    )
                }
            } else {
                itemsIndexed(daySlots, key = { idx, it -> "${it.id}_$idx" }) { _, slot ->
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = palette.card,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                modifier = Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(palette.forestBg),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("P${slot.periodNo}", fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, color = Color(0xFFF6EFE2))
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(slot.subject, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text("${slot.timeSlot.ifBlank { "Time TBD" }} · ${slot.teacherName.ifBlank { "Staff" }}", fontSize = 11.5.sp, color = palette.textSecondary)
                            }
                            Box(
                                modifier = Modifier.size(30.dp).clip(CircleShape).background(palette.roseTintBg).clickable { vm.deleteTimetableSlot(slot.id) },
                                contentAlignment = Alignment.Center
                            ) { Icon(Icons.Rounded.Delete, null, tint = palette.roseText, modifier = Modifier.size(15.dp)) }
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(10.dp)) }
    }

    if (showHwDialog) {
        var subject by remember { mutableStateOf("") }
        var title by remember { mutableStateOf("") }
        var desc by remember { mutableStateOf("") }
        var link by remember { mutableStateOf("") }
        var dueDate by remember { mutableStateOf(Formatters.todayIso()) }

        AlertDialog(
            onDismissRequest = { showHwDialog = false },
            containerColor = palette.card,
            title = { Text("Post Homework ($selectedClass)", fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif, color = palette.textPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = subject, onValueChange = { subject = it }, label = { Text("Subject (e.g. Math / English)") }, singleLine = true)
                    OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Title *") }, singleLine = true)
                    OutlinedTextField(value = desc, onValueChange = { desc = it }, label = { Text("Homework Instructions") }, minLines = 2, maxLines = 4)
                    OutlinedTextField(value = link, onValueChange = { link = it }, label = { Text("Drive PDF / YouTube Link (Optional)") }, singleLine = true)
                    OutlinedTextField(value = dueDate, onValueChange = { dueDate = it }, label = { Text("Submission Date") }, singleLine = true)
                }
            },
            confirmButton = {
                Button(
                    onClick = { vm.postHomework(selectedClass, subject, title, desc, link, dueDate) { showHwDialog = false } },
                    enabled = !state.isSubmitting,
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Post Homework", color = Color.White, fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { showHwDialog = false }) { Text("Cancel", color = palette.textSecondary) } }
        )
    }

    if (showTtDialog) {
        var periodNoStr by remember { mutableStateOf("1") }
        var timeSlot by remember { mutableStateOf("10:30 AM - 11:15 AM") }
        var subject by remember { mutableStateOf("") }
        var teacher by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showTtDialog = false },
            containerColor = palette.card,
            title = { Text("Add Period ($selectedClass · $selectedDay)", fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif, color = palette.textPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = periodNoStr, onValueChange = { periodNoStr = it }, label = { Text("Period Number (1-8)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true)
                    OutlinedTextField(value = timeSlot, onValueChange = { timeSlot = it }, label = { Text("Time Slot (e.g. 10:30 - 11:15)") }, singleLine = true)
                    OutlinedTextField(value = subject, onValueChange = { subject = it }, label = { Text("Subject *") }, singleLine = true)
                    OutlinedTextField(value = teacher, onValueChange = { teacher = it }, label = { Text("Teacher Name") }, singleLine = true)
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        vm.addTimetableSlot(selectedClass, selectedDay, periodNoStr.toIntOrNull() ?: 1, timeSlot, subject, teacher) { showTtDialog = false }
                    },
                    enabled = !state.isSubmitting,
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Save Period", color = Color.White, fontWeight = FontWeight.Bold) }
            },
            dismissButton = { TextButton(onClick = { showTtDialog = false }) { Text("Cancel", color = palette.textSecondary) } }
        )
    }
}
