import Toybox.Lang;
import Toybox.WatchUi;

/**
 * NarcoSense Garmin — Controlos e Menu do Forerunner 965
 * ------------------------------------------------------
 * - Botao MENU (long-press UP) ou SELECT (START): abre o Menu principal
 * - Permite calibrar linha de base (10s), testar alerta N1-N3, alternar entre
 *   Sensores Reais do FR 965 e cenarios de Demonstracao, e configurar estimulos.
 */
class NarcoMonitorDelegate extends WatchUi.BehaviorDelegate {

    private var _view as NarcoMonitorView;

    public function initialize(view as NarcoMonitorView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    public function onMenu() as Boolean {
        openMainMenu();
        return true;
    }

    public function onSelect() as Boolean {
        openMainMenu();
        return true;
    }

    private function openMainMenu() as Void {
        var menu = new WatchUi.Menu2({ :title => "NarcoSense FR965" });

        menu.addItem(new WatchUi.MenuItem(
            "Calibrar Basal (10s)",
            "Base: " + _view.engine.baselineHr.toString() + " bpm / " + _view.engine.baselineHrv.toString() + " ms",
            :calibrate,
            null
        ));

        menu.addItem(new WatchUi.MenuItem(
            "Testar Alerta",
            "N1-N3 + Desafio 1-2-3",
            :test_alert,
            null
        ));

        menu.addItem(new WatchUi.MenuItem(
            "Sensores Reais FR965",
            _view.sensors.isDemoMode ? "Inativo" : "Ativo (FC+VFC+Pulso)",
            :mode_real,
            null
        ));

        menu.addItem(new WatchUi.MenuItem(
            "Demo: Estudo Quieto",
            "Prova anti-falso positivo",
            :demo_study,
            null
        ));

        menu.addItem(new WatchUi.MenuItem(
            "Demo: Sonolencia",
            "Queda FC + imobilidade",
            :demo_drowsy,
            null
        ));

        menu.addItem(new WatchUi.MenuItem(
            "Demo: Crise Critica",
            "Disparo rapido N1-N3",
            :demo_attack,
            null
        ));

        menu.addItem(new WatchUi.ToggleMenuItem(
            "Vibracao",
            "Motor haptico N1-N3",
            :toggle_vib,
            _view.alerts.vibEnabled,
            null
        ));

        menu.addItem(new WatchUi.ToggleMenuItem(
            "Som / Alarme",
            "Tons N2 e N3",
            :toggle_sound,
            _view.alerts.soundEnabled,
            null
        ));

        menu.addItem(new WatchUi.ToggleMenuItem(
            "Alerta Visual",
            "Flash ecra AMOLED N3",
            :toggle_visual,
            _view.alerts.visualEnabled,
            null
        ));

        menu.addItem(new WatchUi.MenuItem(
            "Repor Limiar (65%)",
            "Falsos alarmes: " + _view.engine.falseAlarmsCount.toString(),
            :reset_threshold,
            null
        ));

        WatchUi.pushView(menu, new NarcoMenuDelegate(_view), WatchUi.SLIDE_UP);
    }
}

class NarcoMenuDelegate extends WatchUi.Menu2InputDelegate {

    private var _view as NarcoMonitorView;

    public function initialize(view as NarcoMonitorView) {
        Menu2InputDelegate.initialize();
        _view = view;
    }

    public function onSelect(item as WatchUi.MenuItem) as Void {
        var id = item.getId();

        if (id == :calibrate) {
            _view.engine.startCalibration(10);
            WatchUi.popView(WatchUi.SLIDE_DOWN);
        } else if (id == :test_alert) {
            WatchUi.popView(WatchUi.SLIDE_DOWN);
            _view.triggerManualTestAlert();
        } else if (id == :mode_real) {
            _view.sensors.setDemoMode(false, :awake);
            _view.engine.resetStreak();
            WatchUi.popView(WatchUi.SLIDE_DOWN);
        } else if (id == :demo_study) {
            _view.sensors.setDemoMode(true, :study);
            _view.engine.resetStreak();
            WatchUi.popView(WatchUi.SLIDE_DOWN);
        } else if (id == :demo_drowsy) {
            _view.sensors.setDemoMode(true, :drowsy);
            _view.engine.resetStreak();
            WatchUi.popView(WatchUi.SLIDE_DOWN);
        } else if (id == :demo_attack) {
            _view.sensors.setDemoMode(true, :attack);
            _view.engine.resetStreak();
            WatchUi.popView(WatchUi.SLIDE_DOWN);
        } else if (id == :toggle_vib && item instanceof WatchUi.ToggleMenuItem) {
            _view.alerts.vibEnabled = item.isEnabled();
            _view.alerts.saveSettings();
        } else if (id == :toggle_sound && item instanceof WatchUi.ToggleMenuItem) {
            _view.alerts.soundEnabled = item.isEnabled();
            _view.alerts.saveSettings();
        } else if (id == :toggle_visual && item instanceof WatchUi.ToggleMenuItem) {
            _view.alerts.visualEnabled = item.isEnabled();
            _view.alerts.saveSettings();
        } else if (id == :reset_threshold) {
            _view.engine.resetThresholds();
            WatchUi.popView(WatchUi.SLIDE_DOWN);
        }
    }

    public function onBack() as Void {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
    }
}
