"""Caricamento e validazione dell'istanza (deposito + 5 clienti).

L'istanza e' descritta in data/istanza.json: nodi del grafo, matrici delle
distanze (km) e dei tempi di guida (minuti), archi a pedaggio, dati dei due
scenari di flotta e voci di costo unitarie.
"""
import json
from pathlib import Path

PERCORSO_DEFAULT = Path(__file__).resolve().parent.parent / "data" / "istanza.json"


def carica_istanza(percorso=PERCORSO_DEFAULT):
    """Legge il file JSON e restituisce un dizionario gia' validato."""
    with open(percorso, encoding="utf-8") as f:
        ist = json.load(f)
    valida_istanza(ist)
    return ist


def valida_istanza(ist):
    """Vincoli di integrita' sui dati: matrici quadrate e simmetriche con
    diagonale nulla, valori non negativi, distanze positive fuori diagonale,
    domande non negative, flotte e capacita' coerenti con la traccia."""
    n = len(ist["nodi"])
    for nome in ("distanze_km", "tempi_min"):
        m = ist[nome]
        if len(m) != n or any(len(riga) != n for riga in m):
            raise ValueError(f"La matrice {nome} deve essere {n}x{n}")
        for i in range(n):
            if m[i][i] != 0:
                raise ValueError(f"{nome}: la diagonale deve essere nulla (nodo {i})")
            for j in range(n):
                if m[i][j] < 0:
                    raise ValueError(f"{nome}: valore negativo in ({i},{j})")
                if i != j and m[i][j] == 0:
                    raise ValueError(f"{nome}: valore nullo fuori diagonale in ({i},{j})")
                if m[i][j] != m[j][i]:
                    raise ValueError(f"{nome}: matrice non simmetrica in ({i},{j})")
    if ist["nodi"][0]["domanda_kg"] != 0:
        raise ValueError("Il deposito (nodo 0) non ha domanda")
    for nodo in ist["nodi"][1:]:
        if nodo["domanda_kg"] < 0:
            raise ValueError(f"Domanda negativa per {nodo['nome']}")
    for i, j in ist.get("archi_pedaggio", {}).get("archi", []):
        if not (0 <= i < n and 0 <= j < n) or i == j:
            raise ValueError(f"Arco a pedaggio non valido: ({i},{j})")

    s1, s2 = ist["scenari"]["S1"], ist["scenari"]["S2"]
    # il solutore e' scritto per 1 veicolo (scenario 1) e 2 veicoli (scenario 2)
    if s1["n_veicoli"] != 1 or s2["n_veicoli"] != 2:
        raise ValueError("Il solutore prevede 1 veicolo nello scenario 1 e 2 nello scenario 2")
    domanda_tot = sum(nodo["domanda_kg"] for nodo in ist["nodi"])
    if s1["capacita_kg"] < domanda_tot:
        raise ValueError("Scenario 1: il veicolo unico deve poter servire tutti i clienti")
    if s2["capacita_kg"] >= domanda_tot:
        raise ValueError("Scenario 2: con questa capacita' basterebbe un solo veicolo; "
                         "la traccia richiede che servano entrambi")
    for nodo in ist["nodi"][1:]:
        if nodo["domanda_kg"] > s2["capacita_kg"]:
            raise ValueError(f"Scenario 2: l'ordine di {nodo['nome']} supera la capacita' "
                             "di un veicolo piccolo")
    if 2 * s2["capacita_kg"] < domanda_tot:
        raise ValueError("Scenario 2: la capacita' complessiva non basta a servire i clienti")
    return True
