"""Figure statiche (PNG) per il rapporto: grafo dell'istanza, percorsi ottimi
e grafici di sensitivita'. La pagina HTML disegna le stesse figure in modo
interattivo; queste servono per la versione stampabile del rapporto."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter

plt.rcParams["axes.formatter.use_locale"] = False


def it(v, dec=2):
    """Numero in formato italiano: 1.234,56"""
    return f"{v:,.{dec}f}".replace(",", "X").replace(".", ",").replace("X", ".")


FORMATO_IT = FuncFormatter(lambda v, _: it(v, 2 if abs(v) < 10 and v != int(v) else 0))

ETICHETTE_PARAMETRI = {
    "costo_orario_autista_eur": "Costo orario autista (€/h)",
    "prezzo_gasolio_eur_l": "Prezzo gasolio (€/l)",
    "noleggio_S2": "Noleggio veicolo piccolo, scenario 2 (€/giorno per veicolo)",
    "noleggio_S1": "Noleggio veicolo grande, scenario 1 (€/giorno)",
    "costo_km_usura_eur": "Costo di usura e manutenzione (€/km)",
    "tempo_carico_min_per_veicolo": "Tempo di carico in deposito (min per veicolo)",
}
COLORI = {"S1": "#1f5fa8", "S2": "#c2571a", "A": "#c2571a", "B": "#2a8a5a"}


def _coordinate(ist):
    return {n["id"]: (n["lon"], n["lat"]) for n in ist["nodi"]}


def _posizione_etichetta(i, xy):
    """Stessa regola della pagina web: l'etichetta va dal lato opposto al nodo
    piu' vicino (a sinistra/destra se il vicino e' soprattutto in orizzontale,
    altrimenti sopra/sotto). Spostamenti in punti tipografici."""
    if i == 0:                                  # deposito: etichetta sempre sotto
        return (0, -24, "center")
    x, y = xy[i]
    kx = 0.79                                   # cos(38 gradi): scala della longitudine
    vic = min((j for j in xy if j != i),
              key=lambda j: ((xy[j][0] - x) * kx) ** 2 + (xy[j][1] - y) ** 2)
    dx, dy = (xy[vic][0] - x) * kx, xy[vic][1] - y
    vicino = (dx ** 2 + dy ** 2) ** 0.5 < 0.08   # circa 9 km
    if vicino and abs(dx) > abs(dy) * 0.6:
        return (-12, 0, "right") if dx > 0 else (12, 0, "left")
    ymin = min(p[1] for p in xy.values()); ymax = max(p[1] for p in xy.values())
    sotto = dy > 0 or y < ymin + 0.25 * (ymax - ymin)
    return (0, -22, "center") if sotto else (0, 22, "center")


def _base_grafo(ax, ist, titolo):
    xy = _coordinate(ist)
    n = len(ist["nodi"])
    for i in range(n):
        for j in range(i + 1, n):
            ax.plot([xy[i][0], xy[j][0]], [xy[i][1], xy[j][1]], color="#d0d0d0", lw=0.7, zorder=1)
    for nodo in ist["nodi"]:
        x, y = xy[nodo["id"]]
        dep = nodo["id"] == 0
        ax.scatter(x, y, s=260 if dep else 170, marker="s" if dep else "o",
                   color="#222" if dep else "white", edgecolor="#222", zorder=3)
        testo = "Sciara\n(deposito)" if dep else f"{nodo['nome']}\n{nodo['domanda_kg']} kg"
        dx, dy, ha = _posizione_etichetta(nodo["id"], xy)
        ax.annotate(testo, (x, y), xytext=(dx, dy), textcoords="offset points",
                    ha=ha, va="center", fontsize=8, zorder=4)
    ax.set_title(titolo, fontsize=10)
    ax.set_xticks([]); ax.set_yticks([])
    ax.set_aspect(1.27)
    ax.margins(0.18)
    for s in ax.spines.values():
        s.set_visible(False)


def _disegna_giro(ax, ist, giro, colore, etichetta):
    xy = _coordinate(ist)
    seq = [0] + giro + [0]
    for a, b in zip(seq, seq[1:]):
        ax.annotate("", xy=xy[b], xytext=xy[a],
                    arrowprops=dict(arrowstyle="-|>", color=colore, lw=2.2,
                                    shrinkA=9, shrinkB=9), zorder=2)
        mx, my = (xy[a][0] + xy[b][0]) / 2, (xy[a][1] + xy[b][1]) / 2
        ax.text(mx, my, f"{ist['distanze_km'][a][b]}", fontsize=7, color=colore,
                ha="center", va="center", bbox=dict(fc="white", ec="none", pad=0.5), zorder=3)
    ax.plot([], [], color=colore, lw=2.2, label=etichetta)


def salva_figure(ist, risultati, cartella):
    cartella.mkdir(exist_ok=True)
    # le figure del rapporto sono quelle del criterio distanza; gli altri criteri
    # non le sovrascrivono ma usano un suffisso
    suf = "" if risultati["criterio"] == "distanze_km" else "_" + risultati["criterio"]
    sol1 = risultati["S1"]["soluzione"]
    sol2 = risultati["S2"]["soluzione"]
    c1, c2 = risultati["S1"]["costi"], risultati["S2"]["costi"]

    # 1. grafo completo dell'istanza
    fig, ax = plt.subplots(figsize=(7, 4.2))
    _base_grafo(ax, ist, "Grafo completo dell'istanza (deposito + 5 clienti)")
    fig.tight_layout(); fig.savefig(cartella / f"grafo_istanza{suf}.png", dpi=180); plt.close(fig)

    # 2. percorsi ottimi
    fig, axs = plt.subplots(1, 2, figsize=(11, 4.4))
    _base_grafo(axs[0], ist, f"Scenario 1 - un veicolo: {c1['km_tot']} km")
    _disegna_giro(axs[0], ist, sol1["giri"][0], COLORI["S1"], "Iveco Daily")
    _base_grafo(axs[1], ist, f"Scenario 2 - due veicoli: {c2['km_tot']} km")
    for k, g in enumerate(sol2["giri"]):
        _disegna_giro(axs[1], ist, g, COLORI["AB"[k]],
                      f"Doblò {'AB'[k]} ({sol2['carichi_kg'][k]} kg)")
    for ax in axs:
        ax.legend(loc="lower right", fontsize=8, frameon=False)
    fig.tight_layout(); fig.savefig(cartella / f"percorsi_ottimi{suf}.png", dpi=180); plt.close(fig)

    # 3. composizione dei costi
    voci = ["noleggio", "carburante", "usura", "pedaggi", "autisti"]
    colori_voci = ["#4a6fa5", "#d98c3f", "#9aa5b1", "#7d5ba6", "#5a9e6f"]
    fig, ax = plt.subplots(figsize=(7, 3.6))
    for k, (nome, c) in enumerate((("Scenario 1", c1), ("Scenario 2", c2))):
        base = 0
        for v, col in zip(voci, colori_voci):
            ax.barh(nome, c[v], left=base, color=col, label=v if k == 0 else None)
            base += c[v]
        ax.text(base + 3, k, f"{it(base)} €", va="center", fontsize=9)
    ax.set_xlabel("€/giorno"); ax.xaxis.set_major_formatter(FORMATO_IT); ax.set_xlim(0, max(c1["totale"], c2["totale"]) * 1.2)
    ax.legend(ncol=5, fontsize=8, loc="upper center", bbox_to_anchor=(0.5, -0.22), frameon=False)
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout(); fig.savefig(cartella / f"composizione_costi{suf}.png", dpi=180); plt.close(fig)

    # 4. sensitivita'
    for parametro, dati in risultati["sensitivita"].items():
        x = [p["valore"] for p in dati["punti"]]
        fig, ax = plt.subplots(figsize=(7, 3.6))
        ax.plot(x, [p["S1"] for p in dati["punti"]], marker="o", ms=3, color=COLORI["S1"], label="Scenario 1 (1 veicolo)")
        ax.plot(x, [p["S2"] for p in dati["punti"]], marker="o", ms=3, color=COLORI["S2"], label="Scenario 2 (2 veicoli)")
        pe = dati["pareggio"]
        if pe is not None and min(x) <= pe <= max(x):
            ax.axvline(pe, color="#555", ls="--", lw=1)
            ax.text(pe, ax.get_ylim()[1], f" pareggio {it(pe)}", va="top", fontsize=8)
        ax.set_xlabel(ETICHETTE_PARAMETRI[parametro]); ax.set_ylabel("Costo totale (€/giorno)")
        ax.xaxis.set_major_formatter(FORMATO_IT); ax.yaxis.set_major_formatter(FORMATO_IT)
        ax.legend(fontsize=8, frameon=False); ax.grid(alpha=0.3)
        ax.spines[["top", "right"]].set_visible(False)
        fig.tight_layout(); fig.savefig(cartella / f"sensitivita_{parametro}{suf}.png", dpi=180); plt.close(fig)
