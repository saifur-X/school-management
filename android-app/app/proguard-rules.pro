# Keep JS bridge methods called from WebView JavaScript
-keepclassmembers class com.saifurx.ims.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
