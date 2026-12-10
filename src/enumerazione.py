"""Risoluzione per ENUMERAZIONE COMPLETA (nessuna euristica, nessun solutore).

Scenario 1 (TSP): un solo veicolo parte dal deposito, visita tutti i clienti
una volta e rientra. Si generano tutte le n! sequenze di visita dei clienti
(5! = 120) e si sceglie la migliore.

Scenario 2 (VRP capacitato con 2 veicoli identici): ogni cliente viene
assegnato al veicolo A o al veicolo B (2^5 = 32 assegnazioni). Per ogni
assegnazione si verifica il vincolo di capacita' di ciascun veicolo e, se
rispettato, si enumerano tutte le sequenze di visita di ciascun sotto-giro.

Criteri di ottimizzazione: "distanze_km", "tempi_min" oppure "costo"
(costo variabile del giro: carburante, usura, autista alla guida, pedaggi;
le altre voci sono fisse all'interno di uno scenario).

Regola di spareggio (identica in Python e nella pagina web), a parita' di valore:
  1. criterio secondario (tempo se si ottimizzano i km, km negli altri casi);
  2. minori kg x minuti a bordo, cioe' il minor tempo complessivo della merce
     nel furgone, pesato per i chilogrammi (la pasta fresca resta meno a bordo);
  3. ordine lessicografico delle sequenze (rende il risultato deterministico).
"""
from itertools import permutations, product

DEPOSITO = 0
CRITERI = ("distanze_km", "tempi_min", "costo")


def costo_giro(giro, matrice):
    """Lunghezza (o tempo, o costo) di un giro chiuso deposito -> clienti -> deposito."""
    if not giro:
        return 0
    totale = matrice[DEPOSITO][giro[0]]
    for a, b in zip(giro, giro[1:]):
        totale += matrice[a][b]
    totale += matrice[giro[-1]][DEPOSITO]
    return totale


def matrice_pedaggi(ist):
    n = len(ist["nodi"])
    p = [[0.0] * n for _ in range(n)]
    tariffa = ist["costi"].get("pedaggio_a20_eur", 0.0)
    for i, j in ist.get("archi_pedaggio", {}).get("archi", []):
        p[i][j] = p[j][i] = tariffa
    return p


def matrice_costo(ist, scenario):
    """Costo variabile di ciascun arco per un veicolo dello scenario (EUR)."""
    c, sc = ist["costi"], ist["scenari"][scenario]
    eur_km = sc["consumo_l_100km"] / 100 * c["prezzo_gasolio_eur_l"] + c["costo_km_usura_eur"]
    eur_min = c["costo_orario_autista_eur"] / 60
    ped = matrice_pedaggi(ist)
    n = len(ist["nodi"])
    return [[ist["distanze_km"][i][j] * eur_km + ist["tempi_min"][i][j] * eur_min + ped[i][j]
             for j in range(n)] for i in range(n)]


def matrice_criterio(ist, criterio, scenario):
    if criterio not in CRITERI:
        raise ValueError(f"Criterio sconosciuto: {criterio}")
    return matrice_costo(ist, scenario) if criterio == "costo" else ist[criterio]


def secondario(criterio):
    return "tempi_min" if criterio == "distanze_km" else "distanze_km"


def kg_minuti(giro, ist):
    """Somma, per ogni cliente, di domanda x istante di arrivo (minuti dalla
    partenza del carico): misura quanto a lungo la merce resta a bordo."""
    c = ist["costi"]
    t = c["tempo_carico_min_per_veicolo"]
    totale, prec = 0, DEPOSITO
    for cl in giro:
        t += ist["tempi_min"][prec][cl]
        totale += ist["nodi"][cl]["domanda_kg"] * t
        t += c["tempo_servizio_min_per_cliente"]
        prec = cl
    return totale


def _r(v):
    """Arrotondamento per confronti robusti tra numeri decimali."""
    return round(v, 6)


def enumera_giri(clienti, ist, criterio, scenario):
    """TUTTE le sequenze di visita di un insieme di clienti, ordinate dalla
    migliore alla peggiore secondo criterio e regola di spareggio.
    Ogni elemento: (chiave, giro) con chiave = (valore, secondario, kg_min, giro)."""
    m = matrice_criterio(ist, criterio, scenario)
    m2 = ist[secondario(criterio)]
    tutti = []
    for p in permutations(clienti):
        g = list(p)
        tutti.append(((_r(costo_giro(g, m)), _r(costo_giro(g, m2)), kg_minuti(g, ist), g), g))
    tutti.sort(key=lambda x: x[0])
    return tutti


def risolvi_scenario1(ist, criterio="distanze_km"):
    """TSP per enumerazione completa."""
    clienti = list(range(1, len(ist["nodi"])))
    domanda = sum(ist["nodi"][c]["domanda_kg"] for c in clienti)
    cap = ist["scenari"]["S1"]["capacita_kg"]
    ammissibile = domanda <= cap
    tutti = enumera_giri(clienti, ist, criterio, "S1")
    chiave, giro = tutti[0]
    return {
        "scenario": "S1",
        "criterio": criterio,
        "giri": [giro],
        "carichi_kg": [domanda],
        "capacita_kg": cap,
        "valore_obiettivo": chiave[0],
        "soluzioni_enumerate": len(tutti),
        "soluzioni_ammissibili": len(tutti) if ammissibile else 0,
        "pari_merito": sum(1 for k, _ in tutti if k[0] == chiave[0]),
        "peggiore": tutti[-1][0][0],
        "classifica": [(k[0], g) for k, g in tutti[:10]],
    }


