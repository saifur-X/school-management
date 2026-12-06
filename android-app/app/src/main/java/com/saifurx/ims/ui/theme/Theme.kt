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
    canvas = Color(0xFFF6EFE2),
    card = Color(0xFFFFFDF8),
    cardAlt = Color(0xFFFAF5EA),
    chipBg = Color(0xFFEFE6D5),
    border = Color(0x2616382B),
    textPrimary = Color(0xFF16382B),
    textSecondary = Color(0xFF486357),
    textMuted = Color(0xFF647F73),
    forestBg = Color(0xFF16382B),
    forestBorder = Color(0xFF234E3D),
    forestText = Color(0xFFF6EFE2),
    hotPink = Color(0xFF881D3D),
    pinkTintBg = Color(0xFFF8E6EC),
    pinkTintText = Color(0xFF7A1634),
    emeraldTintBg = Color(0xFFD1FAE5),
    emeraldText = Color(0xFF047857),
    amberTintBg = Color(0xFFFEF3C7),
    amberText = Color(0xFFB45309),
    roseTintBg = Color(0xFFFFE4E6),
    roseText = Color(0xFFBE123C),
    navBarBg = Color(0xFF16382B),
    navPillBg = Color(0xFFF6EFE2),
    navActiveText = Color(0xFF16382B),
    navInactiveText = Color(0xBFF6EFE2)
)

val DarkImsPalette = ImsPalette(
    isDark = true,
    canvas = Color(0xFF0B1210),
    card = Color(0xFF131E1A),
    cardAlt = Color(0xFF192822),
    chipBg = Color(0xFF1F312B),
    border = Color(0x24F6EFE2),
    textPrimary = Color(0xFFF2F7F4),
    textSecondary = Color(0xFFA8C0B5),
    textMuted = Color(0xFF829E92),
    forestBg = Color(0xFF0F2B21),
    forestBorder = Color(0x52C83E6B),
    forestText = Color(0xFFF6EFE2),
    hotPink = Color(0xFFC83E6B),
    pinkTintBg = Color(0x2EC83E6B),
    pinkTintText = Color(0xFFF2A4BC),
    emeraldTintBg = Color(0x2910B981),
    emeraldText = Color(0xFF6EE7B7),
    amberTintBg = Color(0x29F59E0B),
    amberText = Color(0xFFFCD34D),
    roseTintBg = Color(0x29F43F5E),
    roseText = Color(0xFFFDA4AF),
    navBarBg = Color(0xFF0D1915),
    navPillBg = Color(0xFF1C3D30),
    navActiveText = Color(0xFFFFFFFF),
    navInactiveText = Color(0xFFC7DCD2)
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
                controller.isAppearanceLightNavigationBars = false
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
