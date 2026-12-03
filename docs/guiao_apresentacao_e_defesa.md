# Guião da Apresentação Oral e Defesa Técnica — *NarcoSense*

**Disciplina:** Biologia 12.º ano · Turma CT4  
**Escola:** Escola Secundária Gago Coutinho  
**Professora:** Ana Huisman  
**Data prevista:** 11 de dezembro de 2026  
**Equipa:** Beatriz David (n.º 2) · Carolina Martins (n.º 3) · Diana Fernandes (n.º 7) · Nicole Oliveiros (n.º 17)  
**Duração sugerida:** 12 a 15 minutos (~3 minutos por elemento) + perguntas

---

## 1. Divisão Equilibrada das Falas (4 Elementos)

> **Dica de ouro:** Todas falam praticamente o mesmo tempo (~3 min), e cada transição liga naturalmente à colega seguinte. Não precisam de decorar texto palavra por palavra — usem estes tópicos como guião natural.

### Parte 1 — Beatriz David (n.º 2) · ~3 min · *Introdução, Narcolepsia e Problema*
- **Slide 1 (Capa + Logótipo `assets/logo/narcosense_logo.png`):** Apresentar o grupo e o projeto *NarcoSense* — uma aplicação experimental para *smartwatches* que monitoriza sinais associados à sonolência e emite estímulos sensoriais.
- **Slide 2 (O que é a Narcolepsia — usar diagrama `01_narcolepsia_tipo1_vs_tipo2.png`):**
  - Doença neurológica crónica em que falha o controlo do ciclo sono-vigília pelo sistema nervoso central, provocando sonolência diurna excessiva e ataques repentinos de sono.
  - **Tipo 1:** tem **cataplexia** (perda súbita de tónus muscular desencadeada por emoções fortes, mas a pessoa continua consciente) e níveis muito baixos de **hipocretina/orexina** no hipotálamo. *(Bónus Biologia 12.º ano: estudos apontam para uma destruição provavelmente **autoimune** destes neurónios em pessoas com o alelo genético **HLA-DQB1\*06:02** — liga diretamente a Imunidade e Património Genético do 12.º ano!)*
  - **Tipo 2:** sonolência diurna excessiva, sem cataplexia e normalmente com hipocretina normal.
- **Slide 3 (Problema e Hipótese):**
  - **Questão-problema:** *Será possível desenvolver uma aplicação para smartwatches que, através da monitorização de parâmetros fisiológicos e de movimento, identifique possíveis sinais associados à sonolência e emita estímulos sensoriais que contribuam para aumentar temporariamente o estado de alerta?*
  - **Hipótese:** Combinar sensores (frequência cardíaca, VFC e movimento) permite detetar padrões compatíveis com quebra de alerta, e emitir estímulos sensoriais reduz o tempo de reação e aumenta temporariamente a atenção.
- *Transição:* «Para percebermos como o relógio consegue interagir com o nosso cérebro, passo a palavra à Carolina.»

---

### Parte 2 — Carolina Martins (n.º 3) · ~3 min · *Biologia do Sono, Estímulos Sensoriais e Lógica Científica*
- **Slide 4 (Sono, Vigília e Sistema Nervoso Autónomo):**
  - O sono e a vigília são regulados pelo sistema nervoso central (hipotálamo e tronco cerebral) e são essenciais na Biologia e na Psicologia (memória, aprendizagem, atenção e emoções).
  - Quando a pessoa começa a ficar sonolenta, o **sistema nervoso autónomo** tende a mudar para maior predomínio **parassimpático**: a **frequência cardíaca (FC) desce ligeiramente**, a **variabilidade da frequência cardíaca (VFC/RMSSD)** altera-se e os **movimentos corporais diminuem** de forma prolongada.
- **Slide 5 (Estímulos Sensoriais — usar diagrama `02_via_recetores_sensoriais_snc.png`):**
  - Os nossos 5 órgãos dos sentidos (**olhos, ouvidos, nariz, língua e pele**) têm recetores sensoriais que convertem estímulos em impulsos nervosos até ao SNC (formação reticular e córtex), reativando temporariamente o estado de alerta.
  - A *NarcoSense* usa **3 estímulos**: vibratório (pele/pulso), visual (ecrã AMOLED) e sonoro (ouvidos/altifalante) — testáveis isoladamente e todos em conjunto.