def risolvi_scenario2(ist, criterio="distanze_km"):
    """VRP capacitato a 2 veicoli per enumerazione completa."""
    dom = [n["domanda_kg"] for n in ist["nodi"]]
    cap = ist["scenari"]["S2"]["capacita_kg"]
    clienti = list(range(1, len(ist["nodi"])))

    enumerate_tot = ammissibili_tot = assegnazioni_tot = assegnazioni_amm = 0
    migliore = None            # (chiave, giri, carichi)
    elenco = []                # migliore soluzione per ogni ripartizione ammissibile

    for assegnazione in product((0, 1), repeat=len(clienti)):
        assegnazioni_tot += 1
        gruppo_a = [c for c, v in zip(clienti, assegnazione) if v == 0]
        gruppo_b = [c for c, v in zip(clienti, assegnazione) if v == 1]
        giri_a = enumera_giri(gruppo_a, ist, criterio, "S2")
        giri_b = enumera_giri(gruppo_b, ist, criterio, "S2")
        enumerate_tot += len(giri_a) * len(giri_b)
        carico_a = sum(dom[c] for c in gruppo_a)
        carico_b = sum(dom[c] for c in gruppo_b)
        # vincoli: capacita' di ciascun veicolo, entrambi i veicoli utilizzati
        if carico_a > cap or carico_b > cap or not gruppo_a or not gruppo_b:
            continue
        assegnazioni_amm += 1
        ammissibili_tot += len(giri_a) * len(giri_b)
        # veicoli identici: "A" e' sempre il veicolo che serve il cliente con indice minore
        scambia = min(gruppo_b) < min(gruppo_a)
        for ka, ga in giri_a:
            for kb, gb in giri_b:
                (k1, g1, c1), (k2, g2, c2) = ((kb, gb, carico_b), (ka, ga, carico_a)) if scambia \
                    else ((ka, ga, carico_a), (kb, gb, carico_b))
                chiave = (_r(k1[0] + k2[0]), _r(k1[1] + k2[1]), k1[2] + k2[2], g1, g2)
                if migliore is None or chiave < migliore[0]:
                    migliore = (chiave, [g1, g2], [c1, c2])
        if not scambia:        # ogni ripartizione compare due volte: la si elenca una volta
            elenco.append((_r(giri_a[0][0][0] + giri_b[0][0][0]), giri_a[0][1], giri_b[0][1],
                           carico_a, carico_b))

    if migliore is None:
        raise ValueError("Scenario 2: nessuna soluzione ammissibile")
    elenco.sort(key=lambda x: (x[0], x[1], x[2]))
    chiave, giri, carichi = migliore
    return {
        "scenario": "S2",
        "criterio": criterio,
        "giri": giri,
        "carichi_kg": carichi,
        "capacita_kg": cap,
        "valore_obiettivo": chiave[0],
        "soluzioni_enumerate": enumerate_tot,
        "soluzioni_ammissibili": ammissibili_tot,
        "assegnazioni_totali": assegnazioni_tot,
        "assegnazioni_ammissibili": assegnazioni_amm,
        "ripartizioni_distinte": len(elenco),
        "classifica": elenco[:10],
    }


def verifica_soluzione(sol, ist):
    """Verifica indipendente dei vincoli, senza usare le funzioni del solutore:
    ogni cliente servito esattamente una volta, nello scenario 2 entrambi i
    veicoli usati, capacita' rispettata, carichi e valore obiettivo coerenti."""
    clienti = set(range(1, len(ist["nodi"])))
    errori = []
    visitati = [c for g in sol["giri"] for c in g]
    if sorted(visitati) != sorted(clienti):
        errori.append("non tutti i clienti sono serviti esattamente una volta")
    if sol["scenario"] == "S2" and (len(sol["giri"]) != 2 or any(not g for g in sol["giri"])):
        errori.append("nello scenario 2 devono essere usati entrambi i veicoli")
    for g, carico in zip(sol["giri"], sol["carichi_kg"]):
        reale = 0
        for c in g:
            reale += ist["nodi"][c]["domanda_kg"]
        if reale != carico:
            errori.append("carico dichiarato non coerente")
        if carico > sol["capacita_kg"]:
            errori.append(f"capacita' superata ({carico} > {sol['capacita_kg']} kg)")
    m = matrice_criterio(ist, sol["criterio"], sol["scenario"])
    ricalcolo = 0
    for g in sol["giri"]:
        seq = [0] + g + [0]
        for k in range(len(seq) - 1):
            ricalcolo += m[seq[k]][seq[k + 1]]
    if abs(ricalcolo - sol["valore_obiettivo"]) > 1e-6:
        errori.append("valore obiettivo non coerente")
    return errori
