# Guia Prático — Instalar a *NarcoSense* e Ligar ao Amazfit GTR 2

## 1. Porque usamos uma Arquitetura Híbrida no Amazfit GTR 2?
O **Amazfit GTR 2** possui excelentes sensores (sensor ótico PPG BioTracker 2, acelerómetro de 6 eixos, ecrã 1.39" AMOLED, motor de vibração e altifalante), mas utiliza um **sistema operativo proprietário fechado (Amazfit RTOS)** — o fabricante só abriu suporte a mini-apps de terceiros (*Zepp OS*) a partir do **GTR 3**.

Por isso, a **NarcoSense** funciona de duas formas complementares (ambas com a mesma interface):
1. **App Android (`NarcoSense.apk`)** — instalada no telemóvel Android emparelhado com o Amazfit GTR 2:
   - Corre **24h em segundo plano** (*Foreground Service*);
   - Lê a frequência cardíaca real via **Bluetooth BLE (`0x180D`)** e o acelerómetro nativo;
   - Dispara **notificações de prioridade máxima** que fazem o **Amazfit GTR 2 vibrar e mostrar o alerta diretamente no ecrã do pulso**!
2. **Versão Web / PWA (`web/index.html`)** — abre instantaneamente em **Windows, iPhone ou Android** para testar em grupo e projetar no quadro na apresentação de 11 de dezembro!

---

## 2. Como Instalar `NarcoSense.apk` no Android
1. Transfere o ficheiro `NarcoSense-latest.apk` (da pasta de artefactos do **GitHub Actions** ou do ficheiro compilado `NarcoSense.apk`) para o telemóvel Android.
2. Toca no ficheiro `.apk` e autoriza *«Instalar apps de fontes desconhecidas»* se pedido.
3. Ao abrir a **NarcoSense**, aceita as permissões de **Bluetooth** e **Notificações** (necessárias para o BLE e para o serviço 24h).

---

## 3. Como Fazer o Amazfit GTR 2 Vibrar e Mostrar Alertas da *NarcoSense*
### Opção A (Mais fácil e 100% fiável — com a app oficial Zepp)
1. Garante que o Amazfit GTR 2 está emparelhado normalmente na app **Zepp** no Android.
2. Na app **Zepp**, vai a:  
   **Perfil → Amazfit GTR 2 → Notificações e Lembretes → Alertas de aplicações**.
3. Ativa os **Alertas de aplicações** e marca a app **NarcoSense** na lista!
4. Na app **Zepp → Perfil → Amazfit GTR 2 → Vibração**, podes escolher um padrão de vibração forte para alertas de aplicações.
5. **Testa agora:** abre a **NarcoSense**, vai a **Definições → Testar Todos** (ou **Monitor → Testar Alerta**). O teu **Amazfit GTR 2 vai vibrar e mostrar o alerta no ecrã AMOLED!**

### Opção B (Para leitura de Frequência Cardíaca por Bluetooth BLE em tempo real)
1. No **Amazfit GTR 2** / app **Zepp**, ativa a opção **«Detetável»** e **«Partilha de frequência cardíaca / Activity Heart Rate Sharing»** (nas definições do dispositivo / durante uma sessão de atividade).
2. Abre a **NarcoSense** e carrega em **«Ligar GTR 2 (BLE)»**.
3. A app liga-se automaticamente ao serviço Bluetooth SIG `0x180D` (Heart Rate Service) e começa a receber os batimentos em tempo real!
4. *(Opcional avançado para Android com Root)*: Se usares **Gadgetbridge** (open-source, compatível com Amazfit GTR 2 com *auth key* extraível da pasta `/data/data/com.huami.watch.hmwatchmanager/` no Android com root), o Gadgetbridge também suporta reencaminhamento de notificações da NarcoSense sem depender da nuvem da Zepp.

---

## 4. Como Usar na Apresentação de 11 de Dezembro (Windows / Projetor)
1. No computador Windows da sala, abre `web/index.html` no Google Chrome ou Microsoft Edge (ou abre o link online caso decidam ativar GitHub Pages).
2. Usa o painel **«Modo Demonstração para Apresentação»** para demonstrar em menos de 2 minutos:
   - **Estudo Quieto** → prova visual da proteção anti-falso positivo;
   - **Alerta Crítico** → escalonamento N1 → N2 → N3 + **Desafio Tátil (1 → 2 → 3)**;
   - **Contacto de Emergência** (com *Modo Simulação Segura* ligado!).
3. *(Plano B)*: Grava um vídeo curto (45–60 s) com o telemóvel a mostrar o Amazfit GTR 2 a vibrar no pulso com o alerta da NarcoSense, para colocares num slide do Canva caso haja algum contratempo técnico na aula!
