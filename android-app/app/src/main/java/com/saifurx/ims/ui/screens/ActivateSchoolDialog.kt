package com.saifurx.ims.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.saifurx.ims.data.SchoolRouteInfo
import com.saifurx.ims.ui.theme.LocalImsPalette

@Composable
fun ActivateSchoolDialog(
    isSubmitting: Boolean,
    onActivate: (
        licenseKey: String,
        requestedAdminId: String,
        newPassword: String,
        principalName: String,
        contactPhone: String,
        onActivated: (SchoolRouteInfo) -> Unit
    ) -> Unit,
    onDismiss: () -> Unit,
    onGoToLogin: (prefillAdminId: String) -> Unit
) {
    val palette = LocalImsPalette.current
    var licenseKey by remember { mutableStateOf("") }
    var adminId by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirmPw by remember { mutableStateOf("") }
    var principal by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var showPw by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }
    var activatedRoute by remember { mutableStateOf<SchoolRouteInfo?>(null) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = palette.card,
            border = BorderStroke(1.dp, palette.border),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp)
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (activatedRoute != null) {
                    val r = activatedRoute!!
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CheckCircle,
                            contentDescription = null,
                            tint = palette.emeraldText,
                            modifier = Modifier.size(52.dp)
                        )
                        Text(
                            "School Portal Activated!",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = palette.textPrimary
                        )
                        Text(
                            "Your personal database is linked and isolated. Use this unique Admin ID and your new password to sign in (no email needed).",
                            fontSize = 12.sp,
                            color = palette.textSecondary
                        )
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = palette.emeraldTintBg,
                            border = BorderStroke(1.dp, palette.emeraldText.copy(alpha = 0.35f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text("Admin Login ID: ${r.adminLoginId}", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = palette.emeraldText)
                                Text("School Code: ${r.clientCode}", fontSize = 12.sp, color = palette.textPrimary)
                                Text("3-Letter Prefix: ${r.schoolPrefix}", fontSize = 12.sp, color = palette.textPrimary)
                                Text("Student IDs start with: ${r.schoolPrefix}260001", fontSize = 11.5.sp, color = palette.textSecondary)
                                Text("Teacher IDs start with: ${r.schoolPrefix}T26001", fontSize = 11.5.sp, color = palette.textSecondary)
                            }
                        }
                        Button(
                            onClick = { onGoToLogin(r.adminLoginId) },
                            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().height(46.dp)
                        ) {
                            Text("Go to Login", fontWeight = FontWeight.Bold, color = Color.White)
                        }
                    }
                } else {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Surface(shape = RoundedCornerShape(12.dp), color = palette.pinkTintBg) {
                            Icon(
                                imageVector = Icons.Rounded.Key,
                                contentDescription = null,
                                tint = palette.hotPink,
                                modifier = Modifier.padding(9.dp).size(22.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                "Activate School License",
                                fontSize = 17.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = palette.textPrimary
                            )
                            Text(
                                "Requires personal Supabase DB attached by software owner",
                                fontSize = 11.sp,
                                color = palette.textSecondary
                            )
                        }
                    }

                    OutlinedTextField(
                        value = licenseKey,
                        onValueChange = { licenseKey = it.uppercase(); localError = null },
                        label = { Text("License Key (IMS-PRO-XXXX-XXXX-XXXX)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = adminId,
                        onValueChange = { adminId = it.uppercase(); localError = null },
                        label = { Text("Custom Admin Login ID (optional, auto if blank)") },
                        placeholder = { Text("e.g. DPS-ADM-01") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = principal,
                        onValueChange = { principal = it },
                        label = { Text("Principal / Admin Name (optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Contact Phone (optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it; localError = null },
                        label = { Text("Set Admin Password (min 6 chars)") },
                        leadingIcon = { Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(18.dp)) },
                        trailingIcon = {
                            IconButton(onClick = { showPw = !showPw }) {
                                Icon(
                                    imageVector = if (showPw) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        },
                        visualTransformation = if (showPw) VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = confirmPw,
                        onValueChange = { confirmPw = it; localError = null },
                        label = { Text("Confirm Password") },
                        visualTransformation = if (showPw) VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (!localError.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = palette.roseTintBg,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                localError!!,
                                fontSize = 11.5.sp,
                                color = palette.roseText,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }

                    Spacer(Modifier.height(2.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        TextButton(onClick = onDismiss, modifier = Modifier.weight(1f)) {
                            Text("Cancel", color = palette.textSecondary)
                        }
                        Button(
                            onClick = {
                                when {
                                    licenseKey.trim().length < 6 -> localError = "Enter your valid license key."
                                    password.trim().length < 6 -> localError = "Password must be at least 6 characters."
                                    password != confirmPw -> localError = "Passwords do not match."
                                    else -> {
                                        onActivate(
                                            licenseKey.trim(),
                                            adminId.trim(),
                                            password.trim(),
                                            principal.trim(),
                                            phone.trim()
                                        ) { route -> activatedRoute = route }
                                    }
                                }
                            },
                            enabled = !isSubmitting,
                            colors = ButtonDefaults.buttonColors(containerColor = palette.hotPink),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1.4f).height(46.dp)
                        ) {
                            if (isSubmitting) {
                                CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
                            } else {
                                Text("Activate School", fontWeight = FontWeight.Bold, color = Color.White)
                            }
                        }
                    }
                }
            }
        }
    }
}
