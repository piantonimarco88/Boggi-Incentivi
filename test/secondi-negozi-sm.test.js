// Test sul BUNDLE COMPILATO: import del file HR dei secondi negozi SM (internazionale mensile) e calcolo
// "SOLO BDG" / "NEGOZIO INDIPENDENTE". Dati inventati (nessun dato reale).
//
// Esecuzione:  node build/build.js && node --test test/

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const { loadBundle } = require("../build/bundle-harness");

const HDR = ["Employee ID", "First Name", "Last Name", "Supervisory Organization", "Business Title", "Primary Job Title", "Company", "Cost Center",
  "Emails", "Scheduled Weekly Hours", "Time Type", "FTE", "Active Status", "Hire Date", "Original Hire Date", "Termination Date - All",
  "End Employment Date", "Full Time Monthly Salary", "Prorated Monthly Salary", "Currency", "Frequency", "Budget Amount", "Budget Currency",
  "Budget Frequency", "Tipo Assegnazione Premio"];
// id, cognome, nome, cost center, stipendio, BDG, tipo
const row = (id, last, first, cc, sal, bdg, tipo, extra = {}) => [id, first, last, "Org", "Store Manager", extra.job || "SM", "BOGGI FRANCE SARL", cc,
  first.toLowerCase() + "@example.com", 40, "Full time", 1, "Active", "2020-01-10", "2020-01-10", null, null, sal, sal, "EUR", "Monthly", bdg, "EUR", "Monthly", tipo];

function nuovaApp() {
  const app = loadBundle({ manualTimers: true });
  const dir = path.join(__dirname, "..", "src", "vendor-xlsx");
  app.run(fs.readFileSync(path.join(dir, fs.readdirSync(dir).filter(f => /^010_/.test(f))[0]), "utf8"));
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";CFG_YEAR=2026;CFG_MONTH=12;REGION="international";`);
  return app;
}
function carica(app, loader, aoa, name) {
  app.run(`var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(${JSON.stringify(aoa)}),"Anagrafica");
    var __buf=XLSX.write(wb,{type:"array",bookType:"xlsx"});`);
  app.nextFileText = app.run("__buf");
  app.run(`${loader}({name:'${name}'})`);
  app.flushTimers();
}
const SEC = [HDR,
  row("6000001", "Rossi", "Anna", "1104 GENEVA", 2000, 300, "SOLO BDG"),
  row("6000001", "Rossi", "Anna", "1105 LYON", 2000, 250, "NEGOZIO INDIPENDENTE"),   // terzo negozio dello stesso SM
  row("6000002", "Bianchi", "Luca", "1106 PARIS", null, 280, "SOLO BDG"),            // solo BDG: lo stipendio non serve
  row("6000003", "Verdi", "Gina", "1107 NICE", 2000, 300, ""),                        // tipo mancante
  row("6000004", "Neri", "Pia", "1108 CAEN", 2000, 300, "BOH"),                       // tipo non valido
  row("6000005", "Gialli", "Max", "1109 LILLE", null, 300, "NEGOZIO INDIPENDENTE"),   // indipendente senza stipendio
];

test("secondi negozi: import righe valide, suffissi _2/_3, errori su tipo mancante/non valido/stipendio", () => {
  const app = nuovaApp();
  carica(app, "loadAnagSecondi", SEC, "Secondi_Negozi_SM.xlsx");
  assert.deepStrictEqual(app.alerts, []);
  const pend = JSON.parse(app.run("JSON.stringify(window._pendingSecondi||[])"));
  assert.deepStrictEqual(pend.map(e => [e.m, e.si, e.sb, e.sec]), [["6000001", 1104, 1, 1], ["6000001", 1105, 0, 1], ["6000002", 1106, 1, 1]]);
  // 6000003 tipo mancante, 6000004 tipo non valido, 6000005 indipendente senza stipendio (serve per le logiche classiche)
  const err = JSON.parse(app.run("JSON.stringify(window._pendingSecondiErr)"));
  assert.deepStrictEqual(err.map(x => x.name), ["Verdi Gina", "Neri Pia", "Gialli Max"]);
  assert.ok(/mancante/.test(err[0].reason) && /non valido/.test(err[1].reason) && /Stipendio mancante/.test(err[2].reason));
  app.run("applySecondiSM()");
  const e = JSON.parse(app.run("JSON.stringify(E.map(function(x){return [x.m,x.mb,x.si,x.sb]}))"));
  assert.deepStrictEqual(e, [["6000001_2", "6000001", 1104, 1], ["6000001_3", "6000001", 1105, 0], ["6000002_2", "6000002", 1106, 1]]);
});

