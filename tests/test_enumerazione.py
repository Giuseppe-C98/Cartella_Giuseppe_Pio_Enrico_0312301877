"""Test automatici: python -m unittest discover -s tests"""
import copy
import sys
import unittest
from itertools import permutations
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from istanza import carica_istanza, valida_istanza                    # noqa: E402
from enumerazione import (risolvi_scenario1, risolvi_scenario2,         # noqa: E402
                          costo_giro, verifica_soluzione, matrice_criterio)
from costi import dettaglio_costi, punto_di_pareggio, imposta_parametro  # noqa: E402


class TestEnumerazione(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ist = carica_istanza()

    def test_numero_soluzioni(self):
        self.assertEqual(risolvi_scenario1(self.ist)["soluzioni_enumerate"], 120)    # 5!
        s2 = risolvi_scenario2(self.ist)
        self.assertEqual(s2["assegnazioni_totali"], 32)                             # 2^5
        self.assertEqual(s2["soluzioni_enumerate"], 720)    # somma su k di C(5,k)*k!*(5-k)! = 6*5!
        self.assertEqual(s2["assegnazioni_ammissibili"], 12)
        self.assertEqual(s2["ripartizioni_distinte"], 6)                            # A/B scambiati
        self.assertEqual(s2["soluzioni_ammissibili"], 144)

    def test_valori_ottimi(self):
        attesi = {"distanze_km": (121, 134), "tempi_min": (142, 167)}
        for criterio, (v1, v2) in attesi.items():
            self.assertEqual(risolvi_scenario1(self.ist, criterio)["valore_obiettivo"], v1)
            self.assertEqual(risolvi_scenario2(self.ist, criterio)["valore_obiettivo"], v2)

    def test_vincoli(self):
        for criterio in ("distanze_km", "tempi_min", "costo"):
            for sol in (risolvi_scenario1(self.ist, criterio), risolvi_scenario2(self.ist, criterio)):
                self.assertEqual(verifica_soluzione(sol, self.ist), [])

    def test_scenario2_con_metodo_alternativo(self):
        """Controllo incrociato, per ogni criterio: si enumerano tutte le
        permutazioni dei 5 clienti e tutti i punti di taglio in due giri."""
        dom = [n["domanda_kg"] for n in self.ist["nodi"]]
        cap = self.ist["scenari"]["S2"]["capacita_kg"]
        for criterio in ("distanze_km", "tempi_min", "costo"):
            m = matrice_criterio(self.ist, criterio, "S2")
            best = min(costo_giro(list(p[:k]), m) + costo_giro(list(p[k:]), m)
                       for p in permutations(range(1, 6)) for k in range(1, 5)
                       if sum(dom[c] for c in p[:k]) <= cap and sum(dom[c] for c in p[k:]) <= cap)
            self.assertAlmostEqual(best, risolvi_scenario2(self.ist, criterio)["valore_obiettivo"], places=6)

    def test_minimo_km_coincide_con_minimo_costo(self):
        for ris in (risolvi_scenario1, risolvi_scenario2):
            self.assertEqual(ris(self.ist, "distanze_km")["giri"], ris(self.ist, "costo")["giri"])

    def test_spareggio_ordini_grandi_prima(self):
        # il giro B (Cerda e Cefalu') ha due versi equivalenti: si serve prima Cefalu' (210 kg)
        self.assertEqual(risolvi_scenario2(self.ist)["giri"][1], [5, 3])

    def test_validazione(self):
        casi = []
        d = copy.deepcopy(self.ist); d["nodi"][3]["domanda_kg"] = -50; casi.append(d)
        d = copy.deepcopy(self.ist); d["scenari"]["S2"]["n_veicoli"] = 3; casi.append(d)
        d = copy.deepcopy(self.ist); d["nodi"][5]["domanda_kg"] = 460; casi.append(d)
        d = copy.deepcopy(self.ist); d["distanze_km"][1][4] = d["distanze_km"][4][1] = 0; casi.append(d)
        d = copy.deepcopy(self.ist); d["scenari"]["S2"]["capacita_kg"] = 800; casi.append(d)
        for caso in casi:
            with self.assertRaises(ValueError):
                valida_istanza(caso)

    def test_pareggio(self):
        s1, s2 = risolvi_scenario1(self.ist), risolvi_scenario2(self.ist)
        x = punto_di_pareggio(s1, s2, self.ist, "noleggio_S2")
        self.assertAlmostEqual(x, 47.27, places=2)
        ist_x = imposta_parametro(self.ist, "noleggio_S2", x)
        self.assertAlmostEqual(dettaglio_costi(s1, ist_x, "S1")["totale"],
                               dettaglio_costi(s2, ist_x, "S2")["totale"], places=6)


if __name__ == "__main__":
    unittest.main()
