package com.saifurx.ims.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.DeveloperControlsRecord
import com.saifurx.ims.data.IdSystem
import com.saifurx.ims.data.SchoolLicenseRecord
import com.saifurx.ims.data.SchoolSettings
import com.saifurx.ims.data.SchoolStorageStats
import com.saifurx.ims.ui.components.SectionHelpCard
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import com.saifurx.ims.viewmodel.AppViewModel
import org.json.JSONObject

private val EXACT_STORAGE_SQL_SNIPPET = """
-- Run on each school's personal Supabase DB for exact MB telemetry:
CREATE OR REPLACE FUNCTION public.get_db_storage_stats()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total BIGINT:=0; v_storage BIGINT:=0; v_tables JSONB:='[]'::jsonb;
BEGIN
  SELECT pg_database_size(current_database()) INTO v_total;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('table_name',c.relname,'bytes',pg_total_relation_size(c.oid),'row_estimate',GREATEST(c.reltuples::bigint,0)) ORDER BY pg_total_relation_size(c.oid) DESC),'[]'::jsonb)
    INTO v_tables FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r';
  BEGIN SELECT COALESCE(SUM((metadata->>'size')::bigint),0) INTO v_storage FROM storage.objects WHERE metadata ? 'size' AND (metadata->>'size') ~ '^[0-9]+$'; EXCEPTION WHEN OTHERS THEN v_storage:=0; END;
  RETURN jsonb_build_object('total_bytes',v_total,'storage_objects_bytes',v_storage,'tables',v_tables,'measured_at',NOW());
END; $$;
GRANT EXECUTE ON FUNCTION public.get_db_storage_stats() TO anon, authenticated;
""".trimIndent()

private fun copyText(ctx: Context, label: String, text: String) {
    val cb = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
    cb?.setPrimaryClip(ClipData.newPlainText(label, text))
}

private fun openWhatsApp(ctx: Context, phone: String, message: String) {
    val digits = phone.replace(Regex("[^0-9]"), "")
    val uri = Uri.parse(
        if (digits.length >= 10) "https://wa.me/$digits?text=${Uri.encode(message)}"
        else "https://wa.me/?text=${Uri.encode(message)}"
    )
    runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
}

private fun storageAccentColor(pct: Double, status: String): Color = when {
    status == "missing_db" || status == "error" || pct >= 85.0 -> Color(0xFFDC2626)
    pct >= 65.0 -> Color(0xFFD97706)
    else -> Color(0xFF059669)
}

@Composable
fun OwnerPanelScreen(
    state: AppUiState,
    vm: AppViewModel,
    onClose: () -> Unit
) {
    val palette = LocalImsPalette.current
    LaunchedEffect(Unit) { vm.prepareOwnerPanel() }

    Surface(modifier = Modifier.fillMaxSize(), color = palette.canvas) {
        if (!state.ownerAuthenticated) {
            OwnerAuthGate(state = state, vm = vm, onClose = onClose)
        } else {
            OwnerDashboardBody(state = state, vm = vm, onClose = onClose)
        }
    }
}

