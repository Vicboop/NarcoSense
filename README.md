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
| [`android/`](android/) | Aplicação nativa **Android (Kotlin)** que empacota a interface `web/` com serviço **24h em segundo plano**, leitura **Bluetooth LE (`0x180D`)**, acelerómetro nativo e envio de **notificações urgentes diretamente para o pulso do Amazfit GTR 2**. |
| [`scripts/analyze_results.py`](scripts/analyze_results.py) | Script Python que lê o CSV exportado pela app e gera automaticamente 3 gráficos estatísticos em 300 DPI prontos para o Canva + tabela resumo. |
| [`assets/logo/`](assets/logo/) | Logótipo oficial *NarcoSense* em PNG transparente e vetor SVG. |
| [`assets/diagrams/`](assets/diagrams/) | 3 esquemas científicos (300 DPI) prontos a usar na apresentação Canva: *Tipo 1 vs Tipo 2*, *Via Recetores Sensoriais → SNC* e *Arquitetura Técnica GTR 2*. |
| [`docs/guiao_apresentacao_e_defesa.md`](docs/guiao_apresentacao_e_defesa.md) | Guião completo para a apresentação oral de 11 de dezembro (dividido igualmente pelas 4 alunas), explicação simples do código e 12 perguntas prováveis da professora. |
| [`docs/guia_ligacao_amazfit_gtr2.md`](docs/guia_ligacao_amazfit_gtr2.md) | Passo a passo para instalar `NarcoSense.apk` no Android e emparelhar com o **Amazfit GTR 2**. |
| [`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml) | Compilação automática do `NarcoSense-latest.apk` no **GitHub Actions** a cada alteração (funciona mesmo com o repositório **privado**!). |

---

## Como usar rapidamente

### 1. Abrir a App no Computador ou Telemóvel (Web / PWA)
- Abre `web/index.html` diretamente no navegador (Chrome / Edge / Safari), ou inicia um servidor local:
  ```bash
  python3 -m http.server 8080 --directory web
  ```
  Depois abre `http://localhost:8080`.

### 2. Obter o APK Android atualizado automaticamente (Repositório Privado)
- Sempre que houver um `push` na branch `main`, o **GitHub Actions** compila automaticamente um novo **`NarcoSense-latest.apk`**.
- Basta ir ao separador **Actions** deste repositório → último workflow → transferir o artefacto **`NarcoSense-Android-APK`**.

### 3. Gerar Gráficos Automáticos dos Testes Experimentais
```bash
pip install -r scripts/requirements.txt
python3 scripts/analyze_results.py data/exemplo_piloto_narcosense.csv --out output_graficos
```
Substitui `data/exemplo_piloto_narcosense.csv` pelo ficheiro `.csv` exportado no separador **Testes** da aplicação após realizarem os vossos ensaios!