test("secondi negozi: anagrafica principale e secondi coesistono, malattia copiata, ricaricare il file sostituisce", () => {
  const app = nuovaApp();
  app.run(`E.length=0;E.push({si:1103,s:"1103 CRANS",m:"6000001",c:"ROSSI",n:"ANNA",j:"SM",f:"SM",rl:2000,ib:400,fc:"",en:215,ml:3,ps:"NO",cu:"EUR",ex:1});D.e=E;`);
  carica(app, "loadAnagSecondi", SEC, "Secondi_Negozi_SM.xlsx");
  app.run("applySecondiSM()");
  assert.strictEqual(app.run("E.length"), 4);
  assert.deepStrictEqual(JSON.parse(app.run("JSON.stringify(E.map(function(x){return [x.m,x.ml||0]}))")),
    [["6000001", 3], ["6000001_2", 3], ["6000001_3", 3], ["6000002_2", 0]]);
  // nuovo caricamento: le righe sec si sostituiscono, non si duplicano
  carica(app, "loadAnagSecondi", SEC, "Secondi_Negozi_SM.xlsx");
  app.run("applySecondiSM()");
  assert.strictEqual(app.run("E.length"), 4);
});

test("secondi negozi: SOLO BDG matura solo il BDG, INDIPENDENTE tutte le voci classiche", () => {
  const app = nuovaApp();
  carica(app, "loadAnagSecondi", [HDR,
    row("6000001", "Rossi", "Anna", "1104 GENEVA", 2000, 300, "SOLO BDG"),
    row("6000002", "Bianchi", "Luca", "1104 GENEVA", 2000, 300, "NEGOZIO INDIPENDENTE")], "s.xlsx");
  app.run("applySecondiSM()");
  // negozio 1104 al 105% del target, DCC e SY/Digital centrati: l'indipendente li matura, il solo-BDG no
  app.run(`D.t["1104"]={to:100000,sy:0.30,pr:40,qt:0};
    D.c["1104"]={sc:105000,es:0,sy:0.32,nf:45,pd:0.06,s4:0,dv:20000,ac:0,qc:0,sa:0.92,vel:0.95,sasv:0,sasr:0};`);
  const bdg = JSON.parse(app.run(`JSON.stringify(E.map(function(e){return {m:e.m,rb:getVal(e,"rb"),dcc:getVal(e,"rdc"),tot:calcE(e)}}))`));
  const solo = bdg.find(x => x.m === "6000001_2"), ind = bdg.find(x => x.m === "6000002_2");
  assert.strictEqual(solo.rb, 300);
  assert.strictEqual(solo.dcc, 0);
  assert.strictEqual(solo.tot, 300);                 // solo BDG
  assert.strictEqual(ind.rb, 300);
  assert.ok(ind.dcc > 0);                            // DCC = logica classica
  assert.ok(ind.tot > 300);
});

test("secondi negozi: SOLO BDG segue le regole BDG del negozio (sotto il 100% senza paracadute = 0)", () => {
  const app = nuovaApp();
  carica(app, "loadAnagSecondi", [HDR, row("6000001", "Rossi", "Anna", "1104 GENEVA", 2000, 300, "SOLO BDG")], "s.xlsx");
  app.run("applySecondiSM()");
  app.run(`D.t["1104"]={to:100000,sy:0.30,pr:40,qt:0};D.c["1104"]={sc:80000,es:0,sy:0.4,nf:50,pd:0.1,s4:0,dv:0,ac:0,qc:0};`);
  assert.strictEqual(app.run("calcE(E[0])"), 0);
});

