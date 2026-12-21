package com.saifurx.ims.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.School
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import com.saifurx.ims.data.Formatters
import com.saifurx.ims.data.ImageUrlHelper
import com.saifurx.ims.data.ThemePreference
import com.saifurx.ims.ui.theme.LocalImsPalette
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToLong

@Composable
fun StaggeredEntrance(
    index: Int,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        delay(index * 60L)
        visible = true
    }
    val alpha by animateFloatAsState(
        targetValue = if (visible) 1f else 0f,
        animationSpec = tween(durationMillis = 360, easing = FastOutSlowInEasing),
        label = "staggerAlpha"
    )
    val offsetY by animateFloatAsState(
        targetValue = if (visible) 0f else 36f,
        animationSpec = tween(durationMillis = 360, easing = FastOutSlowInEasing),
        label = "staggerY"
    )
    Box(
        modifier = modifier.graphicsLayer {
            this.alpha = alpha
            this.translationY = offsetY
        }
    ) {
        content()
    }
}

@Composable
fun AnimatedCounterText(
    targetValue: Long,
    prefix: String = "",
    suffix: String = "",
    formatIndian: Boolean = true,
    color: Color,
    fontSize: TextUnit = 24.sp,
    fontWeight: FontWeight = FontWeight.ExtraBold,
    fontFamily: FontFamily = FontFamily.SansSerif,
    modifier: Modifier = Modifier
) {
    var started by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { started = true }

    val animated by animateFloatAsState(
        targetValue = if (started) targetValue.toFloat() else 0f,
        animationSpec = tween(durationMillis = 800, easing = FastOutSlowInEasing),
        label = "counterAnim"
    )

    val displayNum = animated.roundToLong()
    val formatted = if (formatIndian) {
        Formatters.formatInr(displayNum, withSymbol = false)
    } else {
        displayNum.toString()
    }

    Text(
        text = "$prefix$formatted$suffix",
        color = color,
        fontSize = fontSize,
        fontWeight = fontWeight,
        fontFamily = fontFamily,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
    )
}

@Composable
fun SlidingThemeToggle(
    isDark: Boolean,
    onSelect: (ThemePreference) -> Unit,
    modifier: Modifier = Modifier
) {
    val palette = LocalImsPalette.current
    val trackWidth = 136.dp
    val trackHeight = 34.dp

    BoxWithConstraints(
        modifier = modifier
            .width(trackWidth)
            .height(trackHeight)
            .clip(CircleShape)
            .background(palette.chipBg)
            .border(1.dp, palette.border, CircleShape)
            .padding(3.dp)
    ) {
        val slotWidth = maxWidth / 2
        val pillOffset by animateDpAsState(
            targetValue = if (isDark) slotWidth else 0.dp,
            animationSpec = spring(
                dampingRatio = 0.72f,
                stiffness = Spring.StiffnessMedium
            ),
            label = "themePillSlide"
        )

        Box(
            modifier = Modifier
                .offset(x = pillOffset)
                .width(slotWidth)
                .fillMaxHeight()
                .clip(CircleShape)
                .background(if (isDark) palette.hotPink else palette.forestBg)
        )

        Row(modifier = Modifier.fillMaxWidth().fillMaxHeight()) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(CircleShape)
                    .clickable { onSelect(ThemePreference.LIGHT) },
                contentAlignment = Alignment.Center
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.LightMode,
                        contentDescription = "Light theme",
                        tint = if (!isDark) Color(0xFF5EEAD4) else palette.textSecondary,
                        modifier = Modifier.size(13.dp)
                    )
                    Text(
                        text = "Light",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (!isDark) Color(0xFFF8FAFC) else palette.textSecondary
                    )
                }
            }
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(CircleShape)
                    .clickable { onSelect(ThemePreference.DARK) },
                contentAlignment = Alignment.Center
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.DarkMode,
                        contentDescription = "Dark theme",
                        tint = if (isDark) Color.White else palette.textSecondary,
                        modifier = Modifier.size(13.dp)
                    )
                    Text(
                        text = "Dark",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (isDark) Color.White else palette.textSecondary
                    )
                }
            }
        }
    }
}

@Composable
fun LiveClockPill(modifier: Modifier = Modifier) {
    val palette = LocalImsPalette.current
    var nowMillis by remember { mutableLongStateOf(System.currentTimeMillis()) }

    LaunchedEffect(Unit) {
        while (true) {
            nowMillis = System.currentTimeMillis()
            delay(1000L)
        }
    }

    val dateStr = remember(nowMillis / 60000L) {
        SimpleDateFormat("EEE, dd MMM", Locale.ENGLISH).format(Date(nowMillis))
    }
    val timeStr = remember(nowMillis / 1000L) {
        SimpleDateFormat("hh:mm:ss a", Locale.ENGLISH).format(Date(nowMillis))
    }

    Surface(
        modifier = modifier,
        shape = CircleShape,
        color = palette.card,
        border = BorderStroke(1.dp, palette.border)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(
                imageVector = Icons.Rounded.CalendarToday,
                contentDescription = null,
                tint = palette.textPrimary,
                modifier = Modifier.size(13.dp)
            )
            Text(
                text = dateStr,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = FontFamily.Monospace,
                color = palette.textPrimary
            )
            Text(
                text = "|",
                fontSize = 11.sp,
                color = palette.textMuted
            )
            Icon(
                imageVector = Icons.Rounded.Schedule,
                contentDescription = null,
                tint = palette.hotPink,
                modifier = Modifier.size(13.dp)
            )
            Text(
                text = timeStr,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                color = palette.textPrimary
            )
        }
    }
}

