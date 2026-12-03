import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

/**
 * NarcoSense Garmin — Desafio Tatil 1 -> 2 -> 3 diretamente no ecra AMOLED do FR 965
 * ----------------------------------------------------------------------------------
 * O utilizador pode desativar o alerta de duas formas:
 *  - Toque no ecra na sequencia 1 -> 2 -> 3
 *  - Botoes fisicos (util em caso de sonolencia): UP (1) -> START/SELECT (2) -> DOWN (3)
 *  - Botao BACK ou toque em "FALSO ALARME" regista falso positivo e sobe o limiar (+3%).
 */
class NarcoChallengeView extends WatchUi.View {

    private var _engine as NarcoEngine;
    private var _alerts as NarcoAlertManager;
    public var nextStep as Number = 1; // 1, 2, 3

    // Geometria calculada dinamicamente no onUpdate para o Delegate de toque
    public var btnRadius as Number = 42;
    public var btn1X as Number = 110;
    public var btn1Y as Number = 235;
    public var btn2X as Number = 227;
    public var btn2Y as Number = 235;
    public var btn3X as Number = 344;
    public var btn3Y as Number = 235;
    public var falseYMin as Number = 340;

    public function initialize(engine as NarcoEngine, alerts as NarcoAlertManager) {
        View.initialize();
        _engine = engine;
        _alerts = alerts;
    }

