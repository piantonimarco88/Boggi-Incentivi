// Prova completa del ciclo «Chiudi mese» → consuntivo del mese dopo, con l'importazione Qlik vera
// (qlikApply / qlikApplyFcvm, loader reali, XLSX vero). Dati inventati. Complementa sas-reserve-archive.test.js.
//
// Esecuzione:  node build/build.js && node --test test/

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { loadBundle } = require("../build/bundle-harness");

const J = v => JSON.stringify(v);
const BOM = "\ufeff";
const q = a => a.map(v => '"' + String(v) + '"').join(";");

function realXlsx() {
  const c = {}; c.window = c; c.self = c; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "src", "vendor-xlsx", "010_xlsx.full.min.js"), "utf8"), c);
  return c.XLSX;
}

// bundle con XLSX vero, File/FileReader funzionanti e timer immediati (quelli lunghi, di sicurezza, ignorati)
function appWithRealXlsx() {
  const app = loadBundle();
  const ctx = app.ctx;
  ctx.XLSX = realXlsx();
  ctx.File = function (parts, name) { this.parts = parts; this.name = name; };
  ctx.FileReader = function () {
    const r = this;
    r.readAsArrayBuffer = f => {
      const u8 = new Uint8Array(f.parts[0]);
      r.onload({ target: { result: u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) } });
    };
  };
  ctx.setTimeout = (fn, ms) => { if (!(ms >= 1000)) setImmediate(fn); return 0; };
  return app;
}

async function applyAndWait(app, payload) {
  app.run(`var __res=null;qlikApply(${J(payload)},function(e,s){__res={e:e,s:s};});`);
  for (let i = 0; i < 300 && !app.run("__res"); i++) await new Promise(r => setTimeout(r, 10));
  const res = app.run("__res");
  assert.ok(res, "qlikApply non ha terminato");
  return res;
}

const BDG_CSV = BOM + [
  q(["Country Id", "Country Description", "Field Coach", "Store Type Description", "Store Id", "Store Description", "Retail Month",
     "Fcst Gross Sales After Returns in LC2026", "Gross Sales After Returns in LC 2026", "Gross Sales Dss After Returns LC 2026",
     "CR 2026", "SY Gross VAT After Returns in LC2026", "Subscription Rate 2026", "Qty Sales Merch After Returns 2026", "Gross Margin 2026"]),
  q([209, "Boggi Svizzera", "FC Uno", "Boggi Street", 1104, "GINEVRA", 12, "280457.94392523367", "312815.33523208537", "7917.4101228781137", "0.22534540257265365", "149.03065042024076", "0.36551724137931035", 1213, "265931.5"]),
  q([209, "Boggi Svizzera", "FC Uno", "Boggi Street", 1103, "CRANS", 12, "128768.85046728968", "21969.45334255321", "0", "0.16387959866220736", "73.47643258379", "0.066666666666666666", 130, "19023.86"]),
  q([209, "Boggi Svizzera", "FC Uno", "Boggi Street", 1199, "NUOVO", 12, "", "1000", "0", "0.1", "50", "0.1", 5, "100"]),
].join("\r\n") + "\r\n";

const SAS_CSV = BOM + [
  q(["store_id", "retail_year", "retail_month", "month_start_date", "month_end_date", "pct_accepted", "pct_speed", "acceptance_label", "speed_label", "recognised_pct", "store_sas_value_eur", "store_sas_value_lc", "recognised_value_eur", "recognised_value_lc"]),
  q([1104, 2026, 12, "2020-11-23", "2020-12-31", "0.833333", "0.637097", "80–90%", "<70%", 55, "31952.36", "31952.36", "17573.80", "17573.80"]),
  q([1103, 2026, 11, "2020-10-26", "2020-11-22", "0.5", "0.5", "<70%", "<70%", 0, "10.00", "10.00", "0.00", "0.00"]), // altro mese: scartata dal loader
].join("\r\n") + "\r\n";

const USA_CSV = BOM + [
  q(["Country Id", "Country Description", "Field Coach", "Employee Last Name", "Employee First Name", "Employee ID", "Gross Sales After Returns in LC 2026"]),
  q([244, "Boggi USA New York", "FC Due", "-", "-", "-", "11432.117008377965"]),
  q([244, "Boggi USA New York", "FC Due", "ROSSI", "MARIO", "2500022", "37517.493472368464"]),
].join("\r\n") + "\r\n";

