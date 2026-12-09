// Archivio riserve SAS («Chiudi mese» → caricamento nel consuntivo del mese dopo).
// Codice: src/37-qlik-connector/020_sas_reserve.js. Dati inventati.
//
// Esecuzione:  node build/build.js && node --test test/

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { loadBundle } = require("../build/bundle-harness");

const J = v => JSON.stringify(v);

// Mensile, consuntivo novembre 2026: negozio 100 sotto target (gap 100, SAS 500 → usa 100, riserva 400),
// negozio 101 sopra target (nessun gap, SAS 300 → riserva 300), negozio 102 senza SAS.
function appNeg(opts) {
  const app = loadBundle(opts);
  const msgs = [];
  app.ctx.confirm = m => { msgs.push(String(m)); return opts && opts.confirm !== undefined ? opts.confirm : true; };
  app.msgs = msgs;
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="italia";CFG_YEAR=2026;CFG_MONTH=11;
    D.t={"100":{to:1000},"101":{to:1000},"102":{to:1000}};
    D.c={"100":{sc:900,es:0,sa:0.95,vel:0.95,sasv:500},"101":{sc:1100,es:0,sa:0.95,vel:0.95,sasv:300},"102":{sc:800,es:0}};`);
  return app;
}
const entry = (app, key) => JSON.parse(app.run(`JSON.stringify(SAS_RES.e[${J(key)}])`));

test("Chiudi mese (negozi): salva la riserva in uscita calcolata dall'app", () => {
  const app = appNeg();
  app.run("sasResClose()");
  const en = entry(app, "italia|neg|202611");
  assert.deepStrictEqual(en.stores, { "100": 400, "101": 300 });
  assert.strictEqual(en.version, 1);
  assert.strictEqual(en.tot, 700);
  assert.strictEqual(en.n, 2);
  assert.match(app.msgs[0], /Chiudo il mese di Novembre 2026/);
});

test("Chiudi mese: sovrascrivibile, versione +1, il confirm mostra righe cambiate e variazione", () => {
  const app = appNeg();
  app.run("sasResClose()");
  app.run(`D.c["100"].sc=950;`); // gap 50 → riserva 450
  app.run("sasResClose()");
  const en = entry(app, "italia|neg|202611");
  assert.strictEqual(en.version, 2);
  assert.strictEqual(en.stores["100"], 450);
  assert.match(app.msgs[1], /già stato chiuso/);
  assert.match(app.msgs[1], /Righe cambiate: 1/);
  assert.match(app.msgs[1], /\+€ 50/);
});

test("Chiudi mese: Annulla non cambia nulla", () => {
  const app = appNeg({ confirm: false });
  app.run("sasResClose()");
  assert.strictEqual(app.run("Object.keys(SAS_RES.e).length"), 0);
});

test("Chiudi mese: non disponibile nel preventivo né prima della policy SAS", () => {
  const app = appNeg();
  app.run(`MODE="preventivo";`);
  app.run("sasResClose()");
  assert.strictEqual(app.run("Object.keys(SAS_RES.e).length"), 0);
  assert.ok(app.alerts.some(a => /solo nel consuntivo/.test(a)));
  app.run(`MODE="consuntivo";CFG_MONTH=6;`);
  app.run("sasResClose()");
  assert.strictEqual(app.run("Object.keys(SAS_RES.e).length"), 0);
});

test("Mese dopo: la riserva si carica dall'archivio e sostituisce quella dell'Excel", () => {
  const app = appNeg();
  app.run("sasResClose()");
  // dicembre: dati nuovi, con una riserva «da Excel» diversa su 100 e una su 102 che l'archivio non ha
  app.run(`CFG_MONTH=12;D.c["100"].sasr=999;D.c["102"].sasr=50;`);
  app.run(`var __sr=null;sasResResolvePrev().then(function(x){__sr=x;});0`);
  return new Promise(r => setImmediate(r)).then(() => {
    assert.ok(app.run("__sr&&__sr.en"), "archivio non trovato");
    app.run(`var __sum={items:[],notes:[]};sasResApplyPrev(__sr,__sum);`);
    assert.strictEqual(app.run(`D.c["100"].sasr`), 400);
    assert.strictEqual(app.run(`D.c["101"].sasr`), 300);
    assert.strictEqual(app.run(`D.c["102"].sasr`), undefined);   // non in archivio: l'archivio vince
    const s = JSON.parse(app.run("JSON.stringify(__sum)"));
    assert.strictEqual(s.items[0].rows, 2);
    assert.match(s.notes[0], /2 valori diversi da quelli caricati da Excel/);   // 100 (999 vs 400) e 102 (50 vs nessuna)
    // il motore usa la riserva caricata
    assert.strictEqual(app.run(`storeSasInfo("100").reserveIn`), 400);
  });
});

test("Mese dopo: archivio mancante → si chiede, Annulla interrompe, OK procede senza", async () => {
  const no = appNeg({ confirm: false });
  no.run(`CFG_MONTH=12;`);
  no.run(`var __err=null;sasResResolvePrev().then(function(){},function(e){__err=e;});0`);
  await new Promise(r => setImmediate(r));
  assert.match(no.run("__err"), /Importazione interrotta/);
  const ok = appNeg({ confirm: true });
  ok.run(`CFG_MONTH=12;`);
  ok.run(`var __r;sasResResolvePrev().then(function(x){__r=x;});0`);
  await new Promise(r => setImmediate(r));
  assert.strictEqual(ok.run("__r.en"), null);
  ok.run(`var __s={items:[],notes:[]};sasResApplyPrev(__r,__s);`);
  assert.match(ok.run("__s.notes[0]"), /non presa dall'archivio/);
});

test("Il preventivo e il primo mese della policy non cercano l'archivio", async () => {
  const app = appNeg();
  app.run(`MODE="preventivo";CFG_MONTH=12;`);
  app.run(`var __p="x";sasResResolvePrev().then(function(x){__p=x;});0`);
  await new Promise(r => setImmediate(r));
  assert.strictEqual(app.run("__p"), null);
  app.run(`MODE="consuntivo";CFG_MONTH=7;`); // il mese prima (giugno) non aveva la policy
  app.run(`var __q="x";sasResResolvePrev().then(function(x){__q=x;});0`);
  await new Promise(r => setImmediate(r));
  assert.strictEqual(app.run("__q"), null);
  assert.strictEqual(app.msgs.length, 0);                       // nessuna domanda
});

test("Indicatore «modificato dopo la chiusura» e avviso se la riserva cambia dopo il caricamento", () => {
  const app = appNeg();
  app.run("sasResClose()");
  assert.match(app.run("sasResPanelHtml()"), /aggiornato ✓/);
  app.run(`window._lastChangeTs=new Date(Date.now()+60000);`);
  assert.match(app.run("sasResPanelHtml()"), /dati modificati dopo la chiusura/);
  // dicembre carica la riserva di novembre, poi novembre viene richiuso con valori diversi
  app.run(`window._lastChangeTs=null;CFG_MONTH=12;SAS_RES.u["italia|neg|202612"]={at:SAS_RES.e["italia|neg|202611"].at};`);
  assert.match(app.run("sasResPanelHtml()"), /caricato in questo mese ✓/);
  app.run(`SAS_RES.e["italia|neg|202611"].at="2099-01-01T00:00:00.000Z";`);
  assert.match(app.run("sasResPanelHtml()"), /è cambiata dopo il caricamento/);
});

test("File JSON: rifiutato se di un altro perimetro, caricato e applicato se è il mese prima", () => {
  const src = appNeg();
  src.run("sasResClose()");
  const json = src.run(`sasResEntryJson(SAS_RES.e["italia|neg|202611"])`);
  // altro perimetro
  const intl = appNeg();
  intl.run(`REGION="international";CFG_MONTH=12;`);
  intl.nextFileText = json;
  intl.run(`sasResLoadFile({name:"x.json"})`);
  assert.ok(intl.alerts.some(a => /perimetro/.test(a)));
  assert.strictEqual(intl.run("Object.keys(SAS_RES.e).length"), 0);
  // stesso perimetro, dicembre: applicato subito
  const it = appNeg();
  it.run(`CFG_MONTH=12;`);
  it.nextFileText = json;
  it.run(`sasResLoadFile({name:"x.json"})`);
  assert.strictEqual(it.run(`D.c["100"].sasr`), 400);
  assert.strictEqual(it.run(`SAS_RES.u["italia|neg|202612"]!=null`), true);
  // file qualsiasi non riconosciuto
  const bad = appNeg();
  bad.nextFileText = '{"a":1}';
  bad.run(`sasResLoadFile({name:"y.json"})`);
  assert.ok(bad.alerts.some(a => /non riconosciuto/.test(a)));
});

test("Unione con una sessione vecchia: vince la chiusura più recente", () => {
  const app = appNeg();
  app.run("sasResClose()");
  const key = "italia|neg|202611";
  app.run(`sasResMerge({e:{${J(key)}:{at:"2000-01-01T00:00:00.000Z",version:0,stores:{}}},u:{}})`);
  assert.strictEqual(entry(app, key).version, 1);              // la vecchia non ha sostituito la nuova
  app.run(`sasResMerge({e:{${J(key)}:{at:"2099-01-01T00:00:00.000Z",version:7,stores:{}}},u:{}})`);
  assert.strictEqual(entry(app, key).version, 7);
});

// ── FC+VM ──────────────────────────────────────────────────────────────────
function appFc() {
  const app = loadBundle();
  app.ctx.confirm = m => true;
  app.run(`PRIZE_MODE="fcvm";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=11;
    FC_EMP={F1:{m:"F1",j:"FC",ib:1000,cu:"EUR",ex:1,ps:"NO",ml:0,bdg_stores:[]}};
    FC_MAP={"500":{fc:["F1"],vm:[]}};FC_TARGETS={"500":{to_eur:100000}};FC_RESULTS={"500":{sc_eur:96000}};
    FC_AREA_SAS={F1:{acc:0.85,vel:0.75,sasv_eur:10000}};`);
  return app;
}

test("FC+VM: Chiudi mese salva la riserva d'area e il mese dopo la ricarica", async () => {
  const app = appFc();
  app.run("sasResClose()");
  const en = entry(app, "international|fcvm|202611");
  assert.deepStrictEqual(en.areas, { F1: 2500 });               // 65% di 10.000 = 6.500, usati 4.000
  assert.strictEqual(en.kind, "fcvm");
  // dicembre: SAS area nuovo senza riserva, poi caricamento dall'archivio
  app.run(`CFG_MONTH=12;FC_AREA_SAS={F1:{acc:0.85,vel:0.75,sasv_eur:10000,sasr_eur:7}};`);
  app.run(`var __r;sasResResolvePrev().then(function(x){__r=x;});0`);
  await new Promise(r => setImmediate(r));
  app.run(`var __s={items:[],notes:[]};sasResApplyPrev(__r,__s);`);
  assert.strictEqual(app.run(`FC_AREA_SAS.F1.sasr_eur`), 2500);
  assert.strictEqual(app.run(`calcFcVmPremio("F1").totSasReserveIn`), 2500);
});

test("Il riquadro compare solo nel consuntivo con policy SAS, e il pannello Qlik resta intatto", () => {
  const app = appNeg();
  assert.match(app.run("qlikPanelHtml()"), /Riserve SAS — archivio mese/);
  app.run(`MODE="preventivo";`);
  assert.doesNotMatch(app.run("qlikPanelHtml()"), /Riserve SAS/);
  app.run(`MODE="consuntivo";PRIZE_MODE="seasonal";`);
  assert.doesNotMatch(app.run("sasResPanelHtml()"), /Riserve SAS/);
});