    public function onUpdate(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = h / 2;

        // Fundo dinamico conforme o nivel de escalonamento (N3 pisca se visual ativo)
        var lvl = _alerts.level;
        var bgColor = 0x1A0B0E;
        var accentColor = 0xF59E0B; // Ambar N1
        if (lvl == 2) {
            bgColor = 0x2A090E;
            accentColor = 0xEF4444; // Vermelho N2
        } else if (lvl >= 3) {
            var flash = _alerts.visualEnabled && ((_alerts.elapsedSec % 2) == 0);
            bgColor = flash ? 0x7F1D1D : 0x1C0609;
            accentColor = 0xFF3B30; // Vermelho critico N3
        }

        dc.setColor(bgColor, bgColor);
        dc.clear();

        // Anel exterior de alerta
        dc.setPenWidth(10);
        dc.setColor(accentColor, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(cx, cy, (w / 2) - 8);

        // Cabecalho: Nivel + Tempo decorrido
        var headerText = "ALERTA N1";
        if (lvl == 2) {
            headerText = "ALERTA N2";
        } else if (lvl == 3) {
            headerText = "ALERTA N3!";
        } else if (lvl >= 4) {
            headerText = "EMERGENCIA";
        }

        dc.setColor(accentColor, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 11) / 100, Graphics.FONT_SMALL, headerText, Graphics.TEXT_JUSTIFY_CENTER);

        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        var subText = _alerts.elapsedSec.toString() + "s  |  FC " + _engine.lastHr.toString() + " bpm";
        dc.drawText(cx, (h * 21) / 100, Graphics.FONT_XTINY, subText, Graphics.TEXT_JUSTIFY_CENTER);

        // Instrucao
        dc.setColor(0xCBD5E1, Graphics.COLOR_TRANSPARENT);
        var prompt = (lvl >= 4) ? "Contacto notificado" : "Toca: 1 -> 2 -> 3";
        dc.drawText(cx, (h * 30) / 100, Graphics.FONT_XTINY, prompt, Graphics.TEXT_JUSTIFY_CENTER);

        // 3 Botoes circulares 1, 2, 3
        btnRadius = (w * 11) / 100;
        var rowY = (h * 54) / 100;
        var spacing = (w * 26) / 100;
        btn1X = cx - spacing;
        btn1Y = rowY;
        btn2X = cx;
        btn2Y = rowY;
        btn3X = cx + spacing;
        btn3Y = rowY;

        drawStepButton(dc, btn1X, btn1Y, btnRadius, 1);
        drawStepButton(dc, btn2X, btn2Y, btnRadius, 2);
        drawStepButton(dc, btn3X, btn3Y, btnRadius, 3);

        // Barra inferior: Falso Alarme (toque ou botao BACK)
        falseYMin = (h * 73) / 100;
        var pillW = (w * 54) / 100;
        var pillH = (h * 11) / 100;
        var pillX = cx - (pillW / 2);
        var pillY = (h * 76) / 100;

        dc.setColor(0x1E293B, Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(pillX, pillY, pillW, pillH, 16);
        dc.setPenWidth(2);
        dc.setColor(0x64748B, Graphics.COLOR_TRANSPARENT);
        dc.drawRoundedRectangle(pillX, pillY, pillW, pillH, 16);

        dc.setColor(0xE2E8F0, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, pillY + (pillH / 2), Graphics.FONT_XTINY, "FALSO ALARME",
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    private function drawStepButton(dc as Graphics.Dc, x as Number, y as Number, r as Number, stepNum as Number) as Void {
        var done = stepNum < nextStep;
        var current = stepNum == nextStep;

        var fillCol = 0x1E293B;
        var borderCol = 0x475569;
        var textCol = 0x94A3B8;

        if (done) {
            fillCol = 0x065F46;
            borderCol = 0x10B981;
            textCol = Graphics.COLOR_WHITE;
        } else if (current) {
            fillCol = 0x0E7490;
            borderCol = 0x22D3EE;
            textCol = Graphics.COLOR_WHITE;
        }

        dc.setColor(fillCol, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x, y, r);
        dc.setPenWidth(current ? 4 : 2);
        dc.setColor(borderCol, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(x, y, r);

        dc.setColor(textCol, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, Graphics.FONT_MEDIUM, stepNum.toString(),
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }
}

class NarcoChallengeDelegate extends WatchUi.BehaviorDelegate {

    private var _view as NarcoChallengeView;
    private var _engine as NarcoEngine;
    private var _alerts as NarcoAlertManager;
    private var _onResolved as Method;

    public function initialize(
        view as NarcoChallengeView,
        engine as NarcoEngine,
        alerts as NarcoAlertManager,
        onResolved as Method
    ) {
        BehaviorDelegate.initialize();
        _view = view;
        _engine = engine;
        _alerts = alerts;
        _onResolved = onResolved;
    }

    // Toque no ecra AMOLED do FR 965
    public function onTap(clickEvent as WatchUi.ClickEvent) as Boolean {
        var coords = clickEvent.getCoordinates();
        var tx = coords[0];
        var ty = coords[1];

        // Zona inferior -> Falso Alarme
        if (ty >= _view.falseYMin) {
            handleFalseAlarm();
            return true;
        }

        var hitR = _view.btnRadius + 14;
        if (isInside(tx, ty, _view.btn1X, _view.btn1Y, hitR)) {
            handleStepInput(1);
            return true;
        }
        if (isInside(tx, ty, _view.btn2X, _view.btn2Y, hitR)) {
            handleStepInput(2);
            return true;
        }
        if (isInside(tx, ty, _view.btn3X, _view.btn3Y, hitR)) {
            handleStepInput(3);
            return true;
        }
        return true;
    }

    // Botoes fisicos: UP=1, SELECT=2, DOWN=3
    public function onPreviousPage() as Boolean {
        handleStepInput(1);
        return true;
    }

    public function onSelect() as Boolean {
        handleStepInput(2);
        return true;
    }

    public function onNextPage() as Boolean {
        handleStepInput(3);
        return true;
    }

    // Botao BACK -> Falso Alarme (evita fechar o alerta acidentalmente sem registar)
    public function onBack() as Boolean {
        handleFalseAlarm();
        return true;
    }

    private function handleStepInput(step as Number) as Void {
        if (step == _view.nextStep) {
            _view.nextStep += 1;
            if (_view.nextStep > 3) {
                _alerts.playConfirmFeedback();
                _alerts.stopAlert();
                _engine.resetStreak();
                _onResolved.invoke();
                WatchUi.popView(WatchUi.SLIDE_DOWN);
                return;
            }
        } else {
            // Sequencia errada -> reinicia desafio para garantir vigilia real
            _view.nextStep = 1;
        }
        WatchUi.requestUpdate();
    }

    private function handleFalseAlarm() as Void {
        _alerts.playConfirmFeedback();
        _alerts.stopAlert();
        _engine.recordFalseAlarm();
        _onResolved.invoke();
        WatchUi.popView(WatchUi.SLIDE_DOWN);
    }

    private function isInside(tx as Number, ty as Number, cx as Number, cy as Number, r as Number) as Boolean {
        var dx = tx - cx;
        var dy = ty - cy;
        return (dx * dx + dy * dy) <= (r * r);
    }
}
