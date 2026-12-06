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
    canvas = Color(0xFFF4F7FB),
    card = Color(0xFFFFFFFF),
    cardAlt = Color(0xFFF8FAFC),
    chipBg = Color(0xFFEDF2F7),
    border = Color(0xFFE2E8F0),
    textPrimary = Color(0xFF0F172A),
    textSecondary = Color(0xFF475569),
    textMuted = Color(0xFF64748B),
    forestBg = Color(0xFF0F172A),
    forestBorder = Color(0xFF1E293B),
    forestText = Color(0xFFF8FAFC),
    hotPink = Color(0xFF2563EB),
    pinkTintBg = Color(0xFFEFF6FF),
    pinkTintText = Color(0xFF1D4ED8),
    emeraldTintBg = Color(0xFFECFDF5),
    emeraldText = Color(0xFF059669),
    amberTintBg = Color(0xFFFFFBEB),
    amberText = Color(0xFFD97706),
    roseTintBg = Color(0xFFFEF2F2),
    roseText = Color(0xFFDC2626),
    navBarBg = Color(0xFFFFFFFF),
    navPillBg = Color(0xFFEFF6FF),
    navActiveText = Color(0xFF1D4ED8),
    navInactiveText = Color(0xFF64748B)
)

val DarkImsPalette = ImsPalette(
    isDark = true,
    canvas = Color(0xFF0B1120),
    card = Color(0xFF111827),
    cardAlt = Color(0xFF1E293B),
    chipBg = Color(0xFF1E293B),
    border = Color(0xFF283548),
    textPrimary = Color(0xFFF8FAFC),
    textSecondary = Color(0xFF94A3B8),
    textMuted = Color(0xFF64748B),
    forestBg = Color(0xFF172554),
    forestBorder = Color(0x663B82F6),
    forestText = Color(0xFFF8FAFC),
    hotPink = Color(0xFF3B82F6),
    pinkTintBg = Color(0x263B82F6),
    pinkTintText = Color(0xFF60A5FA),
    emeraldTintBg = Color(0x2410B981),
    emeraldText = Color(0xFF34D399),
    amberTintBg = Color(0x24F59E0B),
    amberText = Color(0xFFFBBF24),
    roseTintBg = Color(0x24EF4444),
    roseText = Color(0xFFF87171),
    navBarBg = Color(0xFF111827),
    navPillBg = Color(0x2E3B82F6),
    navActiveText = Color(0xFFFFFFFF),
    navInactiveText = Color(0xFF94A3B8)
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
            secondary = Color(0xFF34D399),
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
            primary = palette.forestBg,
            onPrimary = palette.forestText,
            secondary = palette.hotPink,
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
