// Verifica di parita' tra il solutore Python e quello della pagina web.
// Uso: node tests/parita_js.js   (dalla radice della repository)
const fs = require("fs"), vm = require("vm"), path = require("path");
const { execFileSync } = require("child_process");
const radice = path.join(__dirname, "..");

// carica docs/app.js in un contesto senza browser
const ctx = { document: { addEventListener() {}, querySelector() { return null; } }, console };
vm.createContext(ctx);
const base = JSON.parse(fs.readFileSync(path.join(radice, "data", "istanza.json"), "utf8"));
vm.runInContext("const ISTANZA_INIZIALE = " + JSON.stringify(base) + ";\n" +
  fs.readFileSync(path.join(radice, "docs", "app.js"), "utf8") +
  "\nthis.prova = (d, criterio) => { ist = d; const s1 = risolviS1(criterio), s2 = risolviS2(criterio);" +
  " return { S1: { giri: s1.giri, totale: costi(s1, 'S1').totale }, S2: { giri: s2.giri, totale: costi(s2, 'S2').totale } }; };", ctx);

const varianti = [];
const clona = o => JSON.parse(JSON.stringify(o));
const conModifica = (nome, f) => { const d = clona(base); f(d); varianti.push([nome, d]); };
conModifica("dati iniziali", () => {});
conModifica("Caccamo-Cefalù = 31 km (pari merito tra ripartizioni)", d => { d.distanze_km[2][5] = d.distanze_km[5][2] = 31; });
conModifica("capacità piccolo 449 kg", d => { d.scenari.S2.capacita_kg = 449; });
conModifica("capacità piccolo 400 kg", d => { d.scenari.S2.capacita_kg = 400; });
conModifica("domande modificate", d => { d.nodi[1].domanda_kg = 100; d.nodi[5].domanda_kg = 300; });
conModifica("tempi tutti uguali (molti pari merito)", d => { d.tempi_min = d.tempi_min.map((r, i) => r.map((v, j) => i === j ? 0 : 20)); });

let errori = 0, prove = 0;
for (const [nome, d] of varianti) for (const criterio of ["distanze_km", "tempi_min", "costo"]) {
  const js = ctx.prova(clona(d), criterio);
  const py = JSON.parse(execFileSync("python3", [path.join(__dirname, "risolvi_json.py")],
    { input: JSON.stringify({ istanza: d, criterio }) }).toString());
  for (const s of ["S1", "S2"]) {
    prove++;
    const ok = JSON.stringify(js[s].giri) === JSON.stringify(py[s].giri) && Math.abs(js[s].totale - py[s].totale) < 1e-6;
    if (!ok) { errori++; console.log(`DIVERSO  ${nome} | ${criterio} | ${s}: JS ${JSON.stringify(js[s])} PY ${JSON.stringify(py[s])}`); }
  }
}
console.log(errori ? `${errori} differenze su ${prove} confronti` : `Parità Python-JavaScript: ${prove} confronti su ${varianti.length} istanze e 3 criteri, nessuna differenza`);
process.exit(errori ? 1 : 0);
