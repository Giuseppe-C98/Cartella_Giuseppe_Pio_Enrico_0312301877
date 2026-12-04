"""PW 23 - Pianificazione e confronto economico dei percorsi di consegna
del pastificio inPasta (Sciara, PA).

Uso:
    python src/main.py                     # ottimizza la distanza (km)
    python src/main.py --criterio tempo    # ottimizza il tempo di guida
    python src/main.py --criterio costo    # ottimizza il costo variabile
    python src/main.py --grafici           # salva anche le figure in figure/

Il programma:
  1. carica e valida l'istanza (data/istanza.json);
  2. risolve per enumerazione completa lo scenario 1 (un veicolo, TSP)
     e lo scenario 2 (due veicoli identici, VRP capacitato);
  3. verifica i vincoli sulle soluzioni ottime;
  4. calcola costi, indicatori di servizio e sensitivita' ai prezzi unitari
     e alla capacita' del veicolo piccolo;
  5. salva i risultati in output/risultati_<criterio>.json e i parametri
     iniziali della pagina web in docs/dati.js (il file viene rigenerato a ogni
     esecuzione: le modifiche manuali vanno fatte in data/istanza.json).
"""
import argparse
import json
from pathlib import Path

from istanza import carica_istanza
from enumerazione import risolvi_scenario1, risolvi_scenario2, verifica_soluzione
from costi import dettaglio_costi, sensitivita, punto_di_pareggio, sensitivita_capacita

RADICE = Path(__file__).resolve().parent.parent
CRITERI = {"distanza": "distanze_km", "tempo": "tempi_min", "costo": "costo"}
UNITA = {"distanze_km": "km", "tempi_min": "min", "costo": "EUR"}

SENSITIVITA = {
    "costo_orario_autista_eur": [round(10 + 2.5 * i, 2) for i in range(13)],   # 10-40 EUR/h
    "prezzo_gasolio_eur_l": [round(1.40 + 0.15 * i, 2) for i in range(11)],   # 1,40-2,90 EUR/l
    "noleggio_S2": [round(40 + 10 * i, 2) for i in range(9)],                 # 40-120 EUR/g
    "noleggio_S1": [round(60 + 10 * i, 2) for i in range(12)],                # 60-170 EUR/g
    "costo_km_usura_eur": [round(0.02 * i, 2) for i in range(11)],            # 0-0,20 EUR/km
    "tempo_carico_min_per_veicolo": [5 * i for i in range(13)],               # 0-60 min
}
CAPACITA = [380, 400, 420, 440, 449, 450, 480, 520, 560, 600]


def descrivi_giro(giro, etichette):
    return " -> ".join([etichette[0]] + [etichette[c] for c in giro] + [etichette[0]])


def hm(minuti):
    return f"{int(minuti // 60)} h {int(round(minuti % 60)):02d}"


