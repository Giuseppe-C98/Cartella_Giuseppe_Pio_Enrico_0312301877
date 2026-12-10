/* PW 23 - inPasta. Logica della pagina.
 * Replica in JavaScript lo stesso algoritmo a ENUMERAZIONE COMPLETA del codice
 * Python (src/enumerazione.py e src/costi.py), cosi' che ogni modifica dei
 * parametri da parte dell'utente ricalcoli subito percorsi ottimi e costi.
 */
"use strict";

const DEPOSITO = 0;
let ist = clona(ISTANZA_INIZIALE);

function clona(o) { return JSON.parse(JSON.stringify(o)); }
const fmt = (v, d = 2) => Number(v).toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = v => fmt(v) + " €";
const $ = s => document.querySelector(s);

/* ------------------------------------------------------------------ */
/*  Enumerazione completa (stesso algoritmo e stessa regola di          */
/*  spareggio di src/enumerazione.py)                                   */
/* ------------------------------------------------------------------ */
function permutazioni(arr) {             // ordine lessicografico, come itertools.permutations
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  arr.forEach((x, i) => {
    const resto = arr.slice(0, i).concat(arr.slice(i + 1));
    permutazioni(resto).forEach(p => out.push([x].concat(p)));
  });
  return out;
}

function costoGiro(giro, m) {
  if (!giro.length) return 0;
  let t = m[DEPOSITO][giro[0]];
  for (let k = 0; k < giro.length - 1; k++) t += m[giro[k]][giro[k + 1]];
  return t + m[giro[giro.length - 1]][DEPOSITO];
}

function matricePedaggi(d = ist) {
  const n = d.nodi.length, p = Array.from({ length: n }, () => Array(n).fill(0));
  const tar = d.costi.pedaggio_a20_eur || 0;
  ((d.archi_pedaggio || {}).archi || []).forEach(([i, j]) => { p[i][j] = tar; p[j][i] = tar; });
  return p;
}

function matriceCosto(scen, d = ist) {   // costo variabile di ogni arco (€)
  const c = d.costi, sc = d.scenari[scen], ped = matricePedaggi(d);
  const eurKm = sc.consumo_l_100km / 100 * c.prezzo_gasolio_eur_l + c.costo_km_usura_eur;
  const eurMin = c.costo_orario_autista_eur / 60;
  return d.distanze_km.map((r, i) => r.map((km, j) => km * eurKm + d.tempi_min[i][j] * eurMin + ped[i][j]));
}

const matriceCriterio = (criterio, scen, d = ist) => criterio === "costo" ? matriceCosto(scen, d) : d[criterio];
const secondario = criterio => criterio === "distanze_km" ? "tempi_min" : "distanze_km";
const r6 = v => Math.round(v * 1e6) / 1e6;

function kgMinuti(giro, d = ist) {       // domanda x istante di arrivo: merce "a bordo"
  let t = d.costi.tempo_carico_min_per_veicolo, tot = 0, prec = DEPOSITO;
  for (const cl of giro) {
    t += d.tempi_min[prec][cl]; tot += d.nodi[cl].domanda_kg * t;
    t += d.costi.tempo_servizio_min_per_cliente; prec = cl;
  }
  return tot;
}

