package com.saifurx.ims

import android.os.Bundle
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.viewmodel.compose.viewModel
import com.saifurx.ims.data.SessionStore
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.security.BiometricAuthHelper
import com.saifurx.ims.ui.components.BrandSplashLoader
import com.saifurx.ims.ui.components.ToastBanner
import com.saifurx.ims.ui.screens.AdminDashboardScreen
import com.saifurx.ims.ui.screens.BiometricLockScreen
import com.saifurx.ims.ui.screens.LoginScreen
import com.saifurx.ims.ui.screens.OwnerPanelScreen
import com.saifurx.ims.ui.screens.StudentPortalScreen
import com.saifurx.ims.ui.theme.ImsTheme
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppViewModel

class MainActivity : FragmentActivity() {

    private var lastBackPressed: Long = 0L
    private var isAppLocked by mutableStateOf(false)
    private var lockErrorMessage by mutableStateOf<String?>(null)
    private var isPromptShowing: Boolean = false
    private var backgroundedAtMs: Long = 0L

    // Re-lock automatically if app stays in background for 30+ seconds (avoids locking during barcode scan / PDF print)
    private val relockTimeoutMs: Long = 30_000L

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        val prefStore = SessionStore(this)
        if (savedInstanceState == null &&
            prefStore.isBiometricLockEnabled() &&
            BiometricAuthHelper.canDeviceAuthenticate(this)
        ) {
            isAppLocked = true
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (isAppLocked) {
                    finish()
                    return
                }
                val now = System.currentTimeMillis()
                if (now - lastBackPressed < 2000L) {
                    finish()
                } else {
                    lastBackPressed = now
                    Toast.makeText(this@MainActivity, "Press back again to exit i MS", Toast.LENGTH_SHORT).show()
                }
            }
        })

        setContent {
            val vm: AppViewModel = viewModel()
            val state by vm.ui.collectAsState()
            var showOwnerPanel by remember { mutableStateOf(false) }

            val handleToggleBiometricLock: (Boolean) -> Unit = { enable ->
                if (enable) {
                    if (!BiometricAuthHelper.canDeviceAuthenticate(this@MainActivity)) {
                        vm.showToast(
                            "Please set up Fingerprint or Screen Lock in Android Settings first.",
                            isError = true
                        )
                    } else {
                        BiometricAuthHelper.authenticate(
                            activity = this@MainActivity,
                            title = "Enable App Lock",
                            subtitle = "Verify your fingerprint to activate security lock",
                            onSuccess = { vm.setBiometricLockEnabled(true) },
                            onError = { msg ->
                                if (!msg.isNullOrBlank()) vm.showToast(msg, isError = true)
                            }
                        )
                    }
                } else {
                    if (BiometricAuthHelper.canDeviceAuthenticate(this@MainActivity)) {
                        BiometricAuthHelper.authenticate(
                            activity = this@MainActivity,
                            title = "Disable App Lock",
                            subtitle = "Verify your fingerprint to turn off app lock",
                            onSuccess = { vm.setBiometricLockEnabled(false) },
                            onError = { msg ->
                                if (!msg.isNullOrBlank()) vm.showToast(msg, isError = true)
                            }
                        )
                    } else {
                        vm.setBiometricLockEnabled(false)
                    }
                }
            }

            ImsTheme(themePreference = state.themePref) {
                val palette = LocalImsPalette.current
                val screenKey = when {
                    isAppLocked -> "locked"
                    showOwnerPanel -> "owner"
                    !state.initialized -> "boot"
                    state.session == null -> "login"
                    state.session?.role == UserRole.STUDENT -> "student"
                    else -> "admin"
                }

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(palette.canvas)
                ) {
                    AnimatedContent(
                        targetState = screenKey,
                        transitionSpec = {
                            (fadeIn(tween(320, easing = FastOutSlowInEasing)) +
                                slideInVertically(tween(320, easing = FastOutSlowInEasing)) { it / 28 } +
                                scaleIn(initialScale = 0.985f, animationSpec = tween(320, easing = FastOutSlowInEasing)))
                                .togetherWith(
                                    fadeOut(tween(200, easing = FastOutSlowInEasing)) +
                                        slideOutVertically(tween(200, easing = FastOutSlowInEasing)) { -it / 40 }
                                )
                        },
                        label = "rootScreenTransition"
                    ) { key ->
                        when (key) {
                            "locked" -> {
                                BiometricLockScreen(
                                    school = state.school,
                                    errorMessage = lockErrorMessage,
                                    onUnlockClick = { triggerBiometricUnlock() }
                                )
                            }

                            "owner" -> {
                                OwnerPanelScreen(
                                    state = state,
                                    vm = vm,
                                    onClose = { showOwnerPanel = false }
                                )
                            }

                            "boot" -> {
                                BrandSplashLoader(
                                    label = state.softwareBrand.softwareName.ifBlank { "i MS Portal" }
                                )
                            }

                            "login" -> {
                                LoginScreen(
                                    state = state,
                                    onSetTheme = vm::setTheme,
                                    onLoginUnified = vm::loginUnified,
                                    onRemoveSavedAccount = vm::removeSavedAccount,
                                    onActivateSchool = vm::activateSchoolLicense,
                                    onClearError = vm::clearAuthError,
                                    onSaveServerConfig = vm::saveServerConfig,
                                    onOpenOwnerPanel = { showOwnerPanel = true }
                                )
                            }

                            "student" -> {
                                StudentPortalScreen(
                                    state = state,
                                    onSetTheme = vm::setTheme,
                                    onToggleBiometricLock = handleToggleBiometricLock,
                                    onRefresh = vm::refreshAll,
                                    onSubmitUpiPayment = { fee, amt, utr, ss, done -> vm.submitStudentUpiPayment(fee, amt, utr, ss, done) },
                                    onChangeStudentPassword = vm::changeStudentPortalPassword,
                                    onToast = vm::showToast,
                                    onLogout = vm::logout
                                )
                            }

                            else -> {
                                AdminDashboardScreen(
                                    state = state,
                                    vm = vm,
                                    onSetTheme = vm::setTheme,
                                    onToggleBiometricLock = handleToggleBiometricLock,
                                    onRefresh = vm::refreshAll,
                                    onPublishNotice = vm::publishNotice,
                                    onDeleteNotice = vm::deleteNotice,
                                    onSaveStudent = vm::saveStudent,
                                    onUpdateStudentStatus = vm::updateStudentStatus,
                                    onDeleteStudent = vm::deleteStudent,
                                    onPromoteClass = vm::promoteClass,
                                    onImportCsvText = vm::importStudentsFromCsvText,
                                    onLoadDailyAttendance = vm::loadDailyAttendance,
                                    onLoadMonthlyAttendance = vm::loadMonthlyAttendance,
                                    onSetDayType = vm::setDayType,
                                    onMarkSingleAttendance = vm::markSingleAttendance,
                                    onMarkBulkAttendance = vm::markBulkAttendance,
                                    onSaveFeeOverride = vm::saveStudentAgreedFees,
                                    onCollectPayment = vm::collectFeePayment,
                                    onUpdateTx = vm::updateTransaction,
                                    onSaveClassConfig = vm::saveClassConfig,
                                    onSaveStaff = vm::saveStaff,
                                    onUpdateStaffAccess = vm::updateStaffAccess,
                                    onDeleteStaff = vm::deleteStaff,
                                    onLoadClassMarks = vm::loadClassMarks,
                                    onUpdateMark = vm::updateLocalMark,
                                    onSaveAllMarks = vm::saveAllMarks,
                                    onSaveSchoolProfile = vm::saveSchoolProfile,
                                    onChangeAdminPassword = vm::changeAdminPassword,
                                    onSystemReset = vm::executeSystemReset,
                                    onToast = vm::showToast,
                                    onLogout = vm::logout
                                )
                            }
                        }
                    }

                    if (!isAppLocked) {
                        ToastBanner(
                            message = state.toastMessage,
                            isError = state.toastIsError,
                            onDismiss = vm::dismissToast,
                            actionLabel = state.toastActionLabel,
                            onAction = state.toastAction,
                            modifier = Modifier
                                .align(Alignment.BottomCenter)
                                .navigationBarsPadding()
                                .padding(bottom = 88.dp, start = 16.dp, end = 16.dp)
                        )
                    }
                }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        if (backgroundedAtMs > 0L) {
            val awayMs = System.currentTimeMillis() - backgroundedAtMs
            backgroundedAtMs = 0L
            if (awayMs >= relockTimeoutMs &&
                SessionStore(this).isBiometricLockEnabled() &&
                BiometricAuthHelper.canDeviceAuthenticate(this)
            ) {
                isAppLocked = true
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (isAppLocked && !isPromptShowing) {
            window.decorView.post {
                if (isAppLocked && !isPromptShowing && !isFinishing) {
                    triggerBiometricUnlock()
                }
            }
        }
    }

    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations && !isAppLocked) {
            backgroundedAtMs = System.currentTimeMillis()
        }
    }

    private fun triggerBiometricUnlock() {
        if (isPromptShowing || isFinishing) return
        if (!BiometricAuthHelper.canDeviceAuthenticate(this)) {
            isAppLocked = false
            lockErrorMessage = null
            return
        }
        isPromptShowing = true
        lockErrorMessage = null
        BiometricAuthHelper.authenticate(
            activity = this,
            title = "Unlock i MS",
            subtitle = "Use your fingerprint or screen lock to open i MS",
            onSuccess = {
                isPromptShowing = false
                isAppLocked = false
                lockErrorMessage = null
            },
            onError = { err ->
                isPromptShowing = false
                lockErrorMessage = err
            }
        )
    }
}
