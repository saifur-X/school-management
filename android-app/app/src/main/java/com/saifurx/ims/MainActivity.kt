package com.saifurx.ims

import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var topProgress: ProgressBar
    private lateinit var splashOverlay: LinearLayout
    private lateinit var offlineView: LinearLayout
    private lateinit var retryButton: Button

    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExportBytes: ByteArray? = null
    private var lastBackPressedTime: Long = 0L
    private var initialLoadComplete: Boolean = false
    private var pageHadMainFrameError: Boolean = false

    private val portalUrl: String by lazy { getString(R.string.portal_url) }
    private val trustedHost: String by lazy { Uri.parse(portalUrl).host?.lowercase() ?: "" }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = fileUploadCallback
        fileUploadCallback = null
        if (callback == null) return@registerForActivityResult

        val uris: Array<Uri>? = if (result.resultCode == RESULT_OK) {
            val data = result.data
            when {
                data?.clipData != null -> {
                    val clip = data.clipData!!
                    Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                }
                data?.data != null -> arrayOf(data.data!!)
                else -> null
            }
        } else {
            null
        }
        callback.onReceiveValue(uris)
    }

    // SAF launcher for saving CSV on Android 7-9 without WRITE_EXTERNAL_STORAGE permission
    private val createDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val bytes = pendingExportBytes
        pendingExportBytes = null
        if (result.resultCode == RESULT_OK && bytes != null) {
            val uri = result.data?.data
            if (uri != null) {
                try {
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    Toast.makeText(this, "File saved successfully!", Toast.LENGTH_SHORT).show()
                } catch (e: Exception) {
                    Toast.makeText(this, "File save error", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        topProgress = findViewById(R.id.topProgress)
        splashOverlay = findViewById(R.id.splashOverlay)
        offlineView = findViewById(R.id.offlineView)
        retryButton = findViewById(R.id.retryButton)

        setupSwipeRefresh()
        setupWebView()
        setupBackNavigation()

        retryButton.setOnClickListener {
            if (isNetworkAvailable()) {
                offlineView.visibility = View.GONE
                pageHadMainFrameError = false
                if (webView.url.isNullOrBlank() || webView.url == "about:blank") {
                    webView.loadUrl(portalUrl)
                } else {
                    webView.reload()
                }
            } else {
                Toast.makeText(this, "Internet ekhono off ache!", Toast.LENGTH_SHORT).show()
            }
        }

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
            hideSplashOverlay()
        } else if (isNetworkAvailable()) {
            webView.loadUrl(portalUrl)
        } else {
            hideSplashOverlay()
            offlineView.visibility = View.VISIBLE
        }
    }

    private fun setupSwipeRefresh() {
        swipeRefresh.setColorSchemeColors(
            ContextCompat.getColor(this, R.color.hot_pink),
            ContextCompat.getColor(this, R.color.forest_green)
        )
        swipeRefresh.setOnRefreshListener {
            if (isNetworkAvailable()) {
                offlineView.visibility = View.GONE
                pageHadMainFrameError = false
                webView.reload()
            } else {
                swipeRefresh.isRefreshing = false
                Toast.makeText(this, "No internet connection", Toast.LENGTH_SHORT).show()
            }
        }
        webView.viewTreeObserver.addOnScrollChangedListener {
            swipeRefresh.isEnabled = webView.scrollY == 0
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        // Hardened WebView settings for Google Play Protect compliance
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.loadWithOverviewMode = true
        settings.useWideViewPort = true
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""
                val host = uri.host?.lowercase() ?: ""

                if (scheme == "tel" || scheme == "mailto" || scheme == "sms" || scheme == "whatsapp") {
                    openExternalIntent(uri)
                    return true
                }
                if (host.contains("wa.me") || host.contains("api.whatsapp.com")) {
                    openExternalIntent(uri)
                    return true
                }
                // Only load our exact HTTPS portal inside WebView
                if (scheme == "https" && host == trustedHost) {
                    return false
                }
                if (scheme == "http" || scheme == "https") {
                    openExternalIntent(uri)
                    return true
                }
                return true
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                pageHadMainFrameError = false
                if (initialLoadComplete) {
                    topProgress.visibility = View.VISIBLE
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                swipeRefresh.isRefreshing = false
                topProgress.visibility = View.GONE
                if (!pageHadMainFrameError && isTrustedUrl(url)) {
                    offlineView.visibility = View.GONE
                    injectNativeBridges()
                }
                hideSplashOverlay()
                CookieManager.getInstance().flush()
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    pageHadMainFrameError = true
                    swipeRefresh.isRefreshing = false
                    topProgress.visibility = View.GONE
                    hideSplashOverlay()
                    offlineView.visibility = View.VISIBLE
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                super.onProgressChanged(view, newProgress)
                topProgress.progress = newProgress
                if (newProgress >= 100) {
                    topProgress.visibility = View.GONE
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback
                return try {
                    val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (e: Exception) {
                    fileUploadCallback = null
                    Toast.makeText(this@MainActivity, "File picker open kora jayni", Toast.LENGTH_SHORT).show()
                    false
                }
            }
        }

        webView.setDownloadListener { url, _, _, mimeType, _ ->
            if (url.startsWith("blob:")) {
                val safeMime = mimeType ?: "text/csv"
                val js = """
                    (function() {
                        fetch('$url')
                          .then(function(r) { return r.blob(); })
                          .then(function(blob) {
                            var reader = new FileReader();
                            reader.onloadend = function() {
                              var b64 = (reader.result || '').split(',')[1] || '';
                              var fname = window.__imsLastDownloadName || ('iMS_Export_' + Date.now() + '.csv');
                              if (window.AndroidBridge && window.AndroidBridge.saveBase64File) {
                                window.AndroidBridge.saveBase64File(fname, '$safeMime', b64);
                              }
                            };
                            reader.readAsDataURL(blob);
                          });
                    })();
                """.trimIndent()
                webView.evaluateJavascript(js, null)
            } else {
                openExternalIntent(Uri.parse(url))
            }
        }
    }

    private fun isTrustedUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val uri = Uri.parse(url)
        return uri.scheme?.lowercase() == "https" && uri.host?.lowercase() == trustedHost
    }

    private fun injectNativeBridges() {
        val bridgeJs = """
            (function() {
              if (window.__imsNativeBridged) return;
              window.__imsNativeBridged = true;

              window.print = function() {
                if (window.AndroidBridge && window.AndroidBridge.printPage) {
                  window.AndroidBridge.printPage(document.title || 'i MS Document');
                }
              };

              document.addEventListener('click', function(e) {
                var a = e.target && e.target.closest ? e.target.closest('a[download]') : null;
                if (a && a.getAttribute('download')) {
                  window.__imsLastDownloadName = a.getAttribute('download');
                }
              }, true);

              var origClick = HTMLAnchorElement.prototype.click;
              HTMLAnchorElement.prototype.click = function() {
                if (this.download) {
                  window.__imsLastDownloadName = this.download;
                }
                return origClick.apply(this, arguments);
              };
            })();
        """.trimIndent()
        webView.evaluateJavascript(bridgeJs, null)
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (offlineView.visibility == View.VISIBLE) {
                    finish()
                    return
                }
                if (webView.canGoBack()) {
                    webView.goBack()
                    return
                }
                val now = System.currentTimeMillis()
                if (now - lastBackPressedTime < 2000L) {
                    finish()
                } else {
                    lastBackPressedTime = now
                    Toast.makeText(
                        this@MainActivity,
                        "Press back again to exit i MS",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        })
    }

    private fun hideSplashOverlay() {
        if (initialLoadComplete) return
        initialLoadComplete = true
        splashOverlay.animate()
            .alpha(0f)
            .setDuration(260L)
            .withEndAction { splashOverlay.visibility = View.GONE }
            .start()
    }

    private fun openExternalIntent(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (e: Exception) {
            Toast.makeText(this, "App open kora jayni", Toast.LENGTH_SHORT).show()
        }
    }

    private fun isNetworkAvailable(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun printPage(jobTitle: String?) {
            runOnUiThread {
                if (!isTrustedUrl(webView.url)) return@runOnUiThread
                try {
                    val printManager = getSystemService(Context.PRINT_SERVICE) as PrintManager
                    val safeTitle = if (jobTitle.isNullOrBlank()) "i MS Document" else jobTitle
                    val adapter = webView.createPrintDocumentAdapter(safeTitle)
                    printManager.print(
                        safeTitle,
                        adapter,
                        PrintAttributes.Builder().build()
                    )
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Print start kora jayni", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun saveBase64File(fileName: String?, mimeType: String?, base64Data: String?) {
            if (base64Data.isNullOrBlank()) return
            runOnUiThread {
                if (!isTrustedUrl(webView.url)) return@runOnUiThread
                val safeName = (if (fileName.isNullOrBlank()) "iMS_Export.csv" else fileName)
                    .replace(Regex("[^a-zA-Z0-9._-]"), "_")
                val safeMime = if (mimeType.isNullOrBlank()) "text/csv" else mimeType
                try {
                    val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        val values = ContentValues().apply {
                            put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                            put(MediaStore.Downloads.MIME_TYPE, safeMime)
                            put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                        }
                        val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                        if (uri != null) {
                            contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                        }
                        Toast.makeText(
                            this@MainActivity,
                            "Saved to Downloads: $safeName",
                            Toast.LENGTH_LONG
                        ).show()
                    } else {
                        pendingExportBytes = bytes
                        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = safeMime
                            putExtra(Intent.EXTRA_TITLE, safeName)
                        }
                        createDocumentLauncher.launch(intent)
                    }
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "File save error", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }
}
