# Guia Prático — Instalar a *NarcoSense* e Ligar ao Amazfit GTR 2

## 1. Porque usamos uma Arquitetura Híbrida no Amazfit GTR 2?
O **Amazfit GTR 2** possui excelentes sensores (sensor ótico PPG BioTracker 2, acelerómetro de 6 eixos, ecrã 1.39" AMOLED, motor de vibração e altifalante), mas utiliza um **sistema operativo proprietário fechado (Amazfit RTOS)** — o fabricante só abriu suporte a mini-apps de terceiros (*Zepp OS*) a partir do **GTR 3**.

Por isso, a **NarcoSense** funciona de duas formas complementares (ambas com a mesma interface):
1. **App Android (`NarcoSense.apk`)** — instalada no telemóvel Android:
   - Pode manter a monitorização do acelerómetro do telemóvel em segundo plano;
   - Lê FC real de sensores que exponham o serviço Bluetooth padrão `0x180D`;
   - O emparelhamento normal do **Amazfit GTR 2** com Zepp não garante esse serviço. Para a leitura direta pela NarcoSense, o relógio tem de permitir a partilha de FC com terceiros; essa opção pode ser ativada através do Gadgetbridge.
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

No ecrã Monitor, **«Ligar Relógio (BLE)»** lê sensores BLE que exponham o serviço padrão `0x180D` e as notificações `0x2A37`. O Gadgetbridge lista o **Amazfit GTR 2/2e** como suportado e inclui uma definição para partilhar FC em tempo real com apps de terceiros. Com essa definição ativada, a NarcoSense usa a ligação BLE direta que já tem; não é necessário copiar código do Gadgetbridge para o projeto.

### Configuração no telemóvel (com ou sem root)
1. Instala o [Gadgetbridge](https://gadgetbridge.org/) pela fonte oficial indicada no site e mantém o relógio associado à Zepp enquanto obténs a chave de autenticação. **Não desvincules nem restaures o relógio**, pois isso invalida a chave.
2. Adiciona o GTR 2 ao Gadgetbridge seguindo o [guia oficial de emparelhamento Huami](https://gadgetbridge.org/basics/pairing/huami-xiaomi-server/). Com root, a chave pode ser lida na base de dados da Zepp. **Sem root**, usa um dos métodos de obtenção da chave Huami descritos nesse guia (por exemplo, `huafetcher`/`huami-token`, que pedem autenticação na conta do fornecedor); em certos casos também é possível ler a chave nos registos de apps compatíveis, sem root. Não entregues a palavra-passe a terceiros, e introduz a chave apenas no Gadgetbridge — nunca a publiques nem a coloques neste repositório.
3. No Gadgetbridge, abre as definições específicas do GTR 2 → **Ligação/Connection** → ativa **«3rd party realtime HR access»** e **«Visible while connected»**. Deixa o Gadgetbridge ligar ao relógio para gravar as definições; depois pode ficar fechado, pois o relógio passa a anunciar FC por BLE.
4. Para haver valores, inicia um treino no relógio **ou** ativa **FC ao longo do dia / Whole day HR measurement** nas definições de saúde do Gadgetbridge (se disponível no firmware). Fecha a Zepp para evitar que concorra pela ligação Bluetooth; não desvincules o relógio da Zepp.
5. Abre a NarcoSense → **Monitor → Ligar Relógio (BLE)** → escolhe o GTR 2. A etiqueta deve indicar FC em tempo real; se disser **«Sem FC real»**, confirma os dois controlos, mantém o treino ativo ou a medição ao longo do dia ligada e volta a ligar o relógio. Os números de demonstração nunca contam como leitura real.

O suporte e a opção de FC de terceiros estão documentados pelo [Gadgetbridge para o GTR 2](https://gadgetbridge.org/gadgets/wearables/amazfit/) e a [integração com apps desportivas](https://gadgetbridge.org/basics/integrations/sports/). A leitura real ainda precisa de ser confirmada neste exemplar/firmware.

---

## 5. Como Usar na Apresentação de 11 de Dezembro (Windows / Projetor)
1. No computador Windows da sala, abre `web/index.html` no Google Chrome ou Microsoft Edge (ou abre o link online caso decidam ativar GitHub Pages).
2. Usa o painel **«Modo Demonstração para Apresentação»** para demonstrar em menos de 2 minutos:
   - **Estudo Quieto** → prova visual da proteção anti-falso positivo;
   - **Alerta Crítico** → escalonamento N1 → N2 → N3 + **Desafio Tátil (1 → 2 → 3)**;
   - **Contacto de Emergência** (com *Modo Simulação Segura* ligado!).
3. *(Plano B)*: Grava um vídeo curto (45–60 s) com o telemóvel a mostrar o Amazfit GTR 2 a vibrar no pulso com o alerta da NarcoSense, para colocares num slide do Canva caso haja algum contratempo técnico na aula!
