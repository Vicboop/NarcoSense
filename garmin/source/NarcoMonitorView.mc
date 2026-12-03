import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Timer;
import Toybox.WatchUi;

/**
 * NarcoSense Garmin — Ecra Principal de Monitorizacao (AMOLED Circular 454x454)
 * -----------------------------------------------------------------------------
 * Executa o ciclo de 1 Hz diretamente no Forerunner 965:
 *   NarcoSensorHub -> NarcoEngine -> NarcoAlertManager / NarcoChallengeView
 */
class NarcoMonitorView extends WatchUi.View {

    public var engine as NarcoEngine;
    public var sensors as NarcoSensorHub;
    public var alerts as NarcoAlertManager;

    private var _timer as Timer.Timer or Null = null;
    private var _challengeOpen as Boolean = false;

    public function initialize(
        eng as NarcoEngine,
        sens as NarcoSensorHub,
        alrt as NarcoAlertManager
    ) {
        View.initialize();
        engine = eng;
        sensors = sens;
        alerts = alrt;
    }

    public function onShow() as Void {
        sensors.start();
        if (_timer == null) {
            _timer = new Timer.Timer();
            _timer.start(method(:onTick), 1000, true);
        }
    }

    public function onHide() as Void {
        // Mantem o timer ativo enquanto o Desafio 1->2->3 esta aberto por cima
        if (!_challengeOpen && _timer != null) {
            _timer.stop();
            _timer = null;
        }
    }

    public function onTick() as Void {
        var sample = sensors.pollSample();
        var hr = sample[:hr];
        var hrv = sample[:hrv];
        var mov = sample[:movement];

        var triggered = engine.processSample(hr, hrv, mov);

        if (alerts.isActive) {
            alerts.tickAlert(engine.lastHr, engine.lastHrv, engine.lastRisk);
        } else if (triggered && !_challengeOpen) {
            openChallenge();
        }

        WatchUi.requestUpdate();
    }

    public function triggerManualTestAlert() as Void {
        if (!_challengeOpen) {
            openChallenge();
        }
    }

    private function openChallenge() as Void {
        _challengeOpen = true;
        alerts.startAlert();
        var view = new NarcoChallengeView(engine, alerts);
        var delegate = new NarcoChallengeDelegate(view, engine, alerts, method(:onChallengeResolved));
        WatchUi.pushView(view, delegate, WatchUi.SLIDE_UP);
    }

    public function onChallengeResolved() as Void {
        _challengeOpen = false;
        WatchUi.requestUpdate();
    }

    public function onUpdate(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = h / 2;
        var radius = (w / 2) - 10;

        // Fundo escuro AMOLED (poupa bateria e maximiza contraste)
        dc.setColor(0x060B16, 0x060B16);
        dc.clear();

        // Cor principal consoante o estado do algoritmo
        var accent = 0x06B6D4; // Ciano (Vigilia normal)
        var statusLabel = "VIGILIA";
        if (engine.isCalibrating) {
            accent = 0x38BDF8;
            statusLabel = "CALIBRAR " + engine.calRemainingSec.toString() + "s";
        } else if (engine.lastDecision == :quiet_study_guard) {
            accent = 0x60A5FA; // Azul (Protecao Anti-Falso Positivo)
            statusLabel = "ESTUDO QUIETO";
        } else if (engine.lastDecision == :building) {
            accent = 0xF59E0B; // Ambar
            statusLabel = "ATENCAO " + engine.highRiskStreakSec.toString() + "/4";
        } else if (engine.lastDecision == :triggered || alerts.isActive) {
            accent = 0xEF4444; // Vermelho
            statusLabel = "ALERTA ATIVO";
        }

        // Trilho cinzento do arco exterior
        dc.setPenWidth(12);
        dc.setColor(0x1E293B, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(cx, cy, radius);

        // Arco de risco (0-100%) a partir das 12h no sentido horario
        var risk = engine.lastRisk;
        if (risk > 0) {
            dc.setColor(accent, Graphics.COLOR_TRANSPARENT);
            if (risk >= 100) {
                dc.drawCircle(cx, cy, radius);
            } else {
                var sweep = (risk * 360) / 100;
                var endDeg = 90 - sweep;
                if (endDeg < 0) {
                    endDeg += 360;
                }
                dc.drawArc(cx, cy, radius, Graphics.ARC_CLOCKWISE, 90, endDeg);
            }
        }

        // Titulo superior + fonte de sensores
        dc.setColor(0x94A3B8, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 11) / 100, Graphics.FONT_XTINY, "NarcoSense", Graphics.TEXT_JUSTIFY_CENTER);

        // Pill de estado
        dc.setColor(accent, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 20) / 100, Graphics.FONT_TINY, statusLabel, Graphics.TEXT_JUSTIFY_CENTER);

        // Indice de Risco em destaque no centro
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 34) / 100, Graphics.FONT_NUMBER_MEDIUM, risk.toString() + "%", Graphics.TEXT_JUSTIFY_CENTER);

        dc.setColor(0x64748B, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 52) / 100, Graphics.FONT_XTINY, "RISCO (Limiar " + engine.alertThreshold.toString() + "%)", Graphics.TEXT_JUSTIFY_CENTER);

        // Linha de metricas: FC | VFC | MOV
        var metricYLabel = (h * 63) / 100;
        var metricYVal   = (h * 70) / 100;
        var col1 = (w * 23) / 100;
        var col2 = cx;
        var col3 = (w * 77) / 100;

        dc.setColor(0x94A3B8, Graphics.COLOR_TRANSPARENT);
        dc.drawText(col1, metricYLabel, Graphics.FONT_XTINY, "FC", Graphics.TEXT_JUSTIFY_CENTER);
        dc.drawText(col2, metricYLabel, Graphics.FONT_XTINY, "VFC", Graphics.TEXT_JUSTIFY_CENTER);
        dc.drawText(col3, metricYLabel, Graphics.FONT_XTINY, "PULSO", Graphics.TEXT_JUSTIFY_CENTER);

        dc.setColor(0xF87171, Graphics.COLOR_TRANSPARENT);
        dc.drawText(col1, metricYVal, Graphics.FONT_SMALL, engine.lastHr.toString(), Graphics.TEXT_JUSTIFY_CENTER);

        dc.setColor(0x38BDF8, Graphics.COLOR_TRANSPARENT);
        dc.drawText(col2, metricYVal, Graphics.FONT_SMALL, engine.lastHrv.toString() + "ms", Graphics.TEXT_JUSTIFY_CENTER);

        dc.setColor(0x34D399, Graphics.COLOR_TRANSPARENT);
        dc.drawText(col3, metricYVal, Graphics.FONT_SMALL, engine.lastMovement.toString() + "%", Graphics.TEXT_JUSTIFY_CENTER);

        // Rodape: Modo ativo + dica de menu
        dc.setColor(0x64748B, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 84) / 100, Graphics.FONT_XTINY, sensors.getDemoLabel() + " | MENU", Graphics.TEXT_JUSTIFY_CENTER);
    }
}
