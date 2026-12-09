# Guia Prático — Instalar a *NarcoSense* e Ligar ao Amazfit GTR 2

## 1. Porque usamos uma Arquitetura Híbrida no Amazfit GTR 2?
O **Amazfit GTR 2** possui excelentes sensores (sensor ótico PPG BioTracker 2, acelerómetro de 6 eixos, ecrã 1.39" AMOLED, motor de vibração e altifalante), mas utiliza um **sistema operativo proprietário fechado (Amazfit RTOS)** — o fabricante só abriu suporte a mini-apps de terceiros (*Zepp OS*) a partir do **GTR 3**.

Por isso, a **NarcoSense** funciona de duas formas complementares (ambas com a mesma interface):
1. **App Android (`NarcoSense.apk`)** — instalada no telemóvel Android:
   - Pode manter a monitorização do acelerómetro do telemóvel em segundo plano;
   - Lê FC real de sensores que exponham o serviço Bluetooth padrão `0x180D`;
   - O emparelhamento normal do **Amazfit GTR 2** com Zepp não garante esse serviço: o relógio usa comunicação própria e a versão atual da NarcoSense ainda não implementa o protocolo de autenticação Amazfit.
   - As notificações podem chegar ao pulso se o Zepp estiver configurado para encaminhar notificações da NarcoSense; isso não significa que a app esteja a ler FC do relógio.
2. **Versão Web / PWA (`web/index.html`)** — abre instantaneamente em **Windows, iPhone ou Android** para testar em grupo e projetar no quadro na apresentação de 11 de dezembro!

---

## 2. Como Instalar `NarcoSense.apk` no Android
1. Transfere o ficheiro `NarcoSense-latest.apk` (da pasta de artefactos do **GitHub Actions** ou do ficheiro compilado `NarcoSense.apk`) para o telemóvel Android.
2. Toca no ficheiro `.apk` e autoriza *«Instalar apps de fontes desconhecidas»* se pedido.
3. Ao abrir a **NarcoSense**, aceita as permissões de **Bluetooth** e **Notificações** (necessárias para o BLE e para o serviço 24h).

---

## 3. Alertas no Amazfit GTR 2
### Opção A (Mais fácil e 100% fiável — com a app oficial Zepp)
1. Garante que o Amazfit GTR 2 está emparelhado normalmente na app **Zepp** no Android.
2. Na app **Zepp**, vai a:  
   **Perfil → Amazfit GTR 2 → Notificações e Lembretes → Alertas de aplicações**.
3. Ativa os **Alertas de aplicações** e marca a app **NarcoSense** na lista!
4. Na app **Zepp → Perfil → Amazfit GTR 2 → Vibração**, podes escolher um padrão de vibração forte para alertas de aplicações.
5. Testa uma notificação do Android com a app desbloqueada. A entrega e vibração dependem das opções de notificações da Zepp e do relógio.

## 4. Leitura de frequência cardíaca

No ecrã Monitor, **«Ligar Relógio (BLE)»** lê apenas sensores BLE que anunciem o serviço padrão `0x180D` e permitam notificações da característica `0x2A37`. Um relógio emparelhado pode aparecer na lista e, mesmo assim, não fornecer esses dados. A app agora mostra **«Sem FC real»** nesse caso; os números apresentados ficam identificados como demonstração.

O **Amazfit GTR 2 não é uma cinta BLE padrão**. Uma ponte comunitária chamada [Amazfit HR Relay](https://github.com/abliveira/AmazfitHRRelay) reporta testes parciais com este relógio, mas requer MAC, chave de autenticação Zepp e uma atividade iniciada. Essa ponte anuncia a FC do telefone para outra aplicação/dispositivo; não integra automaticamente com a NarcoSense neste mesmo telefone. Para ler FC do GTR 2 dentro da NarcoSense é necessária uma integração nativa com o protocolo Amazfit (ou uma ponte local entre apps); selecionar o relógio emparelhado no seletor genérico não basta.

Para verificar uma cinta ou sensor BLE padrão, ativa Bluetooth, concede a permissão de procura quando pedida e seleciona o sensor. A etiqueta só passa a **«Relógio Ligado»** depois de a app conseguir ativar as notificações `0x2A37`.

---

## 5. Como Usar na Apresentação de 11 de Dezembro (Windows / Projetor)
1. No computador Windows da sala, abre `web/index.html` no Google Chrome ou Microsoft Edge (ou abre o link online caso decidam ativar GitHub Pages).
2. Usa o painel **«Modo Demonstração para Apresentação»** para demonstrar em menos de 2 minutos:
   - **Estudo Quieto** → prova visual da proteção anti-falso positivo;
   - **Alerta Crítico** → escalonamento N1 → N2 → N3 + **Desafio Tátil (1 → 2 → 3)**;
   - **Contacto de Emergência** (com *Modo Simulação Segura* ligado!).
3. *(Plano B)*: Grava um vídeo curto (45–60 s) com o telemóvel a mostrar o Amazfit GTR 2 a vibrar no pulso com o alerta da NarcoSense, para colocares num slide do Canva caso haja algum contratempo técnico na aula!
