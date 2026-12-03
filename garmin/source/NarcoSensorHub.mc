import Toybox.Lang;
import Toybox.Math;
import Toybox.Sensor;

/**
 * NarcoSense Garmin — Hub de Sensores Nativos do Forerunner 965
 * -------------------------------------------------------------
 * Vantagens reais no Garmin FR 965 face a arquitetura hibrida:
 *  - Leitura direta do acelerometro do PULSO (25 Hz) via registerSensorDataListener
 *  - Leitura direta de intervalos entre batimentos (heartBeatIntervals / RR)
 *    para calculo real da VFC (RMSSD)
 *  - Frequencia cardiaca optica nativa (Elevate Gen 4)
 *  - Inclui ainda Modo Demonstracao (Vigilia, Estudo Quieto, Sonolencia, Crise)
 *    para testes em sala de aula ou no Simulador Connect IQ.
 */
class NarcoSensorHub {

    public var isDemoMode as Boolean = false;
    public var demoScenario as Symbol = :awake; // :awake | :study | :drowsy | :attack

    public var currentHr as Number = 74;
    public var currentHrv as Number = 46;
    public var currentMovement as Number = 55;
    public var hasLiveHr as Boolean = false;
    public var hasLiveRr as Boolean = false;

    private var rrBuffer as Array<Number> = [] as Array<Number>;
    private var simHr as Float = 76.0f;
    private var simHrv as Float = 44.0f;
    private var simMov as Float = 64.0f;
    private var isStarted as Boolean = false;

    public function initialize() {
    }

