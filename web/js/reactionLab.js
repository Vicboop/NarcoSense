/**
 * NarcoSense — Laboratório Experimental de Atenção e Tempo de Reação
 * ------------------------------------------------------------------
 * Permite à equipa (e voluntários) testar os estímulos sensoriais:
 *   - Controlo (sem estímulo)
 *   - Vibração isolada
 *   - Som isolado
 *   - Visual isolado
 *   - Todos em conjunto
 * Modos: PVT Simples (tempo de reação em ms + lapsos >500ms) ou Go/No-Go (velocidade + precisão).
 * Inclui Escala de Sonolência de Karolinska (KSS 1–9) pré e pós-sessão e exportação CSV.
 */
window.NarcoReactionLab = (function () {
  const STORAGE_KEY = "narcosense_lab_sessions_v1";

  let sessions = loadSessions();
  let run = null;
  let waitTimer = null;
  let noGoTimer = null;
  let pendingSummary = null;
  let onSessionsUpdated = () => {};

  function loadSessions() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
      return [];
    }
  }

  function saveSessions() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    onSessionsUpdated(sessions);
  }

  function getEl(id) { return document.getElementById(id); }

  function setArenaVisual(stateClass, title, sub, msText = "") {
    const arena = getEl("reaction-arena");
    const sig = getEl("arena-signal");
    const subEl = getEl("arena-sub");
    const msEl = getEl("arena-ms");
    if (!arena) return;

    arena.className = `reaction-arena ${stateClass}`;
    if (sig) sig.textContent = title;
    if (subEl) subEl.textContent = sub;
    if (msEl) {
      msEl.style.display = msText ? "block" : "none";
      msEl.textContent = msText;
    }
  }

  function cancelSession() {
    if (waitTimer) clearTimeout(waitTimer);
    if (noGoTimer) clearTimeout(noGoTimer);
    waitTimer = null;
    noGoTimer = null;
    run = null;
    pendingSummary = null;
    const btn = getEl("btn-start-lab");
    if (btn) btn.textContent = window.NarcoI18n.t("btnStartLab");
    const kssBar = getEl("lab-post-kss-bar");
    if (kssBar) kssBar.style.display = "none";
    setArenaVisual("", window.NarcoI18n.t("arenaIdle"), window.NarcoI18n.t("arenaIdleDesc"));
  }

  function startSession(config) {
    cancelSession();
    run = {
      ...config,
      trialIndex: 0,
      phase: "waiting", // "waiting" | "go" | "nogo" | "feedback"
      signalShownAt: 0,
      rts: [],
      lapses: 0,
      falseStarts: 0,
      noGoErrors: 0,
      noGoCorrect: 0
    };

    const btn = getEl("btn-start-lab");
    if (btn) btn.textContent = window.NarcoI18n.t("btnStopLab");

    // Emit pre-session sensory alert cue for non-control conditions
    if (config.condition !== "controlo") {
      window.NarcoAlerts.fireStimulusCue(config.condition);
    }

    scheduleNextTrial();
  }

  function scheduleNextTrial() {
    if (!run) return;
    if (run.trialIndex >= run.totalTrials) {
      finishSession();
      return;
    }

    const badge = getEl("lab-trial-badge");
    if (badge) badge.textContent = `${run.trialIndex + 1} / ${run.totalTrials}`;

    run.phase = "waiting";
    setArenaVisual("state-waiting", window.NarcoI18n.t("arenaWait"), window.NarcoI18n.t("arenaWaitSub"));

    // Random inter-stimulus interval between 1.6 s and 3.8 s (PVT standard randomization)
    const delayMs = 1600 + Math.random() * 2200;
    waitTimer = setTimeout(() => {
      if (!run) return;

      // In Go/No-Go mode, 25% of trials are No-Go (red distractor)
      const isNoGo = run.mode === "gonogo" && run.trialIndex > 0 && Math.random() < 0.28;
      run.signalShownAt = performance.now();

      if (isNoGo) {
        run.phase = "nogo";
        setArenaVisual("state-nogo", window.NarcoI18n.t("arenaNoGo"), "No-Go");
        noGoTimer = setTimeout(() => {
          if (!run || run.phase !== "nogo") return;
          run.noGoCorrect += 1;
          run.trialIndex += 1;
          scheduleNextTrial();
        }, 1250);
      } else {
        run.phase = "go";
        // Reinforce active sensory stimulus right on trial trigger
        if (run.condition !== "controlo") {
          window.NarcoAlerts.fireStimulusCue(run.condition);
        }
        setArenaVisual("state-go", window.NarcoI18n.t("arenaGo"), "");
      }
    }, delayMs);
  }

  function handleArenaTap() {
    if (!run) return;

    if (run.phase === "waiting") {
      // False start!
      if (waitTimer) clearTimeout(waitTimer);
      run.falseStarts += 1;
      run.phase = "feedback";
      setArenaVisual("state-early", window.NarcoI18n.t("arenaEarly"), window.NarcoI18n.t("arenaEarlySub"));
      waitTimer = setTimeout(() => scheduleNextTrial(), 900);
      return;
    }

    if (run.phase === "nogo") {
      // Commission error (tapped on red No-Go)
      if (noGoTimer) clearTimeout(noGoTimer);
      run.noGoErrors += 1;
      run.trialIndex += 1;
      run.phase = "feedback";
      setArenaVisual("state-early", "ERRO NO-GO", window.NarcoI18n.t("arenaEarlySub"));
      waitTimer = setTimeout(() => scheduleNextTrial(), 900);
      return;
    }

    if (run.phase === "go") {
      const rt = Math.round(performance.now() - run.signalShownAt);
      run.rts.push(rt);
      if (rt >= 500) run.lapses += 1;
      run.trialIndex += 1;
      run.phase = "feedback";
      setArenaVisual("", `${run.trialIndex} / ${run.totalTrials}`, "", `${rt} ms`);
      waitTimer = setTimeout(() => scheduleNextTrial(), 750);
    }
  }

  function finishSession() {
    if (!run) return;
    const validRts = run.rts.length ? run.rts : [0];
    const meanRt = Math.round(validRts.reduce((a, b) => a + b, 0) / validRts.length);
    const minRt = Math.min(...validRts);
    const maxRt = Math.max(...validRts);
    const totalAttempts = run.rts.length + run.noGoCorrect + run.noGoErrors + run.falseStarts;
    const correctAttempts = run.rts.length + run.noGoCorrect;
    const accuracyPct = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 100;

    pendingSummary = {
      timestamp: new Date().toISOString(),
      participant: run.participant || "P01",
      sleepHours: run.sleepHours,
      caffeine: run.caffeine,
      condition: run.condition,
      mode: run.mode,
      trials: run.totalTrials,
      meanRtMs: meanRt,
      minRtMs: minRt,
      maxRtMs: maxRt,
      lapsesCount: run.lapses,
      falseStarts: run.falseStarts,
      accuracyPct,
      kssPre: run.kssPre,
      kssPost: run.kssPre
    };

    run = null;
    const btn = getEl("btn-start-lab");
    if (btn) btn.textContent = window.NarcoI18n.t("btnStartLab");

    const pt = window.NarcoI18n.getLang() === "pt";
    setArenaVisual(
      "",
      window.NarcoI18n.t("arenaDone"),
      pt
        ? `Precisão: ${accuracyPct}% · Lapsos (>500ms): ${pendingSummary.lapsesCount} · Escolhe o KSS pós-teste abaixo e guarda.`
        : `Accuracy: ${accuracyPct}% · Lapses (>500ms): ${pendingSummary.lapsesCount} · Rate post-test KSS below and save.`,
      `${meanRt} ms`
    );

    const kssBar = getEl("lab-post-kss-bar");
    const kssPostSel = getEl("lab-kss-post");
    if (kssPostSel) kssPostSel.value = String(pendingSummary.kssPre);
    if (kssBar) kssBar.style.display = "flex";
  }

  function savePendingSession(kssPostVal) {
    if (!pendingSummary) return null;
    pendingSummary.kssPost = Number(kssPostVal) || pendingSummary.kssPre;
    sessions.unshift(pendingSummary);
    const saved = pendingSummary;
    pendingSummary = null;
    const kssBar = getEl("lab-post-kss-bar");
    if (kssBar) kssBar.style.display = "none";
    saveSessions();
    return saved;
  }

  function exportCsv() {
    if (!sessions.length) return null;
    const header = [
      "timestamp", "participant", "sleep_hours", "caffeine", "condition", "test_mode",
      "trials", "mean_rt_ms", "min_rt_ms", "max_rt_ms", "lapses_gt_500ms",
      "false_starts", "accuracy_pct", "kss_pre", "kss_post"
    ].join(",");
    const rows = sessions.map((s) => [
      s.timestamp, s.participant, s.sleepHours, s.caffeine, s.condition, s.mode,
      s.trials, s.meanRtMs, s.minRtMs, s.maxRtMs, s.lapsesCount,
      s.falseStarts, s.accuracyPct, s.kssPre, s.kssPost
    ].join(","));
    return [header, ...rows].join("\n");
  }

  return {
    startSession,
    cancelSession,
    handleArenaTap,
    savePendingSession,
    exportCsv,
    isRunning: () => run !== null,
    getSessions: () => sessions.slice(),
    onUpdated: (cb) => { onSessionsUpdated = cb; }
  };
})();
