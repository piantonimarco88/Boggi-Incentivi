// Test sul BUNDLE COMPILATO: Fonti Dati seasonal consuntivo — due caricamenti SAS
// separati (risultati KPI vs SAS -> Fatturato) e, nel Mid-Season, un unico bottone
// "valore SAS mesi singoli" (uno o piu' file mensili, mese letto dal file).
// Dati inventati.
//
// Esecuzione:  node build/build.js && node --test test/

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { loadBundle } = require("../build/bundle-harness");

const BASE = (period, season, year) => `PRIZE_MODE="seasonal";REGION="italia";MODE="consuntivo";
  SEASON_PERIOD="${period}";CFG_SEASON="${season}";CFG_YEAR=${year};
  STORE_FLAGS={};initStoreFlags();
  E=[{m:"A1",c:"ROSSI",n:"MARIO",f:"SM",j:"SM",si:1201,s:"1201 T",ib:2000,rl:2000,en:210,cu:"EUR",ex:1,ml:0,ps:"NO",mp:"a@example.com"}];
  D.cs={"1201":{sc:100000,sy:0.3,nf:0.4,s4:2,cr:0.1}};SEAS_TARGETS={"1201":{to:100000,sy:0.3,pr:0.4,cr:0.1}};
  IMPORT_STAMPS={};MAIL_LOG=[];rSources();`;
const html = app => app.run(`document.getElementById("p4").innerHTML`);
const J = x => JSON.stringify(x);
const lastAlert = app => app.alerts[app.alerts.length - 1];

test("mid FW26: due bottoni SAS separati (KPI e valore) nella riga in alto con gli altri; UN bottone generico 'mesi singoli' a selezione multipla", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  const h = html(app);
  assert.match(h, /SAS Risultati KPI/);
  assert.match(h, /loadSeasonalSasKpiExcel/);
  assert.match(h, /Carica valore SAS mesi singoli/);
  // stessa riga dei bottoni principali: dopo «Carica Excel Results», prima di «Verifica Dati»
  const iRes = h.indexOf('id="loadCons"'), iVer = h.indexOf("runValidationsAndReport");
  for (const k of ["loadSeasonalSasKpiExcel", "loadSeasonalSasMidExcel"]) {
    assert.ok(h.indexOf(k) > iRes && h.indexOf(k) < iVer, k + " deve stare nella riga dei bottoni in alto");
  }
  assert.doesNotMatch(h, /wg-title">[^<]*SAS/); // niente piu' riquadri SAS separati
  assert.match(h, /multiple[^>]*loadSeasonalSasMidExcel\(this\)/);
  assert.strictEqual((h.match(/loadSeasonalSasMidExcel/g) || []).length, 1);
  assert.doesNotMatch(h, /Carica SAS (Settembre|Ottobre|Novembre|Marzo|Aprile|Maggio)/); // nessun nome di mese sui bottoni
  assert.doesNotMatch(h, /loadSeasonalSasFullExcel/);
});

test("mid SS26: nessun bottone SAS -> Fatturato (la nuova policy parte da FW26), resta il bottone KPI", () => {
  const app = loadBundle();
  app.run(BASE("mid", "SS", 2026));
  const h = html(app);
  assert.match(h, /loadSeasonalSasKpiExcel/);
  assert.doesNotMatch(h, /Carica valore SAS/);
  assert.doesNotMatch(h, /SAS → Fatturato:/);
});

test("semestrale FW26: bottone KPI + bottone valore SAS Stagione (file singolo), nessun bottone mid", () => {
  const app = loadBundle();
  app.run(BASE("semestrale", "FW", 2026));
  const h = html(app);
  assert.match(h, /loadSeasonalSasKpiExcel/);
  assert.match(h, /loadSeasonalSasFullExcel/);
  assert.match(h, /Carica valore SAS Stagione/);
  assert.doesNotMatch(h, /loadSeasonalSasMidExcel/);
});

