package com.narcosense.app

import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.IBinder
import androidx.core.app.NotificationCompat
import kotlin.math.abs
import kotlin.math.sqrt

/**
 * NarcoSense — Serviço em Segundo Plano (Foreground Service 24h)
 *
 * Mantém a monitorização ativa ao longo de todo o dia e lê o acelerómetro
 * nativo do dispositivo Android para estimar intensidade de movimento (0–100%).
 */
class MonitoringService : Service(), SensorEventListener {

    companion object {
        private const val SERVICE_NOTIF_ID = 1001
        @Volatile
        var onMovementSample: ((Int) -> Unit)? = null
    }

    private lateinit var sensorManager: SensorManager
    private var accelSensor: Sensor? = null
    private var smoothedMov = 20.0
    private var lastEmitMs = 0L

    override fun onCreate() {
        super.onCreate()
        WatchAlertBridge.ensureChannels(this)

        val openIntent = Intent(this, MainActivity::class.java)
        val pi = PendingIntent.getActivity(
            this, 0, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(this, WatchAlertBridge.CHANNEL_MONITORING)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("NarcoSense ativa (24h)")
            .setContentText("A monitorizar sinais associados à sonolência em segundo plano.")
            .setOngoing(true)
            .setContentIntent(pi)
            .build()

        startForeground(SERVICE_NOTIF_ID, notif)

        sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        accelSensor = sensorManager.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION)
            ?: sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        accelSensor?.let {
            sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL)
        }
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event == null) return
        val x = event.values[0]
        val y = event.values[1]
        val z = event.values[2]
        val mag = sqrt((x * x + y * y + z * z).toDouble())
        val dynamic = if (event.sensor.type == Sensor.TYPE_LINEAR_ACCELERATION) mag
            else abs(mag - SensorManager.GRAVITY_EARTH.toDouble())
        val pct = (dynamic * 30.0).coerceIn(0.0, 100.0)
        smoothedMov = smoothedMov * 0.7 + pct * 0.3

        val now = System.currentTimeMillis()
        if (now - lastEmitMs >= 1000L) {
            lastEmitMs = now
            onMovementSample?.invoke(smoothedMov.toInt())
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    override fun onDestroy() {
        sensorManager.unregisterListener(this)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
