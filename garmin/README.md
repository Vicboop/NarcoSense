# NarcoSense para Garmin (Connect IQ — Forerunner 965)

Versão nativa e independente da **NarcoSense** escrita em **Monkey C** para o **Garmin Forerunner 965 (`fr965`)**.  
*(A versão original Web/Android em `web/` e `android/` não foi alterada.)*

---

## O que esta versão faz diretamente no pulso
1. **Sensores Nativos do Forerunner 965 (`NarcoSensorHub.mc`):**
   - **Frequência Cardíaca (FC)** contínua do sensor ótico Elevate Gen 4;
   - **Intervalos batimento-a-batimento (`heartBeatIntervals` / RR)** para cálculo real da **VFC (RMSSD)**;
   - **Acelerómetro do pulso a 25 Hz** para medir imobilidade real do braço/pulso (sem depender do telemóvel);
   - **Modo Demonstração integrado** (*Estudo Quieto*, *Sonolência*, *Crise Crítica*) para testes ou apresentação.
2. **Algoritmo Multi-Sensor (`NarcoEngine.mc`):**
   - Port fiel do motor original: calibração de linha de base (10 s) guardada no relógio, fusão FC + VFC + Imobilidade (0–100%), proteção anti-falso positivo (*Estudo Quieto*, teto de 46%), confirmação de 4 s e aprendizagem adaptativa de falsos alarmes (+3% por falso alarme, máximo 82%).
3. **Escalonamento Progressivo N1–N3 + Emergência (`NarcoAlertManager.mc`):**
   - **N1 (0–10 s):** vibração rítmica moderada + anel âmbar;
   - **N2 (10–20 s):** vibração forte pulsada + tom sonoro + anel vermelho;
   - **N3 (>20 s):** vibração máxima + alarme sonoro + ecrã AMOLED intermitente;
   - **Emergência (>35 s sem resposta):** envia payload de emergência para o telemóvel emparelhado via `Communications.transmit()`.
4. **Desafio Tátil `1 → 2 → 3` no Ecrã do Relógio (`NarcoChallengeView.mc`):**
   - Funciona por **toque no ecrã AMOLED** (`1 → 2 → 3`) ou pelos **botões físicos** (`UP` = 1, `START/SELECT` = 2, `DOWN` = 3);
   - Botão `BACK` ou toque em **«FALSO ALARME»** encerra o alerta e sobe automaticamente o limiar adaptativo.

---

## Como Compilar e Testar (Simulador ou Relógio Real)

### 1. Pré-requisitos (gratuitos da Garmin)
1. Instala o **Visual Studio Code** e a extensão oficial **Monkey C** (da Garmin).
2. Descarrega o **Garmin Connect IQ SDK Manager** em https://developer.garmin.com/connect-iq/sdk/.
3. No SDK Manager, instala o **SDK Connect IQ** mais recente (API ≥ 4.2.0) e descarrega o dispositivo **Forerunner 965 (`fr965`)**.
4. Gera uma chave de programador (`.der`) no VS Code: `Ctrl+Shift+P` → **Monkey C: Generate a Developer Key**.

### 2. Correr no Simulador do Forerunner 965
1. Abre a pasta `garmin/` no Visual Studio Code.
2. Carrega em `F5` (ou `Ctrl+Shift+P` → **Monkey C: Build Current Project** e escolhe `fr965`).
3. No simulador, usa **Simulation → FIT Data → Simulate Data** para simular FC/movimento ou abre o **Menu** no relógio (`SELECT` / `UP` longo) e escolhe um dos cenários **Demo**.

### 3. Instalar no teu Garmin Forerunner 965 (Sideload via USB)
1. Compila o ficheiro `.prg` para o dispositivo real:
   - No VS Code: `Ctrl+Shift+P` → **Monkey C: Build for Device** → seleciona **Forerunner 965** e escolhe a pasta de destino (gera `NarcoSense.prg`).
   - Ou por linha de comando:
     ```bash
     monkeyc -d fr965 -f monkey.jungle -o bin/NarcoSense.prg -y /caminho/para/developer_key.der -w
     ```
2. Liga o **Garmin Forerunner 965** ao computador por cabo USB.
3. Copia `NarcoSense.prg` para a pasta **`GARMIN/APPS/`** do relógio.
4. Desliga o cabo USB em segurança e abre **NarcoSense** na lista de atividades/aplicações do FR 965!

---

## Controlos no Forerunner 965
- **Ecrã Principal:** carrega em **`START/SELECT`** ou mantém premido **`UP` (MENU)** para abrir o menu (Calibrar 10s, Testar Alerta, Sensores Reais vs. Demo, Vibração/Som/Visual, Repor Limiar).
- **Durante um Alerta (`1 → 2 → 3`):**
  - Toca por ordem em **1 → 2 → 3** no ecrã, **ou** prime **`UP` → `SELECT` → `DOWN`**;
  - Toca em **«FALSO ALARME»** ou prime **`BACK`** para registar falso alarme.

> **Nota técnica:** No Connect IQ, a leitura contínua a 1 Hz do acelerómetro do pulso e intervalos RR funciona enquanto a app está aberta em **primeiro plano** (ideal para sessões de estudo, aulas ou vigília monitorizada).
