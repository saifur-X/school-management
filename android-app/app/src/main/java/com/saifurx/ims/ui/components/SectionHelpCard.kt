package com.saifurx.ims.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.HelpOutline
import androidx.compose.material3.Icon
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.ui.theme.LocalImsPalette

data class HelpGuideInfo(val title: String, val summary: String, val tip: String = "")

object ModuleHelpCatalog {
    private val map = mapOf(
        "dashboard" to HelpGuideInfo(
            "School Overview",
            "Track today's active students, fee collections, pending dues, unmarked attendance classes, upcoming birthdays, and school notices in one view.",
            "Tap any quick action or triage alert to jump straight to that task."
        ),
        "students" to HelpGuideInfo(
            "Student Admission & Records",
            "Admit new students with automatic 3-letter school-prefixed Login IDs (e.g. DPS260001), edit profiles, promote classes, issue TC/Alumni status, or import CSV.",
            "Students sign in using their prefixed Unique ID + Date of Birth (until they set a custom password)."
        ),
        "attendance" to HelpGuideInfo(
            "Smart Attendance & Scanner",
            "Mark daily class or staff attendance manually or with rapid-fire barcode/QR scan, mark holidays/exam days, and view monthly attendance registers.",
            "All attendance syncs directly to this school's personal database."
        ),
        "erp" to HelpGuideInfo(
            "ERP Fees & UPI Queue",
            "Collect tuition, admission & exam fees, generate printable A4 receipts, track defaulters, and approve/reject student UPI payment proofs with OCR.",
            "Partial payments and per-student agreed fee overrides are calculated automatically."
        ),
        "mark_entry" to HelpGuideInfo(
            "Mark Entry & Transcripts",
            "Enter Oral and Theory marks per class & exam, auto-compute grades (A+ to F) and class ranks, and print official Marksheets & Broadsheets.",
            "PDF colors follow the school's selected Marksheet template."
        ),
        "admit_cards" to HelpGuideInfo(
            "Exam Admit Cards",
            "Set exam title, timings, venue, subject schedule, and instructions to generate crisp single or bulk A4 Exam Admit Cards.",
            "Includes student photo, roll no, and unique prefixed ID."
        ),
        "id_cards" to HelpGuideInfo(
            "PVC ID Cards",
            "Generate CR80 front/back ID cards and A4 bulk print sheets with scannable student barcodes/QR codes using the school's chosen color template."
        ),
        "templates" to HelpGuideInfo(
            "School Template Studio",
            "Pick one of 6 ID Card palettes and 5 Marksheet palettes, edit academic session, school motto, principal label, and seal visibility.",
            "Changes apply immediately to all native PDF downloads for this school."
        ),
        "calendar" to HelpGuideInfo(
            "Academic Calendar & Holidays",
            "Publish school holidays, exam schedules, PTM dates, and campus events synced directly to this school's Supabase database."
        ),
        "visitors" to HelpGuideInfo(
            "Visitor & Gate Pass Log",
            "Register campus visitors with auto pass numbers, track who they meet, and check them out with exit timestamps."
        ),
        "library" to HelpGuideInfo(
            "Library Catalog & Circulation",
            "Add books with copy counts, issue books to students, track live available copies, and mark books returned."
        ),
        "classroom" to HelpGuideInfo(
            "Homework & Class Timetable",
            "Post daily homework notes with attachment links and publish weekly class schedules visible inside the Student Portal."
        ),
        "accounts" to HelpGuideInfo(
            "Accounts Cashbook & Payroll",
            "Record daily school expenses, track net profit vs fee income, and generate monthly staff salary payroll slips."
        ),
        "staff" to HelpGuideInfo(
            "Staff & Access Permissions",
            "Add teachers & clerks with auto-generated school-prefixed Login IDs (e.g. DPST26001) and toggle individual module permissions ON/OFF."
        ),
        "class_config" to HelpGuideInfo(
            "Class & Fee Structure",
            "Configure admission, monthly tuition, exam fees, start month, and Oral/Theory subjects for every class."
        ),
        "profile" to HelpGuideInfo(
            "School Profile & Security",
            "View official school details, manage Biometric App Lock, and change Admin Password. Editing is locked unless enabled by your software provider."
        ),
        "student_portal" to HelpGuideInfo(
            "My Student Portal",
            "View your attendance, marks, fee ledger, pay dues via UPI QR, download receipts, read homework/timetable, and change your private login password."
        ),
        "owner" to HelpGuideInfo(
            "Software Owner Command Panel",
            "Private vendor dashboard. Main DB stores directory only — every school requires its own personal Supabase URL & public anon key. Monitor live storage usage and free space per school."
        )
    )

    fun get(key: String): HelpGuideInfo? = map[key]
}

@Composable
fun SectionHelpCard(
    moduleKey: String,
    modifier: Modifier = Modifier
) {
    val info = ModuleHelpCatalog.get(moduleKey) ?: return
    val palette = LocalImsPalette.current
    var expanded by remember(moduleKey) { mutableStateOf(false) }

    Surface(
        shape = RoundedCornerShape(14.dp),
        color = palette.cardAlt,
        border = BorderStroke(0.8.dp, palette.border),
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .clickable { expanded = !expanded }
    ) {
        Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.HelpOutline,
                        contentDescription = null,
                        tint = palette.hotPink,
                        modifier = Modifier.size(15.dp)
                    )
                    Text(
                        text = "${info.title} — What this does",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = palette.textPrimary
                    )
                }
                Icon(
                    imageVector = if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                    contentDescription = null,
                    tint = palette.textMuted,
                    modifier = Modifier.size(16.dp)
                )
            }
            AnimatedVisibility(visible = expanded) {
                Column(
                    modifier = Modifier.padding(top = 6.dp),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text(info.summary, fontSize = 11.sp, color = palette.textSecondary, lineHeight = 15.sp)
                    if (info.tip.isNotBlank()) {
                        Text("Tip: ${info.tip}", fontSize = 10.5.sp, fontWeight = FontWeight.Medium, color = palette.emeraldText)
                    }
                }
            }
        }
    }
}
