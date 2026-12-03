/**
 * NarcoSense — Controlador Principal da Interface
 * Liga os módulos (i18n, engine, sensors, alerts, reactionLab), atualiza o mostrador
 * circular Amazfit GTR 2 e desenha o gráfico de telemetria em tempo real.
 */
(function () {
  const APP_VERSION = "1.0.0";
  let isMonitoring = true;
  let tickInterval = null;
  let toastTimer = null;

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  function downloadCsv(filename, csvContent) {
    if (!csvContent) {
      showToast(window.NarcoI18n.t("toastNoCsv"));
      return;
    }
    if (window.NarcoAndroid && typeof window.NarcoAndroid.exportCsvFile === "function") {
      window.NarcoAndroid.exportCsvFile(filename, csvContent);
      showToast(`CSV guardado: ${filename}`);
      return;
    }
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`CSV exportado: ${filename}`);
  }

  // =========================================================================
  // Navigation Tabs
  // =========================================================================
  function initTabs() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-tab");
        document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-panel").forEach((p) => {
          p.classList.toggle("active", p.id === `tab-${target}`);
        });
        if (target === "monitor") drawTelemetryChart();
        if (target === "history") renderAlertHistory();
        if (target === "lab") renderLabTable();
      });
    });
  }

  // =========================================================================
  // Live Amazfit GTR 2 Circular Watch & Telemetry Chart Rendering
  // =========================================================================
  function updateWatchAndMetrics(res) {
    // Watch clock
    const nowStr = new Date().toLocaleTimeString("pt-PT", { hour12: false });
    $("watch-clock").textContent = nowStr;

    // Watch center risk + ring progress
    $("watch-risk-value").textContent = `${res.risk}%`;
    $("watch-hr").textContent = String(res.hr);
    $("watch-hrv").textContent = String(res.hrv);
    $("watch-mov").textContent = `${res.movement}%`;

    const circumference = 753.98;
    const offset = circumference * (1 - res.risk / 100);
    const ring = $("watch-ring-progress");
    ring.style.strokeDashoffset = offset.toFixed(1);

    let ringColor = "#10b981";
    let stateKey = "stateAlert";
    let riskNoteKey = "riskLow";
    if (window.NarcoAlerts.isActive() || res.risk >= res.alertThreshold) {
      ringColor = "#ef4444";
      stateKey = "stateCritical";
      riskNoteKey = "riskHigh";
    } else if (res.risk >= 45) {
      ringColor = "#f59e0b";
      stateKey = "stateRisk";
      riskNoteKey = "riskMed";
    } else if (res.risk >= 28) {
      ringColor = "#0ea5b7";
      stateKey = "stateWatch";
      riskNoteKey = "riskLow";
    }

    ring.style.stroke = ringColor;
    const stateLbl = $("watch-state-label");
    stateLbl.textContent = window.NarcoI18n.t(stateKey);
    stateLbl.style.color = ringColor;

    // Telemetry strip
    $("metric-hr").innerHTML = `${res.hr} <span style="font-size:0.75rem;color:var(--text-muted)">bpm</span>`;
    const sign = res.hrDeltaPct > 0 ? "+" : "";
    $("metric-hr-delta").textContent = `${sign}${res.hrDeltaPct}% vs base`;

    $("metric-hrv").innerHTML = `${res.hrv} <span style="font-size:0.75rem;color:var(--text-muted)">ms</span>`;
    $("metric-hrv-note").textContent =
      res.hrv > res.baselineHrv * 1.18
        ? window.NarcoI18n.t("hrvParaShift")
        : window.NarcoI18n.t("hrvAutonomic");

    $("metric-mov").textContent = `${res.movement}%`;
    $("metric-immobile").textContent = `Imóvel: ${res.immobileSeconds}s`;

    $("metric-risk").textContent = `${res.risk}%`;
    $("metric-risk").style.color = ringColor;
    $("metric-risk-note").textContent = window.NarcoI18n.t(riskNoteKey);

    // Baseline summary & badge
    const pt = window.NarcoI18n.getLang() === "pt";
    $("baseline-summary").textContent = pt
      ? `Linha de base: ${res.baselineHr} BPM · VFC ${res.baselineHrv} ms · Limiar alerta: ${res.alertThreshold}%`
      : `Baseline: ${res.baselineHr} BPM · HRV ${res.baselineHrv} ms · Alert threshold: ${res.alertThreshold}%`;

    const calBadge = $("calibration-badge");
    if (res.isCalibrating) {
      calBadge.textContent = `${window.NarcoI18n.t("badgeCalibrating")} (${res.calRemainingSec}s)`;
      calBadge.className = "badge badge-warn";
    } else if (isMonitoring) {
      calBadge.textContent = window.NarcoI18n.t("badgeActive");
      calBadge.className = "badge badge-ok";
    } else {
      calBadge.textContent = window.NarcoI18n.t("badgeReady");
      calBadge.className = "badge badge-info";
    }

    if (res.calibrationFinished) {
      $("btn-calibrate").textContent = window.NarcoI18n.t("btnCalibrate");
      showToast(window.NarcoI18n.t("toastCalDone"));
    }

    // Anti-false-positive live explanation
    const decEl = $("engine-decision-text");
    if (res.decisionCode === "quiet_study_guard") {
      decEl.textContent = window.NarcoI18n.t("antiFpQuietStudy");
    } else if (res.decisionCode === "building") {
      decEl.textContent = window.NarcoI18n.t("antiFpBuilding");
    } else if (res.decisionCode === "triggered") {
      decEl.textContent = window.NarcoI18n.t("antiFpTriggered");
    } else {
      decEl.textContent = window.NarcoI18n.t("antiFpDefault");
    }

    // Sync sliders visually when running automated scenario
    if (window.NarcoSensors.getScenario() !== "manual") {
      $("slider-hr").value = res.hr;
      $("slider-hr-val").textContent = `${res.hr} bpm`;
      $("slider-hrv").value = res.hrv;
      $("slider-hrv-val").textContent = `${res.hrv} ms`;
      $("slider-mov").value = res.movement;
      $("slider-mov-val").textContent = `${res.movement}%`;
    }

    // Trigger escalating alert overlay if multi-sensor criteria confirmed
    if (res.shouldTriggerAlert && !window.NarcoAlerts.isActive()) {
      window.NarcoAlerts.startEscalatingAlert(res.risk, "Multi-sensor (FC + VFC + Imobilidade)");
    }

    drawTelemetryChart();
  }

  function drawTelemetryChart() {
    const canvas = $("telemetry-canvas");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const padL = 28, padR = 8, padT = 12, padB = 18;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    ctx.clearRect(0, 0, W, H);

    // Subtle horizontal guide lines (0, 50, 100)
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = "#64748b";
    [0, 50, 100].forEach((val) => {
      const y = padT + plotH * (1 - val / 100);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText(String(val), 4, y + 3);
    });

    // Alert threshold dashed line
    const st = window.NarcoEngine.getState();
    const threshY = padT + plotH * (1 - st.alertThreshold / 100);
    ctx.save();
    ctx.strokeStyle = "rgba(239, 68, 68, 0.45)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, threshY);
    ctx.lineTo(W - padR, threshY);
    ctx.stroke();
    ctx.restore();

    const data = window.NarcoEngine.getHistory();
    if (data.length < 2) return;

    function drawSeries(getter, color, width = 2) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      data.forEach((pt, idx) => {
        const x = padL + (idx / Math.max(1, data.length - 1)) * plotW;
        const norm = Math.max(0, Math.min(100, getter(pt)));
        const y = padT + plotH * (1 - norm / 100);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // Scale HR 40..120 bpm to 0..100 for clean visual comparison alongside Movement & Risk
    drawSeries((p) => ((p.hr - 40) / 80) * 100, "#0ea5b7", 2);
    drawSeries((p) => p.movement, "#10b981", 1.8);
    drawSeries((p) => p.risk, "#ef4444", 2.4);
  }

  // =========================================================================
  // Tables: History & Reaction Lab
  // =========================================================================
  function renderAlertHistory() {
    const list = window.NarcoAlerts.getHistory();
    const st = window.NarcoEngine.getState();

    $("hist-stat-total").textContent = String(list.length);
    $("hist-stat-fp").textContent = String(st.falseAlarmsCount);
    $("hist-stat-thresh").textContent = `${st.alertThreshold}%`;

    const awakeRuns = list.filter((x) => x.outcome === "awake" && x.reactionMs > 0);
    if (awakeRuns.length) {
      const avg = Math.round(awakeRuns.reduce((s, x) => s + x.reactionMs, 0) / awakeRuns.length);
      $("hist-stat-rt").textContent = `${(avg / 1000).toFixed(1)}s`;
    } else {
      $("hist-stat-rt").textContent = "--";
    }

    const tbody = $("alerts-history-tbody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${window.NarcoI18n.t("emptyHistory")}</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((r) => {
        const badgeCls =
          r.outcome === "awake" ? "badge-ok" :
          r.outcome === "false_alarm" ? "badge-warn" : "badge-crit";
        const outTxt =
          r.outcome === "awake" ? window.NarcoI18n.t("outcomeAwake") :
          r.outcome === "false_alarm" ? window.NarcoI18n.t("outcomeFalse") :
          window.NarcoI18n.t("outcomeEmergency");
        return `
          <tr>
            <td class="mono">${r.timestamp}</td>
            <td class="mono">${r.peakRisk}%</td>
            <td class="mono">N${r.maxLevel}</td>
            <td>${r.stimuli}</td>
            <td class="mono">${(r.reactionMs / 1000).toFixed(2)} s</td>
            <td><span class="badge ${badgeCls}">${outTxt}</span></td>
          </tr>
        `;
      })
      .join("");
  }

  function renderLabTable() {
    const sessions = window.NarcoReactionLab.getSessions();
    const tbody = $("lab-results-tbody");
    if (!sessions.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">${window.NarcoI18n.t("emptyLab")}</td></tr>`;
      return;
    }

    const condNames = {
      controlo: window.NarcoI18n.t("condControl"),
      vibracao: window.NarcoI18n.t("condVib"),
      som: window.NarcoI18n.t("condSound"),
      visual: window.NarcoI18n.t("condVisual"),
      todos: window.NarcoI18n.t("condAll")
    };

    tbody.innerHTML = sessions
      .map((s) => `
        <tr>
          <td class="mono">${s.participant}</td>
          <td>${condNames[s.condition] || s.condition}</td>
          <td class="mono">${s.meanRtMs} ms</td>
          <td class="mono">${s.accuracyPct}%</td>
          <td class="mono">${s.kssPre} → ${s.kssPost}</td>
        </tr>
      `)
      .join("");
  }

  // =========================================================================
  // Wire All Controls & Events
  // =========================================================================
  function bindEvents() {
    // Language toggle
    $("btn-lang-pt").addEventListener("click", () => {
      window.NarcoI18n.setLang("pt");
      renderAlertHistory();
      renderLabTable();
    });
    $("btn-lang-en").addEventListener("click", () => {
      window.NarcoI18n.setLang("en");
      renderAlertHistory();
      renderLabTable();
    });

    // Disclaimer modal
    const discModal = $("disclaimer-modal");
    if (!localStorage.getItem("narcosense_disclaimer_ack")) {
      discModal.classList.add("open");
    }
    $("btn-accept-disclaimer").addEventListener("click", () => {
      localStorage.setItem("narcosense_disclaimer_ack", "1");
      discModal.classList.remove("open");
    });
    $("btn-open-disclaimer").addEventListener("click", () => discModal.classList.add("open"));
    $("btn-show-team").addEventListener("click", () => discModal.classList.add("open"));

    // Monitoring start / pause (also starts Android 24h Foreground Service if installed as APK)
    $("btn-toggle-monitor").addEventListener("click", () => {
      isMonitoring = !isMonitoring;
      $("btn-toggle-monitor").textContent = isMonitoring
        ? window.NarcoI18n.t("btnStopMonitor")
        : window.NarcoI18n.t("btnStartMonitor");
      if (window.NarcoAndroid && typeof window.NarcoAndroid.setBackgroundMonitoring === "function") {
        window.NarcoAndroid.setBackgroundMonitoring(isMonitoring);
      }
      showToast(isMonitoring ? "Monitorização contínua ativa" : "Monitorização em pausa");
    });
    $("btn-toggle-monitor").textContent = window.NarcoI18n.t("btnStopMonitor");

    // Connect any Bluetooth Smartwatch (Universal BLE / Android Picker)
    $("btn-connect-ble").addEventListener("click", async () => {
      const res = await window.NarcoSensors.connectBleWatch();
      if (res.ok) {
        if (res.via === "android_native") {
          return; // Native Android picker handles live toast feedback
        }
        const pt = window.NarcoI18n.getLang() === "pt";
        if (res.hasLiveHr) {
          showToast(pt ? `Ligado a ${res.name} (FC BLE em tempo real)` : `Connected to ${res.name} (Live BLE HR)`);
        } else {
          showToast(
            pt
              ? `Ligado a ${res.name} (modo compatível: alertas + simulador)`
              : `Connected to ${res.name} (compatibility mode: alerts + simulator)`
          );
        }
      } else {
        showToast(res.error);
      }
    });

    window.NarcoSensors.onStatus((status, label, hasLiveHr) => {
      const chip = $("connection-chip");
      const lbl = $("connection-label");
      const cap = $("watch-source-caption");
      const pt = window.NarcoI18n.getLang() === "pt";
      if (status === "ble") {
        const watchName = label || window.NarcoI18n.t("statusBle");
        chip.className = "status-chip connected";
        lbl.textContent = watchName;
        cap.textContent = hasLiveHr
          ? (pt ? `Ligado a ${watchName} · FC Bluetooth BLE em tempo real` : `Connected to ${watchName} · Live Bluetooth BLE HR`)
          : (pt ? `Ligado a ${watchName} · Modo compatível (alertas no pulso)` : `Connected to ${watchName} · Compatibility mode (wrist alerts)`);
      } else {
        chip.className = "status-chip simulating";
        lbl.textContent = window.NarcoI18n.t("statusDemo");
        cap.textContent = window.NarcoI18n.t("watchCaptionDemo");
      }
    });

    // Baseline Calibration
    $("btn-calibrate").addEventListener("click", () => {
      window.NarcoEngine.startCalibration(10);
      $("btn-calibrate").textContent = window.NarcoI18n.t("btnCalibrating");
      showToast("Calibração iniciada (10s em vigília calma)...");
    });

    // Immediate Test Alert
    $("btn-trigger-test-alert").addEventListener("click", () => {
      window.NarcoAlerts.startEscalatingAlert(82, "Teste Manual");
    });

    // Manual SOS
    $("btn-manual-sos").addEventListener("click", () => {
      const msg = window.NarcoAlerts.dispatchEmergencyContact(true);
      showToast(msg || "Contacto de emergência acionado");
    });

    // Classroom Demo Scenarios
    document.querySelectorAll(".scenario-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scen = btn.getAttribute("data-scenario");
        window.NarcoSensors.setScenario(scen);
        document.querySelectorAll(".scenario-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (scen === "awake" || scen === "study") {
          window.NarcoEngine.resetStreak();
        }
      });
    });

    // Manual Sliders
    ["hr", "hrv", "mov"].forEach((key) => {
      const slider = $(`slider-${key}`);
      slider.addEventListener("input", () => {
        const val = Number(slider.value);
        const mapKey = key === "mov" ? "movement" : key;
        window.NarcoSensors.setManualValues({ [mapKey]: val });
        $(`slider-${key}-val`).textContent =
          key === "hr" ? `${val} bpm` : key === "hrv" ? `${val} ms` : `${val}%`;
        document.querySelectorAll(".scenario-btn").forEach((b) => b.classList.remove("active"));
      });
    });

    // Real phone accelerometer toggle
    $("btn-use-phone-motion").addEventListener("click", async () => {
      const on = await window.NarcoSensors.togglePhoneAccelerometer();
      $("btn-use-phone-motion").textContent = on
        ? window.NarcoI18n.t("btnPhoneMotionOn")
        : window.NarcoI18n.t("btnPhoneMotion");
      showToast(on ? "Acelerómetro real ativado!" : "Acelerómetro real desativado");
    });

    // Alert Overlay actions
    $("btn-false-alarm").addEventListener("click", () => {
      window.NarcoEngine.recordFalseAlarm();
      window.NarcoAlerts.resolveAlert("false_alarm");
      showToast("Falso alarme registado — limiar adaptado (+3%)!");
    });
    $("btn-alert-sos-now").addEventListener("click", () => {
      window.NarcoAlerts.dispatchEmergencyContact(false);
    });
    window.NarcoAlerts.onResolved((entry) => {
      if (entry.outcome === "awake") {
        window.NarcoEngine.resetStreak();
        window.NarcoSensors.setScenario("awake");
        document.querySelectorAll(".scenario-btn").forEach((b) => {
          b.classList.toggle("active", b.getAttribute("data-scenario") === "awake");
        });
        showToast(`Desafio tátil concluído em ${(entry.reactionMs / 1000).toFixed(2)}s!`);
      }
      renderAlertHistory();
    });

    // Reaction Lab events
    $("btn-start-lab").addEventListener("click", () => {
      if (window.NarcoReactionLab.isRunning()) {
        window.NarcoReactionLab.cancelSession();
        return;
      }
      window.NarcoReactionLab.startSession({
        participant: $("lab-participant").value.trim() || "P01",
        sleepHours: Number($("lab-sleep").value) || 7.5,
        caffeine: $("lab-caffeine").value,
        kssPre: Number($("lab-kss-pre").value) || 3,
        condition: $("lab-condition").value,
        mode: $("lab-mode").value,
        totalTrials: Number($("lab-trials").value) || 5
      });
    });

    const arena = $("reaction-arena");
    arena.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      window.NarcoReactionLab.handleArenaTap();
    });
    arena.addEventListener("keydown", (e) => {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        window.NarcoReactionLab.handleArenaTap();
      }
    });

    $("btn-save-lab-session").addEventListener("click", () => {
      const saved = window.NarcoReactionLab.savePendingSession($("lab-kss-post").value);
      if (saved) showToast(window.NarcoI18n.t("toastSaved"));
    });

    $("btn-export-lab-csv").addEventListener("click", () => {
      downloadCsv("narcosense_testes_reacao.csv", window.NarcoReactionLab.exportCsv());
    });

    window.NarcoReactionLab.onUpdated(() => renderLabTable());

    // History CSV & Clear
    $("btn-export-alerts-csv").addEventListener("click", () => {
      downloadCsv("narcosense_alertas_historico.csv", window.NarcoAlerts.exportHistoryCsv());
    });
    $("btn-clear-history").addEventListener("click", () => {
      window.NarcoAlerts.clearHistory();
      renderAlertHistory();
      showToast("Histórico limpo.");
    });

    // Settings Controls
    const s = window.NarcoAlerts.getSettings();
    $("chk-stim-vib").checked = s.vib;
    $("chk-stim-sound").checked = s.sound;
    $("chk-stim-visual").checked = s.visual;
    $("sel-intensity").value = s.intensity;
    $("emerg-name").value = s.emergName;
    $("emerg-phone").value = s.emergPhone;
    $("emerg-msg").value = s.emergMsg;
    $("chk-emerg-safe").checked = s.emergSafeMode;

    const persistStim = () => {
      window.NarcoAlerts.saveSettings({
        vib: $("chk-stim-vib").checked,
        sound: $("chk-stim-sound").checked,
        visual: $("chk-stim-visual").checked,
        intensity: $("sel-intensity").value
      });
    };
    $("chk-stim-vib").addEventListener("change", persistStim);
    $("chk-stim-sound").addEventListener("change", persistStim);
    $("chk-stim-visual").addEventListener("change", persistStim);
    $("sel-intensity").addEventListener("change", persistStim);

    $("btn-test-vib").addEventListener("click", () => { window.NarcoAlerts.fireStimulusCue("vibracao"); showToast("Teste: Vibração"); });
    $("btn-test-sound").addEventListener("click", () => { window.NarcoAlerts.fireStimulusCue("som"); showToast("Teste: Som"); });
    $("btn-test-visual").addEventListener("click", () => { window.NarcoAlerts.fireStimulusCue("visual"); showToast("Teste: Visual"); });
    $("btn-test-all").addEventListener("click", () => { window.NarcoAlerts.fireStimulusCue("todos"); showToast("Teste: Todos em conjunto"); });

    $("btn-save-emerg").addEventListener("click", () => {
      window.NarcoAlerts.saveSettings({
        emergName: $("emerg-name").value.trim() || "Contacto de Confiança",
        emergPhone: $("emerg-phone").value.trim(),
        emergMsg: $("emerg-msg").value.trim(),
        emergSafeMode: $("chk-emerg-safe").checked
      });
      showToast(window.NarcoI18n.t("toastSaved"));
    });

    $("chk-emerg-safe").addEventListener("change", () => {
      window.NarcoAlerts.saveSettings({ emergSafeMode: $("chk-emerg-safe").checked });
    });

    $("btn-check-update").addEventListener("click", () => {
      if (window.NarcoAndroid && typeof window.NarcoAndroid.checkForUpdates === "function") {
        window.NarcoAndroid.checkForUpdates();
        showToast("A verificar nova versão no GitHub Releases...");
      } else {
        showToast(`NarcoSense v${APP_VERSION} — versão mais recente ativa.`);
      }
    });
  }

  // =========================================================================
  // Startup
  // =========================================================================
  function init() {
    window.NarcoI18n.setLang(window.NarcoI18n.getLang());
    initTabs();
    bindEvents();
    renderAlertHistory();
    renderLabTable();

    // Register offline Service Worker (when served via HTTP/HTTPS)
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    // Main 1 Hz physiological monitoring loop
    const tick = () => {
      if (!isMonitoring) return;
      const raw = window.NarcoSensors.nextSample();
      const result = window.NarcoEngine.processSample(raw);
      updateWatchAndMetrics(result);
    };
    tick();
    tickInterval = setInterval(tick, 1000);
    window.addEventListener("resize", drawTelemetryChart);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
