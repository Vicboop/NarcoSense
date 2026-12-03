#!/usr/bin/env python3
"""
NarcoSense — Gerador dos 3 Esquemas Científicos (300 DPI, prontos para Canva)
1. Quadro comparativo: Narcolepsia Tipo 1 vs. Narcolepsia Tipo 2
2. Via Neurobiológica: Recetores Sensoriais -> SNC -> Estado de Alerta
3. Arquitetura Técnica: Amazfit GTR 2 + App Android NarcoSense (Híbrida BLE)
"""

import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "diagrams")
os.makedirs(OUT_DIR, exist_ok=True)


def draw_box(ax, x, y, w, h, title, body, bg="#111827", border="#0EA5B7", title_color="#38BDF8", body_color="#E2E8F0", title_size=12, body_size=9.6):
    box = FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.015,rounding_size=0.025",
        facecolor=bg, edgecolor=border, linewidth=2.0
    )
    ax.add_patch(box)
    ax.text(x + w / 2, y + h - 0.038, title, ha="center", va="top",
            fontsize=title_size, fontweight="bold", color=title_color, family="DejaVu Sans", linespacing=1.22)
    body_offset = 0.155 if "\n" in title else 0.105
    ax.text(x + w / 2, y + h - body_offset, body, ha="center", va="top",
            fontsize=body_size, color=body_color, family="DejaVu Sans", linespacing=1.38)


def draw_arrow(ax, x1, y1, x2, y2, color="#10B981", label=""):
    arr = FancyArrowPatch(
        (x1, y1), (x2, y2),
        arrowstyle="-|>,head_length=8,head_width=5",
        color=color, linewidth=2.4, mutation_scale=1.2
    )
    ax.add_patch(arr)
    if label:
        ax.text((x1 + x2) / 2, (y1 + y2) / 2 + 0.035, label, ha="center", va="bottom",
                fontsize=8.2, fontweight="bold", color=color, family="DejaVu Sans")


def diagram_1_narcolepsy_comparison():
    fig, ax = plt.subplots(figsize=(12, 6.6), dpi=300)
    fig.patch.set_facecolor("#0A0F17")
    ax.set_facecolor("#0A0F17")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.945, "NARCOLEPSIA: COMPARAÇÃO ENTRE TIPO 1 E TIPO 2",
            ha="center", va="center", fontsize=15.5, fontweight="bold", color="#F8FAFC")
    ax.text(0.5, 0.89, "Biologia 12.º CT4 · Projeto NarcoSense · Desregulação do Ciclo Sono-Vigília no SNC",
            ha="center", va="center", fontsize=10, color="#94A3B8")

    draw_box(
        ax, 0.04, 0.24, 0.43, 0.59,
        "NARCOLEPSIA TIPO 1 (NT1)",
        "• Sonolência Diurna Excessiva (SDE)\n"
        "• Presença de CATAPLEXIA:\n"
        "   perda súbita de tónus muscular sem\n"
        "   perda de consciência (emoções fortes)\n"
        "• Défice acentuado de HIPOCRETINA\n"
        "   (orexina) no hipotálamo\n"
        "• Provável mecanismo AUTOIMUNE\n"
        "   (destruição seletiva de neurónios)\n"
        "• Forte associação genética:\n"
        "   alelo HLA-DQB1*06:02 (>90% casos)",
        bg="#111A29", border="#0EA5B7", title_color="#22D3EE", body_size=9.5
    )

    draw_box(
        ax, 0.53, 0.24, 0.43, 0.59,
        "NARCOLEPSIA TIPO 2 (NT2)",
        "• Sonolência Diurna Excessiva (SDE)\n"
        "• SEM episódios de cataplexia\n"
        "• Níveis de HIPOCRETINA (orexina)\n"
        "   habitualmente normais no LCR\n"
        "• Sintomas geralmente menos intensos,\n"
        "   mas com forte impacto na atenção\n"
        "   e nas atividades escolares/diárias\n"
        "• Causas ainda em investigação\n"
        "   (menor perda neuronal hipotalâmica)\n"
        "• Diagnóstico clínico: Polissonografia\n"
        "   + Teste de Latência Múltipla (TLMS)",
        bg="#111A29", border="#10B981", title_color="#34D399", body_size=9.5
    )

    shared = FancyBboxPatch((0.04, 0.04), 0.92, 0.145, boxstyle="round,pad=0.012,rounding_size=0.02",
                            facecolor="#162133", edgecolor="#F59E0B", linewidth=1.6)
    ax.add_patch(shared)
    ax.text(0.5, 0.148, "CARACTERÍSTICAS COMUNS (ALVO DE APOIO DA NARCOSENSE)",
            ha="center", va="center", fontsize=10.5, fontweight="bold", color="#FBBF24")
    ax.text(0.5, 0.088, "Entrada rápida em sono REM (<15 min)  ·  Sono noturno fragmentado\nCrises repentinas de sono diurno  ·  Impacto na segurança, concentração e autonomia",
            ha="center", va="center", fontsize=9.2, color="#E2E8F0", linespacing=1.35)

    out = os.path.join(OUT_DIR, "01_narcolepsia_tipo1_vs_tipo2.png")
    fig.savefig(out, dpi=300, bbox_inches="tight", facecolor=fig.get_facecolor())
    plt.close(fig)
    print("Saved:", out)


