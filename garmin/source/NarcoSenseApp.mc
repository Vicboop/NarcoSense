import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

/**
 * NarcoSense Garmin — Ponto de Entrada da Watch App (Connect IQ)
 * Alvo principal: Garmin Forerunner 965 (fr965)
 */
class NarcoSenseApp extends Application.AppBase {

    private var _engine as NarcoEngine or Null = null;
    private var _sensors as NarcoSensorHub or Null = null;
    private var _alerts as NarcoAlertManager or Null = null;

    public function initialize() {
        AppBase.initialize();
    }

    public function onStart(state as Dictionary?) as Void {
        _engine = new NarcoEngine();
        _sensors = new NarcoSensorHub();
        _alerts = new NarcoAlertManager();
    }

    public function onStop(state as Dictionary?) as Void {
        if (_sensors != null) {
            _sensors.stop();
        }
    }

    public function getInitialView() as [Views] or [Views, InputDelegates] {
        var view = new NarcoMonitorView(_engine, _sensors, _alerts);
        var delegate = new NarcoMonitorDelegate(view);
        return [view, delegate];
    }
}