const SYLY_CSV = BOM + [
  q(["Country Id", "Country Description", "Field Coach", "Store Type Description", "Store Id", "Store Description", "Retail Month", "SY Gross VAT After Returns in LC2025"]),
  q([209, "Boggi Svizzera", "FC Uno", "Boggi Street", 1104, "GINEVRA", 12, "134.49594319304111"]),
  q([209, "Boggi Svizzera", "FC Uno", "Boggi Street", 1103, "CRANS", 12, "81.438430765194823"]),
].join("\r\n") + "\r\n";

// ── FC+VM mensile ───────────────────────────────────────────────────────
const FC_DIMS = ["Country Id", "Country Description", "Field Coach", "Store Type Description", "Store Id", "Store Description", "Retail Month"];
const fcRow = (sid, name, m, vals) => q([209, "Boggi Svizzera", "FC Uno", "Boggi Street", sid, name, m].concat(vals));
const FCRES_CSV = BOM + [q(FC_DIMS.concat(["Gross Sales After Returns 2026", "Traffic Out 2026"])),
  fcRow(1104, "GINEVRA", 12, ["312815.33523208537", "5200"]), fcRow(1103, "CRANS", 12, ["21969.45334255321", "430"])].join("\r\n") + "\r\n";
const FCPREV_CSV = BOM + [q(FC_DIMS.concat(["Fcst Gross Sales After Returns 2026", "Gross Sales After Returns 2026"])),
  fcRow(1104, "GINEVRA", 11, ["280457.94", "290000.5"]), fcRow(1103, "CRANS", 11, ["20000", "0"])].join("\r\n") + "\r\n";
const FCSYLY_CSV = BOM + [q(FC_DIMS.concat(["Gross Sales After Returns 2025", "Traffic Out 2025"])),
  fcRow(1104, "GINEVRA", 12, ["250000.25", "4800"]), fcRow(1103, "CRANS", 12, ["18000", "400"])].join("\r\n") + "\r\n";
const SASFC_CSV = BOM + [q(["field_coach", "retail_year", "retail_month", "month_start_date", "month_end_date", "pct_accepted", "pct_speed", "acceptance_label", "speed_label", "recognised_pct", "sas_value_eur", "recognised_value_eur"]),
  q(["Arianna D'Oria", 2026, 12, "2020-11-23", "2020-12-31", "0.933884", "0.927966", ">90%", ">90%", 100, "63186.53", "63186.53"]),
  q(["Altro Coach", 2026, 12, "2020-11-23", "2020-12-31", "0.5", "0.5", "<70%", "<70%", 0, "100.00", "0.00"])].join("\r\n") + "\r\n";


