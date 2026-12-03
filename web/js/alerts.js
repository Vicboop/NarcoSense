/**
 * NarcoSense — Sistema de Estímulos Sensoriais, Escalonamento Progressivo,
 * Desafio Tátil (1 -> 2 -> 3) e Contacto de Emergência
 * -------------------------------------------------------------------------
 * - Nível 1 (0–10s): Vibração rítmica + alerta visual âmbar (ou estímulo escolhido)
 * - Nível 2 (10–20s): Vibração forte pulsada + ecrã vermelho + notificação urgente ao GTR 2
 * - Nível 3 (>20s): Máxima intensidade (vibração + visual intermitente + som audível)
 * - Emergência (>35s sem resposta): contagem decrescente e contacto de confiança
 * Nota de segurança da equipa: sem modo silencioso em sala de aula.
 */
window.NarcoAlerts = (function () {
  const SETTINGS_KEY = "narcosense_settings_v1";
  const HISTORY_KEY = "narcosense_alert_history_v1";

  const defaultSettings = {
    vib: true,
    sound: true,
    visual: true,
    intensity: "medium", // "low" | "medium" | "high"
    emergName: "Contacto de Confiança",
    emergPhone: "+351900000000",
    emergMsg: "Alerta NarcoSense: possível episódio de sonolência sem resposta há mais de 35s. Por favor verifica se estou bem.",
    emergSafeMode: true
  };

  let settings = loadSettings();
  let alertHistory = loadHistory();

  let audioCtx = null;
  let activeAlert = null;
  let alertLoopTimer = null;
  let strobeTimer = null;
  let onAlertResolved = () => {};

  function loadSettings() {
    try {
      const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));
      return s ? { ...defaultSettings, ...s } : { ...defaultSettings };
    } catch {
      return { ...defaultSettings };
    }
  }

  function saveSettings(partial) {
    settings = { ...settings, ...partial };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return settings;
  }

  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    } catch {
      return [];
    }
  }

  function persistHistory() {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(alertHistory.slice(0, 200)));
  }

  function clearHistory() {
    alertHistory = [];
    persistHistory();
  }

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function intensityGain() {
    if (settings.intensity === "low") return 0.28;
    if (settings.intensity === "high") return 0.9;
    return 0.58;
  }

  function playTone(freq = 880, durationMs = 260, pulses = 2) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const gainVal = intensityGain();
    const now = ctx.currentTime;
    for (let i = 0; i < pulses; i++) {
      const start = now + i * ((durationMs + 110) / 1000);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = pulses >= 3 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + durationMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + durationMs / 1000 + 0.02);
    }
  }

  function triggerVibration(level = 1) {
    const mult = settings.intensity === "high" ? 1.35 : settings.intensity === "low" ? 0.7 : 1.0;
    const base =
      level === 1 ? [180, 120, 180] :
      level === 2 ? [300, 100, 300, 100, 300] :
      [450, 90, 450, 90, 450, 90, 450];
    const pattern = base.map((ms) => Math.round(ms * mult));

    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
    if (window.NarcoAndroid && typeof window.NarcoAndroid.triggerWatchAlert === "function") {
      window.NarcoAndroid.triggerWatchAlert(level, settings.vib, settings.sound, settings.visual);
    }
  }

  function flashVisualQuick() {
    const el = document.body;
    const prev = el.style.boxShadow;
    el.style.boxShadow = "inset 0 0 0 8px #0ea5b7";
    setTimeout(() => { el.style.boxShadow = prev; }, 450);
  }

  /**
   * Single-shot sensory cue (used in Settings tester & Experimental Reaction Lab)
   */
  function fireStimulusCue(mode) {
    if (mode === "controlo") return;
    if (mode === "vibracao" || mode === "todos") {
      triggerVibration(2);
    }
    if (mode === "som" || mode === "todos") {
      playTone(920, 220, 2);
    }
    if (mode === "visual" || mode === "todos") {
      flashVisualQuick();
    }
  }

  function getActiveStimuliLabel() {
    const parts = [];
    const pt = window.NarcoI18n.getLang() === "pt";
    if (settings.vib) parts.push(pt ? "Vibração" : "Vibration");
    if (settings.sound) parts.push(pt ? "Som" : "Sound");
    if (settings.visual) parts.push("Visual");
    return parts.length ? parts.join(" · ") : (pt ? "Vibração (Segurança)" : "Vibration (Safety)");
  }

  /**
   * Generate 3 non-overlapping tactile challenge buttons (1 -> 2 -> 3) inside 280x280 circular arena
   */
  function buildTactileChallenge() {
    const arena = document.getElementById("tactile-arena");
    if (!arena) return;
    arena.innerHTML = "";

    // 3 well-separated angular slots around the watch circle with slight random rotation
    const baseAngle = Math.random() * Math.PI * 2;
    const radius = 82;
    const center = 140;
    const btnHalf = 33;

    let expectedStep = 1;

    [1, 2, 3].forEach((num, idx) => {
      const angle = baseAngle + idx * ((2 * Math.PI) / 3) + (Math.random() - 0.5) * 0.35;
      const x = Math.round(center + Math.cos(angle) * radius - btnHalf);
      const y = Math.round(center + Math.sin(angle) * radius - btnHalf);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tactile-target" + (num === 1 ? " next-target" : "");
      btn.textContent = String(num);
      btn.style.left = `${x}px`;
      btn.style.top = `${y}px`;
      btn.setAttribute("aria-label", `Alvo ${num}`);

      btn.addEventListener("click", () => {
        if (!activeAlert) return;
        if (num === expectedStep) {
          btn.classList.remove("next-target");
          btn.classList.add("done-target");
          expectedStep += 1;
          playTone(580 + num * 140, 80, 1);

          if (expectedStep <= 3) {
            const nextBtn = arena.querySelectorAll(".tactile-target")[expectedStep - 1];
            if (nextBtn) nextBtn.classList.add("next-target");
          } else {
            // Tactile challenge passed!
            resolveAlert("awake");
          }
        } else {
          // Wrong order feedback
          if (navigator.vibrate) navigator.vibrate(90);
          playTone(260, 110, 1);
        }
      });

      arena.appendChild(btn);
    });
  }

  function applyLevelVisuals(level) {
    const overlay = document.getElementById("alert-overlay");
    const tag = document.getElementById("alert-level-tag");
    const fpBtn = document.getElementById("btn-false-alarm");
    if (!overlay || !tag) return;

    overlay.classList.remove("level-1", "level-2", "level-3", "strobe-on");
    overlay.classList.add(`level-${level}`);

    if (level === 1) {
      tag.textContent = window.NarcoI18n.t("lvl1Tag");
      tag.className = "alert-level-tag badge-warn";
      if (fpBtn) fpBtn.style.display = "inline-flex";
    } else if (level === 2) {
      tag.textContent = window.NarcoI18n.t("lvl2Tag");
      tag.className = "alert-level-tag badge-crit";
      if (fpBtn) fpBtn.style.display = "none";
    } else {
      tag.textContent = window.NarcoI18n.t("lvl3Tag");
      tag.className = "alert-level-tag badge-crit";
      if (fpBtn) fpBtn.style.display = "none";
    }

    if (strobeTimer) {
      clearInterval(strobeTimer);
      strobeTimer = null;
    }
    if (level === 3 && settings.visual) {
      strobeTimer = setInterval(() => {
        overlay.classList.toggle("strobe-on");
      }, 360);
    }
  }

  function dispatchEmergencyContact(manual = false) {
    const banner = document.getElementById("emergency-banner");
    const pt = window.NarcoI18n.getLang() === "pt";
    const info = `${settings.emergName} (${settings.emergPhone})`;

    if (settings.emergSafeMode) {
      const msg = pt
        ? `SIMULAÇÃO SEGURA: SMS/Chamada de emergência preparada para ${info}. (Desativa o Modo Simulação nas Definições para envio real.)`
        : `SAFE SIMULATION: Emergency SMS/Call prepared for ${info}. (Disable Safe Mode in Settings for live dispatch.)`;
      if (banner) {
        banner.textContent = msg;
        banner.classList.add("visible");
      }
      if (manual) {
        return msg;
      }
    } else {
      if (window.NarcoAndroid && typeof window.NarcoAndroid.triggerEmergencyContact === "function") {
        window.NarcoAndroid.triggerEmergencyContact(settings.emergPhone, settings.emergMsg);
      } else {
        // Web fallback: open SMS composer
        const body = encodeURIComponent(settings.emergMsg);
        window.location.href = `sms:${settings.emergPhone}?body=${body}`;
      }
      if (banner) {
        banner.textContent = pt
          ? `Contacto de emergência acionado para ${info}!`
          : `Emergency contact triggered for ${info}!`;
        banner.classList.add("visible");
      }
    }
    return info;
  }

  function startEscalatingAlert(peakRisk = 75, reason = "Multi-sensor") {
    if (activeAlert) return;

    activeAlert = {
      startedAt: Date.now(),
      peakRisk: Math.round(peakRisk),
      maxLevel: 1,
      reason,
      emergencyTriggered: false,
      lastPulseSec: -1
    };

    const overlay = document.getElementById("alert-overlay");
    const banner = document.getElementById("emergency-banner");
    const stimLbl = document.getElementById("alert-active-stim");
    if (banner) {
      banner.classList.remove("visible");
      banner.textContent = "";
    }
    if (stimLbl) stimLbl.textContent = getActiveStimuliLabel();

    buildTactileChallenge();
    applyLevelVisuals(1);
    overlay?.classList.add("open");

    // Immediate Level 1 stimulus
    if (settings.vib || (!settings.sound && !settings.visual)) triggerVibration(1);
    if (settings.sound && settings.intensity === "high") playTone(740, 200, 1);

    alertLoopTimer = setInterval(() => {
      if (!activeAlert) return;
      const elapsedSec = (Date.now() - activeAlert.startedAt) / 1000;
      const elTimer = document.getElementById("alert-elapsed");
      if (elTimer) elTimer.textContent = `${elapsedSec.toFixed(1)} s`;

      // Determine progressive level: N1 (0-10s), N2 (10-20s), N3 (>20s)
      const level = elapsedSec >= 20 ? 3 : elapsedSec >= 10 ? 2 : 1;
      if (level > activeAlert.maxLevel) {
        activeAlert.maxLevel = level;
        applyLevelVisuals(level);
      }

      const wholeSec = Math.floor(elapsedSec);
      const intervalSec = level === 1 ? 3 : level === 2 ? 2 : 1;
      if (wholeSec !== activeAlert.lastPulseSec && wholeSec % intervalSec === 0) {
        activeAlert.lastPulseSec = wholeSec;
        if (settings.vib || level === 3) triggerVibration(level);
        // Safety rule: Level 3 ALWAYS engages sound even if user tried lowering stimuli, unless strictly testing isolated modes
        if (settings.sound && level >= 2) {
          playTone(level === 3 ? 1120 : 860, level === 3 ? 280 : 200, level === 3 ? 3 : 2);
        } else if (level === 3 && !settings.vib && !settings.visual) {
          playTone(1120, 280, 3);
        }
      }

      // Emergency contact at 35 seconds unanswered
      if (elapsedSec >= 35 && !activeAlert.emergencyTriggered) {
        activeAlert.emergencyTriggered = true;
        dispatchEmergencyContact(false);
      }
    }, 150);
  }

  function resolveAlert(outcome) {
    if (!activeAlert) return null;

    const reactionMs = Date.now() - activeAlert.startedAt;
    const entry = {
      timestamp: new Date().toLocaleTimeString("pt-PT", { hour12: false }),
      isoDate: new Date().toISOString(),
      peakRisk: activeAlert.peakRisk,
      maxLevel: activeAlert.maxLevel,
      stimuli: getActiveStimuliLabel(),
      reactionMs,
      outcome: activeAlert.emergencyTriggered && outcome !== "awake" ? "emergency" : outcome
    };

    if (alertLoopTimer) clearInterval(alertLoopTimer);
    if (strobeTimer) clearInterval(strobeTimer);
    alertLoopTimer = null;
    strobeTimer = null;
    if (navigator.vibrate) navigator.vibrate(0);

    const overlay = document.getElementById("alert-overlay");
    overlay?.classList.remove("open", "level-1", "level-2", "level-3", "strobe-on");

    activeAlert = null;
    alertHistory.unshift(entry);
    persistHistory();
    onAlertResolved(entry);
    return entry;
  }

  function exportHistoryCsv() {
    if (!alertHistory.length) return null;
    const header = "timestamp,iso_date,peak_risk_pct,max_level,stimuli,tactile_challenge_ms,outcome";
    const rows = alertHistory.map((r) =>
      [r.timestamp, r.isoDate, r.peakRisk, r.maxLevel, `"${r.stimuli}"`, r.reactionMs, r.outcome].join(",")
    );
    return [header, ...rows].join("\n");
  }

  return {
    getSettings: () => ({ ...settings }),
    saveSettings,
    getHistory: () => alertHistory.slice(),
    clearHistory,
    fireStimulusCue,
    startEscalatingAlert,
    resolveAlert,
    dispatchEmergencyContact,
    exportHistoryCsv,
    isActive: () => activeAlert !== null,
    onResolved: (cb) => { onAlertResolved = cb; }
  };
})();
