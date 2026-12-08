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
import androidx.compose.foundation.layout.navigationBarsPadding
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
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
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

    val loginBgGradient = Brush.verticalGradient(
        colors = if (palette.isDark) {
            listOf(Color(0xFF140826), Color(0xFF2E1065), Color(0xFF4C1D95))
        } else {
            listOf(Color(0xFF4C1D95), Color(0xFF6D28D9), Color(0xFF9333EA))
        }
    )

    val glassFieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = Color(0x2BFFFFFF),
        unfocusedContainerColor = Color(0x1CFFFFFF),
        focusedBorderColor = Color(0xFFFBBF24),
        unfocusedBorderColor = Color(0x47E9D5FF),
        focusedTextColor = Color.White,
        unfocusedTextColor = Color.White,
        cursorColor = Color(0xFFFBBF24)
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(loginBgGradient)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Top Utility Row
            StaggeredEntrance(index = 0, modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (!state.isUsingBuiltInConfig) {
                        Surface(
                            shape = CircleShape,
                            color = Color(0x26FFFFFF),
                            border = BorderStroke(1.dp, Color(0x44FFFFFF)),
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
                                    tint = Color(0xFFFBBF24),
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    text = if (state.isConfigured) "Server Ready" else "Connect Server",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                            }
                        }
                    } else {
                        Spacer(modifier = Modifier.width(8.dp))
                    }

                    SlidingThemeToggle(isDark = palette.isDark, onSelect = onSetTheme)
                }
            }

            Spacer(modifier = Modifier.height(26.dp))

            // Signature Royal Purple Portal Emblem with Warm Gold Ring
            StaggeredEntrance(index = 1, modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier
                            .size(76.dp)
                            .clip(RoundedCornerShape(24.dp))
                            .background(Color(0x28FFFFFF))
                            .border(1.8.dp, Color(0x99FBBF24), RoundedCornerShape(24.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        SchoolLogoAvatar(logoUrl = state.school.logoUrl, size = 56.dp, cornerRadius = 17.dp)
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(Color(0x29FBBF24))
                            .border(1.dp, Color(0x66FBBF24), CircleShape)
                            .padding(horizontal = 11.dp, vertical = 3.dp)
                    ) {
                        Text(
                            text = "COMPLETE SCHOOL ERP",
                            fontSize = 9.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 1.2.sp,
                            color = Color(0xFFFDE68A)
                        )
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = state.school.schoolName.ifBlank { "i MS School Portal" },
                        fontSize = 22.sp,
                        fontWeight = FontWeight.ExtraBold,
                        fontFamily = FontFamily.SansSerif,
                        color = Color.White,
                        textAlign = TextAlign.Center,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    if (state.school.address.isNotBlank()) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(Icons.Rounded.LocationOn, null, tint = Color(0xFFFBBF24), modifier = Modifier.size(13.dp))
                            Text(
                                text = state.school.address,
                                fontSize = 12.sp,
                                color = Color(0xFFE9D5FF),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    } else {
                        Text(
                            text = "Every role, one unified school portal",
                            fontSize = 12.5.sp,
                            color = Color(0xFFE9D5FF)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(22.dp))

            // Frosted Royal Amethyst Glass Auth Card
            StaggeredEntrance(index = 2, modifier = Modifier.fillMaxWidth()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(26.dp),
                    color = Color(0x24FFFFFF),
                    border = BorderStroke(1.dp, Color(0x47E9D5FF))
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(20.dp)
                    ) {
                        if (!state.isConfigured) {
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = Color(0x33F59E0B),
                                border = BorderStroke(1.dp, Color(0x88FBBF24)),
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
                                        color = Color(0xFFFDE68A)
                                    )
                                    Text(
                                        text = "Tap to connect your Supabase URL and Anon Key.",
                                        fontSize = 11.sp,
                                        color = Color.White,
                                        modifier = Modifier.padding(top = 2.dp)
                                    )
                                }
                            }
                        }

                        RolePillSwitcher(
                            selectedRole = selectedRole,
                            onSelectRole = {
                                selectedRole = it
                                showPassword = false
                                onClearError()
                            }
                        )

                        Spacer(modifier = Modifier.height(18.dp))

                        if (!state.authError.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = Color(0x40E11D48),
                                border = BorderStroke(1.dp, Color(0xAAFB7185)),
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
                                        tint = Color(0xFFFFE4E6),
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = state.authError,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = Color.White
                                    )
                                }
                            }
                        }

                        when (selectedRole) {
                            UserRole.ADMIN -> {
                                FieldLabel("Admin Email")
                                OutlinedTextField(
                                    value = email,
                                    onValueChange = { email = it; onClearError() },
                                    placeholder = { Text("admin@school.com", fontSize = 13.sp, color = Color(0xB3E9D5FF)) },
                                    leadingIcon = { Icon(Icons.Rounded.Email, null, tint = Color(0xFFFDE68A), modifier = Modifier.size(18.dp)) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = glassFieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(14.dp))
                                FieldLabel("Password")
                                OutlinedTextField(
                                    value = adminPass,
                                    onValueChange = { adminPass = it; onClearError() },
                                    placeholder = { Text("Enter password", fontSize = 13.sp, color = Color(0xB3E9D5FF)) },
                                    leadingIcon = { Icon(Icons.Rounded.Lock, null, tint = Color(0xFFFDE68A), modifier = Modifier.size(18.dp)) },
                                    trailingIcon = {
                                        IconButton(onClick = { showPassword = !showPassword }) {
                                            Icon(
                                                imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                                contentDescription = "Toggle password",
                                                tint = Color(0xFFE9D5FF),
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    },
                                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    colors = glassFieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(20.dp))
                                PrimaryGoldLoginButton(
                                    label = "Sign in as Admin",
                                    isLoading = state.isSubmitting,
                                    onClick = { onLoginAdmin(email, adminPass) }
                                )
                            }

                            UserRole.TEACHER -> {
                                FieldLabel("Mobile Number")
                                OutlinedTextField(
                                    value = phone,
                                    onValueChange = { phone = it; onClearError() },
                                    placeholder = { Text("Registered mobile number", fontSize = 13.sp, color = Color(0xB3E9D5FF)) },
                                    leadingIcon = { Icon(Icons.Rounded.Phone, null, tint = Color(0xFFFDE68A), modifier = Modifier.size(18.dp)) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = glassFieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(14.dp))
                                FieldLabel("Password")
                                OutlinedTextField(
                                    value = teacherPass,
                                    onValueChange = { teacherPass = it; onClearError() },
                                    placeholder = { Text("Enter password", fontSize = 13.sp, color = Color(0xB3E9D5FF)) },
                                    leadingIcon = { Icon(Icons.Rounded.Lock, null, tint = Color(0xFFFDE68A), modifier = Modifier.size(18.dp)) },
                                    trailingIcon = {
                                        IconButton(onClick = { showPassword = !showPassword }) {
                                            Icon(
                                                imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                                contentDescription = "Toggle password",
                                                tint = Color(0xFFE9D5FF),
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    },
                                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    colors = glassFieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(20.dp))
                                PrimaryGoldLoginButton(
                                    label = "Sign in as Teacher",
                                    isLoading = state.isSubmitting,
                                    onClick = { onLoginTeacher(phone, teacherPass) }
                                )
                            }

                            UserRole.STUDENT -> {
                                FieldLabel("Student Unique ID")
                                OutlinedTextField(
                                    value = uniqueId,
                                    onValueChange = { uniqueId = it; onClearError() },
                                    placeholder = { Text("Enter Unique ID", fontSize = 13.sp, color = Color(0xB3E9D5FF)) },
                                    leadingIcon = { Icon(Icons.Rounded.Person, null, tint = Color(0xFFFDE68A), modifier = Modifier.size(18.dp)) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = glassFieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(14.dp))
                                FieldLabel("Date of Birth (YYYY-MM-DD)")
                                OutlinedTextField(
                                    value = dob,
                                    onValueChange = { dob = it; onClearError() },
                                    placeholder = { Text("YYYY-MM-DD (Tap calendar)", fontSize = 13.sp, color = Color(0xB3E9D5FF)) },
                                    leadingIcon = { Icon(Icons.Rounded.CalendarToday, null, tint = Color(0xFFFDE68A), modifier = Modifier.size(18.dp)) },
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
                                            Icon(Icons.Rounded.CalendarToday, "Pick Date", tint = Color(0xFFFBBF24), modifier = Modifier.size(18.dp))
                                        }
                                    },
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    colors = glassFieldColors,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Spacer(modifier = Modifier.height(20.dp))
                                PrimaryGoldLoginButton(
                                    label = "Sign in as Student",
                                    isLoading = state.isSubmitting,
                                    onClick = { onLoginStudent(uniqueId, dob) }
                                )
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(18.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(Icons.Rounded.AdminPanelSettings, null, tint = Color(0xFFFDE68A), modifier = Modifier.size(14.dp))
                Text(
                    text = "Encrypted Role-Based Cloud Sync",
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = Color(0xFFE9D5FF)
                )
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
    Text(
        text = text,
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        color = Color(0xFFF3E8FF),
        modifier = Modifier.padding(bottom = 6.dp)
    )
}

@Composable
private fun RolePillSwitcher(
    selectedRole: UserRole,
    onSelectRole: (UserRole) -> Unit
) {
    val roles: List<Triple<UserRole, String, ImageVector>> = listOf(
        Triple(UserRole.ADMIN, "Admin", Icons.Rounded.AdminPanelSettings),
        Triple(UserRole.TEACHER, "Staff", Icons.Rounded.Work),
        Triple(UserRole.STUDENT, "Student", Icons.Rounded.School)
    )
    val selectedIdx = roles.indexOfFirst { it.first == selectedRole }.coerceAtLeast(0)

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxWidth()
            .height(44.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0x2B1E1035))
            .border(1.dp, Color(0x40E9D5FF), RoundedCornerShape(14.dp))
            .padding(3.dp)
    ) {
        val slotWidth = maxWidth / 3
        val indicatorOffset by animateDpAsState(
            targetValue = slotWidth * selectedIdx,
            animationSpec = spring(dampingRatio = 0.75f, stiffness = Spring.StiffnessMedium),
            label = "roleIndicator"
        )

        Surface(
            shape = RoundedCornerShape(11.dp),
            color = Color.White,
            shadowElevation = 2.dp,
            modifier = Modifier
                .offset(x = indicatorOffset)
                .width(slotWidth)
                .fillMaxHeight()
        ) {}

        Row(modifier = Modifier.fillMaxSize()) {
            roles.forEach { (role, label, icon) ->
                val active = role == selectedRole
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(11.dp))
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
                            tint = if (active) Color(0xFF6D28D9) else Color(0xFFE9D5FF),
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = label,
                            fontSize = 12.sp,
                            fontWeight = if (active) FontWeight.ExtraBold else FontWeight.Medium,
                            color = if (active) Color(0xFF2E1065) else Color(0xFFF3E8FF)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PrimaryGoldLoginButton(
    label: String,
    isLoading: Boolean,
    onClick: () -> Unit
) {
    Button(
        onClick = onClick,
        enabled = !isLoading,
        shape = RoundedCornerShape(14.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color(0xFFF59E0B),
            contentColor = Color(0xFF2E1065)
        ),
        elevation = ButtonDefaults.buttonElevation(defaultElevation = 4.dp),
        modifier = Modifier
            .fillMaxWidth()
            .height(50.dp)
    ) {
        if (isLoading) {
            CircularProgressIndicator(
                color = Color(0xFF2E1065),
                strokeWidth = 2.2.dp,
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.width(10.dp))
            Text("Verifying...", fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = Color(0xFF2E1065))
        } else {
            Text(label, fontWeight = FontWeight.ExtraBold, fontSize = 14.5.sp, color = Color(0xFF2E1065))
            Spacer(modifier = Modifier.width(6.dp))
            Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, tint = Color(0xFF2E1065), modifier = Modifier.size(16.dp))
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
                fontFamily = FontFamily.SansSerif,
                color = palette.textPrimary
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Paste your Project URL and anon public key from Supabase Project Settings -> API:",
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
