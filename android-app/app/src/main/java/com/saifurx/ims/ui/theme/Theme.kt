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
    canvas = Color(0xFFF7F8FA),
    card = Color(0xFFFFFFFF),
    cardAlt = Color(0xFFF9FAFB),
    chipBg = Color(0xFFF3F4F6),
    border = Color(0xFFE5E7EB),
    textPrimary = Color(0xFF111827),
    textSecondary = Color(0xFF4B5563),
    textMuted = Color(0xFF6B7280),
    forestBg = Color(0xFF1E1B4B),
    forestBorder = Color(0xFF312E81),
    forestText = Color(0xFFF9FAFB),
    hotPink = Color(0xFF4F46E5),
    pinkTintBg = Color(0xFFEEF2FF),
    pinkTintText = Color(0xFF4338CA),
    emeraldTintBg = Color(0xFFECFDF5),
    emeraldText = Color(0xFF059669),
    amberTintBg = Color(0xFFFFFBEB),
    amberText = Color(0xFFD97706),
    roseTintBg = Color(0xFFFEF2F2),
    roseText = Color(0xFFDC2626),
    navBarBg = Color(0xFFFFFFFF),
    navPillBg = Color(0xFFEEF2FF),
    navActiveText = Color(0xFF4338CA),
    navInactiveText = Color(0xFF6B7280)
)

val DarkImsPalette = ImsPalette(
    isDark = true,
    canvas = Color(0xFF09090B),
    card = Color(0xFF13151C),
    cardAlt = Color(0xFF1B1E28),
    chipBg = Color(0xFF1F2330),
    border = Color(0xFF272A36),
    textPrimary = Color(0xFFF9FAFB),
    textSecondary = Color(0xFF9CA3AF),
    textMuted = Color(0xFF71717A),
    forestBg = Color(0xFF1E1B4B),
    forestBorder = Color(0x666366F1),
    forestText = Color(0xFFF9FAFB),
    hotPink = Color(0xFF6366F1),
    pinkTintBg = Color(0x266366F1),
    pinkTintText = Color(0xFFA5B4FC),
    emeraldTintBg = Color(0x2210B981),
    emeraldText = Color(0xFF34D399),
    amberTintBg = Color(0x22F59E0B),
    amberText = Color(0xFFFBBF24),
    roseTintBg = Color(0x22EF4444),
    roseText = Color(0xFFF87171),
    navBarBg = Color(0xFF13151C),
    navPillBg = Color(0x296366F1),
    navActiveText = Color(0xFFFFFFFF),
    navInactiveText = Color(0xFF9CA3AF)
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
            primary = palette.hotPink,
            onPrimary = Color.White,
            secondary = palette.emeraldText,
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
                window.statusBarColor = palette.card.toArgb()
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