@Composable
fun SchoolLogoAvatar(
    logoUrl: String?,
    size: Dp = 44.dp,
    cornerRadius: Dp = 14.dp
) {
    val palette = LocalImsPalette.current
    val resolved = remember(logoUrl) { ImageUrlHelper.normalizeUrl(logoUrl, 300) }
    val shape = RoundedCornerShape(cornerRadius)

    if (resolved != null) {
        SubcomposeAsyncImage(
            model = resolved,
            contentDescription = "School Logo",
            contentScale = ContentScale.Fit,
            modifier = Modifier
                .size(size)
                .clip(shape)
                .background(Color.White)
                .border(1.dp, palette.border, shape)
                .padding(3.dp),
            error = {
                DefaultSchoolIconBox(size = size, cornerRadius = cornerRadius)
            },
            loading = {
                DefaultSchoolIconBox(size = size, cornerRadius = cornerRadius)
            }
        )
    } else {
        DefaultSchoolIconBox(size = size, cornerRadius = cornerRadius)
    }
}

@Composable
private fun DefaultSchoolIconBox(size: Dp, cornerRadius: Dp) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(RoundedCornerShape(cornerRadius))
            .background(Color(0xFF162420))
            .border(1.dp, Color(0x772DD4BF), RoundedCornerShape(cornerRadius)),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = Icons.Rounded.School,
            contentDescription = "i MS",
            tint = Color(0xFFF8FAFC),
            modifier = Modifier.size(size * 0.54f)
        )
    }
}

@Composable
fun PersonAvatar(
    photoUrl: String?,
    size: Dp = 44.dp,
    borderColor: Color? = null,
    isCircle: Boolean = false
) {
    val palette = LocalImsPalette.current
    val resolved = remember(photoUrl) { ImageUrlHelper.normalizeUrl(photoUrl, 300) }
    val shape = if (isCircle) CircleShape else RoundedCornerShape(14.dp)
    val bColor = borderColor ?: palette.border

    if (resolved != null) {
        SubcomposeAsyncImage(
            model = resolved,
            contentDescription = "Photo",
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .size(size)
                .clip(shape)
                .background(palette.chipBg)
                .border(if (isCircle) 2.5.dp else 1.5.dp, bColor, shape),
            error = { DefaultPersonIconBox(size = size, shape = shape) },
            loading = { DefaultPersonIconBox(size = size, shape = shape) }
        )
    } else {
        DefaultPersonIconBox(size = size, shape = shape)
    }
}

@Composable
private fun DefaultPersonIconBox(size: Dp, shape: androidx.compose.ui.graphics.Shape) {
    val palette = LocalImsPalette.current
    Box(
        modifier = Modifier
            .size(size)
            .clip(shape)
            .background(palette.chipBg),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = Icons.Rounded.Person,
            contentDescription = null,
            tint = palette.textSecondary,
            modifier = Modifier.size(size * 0.55f)
        )
    }
}

@Composable
fun FloatingEmptyState(
    icon: ImageVector,
    title: String,
    subtitle: String = "",
    modifier: Modifier = Modifier
) {
    val palette = LocalImsPalette.current
    val infinite = rememberInfiniteTransition(label = "emptyFloat")
    val floatY by infinite.animateFloat(
        initialValue = 0f,
        targetValue = -10f,
        animationSpec = infiniteRepeatable(
            animation = tween(1600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "floatY"
    )
    val breatheAlpha by infinite.animateFloat(
        initialValue = 0.85f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(1800, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "breatheAlpha"
    )

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(palette.cardAlt)
            .border(1.dp, palette.border, RoundedCornerShape(20.dp))
            .padding(vertical = 28.dp, horizontal = 20.dp)
            .graphicsLayer { alpha = breatheAlpha },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .graphicsLayer { translationY = floatY }
                .size(48.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(palette.chipBg),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = palette.hotPink,
                modifier = Modifier.size(24.dp)
            )
        }
        Spacer(modifier = Modifier.height(12.dp))
        Text(
            text = title,
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            color = palette.textSecondary,
            textAlign = TextAlign.Center
        )
        if (subtitle.isNotBlank()) {
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = subtitle,
                fontSize = 11.sp,
                color = palette.textMuted,
                textAlign = TextAlign.Center
            )
        }
    }
}

@Composable
fun ToastBanner(
    message: String?,
    isError: Boolean,
    onDismiss: () -> Unit,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    LaunchedEffect(message, actionLabel) {
        if (message != null) {
            delay(if (actionLabel != null) 4200L else 3000L)
            onDismiss()
        }
    }

    AnimatedVisibility(
        visible = message != null,
        enter = slideInVertically { it } + fadeIn(),
        exit = slideOutVertically { it } + fadeOut(),
        modifier = modifier
    ) {
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = if (isError) Color(0xFFBE123C) else Color(0xFF162420),
            border = BorderStroke(0.8.dp, if (isError) Color(0x55FFFFFF) else Color(0x662DD4BF)),
            shadowElevation = 6.dp
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 15.dp, vertical = 11.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = if (isError) Icons.Rounded.ErrorOutline else Icons.Rounded.CheckCircle,
                    contentDescription = null,
                    tint = if (isError) Color.White else Color(0xFF5EEAD4),
                    modifier = Modifier.size(17.dp)
                )
                Text(
                    text = message.orEmpty(),
                    color = Color(0xFFF6F6F3),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier.weight(1f, fill = false),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                if (!actionLabel.isNullOrBlank() && onAction != null) {
                    Text(
                        text = actionLabel.uppercase(),
                        color = Color(0xFF5EEAD4),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color(0x22FFFFFF))
                            .clickable {
                                onAction()
                                onDismiss()
                            }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }
        }
    }
}
