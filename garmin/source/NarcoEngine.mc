import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Math;

/**
 * NarcoSense Garmin — Algoritmo Multi-Sensor de Detecao de Sonolencia
 * -------------------------------------------------------------------
 * Port nativo em Monkey C do motor NarcoSense (web/js/engine.js):
 *  1. Calibracao de linha de base individual (10s) persistida em Storage.
 *  2. Fusao Multi-Sensor (Indice de Risco 0-100%):
 *     - Descida de FC face ao basal (ate 42 pts)
 *     - Desvio parassimpatico da VFC / RMSSD real (ate 23 pts)
 *     - Imobilidade sustentada no acelerometro do pulso (ate 35 pts)
 *  3. Protecao Anti-Falso Positivo ("Estudo Quieto"): limita o risco a 46%
 *     se houver imobilidade sem confirmacao fisiologica.
 *  4. Persistencia de 4 segundos consecutivos antes de disparar alerta.
 *  5. Aprendizagem adaptativa: cada "Falso Alarme" sobe o limiar (+3%, max 82%).
 */
class NarcoEngine {

    private const KEY_BASE_HR     = "ns_base_hr";
    private const KEY_BASE_HRV    = "ns_base_hrv";
    private const KEY_THRESHOLD   = "ns_threshold";
    private const KEY_FALSE_COUNT = "ns_false_cnt";

    public var baselineHr as Number = 74;
    public var baselineHrv as Number = 46;
    public var alertThreshold as Number = 65;
    public var falseAlarmsCount as Number = 0;

    public var immobileSeconds as Number = 0;
    public var highRiskStreakSec as Number = 0;
    public var smoothedRisk as Float = 14.0f;

    public var isCalibrating as Boolean = false;
    public var calRemainingSec as Number = 0;
    private var calHrSum as Float = 0.0f;
    private var calHrvSum as Float = 0.0f;
    private var calCount as Number = 0;

    // Ultimo resultado calculado (atualizado a 1 Hz)
    public var lastHr as Number = 74;
    public var lastHrv as Number = 46;
    public var lastMovement as Number = 50;
    public var lastRisk as Number = 14;
    public var lastDecision as Symbol = :normal; // :normal | :quiet_study_guard | :building | :triggered
    public var lastPhysioConfirmed as Boolean = false;
    public var shouldTriggerAlert as Boolean = false;

    public function initialize() {
        loadState();
    }

    private function loadState() as Void {
        var savedHr = Storage.getValue(KEY_BASE_HR);
        if (savedHr instanceof Number) {
            baselineHr = savedHr;
        }
        var savedHrv = Storage.getValue(KEY_BASE_HRV);
        if (savedHrv instanceof Number) {
            baselineHrv = savedHrv;
        }
        var savedTh = Storage.getValue(KEY_THRESHOLD);
        if (savedTh instanceof Number) {
            alertThreshold = savedTh;
        }
        var savedFc = Storage.getValue(KEY_FALSE_COUNT);
        if (savedFc instanceof Number) {
            falseAlarmsCount = savedFc;
        }
    }

    private function saveState() as Void {
        Storage.setValue(KEY_BASE_HR, baselineHr);
        Storage.setValue(KEY_BASE_HRV, baselineHrv);
        Storage.setValue(KEY_THRESHOLD, alertThreshold);
        Storage.setValue(KEY_FALSE_COUNT, falseAlarmsCount);
    }

    public function startCalibration(durationSec as Number) as Void {
        isCalibrating = true;
        calRemainingSec = durationSec;
        calHrSum = 0.0f;
        calHrvSum = 0.0f;
        calCount = 0;
        highRiskStreakSec = 0;
    }

    public function recordFalseAlarm() as Void {
        falseAlarmsCount += 1;
        alertThreshold += 3;
        if (alertThreshold > 82) {
            alertThreshold = 82;
        }
        highRiskStreakSec = 0;
        if (smoothedRisk > 40.0f) {
            smoothedRisk = 40.0f;
        }
        saveState();
    }

    public function resetThresholds() as Void {
        alertThreshold = 65;
        falseAlarmsCount = 0;
        highRiskStreakSec = 0;
        saveState();
    }

    public function resetStreak() as Void {
        highRiskStreakSec = 0;
        immobileSeconds = 0;
        smoothedRisk = 20.0f;
        shouldTriggerAlert = false;
    }

