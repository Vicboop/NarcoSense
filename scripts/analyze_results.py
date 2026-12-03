#!/usr/bin/env python3
"""
NarcoSense — Análise Estatística e Geração Automática de Gráficos (Canva-ready)
-------------------------------------------------------------------------------
Lê o ficheiro CSV exportado diretamente pelo separador «Testes» da app NarcoSense
e gera 3 gráficos em alta resolução (300 DPI) + tabela resumo em texto/CSV.

Uso:
    python3 scripts/analyze_results.py data/exemplo_piloto_narcosense.csv --out output_graficos
"""

import argparse
import os
import sys
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

COND_ORDER = ["controlo", "visual", "som", "vibracao", "todos"]
COND_LABELS = {
    "controlo": "Controlo\n(Sem estímulo)",
    "visual": "Estímulo\nVisual",
    "som": "Estímulo\nSonoro",
    "vibracao": "Estímulo\nVibratório",
    "todos": "Todos em\nConjunto",
}
COND_COLORS = {
    "controlo": "#64748B",
    "visual": "#F59E0B",
    "som": "#0EA5B7",
    "vibracao": "#10B981",
    "todos": "#0284C7",
}


def setup_style():
    plt.rcParams.update({
        "figure.facecolor": "#FFFFFF",
        "axes.facecolor": "#F8FAFC",
        "axes.edgecolor": "#CBD5E1",
        "axes.labelcolor": "#0F172A",
        "xtick.color": "#334155",
        "ytick.color": "#334155",
        "text.color": "#0F172A",
        "font.family": "DejaVu Sans",
        "axes.grid": True,
        "grid.color": "#E2E8F0",
        "grid.linestyle": "--",
        "grid.alpha": 0.8,
    })


