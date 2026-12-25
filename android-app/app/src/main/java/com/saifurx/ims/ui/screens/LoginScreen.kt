package com.saifurx.ims.ui.screens

import android.app.DatePickerDialog
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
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
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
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
import androidx.compose.ui.graphics.graphicsLayer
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
import com.saifurx.ims.ui.components.PulseLiveDot
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.components.StaggeredEntrance
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState
import java.util.Calendar
import java.util.Locale

@Composable
fun LoginScreen(
    state: AppUiState,
    onSetTheme: (ThemePreference) -> Unit,
    onConnectSchoolCode: (String, Boolean) -> Unit,
    onSwitchSchool: () -> Unit,
    onLoginAdmin: (String, String) -> Unit,
    onLoginTeacher: (String, String) -> Unit,
    onLoginStudent: (String, String) -> Unit,
    onClearError: () -> Unit,
    onSaveServerConfig: (String, String) -> Unit
) {
    val palette = LocalImsPalette.current
    val context = LocalContext.current

    var selectedRole by remember { mutableStateOf(UserRole.ADMIN) }
    var schoolCodeInput by remember(state.connectedSchoolCode) { mutableStateOf(state.connectedSchoolCode) }
    var email by remember { mutableStateOf("") }
    var adminPass by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var teacherPass by remember { mutableStateOf("") }
    var uniqueId by remember { mutableStateOf("") }
    var dob by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var showConfigDialog by remember { mutableStateOf(false) }

    val themeRotation by animateFloatAsState(
        targetValue = if (palette.isDark) 360f else 0f,
        animationSpec = spring(dampingRatio = 0.72f, stiffness = Spring.StiffnessLow),
        label = "loginThemeRot"
    )

    val ambient = rememberInfiniteTransition(label = "loginHeroGlow")
    val orbScale by ambient.animateFloat(
        initialValue = 0.94f,
        targetValue = 1.08f,
        animationSpec = infiniteRepeatable(
            animation = tween(3200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "orbScale"
    )
    val crestRingAlpha by ambient.animateFloat(
        initialValue = 0.25f,
        targetValue = 0.6f,
        animationSpec = infiniteRepeatable(
            animation = tween(2200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "crestRingAlpha"
    )

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = palette.card,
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
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Minimal Top Utility Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (!state.isUsingBuiltInConfig) {
                Surface(
                    shape = CircleShape,
                    color = palette.card,
                    border = BorderStroke(0.8.dp, palette.border),
                    modifier = Modifier
                        .clip(CircleShape)
                        .clickable { showConfigDialog = true }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Settings,
                            contentDescription = "Server config",
                            tint = if (state.isConfigured) palette.emeraldText else palette.amberText,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = if (state.isConfigured) "Connected" else "Server Setup",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = palette.textPrimary
                        )
                    }
                }
            } else {
                Surface(
                    shape = CircleShape,
                    color = palette.card,
                    border = BorderStroke(0.8.dp, palette.border)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        PulseLiveDot(color = palette.emeraldText, size = 5.dp)
                        Text(
                            text = "i MS Portal",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textSecondary
                        )
                    }
                }
            }

            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(palette.card)
                    .border(0.8.dp, palette.border, CircleShape)
                    .clickable {
                        onSetTheme(if (palette.isDark) ThemePreference.LIGHT else ThemePreference.DARK)
                    },
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (palette.isDark) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                    contentDescription = "Switch Theme",
                    tint = palette.textPrimary,
                    modifier = Modifier
                        .size(18.dp)
                        .graphicsLayer { rotationZ = themeRotation }
                )
            }
        }

        Spacer(modifier = Modifier.height(18.dp))

        // Architectural Deep Pine Hero Header Card
        StaggeredEntrance(index = 0, modifier = Modifier.fillMaxWidth()) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = palette.forestBg,
                border = BorderStroke(1.dp, Color(0xFF2DD4BF).copy(alpha = 0.24f)),
                shadowElevation = if (palette.isDark) 0.dp else 8.dp
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.linearGradient(
                                colors = listOf(palette.forestBg, palette.forestBgEnd)
                            )
                        )
                ) {
                    // Breathing Ambient Glow Orb (Top Right)
                    Box(
                        modifier = Modifier
                            .size(190.dp)
                            .align(Alignment.TopEnd)
                            .offset(x = 64.dp, y = (-68).dp)
                            .graphicsLayer {
                                scaleX = orbScale
                                scaleY = orbScale
                            }
                            .clip(CircleShape)
                            .background(
                                Brush.radialGradient(
                                    colors = listOf(
                                        Color(0xFF2DD4BF).copy(alpha = 0.26f),
                                        Color.Transparent
                                    )
                                )
                            )
                    )

                    // Subtle Secondary Glow (Bottom Left)
                    Box(
                        modifier = Modifier
                            .size(130.dp)
                            .align(Alignment.BottomStart)
                            .offset(x = (-42).dp, y = 48.dp)
                            .clip(CircleShape)
                            .background(
                                Brush.radialGradient(
                                    colors = listOf(
                                        Color(0xFF0D6E5E).copy(alpha = 0.35f),
                                        Color.Transparent
                                    )
                                )
                            )
                    )

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 22.dp, vertical = 26.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Box(
                                modifier = Modifier
                                    .size(72.dp)
                                    .graphicsLayer { alpha = crestRingAlpha }
                                    .clip(RoundedCornerShape(22.dp))
                                    .border(1.5.dp, Color(0xFF5EEAD4), RoundedCornerShape(22.dp))
                            )
                            SchoolLogoAvatar(
                                logoUrl = state.softwareBrand.softwareLogoUrl,
                                size = 60.dp,
                                cornerRadius = 17.dp
                            )
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        Text(
                            text = state.softwareBrand.softwareName.ifBlank { "i MS School ERP" },
                            fontSize = 21.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = (-0.4).sp,
                            fontFamily = FontFamily.SansSerif,
                            color = Color.White,
                            textAlign = TextAlign.Center,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )

                        Spacer(modifier = Modifier.height(6.dp))

                        Text(
                            text = state.softwareBrand.softwareTagline.ifBlank { "Cloud School Management Platform" },
                            fontSize = 12.5.sp,
                            color = Color(0xFFCCFBF1).copy(alpha = 0.86f),
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )

                        Spacer(modifier = Modifier.height(12.dp))

                        Surface(
                            shape = CircleShape,
                            color = Color.White.copy(alpha = 0.08f),
                            border = BorderStroke(0.7.dp, Color(0xFF5EEAD4).copy(alpha = 0.35f))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                PulseLiveDot(color = Color(0xFF5EEAD4), size = 4.5.dp)
                                Text(
                                    text = if (state.connectedSchoolCode.isNotBlank()) {
                                        "Ready · ${state.connectedSchoolCode}"
                                    } else {
                                        "Unified Campus ERP"
                                    },
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Color(0xFFCCFBF1)
                                )
                            }
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(18.dp))

        // Crisp Elevated Surface Auth Form
        StaggeredEntrance(index = 1, modifier = Modifier.fillMaxWidth()) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                color = palette.card,
                border = BorderStroke(0.9.dp, palette.border),
                shadowElevation = if (palette.isDark) 0.dp else 4.dp
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(20.dp)
                ) {
                    if (!state.isConfigured) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = palette.amberTintBg,
                            border = BorderStroke(0.8.dp, palette.amberText.copy(alpha = 0.35f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 16.dp)
                                .clickable { showConfigDialog = true }
                        ) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                Text("Server setup needed", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = palette.amberText)
                                Text("Tap to connect your Supabase URL and Anon Key.", fontSize = 11.5.sp, color = palette.textPrimary, modifier = Modifier.padding(top = 2.dp))
                            }
                        }
                    }

                    // Single-App Multi-Supabase School Code Selector (NEVER displays school name/logo before login)
                    if (state.connectedSchoolCode.isNotBlank()) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = palette.emeraldTintBg,
                            border = BorderStroke(0.8.dp, palette.emeraldText.copy(alpha = 0.35f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 16.dp)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(
                                        Icons.Rounded.VerifiedUser,
                                        null,
                                        tint = palette.emeraldText,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = state.schoolConnectMessage
                                            ?: "School Code verified (${state.connectedSchoolCode})",
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = palette.emeraldText,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                TextButton(
                                    onClick = {
                                        schoolCodeInput = ""
                                        onSwitchSchool()
                                    }
                                ) {
                                    Text("Switch", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                }
                            }
                        }
                    } else if (state.isConfigured) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = schoolCodeInput,
                                onValueChange = {
                                    schoolCodeInput = it.uppercase()
                                    onClearError()
                                },
                                placeholder = { Text("School Code (optional)", fontSize = 12.5.sp, color = palette.textMuted) },
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                colors = fieldColors,
                                modifier = Modifier.weight(1f)
                            )
                            Button(
                                onClick = { onConnectSchoolCode(schoolCodeInput, false) },
                                enabled = !state.connectingSchool && schoolCodeInput.isNotBlank(),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                                modifier = Modifier.height(52.dp)
                            ) {
                                if (state.connectingSchool) {
                                    CircularProgressIndicator(
                                        color = Color.White,
                                        strokeWidth = 2.dp,
                                        modifier = Modifier.size(16.dp)
                                    )
                                } else {
                                    Text("Connect", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                }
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

                    Spacer(modifier = Modifier.height(20.dp))

                    if (!state.authError.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = palette.roseTintBg,
                            border = BorderStroke(0.8.dp, palette.roseText.copy(alpha = 0.3f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 16.dp)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(Icons.Rounded.ErrorOutline, null, tint = palette.roseText, modifier = Modifier.size(16.dp))
                                Text(state.authError, fontSize = 12.sp, fontWeight = FontWeight.Medium, color = palette.roseText)
                            }
                        }
                    }

                    val roleOrder = listOf(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)

                    AnimatedContent(
                        targetState = selectedRole,
                        transitionSpec = {
                            val forward = roleOrder.indexOf(targetState) >= roleOrder.indexOf(initialState)
                            val dir = if (forward) 1 else -1
                            (fadeIn(tween(240, easing = FastOutSlowInEasing)) +
                                slideInHorizontally(tween(260, easing = FastOutSlowInEasing)) { dir * it / 5 })
                                .togetherWith(
                                    fadeOut(tween(150)) +
                                        slideOutHorizontally(tween(200)) { -dir * it / 6 }
                                )
                        },
                        label = "roleFormSwitch"
                    ) { role ->
                        Column(modifier = Modifier.fillMaxWidth()) {
                            when (role) {
                                UserRole.ADMIN -> {
                                    FieldLabel("Email address")
                                    OutlinedTextField(
                                        value = email,
                                        onValueChange = { email = it; onClearError() },
                                        placeholder = { Text("name@school.edu", fontSize = 13.5.sp, color = palette.textMuted) },
                                        leadingIcon = { Icon(Icons.Rounded.Email, null, tint = palette.textMuted, modifier = Modifier.size(18.dp)) },
                                        singleLine = true,
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                        shape = RoundedCornerShape(12.dp),
                                        colors = fieldColors,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(14.dp))
                                    FieldLabel("Password")
                                    OutlinedTextField(
                                        value = adminPass,
                                        onValueChange = { adminPass = it; onClearError() },
                                        placeholder = { Text("Enter your password", fontSize = 13.5.sp, color = palette.textMuted) },
                                        leadingIcon = { Icon(Icons.Rounded.Lock, null, tint = palette.textMuted, modifier = Modifier.size(18.dp)) },
                                        trailingIcon = {
                                            IconButton(onClick = { showPassword = !showPassword }) {
                                                Icon(
                                                    if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                                    "Toggle password",
                                                    tint = palette.textMuted,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            }
                                        },
                                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                        singleLine = true,
                                        shape = RoundedCornerShape(12.dp),
                                        colors = fieldColors,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(22.dp))
                                    PrimaryCraftLoginButton(
                                        label = "Sign in as Admin",
                                        isLoading = state.isSubmitting,
                                        onClick = { onLoginAdmin(email, adminPass) }
                                    )
                                }

                                UserRole.TEACHER -> {
                                    FieldLabel("Mobile number")
                                    OutlinedTextField(
                                        value = phone,
                                        onValueChange = { phone = it; onClearError() },
                                        placeholder = { Text("10-digit registered number", fontSize = 13.5.sp, color = palette.textMuted) },
                                        leadingIcon = { Icon(Icons.Rounded.Phone, null, tint = palette.textMuted, modifier = Modifier.size(18.dp)) },
                                        singleLine = true,
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                        shape = RoundedCornerShape(12.dp),
                                        colors = fieldColors,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(14.dp))
                                    FieldLabel("Password")
                                    OutlinedTextField(
                                        value = teacherPass,
                                        onValueChange = { teacherPass = it; onClearError() },
                                        placeholder = { Text("Enter your password", fontSize = 13.5.sp, color = palette.textMuted) },
                                        leadingIcon = { Icon(Icons.Rounded.Lock, null, tint = palette.textMuted, modifier = Modifier.size(18.dp)) },
                                        trailingIcon = {
                                            IconButton(onClick = { showPassword = !showPassword }) {
                                                Icon(
                                                    if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                                    "Toggle password",
                                                    tint = palette.textMuted,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            }
                                        },
                                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                                        singleLine = true,
                                        shape = RoundedCornerShape(12.dp),
                                        colors = fieldColors,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(22.dp))
                                    PrimaryCraftLoginButton(
                                        label = "Sign in as Staff",
                                        isLoading = state.isSubmitting,
                                        onClick = { onLoginTeacher(phone, teacherPass) }
                                    )
                                }

                                UserRole.STUDENT -> {
                                    FieldLabel("Student ID")
                                    OutlinedTextField(
                                        value = uniqueId,
                                        onValueChange = { uniqueId = it; onClearError() },
                                        placeholder = { Text("Enter Unique ID", fontSize = 13.5.sp, color = palette.textMuted) },
                                        leadingIcon = { Icon(Icons.Rounded.Person, null, tint = palette.textMuted, modifier = Modifier.size(18.dp)) },
                                        singleLine = true,
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                        shape = RoundedCornerShape(12.dp),
                                        colors = fieldColors,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(14.dp))
                                    FieldLabel("Date of birth")
                                    OutlinedTextField(
                                        value = dob,
                                        onValueChange = { dob = it; onClearError() },
                                        placeholder = { Text("YYYY-MM-DD", fontSize = 13.5.sp, color = palette.textMuted) },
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
                                                    Icons.Rounded.CalendarToday,
                                                    "Pick Date",
                                                    tint = palette.hotPink,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            }
                                        },
                                        singleLine = true,
                                        shape = RoundedCornerShape(12.dp),
                                        colors = fieldColors,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(22.dp))
                                    PrimaryCraftLoginButton(
                                        label = "Sign in as Student",
                                        isLoading = state.isSubmitting,
                                        onClick = { onLoginStudent(uniqueId, dob) }
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(20.dp))
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Icon(
                imageVector = Icons.Rounded.VerifiedUser,
                contentDescription = null,
                tint = palette.emeraldText,
                modifier = Modifier.size(13.dp)
            )
            Text(
                text = "Protected institution workspace",
                fontSize = 11.5.sp,
                color = palette.textMuted
            )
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
        fontSize = 12.sp,
        fontWeight = FontWeight.Medium,
        color = palette.textSecondary,
        modifier = Modifier.padding(bottom = 6.dp)
    )
}

@Composable
private fun RolePillSwitcher(
    selectedRole: UserRole,
    onSelectRole: (UserRole) -> Unit
) {
    val palette = LocalImsPalette.current
    val roles = listOf(
        UserRole.ADMIN to "Admin",
        UserRole.TEACHER to "Staff",
        UserRole.STUDENT to "Student"
    )
    val selectedIdx = roles.indexOfFirst { it.first == selectedRole }.coerceAtLeast(0)

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxWidth()
            .height(42.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(palette.cardAlt)
            .border(0.8.dp, palette.border, RoundedCornerShape(12.dp))
            .padding(3.dp)
    ) {
        val slotWidth = maxWidth / 3
        val indicatorOffset by animateDpAsState(
            targetValue = slotWidth * selectedIdx,
            animationSpec = spring(dampingRatio = 0.78f, stiffness = Spring.StiffnessMedium),
            label = "roleIndicator"
        )

        Surface(
            shape = RoundedCornerShape(9.dp),
            color = palette.card,
            shadowElevation = if (palette.isDark) 0.dp else 1.5.dp,
            border = if (palette.isDark) BorderStroke(0.7.dp, palette.hotPink.copy(alpha = 0.45f)) else null,
            modifier = Modifier
                .offset(x = indicatorOffset)
                .width(slotWidth)
                .fillMaxHeight()
        ) {}

        Row(modifier = Modifier.fillMaxSize()) {
            roles.forEach { (role, label) ->
                val active = role == selectedRole
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(9.dp))
                        .clickable { onSelectRole(role) },
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = label,
                        fontSize = 12.5.sp,
                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                        color = if (active) palette.textPrimary else palette.textMuted
                    )
                }
            }
        }
    }
}