@Composable
private fun OwnerAuthGate(
    state: AppUiState,
    vm: AppViewModel,
    onClose: () -> Unit
) {
    val palette = LocalImsPalette.current
    val isFirstSetup = state.devControlsFull.devPasskeyHash.isBlank()
    var ownerId by remember { mutableStateOf(state.devControlsFull.devOwnerId.ifBlank { "OWNER" }) }
    var password by remember { mutableStateOf("") }
    var showPw by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Start) {
            IconButton(onClick = onClose) {
                Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = palette.textPrimary)
            }
        }
        Surface(shape = RoundedCornerShape(20.dp), color = palette.forestBg) {
            Icon(Icons.Rounded.Security, contentDescription = null, tint = palette.accentGlow, modifier = Modifier.padding(16.dp).size(40.dp))
        }
        Text(
            if (isFirstSetup) "Owner Master Setup" else "Owner Command Panel",
            fontSize = 22.sp,
            fontWeight = FontWeight.ExtraBold,
            color = palette.textPrimary
        )
        Text(
            if (isFirstSetup) "Create your private Developer Login ID & Master Password (min 8 chars). Completely separate from all schools."
            else "Restricted vendor workspace. Sign in with your Developer Login ID & Master Password.",
            fontSize = 12.5.sp,
            color = palette.textSecondary
        )
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = palette.card,
            border = BorderStroke(1.dp, palette.border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = ownerId,
                    onValueChange = { ownerId = it.uppercase() },
                    label = { Text("Developer Login ID") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text(if (isFirstSetup) "Master Password (min 8 chars)" else "Master Password") },
                    leadingIcon = { Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    trailingIcon = {
                        IconButton(onClick = { showPw = !showPw }) {
                            Icon(if (showPw) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, contentDescription = null, modifier = Modifier.size(18.dp))
                        }
                    },
                    visualTransformation = if (showPw) VisualTransformation.None else PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                if (!state.ownerMessage.isNullOrBlank()) {
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = if (state.ownerIsError) palette.roseTintBg else palette.emeraldTintBg,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            state.ownerMessage,
                            fontSize = 12.sp,
                            color = if (state.ownerIsError) palette.roseText else palette.emeraldText,
                            modifier = Modifier.padding(10.dp)
                        )
                    }
                }
                Button(
                    onClick = { vm.ownerSetupOrLogin(ownerId, password) },
                    enabled = !state.ownerLoading,
                    colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    if (state.ownerLoading) CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
                    else Text(if (isFirstSetup) "Secure & Open Panel" else "Unlock Command Panel", color = Color.White, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun OwnerDashboardBody(
    state: AppUiState,
    vm: AppViewModel,
    onClose: () -> Unit
) {
    val palette = LocalImsPalette.current
    val tabs = listOf("Overview", "Clients & Keys", "School & DB", "Brand", "Security")
    var selectedTab by remember { mutableIntStateOf(0) }
    var editingLic by remember { mutableStateOf<SchoolLicenseRecord?>(null) }
    var showNewLic by remember { mutableStateOf(false) }
    var selectedManageCode by remember(state.schoolLicenses) {
        mutableStateOf(state.schoolLicenses.firstOrNull()?.clientCode.orEmpty())
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Header
        Surface(color = palette.forestBg, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        IconButton(onClick = onClose) {
                            Icon(Icons.Rounded.ArrowBack, contentDescription = "Exit", tint = Color.White)
                        }
                        Column {
                            Text("Owner Command Panel", fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                            Text("ID: ${state.ownerId} · Directory Only", fontSize = 11.sp, color = palette.accentGlow)
                        }
                    }
                    Row {
                        IconButton(onClick = { vm.loadOwnerWorkspace() }) {
                            Icon(Icons.Rounded.Refresh, contentDescription = "Refresh", tint = Color.White)
                        }
                        IconButton(onClick = { vm.ownerLogout(); onClose() }) {
                            Icon(Icons.Rounded.Logout, contentDescription = "Lock", tint = Color(0xFFFDA4AF))
                        }
                    }
                }
            }
        }

        ScrollableTabRow(selectedTabIndex = selectedTab, containerColor = palette.card, edgePadding = 8.dp) {
            tabs.forEachIndexed { idx, title ->
                Tab(selected = selectedTab == idx, onClick = { selectedTab = idx }, text = { Text(title, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold) })
            }
        }

        if (!state.ownerMessage.isNullOrBlank()) {
            Surface(
                color = if (state.ownerIsError) palette.roseTintBg else palette.emeraldTintBg,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp),
                shape = RoundedCornerShape(10.dp)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        state.ownerMessage,
                        fontSize = 11.5.sp,
                        color = if (state.ownerIsError) palette.roseText else palette.emeraldText,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(onClick = { vm.clearOwnerMessage() }) { Text("OK", fontSize = 11.sp) }
                }
            }
        }

        if (state.ownerLoading) {
            LinearProgressIndicator(modifier = Modifier.fillMaxWidth(), color = palette.hotPink)
        }

        when (selectedTab) {
            0 -> OwnerOverviewTab(state, vm, onOpenManage = { code -> selectedManageCode = code; selectedTab = 2 })
            1 -> OwnerClientsTab(
                state = state,
                vm = vm,
                onNew = { showNewLic = true },
                onEdit = { editingLic = it },
                onManage = { code -> selectedManageCode = code; selectedTab = 2 }
            )
            2 -> OwnerManageDbTab(
                state = state,
                vm = vm,
                selectedCode = selectedManageCode,
                onSelectCode = { selectedManageCode = it }
            )
            3 -> OwnerBrandTab(state, vm)
            4 -> OwnerSecurityTab(state, vm)
        }
    }

    if (showNewLic || editingLic != null) {
        OwnerSchoolEditorDialog(
            initial = editingLic,
            existingPrefixes = state.schoolLicenses.filter { it.clientCode != editingLic?.clientCode }.map { it.schoolPrefix },
            existingCodes = state.schoolLicenses.map { it.clientCode },
            isSubmitting = state.ownerLoading,
            vm = vm,
            onDismiss = { showNewLic = false; editingLic = null },
            onSaved = { showNewLic = false; editingLic = null }
        )
    }
}

