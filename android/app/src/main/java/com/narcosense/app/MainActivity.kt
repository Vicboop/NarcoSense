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
import android.widget.ArrayAdapter
import android.widget.FrameLayout
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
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
 *  - Descoberta BLE universal; FC em tempo real apenas para dispositivos com perfil padrão 0x180D
 *  - Serviço 24h em segundo plano + Acelerómetro nativo
 *  - Notificações urgentes enviadas para o ecrã e motor de vibração do smartwatch
 *  - Exportação direta de CSV para a pasta Documentos/Downloads
 *  - Contacto de emergência (SMS) e verificação de atualizações
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var bleManager: BleHeartRateManager
    private var devicePickerDialog: AlertDialog? = null
    private var resumeWatchPickerAfterPermission = false

    companion object {
        private const val REQ_PERMISSIONS = 101
        private const val REPO_RELEASES_URL = "http://vicentemateus.me/NarcoSense/materiais.html"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WatchAlertBridge.ensureChannels(this)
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
            onConnectionState = { connected, name, hasLiveHr ->
                val safeName = name.replace("\\", "\\\\").replace("'", "\\'")
                evalJs("window.onNativeBleStatus && window.onNativeBleStatus($connected, '$safeName', $hasLiveHr);")
                if (connected && !hasLiveHr) {
                    val hint = when {
                        Regex("forerunner\\s*965|fr965", RegexOption.IGNORE_CASE).containsMatchIn(name) ->
                            "FR965: ativa Controlos → Transmitir FC (Broadcast Heart Rate) e inicia a transmissão."
                        Regex("amazfit|gtr\\s*2", RegexOption.IGNORE_CASE).containsMatchIn(name) ->
                            "GTR 2: no Gadgetbridge ativa 3rd party realtime HR + Visible while connected; inicia treino ou FC todo o dia."
                        else ->
                            "Sensor sem FC BLE: confirma que está ligado, vestido e transmite o perfil cardíaco Bluetooth."
                    }
                    runOnUiThread { Toast.makeText(this, hint, Toast.LENGTH_LONG).show() }
                }
            }
        )

        MonitoringService.onMovementSample = { movPct ->
            runOnUiThread {
                evalJs("window.onNativeMovement && window.onNativeMovement($movPct);")
            }
        }

        webView.loadUrl("file:///android_asset/web/index.html")
    }

    private fun showUniversalWatchPicker() {
        if (!hasBluetoothPermissions()) {
            resumeWatchPickerAfterPermission = true
            requestRuntimePermissions()
            return
        }
        devicePickerDialog?.dismiss()

        val discovered = mutableListOf<BleHeartRateManager.DiscoveredWatch>()
        val labels = mutableListOf<String>()
        val adapter = ArrayAdapter(this, android.R.layout.simple_list_item_1, labels)

        val builder = AlertDialog.Builder(this)
            .setTitle("Escolher Sensor Cardíaco BLE")
            .setAdapter(adapter) { _, which ->
                if (which in discovered.indices) {
                    val chosen = discovered[which]
                    bleManager.stopScan()
                    bleManager.connectToDevice(chosen.device, chosen.name)
                    Toast.makeText(
                        this,
                        "A ligar a ${chosen.name}...",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
            .setNegativeButton("Cancelar") { dialog, _ ->
                bleManager.stopScan()
                dialog.dismiss()
            }

        if (bleManager.isConnected()) {
            builder.setNeutralButton("Desligar Relógio") { dialog, _ ->
                bleManager.disconnect()
                dialog.dismiss()
            }
        }

        devicePickerDialog = builder.create().apply {
            setOnDismissListener { bleManager.stopScan() }
            show()
        }

        bleManager.startUniversalDiscovery(
            onDeviceDiscovered = { watch ->
                val tag = when {
                    watch.hasHrAdvertised -> "FC BLE"
                    watch.isBonded -> "Emparelhado"
                    else -> "Bluetooth"
                }
                val existingIndex = discovered.indexOfFirst { it.address == watch.address }
                if (existingIndex >= 0) {
                    discovered[existingIndex] = watch
                    labels[existingIndex] = "${watch.name}  [$tag]"
                } else {
                    discovered.add(watch)
                    labels.add("${watch.name}  [$tag]")
                }
                adapter.notifyDataSetChanged()
            },
            onError = { err ->
                Toast.makeText(this, err, Toast.LENGTH_LONG).show()
                devicePickerDialog?.dismiss()
            }
        )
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
        val missing = needed.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, missing.toTypedArray(), REQ_PERMISSIONS)
        }
    }

    private fun hasBluetoothPermissions(): Boolean {
        val required = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            listOf(Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT)
        } else {
            listOf(Manifest.permission.ACCESS_FINE_LOCATION)
        }
        return required.all {
            ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED
        }
    }

    @Deprecated("Deprecated in Android, retained for compatibility with the current permission flow")
    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != REQ_PERMISSIONS || !resumeWatchPickerAfterPermission) return

        resumeWatchPickerAfterPermission = false
        if (hasBluetoothPermissions()) {
            showUniversalWatchPicker()
        } else {
            Toast.makeText(this, "Permite o acesso Bluetooth para procurar o relógio.", Toast.LENGTH_LONG).show()
        }
    }

    override fun onDestroy() {
        devicePickerDialog?.dismiss()
        MonitoringService.onMovementSample = null
        bleManager.disconnect()
        super.onDestroy()
    }

    inner class NativeJsBridge {
        @JavascriptInterface
        fun connectBleWatch() {
            runOnUiThread {
                showUniversalWatchPicker()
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