- **Slide 6 (Como evitamos Falsos Alarmes — Ponto muito valorizado!):**
  - *E se a pessoa estiver simplesmente quieta numa aula ou a estudar?*
  - O algoritmo da *NarcoSense* tem **calibração de linha de base individual** (aprende a FC normal de cada pessoa) e **proteção anti-falso positivo**: imobilidade sozinha **nunca** dispara alerta crítico; é necessária confirmação fisiológica (descida da FC/alteração da VFC) + persistência durante vários segundos!
- *Transição:* «Agora a Diana vai explicar como construímos na prática a aplicação *NarcoSense* para o relógio que tínhamos disponível.»

---

### Parte 3 — Diana Fernandes (n.º 7) · ~3,5 min · *Como Criámos a App e Demonstração ao Vivo!*
- **Slide 7 (Como criámos a app — usar diagrama `03_arquitetura_narcosense_gtr2.png`):**
  - **Transparência técnica (a stora vai ADORAR isto!):** Tínhamos disponível um **Amazfit GTR 2** (Xiaomi/Huami). Ao investigar, descobrimos que o GTR 2 tem ótimos sensores (sensor ótico PPG BioTracker 2, acelerómetro, ecrã AMOLED, vibração e altifalante), mas usa um sistema operativo fechado (RTOS proprietário) que não permite instalar apps diretamente dentro do relógio (só a partir do GTR 3 com Zepp OS).
  - **Solução de engenharia que criámos:** Construímos uma **arquitetura híbrida** — uma **app Android (`NarcoSense.apk`, escrita em Kotlin)** + **interface Web/PWA (HTML, CSS e JavaScript)** que corre o dia todo em segundo plano, recebe dados por **Bluetooth BLE (serviço `0x180D`)** e envia os alertas vibratórios, visuais e sonoros diretamente para o pulso do Amazfit GTR 2!
- **Demonstração ao Vivo (2 minutos — muito visual e segura!):**
  1. Abrir a app (projetada no computador Windows em `web/index.html` ou no Android espelhado + relógio no pulso!).
  2. Mostrar o **Aviso Experimental** e a mudança de idioma **PT / EN**.
  3. Clicar no cenário **«Estudo Quieto»** no Modo Demonstração → mostrar que o movimento cai para ~6%, mas como a FC permanece normal, o índice fica bloqueado abaixo do limiar (**0 falsos alarmes!**).
  4. Clicar em **«Alerta Crítico»** (ou *Testar Alerta*) → mostrar a descida da FC + imobilidade a disparar o **Escalonamento Progressivo (Nível 1 → Nível 2 → Nível 3)** (explicar que **não** criámos «modo silencioso para a sala de aula», porque se o doente tiver uma crise na aula precisa mesmo de acordar!).
  5. Completar o **Desafio Tátil (`1 → 2 → 3`)** → explicar que obriga o cérebro a confirmar atenção real (evitando desligar o alarme a dormir) e regista o tempo de resposta em milissegundos no separador **Histórico**.
  6. Mostrar o botão **Contacto de Emergência** (em *Modo Simulação Segura* para não ligar a ninguém na aula!) acionado automaticamente se não houver resposta após 35 s.
  - *(Plano B: gravar antes um vídeo de 60 segundos no telemóvel a mostrar exatamente estes passos, caso falhe o projetor ou Bluetooth na aula!)*
- *Transição:* «Para terminar, a Nicole vai apresentar a nossa metodologia de testes, limitações e conclusões.»

---

### Parte 4 — Nicole Oliveiros (n.º 17) · ~3 min · *Metodologia Experimental, Gráficos, Limitações e Conclusão*
- **Slide 8 (Metodologia Experimental — Separador «Testes» da App):**
  - A própria aplicação integra um **Laboratório de Atenção e Tempo de Reação** baseado em testes científicos validados (**PVT** e **Go/No-Go**) combinados com a **Escala de Sonolência de Karolinska (KSS 1–9)**.
  - **Variável independente:** condição do estímulo (*Controlo sem estímulo*, *Visual*, *Sonoro*, *Vibratório* e *Todos em conjunto*).
  - **Variáveis dependentes:** tempo de reação (ms), precisão (%) e perceção subjetiva de sonolência (KSS antes → depois).
  - Os dados são exportados em CSV e processados automaticamente pelo nosso script Python (`scripts/analyze_results.py`), gerando gráficos comparativos. *(Se a equipa conseguir fazer 4–5 sessões de teste em vocês próprias antes de dia 11, mostrem os vossos gráficos reais aqui!)*
