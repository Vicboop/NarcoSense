package com.narcosense.app

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.content.Context
import android.os.Handler
import android.os.Looper
import java.util.UUID

/**
 * NarcoSense — Gestor Bluetooth Low Energy (BLE) para Amazfit GTR 2 e sensores de FC.
 *
 * Liga-se ao serviço padrão Bluetooth SIG Heart Rate Service (0x180D) e subscreve
 * a característica Heart Rate Measurement (0x2A37), extraindo:
 *  - Frequência cardíaca (BPM) em tempo real;
 *  - Intervalos RR (ms), quando disponibilizados pelo dispositivo, para cálculo de VFC (RMSSD).
 */
class BleHeartRateManager(
    private val context: Context,
    private val onHeartRate: (bpm: Int, rrMs: Int) -> Unit,
    private val onConnectionState: (connected: Boolean, deviceName: String) -> Unit
) {
    companion object {
        val HR_SERVICE_UUID: UUID = UUID.fromString("0000180d-0000-1000-8000-00805f9b34fb")
        val HR_MEASUREMENT_UUID: UUID = UUID.fromString("00002a37-0000-1000-8000-00805f9b34fb")
        val CCCD_UUID: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
    }

    private val handler = Handler(Looper.getMainLooper())
    private var gatt: BluetoothGatt? = null
    private var scanning = false

    private val bluetoothAdapter: BluetoothAdapter?
        get() = (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

    private val scanCallback = object : ScanCallback() {
        @SuppressLint("MissingPermission")
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            val device = result.device ?: return
            val name = device.name ?: ""
            val hasHrService = result.scanRecord?.serviceUuids?.any { it.uuid == HR_SERVICE_UUID } == true
            val isTargetWatch = hasHrService ||
                name.contains("Amazfit", ignoreCase = true) ||
                name.contains("GTR", ignoreCase = true) ||
                name.contains("Mi", ignoreCase = true)

            if (isTargetWatch) {
                stopScan()
                connectToDevice(device)
            }
        }
    }

    @SuppressLint("MissingPermission")
    fun startScanAndConnect() {
        val adapter = bluetoothAdapter ?: run {
            onConnectionState(false, "Bluetooth indisponível")
            return
        }
        if (!adapter.isEnabled) {
            onConnectionState(false, "Ativa o Bluetooth")
            return
        }

        // 1. Check already-bonded Amazfit GTR 2 devices first for instant pairing
        val bondedWatch = adapter.bondedDevices?.firstOrNull { dev ->
            val n = dev.name ?: ""
            n.contains("Amazfit", ignoreCase = true) || n.contains("GTR", ignoreCase = true)
        }
        if (bondedWatch != null) {
            connectToDevice(bondedWatch)
            return
        }

        // 2. Otherwise start a 12-second BLE scan
        val scanner = adapter.bluetoothLeScanner ?: return
        if (scanning) return
        scanning = true
        scanner.startScan(scanCallback)
        handler.postDelayed({ stopScan() }, 12_000L)
    }

    @SuppressLint("MissingPermission")
    fun stopScan() {
        if (!scanning) return
        scanning = false
        try {
            bluetoothAdapter?.bluetoothLeScanner?.stopScan(scanCallback)
        } catch (_: Exception) {
        }
    }

    @SuppressLint("MissingPermission")
    private fun connectToDevice(device: BluetoothDevice) {
        gatt?.close()
        gatt = device.connectGatt(context, true, object : BluetoothGattCallback() {
            override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
                val devName = g.device.name ?: "Amazfit GTR 2"
                if (newState == BluetoothProfile.STATE_CONNECTED) {
                    handler.post { onConnectionState(true, devName) }
                    g.discoverServices()
                } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                    handler.post { onConnectionState(false, devName) }
                }
            }

            override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
                if (status != BluetoothGatt.GATT_SUCCESS) return
                val hrService = g.getService(HR_SERVICE_UUID) ?: return
                val hrChar = hrService.getCharacteristic(HR_MEASUREMENT_UUID) ?: return
                g.setCharacteristicNotification(hrChar, true)
                val desc = hrChar.getDescriptor(CCCD_UUID)
                if (desc != null) {
                    @Suppress("DEPRECATION")
                    desc.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
                    @Suppress("DEPRECATION")
                    g.writeDescriptor(desc)
                }
            }

            @Suppress("DEPRECATION")
            override fun onCharacteristicChanged(g: BluetoothGatt, characteristic: BluetoothGattCharacteristic) {
                if (characteristic.uuid == HR_MEASUREMENT_UUID) {
                    parseAndEmitHeartRate(characteristic.value)
                }
            }
        }, BluetoothDevice.TRANSPORT_LE)
    }

    private fun parseAndEmitHeartRate(bytes: ByteArray?) {
        if (bytes == null || bytes.size < 2) return
        val flags = bytes[0].toInt() and 0xFF
        val is16Bit = (flags and 0x01) != 0
        val hasEnergy = (flags and 0x08) != 0
        val hasRR = (flags and 0x10) != 0

        var offset = 1
        val bpm = if (is16Bit && bytes.size >= 3) {
            val v = (bytes[offset].toInt() and 0xFF) or ((bytes[offset + 1].toInt() and 0xFF) shl 8)
            offset += 2
            v
        } else {
            val v = bytes[offset].toInt() and 0xFF
            offset += 1
            v
        }

        if (hasEnergy) offset += 2

        var rrMs = if (bpm > 0) (60_000 / bpm) else 800
        if (hasRR && offset + 1 < bytes.size) {
            val rawRR = (bytes[offset].toInt() and 0xFF) or ((bytes[offset + 1].toInt() and 0xFF) shl 8)
            rrMs = ((rawRR / 1024.0) * 1000.0).toInt()
        }

        if (bpm in 35..220) {
            handler.post { onHeartRate(bpm, rrMs) }
        }
    }

    @SuppressLint("MissingPermission")
    fun disconnect() {
        stopScan()
        gatt?.disconnect()
        gatt?.close()
        gatt = null
    }
}
