package com.saifurx.ims

import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.viewmodel.compose.viewModel
import com.saifurx.ims.data.UserRole
import com.saifurx.ims.ui.components.ToastBanner
import com.saifurx.ims.ui.screens.AdminDashboardScreen
import com.saifurx.ims.ui.screens.LoginScreen
import com.saifurx.ims.ui.screens.StudentPortalScreen
import com.saifurx.ims.ui.theme.ImsTheme
import com.saifurx.ims.ui.theme.LocalImsPalette
import com.saifurx.ims.viewmodel.AppViewModel

class MainActivity : ComponentActivity() {

    private var lastBackPressed: Long = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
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

            ImsTheme(themePreference = state.themePref) {
                val palette = LocalImsPalette.current
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(palette.canvas)
                ) {
                    when {
                        !state.initialized -> {
                            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                CircularProgressIndicator(color = palette.hotPink)
                            }
                        }

                        state.session == null -> {
                            LoginScreen(
                                state = state,
                                onSetTheme = vm::setTheme,
                                onLoginAdmin = vm::loginAdmin,
                                onLoginTeacher = vm::loginTeacher,
                                onLoginStudent = vm::loginStudent,
                                onClearError = vm::clearAuthError,
                                onSaveServerConfig = vm::saveServerConfig
                            )
                        }

                        state.session?.role == UserRole.STUDENT -> {
                            StudentPortalScreen(
                                state = state,
                                onSetTheme = vm::setTheme,
                                onRefresh = vm::refreshAll,
                                onSubmitUpiPayment = vm::submitStudentUpiPayment,
                                onToast = vm::showToast,
                                onLogout = vm::logout
                            )
                        }

                        else -> {
                            AdminDashboardScreen(
                                state = state,
                                vm = vm,
                                onSetTheme = vm::setTheme,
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

                    ToastBanner(
                        message = state.toastMessage,
                        isError = state.toastIsError,
                        onDismiss = vm::dismissToast,
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .navigationBarsPadding()
                            .padding(bottom = 84.dp, start = 16.dp, end = 16.dp)
                    )
                }
            }
        }
    }
}
