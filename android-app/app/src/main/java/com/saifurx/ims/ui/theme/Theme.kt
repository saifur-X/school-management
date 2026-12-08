package com.saifurx.ims.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import com.saifurx.ims.data.ThemePreference

data class ImsPalette(
    val isDark: Boolean,
    val canvas: Color,
    val card: Color,
    val cardAlt: Color,
    val chipBg: Color,
    val border: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val forestBg: Color,
    val forestBorder: Color,
    val forestText: Color,
    val hotPink: Color,
    val pinkTintBg: Color,
    val pinkTintText: Color,
    val emeraldTintBg: Color,
    val emeraldText: Color,
    val amberTintBg: Color,
    val amberText: Color,
    val roseTintBg: Color,
    val roseText: Color,
    val navBarBg: Color,
    val navPillBg: Color,
    val navActiveText: Color,
    val navInactiveText: Color
)

val LightImsPalette = ImsPalette(
    isDark = false,
    canvas = Color(0xFFFAF8FF),
    card = Color(0xFFFFFFFF),
    cardAlt = Color(0xFFF5F3FF),
    chipBg = Color(0xFFF3E8FF),
    border = Color(0xFFE9D5FF),
    textPrimary = Color(0xFF1E1035),
    textSecondary = Color(0xFF5B4B75),
    textMuted = Color(0xFF7E6E99),
    forestBg = Color(0xFF4C1D95),
    forestBorder = Color(0xFF6D28D9),
    forestText = Color(0xFFFAF8FF),
    hotPink = Color(0xFF7C3AED),
    pinkTintBg = Color(0xFFF3E8FF),
    pinkTintText = Color(0xFF6D28D9),
    emeraldTintBg = Color(0xFFECFDF5),
    emeraldText = Color(0xFF059669),
    amberTintBg = Color(0xFFFFFBEB),
    amberText = Color(0xFFD97706),
    roseTintBg = Color(0xFFFFF1F2),
    roseText = Color(0xFFE11D48),
    navBarBg = Color(0xFFFFFFFF),
    navPillBg = Color(0xFFF3E8FF),
    navActiveText = Color(0xFF6D28D9),
    navInactiveText = Color(0xFF7E6E99)
)

val DarkImsPalette = ImsPalette(
    isDark = true,
    canvas = Color(0xFF0F0A1A),
    card = Color(0xFF1A122B),
    cardAlt = Color(0xFF24193B),
    chipBg = Color(0xFF2B1E47),
    border = Color(0xFF372759),
    textPrimary = Color(0xFFFAF8FF),
    textSecondary = Color(0xFFC4B5FD),
    textMuted = Color(0xFF8B7AA8),
    forestBg = Color(0xFF2E1065),
    forestBorder = Color(0x66A855F7),
    forestText = Color(0xFFFAF8FF),
    hotPink = Color(0xFF9333EA),
    pinkTintBg = Color(0x2EA855F7),
    pinkTintText = Color(0xFFD8B4FE),
    emeraldTintBg = Color(0x2410B981),
    emeraldText = Color(0xFF34D399),
    amberTintBg = Color(0x26F59E0B),
    amberText = Color(0xFFFBBF24),
    roseTintBg = Color(0x24F43F5E),
    roseText = Color(0xFFFB7185),
    navBarBg = Color(0xFF1A122B),
    navPillBg = Color(0x33A855F7),
    navActiveText = Color(0xFFFFFFFF),
    navInactiveText = Color(0xFFA78BFA)
)

val LocalImsPalette = staticCompositionLocalOf { LightImsPalette }

@Composable
fun ImsTheme(
    themePreference: ThemePreference,
    content: @Composable () -> Unit
) {
    val systemDark = isSystemInDarkTheme()
    val useDark = when (themePreference) {
        ThemePreference.DARK -> true
        ThemePreference.LIGHT -> false
        ThemePreference.SYSTEM -> systemDark
    }
    val palette = if (useDark) DarkImsPalette else LightImsPalette

    val colorScheme = if (useDark) {
        darkColorScheme(
            primary = palette.hotPink,
            onPrimary = Color.White,
            secondary = Color(0xFFFBBF24),
            background = palette.canvas,
            onBackground = palette.textPrimary,
            surface = palette.card,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.cardAlt,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.border
        )
    } else {
        lightColorScheme(
            primary = palette.hotPink,
            onPrimary = Color.White,
            secondary = Color(0xFFF59E0B),
            background = palette.canvas,
            onBackground = palette.textPrimary,
            surface = palette.card,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.cardAlt,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.border
        )
    }

    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                window.statusBarColor = palette.canvas.toArgb()
                window.navigationBarColor = palette.navBarBg.toArgb()
                val controller = WindowCompat.getInsetsController(window, view)
                controller.isAppearanceLightStatusBars = !useDark
                controller.isAppearanceLightNavigationBars = !useDark
            }
        }
    }

    CompositionLocalProvider(LocalImsPalette provides palette) {
        MaterialTheme(
            colorScheme = colorScheme,
            content = content
        )
    }
}
