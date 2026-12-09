/**
 * NarcoSense — Sensores BLE padrão + Android nativo + simulador
 * ---------------------------------------------------------------------------------------
 * Fontes suportadas por ordem de prioridade:
 * 1. Ponte Android Nativa (window.NarcoAndroid): quando instalada como APK no Android,
 *    lê sensores que exponham Heart Rate Service padrão 0x180D e o acelerómetro nativo.
 * 2. Web Bluetooth API: liga a sensores que exponham Heart Rate Service padrão 0x180D.
 *    O Amazfit GTR 2 usa protocolo próprio e não é assumido como fonte BLE padrão.
 * 3. Acelerómetro real do telemóvel (DeviceMotion API) opcional.
 * 4. Modo Demonstração / Simulador Fisiológico para a apresentação em sala de aula.
 */
window.NarcoSensors = (function () {
  const HR_SERVICE_UUID = 0x180d;
  const HR_MEASUREMENT_UUID = 0x2a37;

  let mode = "demo"; // "demo" | "ble" | "native_ble"
  let activeScenario = "awake"; // "awake" | "study" | "drowsy" | "attack" | "manual"
  let usePhoneMotion = false;
  let livePhoneMovement = null;

  let currentSample = { hr: 74, hrv: 48, movement: 62 };
  let bleDevice = null;
  let rrBuffer = [];
  let lastRR = -Infinity;
  let lastMotion = -Infinity;
  let onStatusChange = () => {};

  const scenarios = {
    awake:  { hr: 76, hrv: 44, movement: 64 },
    study:  { hr: 73, hrv: 47, movement: 6 },   // Imóvel mas FC normal -> Anti-Falso Positivo!
    drowsy: { hr: 59, hrv: 68, movement: 5 },   // Queda gradual de FC + predomínio parassimpático + imobilidade
    attack: { hr: 52, hrv: 82, movement: 1 }    // Crise acentuada -> disparo rápido
  };

  function hasNativeAndroid() {
    return typeof window.NarcoAndroid !== "undefined" && window.NarcoAndroid !== null;
  }

  // Called by Kotlin Android bridge when a real BLE Heart Rate / RR packet arrives
  window.onNativeBleHeartRate = function (bpm, rrMs) {
    mode = "native_ble";
    currentSample.hr = bpm;
    if (Array.isArray(rrMs)) {
      rrMs.forEach(updateRmssdFromRR);
    }
  };

  // Called by Kotlin Android bridge with real movement intensity (0-100)
  window.onNativeMovement = function (movPct) {
    lastMotion = performance.now();
    livePhoneMovement = Math.max(0, Math.min(100, Math.round(movPct)));
  };

  window.onNativeBleStatus = function (connected, deviceName, hasLiveHr) {
    rrBuffer = [];
    lastRR = -Infinity;
    if (connected) {
      mode = hasLiveHr ? "native_ble" : "demo";
      onStatusChange("ble", deviceName || "Smartwatch", Boolean(hasLiveHr));
    } else {
      mode = "demo";
      onStatusChange("disconnected", deviceName || "Modo Demo", false);
    }
  };

  function updateRmssdFromRR(rrMs) {
    if (rrMs < 250 || rrMs > 2500) return;
    if (performance.now() - lastRR > 10000) rrBuffer = [];
    lastRR = performance.now();
    rrBuffer.push(rrMs);
    if (rrBuffer.length > 15) rrBuffer.shift();
    if (rrBuffer.length >= 3) {
      let sumSq = 0;
      for (let i = 1; i < rrBuffer.length; i++) {
        const diff = rrBuffer[i] - rrBuffer[i - 1];
        sumSq += diff * diff;
      }
      const rmssd = Math.sqrt(sumSq / (rrBuffer.length - 1));
      currentSample.hrv = Math.round(rmssd);
    }
  }

  /**
   * Parse Bluetooth GATT Heart Rate Measurement characteristic (0x2A37)
   * Standard SIG specification: Byte 0 flags (bit 0: 16-bit HR, bit 4: RR intervals present)
   */
  function parseHeartRateValue(dataView) {
    const flags = dataView.getUint8(0);
    const is16Bit = (flags & 0x01) !== 0;
    const hasEnergy = (flags & 0x08) !== 0;
    const hasRR = (flags & 0x10) !== 0;

    let offset = 1;
    let bpm;
    if (is16Bit) {
      bpm = dataView.getUint16(offset, true);
      offset += 2;
    } else {
      bpm = dataView.getUint8(offset);
      offset += 1;
    }
    if (hasEnergy) offset += 2;

    if (hasRR) {
      while (offset + 1 < dataView.byteLength) {
        const rawRR = dataView.getUint16(offset, true);
        // Resolution is 1/1024 seconds -> convert to milliseconds
        const rrMs = (rawRR / 1024) * 1000;
        updateRmssdFromRR(rrMs);
        offset += 2;
      }

    }
    return bpm;
  }

  async function connectBleWatch() {
    // Path A: Native Android APK Universal Bluetooth Device Picker
    if (hasNativeAndroid() && typeof window.NarcoAndroid.connectBleWatch === "function") {
      window.NarcoAndroid.connectBleWatch();
      return { ok: true, via: "android_native" };
    }

    // Path B: Web Bluetooth API — escolhe um sensor BLE padrão compatível.
    if (!navigator.bluetooth) {
      return {
        ok: false,
        error: "Web Bluetooth não disponível neste navegador (usa Chrome no Android/Windows ou a app APK Android)."
      };
    }

    try {
      rrBuffer = [];
      lastRR = -Infinity;
      bleDevice = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [HR_SERVICE_UUID, 0x180f]
      });

      const watchName = bleDevice.name || "Smartwatch Bluetooth";

      bleDevice.addEventListener("gattserverdisconnected", () => {
        mode = "demo";
        onStatusChange("demo", "Desligado", false);
      });

      const server = await bleDevice.gatt.connect();
      let hasLiveHr = false;

      try {
        const service = await server.getPrimaryService(HR_SERVICE_UUID);
        const char = await service.getCharacteristic(HR_MEASUREMENT_UUID);
        await char.startNotifications();
        char.addEventListener("characteristicvaluechanged", (e) => {
          const bpm = parseHeartRateValue(e.target.value);
          currentSample.hr = bpm;
        });
        mode = "ble";
        hasLiveHr = true;
      } catch {
        // GATT ligado, mas sem perfil padrão de FC -> não há leitura cardíaca real.
        mode = "demo";
        hasLiveHr = false;
      }

      onStatusChange("ble", watchName, hasLiveHr);
      return { ok: true, via: "web_bluetooth", name: watchName, hasLiveHr };
    } catch (err) {
      return { ok: false, error: err.message || "Ligação cancelada." };
    }
  }

  async function togglePhoneAccelerometer() {
    if (usePhoneMotion) {
      usePhoneMotion = false;
      livePhoneMovement = null;
      return false;
    }

    // iOS 13+ requires explicit permission on user gesture
    if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      try {
        const perm = await DeviceMotionEvent.requestPermission();
        if (perm !== "granted") return false;
      } catch {
        return false;
      }
    }

    usePhoneMotion = true;
    window.addEventListener("devicemotion", handleDeviceMotion);
    return true;
  }

  function handleDeviceMotion(event) {
    if (!usePhoneMotion) return;
    const acc = event.accelerationIncludingGravity || event.acceleration;
    if (!acc) return;
    const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
    // Subtract Earth gravity (~9.81 m/s^2) and scale motion delta to 0-100%
    const dynamicAcc = Math.abs(mag - 9.81);
    const pct = Math.min(100, Math.round(dynamicAcc * 28));
    livePhoneMovement = livePhoneMovement === null ? pct : Math.round(livePhoneMovement * 0.6 + pct * 0.4);
  }

  function setScenario(name) {
    if (!scenarios[name]) return;
    activeScenario = name;
    mode = mode === "demo" ? "demo" : mode;
  }

  function setManualValues(partial) {
    activeScenario = "manual";
    currentSample = { ...currentSample, ...partial };
  }

  /**
   * Called every 1 second by app loop to retrieve the freshest sensor reading.
   */
  function nextSample() {
    if (mode === "demo" && activeScenario !== "manual") {
      const target = scenarios[activeScenario];
      // Smooth physiological drift + small realistic jitter
      const jitter = (amp) => (Math.random() - 0.5) * amp;
      const rate = activeScenario === "attack" ? 0.35 : 0.22;
      currentSample.hr += (target.hr - currentSample.hr) * rate + jitter(1.6);
      currentSample.hrv += (target.hrv - currentSample.hrv) * rate + jitter(2.2);
      currentSample.movement += (target.movement - currentSample.movement) * rate + jitter(3.0);
    }

    const mov = (usePhoneMotion || mode === "native_ble") && livePhoneMovement !== null
      ? livePhoneMovement
      : currentSample.movement;

    return {
      hr: Math.round(Math.max(44, Math.min(130, currentSample.hr))),
      hrv: mode !== 'demo' && (rrBuffer.length < 3 || performance.now() - lastRR > 10000) ? null : Math.round(currentSample.hrv),
      movement: mode === 'native_ble' && performance.now() - lastMotion > 4000 ? null : Math.round(Math.max(0, Math.min(100, mov))),
      source: mode
    };
  }

  return {
    connectBleWatch,
    togglePhoneAccelerometer,
    setScenario,
    setManualValues,
    nextSample,
    hasNativeAndroid,
    getMode: () => mode,
    getScenario: () => activeScenario,
    onStatus: (cb) => { onStatusChange = cb; }
  };
})();
