// Coefficiente Inventari — matrice DEDICATA ai Dept stores (v9.168), sul BUNDLE compilato:
//  - import: i Dept usano DEMOLT_MATRIX_DEPT (accuracy <92 / 92-95 / ≥95), i negozi normali DEMOLT_MATRIX_STORE
//  - calcolo: il coefficiente riduce il premio degli SM/VSM Dept dal mese di attivazione (dic-2026), non prima
//  - lettera: il blocco Inventari dei Dept mostra le fasce e la griglia Dept (e quello dei normali le proprie)
//  - configurazione: salvataggio/ripristino della matrice Dept, e migrazione dei salvataggi v9.166 (bpBDept)
//
// Esecuzione:  node build/build.js && node --test test/

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { loadBundle } = require("../build/bundle-harness");

// 1301 = Dept, 1401 = negozio normale; stessi dati inventari per entrambi (completamento 95%, accuracy 93%)
const SETUP = `
PRIZE_MODE="mensile"; REGION="international"; MODE="consuntivo"; CFG_YEAR=2026; CFG_MONTH=12;
STORE_FLAGS={"1301":{dept:true,noSas:false,noDig:false},"1401":{dept:false,noSas:false,noDig:false}}; initStoreFlags();
D.t={"1301":{to:100000,sy:0,pr:0,qt:100},"1401":{to:100000,sy:0,pr:0}};
D.c={"1301":{sc:101000,es:0,qc:120,sa:0.9,vel:0.9},"1401":{sc:101000,es:0,sa:0.9,vel:0.9}};
MONTHLY_SYLY={};
E=[{m:"0100205",c:"ROSSI",n:"MARIA",f:"SM",j:"SM DEPT",si:1301,s:"1301 ECI UNO",ib:300,rl:300,en:230,cu:"EUR",ex:1,ml:0,ps:"NO"},
   {m:"1000777",c:"NERI",n:"PAOLA",f:"SM",j:"SM",si:1401,s:"1401 NEGOZIO",ib:300,rl:300,en:230,cu:"EUR",ex:1,ml:0,ps:"NO"},
   {m:"1000888",c:"BIANCHI",n:"ANNA",f:"SA",j:"SA DEPT",si:1301,s:"1301 ECI UNO",ib:200,rl:200,en:230,cu:"EUR",ex:1,ml:0,ps:"NO"}];
VL={};AGG={};
PARAMS.qtyPct=0.5; PARAMS.artEnabled=false;
`;
const IMPORT = `
(function(){
  var H=["Country Id","Store Id","Store Description","Store Type","Field Coach","CycleCountType","Accuracy ","Working days ","Sended tasks ","Completed tasks ","Sended tasks WIC corretti","% DCC Executed corretta"];
  var R=function(sid,acc,compl){return [210,sid,"S"+sid,"Boggi Street","X","DCC",acc,15,15,15,null,compl];};
  return demoltProcessInventari({negozi:[H,R("1301",0.93,0.95),R("1401",0.93,0.95)]});
})()`;
const calc = (app, i) => app.run("calcE(E[" + i + "])");

test("import: stessi dati inventari, Dept e negozio normale cadono in fasce accuracy diverse", () => {
  const app = loadBundle(); app.run(SETUP);
  app.run(IMPORT);
  const st = JSON.parse(app.run("JSON.stringify(DEMOLT_RESULT_STORE)"));
  assert.strictEqual(st["1301"].pct, 0.85, "Dept: 93% è nella fascia 92-95 → 85%");
  assert.strictEqual(st["1401"].pct, 0.7, "negozio normale: 93% è <95 → 70%");
});

test("calcolo Dept: il coefficiente riduce il premio da dicembre 2026, non a novembre", () => {
  const app = loadBundle(); app.run(SETUP); app.run(IMPORT);
  const dec = calc(app, 0), decNorm = calc(app, 1), decSA = calc(app, 2);
  app.run("DEMOLT_RESULT_STORE_BAK=JSON.parse(JSON.stringify(DEMOLT_RESULT_STORE));DEMOLT_RESULT_STORE={}");
  const fullDept = calc(app, 0), fullNorm = calc(app, 1);
  assert.ok(Math.abs(dec - fullDept * 0.85) < 0.02, "SM Dept: premio × 85% (" + dec + " vs " + fullDept + ")");
  assert.ok(Math.abs(decNorm - fullNorm * 0.7) < 0.02, "SM normale: premio × 70%");
  assert.strictEqual(decSA, calc(app, 2), "SA Dept: nessun coefficiente (solo SM/VSM)");
  // novembre: i Dept restano a premio pieno (data di attivazione), il negozio normale no
  app.run("DEMOLT_RESULT_STORE=DEMOLT_RESULT_STORE_BAK;CFG_MONTH=11");
  assert.strictEqual(calc(app, 0), fullDept, "novembre: Dept a premio pieno");
  assert.ok(Math.abs(calc(app, 1) - fullNorm * 0.7) < 0.02, "novembre: negozio normale ridotto");
  assert.ok(dec > 0 && dec < fullDept);
});

