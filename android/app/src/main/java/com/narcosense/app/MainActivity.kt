package com.narcosense.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File

/**
 * NarcoSense — Atividade Principal Android
 *
 * Carrega a interface NarcoSense (offline a partir de assets/web/index.html)
 * e liga-a aos recursos nativos Android:
 *  - Bluetooth LE (Amazfit GTR 2 / 0x180D)
 *  - Serviço 24h em segundo plano + Acelerómetro nativo
 *  - Notificações urgentes enviadas para o ecrã e motor de vibração do Amazfit GTR 2
 *  - Exportação direta de CSV para a pasta Documentos/Downloads
 *  - Contacto de emergência (SMS) e verificação de atualizações no GitHub
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var bleManager: BleHeartRateManager

    companion object {
        private const val REQ_PERMISSIONS = 101
        private const val REPO_RELEASES_URL = "http://vicentemateus.me/NarcoSense/materiais.html"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WatchAlertBridge.ensureChannels(this)
        requestRuntimePermissions()

        val darkBg = Color.parseColor("#0A0F17")
        window.decorView.setBackgroundColor(darkBg)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        val rootContainer = FrameLayout(this).apply {
            setBackgroundColor(darkBg)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            setBackgroundColor(darkBg)
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        rootContainer.addView(webView)
        setContentView(rootContainer)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
            val bottomPadding = maxOf(bars.bottom, ime.bottom)
            view.setPadding(bars.left, bars.top, bars.right, bottomPadding)
            windowInsets
        }
        ViewCompat.requestApplyInsets(rootContainer)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            mediaPlaybackRequiresUserGesture = false
        }
        webView.webViewClient = WebViewClient()
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(NativeJsBridge(), "NarcoAndroid")

        bleManager = BleHeartRateManager(
            context = this,
            onHeartRate = { bpm, rrMs ->
                evalJs("window.onNativeBleHeartRate && window.onNativeBleHeartRate($bpm, $rrMs);")
            },
            onConnectionState = { connected, name ->
                val safeName = name.replace("'", "\\'")
                evalJs("window.onNativeBleStatus && window.onNativeBleStatus($connected, '$safeName');")
            }
        )

        MonitoringService.onMovementSample = { movPct ->
            runOnUiThread {
                evalJs("window.onNativeMovement && window.onNativeMovement($movPct);")
            }
        }

        webView.loadUrl("file:///android_asset/web/index.html")
    }

    private fun evalJs(script: String) {
        runOnUiThread {
            webView.evaluateJavascript(script, null)
        }
    }

    private fun requestRuntimePermissions() {
        val needed = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            needed.add(Manifest.permission.BLUETOOTH_SCAN)
            needed.add(Manifest.permission.BLUETOOTH_CONNECT)
        } else {
            needed.add(Manifest.permission.ACCESS_FINE_LOCATION)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            needed.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        val missing = needed.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, missing.toTypedArray(), REQ_PERMISSIONS)
        }
    }

    override fun onDestroy() {
        MonitoringService.onMovementSample = null
        bleManager.disconnect()
        super.onDestroy()
    }

    inner class NativeJsBridge {
        @JavascriptInterface
        fun connectBleWatch() {
            runOnUiThread {
                requestRuntimePermissions()
                bleManager.startScanAndConnect()
                Toast.makeText(this@MainActivity, "A procurar Amazfit GTR 2 (BLE)...", Toast.LENGTH_SHORT).show()
            }
        }

        @JavascriptInterface
        fun setBackgroundMonitoring(enabled: Boolean) {
            runOnUiThread {
                val intent = Intent(this@MainActivity, MonitoringService::class.java)
                if (enabled) {
                    ContextCompat.startForegroundService(this@MainActivity, intent)
                } else {
                    stopService(intent)
                }
            }
        }

        @JavascriptInterface
        fun triggerWatchAlert(level: Int, vib: Boolean, sound: Boolean, visual: Boolean) {
            runOnUiThread {
                WatchAlertBridge.dispatchWatchAlert(this@MainActivity, level, vib, sound, visual)
            }
        }

        @JavascriptInterface
        fun triggerEmergencyContact(phone: String, message: String) {
            runOnUiThread {
                try {
                    val smsUri = Uri.parse("smsto:${Uri.encode(phone)}")
                    val intent = Intent(Intent.ACTION_SENDTO, smsUri).apply {
                        putExtra("sms_body", message)
                    }
                    startActivity(intent)
                } catch (_: Exception) {
                    Toast.makeText(this@MainActivity, "Não foi possível abrir SMS.", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun exportCsvFile(filename: String, content: String) {
            runOnUiThread {
                try {
                    val dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
                    val out = File(dir, filename)
                    out.writeText(content, Charsets.UTF_8)
                    Toast.makeText(this@MainActivity, "Guardado em: ${out.absolutePath}", Toast.LENGTH_LONG).show()
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Erro ao guardar CSV: ${e.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun checkForUpdates() {
            runOnUiThread {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(REPO_RELEASES_URL))
                startActivity(intent)
            }
        }
    }
}