test("secondi negozi: restano in anagrafica dopo un nuovo import dell'anagrafica principale", () => {
  const app = nuovaApp();
  carica(app, "loadAnagSecondi", [HDR, row("6000001", "Rossi", "Anna", "1104 GENEVA", 2000, 300, "SOLO BDG")], "s.xlsx");
  app.run("applySecondiSM()");
  // anagrafica Workday principale (stesso formato dell'export, senza colonna finale)
  const main = [HDR.slice(0, -1), row("6000001", "Rossi", "Anna", "1103 CRANS", 2000, 400, "x").slice(0, -1)];
  app.run(`window.confirm=function(){return true};`);
  carica(app, "loadAnagraficaExcel", main, "estero.xlsx");
  app.run("applyImportedAnagrafica()");
  assert.deepStrictEqual(JSON.parse(app.run("JSON.stringify(E.map(function(x){return [x.m,x.si,!!x.sec,x.sb||0]}))")),
    [["6000001", 1103, false, 0], ["6000001_2", 1104, true, 1]]);
});

test("secondi negozi: la colonna finale non disturba l'import dell'anagrafica principale", () => {
  const app = nuovaApp();
  carica(app, "loadAnagraficaExcel", [HDR.slice(0, -1), row("6000001", "Rossi", "Anna", "1103 CRANS", 2000, 400, "x").slice(0, -1)], "estero.xlsx");
  const imp = JSON.parse(app.run("JSON.stringify(window._pendingImport||[])"));
  assert.strictEqual(imp.length, 1);
  assert.strictEqual(imp[0].sec, undefined);
  assert.strictEqual(imp[0].sb, undefined);
});

// ── export e consumatori: colonne/campi in piu' SOLO in coda, righe normali invariate ──────────────────────────
function appConSecondi() {
  const app = nuovaApp();
  app.run(`E.length=0;E.push({si:1103,s:"1103 CRANS",m:"6000001",c:"ROSSI",n:"ANNA",j:"SM",f:"SM",rl:2000,ib:400,fc:"",en:215,ml:0,ps:"NO",cu:"EUR",ex:1,mp:"anna@example.com"});D.e=E;`);
  carica(app, "loadAnagSecondi", [HDR, row("6000001", "Rossi", "Anna", "1104 GENEVA", null, 300, "SOLO BDG")], "s.xlsx");
  app.run("applySecondiSM()");
  app.run(`D.t["1103"]={to:100000,sy:0.3,pr:40,qt:0};D.t["1104"]={to:100000,sy:0.3,pr:40,qt:0};
    D.c["1103"]={sc:105000,es:0,sy:0.32,nf:45,pd:0.06,s4:0,dv:20000,ac:0,qc:0};D.c["1104"]={sc:105000,es:0,sy:0.32,nf:45,pd:0.06,s4:0,dv:20000,ac:0,qc:0};`);
  return app;
}

test("export Excel premi: MATRICOLA BASE e TIPO ASSEGNAZIONE in coda, righe normali con tipo vuoto", () => {
  const app = appConSecondi();
  app.run(`var __rows=null;XLSX={utils:{aoa_to_sheet:function(r){__rows=r;return {}},book_new:function(){return {}},book_append_sheet:function(){}},writeFile:function(){}};exportExcel();`);
  const rows = JSON.parse(app.run("JSON.stringify(__rows)"));
  const h = rows[0], n = h.length;
  assert.deepStrictEqual(h.slice(-2), ["MATRICOLA BASE", "TIPO ASSEGNAZIONE"]);
  assert.strictEqual(h[3], "MATRICOLA DIPENDENTE");              // le colonne esistenti non si spostano
  const main = rows[1], sec = rows[2];
  assert.strictEqual(main.length, n); assert.strictEqual(sec.length, n);
  assert.deepStrictEqual(main.slice(-2), ["6000001", ""]);
  assert.deepStrictEqual(sec.slice(-2), ["6000001", "SOLO BDG"]);
  assert.strictEqual(sec[3], "6000001_2");
  assert.strictEqual(sec[h.indexOf("TOTALE INCENTIVO EROGATO (LC)")], 300);  // solo BDG
});