def diagram_2_sensory_pathway():
    fig, ax = plt.subplots(figsize=(12.5, 6.2), dpi=300)
    fig.patch.set_facecolor("#0A0F17")
    ax.set_facecolor("#0A0F17")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.935, "VIA NEUROBIOLÓGICA: ESTÍMULOS SENSORIAIS E ESTADO DE ALERTA",
            ha="center", va="center", fontsize=15, fontweight="bold", color="#F8FAFC")
    ax.text(0.5, 0.875, "Como os alertas da NarcoSense ativam os recetores sensoriais e o Sistema Nervoso Central",
            ha="center", va="center", fontsize=10, color="#94A3B8")

    draw_box(
        ax, 0.02, 0.27, 0.21, 0.52,
        "1. ESTÍMULOS\n(Amazfit GTR 2)",
        "• Vibratório (tátil)\n   pulso no relógio\n\n"
        "• Visual (luminoso)\n   ecrã AMOLED\n\n"
        "• Sonoro (acústico)\n   altifalante / alarme",
        bg="#111A29", border="#0EA5B7", title_color="#22D3EE", title_size=10.2, body_size=9.0
    )

    draw_box(
        ax, 0.27, 0.27, 0.21, 0.52,
        "2. RECETORES\nSENSORIAIS",
        "Órgãos dos sentidos:\n"
        "• Pele (mecanorrecetores)\n"
        "• Olhos (fotorrecetores)\n"
        "• Ouvidos (células ciliadas)\n\n"
        "Transdução do estímulo\nem impulsos nervosos",
        bg="#111A29", border="#10B981", title_color="#34D399", title_size=10.2, body_size=8.8
    )

    draw_box(
        ax, 0.52, 0.27, 0.21, 0.52,
        "3. SISTEMA NERVOSO\nCENTRAL (SNC)",
        "Vias aferentes até ao:\n"
        "• Tronco cerebral\n   (Formação Reticular)\n"
        "• Tálamo e Córtex\n   cerebral\n\n"
        "Integração sensorial e\nativação cortical",
        bg="#111A29", border="#F59E0B", title_color="#FBBF24", title_size=10.2, body_size=8.8
    )

    draw_box(
        ax, 0.77, 0.27, 0.21, 0.52,
        "4. RESPOSTA E\nESTADO DE ALERTA",
        "• Aumento temporário\n   da vigilância e atenção\n\n"
        "• Redução do tempo\n   de reação (ms)\n\n"
        "• Confirmação pelo\n   Desafio Tátil (1-2-3)",
        bg="#111A29", border="#EF4444", title_color="#F87171", title_size=10.2, body_size=8.8
    )

    draw_arrow(ax, 0.233, 0.53, 0.267, 0.53, "#22D3EE")
    draw_arrow(ax, 0.483, 0.53, 0.517, 0.53, "#34D399")
    draw_arrow(ax, 0.733, 0.53, 0.767, 0.53, "#FBBF24")

    note = FancyBboxPatch((0.02, 0.05), 0.96, 0.15, boxstyle="round,pad=0.012,rounding_size=0.02",
                          facecolor="#162133", edgecolor="#334155", linewidth=1.4)
    ax.add_patch(note)
    ax.text(0.5, 0.158, "NOTA CIENTÍFICA FUNDAMENTAL", ha="center", va="center", fontsize=10, fontweight="bold", color="#38BDF8")
    ax.text(0.5, 0.095, "Os estímulos sensoriais aumentam temporariamente o estado de alerta e permitem tomar medidas de segurança,\nmas NÃO curam a narcolepsia nem substituem a hipocretina em falta no hipotálamo.",
            ha="center", va="center", fontsize=9.1, color="#CBD5E1", linespacing=1.35)

    out = os.path.join(OUT_DIR, "02_via_recetores_sensoriais_snc.png")
    fig.savefig(out, dpi=300, bbox_inches="tight", facecolor=fig.get_facecolor())
    plt.close(fig)
    print("Saved:", out)


