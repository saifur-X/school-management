package com.saifurx.ims.ui.screens

import android.app.DatePickerDialog
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material.icons.rounded.Work
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.components.SlidingThemeToggle
import com.saifurx.ims.ui.components.StaggeredEntrance
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import java.util.Calendar
import java.util.Locale

@Composable
fun LoginScreen(
    state: AppUiState,
    onSetTheme: (ThemePreference) -> Unit,
    onLoginAdmin: (String, String) -> Unit,
    onLoginTeacher: (String, String) -> Unit,
    onLoginStudent: (String, String) -> Unit,
    onClearError: () -> Unit,
    onSaveServerConfig: (String, String) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current

    var selectedRole by remember { mutableStateOf(UserRole.ADMIN) }
    var email by remember { mutableStateOf("") }
    var adminPass by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var teacherPass by remember { mutableStateOf("") }
    var uniqueId by remember { mutableStateOf("") }
    var dob by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var showConfigDialog by remember { mutableStateOf(false) }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = palette.cardAlt,
        unfocusedContainerColor = palette.cardAlt,
        focusedBorderColor = palette.hotPink,
        unfocusedBorderColor = palette.border,
        focusedTextColor = palette.textPrimary,
        unfocusedTextColor = palette.textPrimary,
        cursorColor = palette.hotPink
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.canvas)
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        // Top Utility Row: Optional Server Setup + Sliding White/Dark Toggle
        StaggeredEntrance(index = 0, modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (!state.isUsingBuiltInConfig) {
                    Surface(
                        shape = CircleShape,
                        color = if (state.isConfigured) palette.emeraldTintBg else palette.amberTintBg,
                        border = BorderStroke(
                            1.dp,
                            if (state.isConfigured) palette.emeraldText.copy(alpha = 0.35f)
                            else palette.amberText.copy(alpha = 0.45f)
                        ),
                        modifier = Modifier
                            .clip(CircleShape)
                            .clickable { showConfigDialog = true }
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Settings,
                                contentDescription = "Server config",
                                tint = if (state.isConfigured) palette.emeraldText else palette.amberText,
                                modifier = Modifier.size(14.dp)
                            )
                            Text(
                                text = if (state.isConfigured) "Server Ready" else "Connect Server",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (state.isConfigured) palette.emeraldText else palette.amberText
                            )
                        }
                    }
                } else {
                    Spacer(modifier = Modifier.width(8.dp))
                }

                SlidingThemeToggle(
                    isDark = palette.isDark,
                    onSelect = onSetTheme
                )
            }
        }

        Spacer(modifier = Modifier.height(18.dp))

        // Main Editorial Login Card
        StaggeredEntrance(index = 1, modifier = Modifier.fillMaxWidth()) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(28.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                shadowElevation = 6.dp
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    // Forest Green Brand Header
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(palette.forestBg)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 20.dp, vertical = 18.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            SchoolLogoAvatar(
                                logoUrl = state.school.logoUrl,
                                size = 48.dp,
                                cornerRadius = 15.dp
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = state.school.schoolName.ifBlank { "i MS" },
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontStyle = FontStyle.Italic,
                                    fontFamily = FontFamily.Serif,
                                    color = Color(0xFFFFFDF8),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                if (state.school.address.isNotBlank()) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                                        modifier = Modifier.padding(top = 3.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.LocationOn,
                                            contentDescription = null,
                                            tint = palette.hotPink,
                                            modifier = Modifier.size(12.dp)
                                        )
                                        Text(
                                            text = state.school.address,
                                            fontSize = 11.sp,
                                            color = Color(0xCCF6EFE2),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                } else {
                                    Text(
                                        text = "Native School Management App",
                                        fontSize = 11.sp,
                                        color = Color(0xB8F6EFE2),
                                        modifier = Modifier.padding(top = 2.dp)
                                    )
                                }
                            }
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(2.5.dp)
                                .background(palette.hotPink)
                        )
                    }

                    // Form Body
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(20.dp)
                    ) {
                        Text(
                            text = "স্বাগতম",
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Serif,
                            color = palette.textPrimary
                        )
                        Text(
                            text = "আপনার রোল সিলেক্ট করে লগইন করুন",
                            fontSize = 12.sp,
                            color = palette.textSecondary,
                            modifier = Modifier.padding(top = 2.dp, bottom = 16.dp)
                        )

                        // Server not configured helper prompt
                        if (!state.isConfigured) {
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = palette.amberTintBg,
                                border = BorderStroke(1.dp, palette.amberText.copy(alpha = 0.4f)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 14.dp)
                                    .clickable { showConfigDialog = true }
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text(
                                        text = "One-time Supabase Setup Required",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = palette.amberText
                                    )
                                    Text(
                                        text = "Tap kore tomar Supabase URL ar Anon Key paste koro (ba GitHub Secrets-e add kore rebuild koro).",
                                        fontSize = 11.sp,
                                        color = palette.textPrimary,
                                        modifier = Modifier.padding(top = 2.dp)
                                    )
                                }
                            }
                        }

                        // 3-Role Sliding Pill Switcher
                        RolePillSwitcher(
                            selectedRole = selectedRole,
                            onSelectRole = {
                                selectedRole = it
                                showPassword = false
                                onClearError()
                            }
                        )

                        Spacer(modifier = Modifier.height(16.dp))

                        // Inline Error Message
                        if (!state.authError.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = palette.roseTintBg,
                                border = BorderStroke(1.dp, palette.roseText.copy(alpha = 0.35f)),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 14.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.ErrorOutline,
                                        contentDescription = null,
                                        tint = palette.roseText,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = state.authError,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = palette.roseText
                                    )
                                }
                            }
                        }

                        when (selectedRole) {
                            UserRole.ADMIN -> {
                                FieldLabel("অ্যাডমিন ইমেইল")
                                OutlinedTextField(
                                    value = email,
                                    onValueChange = { email = it; onClearError() },
                                    placeholder = { Text("ইমেইল লিখুন", fontSize = 13.sp, color = palette.textMuted) },
                                    leadingIcon = {
                                        Icon(Icons.Rounded.Email, null, tint = palette.textMuted, modifier = Modifier.size(18.dp))
                                    },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = fieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(12.dp))
                                FieldLabel("পাসওয়ার্ড")
                                OutlinedTextField(
                                    value = adminPass,
                                    onValueChange = { adminPass = it; onClearError() },
                                    placeholder = { Text("পাসওয়ার্ড লিখুন", fontSize = 13.sp, color = palette.textMuted) },
                                    leadingIcon = {
                                        Icon(Icons.Rounded.Lock, null, tint = palette.textMuted, modifier = Modifier.size(18.dp))
                                    },
                                    trailingIcon = {
                                        IconButton(onClick = { showPassword = !showPassword }) {
                                            Icon(
                                                imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                                contentDescription = "Toggle password",
                                                tint = palette.textMuted,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    },
                                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    colors = fieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(18.dp))
                                PrimaryPinkLoginButton(
                                    label = "Admin Login",
                                    isLoading = state.isSubmitting,
                                    onClick = { onLoginAdmin(email, adminPass) }
                                )
                            }

                            UserRole.TEACHER -> {
                                FieldLabel("মোবাইল নম্বর")
                                OutlinedTextField(
                                    value = phone,
                                    onValueChange = { phone = it; onClearError() },
                                    placeholder = { Text("রেজিস্টার্ড মোবাইল নম্বর", fontSize = 13.sp, color = palette.textMuted) },
                                    leadingIcon = {
                                        Icon(Icons.Rounded.Phone, null, tint = palette.textMuted, modifier = Modifier.size(18.dp))
                                    },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = fieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(12.dp))
                                FieldLabel("পাসওয়ার্ড")
                                OutlinedTextField(
                                    value = teacherPass,
                                    onValueChange = { teacherPass = it; onClearError() },
                                    placeholder = { Text("পাসওয়ার্ড লিখুন", fontSize = 13.sp, color = palette.textMuted) },
                                    leadingIcon = {
                                        Icon(Icons.Rounded.Lock, null, tint = palette.textMuted, modifier = Modifier.size(18.dp))
                                    },
                                    trailingIcon = {
                                        IconButton(onClick = { showPassword = !showPassword }) {
                                            Icon(
                                                imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                                contentDescription = "Toggle password",
                                                tint = palette.textMuted,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    },
                                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    colors = fieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(18.dp))
                                PrimaryPinkLoginButton(
                                    label = "Teacher Login",
                                    isLoading = state.isSubmitting,
                                    onClick = { onLoginTeacher(phone, teacherPass) }
                                )
                            }

                            UserRole.STUDENT -> {
                                FieldLabel("Student Unique ID")
                                OutlinedTextField(
                                    value = uniqueId,
                                    onValueChange = { uniqueId = it; onClearError() },
                                    placeholder = { Text("ইউনিক আইডি লিখুন", fontSize = 13.sp, color = palette.textMuted) },
                                    leadingIcon = {
                                        Icon(Icons.Rounded.Person, null, tint = palette.textMuted, modifier = Modifier.size(18.dp))
                                    },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = fieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(12.dp))
                                FieldLabel("জন্মতারিখ (YYYY-MM-DD)")
                                OutlinedTextField(
                                    value = dob,
                                    onValueChange = { dob = it; onClearError() },
                                    placeholder = { Text("YYYY-MM-DD (Tap calendar)", fontSize = 13.sp, color = palette.textMuted) },
                                    leadingIcon = {
                                        Icon(Icons.Rounded.CalendarToday, null, tint = palette.textMuted, modifier = Modifier.size(18.dp))
                                    },
                                    trailingIcon = {
                                        IconButton(onClick = {
                                            val cal = Calendar.getInstance()
                                            DatePickerDialog(
                                                context,
                                                { _, y, m, d ->
                                                    dob = String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, d)
                                                    onClearError()
                                                },
                                                cal.get(Calendar.YEAR) - 10,
                                                cal.get(Calendar.MONTH),
                                                cal.get(Calendar.DAY_OF_MONTH)
                                            ).show()
                                        }) {
                                            Icon(
                                                imageVector = Icons.Rounded.CalendarToday,
                                                contentDescription = "Pick Date",
                                                tint = palette.hotPink,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    },
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    colors = fieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(18.dp))
                                PrimaryPinkLoginButton(
                                    label = "Student Login",
                                    isLoading = state.isSubmitting,
                                    onClick = { onLoginStudent(uniqueId, dob) }
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(18.dp))
                        HorizontalDivider(color = palette.border)
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.AdminPanelSettings,
                                contentDescription = null,
                                tint = palette.textPrimary,
                                modifier = Modifier.size(14.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "100% Native Role-Based Access",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = palette.textMuted
                            )
                        }
                    }
                }
            }
        }
    }

    if (showConfigDialog) {
        ServerConfigDialog(
            onDismiss = { showConfigDialog = false },
            onSave = { u, k ->
                onSaveServerConfig(u, k)
                showConfigDialog = false
            }
        )
    }
}

