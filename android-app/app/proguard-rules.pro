# Keep JS bridge class, methods, and @JavascriptInterface annotation for R8 release builds
-keepattributes JavascriptInterface
-keep class com.saifurx.ims.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.saifurx.ims.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
