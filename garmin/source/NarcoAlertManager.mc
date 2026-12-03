import Toybox.Application.Storage;
import Toybox.Attention;
import Toybox.Communications;
import Toybox.Lang;

class NarcoCommListener extends Communications.ConnectionListener {
    public function initialize() {
        ConnectionListener.initialize();
    }

    public function onComplete() as Void {
    }

    public function onError() as Void {
    }
}

/**
 * NarcoSense Garmin — Gestor de Estimulos Sensoriais e Escalonamento (N1 -> N2 -> N3 -> Emergencia)
 * -------------------------------------------------------------------------------------------------
 * Usa diretamente o motor haptico e o altifalante/beeper do Forerunner 965:
 *  - Nivel 1 (0-10s):  Vibracao ritmica moderada + anel ambar
 *  - Nivel 2 (10-20s): Vibracao forte pulsada + tom sonoro + anel vermelho
 *  - Nivel 3 (>20s):   Vibracao maxima continua + alarme sonoro + ecra intermitente
 *  - Emergencia (>35s): Envia alerta para o telemovel emparelhado via Connect IQ Communications
 */
class NarcoAlertManager {

    private const KEY_VIB    = "ns_cfg_vib";
    private const KEY_SOUND  = "ns_cfg_sound";
    private const KEY_VISUAL = "ns_cfg_visual";

    public var vibEnabled as Boolean = true;
    public var soundEnabled as Boolean = true;
    public var visualEnabled as Boolean = true;

    public var isActive as Boolean = false;
    public var elapsedSec as Number = 0;
    public var level as Number = 0; // 0=inativo, 1=N1, 2=N2, 3=N3, 4=Emergencia
    public var emergencySent as Boolean = false;

    public function initialize() {
        loadSettings();
    }

    private function loadSettings() as Void {
        var v = Storage.getValue(KEY_VIB);
        if (v instanceof Boolean) { vibEnabled = v; }
        var s = Storage.getValue(KEY_SOUND);
        if (s instanceof Boolean) { soundEnabled = s; }
        var vis = Storage.getValue(KEY_VISUAL);
        if (vis instanceof Boolean) { visualEnabled = vis; }
    }

    public function saveSettings() as Void {
        // Garantia de seguranca: nunca permitir desligar todos os estimulos em simultaneo
        if (!vibEnabled && !soundEnabled && !visualEnabled) {
            vibEnabled = true;
        }
        Storage.setValue(KEY_VIB, vibEnabled);
        Storage.setValue(KEY_SOUND, soundEnabled);
        Storage.setValue(KEY_VISUAL, visualEnabled);
    }

    public function startAlert() as Void {
        isActive = true;
        elapsedSec = 0;
        level = 1;
        emergencySent = false;
        fireStimuliForLevel(1);
    }

    public function stopAlert() as Void {
        isActive = false;
        elapsedSec = 0;
        level = 0;
        emergencySent = false;
    }

    /**
     * Chamado a cada 1 segundo enquanto o alerta esta ativo.
     */
    public function tickAlert(hr as Number, hrv as Number, risk as Number) as Void {
        if (!isActive) {
            return;
        }
        elapsedSec += 1;

        var newLevel = 1;
        if (elapsedSec >= 35) {
            newLevel = 4;
        } else if (elapsedSec >= 20) {
            newLevel = 3;
        } else if (elapsedSec >= 10) {
            newLevel = 2;
        }
        level = newLevel;

        // Dispara estimulos periodicamente conforme o nivel
        if (level == 1 && (elapsedSec % 4 == 0)) {
            fireStimuliForLevel(1);
        } else if (level == 2 && (elapsedSec % 3 == 0)) {
            fireStimuliForLevel(2);
        } else if (level >= 3 && (elapsedSec % 2 == 0)) {
            fireStimuliForLevel(3);
        }

        // Aos 35s sem resposta, envia notificacao de emergencia para o telemovel
        if (level == 4 && !emergencySent) {
            emergencySent = true;
            sendEmergencyToPhone(hr, hrv, risk);
        }
    }

    public function fireStimuliForLevel(lvl as Number) as Void {
        if (vibEnabled && (Attention has :vibrate)) {
            var pattern as Array<Attention.VibeProfile>;
            if (lvl == 1) {
                pattern = [
                    new Attention.VibeProfile(65, 220),
                    new Attention.VibeProfile(0, 140),
                    new Attention.VibeProfile(65, 220)
                ];
            } else if (lvl == 2) {
                pattern = [
                    new Attention.VibeProfile(90, 300),
                    new Attention.VibeProfile(0, 110),
                    new Attention.VibeProfile(90, 300),
                    new Attention.VibeProfile(0, 110),
                    new Attention.VibeProfile(90, 300)
                ];
            } else {
                pattern = [
                    new Attention.VibeProfile(100, 420),
                    new Attention.VibeProfile(0, 90),
                    new Attention.VibeProfile(100, 420),
                    new Attention.VibeProfile(0, 90),
                    new Attention.VibeProfile(100, 420),
                    new Attention.VibeProfile(0, 90),
                    new Attention.VibeProfile(100, 420)
                ];
            }
            Attention.vibrate(pattern);
        }

        if (soundEnabled && (Attention has :playTone)) {
            if (lvl == 2) {
                Attention.playTone(Attention.TONE_ALERT_HI);
            } else if (lvl >= 3) {
                Attention.playTone(Attention.TONE_ALARM);
            }
        }
    }

    public function playConfirmFeedback() as Void {
        if (Attention has :vibrate) {
            Attention.vibrate([new Attention.VibeProfile(50, 120)]);
        }
        if (soundEnabled && (Attention has :playTone)) {
            Attention.playTone(Attention.TONE_SUCCESS);
        }
    }

    private function sendEmergencyToPhone(hr as Number, hrv as Number, risk as Number) as Void {
        try {
            var payload = {
                "type" => "NARCOSENSE_EMERGENCY",
                "source" => "Garmin FR965",
                "elapsedSec" => elapsedSec,
                "hr" => hr,
                "hrv" => hrv,
                "risk" => risk,
                "message" => "Alerta NarcoSense: episodio sem resposta ha >35s no Garmin FR 965."
            };
            Communications.transmit(payload, null, new NarcoCommListener());
        } catch (ex) {
            // Sem telemovel ligado no momento: o alerta visual/sonoro mantem-se no pulso
        }
    }
}