- **Slide 9 (Limitações Honestas e Ética):**
  - **Não testámos em pessoas com narcolepsia** (não conhecemos doentes e, por ética escolar, não provocamos crises nem privação de sono; os testes decorrem em vigília).
  - **Limitação do hardware (Amazfit GTR 2):** firmware fechado e sensor PPG de pulso sujeito a ruído de movimento; não mede atividade elétrica cerebral (ao contrário de um eletroencefalograma/polissonografia).
  - **Caráter experimental:** a *NarcoSense* é uma ferramenta de apoio à monitorização e ao estado de alerta, **nunca** um tratamento nem substituto médico.
- **Slide 10 (Conclusão e Trabalho Futuro):**
  - Conseguimos construir um protótipo funcional, bilingue, com lógica multi-sensor anti-falsos positivos, desafio tátil, escalonamento de segurança e contacto de emergência.
  - *Trabalho futuro:* portar para um *smartwatch* com sistema aberto (Wear OS / Zepp OS 3+), validar com amostra maior e, em contexto clínico supervisionado, estudar o desempenho em pessoas com narcolepsia.

---

## 2. Como Explicar à Professora Ana Huisman «Como Criámos a App» (Linguagem Simples)

Se a professora perguntar *«Como é que vocês fizeram a aplicação? Que partes tem o código?»*, respondam com tranquilidade usando esta explicação em **4 peças simples**:

1. **Interface e Ecrã do Relógio (`web/index.html` e `web/css/styles.css`):**
   «Desenhámos uma interface limpa que funciona tanto no computador e telemóvel como dentro da nossa app Android, incluindo um mostrador circular igual ao do Amazfit GTR 2 e gráficos em tempo real.»
2. **O «Cérebro» de Deteção (`web/js/engine.js`):**
   «Escrevemos um algoritmo que primeiro mede a **linha de base** de cada utilizador (a sua frequência cardíaca normal acordado). Depois, a cada segundo, combina 3 fatores — descida da FC, alteração da VFC e tempo de imobilidade — num **Índice de Risco (0 a 100%)**. Para evitar falsos alarmes quando alguém está só quieto a estudar, o código exige confirmação fisiológica da FC e vários segundos seguidos acima do limiar.»
3. **O Sistema de Alertas e Testes (`web/js/alerts.js` e `web/js/reactionLab.js`):**
   «Quando o risco passa o limiar, disparam 3 níveis progressivos de alerta (vibração → ecrã vermelho → som) até o utilizador completar o **desafio tátil 1-2-3**. Se não responder em 35 segundos, ativa o **contacto de emergência**. Também incluímos um separador de **Testes de Reação** que mede tempos ao milissegundo e exporta para CSV.»
4. **A Ligação Real ao Android e ao Amazfit GTR 2 (`android/.../*.kt`):**
   «Criámos uma app Android em **Kotlin** (`NarcoSense.apk`) que corre o dia todo em segundo plano (*Foreground Service*), comunica por **Bluetooth LE** (serviço padrão de frequência cardíaca `0x180D`) e envia notificações urgentes com vibração e texto diretamente para o pulso do Amazfit GTR 2. No GitHub configurámos compilação automática do APK sempre que atualizamos o código.»

---

## 3. 12 Perguntas Prováveis da Professora (e Respostas Modelo)

1. **«Se não testaram em pessoas com narcolepsia, como podem tirar conclusões?»**  
   *Resposta:* «Por razões éticas e práticas, não podíamos induzir sono nem testar em doentes sem supervisão médica. Por isso, o nosso protótipo avalia duas coisas concretas em vigília: (1) se os sensores e o algoritmo funcionam e evitam falsos positivos em repouso calmo, e (2) qual o impacto comparativo dos estímulos sensoriais no tempo de reação. Assumimos claramente como limitação que estes resultados não comprovam a prevenção de crises clínicas.»

2. **«Um smartwatch consegue mesmo saber quando alguém vai ter um ataque de sono?»**  
   *Resposta:* «Não com certeza absoluta — só um eletroencefalograma (EEG) mede diretamente as ondas cerebrais. O smartwatch mede indicadores **indiretos** regulados pelo sistema nervoso autónomo (descida da FC, alteração da VFC) e imobilidade motora (como na actigrafia). A nossa hipótese baseia-se em identificar padrões compatíveis com quebra de alerta, não em prever clinicamente o segundo exato do ataque.»

3. **«Como é que isto se relaciona com a Biologia do 12.º ano?»**  
   *Resposta:* «Liga-se diretamente a vários temas: na narcolepsia tipo 1 há forte evidência de um mecanismo **autoimune** (Domínio *Imunidade e Controlo de Doenças*) que destrói os neurónios produtores de hipocretina no hipotálamo, fortemente associado a uma variação genética no alelo **HLA-DQB1\*06:02** (Domínio *Património Genético*), além do funcionamento do sistema nervoso central, autónomo e recetores sensoriais.»