@Composable
private fun FieldLabel(text: String) {
    val palette = LocalImsPalette.current
    Text(
        text = text,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
        color = palette.textPrimary,
        modifier = Modifier.padding(bottom = 5.dp)
    )
}

@Composable
private fun RolePillSwitcher(
    selectedRole: UserRole,
    onSelectRole: (UserRole) -> Unit
) {
    val palette = LocalImsPalette.current
    val roles: List<Triple<UserRole, String, ImageVector>> = listOf(
        Triple(UserRole.ADMIN, "Admin", Icons.Rounded.AdminPanelSettings),
        Triple(UserRole.TEACHER, "Teacher", Icons.Rounded.Work),
        Triple(UserRole.STUDENT, "Student", Icons.Rounded.School)
    )
    val selectedIdx = roles.indexOfFirst { it.first == selectedRole }.coerceAtLeast(0)

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxWidth()
            .height(44.dp)
            .clip(CircleShape)
            .background(palette.chipBg)
            .border(1.dp, palette.border, CircleShape)
            .padding(4.dp)
    ) {
        val slotWidth = maxWidth / 3
        val indicatorOffset by animateDpAsState(
            targetValue = slotWidth * selectedIdx,
            animationSpec = spring(dampingRatio = 0.74f, stiffness = Spring.StiffnessMedium),
            label = "roleIndicator"
        )

        Box(
            modifier = Modifier
                .offset(x = indicatorOffset)
                .width(slotWidth)
                .fillMaxHeight()
                .clip(CircleShape)
                .background(if (palette.isDark) Color(0xFF1F5943) else palette.forestBg)
        )

        Row(modifier = Modifier.fillMaxSize()) {
            roles.forEach { (role, label, icon) ->
                val active = role == selectedRole
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(CircleShape)
                        .clickable { onSelectRole(role) },
                    contentAlignment = Alignment.Center
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = if (active) palette.hotPink else palette.textSecondary,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = label,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (active) Color(0xFFFFFDF8) else palette.textSecondary
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PrimaryPinkLoginButton(
    label: String,
    isLoading: Boolean,
    onClick: () -> Unit
) {
    val palette = LocalImsPalette.current
    Button(
        onClick = onClick,
        enabled = !isLoading,
        shape = CircleShape,
        colors = ButtonDefaults.buttonColors(
            containerColor = palette.hotPink,
            contentColor = Color.White
        ),
        modifier = Modifier
            .fillMaxWidth()
            .height(50.dp)
    ) {
        if (isLoading) {
            CircularProgressIndicator(
                color = Color.White,
                strokeWidth = 2.2.dp,
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.width(10.dp))
            Text("Verifying...", fontWeight = FontWeight.Bold, fontSize = 14.sp)
        } else {
            Text(label, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Spacer(modifier = Modifier.width(6.dp))
            Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                contentDescription = null,
                modifier = Modifier.size(16.dp)
            )
        }
    }
}

@Composable
fun ServerConfigDialog(
    onDismiss: () -> Unit,
    onSave: (String, String) -> Unit
) {
    val palette = LocalImsPalette.current
    var url by remember { mutableStateOf("") }
    var key by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        title = {
            Text(
                text = "Connect Supabase Server",
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Serif,
                color = palette.textPrimary
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Supabase Project Settings -> API theke URL ar anon public key paste koro:",
                    fontSize = 12.sp,
                    color = palette.textSecondary
                )
                OutlinedTextField(
                    value = url,
                    onValueChange = { url = it },
                    label = { Text("Supabase Project URL") },
                    placeholder = { Text("https://xxxx.supabase.co") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = key,
                    onValueChange = { key = it },
                    label = { Text("Supabase Anon Key") },
                    placeholder = { Text("eyJhbGci...") },
                    maxLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onSave(url, key) },
                colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)
            ) {
                Text("Save & Connect", color = Color.White, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = palette.textSecondary)
            }
        }
    )
}
