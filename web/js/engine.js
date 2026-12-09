/**
 * NarcoSense — Algoritmo Multi-Sensor de Deteção de Sinais Associados à Sonolência
 * -------------------------------------------------------------------------------
 * Explicação científica (fácil de apresentar em Biologia 12.º ano):
 * 1. Calibração de Linha de Base Individual: cada pessoa tem uma frequência cardíaca
 *    (FC) e variabilidade (VFC/RMSSD) próprias. Por isso, comparamos os valores
 *    atuais com a média basal do próprio utilizador, evitando limiares rígidos.
 * 2. Fusão Multi-Sensor (Índice de Risco 0–100%):
 *    - Descida sustentada da FC face à linha de base (até 42 pontos): na transição
 *      para a sonolência aumenta o tónus parassimpático e a FC tende a descer.
 *    - Alteração da VFC / RMSSD (até 23 pontos): desvios significativos da variabilidade
 *      autonómica face ao basal em vigília.
 *    - Imobilidade prolongada (até 35 pontos): redução contínua de movimento no acelerómetro.
 * 3. Proteção Anti-Falso Positivo (ex.: estar sentado quieto a estudar):
 *    - Se existir APENAS imobilidade sem descida fisiológica relevante da FC (< 6%),
 *      o índice fica limitado a um teto seguro (48%), nunca disparando alerta crítico!
 *    - Só quando há confirmação combinada (fisiologia + imobilidade) mantida durante
 *      vários segundos (janela de persistência) é que o alerta é ativado.
 *    - Se o utilizador marcar «Falso Alarme», o limiar adapta-se automaticamente (+3%).
 */
window.NarcoEngine = (function () {
  const STORAGE_KEY = "narcosense_engine_state_v1";

  const defaultState = {
    baselineHr: 74,
    baselineHrv: 46,
    alertThreshold: 65,
    falseAlarmsCount: 0,
    calibratedAt: null
  };

  let state = loadState();
  let immobileSeconds = 0;
  let highRiskStreakSec = 0;
  let smoothedRisk = 14;
  let isCalibrating = false;
  let calSamples = [];
  let calRemainingSec = 0;

  // Rolling telemetry history (last 60 seconds)
  const history = [];
  const MAX_HISTORY = 60;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return saved ? { ...defaultState, ...saved } : { ...defaultState };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function startCalibration(durationSec = 10) {
    isCalibrating = true;
    calSamples = [];
    calRemainingSec = durationSec;
  }

  function recordFalseAlarm() {
    state.falseAlarmsCount += 1;
    // Adaptive learning: slightly raise threshold (capped at 82%) to reduce future false positives
    state.alertThreshold = Math.min(82, state.alertThreshold + 3);
    highRiskStreakSec = 0;
    smoothedRisk = Math.min(smoothedRisk, 40);
    saveState();
    return state;
  }

  function resetStreak() {
    highRiskStreakSec = 0;
    immobileSeconds = 0;
    smoothedRisk = 20;
  }

  /**
   * Process one 1-second sensor sample: { hr, hrv, movement }
   */
  function processSample(sample) {
    const hr = Math.max(40, Math.min(180, Number(sample.hr) || 74));
    const hrv = sample.hrv;
    const movement = sample.movement;

    // Handle active calibration window
    let calibrationFinished = false;
    if (isCalibrating) {
      calSamples.push({ hr, hrv });
      calRemainingSec = Math.max(0, calRemainingSec - 1);
      if (calRemainingSec === 0 && calSamples.length > 0) {
        const avgHr = calSamples.reduce((s, x) => s + x.hr, 0) / calSamples.length;
        const available = calSamples.filter(x => Number.isFinite(x.hrv));
        state.baselineHr = Math.round(avgHr);
        if (available.length) state.baselineHrv = Math.round(available.reduce((s, x) => s + x.hrv, 0) / available.length);
        state.calibratedAt = new Date().toISOString();
        isCalibrating = false;
        calibrationFinished = true;
        saveState();
      }
    }

    // 1. Track sustained immobility (movement < 18%)
    if (movement === null) {
      immobileSeconds = 0;
    } else if (movement < 18) {
      immobileSeconds += 1;
    } else if (movement > 35) {
      immobileSeconds = Math.max(0, immobileSeconds - 3);
    } else {
      immobileSeconds = Math.max(0, immobileSeconds - 1);
    }

    // 2. Heart rate drop relative to personal awake baseline
    const hrDeltaPct = ((hr - state.baselineHr) / state.baselineHr) * 100; // negative when HR drops
    const hrDropPct = Math.max(0, -hrDeltaPct);
    const hrScore = Math.min(42, (hrDropPct / 18) * 42);

    // 3. HRV parasympathetic shift (increase in RMSSD/relaxation relative to baseline)
    const hrvDeltaPct = ((hrv - state.baselineHrv) / Math.max(20, state.baselineHrv)) * 100;
    const hrvShift = Math.max(0, hrvDeltaPct);
    const hrvScore = Math.min(23, (hrvShift / 45) * 23);

    // 4. Immobility score (builds up progressively over 12 seconds in demo/live responsiveness)
    const movLowFactor = movement === null ? 0 : Math.max(0, (25 - movement) / 25);
    const timeFactor = Math.min(1, immobileSeconds / 12);
    const movScore = movLowFactor * (14 + 21 * timeFactor); // max 35 pts

    let rawRisk = hrScore + hrvScore + movScore;

    // 5. ANTI-FALSE-POSITIVE GUARD:
    // If person is very still (e.g., sitting quietly studying in class) WITHOUT meaningful HR drop (< 6%)
    // and WITHOUT parasympathetic HRV shift (< 18%), cap risk safely below alert threshold!
    let decisionCode = "normal";
    const physioConfirmed = hrDropPct >= 6 || (hrDropPct >= 4 && hrvShift >= 18);

    if (movement < 18 && !physioConfirmed) {
      rawRisk = Math.min(rawRisk, 46);
      decisionCode = "quiet_study_guard";
    }

    // Exponential smoothing to ignore single-second sensor noise
    smoothedRisk = smoothedRisk * 0.62 + rawRisk * 0.38;
    const risk = Math.round(Math.max(0, Math.min(100, smoothedRisk)));

    // 6. Persistence confirmation (needs 4 consecutive seconds above threshold to trigger alert)
    let shouldTriggerAlert = false;
    if (risk >= state.alertThreshold && physioConfirmed && !isCalibrating) {
      highRiskStreakSec += 1;
      decisionCode = highRiskStreakSec >= 4 ? "triggered" : "building";
      if (highRiskStreakSec >= 4) {
        shouldTriggerAlert = true;
      }
    } else {
      highRiskStreakSec = Math.max(0, highRiskStreakSec - 1);
    }

    // Store point in rolling chart buffer
    const point = {
      t: Date.now(),
      hr: Math.round(hr),
      hrv,
      movement,
      risk
    };
    history.push(point);
    if (history.length > MAX_HISTORY) history.shift();

    return {
      ...point,
      hrDeltaPct: Math.round(hrDeltaPct * 10) / 10,
      immobileSeconds,
      highRiskStreakSec,
      decisionCode,
      physioConfirmed,
      shouldTriggerAlert,
      isCalibrating,
      calRemainingSec,
      calibrationFinished,
      baselineHr: state.baselineHr,
      baselineHrv: state.baselineHrv,
      alertThreshold: state.alertThreshold
    };
  }

  return {
    processSample,
    startCalibration,
    recordFalseAlarm,
    resetStreak,
    getState: () => ({ ...state }),
    getHistory: () => history.slice(),
    isCalibrating: () => isCalibrating
  };
})();