test("CSV distribuzione, snapshot statistiche e Monitor: campi del secondo negozio solo sulle righe sec", () => {
  const app = appConSecondi();
  // snapshot per statistiche.html
  const snap = JSON.parse(app.run("buildSnapshotForHistory()"));
  assert.strictEqual(snap.schema_version, 1);
  assert.strictEqual(snap.employees[0].mb, undefined);           // riga normale: identica a prima
  assert.deepStrictEqual([snap.employees[1].m, snap.employees[1].mb, snap.employees[1].sec, snap.employees[1].sb], ["6000001_2", "6000001", 1, 1]);
  // snapshot Monitor
  const ms = JSON.parse(app.run("JSON.stringify(_buildMensileSnap())"));
  assert.deepStrictEqual(ms.employees.map(x => [x.matricola, x.matricola_base, x.tipo_assegnazione]),
    [["6000001", "6000001", ""], ["6000001_2", "6000001", "SOLO BDG"]]);
  // CSV mail merge
  // CSV mail merge: colonna TIPO_ASSEGNAZIONE in coda
  app.run(`var __csv="";var __Blob=Blob;Blob=function(p){__csv=p.join("");return {}};URL.createObjectURL=function(){return "x"};exportMailCSV();Blob=__Blob;`);
  const lines = app.run("__csv").replace(/^\ufeff/, "").split("\n");
  assert.ok(/;VALUTA;TIPO_ASSEGNAZIONE$/.test(lines[0]));
  assert.ok(/;EUR;$/.test(lines[1]), "riga normale: tipo vuoto");
  assert.ok(/;EUR;SOLO BDG$/.test(lines[2]));
});

test("lettera SOLO BDG: solo sezione BDG, senza stipendio; la lettera della riga normale resta com'era", () => {
  const app = appConSecondi();
  const strip = h => String(h).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
  const nSez = i => (app.run(`buildLetter(E[${i}])`).match(/lt-sec/g) || []).length;
  const solo = strip(app.run("buildLetter(E[1])")), main = strip(app.run("buildLetter(E[0])"));
  assert.ok(!/SALAIRE BRUT MENSUEL/i.test(solo), "lo stipendio non va in lettera SOLO BDG");
  assert.ok(/SALAIRE BRUT MENSUEL/i.test(main));
  assert.ok(/OBJECTIF DE CHIFFRE D'AFFAIRES/i.test(solo));
  const nSolo = nSez(1);
  app.run("E[1].sb=0");                                   // lo stesso negozio come INDIPENDENTE: logiche classiche
  const nInd = nSez(1), indTxt = strip(app.run("buildLetter(E[1])"));
  assert.ok(nSolo >= 1 && nSolo < nInd, "SOLO BDG ha meno sezioni dell'indipendente (" + nSolo + " vs " + nInd + ")");
  assert.ok(/SALAIRE BRUT MENSUEL/i.test(indTxt));
});

test("lettera nuova logica (da gen. 2027) SOLO BDG: nessuno stipendio, nessuna voce diversa dal BDG", () => {
  const app = appConSecondi();
  app.run("CFG_YEAR=2027;CFG_MONTH=1;");
  const strip = h => String(h).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
  assert.strictEqual(app.run("subNewActive()"), true);
  const solo = strip(app.run("buildLetter(E[1])"));
  assert.ok(!/SALAIRE BRUT MENSUEL/i.test(solo));
  assert.ok(/OBJECTIF DE CHIFFRE D'AFFAIRES/i.test(solo));
});