test("preventivo: nessun caricamento SAS", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026).replace('MODE="consuntivo"', 'MODE="preventivo"'));
  const h = html(app);
  assert.doesNotMatch(h, /loadSeasonalSasKpiExcel/);
  assert.doesNotMatch(h, /loadSeasonalSasMidExcel/);
});

test("mid: il SAS riconosciuto dei mesi caricati entra nello scostamento fatturato dello sbarramento", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  app.run(`D.cs["1201"].sc=95000;`); // -5%: sbarramento non superato
  assert.ok(app.run(`seasAutoData(E[0]).scost`) < 0);
  app.run(`D.cs["1201"].sasMid={"2026-09":{rec:2000},"2026-10":{rec:2000},"2026-11":{rec:2000}};`);
  assert.strictEqual(app.run(`seasAutoData(E[0]).sasAddon`), 6000);
  assert.ok(app.run(`seasAutoData(E[0]).scost`) > 0, "95.000 + 6.000 SAS >= target 100.000");
  app.run(`rSources();`);
  assert.match(app.run(`JSON.stringify(window.SRC_CHECKS.checks.filter(function(c){return c.l==="SAS → Fatturato"}))`), /"ok":true/);
  const h = html(app);
  assert.match(h, /Settembre 2026 · 1 neg\./);
  assert.match(h, /Azzera mesi SAS/);
});

// === Import (XLSX finto con righe inventate) ===============================
// rowsByCall: una lista di righe per ogni file letto (in ordine)
const stubFiles = (app, rowsByCall) => app.run(`var __n=0,__r=${J(rowsByCall)};XLSX={read:function(){return {SheetNames:["S"],Sheets:{S:{}}}},utils:{sheet_to_json:function(){return __r[__n++]}}};`);
const input = names => `({files:${J(names.map(n => ({ name: n })))},value:"x"})`;
const HDR = ["store_id", "retail_year", "retail_month", "month_start_date", "pct_accepted", "pct_speed", "store_sas_value_lc"];
const SER = (y, m) => Math.round((Date.UTC(y, m - 1, 1) - Date.UTC(1899, 11, 30)) / 86400000); // data seriale Excel

test("un solo caricamento con 3 file: il mese e' letto da month_start_date, matrice applicata, sommati", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  stubFiles(app, [
    [HDR, [1201, 2026, 9, SER(2026, 9), 0.95, 0.95, 1000], [1202, 2026, 9, SER(2026, 9), 0.5, 0.5, 1000]],
    [HDR, [1201, 2026, 10, SER(2026, 10), 0.95, 0.95, 1000]],
    [HDR, [1201, 2026, 11, SER(2026, 11), 0.95, 0.95, 1000]],
  ]);
  app.run(`loadSeasonalSasMidExcel(${input(["sas set.xlsx", "sas ott.xlsx", "sas nov.xlsx"])})`);
  const exp = app.run(`sasRecognizedValue(0.95,0.95,1000)`);
  assert.ok(exp > 0);
  assert.deepStrictEqual(JSON.parse(app.run(`JSON.stringify(Object.keys(D.cs["1201"].sasMid))`)), ["2026-09", "2026-10", "2026-11"]);
  assert.strictEqual(app.run(`D.cs["1201"].sasMid["2026-10"].rec`), exp);
  assert.strictEqual(app.run(`D.cs["1201"].sasMid["2026-10"].acc`), 0.95);
  assert.strictEqual(app.run(`seasSasAddon("1201")`), exp * 3);
  assert.strictEqual(app.run(`D.cs["1201"].sasSeasFull`), undefined);
  assert.match(lastAlert(app), /3 file importati/);
  assert.match(html(app), /Ottobre 2026 · 1 neg\./);
});