def esegui(criterio="distanze_km", stampa=True):
    ist = carica_istanza()
    etichette = [n["sigla"] for n in ist["nodi"]]

    sol1 = risolvi_scenario1(ist, criterio)
    sol2 = risolvi_scenario2(ist, criterio)
    for sol in (sol1, sol2):
        errori = verifica_soluzione(sol, ist)
        if errori:
            raise RuntimeError(f"{sol['scenario']}: vincoli violati: {errori}")

    costi1 = dettaglio_costi(sol1, ist, "S1")
    costi2 = dettaglio_costi(sol2, ist, "S2")

    analisi = {}
    for parametro, valori in SENSITIVITA.items():
        analisi[parametro] = {
            "punti": sensitivita(sol1, sol2, ist, parametro, valori),
            "pareggio": punto_di_pareggio(sol1, sol2, ist, parametro),
        }
    capacita = sensitivita_capacita(ist, CAPACITA, criterio)

    risultati = {
        "criterio": criterio,
        "S1": {"soluzione": sol1, "costi": costi1},
        "S2": {"soluzione": sol2, "costi": costi2},
        "sensitivita": analisi,
        "sensitivita_capacita_S2": capacita,
    }

    if stampa:
        u = UNITA[criterio]
        print("=" * 72)
        print(f"PW 23 - inPasta | criterio di ottimizzazione: {criterio}")
        print("=" * 72)
        print(f"\nSCENARIO 1 - un veicolo ({ist['scenari']['S1']['modello']})")
        print(f"  soluzioni enumerate: {sol1['soluzioni_enumerate']}, "
              f"ammissibili: {sol1['soluzioni_ammissibili']}")
        print(f"  giro ottimo: {descrivi_giro(sol1['giri'][0], etichette)}")
        print(f"  valore: {sol1['valore_obiettivo']:g} {u} (peggiore: {sol1['peggiore']:g} {u}; "
              f"sequenze a pari merito: {sol1['pari_merito']})")
        print(f"  carico: {sol1['carichi_kg'][0]} / {sol1['capacita_kg']} kg")
        print(f"\nSCENARIO 2 - due veicoli ({ist['scenari']['S2']['modello']})")
        print(f"  assegnazioni clienti-veicoli: {sol2['assegnazioni_totali']}, "
              f"ammissibili: {sol2['assegnazioni_ammissibili']} "
              f"({sol2['ripartizioni_distinte']} ripartizioni distinte)")
        print(f"  soluzioni enumerate: {sol2['soluzioni_enumerate']}, "
              f"ammissibili: {sol2['soluzioni_ammissibili']}")
        for k, (g, c) in enumerate(zip(sol2["giri"], sol2["carichi_kg"])):
            print(f"  veicolo {'AB'[k]}: {descrivi_giro(g, etichette)}  carico {c}/{sol2['capacita_kg']} kg")
        print(f"  valore: {sol2['valore_obiettivo']:g} {u}")

        print("\nCONFRONTO ECONOMICO (EUR/giorno)")
        print(f"  {'voce':<22}{'Scenario 1':>12}{'Scenario 2':>12}")
        for voce in ("noleggio", "carburante", "usura", "pedaggi", "autisti", "totale"):
            print(f"  {voce:<22}{costi1[voce]:>12.2f}{costi2[voce]:>12.2f}")
        print(f"  {'km totali':<22}{costi1['km_tot']:>12}{costi2['km_tot']:>12}")
        print(f"  {'litri di gasolio':<22}{costi1['litri']:>12.2f}{costi2['litri']:>12.2f}")
        print(f"  {'ore-autista':<22}{costi1['ore_tot']:>12.2f}{costi2['ore_tot']:>12.2f}")
        print(f"  {'fine ultima consegna':<22}{hm(costi1['ultima_consegna_min']):>12}"
              f"{hm(costi2['ultima_consegna_min']):>12}")
        print(f"  {'rientro ultimo veicolo':<22}{hm(costi1['rientro_min']):>12}{hm(costi2['rientro_min']):>12}")

        print("\nSENSITIVITA' AI PREZZI - punti di pareggio")
        for parametro, dati in analisi.items():
            p = dati["pareggio"]
            print(f"  {parametro:<30} pareggio = {p:.2f}" if p is not None
                  else f"  {parametro:<30} nessun pareggio (rette parallele)")
        print("\nSENSITIVITA' ALLA CAPACITA' DEL VEICOLO PICCOLO (scenario 2 ririsolto)")
        for r in capacita:
            if not r["ammissibile"]:
                print(f"  {r['capacita_kg']:>4} kg: nessuna soluzione ammissibile")
                continue
            giri = " / ".join("-".join(etichette[c] for c in g) for g in r["giri"])
            print(f"  {r['capacita_kg']:>4} kg: {giri:<24} {r['km']:>4} km  {r['totale']:>7.2f} EUR"
                  f"  ultima consegna {hm(r['ultima_consegna_min'])}  rientro {hm(r['rientro_min'])}")
    return ist, risultati


def esporta(ist, risultati):
    out = RADICE / "output"
    out.mkdir(exist_ok=True)
    with open(out / f"risultati_{risultati['criterio']}.json", "w", encoding="utf-8") as f:
        json.dump(risultati, f, ensure_ascii=False, indent=2)
    with open(RADICE / "docs" / "dati.js", "w", encoding="utf-8") as f:
        f.write("// File generato da src/main.py - parametri iniziali della pagina (non modificare a mano)\n")
        f.write("const ISTANZA_INIZIALE = ")
        json.dump(ist, f, ensure_ascii=False, indent=2)
        f.write(";\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--criterio", choices=list(CRITERI), default="distanza")
    parser.add_argument("--grafici", action="store_true",
                        help="salva anche le figure PNG in figure/ (richiede matplotlib)")
    args = parser.parse_args()
    ist, risultati = esegui(CRITERI[args.criterio])
    esporta(ist, risultati)
    if args.grafici:
        from grafici import salva_figure
        salva_figure(ist, risultati, RADICE / "figure")
    print("\nRisultati salvati in output/ e docs/dati.js")
