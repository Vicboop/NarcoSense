package com.narcosense.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat

/**
 * NarcoSense — Ponte de Alertas para o Amazfit GTR 2 e Telemóvel Android.
 *
 * Envia notificações de prioridade máxima (IMPORTANCE_HIGH) que são reencaminhadas
 * instantaneamente para o ecrã AMOLED e motor de vibração do Amazfit GTR 2 através
 * das apps Zepp ou Gadgetbridge, garantindo alerta direto no pulso.
 */
object WatchAlertBridge {
    const val CHANNEL_ALERTS = "narcosense_drowsiness_alerts"
    const val CHANNEL_MONITORING = "narcosense_24h_service"
    private const val ALERT_NOTIF_ID = 2026

    fun ensureChannels(context: Context) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val alertChannel = NotificationChannel(
            CHANNEL_ALERTS,
            "Alertas de Sonolência (GTR 2)",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Notificações urgentes enviadas para o pulso do Amazfit GTR 2."
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 350, 120, 350, 120, 450)
            val alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            setSound(
                alarmUri,
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
        }

        val monitorChannel = NotificationChannel(
            CHANNEL_MONITORING,
            "Monitorização Contínua 24h",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Mantém os sensores NarcoSense ativos em segundo plano durante o dia."
        }

        nm.createNotificationChannel(alertChannel)
        nm.createNotificationChannel(monitorChannel)
    }

    fun dispatchWatchAlert(
        context: Context,
        level: Int,
        useVib: Boolean,
        useSound: Boolean,
        useVisual: Boolean
    ) {
        ensureChannels(context)

        // 1. Local phone hardware vibration
        if (useVib || level >= 3) {
            val pattern = when (level) {
                1 -> longArrayOf(0, 220, 120, 220)
                2 -> longArrayOf(0, 350, 100, 350, 100, 350)
                else -> longArrayOf(0, 500, 90, 500, 90, 500, 90, 500)
            }
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            }
            vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
        }

        // 2. High-priority Android notification -> automatically mirrored to Amazfit GTR 2 screen & vibration!
        if (useVisual || useVib || level >= 2) {
            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val pendingIntent = PendingIntent.getActivity(
                context, 0, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val title = when (level) {
                1 -> "NarcoSense · Aviso Nível 1"
                2 -> "NarcoSense · ALERTA NÍVEL 2"
                else -> "NarcoSense · ALERTA CRÍTICO N3!"
            }
            val text = "Sinais de sonolência detetados! Completa o desafio tátil (1 → 2 → 3) para confirmar alerta."

            val builder = NotificationCompat.Builder(context, CHANNEL_ALERTS)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)

            if (!useSound && level < 3) {
                builder.setSilent(true)
            }

            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(ALERT_NOTIF_ID + level, builder.build())
        }
    }
}
