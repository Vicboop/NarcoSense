# NarcoSense

**Protótipo experimental de monitorização de sinais associados à sonolência e emissão de estímulos sensoriais para apoio a pessoas com narcolepsia (Tipo 1 e Tipo 2).**

> **Projeto de Investigação — Biologia 12.º ano (Turma CT4)**  
> Escola Secundária Gago Coutinho · Orientação: Prof.ª Ana Huisman  
> **Equipa:** Beatriz David (n.º 2) · Carolina Martins (n.º 3) · Diana Fernandes (n.º 7) · Nicole Oliveiros (n.º 17)

---

## Aviso Experimental
A **NarcoSense** é um protótipo académico experimental. **Não é um dispositivo médico certificado**, não prevê nem impede clinicamente ataques de narcolepsia ou cataplexia e não substitui exames clínicos (como a polissonografia) nem acompanhamento médico.

---

## O que inclui este repositório

| Pasta / Ficheiro | Descrição |
| :--- | :--- |
| [`web/`](web/) | Aplicação Web / PWA completa (funciona em **Windows, iPhone e Android**, offline e bilingue **PT-PT / EN**): mostrador circular Amazfit GTR 2, telemetria em tempo real, algoritmo anti-falsos positivos, escalonamento N1–N3, desafio tátil `1 → 2 → 3`, contacto de emergência, modo demonstração e laboratório de testes de reação (PVT / Go-No-Go + Escala de Karolinska). |
| [`android/`](android/) | Aplicação nativa **Android (Kotlin)** que empacota a interface `web/` com serviço em segundo plano, acelerómetro nativo e leitura de sensores BLE que exponham o perfil padrão de frequência cardíaca (`0x180D`). O Amazfit GTR 2 usa um protocolo próprio e não deve ser assumido como fonte BLE padrão sem uma ponte compatível. |
| [`scripts/analyze_results.py`](scripts/analyze_results.py) | Script Python que lê o CSV exportado pela app e gera automaticamente 3 gráficos estatísticos em 300 DPI prontos para o Canva + tabela resumo. |
| [`assets/logo/`](assets/logo/) | Logótipo oficial *NarcoSense* em PNG transparente e vetor SVG. |
| [`assets/diagrams/`](assets/diagrams/) | 3 esquemas científicos (300 DPI) prontos a usar na apresentação Canva: *Tipo 1 vs Tipo 2*, *Via Recetores Sensoriais → SNC* e *Arquitetura Técnica GTR 2*. |
| [`docs/guiao_apresentacao_e_defesa.md`](docs/guiao_apresentacao_e_defesa.md) | Guião completo para a apresentação oral de 11 de dezembro (dividido igualmente pelas 4 alunas), explicação simples do código e 12 perguntas prováveis da professora. |
| [`docs/guia_ligacao_amazfit_gtr2.md`](docs/guia_ligacao_amazfit_gtr2.md) | Passo a passo para instalar `NarcoSense.apk` no Android e emparelhar com o **Amazfit GTR 2**. |
| [`docs/revisao_documentos.md`](docs/revisao_documentos.md) | Relatório dos erros encontrados e corrigidos nos documentos Word originais. |
| [`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml) | Compilação automática do `NarcoSense-latest.apk` no **GitHub Actions** a cada alteração. |

---

## Ligações Públicas Diretas

- **Abrir App Web / Demo ao Vivo (iPhone, Android e Windows):** https://vicboop.github.io/NarcoSense/
- **Descarregar App Android (`NarcoSense.apk`):** https://github.com/Vicboop/NarcoSense/releases/download/v1.0.0/NarcoSense.apk
- **Descarregar Demo Offline (ficheiro único HTML):** https://github.com/Vicboop/NarcoSense/releases/download/v1.0.0/NarcoSense_Demo_Standalone.html
- **Todos os Ficheiros de Transferência (Release `v1.0.0`):** https://github.com/Vicboop/NarcoSense/releases/tag/v1.0.0

---

## Como usar rapidamente

### 1. Abrir a App no Computador ou Telemóvel (Web / PWA)
- Abre diretamente **https://vicboop.github.io/NarcoSense/** no Chrome, Edge ou Safari (no iPhone/Android podes usar *Adicionar ao ecrã principal*), ou executa localmente:
  ```bash
  python3 -m http.server 8080 --directory web
  ```
  Depois abre `http://localhost:8080`.

### 2. Obter o APK Android atualizado automaticamente
- Descarrega diretamente em [Releases (`v1.0.0`)](https://github.com/Vicboop/NarcoSense/releases/tag/v1.0.0) ou, para builds mais recentes da branch `main`, acede ao separador **Actions → Build NarcoSense Android APK → `NarcoSense-Android-APK`**.

### 3. Gerar Gráficos Automáticos dos Testes Experimentais
```bash
pip install -r scripts/requirements.txt
python3 scripts/analyze_results.py data/exemplo_piloto_narcosense.csv --out output_graficos
```
Substitui `data/exemplo_piloto_narcosense.csv` pelo ficheiro `.csv` exportado no separador **Testes** da aplicação após realizarem os vossos ensaios!