function confronta(a, b) {               // confronto lessicografico di chiavi (numeri e array)
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    if (Array.isArray(x)) { const c = confronta(x, y); if (c) return c; if (x.length !== y.length) return x.length - y.length; }
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

function enumeraGiri(clienti, criterio, scen, d = ist) {
  const m = matriceCriterio(criterio, scen, d), m2 = d[secondario(criterio)];
  return permutazioni(clienti)
    .map(g => ({ k: [r6(costoGiro(g, m)), r6(costoGiro(g, m2)), kgMinuti(g, d), g], g }))
    .sort((a, b) => confronta(a.k, b.k));
}

function risolviS1(criterio, d = ist) {
  const clienti = d.nodi.slice(1).map(n => n.id);
  const domanda = d.nodi.reduce((s, n) => s + n.domanda_kg, 0);
  const cap = d.scenari.S1.capacita_kg;
  const tutti = enumeraGiri(clienti, criterio, "S1", d);
  return {
    scenario: "S1", criterio, giri: [tutti[0].g], carichi: [domanda], cap,
    ammissibile: domanda <= cap, valore: tutti[0].k[0], peggiore: tutti[tutti.length - 1].k[0],
    enumerate: tutti.length, ammissibili: domanda <= cap ? tutti.length : 0,
    pariMerito: tutti.filter(t => t.k[0] === tutti[0].k[0]).length,
    classifica: tutti.slice(0, 8).map(t => ({ v: t.k[0], giri: [t.g] }))
  };
}

function risolviS2(criterio, d = ist) {
  const dom = d.nodi.map(n => n.domanda_kg);
  const cap = d.scenari.S2.capacita_kg;
  const clienti = d.nodi.slice(1).map(n => n.id);
  const n = clienti.length, nA = 1 << n;
  const bit = i => 1 << (n - 1 - i);     // stesso ordine di itertools.product
  let enumerate = 0, ammissibili = 0, assAmm = 0, migliore = null;
  const elenco = [];
  for (let mask = 0; mask < nA; mask++) {
    const A = clienti.filter((c, i) => !(mask & bit(i)));
    const B = clienti.filter((c, i) => (mask & bit(i)));
    const gA = enumeraGiri(A, criterio, "S2", d), gB = enumeraGiri(B, criterio, "S2", d);
    enumerate += gA.length * gB.length;
    const cA = A.reduce((s, c) => s + dom[c], 0), cB = B.reduce((s, c) => s + dom[c], 0);
    if (cA > cap || cB > cap || !A.length || !B.length) continue;   // vincoli
    assAmm++;
    ammissibili += gA.length * gB.length;
    const scambia = Math.min(...B) < Math.min(...A);   // "A" serve il cliente di indice minore
    for (const a of gA) for (const b of gB) {
      const [p, q, c1, c2] = scambia ? [b, a, cB, cA] : [a, b, cA, cB];
      const k = [r6(p.k[0] + q.k[0]), r6(p.k[1] + q.k[1]), p.k[2] + q.k[2], p.g, q.g];
      if (!migliore || confronta(k, migliore.k) < 0) migliore = { k, giri: [p.g, q.g], carichi: [c1, c2] };
    }
    if (!scambia) elenco.push({ v: r6(gA[0].k[0] + gB[0].k[0]), giri: [gA[0].g, gB[0].g], carichi: [cA, cB] });
  }
  elenco.sort((a, b) => confronta([a.v, a.giri[0], a.giri[1]], [b.v, b.giri[0], b.giri[1]]));
  if (!migliore) return { scenario: "S2", criterio, ammissibile: false, enumerate, ammissibili: 0, assAmm: 0, cap };
  return {
    scenario: "S2", criterio, cap, ammissibile: true, giri: migliore.giri, carichi: migliore.carichi,
    valore: migliore.k[0], enumerate, ammissibili, assAmm, assTot: nA, ripartizioni: elenco.length,
    classifica: elenco.slice(0, 8)
  };
}

/* ------------------------------------------------------------------ */
/*  Costi e indicatori di servizio (come src/costi.py)                  */
/* ------------------------------------------------------------------ */
function tempiGiro(g, d) {               // minuti: [fine ultima consegna, rientro]
  let t = d.costi.tempo_carico_min_per_veicolo, prec = DEPOSITO;
  for (const cl of g) { t += d.tempi_min[prec][cl] + d.costi.tempo_servizio_min_per_cliente; prec = cl; }
  return [t, t + d.tempi_min[prec][DEPOSITO]];
}

function costi(sol, scen, d = ist) {
  const sc = d.scenari[scen], c = d.costi, ped = matricePedaggi(d);
  const km = sol.giri.map(g => costoGiro(g, d.distanze_km));
  const tempi = sol.giri.map(g => tempiGiro(g, d));
  const ore = tempi.map(t => t[1] / 60);
  const kmTot = km.reduce((a, b) => a + b, 0);
  const oreTot = ore.reduce((a, b) => a + b, 0);
  const r = {
    km, ore, kmTot, oreTot,
    ultimaConsegna: Math.max(...tempi.map(t => t[0])), rientro: Math.max(...tempi.map(t => t[1])),
    litri: kmTot * sc.consumo_l_100km / 100,
    noleggio: sc.noleggio_eur_giorno * sol.giri.length,
    carburante: kmTot * sc.consumo_l_100km / 100 * c.prezzo_gasolio_eur_l,
    usura: kmTot * c.costo_km_usura_eur,
    pedaggi: sol.giri.reduce((s, g) => s + costoGiro(g, ped), 0),
    autisti: oreTot * c.costo_orario_autista_eur
  };
  r.totale = r.noleggio + r.carburante + r.usura + r.pedaggi + r.autisti;
  return r;
}

/* Parametri dell'analisi di sensitivita'. "ririsolve: true" indica che il
 * parametro cambia le soluzioni ammissibili: per ogni valore si ripete
 * l'enumerazione completa (non esiste un pareggio lineare). */
const PARAMETRI = {
  noleggio_S2: { nome: "Noleggio veicolo piccolo – scenario 2 (€/giorno per veicolo)", min: 40, max: 120, get: d => d.scenari.S2.noleggio_eur_giorno, set: (d, v) => d.scenari.S2.noleggio_eur_giorno = v },
  noleggio_S1: { nome: "Noleggio veicolo grande – scenario 1 (€/giorno)", min: 60, max: 170, get: d => d.scenari.S1.noleggio_eur_giorno, set: (d, v) => d.scenari.S1.noleggio_eur_giorno = v },
  prezzo_gasolio_eur_l: { nome: "Prezzo gasolio (€/l)", min: 1.4, max: 2.9, get: d => d.costi.prezzo_gasolio_eur_l, set: (d, v) => d.costi.prezzo_gasolio_eur_l = v },
  costo_orario_autista_eur: { nome: "Costo orario autista (€/h)", min: 10, max: 40, get: d => d.costi.costo_orario_autista_eur, set: (d, v) => d.costi.costo_orario_autista_eur = v },
  costo_km_usura_eur: { nome: "Usura e manutenzione (€/km)", min: 0, max: 0.2, get: d => d.costi.costo_km_usura_eur, set: (d, v) => d.costi.costo_km_usura_eur = v },
  tempo_carico_min_per_veicolo: { nome: "Tempo di carico in deposito (min per veicolo)", min: 0, max: 60, get: d => d.costi.tempo_carico_min_per_veicolo, set: (d, v) => d.costi.tempo_carico_min_per_veicolo = v },
  capacita_S2: { nome: "Capacità del veicolo piccolo (kg) – giri ricalcolati", min: 380, max: 600, ririsolve: true, get: d => d.scenari.S2.capacita_kg, set: (d, v) => d.scenari.S2.capacita_kg = v }
};

// costo totale dello scenario con il parametro "par" fissato a v
function totaleCon(sol, scen, par, v, criterio) {
  const d = clona(ist); PARAMETRI[par].set(d, v);
  if (PARAMETRI[par].ririsolve) {
    const s = scen === "S1" ? risolviS1(criterio, d) : risolviS2(criterio, d);
    return s.ammissibile ? costi(s, scen, d).totale : null;
  }
  // con il criterio "costo" i giri ottimi dipendono dai prezzi: si ririsolve
  if (criterio === "costo") { const s = scen === "S1" ? risolviS1(criterio, d) : risolviS2(criterio, d); return costi(s, scen, d).totale; }
  return costi(sol, scen, d).totale;
}

function pareggio(s1, s2, par, criterio) {
  if (PARAMETRI[par].ririsolve || criterio === "costo") return undefined;   // non lineare
  const a1 = totaleCon(s1, "S1", par, 0), b1 = totaleCon(s1, "S1", par, 1) - a1;
  const a2 = totaleCon(s2, "S2", par, 0), b2 = totaleCon(s2, "S2", par, 1) - a2;
  if (Math.abs(b2 - b1) < 1e-9) return null;
  return (a1 - a2) / (b2 - b1);
}

/* ------------------------------------------------------------------ */
/*  Pannello parametri (modificabili dall'utente)                       */
/* ------------------------------------------------------------------ */
function campo(valore, onChange, attr = {}) {
  const i = document.createElement("input");
  i.type = "number"; i.value = valore; i.step = attr.step || "any"; i.min = attr.min ?? 0;
  if (attr.cls) i.className = attr.cls;
  i.addEventListener("input", () => {
    const v = parseFloat(i.value);
    if (isNaN(v) || v < 0) { i.classList.add("errore"); return; }
    i.classList.remove("errore"); onChange(v); aggiorna();
  });
  return i;
}

function costruisciParametri() {
  // clienti e domande
  const tb = $("#tab-clienti tbody"); tb.innerHTML = "";
  ist.nodi.forEach(n => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td><span class="sigla">${n.sigla}</span></td><td>${n.nome}</td><td>${n.id === 0 ? "deposito" : "cliente"}</td>`;
    const td = document.createElement("td");
    if (n.id === 0) td.textContent = "—";
    else td.appendChild(campo(n.domanda_kg, v => n.domanda_kg = v, { step: 10 }));
    tr.appendChild(td); tb.appendChild(tr);
  });
  // matrici (simmetriche: modificare (i,j) aggiorna anche (j,i))
  ["distanze_km", "tempi_min"].forEach(nome => {
    const t = $(`#mat-${nome}`); t.innerHTML = "";
    const h = document.createElement("tr");
    h.innerHTML = "<th></th>" + ist.nodi.map(n => `<th>${n.sigla}</th>`).join("");
    t.appendChild(h);
    ist.nodi.forEach((ni, i) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<th>${ni.sigla}</th>`;
      ist.nodi.forEach((nj, j) => {
        const td = document.createElement("td");
        if (i === j) td.textContent = "0";
        else {
          const inp = campo(ist[nome][i][j], v => {
            ist[nome][i][j] = v; ist[nome][j][i] = v;
            const gemello = document.querySelector(`#mat-${nome} input[data-c="${j}-${i}"]`);
            if (gemello) gemello.value = v;
          }, { step: 1, cls: "cella" });
          inp.dataset.c = `${i}-${j}`;
          td.appendChild(inp);
        }
        tr.appendChild(td);
      });
      t.appendChild(tr);
    });
  });
  // veicoli
  ["S1", "S2"].forEach(s => {
    const sc = ist.scenari[s];
    const box = $(`#veicolo-${s}`); box.innerHTML = `<h4>${s === "S1" ? "Scenario 1" : "Scenario 2"} · ${sc.n_veicoli} ${sc.n_veicoli > 1 ? "veicoli" : "veicolo"}</h4><p class="nota">${sc.modello}</p>`;
    [["capacita_kg", "Capacità per veicolo (kg)", 10], ["noleggio_eur_giorno", "Noleggio (€/giorno per veicolo)", 0.01], ["consumo_l_100km", "Consumo (l/100 km)", 0.1]]
      .forEach(([k, et, st]) => {
        const l = document.createElement("label"); l.textContent = et;
        l.appendChild(campo(sc[k], v => sc[k] = v, { step: st })); box.appendChild(l);
      });
  });
  // costi unitari
  const cb = $("#costi-unitari"); cb.innerHTML = "";
  [["prezzo_gasolio_eur_l", "Prezzo gasolio (€/l)", 0.01], ["costo_km_usura_eur", "Usura e manutenzione (€/km)", 0.01],
   ["costo_orario_autista_eur", "Costo orario autista (€/h)", 0.5], ["tempo_servizio_min_per_cliente", "Sosta per cliente (min)", 1],
   ["tempo_carico_min_per_veicolo", "Carico in deposito (min/veicolo)", 1], ["pedaggio_a20_eur", "Pedaggio A20 per transito (€)", 0.1]]
    .forEach(([k, et, st]) => {
      const l = document.createElement("label"); l.textContent = et;
      l.appendChild(campo(ist.costi[k], v => ist.costi[k] = v, { step: st })); cb.appendChild(l);
    });
}

