"""Valutazione economica delle soluzioni ottime e analisi di sensitivita'.

Voci di costo considerate (per un giro di consegne giornaliero):
  - noleggio dei veicoli            (EUR/giorno x numero veicoli)
  - carburante                      (km x consumo l/100 km x prezzo gasolio)
  - usura/manutenzione/pneumatici   (km x EUR/km)
  - pedaggi                         (transiti sull'A20, barriera di Buonfornello)
  - costo del lavoro degli autisti  (ore di servizio x EUR/ora; un autista per veicolo)
    ore di servizio = tempo di carico + tempo di guida + soste presso i clienti

Indicatori di servizio:
  - fine dell'ultima consegna: minuti dalla partenza del carico alla fine della
    sosta presso l'ultimo cliente servito (il piu' tardivo tra i veicoli);
  - rientro dell'ultimo veicolo: durata del giro piu' lungo, rientro compreso.
"""
from copy import deepcopy

from enumerazione import costo_giro, matrice_pedaggi, risolvi_scenario2


def tempi_giro(giro, ist):
    """Minuti dalla partenza del carico: (fine ultima consegna, rientro)."""
    c = ist["costi"]
    t = c["tempo_carico_min_per_veicolo"]
    prec = 0
    for cl in giro:
        t += ist["tempi_min"][prec][cl] + c["tempo_servizio_min_per_cliente"]
        prec = cl
    return t, t + ist["tempi_min"][prec][0]


def dettaglio_costi(sol, ist, scenario):
    sc = ist["scenari"][scenario]
    c = ist["costi"]
    ped = matrice_pedaggi(ist)
    km_giri = [costo_giro(g, ist["distanze_km"]) for g in sol["giri"]]
    guida_giri = [costo_giro(g, ist["tempi_min"]) for g in sol["giri"]]
    tempi = [tempi_giro(g, ist) for g in sol["giri"]]
    ore_giri = [r / 60 for _, r in tempi]
    km_tot = sum(km_giri)

    noleggio = sc["noleggio_eur_giorno"] * len(sol["giri"])
    carburante = km_tot * sc["consumo_l_100km"] / 100 * c["prezzo_gasolio_eur_l"]
    usura = km_tot * c["costo_km_usura_eur"]
    pedaggi = sum(costo_giro(g, ped) for g in sol["giri"])
    autisti = sum(ore_giri) * c["costo_orario_autista_eur"]
    return {
        "km_giri": km_giri,
        "guida_min_giri": guida_giri,
        "ore_giri": ore_giri,
        "ultima_consegna_min": max(u for u, _ in tempi),
        "rientro_min": max(r for _, r in tempi),
        "km_tot": km_tot,
        "litri": km_tot * sc["consumo_l_100km"] / 100,
        "ore_tot": sum(ore_giri),
        "noleggio": noleggio,
        "carburante": carburante,
        "usura": usura,
        "pedaggi": pedaggi,
        "autisti": autisti,
        "totale": noleggio + carburante + usura + pedaggi + autisti,
    }


# dove si trova, nell'istanza, ciascun parametro dell'analisi di sensitivita'
POSIZIONE = {
    "costo_orario_autista_eur": ("costi",),
    "prezzo_gasolio_eur_l": ("costi",),
    "costo_km_usura_eur": ("costi",),
    "tempo_carico_min_per_veicolo": ("costi",),
    "noleggio_S1": ("scenari", "S1", "noleggio_eur_giorno"),
    "noleggio_S2": ("scenari", "S2", "noleggio_eur_giorno"),
}


def imposta_parametro(ist, nome, valore):
    nuova = deepcopy(ist)
    percorso = POSIZIONE[nome]
    if len(percorso) == 1:
        nuova[percorso[0]][nome] = valore
    else:
        nuova[percorso[0]][percorso[1]][percorso[2]] = valore
    return nuova


def sensitivita(sol1, sol2, ist, nome, valori):
    """Costi totali dei due scenari per ogni valore del parametro. I percorsi
    ottimi per km o tempo non dipendono dai prezzi: cambia la loro valutazione."""
    righe = []
    for v in valori:
        ist_v = imposta_parametro(ist, nome, v)
        t1 = dettaglio_costi(sol1, ist_v, "S1")["totale"]
        t2 = dettaglio_costi(sol2, ist_v, "S2")["totale"]
        righe.append({"valore": v, "S1": t1, "S2": t2, "conviene": "S1" if t1 <= t2 else "S2"})
    return righe


def punto_di_pareggio(sol1, sol2, ist, nome):
    """Il costo totale e' lineare nel parametro: C(x) = a + b*x.
    Il pareggio si ha per x* = (a1 - a2) / (b2 - b1)."""
    def retta(scenario, sol):
        c0 = dettaglio_costi(sol, imposta_parametro(ist, nome, 0.0), scenario)["totale"]
        c1 = dettaglio_costi(sol, imposta_parametro(ist, nome, 1.0), scenario)["totale"]
        return c0, c1 - c0
    a1, b1 = retta("S1", sol1)
    a2, b2 = retta("S2", sol2)
    if abs(b2 - b1) < 1e-9:
        return None
    return (a1 - a2) / (b2 - b1)


def sensitivita_capacita(ist, valori, criterio="distanze_km"):
    """La capacita' del veicolo piccolo cambia le soluzioni ammissibili, quindi
    per ogni valore si ripete l'intera enumerazione dello scenario 2."""
    righe = []
    for cap in valori:
        nuova = deepcopy(ist)
        nuova["scenari"]["S2"]["capacita_kg"] = cap
        try:
            sol = risolvi_scenario2(nuova, criterio)
        except ValueError:
            righe.append({"capacita_kg": cap, "ammissibile": False})
            continue
        c = dettaglio_costi(sol, nuova, "S2")
        righe.append({"capacita_kg": cap, "ammissibile": True, "giri": sol["giri"],
                      "carichi_kg": sol["carichi_kg"], "km": c["km_tot"], "totale": c["totale"],
                      "ultima_consegna_min": c["ultima_consegna_min"], "rientro_min": c["rientro_min"]})
    return righe