function withConfirm(app, answer) {
  const msgs = [];
  app.ctx.confirm = m => { msgs.push(String(m)); return answer; };
  return msgs;
}
const DEC_NEG = { ok: true, found: true, mode: "Consuntivo", year: 2026, month: 12, runName: "RUN_DIC", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", subscriptionMeasure: "week", durationSeconds: 62, warnings: [],
  datasets: { BDG: { rows: 3, csv: BDG_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, USA: { rows: 2, csv: USA_CSV } } };
// Novembre chiuso: negozio 1104 sotto target (gap 10.000) con SAS 31.952,36 al 100% -> usa 10.000, riserva 21.952,36
function chiudiNovembreNeg(app) {
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=11;IMPORT_STAMPS={};
    D.t={"1104":{to:280000}};D.c={"1104":{sc:270000,es:0,sa:0.95,vel:0.95,sasv:31952.36}};`);
  app.run("sasResClose()");
}
function dicembreNeg(app) {
  app.run(`CFG_MONTH=12;IMPORT_STAMPS={};D.c={};D.t={};D.usa={};E.length=0;E.push({m:"2500022",c:"ROSSI",n:"MARIO",cu:"USD",si:3126,ps:"NO"});
    ES_NEXT_STORE={"202611":{at:"2026-12-01T10:00:00Z",src:"test",map:{"1104":5000}}};`);
}

test("E2E negozi: chiusura di novembre -> import Qlik di dicembre carica la riserva e il motore la usa", async () => {
  const app = appWithRealXlsx();
  withConfirm(app, true);
  chiudiNovembreNeg(app);
  assert.strictEqual(app.run('SAS_RES.e["international|neg|202611"].stores["1104"]'), 21952.36);
  dicembreNeg(app);
  const res = await applyAndWait(app, DEC_NEG);
  assert.strictEqual(res.e, null, String(res.e));
  assert.ok(res.s.items.every(i => i.ok), J(res.s.items));
  const it = res.s.items.find(i => /Riserva SAS/.test(i.label));
  assert.ok(it, "manca la riga Riserva SAS nel riepilogo: " + J(res.s.items));
  assert.strictEqual(it.rows, 1);
  assert.ok(res.s.notes.some(n => /Riserva SAS in ingresso da archivio/.test(n)));
  assert.strictEqual(app.run('D.c["1104"].sasr'), 21952.36);
  assert.strictEqual(app.run('D.c["1103"].sasr'), undefined);
  // i dati di dicembre non sono stati toccati dall'applicazione della riserva
  assert.strictEqual(app.run('D.c["1104"].es'), 5000);
  assert.strictEqual(app.run('D.c["1104"].sasv'), 31952.36);
  // il motore: base 312.815+5.000 > target -> gap 0 -> la riserva in ingresso scade, in uscita = riconosciuto di dicembre
  const info = JSON.parse(app.run('JSON.stringify(storeSasInfo("1104"))'));
  assert.strictEqual(info.reserveIn, 21952.36);
  assert.strictEqual(info.used, 0);
  assert.ok(info.reserveOut > 0 && Math.abs(info.reserveOut - info.recognized) < 0.01);
  assert.match(app.run('qlikBadgeFor("Risultati BDG")'), /⚡/);
});

test("E2E negozi: sotto target nel mese dopo -> la riserva in ingresso colma il gap per prima", async () => {
  const app = appWithRealXlsx();
  withConfirm(app, true);
  chiudiNovembreNeg(app);
  dicembreNeg(app);
  // dicembre con fatturato basso: forecast 280.457,94, fatturato 200.000 -> gap 80.457,94 > riserva 21.952,36
  const low = BDG_CSV.replace("312815.33523208537", "200000");
  const res = await applyAndWait(app, Object.assign({}, DEC_NEG, { datasets: Object.assign({}, DEC_NEG.datasets, { BDG: { rows: 3, csv: low } }) }));
  assert.strictEqual(res.e, null, String(res.e));
  const info = JSON.parse(app.run('JSON.stringify(storeSasInfo("1104"))'));
  assert.strictEqual(info.reserveIn, 21952.36);
  assert.ok(info.used >= 21952.36, "la riserva in ingresso va consumata per prima: used=" + info.used);
  assert.ok(info.num > info.base);
});

test("E2E negozi: archivio mancante -> Annulla interrompe PRIMA di caricare, OK procede con avviso", async () => {
  const no = appWithRealXlsx();
  const m1 = withConfirm(no, false);
  no.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";`);
  dicembreNeg(no);
  const r1 = await applyAndWait(no, DEC_NEG);
  assert.match(String(r1.e), /Importazione interrotta/);
  assert.ok(m1.some(m => /non è nell'archivio/.test(m)));
  assert.strictEqual(no.run("Object.keys(D.c).length"), 0);        // nulla caricato
  const ok = appWithRealXlsx();
  withConfirm(ok, true);
  ok.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";`);
  dicembreNeg(ok);
  const r2 = await applyAndWait(ok, DEC_NEG);
  assert.strictEqual(r2.e, null, String(r2.e));
  assert.ok(r2.s.notes.some(n => /non presa dall'archivio/.test(n)));
  assert.strictEqual(ok.run('D.c["1104"].sc>0'), true);
});

test("E2E preventivo: l'archivio non viene cercato (nessuna domanda)", async () => {
  const app = appWithRealXlsx();
  const msgs = withConfirm(app, true);
  app.run(`PRIZE_MODE="mensile";MODE="preventivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};MONTHLY_SYLY={};`);
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "Preventivo", year: 2026, month: 12, runName: "RUN_P", runDir: "x", completedAt: "2026-12-07T14:31:03+01:00", warnings: [],
    datasets: { SY_LY: { rows: 2, csv: SYLY_CSV } }
  });
  assert.strictEqual(res.e, null, String(res.e));
  assert.strictEqual(msgs.length, 0);
  assert.ok(!res.s.items.some(i => /Riserva SAS/.test(i.label)));
});

test("E2E FC+VM: chiusura di novembre -> import Qlik FC+VM di dicembre carica la riserva d'area senza perdere il SAS Area", async () => {
  const app = appWithRealXlsx();
  withConfirm(app, true);
  app.run(`PRIZE_MODE="fcvm";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=11;IMPORT_STAMPS={};
    FC_EMP={"M1":{m:"M1",n:"ARIANNA",c:"D'ORIA",j:"FC",ib:1000,cu:"EUR",ex:1,ps:"NO",ml:0,bdg_stores:[]}};
    FC_MAP={"1104":{fc:["M1"],vm:[]}};FC_TARGETS={"1104":{to_eur:100000}};FC_RESULTS={"1104":{sc_eur:96000}};FC_PREV_RESULTS={};
    FC_AREA_SAS={M1:{acc:0.85,vel:0.75,sasv_eur:10000}};`);
  app.run("sasResClose()");
  assert.deepStrictEqual(JSON.parse(app.run('JSON.stringify(SAS_RES.e["international|fcvm|202611"].areas)')), { M1: 2500 });
  // dicembre: si riparte da dati vuoti e si importa da Qlik
  app.run(`CFG_MONTH=12;IMPORT_STAMPS={};FC_RESULTS={};FC_PREV_RESULTS={};FC_AREA_SAS={};FC_TARGETS={"1104":{to_eur:400000}};`);
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "FcVmConsuntivo", year: 2026, month: 12, runName: "RUN_FC", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", warnings: [],
    datasets: { FCVM_RESULTS: { rows: 2, csv: FCRES_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, SAS_FC: { rows: 2, csv: SASFC_CSV }, FCVM_PREV: { rows: 2, csv: FCPREV_CSV } }
  });
  assert.strictEqual(res.e, null, String(res.e));
  assert.ok(res.s.items.find(i => /Riserva SAS/.test(i.label)), J(res.s.items));
  assert.strictEqual(app.run('FC_AREA_SAS["M1"].sasr_eur'), 2500);
  assert.strictEqual(app.run('FC_AREA_SAS["M1"].sasv_eur'), 63186.53);     // il SAS Area importato resta
  const r = JSON.parse(app.run('JSON.stringify(calcFcVmPremio("M1"))'));
  assert.strictEqual(r.totSasReserveIn, 2500);
});

