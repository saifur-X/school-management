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
    canvas = Color(0xFFF6F6F3),
    card = Color(0xFFFFFFFF),
    cardAlt = Color(0xFFF1F1EC),
    chipBg = Color(0xFFEAEAE3),
    border = Color(0xFFE3E3DA),
    textPrimary = Color(0xFF141413),
    textSecondary = Color(0xFF57564F),
    textMuted = Color(0xFF8A887E),
    forestBg = Color(0xFF162420),
    forestBorder = Color(0xFF253832),
    forestText = Color(0xFFF6F6F3),
    hotPink = Color(0xFF0F6B5D),
    pinkTintBg = Color(0xFFE6F3F0),
    pinkTintText = Color(0xFF0B4F45),
    emeraldTintBg = Color(0xFFEAF7EE),
    emeraldText = Color(0xFF15803D),
    amberTintBg = Color(0xFFFEF5E7),
    amberText = Color(0xFFB45309),
    roseTintBg = Color(0xFFFDF2F4),
    roseText = Color(0xFFBE123C),
    navBarBg = Color(0xFFFFFFFF),
    navPillBg = Color(0xFFE6F3F0),
    navActiveText = Color(0xFF0F6B5D),
    navInactiveText = Color(0xFF787770)
)

val DarkImsPalette = ImsPalette(
    isDark = true,
    canvas = Color(0xFF111110),
    card = Color(0xFF1A1A18),
    cardAlt = Color(0xFF22221F),
    chipBg = Color(0xFF272724),
    border = Color(0xFF2E2E2A),
    textPrimary = Color(0xFFF4F4F0),
    textSecondary = Color(0xFFA3A39B),
    textMuted = Color(0xFF73736B),
    forestBg = Color(0xFF1A2421),
    forestBorder = Color(0xFF2B3B36),
    forestText = Color(0xFFF4F4F0),
    hotPink = Color(0xFF1FA892),
    pinkTintBg = Color(0xFF182C28),
    pinkTintText = Color(0xFF5EEAD4),
    emeraldTintBg = Color(0xFF14281D),
    emeraldText = Color(0xFF4ADE80),
    amberTintBg = Color(0xFF2B2214),
    amberText = Color(0xFFFBBF24),
    roseTintBg = Color(0xFF2C161B),
    roseText = Color(0xFFFB7185),
    navBarBg = Color(0xFF151513),
    navPillBg = Color(0xFF1D2C28),
    navActiveText = Color(0xFFF4F4F0),
    navInactiveText = Color(0xFF7D7D75)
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
            secondary = Color(0xFF5EEAD4),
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
            secondary = Color(0xFF162420),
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
