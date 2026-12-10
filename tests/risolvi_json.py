"""Supporto a tests/parita_js.js: legge un'istanza (JSON) e un criterio da
stdin e stampa giri e costi calcolati dal solutore Python."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from istanza import valida_istanza                       # noqa: E402
from enumerazione import risolvi_scenario1, risolvi_scenario2  # noqa: E402
from costi import dettaglio_costi                        # noqa: E402

richiesta = json.load(sys.stdin)
ist, criterio = richiesta["istanza"], richiesta["criterio"]
valida_istanza(ist)
s1, s2 = risolvi_scenario1(ist, criterio), risolvi_scenario2(ist, criterio)
print(json.dumps({
    "S1": {"giri": s1["giri"], "totale": round(dettaglio_costi(s1, ist, "S1")["totale"], 6)},
    "S2": {"giri": s2["giri"], "totale": round(dettaglio_costi(s2, ist, "S2")["totale"], 6)},
}))