def diagram_3_architecture():
    fig, ax = plt.subplots(figsize=(12.6, 6.8), dpi=300)
    fig.patch.set_facecolor("#0A0F17")
    ax.set_facecolor("#0A0F17")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    ax.text(0.5, 0.945, "ARQUITETURA TÉCNICA DO PROTÓTIPO NARCOSENSE",
            ha="center", va="center", fontsize=15.5, fontweight="bold", color="#F8FAFC")
    ax.text(0.5, 0.89, "Solução Híbrida Real para Amazfit GTR 2 + App Android (24h) + Interface Web/PWA",
            ha="center", va="center", fontsize=10, color="#94A3B8")

    draw_box(
        ax, 0.025, 0.27, 0.265, 0.55,
        "AMAZFIT GTR 2\n(Pulso do Utilizador)",
        "• Sensor ótico PPG (BioTracker 2)\n   Freq. Cardíaca (BLE 0x180D)\n"
        "• Acelerómetro 6 eixos\n"
        "• Ecrã 1.39\" AMOLED (Visual)\n"
        "• Motor de vibração (Tátil)\n"
        "• Altifalante integrado (Som)\n\n"
        "Limitação documentada:\nRTOS proprietário fechado\n(sem apps nativas no relógio)",
        bg="#111A29", border="#0EA5B7", title_color="#22D3EE", title_size=10.4, body_size=8.6
    )

    draw_box(
        ax, 0.365, 0.27, 0.27, 0.55,
        "APP NARCOSENSE\n(Android 24h / Web PWA)",
        "• Serviço em 2.º plano (todo o dia)\n"
        "• Calibração de Linha de Base\n   (FC e VFC individuais)\n"
        "• Índice de Risco (0–100%):\n   FC + VFC (RMSSD) + Imobilidade\n"
        "• Proteção Anti-Falso Positivo:\n   imobilidade isolada (estudo)\n   não dispara alerta crítico\n"
        "• Modo Demonstração + Lab PVT",
        bg="#111A29", border="#10B981", title_color="#34D399", title_size=10.4, body_size=8.6
    )

    draw_box(
        ax, 0.71, 0.27, 0.265, 0.55,
        "ALERTAS PROGRESSIVOS\n& SEGURANÇA",
        "• Nível 1 (0–10s): Vibração +\n   aviso âmbar no ecrã\n"
        "• Nível 2 (10–20s): Vibração forte\n   + ecrã vermelho + push GTR 2\n"
        "• Nível 3 (>20s): Todos os estímulos\n   no máximo (sem modo silencioso)\n"
        "• Desafio Tátil (1 → 2 → 3)\n   confirma atenção real\n"
        "• >35s sem resposta: Contacto\n   de Emergência (SMS / Chamada)",
        bg="#111A29", border="#EF4444", title_color="#F87171", title_size=10.4, body_size=8.6
    )

    draw_arrow(ax, 0.295, 0.61, 0.360, 0.61, "#22D3EE", "BLE FC")
    draw_arrow(ax, 0.360, 0.43, 0.295, 0.43, "#F59E0B", "Alertas")
    draw_arrow(ax, 0.640, 0.53, 0.705, 0.53, "#F87171", "Risco ≥65%")

    pipe = FancyBboxPatch((0.025, 0.04), 0.95, 0.165, boxstyle="round,pad=0.012,rounding_size=0.02",
                          facecolor="#162133", edgecolor="#38BDF8", linewidth=1.5)
    ax.add_patch(pipe)
    ax.text(0.5, 0.165, "PIPELINE EXPERIMENTAL & ANÁLISE DE DADOS (REPOSITÓRIO GITHUB)", ha="center", va="center", fontsize=10.2, fontweight="bold", color="#38BDF8")
    ax.text(0.5, 0.095, "App NarcoSense (Testes PVT / Go-No-Go + Escala de Karolinska)  →  Exportação CSV\nscripts/analyze_results.py (Python)  →  Gráficos Estatísticos em 300 DPI (Canva)",
            ha="center", va="center", fontsize=9.1, color="#E2E8F0", linespacing=1.35)

    out = os.path.join(OUT_DIR, "03_arquitetura_narcosense_gtr2.png")
    fig.savefig(out, dpi=300, bbox_inches="tight", facecolor=fig.get_facecolor())
    plt.close(fig)
    print("Saved:", out)


if __name__ == "__main__":
    diagram_1_narcolepsy_comparison()
    diagram_2_sensory_pathway()
    diagram_3_architecture()