@Composable
private fun OwnerOverviewTab(state: AppUiState, vm: AppViewModel, onOpenManage: (String) -> Unit) {
    val palette = LocalImsPalette.current
    val total = state.schoolLicenses.size
    val connected = state.schoolLicenses.count { it.hasPersonalDb }
    val active = state.schoolLicenses.count { it.status == "active" }
    val nearFull = state.storageMap.values.count { it.usedPct >= 65.0 }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item { SectionHelpCard("owner") }
        item {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = palette.emeraldTintBg,
                border = BorderStroke(1.dp, palette.emeraldText.copy(alpha = 0.3f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    "Directory-Only Isolation Active: Main DB stores only licensing & personal DB routing. Every school stores students, fees, marks & files inside its own personal Supabase DB.",
                    fontSize = 11.5.sp,
                    color = palette.emeraldText,
                    modifier = Modifier.padding(12.dp)
                )
            }
        }
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OwnerKpiCard("Schools", "$total", palette.textPrimary, Modifier.weight(1f))
                OwnerKpiCard("Personal DB", "$connected/$total", palette.emeraldText, Modifier.weight(1f))
                OwnerKpiCard("Active", "$active", palette.hotPink, Modifier.weight(1f))
                OwnerKpiCard("Near Full", "$nearFull", if (nearFull > 0) palette.roseText else palette.textMuted, Modifier.weight(1f))
            }
        }
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("Live School DB Storage", fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                TextButton(onClick = { vm.refreshAllSchoolsStorage() }) { Text("Scan All", fontSize = 12.sp) }
            }
        }
        items(state.schoolLicenses, key = { it.clientCode }) { lic ->
            val st = state.storageMap[lic.clientCode]
            StorageSummaryRow(lic, st, onClick = { onOpenManage(lic.clientCode) })
        }
    }
}

@Composable
private fun OwnerKpiCard(label: String, value: String, color: Color, modifier: Modifier) {
    val palette = LocalImsPalette.current
    Surface(shape = RoundedCornerShape(14.dp), color = palette.card, border = BorderStroke(1.dp, palette.border), modifier = modifier) {
        Column(modifier = Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(value, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = color)
            Text(label, fontSize = 10.sp, color = palette.textMuted, maxLines = 1)
        }
    }
}

@Composable
private fun StorageSummaryRow(lic: SchoolLicenseRecord, st: SchoolStorageStats?, onClick: () -> Unit) {
    val palette = LocalImsPalette.current
    val pct = st?.usedPct ?: 0.0
    val accent = storageAccentColor(pct, st?.status ?: if (lic.hasPersonalDb) "idle" else "missing_db")

    Surface(
        shape = RoundedCornerShape(16.dp),
        color = palette.card,
        border = BorderStroke(1.dp, palette.border),
        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).clickable(onClick = onClick)
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(lic.schoolName, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("${lic.clientCode} · Prefix ${lic.schoolPrefix} · Admin ${lic.adminLoginId}", fontSize = 10.5.sp, color = palette.textMuted)
                }
                Surface(shape = RoundedCornerShape(999.dp), color = accent.copy(alpha = 0.14f)) {
                    Text(
                        when {
                            !lic.hasPersonalDb -> "DB Missing!"
                            st == null -> "Scanning..."
                            !st.ok -> "Error"
                            st.source == "exact_postgres" -> "Exact ${"%.1f".format(pct)}%"
                            else -> "Est ${"%.1f".format(pct)}%"
                        },
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = accent,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }
            if (st != null && st.ok) {
                LinearProgressIndicator(
                    progress = { (pct / 100.0).toFloat().coerceIn(0f, 1f) },
                    color = accent,
                    trackColor = palette.chipBg,
                    modifier = Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(999.dp))
                )
                Text(
                    "Used: ${IdSystem.formatBytes(st.usedBytes)} / ${st.quotaMb} MB  ·  Free: ${IdSystem.formatBytes(st.freeBytes)}  ·  ${st.totalRows} rows",
                    fontSize = 10.5.sp,
                    color = palette.textSecondary
                )
            } else if (!lic.hasPersonalDb) {
                Text("Personal Supabase DB NOT attached! Tap to configure.", fontSize = 11.sp, color = palette.roseText)
            } else if (st != null && st.error.isNotBlank()) {
                Text(st.error, fontSize = 11.sp, color = palette.roseText)
            }
        }
    }
}

