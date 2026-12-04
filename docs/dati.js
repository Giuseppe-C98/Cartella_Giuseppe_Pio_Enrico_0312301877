// File generato da src/main.py - parametri iniziali della pagina (non modificare a mano)
const ISTANZA_INIZIALE = {
  "descrizione": "Istanza PW 23 - pastificio inPasta (Sciara, PA): 1 deposito + 5 clienti. Distanze stradali in km e tempi di guida in minuti, resi simmetrici (media andata/ritorno).",
  "fonte_distanze": "Km e minuti dei percorsi stradali piu' rapidi tra i centri abitati (OpenStreetMap/OSRM, con verifica su Google Maps); coppie Cerda-Trabia e Trabia-Cefalù rilevate su Google Maps. Non e' garantita la disuguaglianza triangolare (es. Cerda-Trabia).",
  "nodi": [
    {
      "id": 0,
      "nome": "Sciara (deposito inPasta)",
      "sigla": "SCI",
      "lat": 37.9144,
      "lon": 13.7617,
      "domanda_kg": 0
    },
    {
      "id": 1,
      "nome": "Termini Imerese",
      "sigla": "TER",
      "lat": 37.9858,
      "lon": 13.6964,
      "domanda_kg": 180
    },
    {
      "id": 2,
      "nome": "Caccamo",
      "sigla": "CAC",
      "lat": 37.9325,
      "lon": 13.6658,
      "domanda_kg": 120
    },
    {
      "id": 3,
      "nome": "Cerda",
      "sigla": "CER",
      "lat": 37.9036,
      "lon": 13.8164,
      "domanda_kg": 90
    },
    {
      "id": 4,
      "nome": "Trabia",
      "sigla": "TRA",
      "lat": 37.9969,
      "lon": 13.6519,
      "domanda_kg": 150
    },
    {
      "id": 5,
      "nome": "Cefalù",
      "sigla": "CEF",
      "lat": 38.0389,
      "lon": 14.0225,
      "domanda_kg": 210
    }
  ],
  "distanze_km": [
    [
      0,
      15,
      13,
      14,
      19,
      35
    ],
    [
      15,
      0,
      11,
      19,
      5,
      37
    ],
    [
      13,
      11,
      0,
      29,
      15,
      45
    ],
    [
      14,
      19,
      29,
      0,
      33,
      37
    ],
    [
      19,
      5,
      15,
      33,
      0,
      41
    ],
    [
      35,
      37,
      45,
      37,
      41,
      0
    ]
  ],
  "tempi_min": [
    [
      0,
      20,
      19,
      22,
      25,
      39
    ],
    [
      20,
      0,
      14,
      26,
      7,
      35
    ],
    [
      19,
      14,
      0,
      37,
      17,
      42
    ],
    [
      22,
      26,
      37,
      0,
      31,
      43
    ],
    [
      25,
      7,
      17,
      31,
      0,
      37
    ],
    [
      39,
      35,
      42,
      43,
      37,
      0
    ]
  ],
  "scenari": {
    "S1": {
      "nome": "Un veicolo grande",
      "n_veicoli": 1,
      "modello": "Iveco Daily 35 (furgone 17,5 m³, tariffa di furgone standard)",
      "capacita_kg": 1000,
      "noleggio_eur_giorno": 100.82,
      "consumo_l_100km": 11.0
    },
    "S2": {
      "nome": "Due veicoli piccoli identici",
      "n_veicoli": 2,
      "modello": "Fiat Doblò Cargo (3,2 m³, tariffa di furgone standard)",
      "capacita_kg": 450,
      "noleggio_eur_giorno": 72.18,
      "consumo_l_100km": 6.5
    }
  },
  "costi": {
    "prezzo_gasolio_eur_l": 2.2,
    "costo_km_usura_eur": 0.05,
    "costo_orario_autista_eur": 21.0,
    "tempo_servizio_min_per_cliente": 15,
    "tempo_carico_min_per_veicolo": 20,
    "pedaggio_a20_eur": 1.0
  },
  "archi_pedaggio": {
    "descrizione": "Archi che usano l'A20 con barriera di Buonfornello (tutti i collegamenti con Cefalù)",
    "archi": [
      [
        0,
        5
      ],
      [
        1,
        5
      ],
      [
        2,
        5
      ],
      [
        3,
        5
      ],
      [
        4,
        5
      ]
    ]
  }
};
