package com.saifurx.ims.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.HelpOutline
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.saifurx.ims.data.IdSystem
import com.saifurx.ims.data.SchoolRouteInfo
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.ui.components.PulseLiveDot
import com.saifurx.ims.ui.components.SchoolLogoAvatar
import com.saifurx.ims.ui.components.StaggeredEntrance
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppUiState

@Composable
fun LoginScreen(
    state: AppUiState,
    onSetTheme: (ThemePreference) -> Unit,
    onLoginUnified: (String, String) -> Unit,
    onRemoveSavedAccount: (String) -> Unit,
    onActivateSchool: (
        licenseKey: String,
        requestedAdminId: String,
        newPassword: String,
        principalName: String,
        contactPhone: String,
        onActivated: (SchoolRouteInfo) -> Unit
    ) -> Unit,
    onClearError: () -> Unit,
    onSaveServerConfig: (String, String) -> Unit,
    onOpenOwnerPanel: () -> Unit
) {
    val palette = LocalImsPalette.current
    val brand = state.softwareBrand

    var loginId by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var showGuide by remember { mutableStateOf(false) }
    var showActivateDialog by remember { mutableStateOf(false) }
    var showServerDialog by remember { mutableStateOf(false) }

    // Secret 5-tap gesture on hero logo crest to unlock private Owner Panel (zero visible label!)
    var crestTapCount by remember { mutableIntStateOf(0) }
    var lastCrestTapMs by remember { mutableLongStateOf(0L) }

    val passwordFocus = remember { FocusRequester() }
    val roleHint = remember(loginId) { IdSystem.inferRoleHintFromId(loginId) }

    val infinite = rememberInfiniteTransition(label = "loginBg")
    val orbShift by infinite.animateFloat(
        initialValue = -14f,
        targetValue = 14f,
        animationSpec = infiniteRepeatable(tween(4200, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "orbShift"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(palette.canvas, palette.cardAlt, palette.canvas)
                )
            )
    ) {
        // Subtle Ambient Orbs
        Box(
            modifier = Modifier
                .size(210.dp)
                .offset(x = (-55).dp, y = (-35 + orbShift).dp)
                .clip(CircleShape)
                .background(palette.hotPink.copy(alpha = if (palette.isDark) 0.14f else 0.08f))
        )
        Box(
            modifier = Modifier
                .size(180.dp)
                .align(Alignment.BottomEnd)
                .offset(x = 55.dp, y = (25 - orbShift).dp)
                .clip(CircleShape)
                .background(palette.accentGlow.copy(alpha = if (palette.isDark) 0.12f else 0.09f))
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Top controls row (Theme toggle + subtle server gear ONLY if not configured)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = palette.card.copy(alpha = 0.85f),
                    border = BorderStroke(1.dp, palette.border)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        PulseLiveDot(color = palette.emeraldText, size = 7.dp)
                        Text(
                            "Isolated Multi-DB",
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textSecondary
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    if (!state.isConfigured && !state.isUsingBuiltInConfig) {
                        IconButton(onClick = { showServerDialog = true }) {
                            Icon(Icons.Rounded.Settings, contentDescription = "Server", tint = palette.textSecondary, modifier = Modifier.size(20.dp))
                        }
                    }
                    IconButton(onClick = {
                        onSetTheme(if (palette.isDark) ThemePreference.LIGHT else ThemePreference.DARK)
                    }) {
                        Icon(
                            imageVector = if (palette.isDark) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                            contentDescription = "Theme",
                            tint = palette.textSecondary,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }

            Spacer(Modifier.height(14.dp))

            // White-Label SOFTWARE Brand Hero (NEVER shows school logo/name pre-login!)
            StaggeredEntrance(index = 0) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(84.dp)
                            .graphicsLayer { translationY = orbShift * 0.2f }
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null
                            ) {
                                val now = System.currentTimeMillis()
                                crestTapCount = if (now - lastCrestTapMs < 2500L) crestTapCount + 1 else 1
                                lastCrestTapMs = now
                                if (crestTapCount >= 5) {
                                    crestTapCount = 0
                                    onOpenOwnerPanel()
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        SchoolLogoAvatar(
                            logoUrl = brand.softwareLogoUrl,
                            size = 80.dp,
                            cornerRadius = 22.dp
                        )
                    }
                    Text(
                        text = brand.softwareName,
                        fontSize = 26.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = palette.textPrimary,
                        textAlign = TextAlign.Center
                    )
                    Text(
                        text = brand.softwareTagline,
                        fontSize = 12.5.sp,
                        color = palette.textSecondary,
                        textAlign = TextAlign.Center
                    )
                }
            }

            if (brand.maintenanceMode) {
                Spacer(Modifier.height(12.dp))
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = palette.amberTintBg,
                    border = BorderStroke(1.dp, palette.amberText.copy(alpha = 0.35f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Rounded.Warning, contentDescription = null, tint = palette.amberText, modifier = Modifier.size(18.dp))
                        Text(brand.maintenanceMessage, fontSize = 11.5.sp, color = palette.amberText)
                    }
                }
            }

            Spacer(Modifier.height(18.dp))

            // Instagram-Style Saved Accounts Strip (IDs only — zero passwords or school branding!)
            if (state.savedAccounts.isNotEmpty()) {
                StaggeredEntrance(index = 1) {
                    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            "Saved Accounts on This Device",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textMuted,
                            modifier = Modifier.padding(start = 4.dp)
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            state.savedAccounts.forEach { acc ->
                                val roleColor = when (acc.role) {
                                    UserRole.ADMIN -> palette.hotPink
                                    UserRole.TEACHER -> Color(0xFF2563EB)
                                    UserRole.STUDENT -> palette.emeraldText
                                }
                                Surface(
                                    shape = RoundedCornerShape(14.dp),
                                    color = palette.card,
                                    border = BorderStroke(1.dp, palette.border),
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(14.dp))
                                        .clickable {
                                            loginId = acc.userId
                                            onClearError()
                                            runCatching { passwordFocus.requestFocus() }
                                        }
                                ) {
                                    Row(
                                        modifier = Modifier.padding(start = 10.dp, end = 4.dp, top = 7.dp, bottom = 7.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier.size(28.dp).clip(CircleShape).background(roleColor.copy(alpha = 0.14f)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(acc.initials.ifBlank { acc.userId.take(2) }, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = roleColor)
                                        }
                                        Column {
                                            Text(acc.userId, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                                            Text(acc.role.name.lowercase().replaceFirstChar { it.uppercase() }, fontSize = 9.5.sp, color = roleColor)
                                        }
                                        IconButton(
                                            onClick = { onRemoveSavedAccount(acc.userId) },
                                            modifier = Modifier.size(24.dp)
                                        ) {
                                            Icon(Icons.Rounded.Close, contentDescription = "Remove", tint = palette.textMuted, modifier = Modifier.size(13.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                Spacer(Modifier.height(14.dp))
            }

            // Unified Instagram-Style ID + Password Login Card
            StaggeredEntrance(index = 2) {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = palette.card,
                    border = BorderStroke(1.dp, palette.border),
                    shadowElevation = if (palette.isDark) 0.dp else 4.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                "Sign In with Unique ID",
                                fontSize = 18.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = palette.textPrimary
                            )
                            Text(
                                "Enter your School Admin, Teacher, or Student ID — your dashboard opens automatically.",
                                fontSize = 11.5.sp,
                                color = palette.textSecondary,
                                lineHeight = 16.sp
                            )
                        }

                        OutlinedTextField(
                            value = loginId,
                            onValueChange = {
                                loginId = it.uppercase().replace(" ", "")
                                onClearError()
                            },
                            label = { Text("Unique Login ID") },
                            placeholder = { Text("e.g. DPS-ADM-01, DPST26001, DPS260001") },
                            leadingIcon = { Icon(Icons.Rounded.Badge, contentDescription = null, modifier = Modifier.size(19.dp)) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(
                                capitalization = KeyboardCapitalization.Characters,
                                imeAction = ImeAction.Next
                            ),
                            keyboardActions = KeyboardActions(onNext = { runCatching { passwordFocus.requestFocus() } }),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth()
                        )

                        AnimatedVisibility(visible = roleHint != null) {
                            roleHint?.let { hint ->
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = palette.pinkTintBg,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(Icons.Rounded.VerifiedUser, contentDescription = null, tint = palette.pinkTintText, modifier = Modifier.size(14.dp))
                                        Text(
                                            buildString {
                                                append("Detected: ${hint.label}")
                                                if (hint.prefix.isNotBlank()) append(" · School Prefix: ${hint.prefix}")
                                            },
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = palette.pinkTintText
                                        )
                                    }
                                }
                            }
                        }

                        OutlinedTextField(
                            value = password,
                            onValueChange = { password = it; onClearError() },
                            label = { Text("Password (or DOB YYYY-MM-DD for Students)") },
                            leadingIcon = { Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(19.dp)) },
                            trailingIcon = {
                                IconButton(onClick = { showPassword = !showPassword }) {
                                    Icon(
                                        imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                        contentDescription = "Toggle password",
                                        modifier = Modifier.size(19.dp)
                                    )
                                }
                            },
                            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Password,
                                imeAction = ImeAction.Done
                            ),
                            keyboardActions = KeyboardActions(onDone = { onLoginUnified(loginId, password) }),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().focusRequester(passwordFocus)
                        )

                        AnimatedVisibility(visible = !state.authError.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = palette.roseTintBg,
                                border = BorderStroke(1.dp, palette.roseText.copy(alpha = 0.25f)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(Icons.Rounded.ErrorOutline, contentDescription = null, tint = palette.roseText, modifier = Modifier.size(17.dp))
                                    Text(state.authError.orEmpty(), fontSize = 11.5.sp, color = palette.roseText, lineHeight = 15.sp)
                                }
                            }
                        }

                        Button(
                            onClick = { onLoginUnified(loginId, password) },
                            enabled = !state.isSubmitting,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.forestBg),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().height(50.dp)
                        ) {
                            if (state.isSubmitting) {
                                CircularProgressIndicator(color = Color.White, strokeWidth = 2.2.dp, modifier = Modifier.size(20.dp))
                            } else {
                                Text("Continue to Dashboard", fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                Spacer(Modifier.width(8.dp))
                                Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = null, tint = palette.accentGlow, modifier = Modifier.size(18.dp))
                            }
                        }

                        OutlinedButton(
                            onClick = { showActivateDialog = true },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().height(42.dp)
                        ) {
                            Icon(Icons.Rounded.Key, contentDescription = null, tint = palette.hotPink, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Activate License Key", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = palette.hotPink)
                        }
                    }
                }
            }

            Spacer(Modifier.height(14.dp))

            // Collapsible Help Guide
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = palette.card,
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .clickable { showGuide = !showGuide }
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.HelpOutline, contentDescription = null, tint = palette.hotPink, modifier = Modifier.size(17.dp))
                            Text("Which ID & Password should I use?", fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        }
                        Icon(
                            imageVector = if (showGuide) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                            contentDescription = null,
                            tint = palette.textMuted,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    AnimatedVisibility(visible = showGuide) {
                        Column(modifier = Modifier.padding(top = 10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            GuideBullet("School Admin", "ID: XXX-ADM-01  ·  Password set during activation (email login disabled).")
                            GuideBullet("Teacher / Staff", "ID: XXXT26001 (or mobile)  ·  Password assigned by School Admin.")
                            GuideBullet("Student / Parent", "ID: XXX260001  ·  Default Password: Date of Birth (YYYY-MM-DD) or custom password.")
                            GuideBullet("Strict Privacy", "Each school runs on its own personal Supabase database — data never mixes between schools.")
                        }
                    }
                }
            }

            Spacer(Modifier.height(18.dp))
            Text(
                buildString {
                    append(brand.softwareName)
                    if (brand.supportPhone.isNotBlank()) append("  ·  Support: ${brand.supportPhone}")
                },
                fontSize = 10.5.sp,
                color = palette.textMuted,
                textAlign = TextAlign.Center,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(8.dp))
        }
    }

    if (showActivateDialog) {
        ActivateSchoolDialog(
            isSubmitting = state.isSubmitting,
            onActivate = onActivateSchool,
            onDismiss = { showActivateDialog = false },
            onGoToLogin = { prefillId ->
                loginId = prefillId.uppercase()
                showActivateDialog = false
                onClearError()
            }
        )
    }

    if (showServerDialog) {
        var sUrl by remember { mutableStateOf("") }
        var sKey by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showServerDialog = false },
            title = { Text("Directory Server Setup", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Connect to the central directory Supabase project (stores school licenses only).", fontSize = 12.sp, color = palette.textSecondary)
                    OutlinedTextField(value = sUrl, onValueChange = { sUrl = it }, label = { Text("Supabase URL") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = sKey, onValueChange = { sKey = it }, label = { Text("Public Anon Key") }, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = {
                Button(onClick = { onSaveServerConfig(sUrl, sKey); showServerDialog = false }) {
                    Text("Connect")
                }
            },
            dismissButton = { TextButton(onClick = { showServerDialog = false }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun GuideBullet(role: String, text: String) {
    val palette = LocalImsPalette.current
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Top) {
        Text("• $role:", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
        Text(text, fontSize = 11.5.sp, color = palette.textSecondary, modifier = Modifier.weight(1f))
    }
}