def analyze_and_plot(csv_path: str, out_dir: str):
    if not os.path.exists(csv_path):
        print(f"Erro: ficheiro não encontrado -> {csv_path}")
        sys.exit(1)

    os.makedirs(out_dir, exist_ok=True)
    df = pd.read_csv(csv_path)
    df["condition"] = df["condition"].astype(str).str.lower().str.strip()

    present_conds = [c for c in COND_ORDER if c in df["condition"].unique()]
    if not present_conds:
        present_conds = list(df["condition"].unique())

    # Summary statistics per stimulus condition
    summary = (
        df.groupby("condition")
        .agg(
            n_sessoes=("mean_rt_ms", "count"),
            tr_medio_ms=("mean_rt_ms", "mean"),
            tr_dp_ms=("mean_rt_ms", "std"),
            tr_mediana_ms=("mean_rt_ms", "median"),
            precisao_media_pct=("accuracy_pct", "mean"),
            lapsos_total=("lapses_gt_500ms", "sum"),
            kss_pre_medio=("kss_pre", "mean"),
            kss_post_medio=("kss_post", "mean"),
        )
        .reindex(present_conds)
        .fillna(0)
    )

    if "controlo" in summary.index and summary.loc["controlo", "tr_medio_ms"] > 0:
        ctrl_rt = summary.loc["controlo", "tr_medio_ms"]
        summary["melhoria_vs_controlo_pct"] = ((ctrl_rt - summary["tr_medio_ms"]) / ctrl_rt) * 100.0
    else:
        summary["melhoria_vs_controlo_pct"] = 0.0

    summary_csv = os.path.join(out_dir, "resumo_estatistico.csv")
    summary.round(2).to_csv(summary_csv)

    print("\n=== RESUMO ESTATÍSTICO NARCOSENSE ===")
    print(summary[["n_sessoes", "tr_medio_ms", "tr_dp_ms", "melhoria_vs_controlo_pct", "precisao_media_pct", "kss_pre_medio", "kss_post_medio"]].round(2).to_string())
    print(f"\nTabela guardada em: {summary_csv}")

    setup_style()
    labels = [COND_LABELS.get(c, c.title()) for c in present_conds]
    colors = [COND_COLORS.get(c, "#0EA5B7") for c in present_conds]
    x = np.arange(len(present_conds))

    # -------------------------------------------------------------------------
    # Gráfico 1: Tempo de Reação Médio (ms) ± Desvio-Padrão + % Melhoria
    # -------------------------------------------------------------------------
    fig, ax = plt.subplots(figsize=(9.5, 5.2), dpi=300)
    means = summary["tr_medio_ms"].values
    stds = summary["tr_dp_ms"].values
    bars = ax.bar(x, means, yerr=stds, capsize=6, color=colors, width=0.58, edgecolor="#0F172A", linewidth=0.7, zorder=3)

    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=10, fontweight="bold")
    ax.set_ylabel("Tempo de Reação Médio (ms)", fontsize=11, fontweight="bold")
    ax.set_title("NarcoSense — Tempo de Reação por Tipo de Estímulo Sensorial", fontsize=13, fontweight="bold", pad=14)
    ax.set_ylim(0, max(means + stds) * 1.24)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)

    for idx, bar in enumerate(bars):
        h = bar.get_height()
        imp = summary["melhoria_vs_controlo_pct"].iloc[idx]
        txt = f"{h:.0f} ms" if present_conds[idx] == "controlo" else f"{h:.0f} ms\n({imp:+.1f}%)"
        ax.text(bar.get_x() + bar.get_width() / 2, h + stds[idx] + 8, txt, ha="center", va="bottom", fontsize=9.5, fontweight="bold")

    fig.tight_layout()
    p1 = os.path.join(out_dir, "01_tempo_reacao_por_estimulo.png")
    fig.savefig(p1, dpi=300)
    plt.close(fig)

    # -------------------------------------------------------------------------
    # Gráfico 2: Precisão Média (%) por Estímulo
    # -------------------------------------------------------------------------
    fig, ax = plt.subplots(figsize=(9.5, 4.8), dpi=300)
    acc = summary["precisao_media_pct"].values
    bars2 = ax.bar(x, acc, color=colors, width=0.56, edgecolor="#0F172A", linewidth=0.7, zorder=3)
    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=10, fontweight="bold")
    ax.set_ylabel("Precisão Média das Respostas (%)", fontsize=11, fontweight="bold")
    ax.set_title("NarcoSense — Precisão nos Testes de Atenção por Estímulo", fontsize=13, fontweight="bold", pad=14)
    ax.set_ylim(max(0, min(acc) - 12), 104)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)

    for bar in bars2:
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width() / 2, h + 0.8, f"{h:.1f}%", ha="center", va="bottom", fontsize=9.5, fontweight="bold")

    fig.tight_layout()
    p2 = os.path.join(out_dir, "02_precisao_por_estimulo.png")
    fig.savefig(p2, dpi=300)
    plt.close(fig)

    # -------------------------------------------------------------------------
    # Gráfico 3: Escala de Sonolência de Karolinska (KSS Pré vs. Pós Estímulo)
    # -------------------------------------------------------------------------
    fig, ax = plt.subplots(figsize=(9.5, 4.8), dpi=300)
    w = 0.34
    pre_vals = summary["kss_pre_medio"].values
    post_vals = summary["kss_post_medio"].values
    b_pre = ax.bar(x - w / 2, pre_vals, width=w, label="Pré-Estímulo (KSS)", color="#94A3B8", edgecolor="#0F172A", linewidth=0.6, zorder=3)
    b_post = ax.bar(x + w / 2, post_vals, width=w, label="Pós-Estímulo (KSS)", color="#0EA5B7", edgecolor="#0F172A", linewidth=0.6, zorder=3)

    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=10, fontweight="bold")
    ax.set_ylabel("Escala de Sonolência de Karolinska (1–9)", fontsize=11, fontweight="bold")
    ax.set_title("NarcoSense — Perceção Subjetiva de Sonolência (Antes vs. Depois)", fontsize=13, fontweight="bold", pad=14)
    ax.set_ylim(0, 9.5)
    ax.legend(frameon=True, facecolor="#FFFFFF")
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)

    for b in list(b_pre) + list(b_post):
        h = b.get_height()
        ax.text(b.get_x() + b.get_width() / 2, h + 0.15, f"{h:.1f}", ha="center", va="bottom", fontsize=8.8, fontweight="bold")

    fig.tight_layout()
    p3 = os.path.join(out_dir, "03_escala_karolinska_pre_pos.png")
    fig.savefig(p3, dpi=300)
    plt.close(fig)

    print("Gráficos gerados com sucesso:")
    for p in (p1, p2, p3):
        print("  -", p)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Análise estatística e gráficos NarcoSense")
    parser.add_argument("csv_file", help="Caminho para o CSV exportado da app NarcoSense")
    parser.add_argument("--out", default="output_graficos", help="Pasta de saída dos gráficos PNG")
    args = parser.parse_args()
    analyze_and_plot(args.csv_file, args.out)
