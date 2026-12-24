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
    val forestBgEnd: Color,
    val forestBorder: Color,
    val forestText: Color,
    val hotPink: Color,
    val accentGlow: Color,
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

// Refined Institutional Slate + Deep Pine + Luminous Teal (Matches Web ERP v5.1+)
val LightImsPalette = ImsPalette(
    isDark = false,
    canvas = Color(0xFFF3F5F7),
    card = Color(0xFFFFFFFF),
    cardAlt = Color(0xFFF6F8FA),
    chipBg = Color(0xFFEBF0F3),
    border = Color(0xFFE2E8F0),
    textPrimary = Color(0xFF0F172A),
    textSecondary = Color(0xFF475569),
    textMuted = Color(0xFF64748B),
    forestBg = Color(0xFF0E1F1C),
    forestBgEnd = Color(0xFF153832),
    forestBorder = Color(0xFF214A42),
    forestText = Color(0xFFF8FAFC),
    hotPink = Color(0xFF0D6E5E),
    accentGlow = Color(0xFF2DD4BF),
    pinkTintBg = Color(0xFFE6F4F1),
    pinkTintText = Color(0xFF0A5A4D),
    emeraldTintBg = Color(0xFFECFDF5),
    emeraldText = Color(0xFF047857),
    amberTintBg = Color(0xFFFFFBEB),
    amberText = Color(0xFFB45309),
    roseTintBg = Color(0xFFFFF1F2),
    roseText = Color(0xFFBE123C),
    navBarBg = Color(0xFFFFFFFF),
    navPillBg = Color(0xFFE6F4F1),
    navActiveText = Color(0xFF0D6E5E),
    navInactiveText = Color(0xFF64748B)
)

val DarkImsPalette = ImsPalette(
    isDark = true,
    canvas = Color(0xFF0A100F),
    card = Color(0xFF121B19),
    cardAlt = Color(0xFF182320),
    chipBg = Color(0xFF1E2C29),
    border = Color(0xFF233430),
    textPrimary = Color(0xFFF1F5F9),
    textSecondary = Color(0xFFA6B4B1),
    textMuted = Color(0xFF7C8D8A),
    forestBg = Color(0xFF0E1D1A),
    forestBgEnd = Color(0xFF173630),
    forestBorder = Color(0xFF234D45),
    forestText = Color(0xFFF1F5F9),
    hotPink = Color(0xFF149A84),
    accentGlow = Color(0xFF5EEAD4),
    pinkTintBg = Color(0xFF152B27),
    pinkTintText = Color(0xFF5EEAD4),
    emeraldTintBg = Color(0xFF102820),
    emeraldText = Color(0xFF34D399),
    amberTintBg = Color(0xFF291F10),
    amberText = Color(0xFFFBBF24),
    roseTintBg = Color(0xFF2A1419),
    roseText = Color(0xFFFB7185),
    navBarBg = Color(0xFF0F1716),
    navPillBg = Color(0xFF18302B),
    navActiveText = Color(0xFF5EEAD4),
    navInactiveText = Color(0xFF7C8D8A)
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
            secondary = palette.accentGlow,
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
            secondary = palette.forestBg,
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
                window.navigationBarColor = palette.canvas.toArgb()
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
