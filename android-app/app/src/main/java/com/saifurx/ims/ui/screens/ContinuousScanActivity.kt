package com.saifurx.ims.ui.screens

import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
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
            setStatusText("Rapid-Fire Attendance: Point at student/staff ID barcodes")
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

        // Top HUD bar with live scan counter + Done button
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), dp(42), dp(16), dp(14))
            setBackgroundColor(0xCC16382B.toInt())
        }

        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTv = TextView(this).apply {
            text = "RAPID-FIRE SCANNER"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            typeface = Typeface.DEFAULT_BOLD
        }
        counterView = TextView(this).apply {
            text = "Marked Present: 0"
            setTextColor(0xFFF2A4BC.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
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
                setColor(0xFF9E2248.toInt())
                cornerRadius = dp(20).toFloat()
            }
            setPadding(dp(18), dp(6), dp(18), dp(6))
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
            text = "Ready — Hold ID cards one by one in front of camera"
            setTextColor(0xFFF6EFE2.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(dp(16), dp(14), dp(16), dp(14))
            background = GradientDrawable().apply {
                setColor(0xE616382B.toInt())
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), 0xFF9E2248.toInt())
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
                        setColor(if (matched) 0xEB047857.toInt() else 0xEBBE123C.toInt())
                        cornerRadius = dp(18).toFloat()
                    }
                }
            }
        })
    }

    override fun onResume() {
        super.onResume()
        barcodeView.resume()
    }

    override fun onPause() {
        super.onPause()
        barcodeView.pause()
    }

    override fun onDestroy() {
        onLiveScan = null
        try {
            toneGen?.release()
        } catch (_: Exception) {
        }
        super.onDestroy()
    }
}