test("ricaricare lo stesso mese lo SOSTITUISCE (anche per i negozi non piu' nel file), nessun doppio conteggio", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  stubFiles(app, [[HDR, [1201, 2026, 9, SER(2026, 9), 0.95, 0.95, 1000], [1202, 2026, 9, SER(2026, 9), 0.95, 0.95, 500]]]);
  app.run(`loadSeasonalSasMidExcel(${input(["a.xlsx"])})`);
  const exp = app.run(`sasRecognizedValue(0.95,0.95,1000)`);
  stubFiles(app, [[HDR, [1201, 2026, 9, SER(2026, 9), 0.95, 0.95, 1000]]]);
  app.run(`loadSeasonalSasMidExcel(${input(["a corretto.xlsx"])})`);
  assert.strictEqual(app.run(`seasSasAddon("1201")`), exp);
  assert.strictEqual(app.run(`D.cs["1202"].sasMid["2026-09"]`), undefined);
});

test("due file dello stesso mese nello stesso caricamento: il secondo e' ignorato con avviso", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  const rows = [HDR, [1201, 2026, 9, SER(2026, 9), 0.95, 0.95, 1000]];
  stubFiles(app, [rows, rows]);
  app.run(`loadSeasonalSasMidExcel(${input(["uno.xlsx", "due.xlsx"])})`);
  assert.match(lastAlert(app), /1 file importati/);
  assert.match(lastAlert(app), /stesso mese/);
});

test("file senza data del mese: vale il nome del file come chiave", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  stubFiles(app, [[["store id", "% accepted", "% processed within 4h", "value lc"], [1201, 0.95, 0.95, 1000]]]);
  app.run(`loadSeasonalSasMidExcel(${input(["SAS OTTOBRE.xlsx"])})`);
  assert.deepStrictEqual(JSON.parse(app.run(`JSON.stringify(Object.keys(D.cs["1201"].sasMid))`)), ["file:SAS OTTOBRE.xlsx"]);
  assert.match(html(app), /SAS OTTOBRE\.xlsx · 1 neg\./);
});

test("file senza le colonne di accettazione/velocita'/valore: avviso, nessun dato scritto", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  stubFiles(app, [[["store_id", "qualcosa"], [1201, 5]]]);
  app.run(`loadSeasonalSasMidExcel(${input(["x.xlsx"])})`);
  assert.match(lastAlert(app), /0 file importati/);
  assert.strictEqual(app.run(`D.cs["1201"].sasMid`), undefined);
});

test("piu' di 3 mesi caricati: avviso nel pannello; 'Azzera' li toglie", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  const f = m => [HDR, [1201, 2026, m, SER(2026, m), 0.95, 0.95, 100]];
  stubFiles(app, [f(8), f(9), f(10), f(11)]);
  app.run(`loadSeasonalSasMidExcel(${input(["a", "b", "c", "d"])})`);
  assert.match(html(app), /4 mesi caricati/);
  app.run(`clearSeasonalSasMid()`);
  assert.strictEqual(app.run(`seasSasAddon("1201")`), 0);
  assert.doesNotMatch(html(app), /Azzera mesi SAS/);
});

test("import SAS risultati KPI: ore medie -> s4; '-' ignorati; non tocca fatturato ne' SAS -> Fatturato", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  stubFiles(app, [[["Store Id", "Ore medie"], [1201, 3.5], [1202, "-"], [1203, 6]]]);
  app.run(`loadSeasonalSasKpiExcel({files:[{name:"x"}],value:"x"})`);
  assert.strictEqual(app.run(`D.cs["1201"].s4`), 3.5);
  assert.strictEqual(app.run(`D.cs["1203"].s4`), 6);
  assert.strictEqual(app.run(`D.cs["1202"]`), undefined);
  assert.strictEqual(app.run(`D.cs["1201"].sc`), 100000);
  assert.strictEqual(app.run(`seasSasAddon("1201")`), 0);
  assert.match(lastAlert(app), /importato: 2 negozi/);
});