4. **«Porque não colocaram um modo silencioso para a sala de aula?»**  
   *Resposta:* «Pensámos nisso, mas concluímos que seria um erro de segurança: um aluno com narcolepsia também pode ter uma crise na sala de aula, e se o alerta estivesse silenciado ou desligado, não o acordaria. Em vez disso, usamos escalonamento progressivo: começa por uma vibração discreta no pulso (Nível 1) e só sobe para som forte (Nível 3) se a pessoa não responder.»

5. **«Porque é que não basta um botão "Desligar" no alarme?»**  
   *Resposta:* «Porque uma pessoa muito sonolenta pode carregar num botão simples automaticamente e voltar a adormecer segundos depois. O **desafio tátil 1 → 2 → 3** em posições aleatórias exige atenção visual e coordenação motora conscientes, comprovando que o estado de alerta aumentou efetivamente.»

6. **«E se a pessoa estiver simplesmente quieta a assistir a uma aula ou a estudar — o relógio vai estar sempre a tocar?»**  
   *Resposta:* «Não, porque criámos uma proteção anti-falso positivo em duas camadas: primeiro, imobilidade sem descida da frequência cardíaca face à linha de base pessoal fica bloqueada abaixo do limiar de alerta; segundo, se acontecer um falso alarme no Nível 1, o utilizador pode marcar "Falso Alarme" e o algoritmo sobe automaticamente o limiar em +3%.»

7. **«Porque é que a app não está instalada diretamente dentro do Amazfit GTR 2?»**  
   *Resposta:* «Foi uma descoberta técnica real da investigação: o Amazfit GTR 2 usa um sistema operativo proprietário fechado que não aceita apps de terceiros (a loja Zepp OS só surgiu no GTR 3). Para resolver a custo zero com o equipamento disponível, desenvolvemos a arquitetura híbrida em que a app Android faz o processamento 24h, recebe a FC por Bluetooth BLE e dispara os alertas diretamente no pulso do GTR 2.»

8. **«Qual é a diferença entre frequência cardíaca (FC) e variabilidade da frequência cardíaca (VFC/HRV)?»**  
   *Resposta:* «A FC é o número de batimentos por minuto. A VFC mede as pequenas variações de milissegundos entre batimentos consecutivos (ex.: métrica RMSSD) e reflete o equilíbrio do sistema nervoso autónomo: maior atividade parassimpática (relaxamento/sonolência) tende a diminuir a FC e alterar a VFC. Como o GTR 2 não liberta intervalos RR brutos por BLE padrão, o protótipo calcula a VFC exata quando recebe intervalos RR e usa uma estimativa auxiliar no modo BLE simples — limitação que também documentámos.»

9. **«O vosso sistema funciona também para a cataplexia?»**  
   *Resposta:* «O foco principal da NarcoSense é a sonolência diurna excessiva (comum aos tipos 1 e 2). Na cataplexia (tipo 1), a pessoa perde o tónus muscular mas mantém-se acordada e consciente, pelo que alertas sonoros não impedem a fraqueza muscular. Contudo, em trabalho futuro, o acelerómetro e giroscópio poderiam ser treinados para detetar quedas súbitas e acionar o contacto de emergência.»

10. **«Que variáveis controlaram na experiência de tempo de reação?»**  
    *Resposta:* «A variável independente foi o tipo de estímulo (controlo sem estímulo, visual, sonoro, vibratório e todos juntos). As variáveis dependentes foram o tempo de reação (ms), a precisão (%) e a pontuação na Escala de Karolinska (1–9). Mantivemos constantes o dispositivo, o ambiente e registámos horas de sono e consumo de cafeína.»

11. **«Se os participantes fizerem o mesmo teste várias vezes, não ficam mais rápidos só por prática?»**  
    *Resposta:* «Sim, esse é o efeito de aprendizagem (ou fadiga no sentido inverso). Para minimizar esse enviesamento, o protocolo prevê alternar a ordem das condições entre participantes e usar intervalos aleatórios entre sinais (1,6 a 3,8 segundos), impedindo que a pessoa adivinhe o momento do sinal.»

12. **«Se tivessem mais tempo e orçamento, o que mudariam?»**  
    *Resposta:* «Escolheríamos um smartwatch com sistema aberto e acesso direto a PPG bruto/IBI (como Wear OS ou Zepp OS 3+), recolheríamos uma amostra maior de voluntários e procuraríamos colaboração com uma consulta de Medicina do Sono para validar os padrões fisiológicos face a polissonografia.»