test("Persistenza: l'archivio sopravvive alla chiusura e riapertura dell'app (stato automatico)", () => {
  const app = appWithRealXlsx();
  withConfirm(app, true);
  chiudiNovembreNeg(app);
  // lo stato si ripristina solo con un'anagrafica caricata (come nell'uso reale)
  app.run(`E.length=0;E.push({m:"M1",c:"ROSSI",n:"MARIO",cu:"EUR",si:1104,ps:"NO",j:"SM"});autoSave();`);
  const saved = app.ctx.localStorage.getItem("boggi_state");
  assert.ok(saved, "stato automatico non salvato");
  assert.ok(JSON.parse(saved).sas_res.e["international|neg|202611"], "archivio assente dallo stato salvato");
  const app2 = loadBundle({ storage: { boggi_state: saved } });
  assert.strictEqual(app2.run('SAS_RES.e["international|neg|202611"].stores["1104"]'), 21952.36);
});

test("Ripristino di una sessione vecchia: l'unione non perde la chiusura più recente", () => {
  const app = appWithRealXlsx();
  withConfirm(app, true);
  chiudiNovembreNeg(app);
  const key = "international|neg|202611";
  const old = JSON.parse(app.run(`JSON.stringify(SAS_RES)`));
  old.e[key].at = "2000-01-01T00:00:00.000Z"; old.e[key].version = 0;
  app.run(`sasResMerge(${J(old)})`);
  assert.strictEqual(app.run(`SAS_RES.e[${J(key)}].version`), 1);   // la sessione vecchia non vince
});