test("import SAS risultati KPI con il file SAS mensile: avviso che va nel bottone SAS -> Fatturato", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  stubFiles(app, [[["store_id", "pct_accepted", "pct_speed", "store_sas_value_lc"], [1201, 0.9, 0.9, 100]]]);
  app.run(`loadSeasonalSasKpiExcel({files:[{name:"x"}],value:"x"})`);
  assert.match(lastAlert(app), /SAS mensile.*SAS → Fatturato/s);
  assert.strictEqual(app.run(`D.cs["1201"].s4`), 2); // invariato
});

// === File SAS mensile caricato per sbaglio da «Carica Excel Results» ========
// Bug segnalato 04/12/2026: «Formato file consuntivo seasonal non riconosciuto» sul file SAS mensile reale.
test("Carica Excel Results con il file SAS mensile (mid FW26): lo importa come mese singolo del SAS -> Fatturato", () => {
  const app = loadBundle({ manualTimers: true });
  app.run(BASE("mid", "FW", 2026));
  const rows = [HDR, [1201, 2026, 10, SER(2026, 10), 0.95, 0.95, 1000]];
  stubFiles(app, [rows, rows]); // 1a lettura: ricerca intestazione; 2a: parsing SAS
  app.run(`loadResultsExcel({name:"SAS STORE OTTOBRE 2026.xlsx"})`); app.flushTimers();
  assert.deepStrictEqual(JSON.parse(app.run(`JSON.stringify(Object.keys(D.cs["1201"].sasMid))`)), ["2026-10"]);
  assert.ok(app.run(`seasSasAddon("1201")`) > 0);
  assert.doesNotMatch(lastAlert(app), /non riconosciuto/);
});

test("Carica Excel Results con il file SAS mensile fuori dal mid: avviso che indirizza al riquadro SAS -> Fatturato", () => {
  const app = loadBundle({ manualTimers: true });
  app.run(BASE("semestrale", "FW", 2026));
  const rows = [HDR, [1201, 2026, 10, SER(2026, 10), 0.95, 0.95, 1000]];
  stubFiles(app, [rows, rows]);
  app.run(`loadResultsExcel({name:"SAS STORE OTTOBRE 2026.xlsx"})`); app.flushTimers();
  assert.match(lastAlert(app), /file SAS mensile.*SAS \u2192 Fatturato/s);
  assert.strictEqual(app.run(`D.cs["1201"].sasMid`), undefined);
});

// === Mid-season: Accuracy non e' un parametro (peso 0%) ====================
const checkLabels = app => JSON.parse(app.run(`JSON.stringify(window.SRC_CHECKS.checks.map(function(c){return c.l}))`));

test("mid: nessun controllo 'Consuntivo Accuracy' (peso 0% in tutti i set KPI); resta nel semestrale", () => {
  const mid = loadBundle();
  mid.run(BASE("mid", "FW", 2026));
  assert.ok(!checkLabels(mid).includes("Consuntivo Accuracy"));
  const sem = loadBundle();
  sem.run(BASE("semestrale", "FW", 2026));
  assert.ok(checkLabels(sem).includes("Consuntivo Accuracy"));
});

test("mid: se in Configurazione l'Accuracy riceve un peso > 0, il controllo ricompare", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  app.run(`SEAS_CFG.kpi.forEach(function(k){if(k.k==="acc")k.weight=0.1});rSources();`);
  assert.ok(checkLabels(app).includes("Consuntivo Accuracy"));
});

test("mid: Accuracy con peso > 0 ma negozio con flag 'No Accuracy' (nessuno ce l'ha attiva): il controllo non compare", () => {
  const app = loadBundle();
  app.run(BASE("mid", "FW", 2026));
  app.run(`SEAS_CFG.kpi.forEach(function(k){if(k.k==="acc")k.weight=0.1});STORE_FLAGS["1201"]=Object.assign({},STORE_FLAGS["1201"],{noAcc:true});rSources();`);
  assert.ok(!checkLabels(app).includes("Consuntivo Accuracy"));
  app.run(`STORE_FLAGS["1201"].noAcc=false;rSources();`);
  assert.ok(checkLabels(app).includes("Consuntivo Accuracy"));
});

