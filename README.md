# PW 23 · Pianificazione dei percorsi di consegna e analisi comparativa dei costi di flotta mediante enumerazione completa: il caso del pastificio inPasta di Sciara (PA)

Giuseppe Pio Enrico Cartella · matricola 0312301877 · repository: https://github.com/Giuseppe-C98/PW23_Giuseppe_Pio_Enrico_Cartella_0312301877

Project work del CdS in Informatica per le Aziende Digitali (L-31), Tema 1 "La digitalizzazione dell'impresa", traccia 23:
*Sviluppo di un codice Python per la pianificazione e il confronto economico dei percorsi di consegna di un'impresa agroalimentare.*

Un deposito (Sciara) e cinque clienti (Termini Imerese, Caccamo, Cerda, Trabia, Cefalù). Si confrontano due scenari, entrambi risolti per **enumerazione completa**:

| Scenario | Flotta | Modello |
|---|---|---|
| 1 | un furgone da 1.000 kg (Iveco Daily 35) | TSP: 5! = 120 sequenze |
| 2 | due furgoni identici da 450 kg (Fiat Doblò Cargo) | VRP capacitato: 2⁵ = 32 assegnazioni, 720 soluzioni complete |

Criteri di ottimizzazione: distanza (km), tempo di guida (min) o costo variabile (€). A parità di valore si applica la stessa regola di spareggio in Python e nella pagina web: criterio secondario, poi minori kg×minuti a bordo (minor tempo complessivo della merce nel furgone, pesato per i kg), poi ordine lessicografico.

## Struttura

```
data/istanza.json        dati dell'istanza: nodi, distanze (km), tempi (min), archi a pedaggio, veicoli, costi
src/istanza.py           caricamento e validazione dei dati (vincoli di integrità)
src/enumerazione.py      enumerazione completa (TSP e VRP a 2 veicoli), spareggio, verifica dei vincoli
src/costi.py             costi per voce, indicatori di servizio, sensitività, punti di pareggio
src/grafici.py           figure PNG per il rapporto (matplotlib)
src/main.py              programma principale
tests/                   test automatici (unittest) e verifica di parità Python–JavaScript
output/                  risultati in JSON (generati)
figure/                  figure PNG (generate)
docs/index.html          pagina HTML con parametri modificabili (pubblicata con GitHub Pages)
docs/style.css, app.js   stile e logica della pagina
docs/dati.js             parametri iniziali della pagina (generato da main.py)
```

## Esecuzione

Serve Python 3.8 o successivo. Il solutore usa solo la libreria standard; `matplotlib` serve solo per le figure.

```bash
python src/main.py                    # ottimizza la distanza
python src/main.py --criterio tempo   # ottimizza il tempo di guida
python src/main.py --criterio costo   # ottimizza il costo variabile
python src/main.py --grafici          # salva anche le figure in figure/
python -m unittest discover -s tests  # test del solutore
node tests/parita_js.js               # parità tra Python e pagina web (richiede Node.js)
```

Note:
- Per cambiare l'istanza si modifica `data/istanza.json` e si rilancia `main.py`. Ogni esecuzione **rigenera `docs/dati.js`**: eventuali modifiche fatte a mano a quel file vanno perse.
- Le figure del rapporto sono quelle del criterio distanza. Con `--criterio tempo` o `--criterio costo` le figure vengono salvate con un suffisso (`_tempi_min`, `_costo`) e non sovrascrivono quelle del rapporto.
- Se la capacità del furgone piccolo basta da sola a servire tutti i clienti, Python si ferma con un errore (la traccia richiede che servano entrambi i veicoli); la pagina web, per permettere le simulazioni, mostra un avviso e prosegue.

## Pagina HTML

- Online: **https://giuseppe-c98.github.io/PW23_Giuseppe_Pio_Enrico_Cartella_0312301877/** (GitHub Pages).
- In locale: aprire `docs/index.html` con un browser (doppio clic, nessun server necessario).

Pubblicazione: *Settings → Pages → Build and deployment → Deploy from a branch*, branch `main`, cartella **`/docs`**.

Nella pagina si possono modificare quantità, distanze, tempi, capacità, tariffe di noleggio, consumi, costi unitari e pedaggio, scegliere il criterio di ottimizzazione e il parametro e l'intervallo dell'analisi di sensitività (compresa la capacità del furgone piccolo, per la quale l'enumerazione viene ripetuta per ogni valore). Ogni modifica ripete l'enumerazione completa in JavaScript, con lo stesso algoritmo del codice Python.

## Risultati con i dati iniziali (criterio distanza)

- Scenario 1: SCI → CAC → TER → TRA → CEF → CER → SCI, **121 km**; ultima consegna dopo 3 h 35, rientro dopo 3 h 57.
- Scenario 2: A = SCI → TER → TRA → CAC → SCI (450 kg, 48 km); B = SCI → CEF → CER → SCI (300 kg, 86 km); **134 km**; ultima consegna dopo 2 h 12, rientro dopo 2 h 34.
- Costo giornaliero: **221,10 €** (scenario 1) contro **270,92 €** (scenario 2).
- Lo scenario 2 diventa conveniente se il furgone piccolo costa meno di **47,27 €/giorno** o se quello grande costa più di **150,64 €/giorno**.
- Ottimizzando il costo variabile si ottengono gli stessi giri.