/* ------------------------------------------------------------------ */
/*  Disegno del grafo (SVG)                                             */
/* ------------------------------------------------------------------ */
const COL = { S1: "#1f5fa8", A: "#c2571a", B: "#2a8a5a" };
const SVGNS = "http://www.w3.org/2000/svg";
function el(tag, attrs, testo) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (testo !== undefined) e.textContent = testo;
  return e;
}

function proietta(W, H, pad) {
  const lon = ist.nodi.map(n => n.lon), lat = ist.nodi.map(n => n.lat);
  const kx = Math.cos(38 * Math.PI / 180);
  const x0 = Math.min(...lon), x1 = Math.max(...lon), y0 = Math.min(...lat), y1 = Math.max(...lat);
  const s = Math.min((W - 2 * pad) / ((x1 - x0) * kx), (H - 2 * pad) / (y1 - y0));
  const ox = (W - (x1 - x0) * kx * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  return n => [ox + (n.lon - x0) * kx * s, H - oy - (n.lat - y0) * s];
}

function disegnaGrafo(svg, giri, colori, nomiGiri) {
  svg.innerHTML = "";
  const W = 560, H = 330; svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const P = proietta(W, H, 52);
  const pos = ist.nodi.map(P);
  const defs = el("defs", {});
  Object.entries(COL).forEach(([k, c]) => {
    const m = el("marker", { id: `fr-${svg.id}-${k}`, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" });
    m.appendChild(el("path", { d: "M0,0 L10,5 L0,10 z", fill: c })); defs.appendChild(m);
  });
  svg.appendChild(defs);
  // archi del grafo completo
  for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++)
    svg.appendChild(el("line", { x1: pos[i][0], y1: pos[i][1], x2: pos[j][0], y2: pos[j][1], class: "arco" }));
  // giri ottimi
  giri.forEach((g, k) => {
    const seq = [0, ...g, 0];
    for (let t = 0; t < seq.length - 1; t++) {
      const [a, b] = [pos[seq[t]], pos[seq[t + 1]]];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, r = 15;
      svg.appendChild(el("line", {
        x1: a[0] + dx / L * r, y1: a[1] + dy / L * r, x2: b[0] - dx / L * r, y2: b[1] - dy / L * r,
        stroke: COL[colori[k]], "stroke-width": 3, "marker-end": `url(#fr-${svg.id}-${colori[k]})`
      }));
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      svg.appendChild(el("rect", { x: mx - 11, y: my - 8, width: 22, height: 15, rx: 3, fill: "#fff" }));
      svg.appendChild(el("text", { x: mx, y: my + 3.5, class: "peso", fill: COL[colori[k]] }, ist.distanze_km[seq[t]][seq[t + 1]]));
    }
  });
  // nodi
  ist.nodi.forEach((n, i) => {
    const [x, y] = pos[i];
    if (i === 0) svg.appendChild(el("rect", { x: x - 12, y: y - 12, width: 24, height: 24, class: "nodo dep" }));
    else svg.appendChild(el("circle", { cx: x, cy: y, r: 12, class: "nodo" }));
    svg.appendChild(el("text", { x, y: y + 4, class: "sig" + (i === 0 ? " inv" : "") }, i));
    // etichetta dal lato opposto al nodo piu' vicino (deposito: sempre sotto),
    // stessa regola di src/grafici.py
    let vic = null, dmin = Infinity;
    pos.forEach((q, j) => { if (j !== i) { const d = Math.hypot(q[0] - x, q[1] - y); if (d < dmin) { dmin = d; vic = q; } } });
    const nome = i === 0 ? "Sciara (deposito)" : n.nome;
    let tx = x, ty, anc = "middle";
    if (i === 0) ty = y + 30;
    else if (dmin < 70 && Math.abs(vic[0] - x) > Math.abs(vic[1] - y) * 0.6) {
      anc = vic[0] > x ? "end" : "start"; tx = vic[0] > x ? x - 17 : x + 17; ty = y - 2;
    } else ty = (vic[1] < y || y > H * 0.75) ? y + 28 : y - 33;
    svg.appendChild(el("text", { x: tx, y: ty, class: "etic", "text-anchor": anc }, nome));
    if (i > 0) svg.appendChild(el("text", { x: tx, y: ty + 13, class: "etic small", "text-anchor": anc }, n.domanda_kg + " kg"));
  });
  // legenda
  nomiGiri.forEach((t, k) => {
    const yy = H - 14 - 16 * (nomiGiri.length - 1 - k);
    svg.appendChild(el("line", { x1: 14, y1: yy, x2: 36, y2: yy, stroke: COL[colori[k]], "stroke-width": 3 }));
    svg.appendChild(el("text", { x: 42, y: yy + 4, class: "leg" }, t));
  });
}

/* ------------------------------------------------------------------ */
/*  Grafici dei costi (SVG)                                             */
/* ------------------------------------------------------------------ */
const VOCI = [["noleggio", "Noleggio", "#4a6fa5"], ["carburante", "Carburante", "#d98c3f"], ["usura", "Usura", "#9aa5b1"], ["pedaggi", "Pedaggi", "#7d5ba6"], ["autisti", "Autisti", "#5a9e6f"]];

function graficoBarre(svg, c1, c2) {
  svg.innerHTML = "";
  const W = 560, H = 170, sx = 110, larg = W - sx - 90;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const max = Math.max(c1.totale, c2.totale) || 1;
  [["Scenario 1", c1], ["Scenario 2", c2]].forEach(([nome, c], r) => {
    const y = 18 + r * 52;
    svg.appendChild(el("text", { x: sx - 10, y: y + 22, class: "asse", "text-anchor": "end" }, nome));
    let x = sx;
    VOCI.forEach(([k, et, col]) => {
      const w = c[k] / max * larg;
      const rect = el("rect", { x, y, width: Math.max(w, 0), height: 34, fill: col });
      rect.appendChild(el("title", {}, `${et}: ${eur(c[k])}`));
      svg.appendChild(rect);
      if (w > 38) svg.appendChild(el("text", { x: x + w / 2, y: y + 21, class: "inbar" }, Math.round(c[k])));
      x += w;
    });
    svg.appendChild(el("text", { x: x + 6, y: y + 22, class: "asse forte" }, eur(c.totale)));
  });
  VOCI.forEach(([k, et, col], i) => {
    const x = sx + i * 88;
    svg.appendChild(el("rect", { x, y: H - 26, width: 12, height: 12, fill: col }));
    svg.appendChild(el("text", { x: x + 17, y: H - 16, class: "leg" }, et));
  });
}

function graficoLinee(svg, punti, nomePar, pe) {
  svg.innerHTML = "";
  const W = 620, H = 330, L = 64, R = 20, T = 20, B = 52;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const xs = punti.map(p => p.x), ys = punti.flatMap(p => [p.s1, p.s2]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const marg = (y1 - y0) * 0.08 || 10; y0 = Math.max(0, y0 - marg); y1 += marg;
  const X = v => L + (v - x0) / (x1 - x0 || 1) * (W - L - R);
  const Y = v => H - B - (v - y0) / (y1 - y0 || 1) * (H - T - B);
  for (let k = 0; k <= 5; k++) {
    const v = y0 + (y1 - y0) * k / 5;
    svg.appendChild(el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "griglia" }));
    svg.appendChild(el("text", { x: L - 8, y: Y(v) + 4, class: "asse", "text-anchor": "end" }, Math.round(v)));
  }
  for (let k = 0; k <= 8; k++) {
    const v = x0 + (x1 - x0) * k / 8;
    svg.appendChild(el("text", { x: X(v), y: H - B + 18, class: "asse", "text-anchor": "middle" }, fmt(v, (x1 - x0) < 8 ? 2 : (Number.isInteger(v) ? 0 : 1))));
  }
  svg.appendChild(el("text", { x: (L + W - R) / 2, y: H - 10, class: "asse", "text-anchor": "middle" }, nomePar));
  svg.appendChild(el("text", { x: 14, y: (T + H - B) / 2, class: "asse", "text-anchor": "middle", transform: `rotate(-90 14 ${(T + H - B) / 2})` }, "Costo totale (€/giorno)"));
  if (pe !== null && pe >= x0 && pe <= x1) {
    svg.appendChild(el("line", { x1: X(pe), x2: X(pe), y1: T, y2: H - B, class: "pareggio" }));
    svg.appendChild(el("text", { x: X(pe) + 5, y: H - B - 8, class: "asse forte" }, "pareggio " + fmt(pe)));
  }
  [["s1", COL.S1, "Scenario 1 – un veicolo"], ["s2", COL.A, "Scenario 2 – due veicoli"]].forEach(([k, col, et], i) => {
    svg.appendChild(el("polyline", { points: punti.map(p => `${X(p.x)},${Y(p[k])}`).join(" "), fill: "none", stroke: col, "stroke-width": 2.5 }));
    punti.forEach(p => {
      const c = el("circle", { cx: X(p.x), cy: Y(p[k]), r: 3, fill: col });
      c.appendChild(el("title", {}, `${fmt(p.x)} → ${eur(p[k])}`)); svg.appendChild(c);
    });
    const lx = L + 14;
    svg.appendChild(el("rect", { x: lx - 6, y: T + 2 + 16 * i, width: 196, height: 16, fill: "#fff" }));
    svg.appendChild(el("line", { x1: lx, x2: lx + 22, y1: T + 10 + 16 * i, y2: T + 10 + 16 * i, stroke: col, "stroke-width": 3 }));
    svg.appendChild(el("text", { x: lx + 28, y: T + 14 + 16 * i, class: "leg" }, et));
  });
}

/* ------------------------------------------------------------------ */
/*  Aggiornamento complessivo                                           */
/* ------------------------------------------------------------------ */
const seqTesto = g => ["SCI", ...g.map(c => ist.nodi[c].sigla), "SCI"].join(" → ");

function messaggi(s1, s2) {
  const dTot = ist.nodi.reduce((s, n) => s + n.domanda_kg, 0);
  const out = [];
  if (!s1.ammissibile) out.push(["err", `Scenario 1: la domanda totale (${dTot} kg) supera la capacità del veicolo (${ist.scenari.S1.capacita_kg} kg).`]);
  else out.push(["ok", `Scenario 1: vincolo di capacità rispettato (${dTot} / ${ist.scenari.S1.capacita_kg} kg).`]);
  if (!s2.ammissibile) out.push(["err", "Scenario 2: nessuna ripartizione dei clienti rispetta la capacità dei due veicoli."]);
  else out.push(["ok", `Scenario 2: capacità rispettata per entrambi i veicoli (${s2.carichi.join(" kg e ")} kg su ${s2.cap} kg).`]);
  ["distanze_km", "tempi_min"].forEach(nm => {
    const z = [];
    ist[nm].forEach((r, i) => r.forEach((v, j) => { if (i < j && v === 0) z.push(`${ist.nodi[i].sigla}–${ist.nodi[j].sigla}`); }));
    if (z.length) out.push(["err", `${nm === "distanze_km" ? "Distanze nulle" : "Tempi nulli"} fuori diagonale (${z.join(", ")}): due località diverse non possono essere a distanza zero.`]);
  });
  ist.nodi.slice(1).forEach(n => { if (n.domanda_kg > ist.scenari.S2.capacita_kg) out.push(["err", `L'ordine di ${n.nome} (${n.domanda_kg} kg) supera la capacità di un veicolo piccolo.`]); });
  if (ist.scenari.S2.capacita_kg >= dTot) out.push(["warn", "Attenzione: con questa capacità un solo veicolo piccolo basterebbe; la traccia richiede quantità tali da rendere necessari entrambi i veicoli. La pagina mostra comunque il confronto (il programma Python, invece, si ferma con un errore)."]);
  return out;
}

function aggiorna() {
  const criterio = $("#criterio").value;
  const unita = { distanze_km: "km", tempi_min: "min", costo: "€" }[criterio];
  const val = v => criterio === "costo" ? fmt(v) : v;
  const hm = m => `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")}`;
  const s1 = risolviS1(criterio), s2 = risolviS2(criterio);

  const msg = messaggi(s1, s2);
  $("#messaggi").innerHTML = msg.map(([t, m]) => `<div class="msg ${t}">${m}</div>`).join("");
  if (!s1.ammissibile || !s2.ammissibile || msg.some(m => m[0] === "err")) { $("#risultati").classList.add("disattivo"); return; }
  $("#risultati").classList.remove("disattivo");

  const c1 = costi(s1, "S1"), c2 = costi(s2, "S2");
  disegnaGrafo($("#g1"), s1.giri, ["S1"], ["Veicolo unico"]);
  disegnaGrafo($("#g2"), s2.giri, ["A", "B"], s2.giri.map((g, k) => `Veicolo ${"AB"[k]} · ${s2.carichi[k]} kg`));

  $("#r1").innerHTML = `<p class="seq" style="--c:${COL.S1}">${seqTesto(s1.giri[0])}</p>
    <ul class="kpi"><li><b>${val(s1.valore)} ${unita}</b> valore ottimo</li><li><b>${c1.kmTot} km</b> percorsi</li><li><b>${hm(c1.ultimaConsegna)}</b> fine ultima consegna</li><li><b>${hm(c1.rientro)}</b> rientro</li></ul>
    <p class="nota">Soluzioni enumerate: ${s1.enumerate} (5! sequenze), ammissibili: ${s1.ammissibili}. La peggiore vale ${val(s1.peggiore)} ${unita}. Sequenze a pari merito sul valore ottimo: ${s1.pariMerito} (spareggio: criterio secondario, poi minor tempo della merce a bordo, pesato per i kg).</p>`;
  $("#r2").innerHTML = s2.giri.map((g, k) => `<p class="seq" style="--c:${COL["AB"[k]]}">${"AB"[k]}: ${seqTesto(g)} <span>${s2.carichi[k]} kg · ${c2.km[k]} km · rientro dopo ${hm(c2.ore[k] * 60)}</span></p>`).join("") +
    `<ul class="kpi"><li><b>${val(s2.valore)} ${unita}</b> valore ottimo</li><li><b>${c2.kmTot} km</b> percorsi</li><li><b>${hm(c2.ultimaConsegna)}</b> fine ultima consegna</li><li><b>${hm(c2.rientro)}</b> rientro ultimo veicolo</li></ul>
    <p class="nota">Assegnazioni cliente→veicolo: ${s2.assTot}, ammissibili ${s2.assAmm} (${s2.ripartizioni} ripartizioni distinte: i veicoli sono identici, ognuna compare due volte). Soluzioni enumerate: ${s2.enumerate}, ammissibili: ${s2.ammissibili}.</p>`;

  // tabella costi
  const righe = VOCI.map(([k, et]) => `<tr><td>${et}</td><td>${eur(c1[k])}</td><td>${eur(c2[k])}</td><td>${eur(c2[k] - c1[k])}</td></tr>`).join("");
  $("#tab-costi").innerHTML = `<tr><th>Voce di costo</th><th>Scenario 1</th><th>Scenario 2</th><th>Differenza (2−1)</th></tr>${righe}
    <tr class="tot"><td>Totale giornaliero</td><td>${eur(c1.totale)}</td><td>${eur(c2.totale)}</td><td>${eur(c2.totale - c1.totale)}</td></tr>
    <tr><td>Km percorsi</td><td>${c1.kmTot}</td><td>${c2.kmTot}</td><td>${c2.kmTot - c1.kmTot}</td></tr>
    <tr><td>Ore-autista</td><td>${fmt(c1.oreTot)}</td><td>${fmt(c2.oreTot)}</td><td>${fmt(c2.oreTot - c1.oreTot)}</td></tr>
    <tr><td>Litri di gasolio</td><td>${fmt(c1.litri)}</td><td>${fmt(c2.litri)}</td><td>${fmt(c2.litri - c1.litri)}</td></tr>
    <tr><td>Fine dell'ultima consegna (dalla partenza del carico)</td><td>${hm(c1.ultimaConsegna)}</td><td>${hm(c2.ultimaConsegna)}</td><td>−${hm(c1.ultimaConsegna - c2.ultimaConsegna)}</td></tr>
    <tr><td>Rientro dell'ultimo veicolo</td><td>${hm(c1.rientro)}</td><td>${hm(c2.rientro)}</td><td>−${hm(c1.rientro - c2.rientro)}</td></tr>
    <tr><td>Costo per kg consegnato</td><td>${eur(c1.totale / s1.carichi[0])}</td><td>${eur(c2.totale / (s2.carichi[0] + s2.carichi[1]))}</td><td></td></tr>`;
  graficoBarre($("#barre"), c1, c2);
  const vince = c1.totale <= c2.totale ? "Scenario 1 (un veicolo)" : "Scenario 2 (due veicoli)";
  $("#verdetto").innerHTML = `Con i parametri attuali conviene lo <b>${vince}</b>, con un risparmio di <b>${eur(Math.abs(c2.totale - c1.totale))}</b> al giorno.`;

  // sensitivita'
  const par = $("#parametro").value;
  const min = parseFloat($("#smin").value), max = parseFloat($("#smax").value);
  const passi = 20, punti = [];
  if (!(max > min)) { $("#sens-msg").textContent = "Il valore massimo deve essere maggiore del minimo."; return; }
  $("#sens-msg").textContent = "";
  for (let k = 0; k <= passi; k++) {
    const x = min + (max - min) * k / passi;
    const y1 = totaleCon(s1, "S1", par, x, criterio), y2 = totaleCon(s2, "S2", par, x, criterio);
    if (y1 !== null && y2 !== null) punti.push({ x, s1: y1, s2: y2 });
  }
  if (punti.length < 2) { $("#sens-msg").textContent = "Nell'intervallo scelto non ci sono soluzioni ammissibili."; return; }
  const pe = pareggio(s1, s2, par, criterio);
  graficoLinee($("#linee"), punti, PARAMETRI[par].nome, pe);
  let testo;
  if (pe === undefined) {
    const cambi = punti.filter((p, k) => k > 0 && (p.s1 <= p.s2) !== (punti[k - 1].s1 <= punti[k - 1].s2));
    testo = (PARAMETRI[par].ririsolve ? "Per ogni valore la pagina ripete l'enumerazione completa (le soluzioni ammissibili cambiano): il costo non è lineare e non c'è un pareggio da calcolare con una formula. " : "Con il criterio «costo» i giri ottimi dipendono dai prezzi e vengono ricalcolati per ogni valore. ") +
      (cambi.length ? `La convenienza si inverte vicino a ${cambi.map(p => fmt(p.x)).join(", ")}.` : `Nell'intervallo scelto conviene sempre lo scenario ${punti[0].s1 <= punti[0].s2 ? "1" : "2"}.`);
  }
  else if (pe === null) testo = "Le due rette di costo sono parallele: il parametro non modifica la convenienza relativa.";
  else if (pe < 0) testo = `Il punto di pareggio cade a un valore negativo (${fmt(pe)}): nel campo dei valori reali lo scenario ${c1.totale <= c2.totale ? "1" : "2"} resta sempre il più conveniente.`;
  else {
    const sotto = totaleCon(s1, "S1", par, pe * 0.9, criterio) <= totaleCon(s2, "S2", par, pe * 0.9, criterio) ? "1" : "2";
    const sopra = sotto === "1" ? "2" : "1";
    testo = `Pareggio per <b>${fmt(pe)}</b>: sotto questo valore conviene lo scenario ${sotto}, sopra conviene lo scenario ${sopra}. Valore attuale: ${fmt(PARAMETRI[par].get(ist))}.`;
  }
  $("#sens-testo").innerHTML = testo;
  $("#tab-sens").innerHTML = `<tr><th>${PARAMETRI[par].nome}</th><th>Scenario 1</th><th>Scenario 2</th><th>Conviene</th></tr>` +
    punti.filter((_, k) => k % 2 === 0).map(p => `<tr><td>${fmt(p.x)}</td><td>${eur(p.s1)}</td><td>${eur(p.s2)}</td><td>${p.s1 <= p.s2 ? "S1" : "S2"}</td></tr>`).join("");

  // classifiche dell'enumerazione
  $("#cl1").innerHTML = `<tr><th>#</th><th>Sequenza</th><th>${unita}</th></tr>` + s1.classifica.map((c, k) => `<tr><td>${k + 1}</td><td>${seqTesto(c.giri[0])}</td><td>${val(c.v)}</td></tr>`).join("");
  $("#cl2").innerHTML = `<tr><th>#</th><th>Veicolo A</th><th>Veicolo B</th><th>kg</th><th>${unita}</th></tr>` + s2.classifica.map((c, k) => `<tr><td>${k + 1}</td><td>${seqTesto(c.giri[0])}</td><td>${seqTesto(c.giri[1])}</td><td>${c.carichi.join(" / ")}</td><td>${val(c.v)}</td></tr>`).join("");
}

function impostaIntervallo() {
  const p = PARAMETRI[$("#parametro").value];
  $("#smin").value = p.min; $("#smax").value = p.max;
}

document.addEventListener("DOMContentLoaded", () => {
  const sel = $("#parametro");
  Object.entries(PARAMETRI).forEach(([k, p]) => sel.add(new Option(p.nome, k)));
  sel.value = "noleggio_S2";
  impostaIntervallo();
  sel.addEventListener("change", () => { impostaIntervallo(); aggiorna(); });
  ["#smin", "#smax", "#criterio"].forEach(s => $(s).addEventListener("input", aggiorna));
  $("#reset").addEventListener("click", () => {
    ist = clona(ISTANZA_INIZIALE); $("#criterio").value = "distanze_km";
    $("#parametro").value = "noleggio_S2"; impostaIntervallo(); costruisciParametri(); aggiorna();
  });
  costruisciParametri();
  aggiorna();
});