// === UPT Brian & Barry / Double B: file "Store Id / Qty Sales Merch / Orders Sales" -> UPT = Qty / Orders ===
const UPT_HDR = ["Store Id", "Qty Sales Merch After Returns 2026", "Orders Sales After Returns 2026"];
const UPT_ROWS = [UPT_HDR, [5002, 2172, 1001], [5004, 2281, 912], [6001, 4818, 1663], [5019, 0, 543], [6005, 100, 0]];

test("Carica Excel Results con Qty + Orders: UPT = Qty / Orders (non scambia Orders per il fatturato)", () => {
  const app = loadBundle({ manualTimers: true });
  app.run(BASE("mid", "FW", 2026));
  stubFiles(app, [UPT_ROWS]);
  app.run(`loadResultsExcel({name:"Senza titolo.xlsx"})`); app.flushTimers();
  assert.ok(Math.abs(app.run(`D.cs["5002"].up`) - 2172 / 1001) < 1e-12);
  assert.ok(Math.abs(app.run(`D.cs["6001"].up`) - 4818 / 1663) < 1e-12);
  assert.strictEqual(app.run(`D.cs["5002"].sc`), 0);              // niente fatturato dalla colonna Orders
  assert.notStrictEqual(app.run(`D.cs["5019"].up`), 0);            // qty 0 -> UPT non scritto (resta null)
  assert.strictEqual(app.run(`D.cs["5019"].up`), null);
  assert.strictEqual(app.run(`D.cs["6005"].up`), null);            // orders 0 -> nessuna divisione per zero
  assert.match(lastAlert(app), /UPT \(Brian & Barry\) — calcolato Qty \/ Orders/);
});

test("UPT da Qty/Orders: arriva al KPI UPT di un SM Brian & Barry (risultato e % su target)", () => {
  const app = loadBundle({ manualTimers: true });
  app.run(BASE("mid", "FW", 2026));
  app.run(`E=[{m:"B1",c:"VERDI",n:"LUCA",f:"SM",j:"SM",si:5002,s:"5002 BB",ib:2000,rl:2000,en:210,cu:"EUR",ex:1,ml:0,ps:"NO",mp:"b@example.com"}];SEAS_TARGETS["5002"]={to:100000,sy:0.3,pr:0.4,cr:0.1,up:2};`);
  stubFiles(app, [UPT_ROWS]);
  app.run(`loadResultsExcel({name:"Senza titolo.xlsx"})`); app.flushTimers();
  const auto = JSON.parse(app.run(`JSON.stringify(seasAutoData(E[0]))`));
  assert.ok(Math.abs(auto.upt_pct - (2172 / 1001 / 2) * 100) < 1e-9);
});

test("un file con la colonna UPT gia' pronta continua a funzionare (nessuna regressione)", () => {
  const app = loadBundle({ manualTimers: true });
  app.run(BASE("mid", "FW", 2026));
  stubFiles(app, [[["Store Id", "UPT"], [5002, 2.4]]]);
  app.run(`loadResultsExcel({name:"upt.xlsx"})`); app.flushTimers();
  assert.strictEqual(app.run(`D.cs["5002"].up`), 2.4);
});

// === Dept Store nel Mid-Season: esclusi in automatico anche se presenti in anagrafica ===
const DEPT_SETUP = (period) => BASE(period, "FW", 2026) + `
  STORE_FLAGS["1301"]=Object.assign({},STORE_FLAGS["1301"],{dept:true});
  E.push({m:"D1",c:"BIANCHI",n:"ANNA",f:"SM",j:"SM",si:1301,s:"1301 DEPT",ib:3000,rl:3000,en:210,cu:"EUR",ex:1,ml:0,ps:"NO",mp:"d@example.com"});
  D.cs["1301"]={sc:200000,sy:0.3,nf:0.4,s4:2,cr:0.1};SEAS_TARGETS["1301"]={to:150000,sy:0.3,pr:0.4,cr:0.1};`;