test("lettera Dept: il blocco Inventari mostra la matrice Dept (fasce 92/95), quella normale le fasce 95/98", () => {
  const app = loadBundle(); app.run(SETUP); app.run(IMPORT);
  const lDept = app.run("buildLetter(E[0])"), lNorm = app.run("buildLetter(E[1])");
  assert.ok(/COEFFICIENT|COEFFICIENTE INVENTARI/i.test(lDept), "blocco Inventari presente nella lettera Dept");
  assert.ok(lDept.includes("&lt;92%") || lDept.includes("<92%"), "Dept: fascia <92%");
  assert.ok(lDept.includes("92-95%") && lDept.includes("≥95%"), "Dept: fasce 92-95% e ≥95%");
  assert.ok(!lDept.includes("95-98%"), "Dept: non compare la fascia 95-98% del negozio");
  assert.ok(lNorm.includes("95-98%") && lNorm.includes("≥98%"), "negozio normale: fasce 95/98");
  assert.ok(/85%/.test(lDept) && /70%/.test(lNorm), "% riconosciuta nelle rispettive lettere");
});

test("lettera Dept a novembre: nessun blocco Inventari (non ancora attivo per i Dept)", () => {
  const app = loadBundle(); app.run(SETUP); app.run(IMPORT);
  app.run("CFG_MONTH=11");
  const lDept = app.run("buildLetter(E[0])");
  assert.ok(!/92-95%/.test(lDept), "nessuna matrice Dept in lettera a novembre");
});

test("configurazione: matrice Dept salvata e ripristinata, indipendente da quella dei negozi", () => {
  const app = loadBundle(); app.run(SETUP);
  app.run("DEMOLT_MATRIX_DEPT.bpB=[0.9,0.94];DEMOLT_MATRIX_DEPT.grid[2][2]=0.95;DEMOLT_MATRIX_STORE.grid[2][2]=0.99");
  const saved = app.run("JSON.stringify({demolt_matrix_store:DEMOLT_MATRIX_STORE,demolt_matrix_dept:DEMOLT_MATRIX_DEPT})");
  app.run("DEMOLT_MATRIX_DEPT.bpB=[0.1,0.2];DEMOLT_MATRIX_DEPT.grid[2][2]=0;DEMOLT_MATRIX_STORE.grid[2][2]=0");
  app.run("var _s=" + saved + ";demoltLoadDept(_s.demolt_matrix_store,_s.demolt_matrix_dept);DEMOLT_MATRIX_STORE.grid=_s.demolt_matrix_store.grid");
  assert.strictEqual(app.run("JSON.stringify(DEMOLT_MATRIX_DEPT.bpB)"), "[0.9,0.94]");
  assert.strictEqual(app.run("DEMOLT_MATRIX_DEPT.grid[2][2]"), 0.95);
  assert.strictEqual(app.run("DEMOLT_MATRIX_STORE.grid[2][2]"), 0.99);
});

test("configurazione: salvataggio v9.166 senza matrice Dept → Dept seguono il negozio, accuracy da bpBDept", () => {
  const app = loadBundle(); app.run(SETUP);
  app.run(`var _old={grid:[[0.4,0.5,0.6],[0.5,0.6,0.7],[0.6,0.7,0.8]],bpA:[0.6,0.8],bpB:[0.95,0.98],bpBDept:[0.91,0.94]};
    DEMOLT_MATRIX_STORE.grid=_old.grid;DEMOLT_MATRIX_STORE.bpA=_old.bpA;DEMOLT_MATRIX_STORE.bpB=_old.bpB;demoltLoadDept(_old,undefined);`);
  assert.strictEqual(app.run("JSON.stringify(DEMOLT_MATRIX_DEPT.bpA)"), "[0.6,0.8]");
  assert.strictEqual(app.run("JSON.stringify(DEMOLT_MATRIX_DEPT.bpB)"), "[0.91,0.94]");
  assert.strictEqual(app.run("DEMOLT_MATRIX_DEPT.grid[0][0]"), 0.4);
  // e non condividono gli array con il negozio
  app.run("DEMOLT_MATRIX_DEPT.grid[0][0]=0.1");
  assert.strictEqual(app.run("DEMOLT_MATRIX_STORE.grid[0][0]"), 0.4);
});