@Composable
private fun OwnerClientsTab(
    state: AppUiState,
    vm: AppViewModel,
    onNew: () -> Unit,
    onEdit: (SchoolLicenseRecord) -> Unit,
    onManage: (String) -> Unit
) {
    val palette = LocalImsPalette.current
    val ctx = LocalContext.current
    var resetTarget by remember { mutableStateOf<SchoolLicenseRecord?>(null) }

    Column(modifier = Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Registered Schools (${state.schoolLicenses.size})", fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
            Button(onClick = onNew, colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink), shape = RoundedCornerShape(12.dp)) {
                Icon(Icons.Rounded.Add, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(4.dp))
                Text("Register School", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize()) {
            items(state.schoolLicenses, key = { it.clientCode }) { lic ->
                val st = state.storageMap[lic.clientCode]
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(lic.schoolName, fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                Text("Code: ${lic.clientCode} · Prefix: ${lic.schoolPrefix} · ${lic.plan}", fontSize = 11.sp, color = palette.textMuted)
                            }
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = if (lic.hasPersonalDb) palette.emeraldTintBg else palette.roseTintBg
                            ) {
                                Text(
                                    if (lic.hasPersonalDb) "Personal DB" else "DB Missing!",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (lic.hasPersonalDb) palette.emeraldText else palette.roseText,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                )
                            }
                        }
                        Text("Admin ID: ${lic.adminLoginId}  ·  Key: ${lic.licenseKey}", fontSize = 11.5.sp, color = palette.textSecondary)
                        Text("Status: ${lic.status}  ·  Quota: ${lic.dbQuotaMb} MB", fontSize = 11.sp, color = palette.textMuted)
                        if (st != null && st.ok) {
                            val accent = storageAccentColor(st.usedPct, st.status)
                            LinearProgressIndicator(
                                progress = { (st.usedPct / 100.0).toFloat().coerceIn(0f, 1f) },
                                color = accent,
                                trackColor = palette.chipBg,
                                modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(999.dp))
                            )
                            Text("${IdSystem.formatBytes(st.usedBytes)} used · ${IdSystem.formatBytes(st.freeBytes)} free", fontSize = 10.5.sp, color = accent)
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            OutlinedButton(onClick = { onManage(lic.clientCode) }) {
                                Icon(Icons.Rounded.Storage, contentDescription = null, modifier = Modifier.size(14.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Manage & DB", fontSize = 11.sp)
                            }
                            OutlinedButton(onClick = { onEdit(lic) }) {
                                Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(14.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Edit", fontSize = 11.sp)
                            }
                            OutlinedButton(onClick = { resetTarget = lic }) {
                                Text("Set ID/PW", fontSize = 11.sp)
                            }
                            OutlinedButton(onClick = {
                                val msg = "Hello ${lic.schoolName}!\nYour i MS School ERP v6.1 portal is ready.\n\nSchool Code: ${lic.clientCode}\n3-Letter Prefix: ${lic.schoolPrefix}\nAdmin Login ID: ${lic.adminLoginId}\nLicense Key: ${lic.licenseKey}\nStudent ID format: ${lic.schoolPrefix}260001\nTeacher ID format: ${lic.schoolPrefix}T26001\n\nActivate or log in from the app/web portal using your Login ID + Password (no email needed)."
                                openWhatsApp(ctx, lic.contactPhone, msg)
                            }) {
                                Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(14.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("WhatsApp", fontSize = 11.sp)
                            }
                            TextButton(onClick = { vm.deleteOwnerSchoolLicense(lic.clientCode) }) {
                                Icon(Icons.Rounded.Delete, contentDescription = null, tint = palette.roseText, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }
        }
    }

    if (resetTarget != null) {
        val target = resetTarget!!
        var newId by remember { mutableStateOf(target.adminLoginId) }
        var newPw by remember { mutableStateOf(IdSystem.generateSimplePassword(target.schoolPrefix)) }
        AlertDialog(
            onDismissRequest = { resetTarget = null },
            title = { Text("Reset Admin ID / Password", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(target.schoolName, fontSize = 12.5.sp, color = palette.textSecondary)
                    OutlinedTextField(value = newId, onValueChange = { newId = it.uppercase() }, label = { Text("Admin Login ID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = newPw, onValueChange = { newPw = it }, label = { Text("New Password (min 6 chars)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    TextButton(onClick = { newPw = IdSystem.generateSimplePassword(target.schoolPrefix) }) {
                        Text("Generate Random Password")
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        vm.resetOwnerSchoolAdminCreds(target.clientCode, newId, newPw) {
                            copyText(ctx, "Admin Credentials", "Admin ID: $newId\nPassword: $newPw")
                            resetTarget = null
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
                ) { Text("Save & Copy", color = Color.White) }
            },
            dismissButton = { TextButton(onClick = { resetTarget = null }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun OwnerManageDbTab(
    state: AppUiState,
    vm: AppViewModel,
    selectedCode: String,
    onSelectCode: (String) -> Unit
) {
    val palette = LocalImsPalette.current
    val ctx = LocalContext.current
    val lic = state.schoolLicenses.firstOrNull { it.clientCode == selectedCode } ?: state.schoolLicenses.firstOrNull()

    if (lic == null) {
        Box(modifier = Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
            Text("Register a school first under Clients & Keys.", color = palette.textMuted)
        }
        return
    }

    val st = state.storageMap[lic.clientCode]
    var profile by remember(lic.clientCode) {
        mutableStateOf(
            SchoolSettings(
                schoolName = lic.schoolName,
                principalName = lic.principalName,
                address = lic.address,
                phone = lic.contactPhone,
                email = lic.contactEmail,
                logoUrl = lic.logoUrl,
                estdYear = lic.estdYear,
                regNo = lic.regNo,
                board = lic.board,
                medium = lic.medium,
                upiId = lic.upiId
            )
        )
    }
    LaunchedEffect(lic.clientCode) {
        vm.loadOwnerSchoolProfile(lic) { loaded -> profile = loaded }
        vm.refreshSchoolStorage(lic)
    }

    val modulesObj = remember(lic.enabledModulesJson) {
        runCatching { JSONObject(lic.enabledModulesJson) }.getOrElse { JSONObject() }
    }
    val moduleKeys = listOf(
        "profile_edit" to "Allow School to Edit Profile",
        "students" to "Students Module",
        "attendance" to "Attendance Module",
        "erp" to "ERP Fees & UPI",
        "marksheet" to "Marksheets & Ranks",
        "id_cards" to "ID Cards",
        "calendar" to "Academic Calendar",
        "visitors" to "Visitor & Gate Pass",
        "library" to "Library Manager"
    )

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // School selector chips
        Row(modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            state.schoolLicenses.forEach { item ->
                FilterChip(
                    selected = item.clientCode == lic.clientCode,
                    onClick = { onSelectCode(item.clientCode) },
                    label = { Text("${item.schoolPrefix} · ${item.schoolName.take(14)}", fontSize = 11.5.sp) }
                )
            }
        }

        // Big Storage Gauge Card
        val pct = st?.usedPct ?: 0.0
        val accent = storageAccentColor(pct, st?.status ?: "idle")
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = palette.card,
            border = BorderStroke(1.2.dp, accent.copy(alpha = 0.45f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Personal DB Storage Monitor", fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
                    IconButton(onClick = { vm.refreshSchoolStorage(lic) }) {
                        Icon(Icons.Rounded.Refresh, contentDescription = "Rescan", tint = palette.hotPink)
                    }
                }
                if (st != null && st.ok) {
                    Text(
                        "${IdSystem.formatBytes(st.usedBytes)} used  ·  ${IdSystem.formatBytes(st.freeBytes)} free",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = accent
                    )
                    LinearProgressIndicator(
                        progress = { (pct / 100.0).toFloat().coerceIn(0f, 1f) },
                        color = accent,
                        trackColor = palette.chipBg,
                        modifier = Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(999.dp))
                    )
                    Text(
                        "Quota: ${st.quotaMb} MB (${"%.1f".format(pct)}%) · Source: ${if (st.source == "exact_postgres") "Exact Postgres pg_database_size()" else "Estimated row count"} · ${st.totalRows} rows",
                        fontSize = 11.sp,
                        color = palette.textSecondary
                    )
                    if (st.source == "estimated") {
                        OutlinedButton(onClick = {
                            copyText(ctx, "Exact Storage RPC SQL", EXACT_STORAGE_SQL_SNIPPET)
                            vm.showToast("Exact-MB SQL copied! Run in this school's Supabase SQL Editor.")
                        }) {
                            Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Copy Exact-MB SQL RPC", fontSize = 11.5.sp)
                        }
                    }
                    if (st.tables.isNotEmpty()) {
                        Column(verticalArrangement = Arrangement.spacedBy(3.dp), modifier = Modifier.padding(top = 4.dp)) {
                            Text("Table Breakdown (Top ${minOf(19, st.tables.size)})", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                            st.tables.take(19).forEach { tbl ->
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text(tbl.tableName, fontSize = 11.sp, color = palette.textSecondary)
                                    Text("${tbl.rowEstimate} rows · ${IdSystem.formatBytes(tbl.bytes)}", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                                }
                            }
                        }
                    }
                } else {
                    Text(st?.error?.ifBlank { "Scanning personal DB..." } ?: "Scanning personal DB...", fontSize = 12.sp, color = palette.roseText)
                }
            }
        }

        // Labeled Official School Profile Editor (Writes directly to school's personal DB!)
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = palette.card,
            border = BorderStroke(1.dp, palette.border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Official School Profile (Personal DB)", fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                OutlinedTextField(value = profile.schoolName, onValueChange = { profile = profile.copy(schoolName = it) }, label = { Text("School Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.principalName, onValueChange = { profile = profile.copy(principalName = it) }, label = { Text("Principal Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.address, onValueChange = { profile = profile.copy(address = it) }, label = { Text("School Address") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.phone, onValueChange = { profile = profile.copy(phone = it) }, label = { Text("Contact Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.email, onValueChange = { profile = profile.copy(email = it) }, label = { Text("School Email") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.logoUrl, onValueChange = { profile = profile.copy(logoUrl = it) }, label = { Text("School Logo URL") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.estdYear, onValueChange = { profile = profile.copy(estdYear = it) }, label = { Text("Established Year") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.regNo, onValueChange = { profile = profile.copy(regNo = it) }, label = { Text("Registration / DISE No") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.board, onValueChange = { profile = profile.copy(board = it) }, label = { Text("Board (e.g. WBBSE / CBSE)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.medium, onValueChange = { profile = profile.copy(medium = it) }, label = { Text("Medium") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = profile.upiId, onValueChange = { profile = profile.copy(upiId = it) }, label = { Text("Fee UPI ID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = { vm.saveOwnerSchoolProfile(lic, profile) {} },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Save Profile to Personal DB", color = Color.White, fontWeight = FontWeight.Bold) }
            }
        }

        // Per-School Module Toggles
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = palette.card,
            border = BorderStroke(1.dp, palette.border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Per-School Module Permissions", fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                moduleKeys.forEach { (key, label) ->
                    val defaultOn = key != "profile_edit"
                    val isEnabled = modulesObj.optBoolean(key, defaultOn)
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(label, fontSize = 12.5.sp, color = palette.textPrimary)
                        Switch(checked = isEnabled, onCheckedChange = { vm.toggleOwnerSchoolModule(lic, key, it) })
                    }
                }
            }
        }
        Spacer(Modifier.height(16.dp))
    }
}

@Composable
private fun OwnerBrandTab(state: AppUiState, vm: AppViewModel) {
    val palette = LocalImsPalette.current
    var cfg by remember(state.devControlsFull) { mutableStateOf(state.devControlsFull) }
    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("Global White-Label Brand", fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = palette.textPrimary)
        Text("Displayed on the Login screen before any school signs in. School logos never leak on login.", fontSize = 12.sp, color = palette.textSecondary)
        OutlinedTextField(value = cfg.softwareName, onValueChange = { cfg = cfg.copy(softwareName = it) }, label = { Text("Software Brand Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = cfg.softwareTagline, onValueChange = { cfg = cfg.copy(softwareTagline = it) }, label = { Text("Tagline") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = cfg.softwareLogoUrl, onValueChange = { cfg = cfg.copy(softwareLogoUrl = it) }, label = { Text("Software Logo URL") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = cfg.devSupportName, onValueChange = { cfg = cfg.copy(devSupportName = it) }, label = { Text("Support Contact Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = cfg.devSupportPhone, onValueChange = { cfg = cfg.copy(devSupportPhone = it) }, label = { Text("Support WhatsApp / Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Maintenance Mode", fontWeight = FontWeight.Bold, color = palette.textPrimary)
            Switch(checked = cfg.maintenanceMode, onCheckedChange = { cfg = cfg.copy(maintenanceMode = it) })
        }
        OutlinedTextField(value = cfg.maintenanceMessage, onValueChange = { cfg = cfg.copy(maintenanceMessage = it) }, label = { Text("Maintenance Banner Message") }, modifier = Modifier.fillMaxWidth())
        Button(
            onClick = { vm.saveOwnerBrand(cfg) },
            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) { Text("Save Global Brand", color = Color.White, fontWeight = FontWeight.Bold) }
    }
}

@Composable
private fun OwnerSecurityTab(state: AppUiState, vm: AppViewModel) {
    val palette = LocalImsPalette.current
    var newId by remember(state.devControlsFull.devOwnerId) { mutableStateOf(state.devControlsFull.devOwnerId) }
    var newPw by remember { mutableStateOf("") }

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Surface(shape = RoundedCornerShape(16.dp), color = palette.card, border = BorderStroke(1.dp, palette.border), modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Rotate Owner Credentials", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                OutlinedTextField(value = newId, onValueChange = { newId = it.uppercase() }, label = { Text("Developer Login ID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = newPw, onValueChange = { newPw = it }, label = { Text("New Master Password (blank keeps current)") }, visualTransformation = PasswordVisualTransformation(), singleLine = true, modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = { vm.rotateOwnerCredentials(newId, newPw); newPw = "" },
                    colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Update Owner Security", color = Color.White, fontWeight = FontWeight.Bold) }
            }
        }

        Text("Recent Security & Audit Logs", fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
        if (state.ownerAuditLogs.isEmpty()) {
            Text("No audit entries yet.", fontSize = 12.sp, color = palette.textMuted)
        } else {
            state.ownerAuditLogs.forEach { log ->
                Surface(shape = RoundedCornerShape(12.dp), color = palette.card, border = BorderStroke(1.dp, palette.border), modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text("${log.action.uppercase()} · ${log.actor}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = palette.hotPink)
                        Text(log.summary, fontSize = 12.sp, color = palette.textPrimary)
                        Text(log.createdAt.take(19).replace("T", " "), fontSize = 10.sp, color = palette.textMuted)
                    }
                }
            }
        }
    }
}

@Composable
private fun OwnerSchoolEditorDialog(
    initial: SchoolLicenseRecord?,
    existingPrefixes: List<String>,
    existingCodes: List<String>,
    isSubmitting: Boolean,
    vm: AppViewModel,
    onDismiss: () -> Unit,
    onSaved: () -> Unit
) {
    val palette = LocalImsPalette.current
    val isNew = initial == null
    var schoolName by remember { mutableStateOf(initial?.schoolName.orEmpty()) }
    var prefix by remember { mutableStateOf(initial?.schoolPrefix.orEmpty()) }
    var principal by remember { mutableStateOf(initial?.principalName.orEmpty()) }
    var phone by remember { mutableStateOf(initial?.contactPhone.orEmpty()) }
    var email by remember { mutableStateOf(initial?.contactEmail.orEmpty()) }
    var address by remember { mutableStateOf(initial?.address.orEmpty()) }
    var logoUrl by remember { mutableStateOf(initial?.logoUrl.orEmpty()) }
    var supabaseUrl by remember { mutableStateOf(initial?.supabaseUrl.orEmpty()) }
    var supabaseAnonKey by remember { mutableStateOf(initial?.supabaseAnonKey.orEmpty()) }
    var quotaMb by remember { mutableStateOf((initial?.dbQuotaMb ?: 500).toString()) }
    var plan by remember { mutableStateOf(initial?.plan ?: "Pro") }
    var status by remember { mutableStateOf(initial?.status ?: "active") }
    var adminId by remember { mutableStateOf(initial?.adminLoginId.orEmpty()) }
    var adminPw by remember { mutableStateOf("") }
    var testStatus by remember { mutableStateOf<Pair<Boolean, String>?>(null) }

    val cleanPrefix = if (prefix.isNotBlank()) IdSystem.normalizeSchoolPrefix(prefix) else IdSystem.deriveSchoolPrefix(schoolName, existingPrefixes)
    val prefixCollision = existingPrefixes.any { it.equals(cleanPrefix, ignoreCase = true) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (isNew) "Register New School + Personal DB" else "Edit School & Personal DB", fontWeight = FontWeight.Bold, fontSize = 16.sp) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Surface(shape = RoundedCornerShape(10.dp), color = palette.amberTintBg, modifier = Modifier.fillMaxWidth()) {
                    Text(
                        "Mandatory: Every school MUST have its own Supabase Project URL & public anon key.",
                        fontSize = 11.sp,
                        color = palette.amberText,
                        modifier = Modifier.padding(8.dp)
                    )
                }
                OutlinedTextField(value = schoolName, onValueChange = { schoolName = it }, label = { Text("School Name *") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(
                    value = prefix,
                    onValueChange = { prefix = it.uppercase().take(3) },
                    label = { Text("3-Letter Prefix (auto: $cleanPrefix)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                if (prefixCollision) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Icon(Icons.Rounded.Warning, contentDescription = null, tint = palette.roseText, modifier = Modifier.size(14.dp))
                        Text("Prefix $cleanPrefix already used by another school!", fontSize = 10.5.sp, color = palette.roseText)
                    }
                }
                OutlinedTextField(value = principal, onValueChange = { principal = it }, label = { Text("Principal Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("WhatsApp / Contact Phone") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("School Email (optional)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = address, onValueChange = { address = it }, label = { Text("Address") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = logoUrl, onValueChange = { logoUrl = it }, label = { Text("School Logo URL") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = supabaseUrl, onValueChange = { supabaseUrl = it; testStatus = null }, label = { Text("Personal Supabase URL * (https://...)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = supabaseAnonKey, onValueChange = { supabaseAnonKey = it; testStatus = null }, label = { Text("Personal Public Anon Key *") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = quotaMb, onValueChange = { quotaMb = it.filter { ch -> ch.isDigit() } }, label = { Text("DB Quota MB (500 Free / 8192 Pro)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                    listOf("active", "pending_activation", "suspended").forEach { st ->
                        FilterChip(selected = status == st, onClick = { status = st }, label = { Text(st, fontSize = 10.sp) })
                    }
                }
                if (isNew) {
                    OutlinedTextField(value = adminPw, onValueChange = { adminPw = it }, label = { Text("Initial Admin Password (optional)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                }
                OutlinedButton(
                    onClick = { vm.testOwnerSchoolDb(supabaseUrl, supabaseAnonKey) { ok, msg -> testStatus = ok to msg } },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Test Personal DB Connection", fontSize = 11.5.sp) }
                if (testStatus != null) {
                    val (ok, msg) = testStatus!!
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        Icon(if (ok) Icons.Rounded.CheckCircle else Icons.Rounded.Warning, contentDescription = null, tint = if (ok) palette.emeraldText else palette.roseText, modifier = Modifier.size(15.dp))
                        Text(msg, fontSize = 11.sp, color = if (ok) palette.emeraldText else palette.roseText)
                    }
                }
            }
        },
        confirmButton = {
            Button(
                enabled = !isSubmitting,
                onClick = {
                    val code = initial?.clientCode ?: IdSystem.generateSchoolCode(cleanPrefix, existingCodes)
                    val finalAdminId = adminId.trim().uppercase().ifBlank { initial?.adminLoginId ?: IdSystem.generateAdminLoginId(cleanPrefix) }
                    val pwHash = if (adminPw.trim().length >= 6) IdSystem.hashCredential(adminPw.trim()) else initial?.adminPasswordHash.orEmpty()
                    val rec = (initial ?: SchoolLicenseRecord()).copy(
                        clientCode = code,
                        schoolPrefix = cleanPrefix,
                        adminLoginId = finalAdminId,
                        adminPasswordHash = pwHash,
                        licenseKey = initial?.licenseKey ?: IdSystem.generateLicenseKey(plan),
                        schoolName = schoolName.trim(),
                        principalName = principal.trim(),
                        contactPhone = phone.trim(),
                        contactEmail = email.trim(),
                        address = address.trim(),
                        logoUrl = logoUrl.trim(),
                        supabaseUrl = supabaseUrl.trim().trimEnd('/'),
                        supabaseAnonKey = supabaseAnonKey.trim(),
                        dbQuotaMb = quotaMb.toIntOrNull()?.coerceAtLeast(50) ?: 500,
                        plan = plan,
                        status = status
                    )
                    vm.saveOwnerSchoolLicense(rec, isNew, onSaved)
                },
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) { Text(if (isNew) "Verify & Register" else "Verify & Update", color = Color.White) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
