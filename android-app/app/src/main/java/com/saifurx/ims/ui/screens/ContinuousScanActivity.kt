package com.saifurx.ims.ui.screens

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.animation.AccelerateDecelerateInterpolator
import android.view.animation.OvershootInterpolator
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import com.google.zxing.BarcodeFormat
import com.journeyapps.barcodescanner.BarcodeCallback
import com.journeyapps.barcodescanner.BarcodeResult
import com.journeyapps.barcodescanner.DecoratedBarcodeView
import com.journeyapps.barcodescanner.DefaultDecoderFactory

class ContinuousScanActivity : ComponentActivity() {

    companion object {
        // Returns Pair(matched: Boolean, displayMessage: String)
        var onLiveScan: ((String) -> Pair<Boolean, String>)? = null
    }

    private lateinit var barcodeView: DecoratedBarcodeView
    private lateinit var statusBanner: TextView
    private lateinit var counterView: TextView
    private var laserAnimator: ObjectAnimator? = null
    private val lastScanTimes = HashMap<String, Long>()
    private var scanCount = 0
    private var toneGen: ToneGenerator? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        toneGen = try {
            ToneGenerator(AudioManager.STREAM_MUSIC, 90)
        } catch (_: Exception) {
            null
        }

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
        }

        barcodeView = DecoratedBarcodeView(this).apply {
            barcodeView.decoderFactory = DefaultDecoderFactory(
                listOf(
                    BarcodeFormat.CODE_128,
                    BarcodeFormat.QR_CODE,
                    BarcodeFormat.CODE_39,
                    BarcodeFormat.EAN_13
                )
            )
            setStatusText("")
        }
        root.addView(
            barcodeView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        val dp = { v: Int ->
            TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()
        }

        // Centered glowing viewfinder frame with animated laser scan line
        val frameSize = dp(268)
        val viewfinderFrame = FrameLayout(this).apply {
            background = GradientDrawable().apply {
                setColor(Color.TRANSPARENT)
                cornerRadius = dp(24).toFloat()
                setStroke(dp(2), 0xCC5EEAD4.toInt())
            }
        }
        val laserLine = View(this).apply {
            background = GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                intArrayOf(0x005EEAD4, 0xFF5EEAD4.toInt(), 0xFFFFFFFF.toInt(), 0xFF5EEAD4.toInt(), 0x005EEAD4)
            ).apply {
                cornerRadius = dp(4).toFloat()
            }
        }
        val laserLp = FrameLayout.LayoutParams(
            frameSize - dp(28),
            dp(3),
            Gravity.TOP or Gravity.CENTER_HORIZONTAL
        ).apply {
            topMargin = dp(18)
        }
        viewfinderFrame.addView(laserLine, laserLp)

        root.addView(
            viewfinderFrame,
            FrameLayout.LayoutParams(frameSize, frameSize, Gravity.CENTER)
        )

        laserAnimator = ObjectAnimator.ofFloat(
            laserLine,
            View.TRANSLATION_Y,
            0f,
            (frameSize - dp(40)).toFloat()
        ).apply {
            duration = 1750L
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            interpolator = AccelerateDecelerateInterpolator()
            start()
        }

        // Top HUD bar with Deep Pine glass look, live scan counter + Done button
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), dp(42), dp(16), dp(14))
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(0xEB0E1F1C.toInt(), 0xCC0E1F1C.toInt())
            )
        }

        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTv = TextView(this).apply {
            text = "RAPID-FIRE SCANNER"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            letterSpacing = 0.04f
            typeface = Typeface.DEFAULT_BOLD
        }
        counterView = TextView(this).apply {
            text = "Marked Present: 0"
            setTextColor(0xFF5EEAD4.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            typeface = Typeface.DEFAULT_BOLD
        }
        titleCol.addView(titleTv)
        titleCol.addView(counterView)

        val doneBtn = Button(this).apply {
            text = "DONE"
            setTextColor(Color.WHITE)
            typeface = Typeface.DEFAULT_BOLD
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            background = GradientDrawable().apply {
                setColor(0xFF0D6E5E.toInt())
                cornerRadius = dp(20).toFloat()
                setStroke(dp(1), 0x805EEAD4.toInt())
            }
            setPadding(dp(20), dp(6), dp(20), dp(6))
            setOnClickListener { finish() }
        }

        topBar.addView(titleCol)
        topBar.addView(doneBtn)
        root.addView(
            topBar,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.TOP
            )
        )

        // Bottom Live Feedback Banner
        statusBanner = TextView(this).apply {
            text = "Ready — Align student or staff ID card inside the frame"
            setTextColor(0xFFF3F5F7.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(dp(16), dp(14), dp(16), dp(14))
            background = GradientDrawable().apply {
                setColor(0xD90E1F1C.toInt())
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), 0x992DD4BF.toInt())
            }
        }
        val bannerLp = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM
        ).apply {
            setMargins(dp(16), 0, dp(16), dp(36))
        }
        root.addView(statusBanner, bannerLp)

        setContentView(root)

        barcodeView.decodeContinuous(object : BarcodeCallback {
            override fun barcodeResult(result: BarcodeResult?) {
                val code = result?.text?.trim().orEmpty()
                if (code.isBlank()) return
                val now = System.currentTimeMillis()
                val last = lastScanTimes[code] ?: 0L
                if (now - last < 2500L) return
                lastScanTimes[code] = now

                val outcome = onLiveScan?.invoke(code) ?: (false to "Scanned: $code")
                val matched = outcome.first
                val msg = outcome.second
                if (matched) {
                    scanCount++
                    try {
                        toneGen?.startTone(ToneGenerator.TONE_PROP_BEEP, 110)
                    } catch (_: Exception) {
                    }
                }
                runOnUiThread {
                    counterView.text = "Marked Present: $scanCount"
                    statusBanner.text = msg
                    statusBanner.background = GradientDrawable().apply {
                        setColor(if (matched) 0xEE0D6E5E.toInt() else 0xEBBE123C.toInt())
                        cornerRadius = dp(18).toFloat()
                        setStroke(dp(1), if (matched) 0xFF5EEAD4.toInt() else 0x80FFFFFF.toInt())
                    }
                    // Tactile confirmation pulse on viewfinder, banner & counter
                    viewfinderFrame.background = GradientDrawable().apply {
                        setColor(if (matched) 0x222DD4BF else 0x22F43F5E)
                        cornerRadius = dp(24).toFloat()
                        setStroke(dp(3), if (matched) 0xFF5EEAD4.toInt() else 0xFFFB7185.toInt())
                    }
                    statusBanner.animate().cancel()
                    statusBanner.scaleX = 0.94f
                    statusBanner.scaleY = 0.94f
                    statusBanner.animate()
                        .scaleX(1f)
                        .scaleY(1f)
                        .setDuration(240L)
                        .setInterpolator(OvershootInterpolator(1.8f))
                        .start()

                    if (matched) {
                        counterView.animate().cancel()
                        counterView.scaleX = 1.18f
                        counterView.scaleY = 1.18f
                        counterView.animate()
                            .scaleX(1f)
                            .scaleY(1f)
                            .setDuration(220L)
                            .setInterpolator(OvershootInterpolator(1.6f))
                            .start()
                    }
                }
            }
        })
    }

    override fun onResume() {
        super.onResume()
        barcodeView.resume()
        laserAnimator?.resume()
    }

    override fun onPause() {
        laserAnimator?.pause()
        barcodeView.pause()
        super.onPause()
    }

    override fun onDestroy() {
        laserAnimator?.cancel()
        onLiveScan = null
        try {
            toneGen?.release()
        } catch (_: Exception) {
        }
        super.onDestroy()
    }
}