    public function start() as Void {
        if (isStarted) {
            return;
        }
        isStarted = true;

        try {
            Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);

            var options = {
                :period => 1,
                :accelerometer => {
                    :enabled => true,
                    :sampleRate => 25
                },
                :heartBeatIntervals => {
                    :enabled => true
                }
            };
            Sensor.registerSensorDataListener(method(:onSensorData), options);
        } catch (ex) {
            // Se o simulador ou dispositivo nao suportar algum sub-sensor, continua com Sensor.getInfo()
        }
    }

    public function stop() as Void {
        if (!isStarted) {
            return;
        }
        isStarted = false;
        try {
            Sensor.unregisterSensorDataListener();
        } catch (ex) {
        }
    }

    public function setDemoMode(enabled as Boolean, scenario as Symbol) as Void {
        isDemoMode = enabled;
        demoScenario = scenario;
    }

    /**
     * Callback a 1 Hz com amostras de acelerometro (25 Hz, em mG) e intervalos RR (ms).
     */
    public function onSensorData(sensorData as Sensor.SensorData) as Void {
        // 1. Acelerometro do pulso -> intensidade de movimento 0-100%
        var accel = sensorData.accelerometerData;
        if (accel != null && accel.x != null && accel.y != null && accel.z != null) {
            var xs = accel.x;
            var ys = accel.y;
            var zs = accel.z;
            var n = xs.size();
            if (n > 0) {
                var sumDyn = 0.0f;
                for (var i = 0; i < n; i++) {
                    var fx = xs[i].toFloat();
                    var fy = ys[i].toFloat();
                    var fz = zs[i].toFloat();
                    var mag = Math.sqrt(fx * fx + fy * fy + fz * fz).toFloat();
                    // 1 G = 1000 mG; subtrair gravidade para obter movimento dinamico do pulso
                    var dyn = mag - 1000.0f;
                    if (dyn < 0.0f) {
                        dyn = -dyn;
                    }
                    sumDyn += dyn;
                }
                var avgDyn = sumDyn / n;
                // Escala calibrada para pulso: ~350 mG dinamicos -> 100%
                var pct = Math.round((avgDyn / 350.0f) * 100.0f).toNumber();
                if (pct > 100) { pct = 100; }
                if (pct < 0) { pct = 0; }
                currentMovement = Math.round(currentMovement * 0.55f + pct * 0.45f).toNumber();
            }
        }

        // 2. Intervalos batimento-a-batimento (RR em ms) -> RMSSD real
        var hrData = sensorData.heartRateData;
        if (hrData != null && hrData.heartBeatIntervals != null) {
            var intervals = hrData.heartBeatIntervals;
            for (var j = 0; j < intervals.size(); j++) {
                var rr = intervals[j];
                if (rr > 300 && rr < 1800) {
                    hasLiveRr = true;
                    pushRrAndUpdateRmssd(rr);
                }
            }
        }
    }

    private function pushRrAndUpdateRmssd(rrMs as Number) as Void {
        rrBuffer.add(rrMs);
        if (rrBuffer.size() > 15) {
            rrBuffer = rrBuffer.slice(1, null);
        }
        var len = rrBuffer.size();
        if (len >= 3) {
            var sumSq = 0.0f;
            for (var i = 1; i < len; i++) {
                var diff = (rrBuffer[i] - rrBuffer[i - 1]).toFloat();
                sumSq += diff * diff;
            }
            var rmssd = Math.sqrt(sumSq / (len - 1)).toFloat();
            if (rmssd < 15.0f) { rmssd = 15.0f; }
            if (rmssd > 130.0f) { rmssd = 130.0f; }
            currentHrv = Math.round(rmssd).toNumber();
        }
    }

    /**
     * Devolve a leitura mais recente (real do FR 965 ou simulada em Modo Demo).
     */
    public function pollSample() as Dictionary<Symbol, Number> {
        if (isDemoMode) {
            var targetHr = 76.0f;
            var targetHrv = 44.0f;
            var targetMov = 64.0f;

            if (demoScenario == :study) {
                targetHr = 73.0f;
                targetHrv = 47.0f;
                targetMov = 6.0f;
            } else if (demoScenario == :drowsy) {
                targetHr = 59.0f;
                targetHrv = 68.0f;
                targetMov = 5.0f;
            } else if (demoScenario == :attack) {
                targetHr = 52.0f;
                targetHrv = 82.0f;
                targetMov = 1.0f;
            }

            var rate = (demoScenario == :attack) ? 0.35f : 0.22f;
            var jitter = ((Math.rand() % 100) / 100.0f) - 0.5f;
            simHr += (targetHr - simHr) * rate + jitter * 1.4f;
            simHrv += (targetHrv - simHrv) * rate + jitter * 2.0f;
            simMov += (targetMov - simMov) * rate + jitter * 2.4f;

            if (simHr < 44.0f) { simHr = 44.0f; }
            if (simHr > 130.0f) { simHr = 130.0f; }
            if (simHrv < 15.0f) { simHrv = 15.0f; }
            if (simHrv > 120.0f) { simHrv = 120.0f; }
            if (simMov < 0.0f) { simMov = 0.0f; }
            if (simMov > 100.0f) { simMov = 100.0f; }

            return {
                :hr => Math.round(simHr).toNumber(),
                :hrv => Math.round(simHrv).toNumber(),
                :movement => Math.round(simMov).toNumber()
            };
        }

        // Modo Sensores Reais (Forerunner 965)
        var info = Sensor.getInfo();
        if (info != null && info.heartRate != null && info.heartRate > 35) {
            currentHr = info.heartRate;
            hasLiveHr = true;
            // Se ainda nao chegaram intervalos RR brutos, estima RR implicito
            if (!hasLiveRr) {
                var impliedRr = (60000 / currentHr).toNumber();
                pushRrAndUpdateRmssd(impliedRr);
            }
        }

        return {
            :hr => currentHr,
            :hrv => currentHrv,
            :movement => currentMovement
        };
    }

    public function getDemoLabel() as String {
        if (!isDemoMode) {
            return hasLiveHr ? "FR965 REAL" : "A LER FC...";
        }
        if (demoScenario == :study) { return "DEMO: ESTUDO"; }
        if (demoScenario == :drowsy) { return "DEMO: SONOL."; }
        if (demoScenario == :attack) { return "DEMO: CRISE"; }
        return "DEMO: VIGILIA";
    }
}
