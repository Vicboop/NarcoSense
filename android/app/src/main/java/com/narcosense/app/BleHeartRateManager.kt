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
 * NarcoSense — Gestor Bluetooth Universal (BLE + Dispositivos Emparelhados)
 *
 * Funciona com qualquer smartwatch, pulseira desportiva ou sensor Bluetooth (Amazfit,
 * Galaxy Watch, Garmin, Huawei, Xiaomi/Redmi, Fitbit, Polar, Haylou, etc.):
 *  - Lista todos os dispositivos emparelhados e dispositivos BLE próximos sem restringir marcas;
 *  - Se o relógio expuser o serviço padrão Bluetooth SIG Heart Rate (0x180D / 0x2A37),
 *    subscreve frequência cardíaca (BPM) e intervalos RR (VFC/RMSSD) em tempo real;
 *  - Mesmo que o modelo não exponha 0x180D (código proprietário não adaptado), mantém ligação
 *    compatível para envio de alertas/notificações ao pulso + acelerómetro do telemóvel.
 */
class BleHeartRateManager(
    private val context: Context,
    private val onHeartRate: (bpm: Int, rrMs: Int) -> Unit,
    private val onConnectionState: (connected: Boolean, deviceName: String, hasLiveHr: Boolean) -> Unit
) {
    data class DiscoveredWatch(
        val address: String,
        val name: String,
        val device: BluetoothDevice,
        val hasHrAdvertised: Boolean,
        val isBonded: Boolean
    )

    companion object {
        val HR_SERVICE_UUID: UUID = UUID.fromString("0000180d-0000-1000-8000-00805f9b34fb")
        val HR_MEASUREMENT_UUID: UUID = UUID.fromString("00002a37-0000-1000-8000-00805f9b34fb")
        val CCCD_UUID: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
    }

    private val handler = Handler(Looper.getMainLooper())
    private var gatt: BluetoothGatt? = null
    private var scanning = false
    private var activeScanCallback: ScanCallback? = null
    private var connectedDeviceName: String? = null
    private var connectedWithLiveHr: Boolean = false

    private val bluetoothAdapter: BluetoothAdapter?
        get() = (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

    fun isConnected(): Boolean = connectedDeviceName != null

    /**
     * Inicia descoberta universal: devolve imediatamente dispositivos já emparelhados
     * e continua a detetar quaisquer dispositivos BLE próximos durante 15 segundos.
     */
    @SuppressLint("MissingPermission")
    fun startUniversalDiscovery(
        onDeviceDiscovered: (DiscoveredWatch) -> Unit,
        onError: (String) -> Unit
    ) {
        val adapter = bluetoothAdapter ?: run {
            onError("Bluetooth indisponível neste dispositivo.")
            return
        }
        if (!adapter.isEnabled) {
            onError("Ativa o Bluetooth nas definições do telemóvel.")
            return
        }

        stopScan()
        val seenAddresses = linkedSetOf<String>()

        // 1. Devolver todos os dispositivos já emparelhados (qualquer marca de smartwatch/band)
        adapter.bondedDevices?.forEach { dev ->
            val addr = dev.address ?: return@forEach
            val label = dev.name?.takeIf { it.isNotBlank() } ?: "Dispositivo ($addr)"
            if (seenAddresses.add(addr)) {
                handler.post {
                    onDeviceDiscovered(
                        DiscoveredWatch(
                            address = addr,
                            name = label,
                            device = dev,
                            hasHrAdvertised = false,
                            isBonded = true
                        )
                    )
                }
            }
        }

        // 2. Scan BLE aberto para todos os dispositivos próximos (sem filtro restrito ao GTR 2)
        val scanner = adapter.bluetoothLeScanner ?: return
        val callback = object : ScanCallback() {
            @SuppressLint("MissingPermission")
            override fun onScanResult(callbackType: Int, result: ScanResult) {
                val dev = result.device ?: return
                val addr = dev.address ?: return
                val advName = result.scanRecord?.deviceName ?: dev.name
                val hasHr = result.scanRecord?.serviceUuids?.any { it.uuid == HR_SERVICE_UUID } == true

                // Ignorar beacons anónimos sem nome nem serviço cardíaco para manter a lista limpa
                if (advName.isNullOrBlank() && !hasHr) return

                val label = advName?.takeIf { it.isNotBlank() } ?: "Sensor Cardíaco BLE ($addr)"
                if (seenAddresses.add(addr)) {
                    handler.post {
                        onDeviceDiscovered(
                            DiscoveredWatch(
                                address = addr,
                                name = label,
                                device = dev,
                                hasHrAdvertised = hasHr,
                                isBonded = dev.bondState == BluetoothDevice.BOND_BONDED
                            )
                        )
                    }
                }
            }
        }

        activeScanCallback = callback
        scanning = true
        try {
            scanner.startScan(callback)
            handler.postDelayed({ stopScan() }, 15_000L)
        } catch (e: Exception) {
            scanning = false
            onError("Não foi possível iniciar procura BLE: ${e.message ?: "erro"}")
        }
    }

    @SuppressLint("MissingPermission")
    fun stopScan() {
        if (!scanning) return
        scanning = false
        try {
            activeScanCallback?.let { bluetoothAdapter?.bluetoothLeScanner?.stopScan(it) }
        } catch (_: Exception) {
        }
        activeScanCallback = null
    }

    /**
     * Liga a qualquer relógio/dispositivo escolhido pelo utilizador.
     * Tenta ligação BLE GATT para ler FC (0x180D); se o modelo usar protocolo proprietário
     * e não expuser 0x180D, ativa automaticamente o modo compatível (alertas + notificações).
     */
    @SuppressLint("MissingPermission")
    fun connectToDevice(device: BluetoothDevice, fallbackName: String = "Smartwatch") {
        stopScan()
        gatt?.close()
        gatt = null

        val targetName = device.name?.takeIf { it.isNotBlank() } ?: fallbackName
        val isAlreadyBonded = device.bondState == BluetoothDevice.BOND_BONDED
        connectedDeviceName = targetName
        connectedWithLiveHr = false

        try {
            gatt = device.connectGatt(context, true, object : BluetoothGattCallback() {
                override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
                    val devName = g.device.name?.takeIf { it.isNotBlank() } ?: targetName
                    if (newState == BluetoothProfile.STATE_CONNECTED) {
                        connectedDeviceName = devName
                        handler.post { onConnectionState(true, devName, connectedWithLiveHr) }
                        g.discoverServices()
                    } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                        // Se era um relógio já emparelhado mas sem GATT BLE aberto (ex.: BT clássico),
                        // mantém modo compatível de alertas em vez de falhar silenciosamente.
                        if (isAlreadyBonded && !connectedWithLiveHr && status != BluetoothGatt.GATT_SUCCESS) {
                            connectedDeviceName = devName
                            handler.post { onConnectionState(true, devName, false) }
                        } else {
                            connectedDeviceName = null
                            connectedWithLiveHr = false
                            handler.post { onConnectionState(false, devName, false) }
                        }
                    }
                }

                override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
                    val devName = g.device.name?.takeIf { it.isNotBlank() } ?: targetName
                    if (status != BluetoothGatt.GATT_SUCCESS) {
                        handler.post { onConnectionState(true, devName, false) }
                        return
                    }
                    val hrService = g.getService(HR_SERVICE_UUID)
                    val hrChar = hrService?.getCharacteristic(HR_MEASUREMENT_UUID)
                    if (hrChar == null) {
                        // Relógio ligado, mas sem serviço padrão 0x180D -> modo compatível universal
                        connectedWithLiveHr = false
                        handler.post { onConnectionState(true, devName, false) }
                        return
                    }

                    g.setCharacteristicNotification(hrChar, true)
                    val desc = hrChar.getDescriptor(CCCD_UUID)
                    if (desc != null) {
                        @Suppress("DEPRECATION")
                        desc.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
                        @Suppress("DEPRECATION")
                        g.writeDescriptor(desc)
                    }
                    connectedWithLiveHr = true
                    handler.post { onConnectionState(true, devName, true) }
                }

                @Suppress("DEPRECATION")
                override fun onCharacteristicChanged(g: BluetoothGatt, characteristic: BluetoothGattCharacteristic) {
                    if (characteristic.uuid == HR_MEASUREMENT_UUID) {
                        parseAndEmitHeartRate(characteristic.value)
                    }
                }
            }, BluetoothDevice.TRANSPORT_LE)
        } catch (_: Exception) {
            if (isAlreadyBonded) {
                connectedDeviceName = targetName
                connectedWithLiveHr = false
                handler.post { onConnectionState(true, targetName, false) }
            } else {
                connectedDeviceName = null
                handler.post { onConnectionState(false, targetName, false) }
            }
        }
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
        connectedDeviceName = null
        connectedWithLiveHr = false
        handler.post { onConnectionState(false, "Desligado", false) }
    }
}