test("mid: un SM di Dept Store presente in anagrafica e' fuori da tabella, lettere/PDF e tracciato; il negozio normale resta", () => {
  const app = loadBundle();
  app.run(DEPT_SETUP("mid"));
  assert.strictEqual(app.run(`seasMidDeptOut(E[1])`), true);
  assert.strictEqual(app.run(`seasMidDeptOut(E[0])`), false);
  app.run(`rCSeasMid()`);
  const h = app.run(`document.getElementById("p0").innerHTML`);
  assert.match(h, /data-sm="A1"/);
  assert.doesNotMatch(h, /data-sm="D1"/);
  assert.match(h, /1 Dept Store esclusi/);
  assert.deepStrictEqual(JSON.parse(app.run(`JSON.stringify(getLetterPool().map(function(e){return e.m}))`)), ["A1"]);
});

test("mid: l'export Excel non contiene i Dept Store", () => {
  const app = loadBundle();
  app.run(DEPT_SETUP("mid"));
  app.run(`var __rows=null;XLSX={utils:{aoa_to_sheet:function(r){__rows=r;return {}},book_new:function(){return {}},book_append_sheet:function(){}},writeFile:function(){}};exportMidSeasonExcel();`);
  const rows = JSON.parse(app.run(`JSON.stringify(__rows)`));
  const mats = rows.slice(1).map(r => r[3]);
  assert.deepStrictEqual(mats, ["A1"]);
});

test("semestrale: i Dept Store restano nel pool lettere (l'esclusione vale solo per il mid-season)", () => {
  const app = loadBundle();
  app.run(DEPT_SETUP("semestrale"));
  assert.strictEqual(app.run(`seasMidDeptOut(E[1])`), false);
  assert.deepStrictEqual(JSON.parse(app.run(`JSON.stringify(getLetterPool().map(function(e){return e.m}))`)).sort(), ["A1", "D1"]);
});

// === File Accuracy mid-season: foglio "Database" (eventi, negozio ripetuto) + "Ranking" (una riga per negozio) ===
test("Accuracy mid-season: tra due fogli sceglie quello aggregato (negozi unici), non il dettaglio eventi con meno colonne", () => {
  const app = loadBundle({ manualTimers: true });
  app.run(BASE("mid", "FW", 2026));
  const db = [["Store Id", "Store Description", "Difference on Cogs ", "Accuracy "],
    [1038, "ALBA", 0.1, 0.5], [1038, "ALBA", 0.2, 0.6], [1020, "BRESCIA", 0.3, 0.7], [1020, "BRESCIA", 0.4, 0.8]];
  const ranking = [["Country Id", "Store Id", "Store Description", "Store Type", "Field Coach", "Area", "CycleCountType", "Difference on Cogs ", "Accuracy ", "Stock Value Difference "],
    [210, 1038, "ALBA", "Boggi Street", "X", "-", "DCC", 0.0004, 1, 25.7],
    [210, 1020, "BRESCIA", "Boggi Street", "X", "-", "DCC", 0.0005, 0.9998, 25.2],
    [245, 1337, "WHITE PLAINS", "Department Store", "X", "-", "WIC", "-", "-", 0]];
  app.run(`var __n=0,__r=${J([db, ranking])};XLSX={read:function(){return {SheetNames:["Database","Ranking"],Sheets:{Database:{},Ranking:{}}}},utils:{sheet_to_json:function(){return __r[__n++]}}};`);
  app.run(`loadResultsExcel({name:"ACCURACY MID SEASON FW26.xlsx"})`); app.flushTimers();
  assert.strictEqual(app.run(`D.cs["1038"].av`), 1);
  assert.strictEqual(app.run(`D.cs["1020"].av`), 0.9998);
  assert.strictEqual(app.run(`D.cs["1337"].av`), null); // "-" = nessun dato
  assert.match(lastAlert(app), /Accuracy/);
});