@Composable
private fun PrimaryCraftLoginButton(
    label: String,
    isLoading: Boolean,
    onClick: () -> Unit
) {
    val palette = LocalImsPalette.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && !isLoading) 0.97f else 1f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMedium),
        label = "loginBtnScale"
    )

    Button(
        onClick = onClick,
        enabled = !isLoading,
        interactionSource = interactionSource,
        shape = RoundedCornerShape(13.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = palette.hotPink,
            contentColor = Color.White
        ),
        elevation = ButtonDefaults.buttonElevation(defaultElevation = 0.dp),
        modifier = Modifier
            .fillMaxWidth()
            .height(50.dp)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
    ) {
        if (isLoading) {
            CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(10.dp))
            Text("Signing in...", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
        } else {
            Text(label, fontWeight = FontWeight.SemiBold, fontSize = 14.5.sp)
            Spacer(modifier = Modifier.width(6.dp))
            Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, modifier = Modifier.size(16.dp))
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
            Text("Connect Supabase Server", fontWeight = FontWeight.Bold, fontFamily = FontFamily.SansSerif, color = palette.textPrimary)
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Paste your Project URL and anon public key from Supabase Settings -> API:", fontSize = 12.sp, color = palette.textSecondary)
                OutlinedTextField(value = url, onValueChange = { url = it }, label = { Text("Supabase Project URL") }, placeholder = { Text("https://xxxx.supabase.co") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = key, onValueChange = { key = it }, label = { Text("Supabase Anon Key") }, placeholder = { Text("eyJhbGci...") }, maxLines = 3, modifier = Modifier.fillMaxWidth())
            }
        },
        confirmButton = {
            Button(onClick = { onSave(url, key) }, colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink)) {
                Text("Save", color = Color.White, fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = palette.textSecondary) }
        }
    )
}