    /**
     * Processa uma amostra fisiologica a cada 1 segundo.
     */
    public function processSample(hrIn as Number, hrvIn as Number, movIn as Number) as Boolean {
        var hr = clampFloat(hrIn.toFloat(), 40.0f, 180.0f);
        var hrv = clampFloat(hrvIn.toFloat(), 10.0f, 140.0f);
        var movement = clampFloat(movIn.toFloat(), 0.0f, 100.0f);

        // 1. Janela de calibracao de linha de base
        if (isCalibrating) {
            calHrSum += hr;
            calHrvSum += hrv;
            calCount += 1;
            if (calRemainingSec > 0) {
                calRemainingSec -= 1;
            }
            if (calRemainingSec == 0 && calCount > 0) {
                baselineHr = Math.round(calHrSum / calCount).toNumber();
                baselineHrv = Math.round(calHrvSum / calCount).toNumber();
                isCalibrating = false;
                saveState();
            }
        }

        // 2. Contagem de imobilidade sustentada no pulso (movimento < 18%)
        if (movement < 18.0f) {
            immobileSeconds += 1;
        } else if (movement > 35.0f) {
            immobileSeconds -= 3;
            if (immobileSeconds < 0) {
                immobileSeconds = 0;
            }
        } else {
            immobileSeconds -= 1;
            if (immobileSeconds < 0) {
                immobileSeconds = 0;
            }
        }

        // 3. Descida da FC face a linha de base individual (ate 42 pontos)
        var baseHrF = baselineHr > 40 ? baselineHr.toFloat() : 74.0f;
        var hrDeltaPct = ((hr - baseHrF) / baseHrF) * 100.0f;
        var hrDropPct = hrDeltaPct < 0.0f ? -hrDeltaPct : 0.0f;
        var hrScore = (hrDropPct / 18.0f) * 42.0f;
        if (hrScore > 42.0f) {
            hrScore = 42.0f;
        }

        // 4. Desvio parassimpatico da VFC / RMSSD (ate 23 pontos)
        var baseHrvF = baselineHrv > 20 ? baselineHrv.toFloat() : 20.0f;
        var hrvDeltaPct = ((hrv - baseHrvF) / baseHrvF) * 100.0f;
        var hrvShift = hrvDeltaPct > 0.0f ? hrvDeltaPct : 0.0f;
        var hrvScore = (hrvShift / 45.0f) * 23.0f;
        if (hrvScore > 23.0f) {
            hrvScore = 23.0f;
        }

        // 5. Pontuacao de imobilidade no pulso (ate 35 pontos, acumula em 12s)
        var movLowFactor = (25.0f - movement) / 25.0f;
        if (movLowFactor < 0.0f) {
            movLowFactor = 0.0f;
        }
        var timeFactor = immobileSeconds.toFloat() / 12.0f;
        if (timeFactor > 1.0f) {
            timeFactor = 1.0f;
        }
        var movScore = movLowFactor * (14.0f + 21.0f * timeFactor);

        var rawRisk = hrScore + hrvScore + movScore;

        // 6. Protecao Anti-Falso Positivo ("Estudo Quieto")
        var decision = :normal;
        var physioConfirmed = (hrDropPct >= 6.0f) || (hrDropPct >= 4.0f && hrvShift >= 18.0f);

        if (movement < 18.0f && !physioConfirmed) {
            if (rawRisk > 46.0f) {
                rawRisk = 46.0f;
            }
            decision = :quiet_study_guard;
        }

        // Suavizacao exponencial para filtrar ruido pontual
        smoothedRisk = smoothedRisk * 0.62f + rawRisk * 0.38f;
        var risk = Math.round(clampFloat(smoothedRisk, 0.0f, 100.0f)).toNumber();

        // 7. Persistencia (4 segundos consecutivos acima do limiar)
        var trigger = false;
        if (risk >= alertThreshold && physioConfirmed && !isCalibrating) {
            highRiskStreakSec += 1;
            if (highRiskStreakSec >= 4) {
                decision = :triggered;
                trigger = true;
            } else {
                decision = :building;
            }
        } else {
            if (highRiskStreakSec > 0) {
                highRiskStreakSec -= 1;
            }
        }

        lastHr = Math.round(hr).toNumber();
        lastHrv = Math.round(hrv).toNumber();
        lastMovement = Math.round(movement).toNumber();
        lastRisk = risk;
        lastDecision = decision;
        lastPhysioConfirmed = physioConfirmed;
        shouldTriggerAlert = trigger;

        return trigger;
    }

    private function clampFloat(v as Float, minV as Float, maxV as Float) as Float {
        if (v < minV) { return minV; }
        if (v > maxV) { return maxV; }
        return v;
    }
}
