# OkHttp & optional platform annotations (prevents R8 release warnings/errors)
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.**
-dontwarn org.codehaus.mojo.animal_sniffer.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**

# ZXing Camera Barcode Scanner & Code-128 / QR Generator
-keep class com.journeyapps.barcodescanner.** { *; }
-keep class com.google.zxing.** { *; }
-dontwarn com.google.zxing.**

# AndroidX Biometric / Fingerprint Authentication
-keep class androidx.biometric.** { *; }
-dontwarn androidx.biometric.**

# Google ML Kit Text Recognition (On-Device Payment Screenshot OCR)
-keep class com.google.mlkit.** { *; }
-dontwarn com.google.mlkit.**
-dontwarn com.google.android.gms.**