test("configurazione: modificare la matrice Dept ricalcola le % dei Dept già importati, non dei normali", () => {
  const app = loadBundle(); app.run(SETUP); app.run(IMPORT);
  app.run("DEMOLT_MATRIX_DEPT.grid[2][1]=0.8;demoltRepriceStores()");
  const st = JSON.parse(app.run("JSON.stringify(DEMOLT_RESULT_STORE)"));
  assert.strictEqual(st["1301"].pct, 0.8);
  assert.strictEqual(st["1401"].pct, 0.7);
});

test("tab Configurazione: due riquadri separati (negozi normali / Dept stores), ognuno con la sua griglia e le sue soglie", () => {
  const app = loadBundle(); app.run(SETUP);
  app.run("rT()");
  const html = String(app.elements.p3.innerHTML);
  assert.ok(html.includes("Coefficiente Inventari &mdash; Negozio"), "riquadro negozi normali");
  assert.ok(html.includes("Coefficiente Inventari &mdash; Dept stores"), "riquadro Dept stores");
  const count = (re) => (html.match(re) || []).length;
  assert.strictEqual(count(/dem-st-cell/g), 9, "9 celle griglia negozio");
  assert.strictEqual(count(/dem-dp-cell/g), 9, "9 celle griglia Dept");
  assert.strictEqual(count(/dem-st-bandA/g) + count(/dem-st-bandB/g), 4);
  assert.strictEqual(count(/dem-dp-bandA/g) + count(/dem-dp-bandB/g), 4);
  const dept = html.slice(html.indexOf("Dept stores</div>"), html.indexOf("Dept stores</div>") + 6000);
  assert.ok(dept.includes("&lt;92%") || dept.includes("<92%"));
  assert.ok(dept.includes("92-95%") && dept.includes("≥95%"));
  assert.strictEqual(count(/<div/g), count(/<\/div>/g), "div bilanciati nel tab Configurazione");
  assert.deepStrictEqual(app.errors, []);
});

test("lettera Dept con la nuova logica 2027 e in preventivo: stessa matrice Dept", () => {
  const app = loadBundle(); app.run(SETUP); app.run(IMPORT);
  app.run("CFG_YEAR=2027;CFG_MONTH=1");
  assert.strictEqual(app.run("subNewActive()"), true);
  const l27 = app.run("buildLetter(E[0])");
  assert.ok(l27.includes("92-95%") && !l27.includes("95-98%") && /85%/.test(l27), "gennaio 2027: fasce Dept e 85%");
  const prev = app.run("(function(){MODE='preventivo';return buildLetter(E[0])})()");
  assert.ok(prev.includes("92-95%"), "preventivo: matrice Dept mostrata a scopo informativo");
});

// ── Dept stores: niente box SAS in lettera; elenco Dept di default ───────────────────────
test("lettera Dept: nessun box «Valore SAS → fatturato» (né nel mensile né nella nuova logica 2027); negozio normale sì", () => {
  const app = loadBundle(); app.run(SETUP); app.run(IMPORT);
  app.run("_applyRuleCfg({sas:[2026,7]})");
  const sas = (i) => /SAS\s*(→|&rarr;|\u2192)\s*(FATTURAT|TURNOVER)|SAS VALUE|VALOR SAS/i.test(app.run("buildLetter(E[" + i + "])"));
  assert.strictEqual(app.run("sasNewActive()"), true);
  assert.strictEqual(sas(0), false, "SM Dept: niente box SAS");
  assert.strictEqual(sas(1), true, "SM negozio normale: box SAS presente");
  app.run("CFG_YEAR=2027;CFG_MONTH=1");
  assert.strictEqual(sas(0), false, "gennaio 2027: SM Dept senza box SAS");
  assert.strictEqual(sas(1), true, "gennaio 2027: negozio normale con box SAS");
  // il flag No SAS continua a funzionare come prima
  app.run("STORE_FLAGS['1401'].noSas=true");
  assert.strictEqual(sas(1), false);
});

test("Dept di default: 1347, 1348, 1349, 1355 e 1370 hanno il flag Dept acceso (ruolo «… DEPT»)", () => {
  const app = loadBundle();
  app.run("STORE_FLAGS={};initStoreFlags()");
  for (const sid of [1347, 1348, 1349, 1355, 1370]) {
    assert.strictEqual(app.run("isD(" + sid + ")"), true, "negozio " + sid);
  }
  assert.strictEqual(app.run("isD(1401)"), false);
  assert.strictEqual(app.run("getEffectiveJob({f:'SM',si:1370})"), "SM DEPT");
  assert.strictEqual(app.run("getEffectiveJob({f:'SA',si:1355})"), "SA DEPT");
  // un flag già impostato a mano non viene sovrascritto
  app.run("STORE_FLAGS={'1370':{dept:false,noSas:false,noDig:true}};initStoreFlags()");
  assert.strictEqual(app.run("isD(1370)"), false);
});
