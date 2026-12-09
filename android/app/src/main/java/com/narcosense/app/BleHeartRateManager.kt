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
 * NarcoSense — Gestor BLE para Garmin HR Broadcast, cintas e outros sensores que expõem
 * o perfil padrão Bluetooth SIG de frequência cardíaca.
 *
 *  - Lista relógios emparelhados e dispositivos BLE próximos sem restringir marcas;
 *  - Se o relógio expuser o serviço padrão Bluetooth SIG Heart Rate (0x180D / 0x2A37),
 *    subscreve frequência cardíaca (BPM) e intervalos RR (VFC/RMSSD) em tempo real;
 *  - Emparelhar um relógio não significa que exponha este serviço. Sem 0x180D, a app reporta
 *    explicitamente que não há FC BLE; não finge que a ligação está a fornecer dados.
 */
class BleHeartRateManager(
    private val context: Context,
    private val onHeartRate: (bpm: Int, rrMs: List<Int>) -> Unit,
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
        val seenDevices = linkedMapOf<String, DiscoveredWatch>()

        // 1. Devolver todos os dispositivos já emparelhados (qualquer marca de smartwatch/band)
        adapter.bondedDevices?.forEach { dev ->
            val addr = dev.address ?: return@forEach
            val label = dev.name?.takeIf { it.isNotBlank() } ?: "Dispositivo ($addr)"
            if (addr !in seenDevices) {
                val watch = DiscoveredWatch(
                    address = addr,
                    name = label,
                    device = dev,
                    hasHrAdvertised = false,
                    isBonded = true
                )
                seenDevices[addr] = watch
                handler.post {
                    onDeviceDiscovered(watch)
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
                val watch = DiscoveredWatch(
                    address = addr,
                    name = label,
                    device = dev,
                    hasHrAdvertised = hasHr,
                    isBonded = dev.bondState == BluetoothDevice.BOND_BONDED
                )
                val existing = seenDevices[addr]
                if (existing == null || (hasHr && !existing.hasHrAdvertised)) {
                    seenDevices[addr] = watch
                    handler.post {
                        onDeviceDiscovered(watch)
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
     * Liga ao dispositivo escolhido e só declara leitura real depois de subscrever 0x2A37.
     */
    @SuppressLint("MissingPermission")
    fun connectToDevice(device: BluetoothDevice, fallbackName: String = "Smartwatch") {
        stopScan()
        gatt?.close()
        gatt = null

        val targetName = device.name?.takeIf { it.isNotBlank() } ?: fallbackName
        connectedDeviceName = targetName
        connectedWithLiveHr = false

        try {
            gatt = device.connectGatt(context, false, object : BluetoothGattCallback() {
                override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
                    if (g !== gatt) {
                        g.close()
                        return
                    }
                    val devName = g.device.name?.takeIf { it.isNotBlank() } ?: targetName
                    if (newState == BluetoothProfile.STATE_CONNECTED) {
                        if (status == BluetoothGatt.GATT_SUCCESS && g.discoverServices()) {
                            connectedDeviceName = devName
                        } else {
                            connectedDeviceName = null
                            connectedWithLiveHr = false
                            g.disconnect()
                            g.close()
                            handler.post { onConnectionState(false, "$devName (falha ao descobrir serviços)", false) }
                        }
                    } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                        connectedDeviceName = null
                        connectedWithLiveHr = false
                        g.close()
                        val detail = if (status == BluetoothGatt.GATT_SUCCESS) devName else "$devName (GATT $status)"
                        handler.post { onConnectionState(false, detail, false) }
                    }
                }

                override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
                    if (g !== gatt) return
                    val devName = g.device.name?.takeIf { it.isNotBlank() } ?: targetName
                    if (status != BluetoothGatt.GATT_SUCCESS) {
                        connectedWithLiveHr = false
                        handler.post { onConnectionState(true, "$devName (serviços indisponíveis)", false) }
                        return
                    }
                    val hrService = g.getService(HR_SERVICE_UUID)
                    val hrChar = hrService?.getCharacteristic(HR_MEASUREMENT_UUID)
                    if (hrChar == null) {
                        // Ligação GATT possível, mas este relógio não expõe o perfil padrão de FC.
                        connectedWithLiveHr = false
                        handler.post { onConnectionState(true, "$devName (sem serviço BLE de FC)", false) }
                        return
                    }

                    if (!hrChar.properties.let {
                            (it and BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0 ||
                                (it and BluetoothGattCharacteristic.PROPERTY_INDICATE) != 0
                        } || !g.setCharacteristicNotification(hrChar, true)) {
                        connectedWithLiveHr = false
                        handler.post { onConnectionState(true, "$devName (FC BLE sem notificações)", false) }
                        return
                    }
                    val desc = hrChar.getDescriptor(CCCD_UUID)
                    if (desc == null) {
                        connectedWithLiveHr = false
                        handler.post { onConnectionState(true, "$devName (sem descritor BLE de FC)", false) }
                        return
                    }
                    @Suppress("DEPRECATION")
                    desc.value = if ((hrChar.properties and BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0) {
                        BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
                    } else {
                        BluetoothGattDescriptor.ENABLE_INDICATION_VALUE
                    }
                    @Suppress("DEPRECATION")
                    if (!g.writeDescriptor(desc)) {
                        connectedWithLiveHr = false
                        handler.post { onConnectionState(true, "$devName (não foi possível ativar FC BLE)", false) }
                    }
                }

                override fun onDescriptorWrite(
                    g: BluetoothGatt,
                    descriptor: BluetoothGattDescriptor,
                    status: Int
                ) {
                    if (g !== gatt || descriptor.uuid != CCCD_UUID) return
                    val devName = g.device.name?.takeIf { it.isNotBlank() } ?: targetName
                    connectedWithLiveHr = status == BluetoothGatt.GATT_SUCCESS
                    val label = if (connectedWithLiveHr) devName else "$devName (falha ao ativar notificações FC)"
                    handler.post { onConnectionState(true, label, connectedWithLiveHr) }
                }

                // Android 13+ delivers notifications through the value-bearing overload.
                // Keep the deprecated overload for Android 12 and older.
                override fun onCharacteristicChanged(
                    g: BluetoothGatt,
                    characteristic: BluetoothGattCharacteristic,
                    value: ByteArray
                ) {
                    if (g === gatt && characteristic.uuid == HR_MEASUREMENT_UUID) {
                        parseAndEmitHeartRate(value)
                    }
                }

                @Suppress("DEPRECATION")
                override fun onCharacteristicChanged(g: BluetoothGatt, characteristic: BluetoothGattCharacteristic) {
                    if (g === gatt && characteristic.uuid == HR_MEASUREMENT_UUID) {
                        parseAndEmitHeartRate(characteristic.value)
                    }
                }
            }, BluetoothDevice.TRANSPORT_LE)
        } catch (_: Exception) {
            connectedDeviceName = null
            connectedWithLiveHr = false
            gatt?.close()
            gatt = null
            handler.post { onConnectionState(false, "$targetName (falha na ligação BLE)", false) }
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

        val rrMs = mutableListOf<Int>()
        while (hasRR && offset + 1 < bytes.size) {
            val rawRR = (bytes[offset].toInt() and 0xFF) or ((bytes[offset + 1].toInt() and 0xFF) shl 8)
            rrMs.add(((rawRR / 1024.0) * 1000.0).toInt())
            offset += 2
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
