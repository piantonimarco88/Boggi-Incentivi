// Connettore Qlik (src/37-qlik-connector): conversione dei CSV dell'estrattore nel formato dei file manuali,
// calcolo delle colonne del BDG (tot sales, esubero) e importazione coi loader REALI dell'app, con la libreria
// XLSX vera (nel bundle di test e` finta). Dati inventati (nessun dato reale).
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

test("qlikParseCsv: BOM, separatore ;, campi tra virgolette, righe vuote", () => {
  const app = loadBundle();
  const p = JSON.parse(app.run(`JSON.stringify(qlikParseCsv(${J(BOM + '"a";"b c";"d""e"\r\n"1";"";"x;y"\r\n\r\n')}))`));
  assert.deepStrictEqual(p.headers, ["a", "b c", 'd"e']);
  assert.deepStrictEqual(p.rows, [["1", "", "x;y"]]);
});

test("qlikTypedAoa: numeri veri, testo invariato, vuoti a null", () => {
  const app = loadBundle();
  const a = JSON.parse(app.run(`JSON.stringify(qlikTypedAoa(qlikParseCsv(${J(BDG_CSV)})))`));
  assert.strictEqual(a[1][4], 1104);                       // Store Id numerico
  assert.strictEqual(a[1][5], "GINEVRA");                  // testo
  assert.strictEqual(typeof a[1][8], "number");            // fatturato numerico
  assert.strictEqual(a[3][7], null);                       // forecast vuoto
  const u = JSON.parse(app.run(`JSON.stringify(qlikTypedAoa(qlikParseCsv(${J(USA_CSV)})))`));
  assert.strictEqual(u[2][5], "2500022");                  // Employee ID resta testo
});

test("esubero = max(0, fatturato - forecast); forecast assente -> 0 (stessa formula del file manuale)", () => {
  const app = loadBundle();
  const r = JSON.parse(app.run(`JSON.stringify(qlikEsuberoFromBdg(qlikParseCsv(${J(BDG_CSV)})))`));
  assert.strictEqual(r.map["1104"], 32357.39);             // 312815.335 - 280457.944
  assert.strictEqual(r.map["1103"], undefined);            // sotto forecast
  assert.strictEqual(r.map["1199"], undefined);            // senza forecast
  assert.strictEqual(r.noFcst, 1);
});

test("BDG nel formato manuale: tot sales = fatturato + esubero prec., % digital = Dss/fatturato, Subscription solo se la misura e' giusta", () => {
  const app = loadBundle();
  const aoa = JSON.parse(app.run(`JSON.stringify(qlikBuildBdgAoa(qlikParseCsv(${J(BDG_CSV)}),{"1104":5000},"NOVEMBRE"))`));
  const h = aoa[0], ix = n => h.indexOf(n);
  assert.ok(ix("esubero novembre") >= 0 && ix("tot sales") >= 0 && ix("% digital") >= 0);
  assert.ok(h.some(x => /subscription/i.test(x)));            // default: Subscription (misura settimanale) inclusa
  const r = aoa[1];
  assert.strictEqual(r[ix("tot sales")], 312815.33523208537 + 5000);
  assert.strictEqual(r[ix("esubero novembre")], 5000);
  assert.strictEqual(r[ix("% digital")], Math.round(7917.4101228781137 / 312815.33523208537 * 10000) / 10000);
  assert.strictEqual(aoa[3][ix("Fcst Gross Sales After Returns in LC2026")], 0);
  // estrazione con la misura mensile vecchia (o interruttore spento): la colonna non c'e'
  const aoa2 = JSON.parse(app.run(`JSON.stringify(qlikBuildBdgAoa(qlikParseCsv(${J(BDG_CSV)}),{},"NOVEMBRE",false))`));
  assert.strictEqual(aoa2[0].some(x => /subscription/i.test(x)), false);
});

test("qlikPrevPeriod: gennaio torna a dicembre dell'anno prima", () => {
  const app = loadBundle();
  assert.deepStrictEqual(JSON.parse(app.run("JSON.stringify(qlikPrevPeriod(2027,1))")), { y: 2026, m: 12 });
  assert.deepStrictEqual(JSON.parse(app.run("JSON.stringify(qlikPrevPeriod(2026,12))")), { y: 2026, m: 11 });
});

test("consuntivo: import end-to-end coi loader reali (BDG + SAS + USA), timbri Qlik, esubero congelato, spunte", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};D.c={};D.t={};D.usa={};
    E.length=0;E.push({m:"2500022",c:"ROSSI",n:"MARIO",cu:"USD",si:3126,ps:"NO"});
    ES_NEXT_STORE={"202611":{at:"2026-12-01T10:00:00Z",src:"test",map:{"1104":5000}}};`);
  const payload = {
    ok: true, found: true, mode: "Consuntivo", year: 2026, month: 12, runName: "RUN_TEST", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", subscriptionMeasure: "week", durationSeconds: 62, warnings: [],
    datasets: { BDG: { rows: 3, csv: BDG_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, USA: { rows: 2, csv: USA_CSV } }
  };
  const res = await applyAndWait(app, payload);
  assert.strictEqual(res.e, null, String(res.e));
  assert.deepStrictEqual(Array.from(res.s.items, i => i.ok), [true, true, true], J(res.s.items));
  // BDG: sc = fatturato (tot sales - esubero prec.), es = esubero prec., target = forecast
  assert.strictEqual(app.run('D.c["1104"].sc'), Math.round(312815.33523208537));
  assert.strictEqual(app.run('D.c["1104"].es'), 5000);
  assert.strictEqual(app.run('D.t["1104"].to'), Math.round(280457.94392523367));
  assert.strictEqual(app.run('D.c["1104"].pd'), Math.round(7917.4101228781137 / 312815.33523208537 * 10000) / 10000);
  assert.strictEqual(app.run('D.c["1104"].nf'), 0.36551724137931035);   // Subscription importata (misura settimanale)
  assert.strictEqual(app.run('D.c["1103"].nf'), 0.066666666666666666);
  // SAS (solo il mese configurato) e USA
  assert.strictEqual(app.run('D.c["1104"].sasv'), 31952.36);
  assert.strictEqual(app.run('D.c["1103"].sasv===undefined'), true);
  assert.strictEqual(app.run('D.usa["2500022"].ps'), 37517.49);
  // timbri con provenienza Qlik e spunte di completezza
  assert.strictEqual(app.run('IMPORT_STAMPS.cons_bdg_results.q.run'), "RUN_TEST");
  assert.match(app.run('qlikBadgeFor("Risultati BDG")'), /\u26a1/);
  assert.match(app.run('qlikBadgeFor("SAS (valore\u2192fatturato)")'), /\u26a1/);
  assert.match(app.run('qlikBadgeFor("Fatt. Personale USA")'), /\u26a1/);
  assert.match(app.run('qlikBadgeFor("Subscription rate (cons.)")'), /⚡/);
  assert.strictEqual(app.run('qlikBadgeFor("Malattie")'), "");
  // esubero per il mese dopo congelato (dicembre -> gennaio)
  assert.strictEqual(app.run('ES_NEXT_STORE["202612"].map["1104"]'), 32357.39);
  // se cambia il mese configurato la spunta sparisce (dato non piu' del mese)
  app.run("CFG_MONTH=1;CFG_YEAR=2027");
  assert.strictEqual(app.run('qlikBadgeFor("Risultati BDG")'), "");
  assert.strictEqual(app.run("typeof window.alert"), "function");   // alert ripristinato
});

test("estrazione senza la marcatura Subscription week (estrattore < 1.4): Subscription NON importata, avviso", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};D.c={};D.t={};D.usa={};
    E.length=0;ES_NEXT_STORE={"202611":{map:{}}};`);
  const base = { ok: true, found: true, mode: "Consuntivo", year: 2026, month: 12, runName: "OLD", runDir: "x", warnings: [],
    datasets: { BDG: { rows: 3, csv: BDG_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, USA: { rows: 2, csv: USA_CSV } } };
  // senza marcatura e completata prima del cambio di misura
  let res = await applyAndWait(app, Object.assign({}, base, { completedAt: "2026-12-05T10:00:00+01:00" }));
  assert.strictEqual(res.e, null, String(res.e));
  assert.strictEqual(app.run('D.c["1104"].nf||0'), 0);
  assert.ok(res.s.notes.some(n => /misura mensile precedente/.test(n)));
  assert.strictEqual(app.run('qlikBadgeFor("Subscription rate (cons.)")'), "");
  assert.match(app.run('qlikBadgeFor("Risultati BDG")'), /⚡/);          // il resto e' valido
  // senza marcatura, anche se recente: NON valida (estrattore < 1.4); con marcatura "week": valida
  app.run("D.c={};IMPORT_STAMPS={}");
  res = await applyAndWait(app, Object.assign({}, base, { completedAt: "2026-12-09T15:30:00+01:00" }));
  assert.strictEqual(app.run('D.c["1104"].nf||0'), 0);
  assert.ok(res.s.notes.some(n => /misura mensile precedente/.test(n)));
  app.run("D.c={};IMPORT_STAMPS={}");
  res = await applyAndWait(app, Object.assign({}, base, { completedAt: "2026-12-09T15:30:00+01:00", subscriptionMeasure: "week" }));
  assert.strictEqual(app.run('D.c["1104"].nf'), 0.36551724137931035);
  // marcatura esplicita diversa da "week": non valida anche se recente
  app.run("D.c={};IMPORT_STAMPS={}");
  res = await applyAndWait(app, Object.assign({}, base, { completedAt: "2026-12-09T10:00:00+01:00", subscriptionMeasure: "month" }));
  assert.strictEqual(app.run('D.c["1104"].nf||0'), 0);
  // interruttore spento: mai
  app.run("D.c={};IMPORT_STAMPS={};QLIK_SUB_TRUSTED=false");
  res = await applyAndWait(app, Object.assign({}, base, { completedAt: "2026-12-09T10:00:00+01:00", subscriptionMeasure: "week" }));
  assert.strictEqual(app.run('D.c["1104"].nf||0'), 0);
});

test("preventivo: SY LY dell'anno precedente importato dal loader dei target", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="mensile";MODE="preventivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};MONTHLY_SYLY={};`);
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "Preventivo", year: 2026, month: 12, runName: "RUN_P", runDir: "x", completedAt: "2026-12-07T14:31:03+01:00",
    warnings: [], datasets: { SY_LY: { rows: 2, csv: SYLY_CSV } }
  });
  assert.strictEqual(res.e, null, String(res.e));
  assert.strictEqual(app.run('MONTHLY_SYLY["1104"]'), 134.49594319304111);
  assert.strictEqual(app.run('Object.keys(MONTHLY_SYLY).length'), 2);
  assert.match(app.run('qlikBadgeFor("SY LY Last Year")'), /\u26a1/);
  assert.ok(res.s.notes.some(n => /Subscription LY/.test(n)));
});

test("mese cambiato durante l'estrazione: nessun import", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};`);
  const res = await applyAndWait(app, { ok: true, found: true, mode: "Consuntivo", year: 2026, month: 11, datasets: {} });
  assert.match(res.e, /mese configurato è cambiato/);
});

test("pannello Fonti Dati: stati del collegamento (browser, exe vecchio, ok) e perimetro", () => {
  const app = loadBundle();
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;`);
  app.run(`QLIK_HOST={status:"none",info:null}`);
  assert.match(app.run("qlikPanelHtml()"), /solo nell'app desktop/);
  app.run(`QLIK_HOST={status:"old",info:null}`);
  assert.match(app.run("qlikPanelHtml()"), /non supporta l'estrazione/);
  app.run(`QLIK_HOST={status:"ok",info:{engineFound:true,qlikCredential:true,sqlCredential:true,qlikExpiry:"2099-01-01"}}`);
  const h = app.run("qlikPanelHtml()");
  assert.match(h, /Scarica da Qlik/);
  assert.match(h, /CONSUNTIVO Dicembre 2026/);
  assert.doesNotMatch(h, /disabled/);
  app.run(`QLIK_HOST={status:"ok",info:{engineFound:true,qlikCredential:true,sqlCredential:false,qlikExpiry:""}}`);
  assert.match(app.run("qlikPanelHtml()"), /Credenziale SQL non configurata/);
  app.run(`REGION="italia"`);
  assert.match(app.run("qlikPanelHtml()"), /CONSUNTIVO Dicembre 2026/);        // Italia abilitata
  assert.doesNotMatch(app.run("qlikPanelHtml()"), /vendite personali USA/);   // per l'Italia non si cita l'USA
  app.run(`PRIZE_MODE="seasonal"`);
  assert.match(app.run("qlikPanelHtml()"), /solo per i <b>Premi mensili/);     // seasonal/mid-season: non ancora
});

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

test("FC+VM consuntivo: risultati, SAS negozi, SAS Area, mese precedente coi loader reali; ordine di import e spunte", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="fcvm";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};
    FC_RESULTS={};FC_PREV_RESULTS={};FC_AREA_SAS={};FC_EMP={"M1":{m:"M1",n:"ARIANNA",c:"D'ORIA",j:"FC"}};`);
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "FcVmConsuntivo", year: 2026, month: 12, runName: "RUN_FC", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", warnings: [],
    datasets: { FCVM_RESULTS: { rows: 2, csv: FCRES_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, SAS_FC: { rows: 2, csv: SASFC_CSV }, FCVM_PREV: { rows: 2, csv: FCPREV_CSV } }
  });
  assert.strictEqual(res.e, null, String(res.e));
  assert.deepStrictEqual(Array.from(res.s.items, i => i.ok), [true, true, true, true], J(res.s.items));
  // risultati: fatturato EUR, traffico, SY = fatturato / traffico
  assert.strictEqual(app.run('FC_RESULTS["1104"].sc_eur'), 312815.34);
  assert.strictEqual(app.run('FC_RESULTS["1104"].footfall_cy'), 5200);
  assert.strictEqual(app.run('FC_RESULTS["1104"].sy_cy'), Math.round(312815.33523208537 / 5200 * 1000) / 1000);
  // il SAS Negozi si aggiunge senza cancellare i risultati (ordine di import)
  assert.strictEqual(app.run('FC_RESULTS["1104"].sasv_eur'), 31952.36);
  assert.strictEqual(app.run('FC_RESULTS["1104"].sc_eur'), 312815.34);
  // SAS Area abbinata per nome (solo il Field Coach in anagrafica)
  assert.strictEqual(app.run('FC_AREA_SAS["M1"].sasv_eur'), 63186.53);
  assert.strictEqual(app.run('Object.keys(FC_AREA_SAS).length'), 1);
  // mese precedente: target = forecast, consuntivo = fatturato
  assert.strictEqual(app.run('FC_PREV_RESULTS["1104"].to_eur'), 280457.94);
  assert.strictEqual(app.run('FC_PREV_RESULTS["1104"].sc_eur'), 290000.5);
  // timbri e spunte della modalita' FC+VM (e non quelle dei premi negozio)
  for (const l of ["Risultati (Fatt.+Traffico CY)", "SY CY calcolata", "Risultati Mese Precedente (opt.)", "SAS Area (valore\u2192fatturato)", "SAS Negozi (per BDG extra)"])
    assert.match(app.run(`qlikBadgeFor(${J(l)})`), /\u26a1/, l);
  assert.strictEqual(app.run('qlikBadgeFor("Malattie FC/VM (opt.)")'), "");
  assert.strictEqual(app.run('qlikBadgeFor("Risultati BDG")'), "");
  assert.strictEqual(app.run("qlikModeName()"), "FcVmConsuntivo");
  assert.strictEqual(app.run("qlikModeLabel()"), "FC+VM CONSUNTIVO");
});

test("FC+VM consuntivo senza anagrafica: SAS Area non abbinato e avviso", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="fcvm";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};FC_RESULTS={};FC_PREV_RESULTS={};FC_AREA_SAS={};FC_EMP={};`);
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "FcVmConsuntivo", year: 2026, month: 12, runName: "R", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", warnings: [],
    datasets: { FCVM_RESULTS: { rows: 2, csv: FCRES_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, SAS_FC: { rows: 2, csv: SASFC_CSV }, FCVM_PREV: { rows: 2, csv: FCPREV_CSV } }
  });
  assert.ok(res.s.notes.some(n => /Anagrafica FC\/VM non ancora caricata/.test(n)));
  assert.strictEqual(app.run('Object.keys(FC_AREA_SAS).length'), 0);
});

test("FC+VM preventivo: SY LY (fatturato EUR + traffico anno precedente)", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="fcvm";MODE="preventivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};FC_SYLY={};`);
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "FcVmPreventivo", year: 2026, month: 12, runName: "RUN_FP", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", warnings: [],
    datasets: { FCVM_SYLY: { rows: 2, csv: FCSYLY_CSV } }
  });
  assert.strictEqual(res.e, null, String(res.e));
  assert.strictEqual(app.run('FC_SYLY["1104"].sales_ly'), 250000.25);
  assert.strictEqual(app.run('FC_SYLY["1104"].footfall_ly'), 4800);
  assert.match(app.run('qlikBadgeFor("SY LY (Fatt.+Traffico)")'), /\u26a1/);
  assert.strictEqual(app.run("qlikModeName()"), "FcVmPreventivo");
});

test("FC+VM: perimetro del connettore (Internazionale e Italia) e pannello", () => {
  const app = loadBundle();
  app.run(`PRIZE_MODE="fcvm";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;`);
  assert.strictEqual(app.run("qlikEligible()"), true);
  app.run(`QLIK_HOST={status:"ok",info:{engineFound:true,qlikCredential:true,sqlCredential:false,qlikExpiry:""}}`);
  const h = app.run("qlikPanelHtml()");
  assert.match(h, /FC\+VM CONSUNTIVO Dicembre 2026/);
  assert.match(h, /Credenziale SQL non configurata/);        // il consuntivo FC+VM usa anche il SAS da SQL
  app.run(`REGION="italia"`);
  assert.strictEqual(app.run("qlikEligible()"), true);
  app.run(`REGION="international";PRIZE_MODE="seasonal"`);
  assert.strictEqual(app.run("qlikEligible()"), false);
  app.run(`REGION="italia";PRIZE_MODE="seasonal"`);
  assert.strictEqual(app.run("qlikEligible()"), false);
  // il pannello Fonti Dati FC+VM lo include
  app.run(`PRIZE_MODE="fcvm";QLIK_HOST={status:"ok",info:{engineFound:true,qlikCredential:true,sqlCredential:true,qlikExpiry:""}}`);
  assert.match(app.run("rSourcesFcvm()"), /qlikPanelWrap/);
});

test("Digital Mobilita': l'import BDG da Qlik non sovrascrive la % digital dei negozi mobility (viene dal file «cassa mobile»)", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};D.c={"1104":{sc:0,es:0,pd:0.19,cr:0,sy:0,nf:0,qc:0,s4:0,dv:0}};D.t={};D.usa={};
    STORE_FLAGS={"1104":{digType:"mobility"}};E.length=0;ES_NEXT_STORE={"202611":{map:{}}};`);
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "Consuntivo", year: 2026, month: 12, runName: "R", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", subscriptionMeasure: "week", warnings: [],
    datasets: { BDG: { rows: 3, csv: BDG_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, USA: { rows: 2, csv: USA_CSV } }
  });
  assert.strictEqual(res.e, null, String(res.e));
  assert.strictEqual(app.run('D.c["1104"].pd'), 0.19);                 // mobility: resta il valore della cassa mobile
  assert.strictEqual(app.run('D.c["1103"].pd'), 0);                    // negozio normale: Dss / fatturato (qui Dss = 0)
  assert.strictEqual(app.run('D.c["1104"].sc'), Math.round(312815.33523208537));   // il resto del BDG si importa normalmente
  assert.ok(res.s.notes.some(n => /Digital Mobilità: mantenuta/.test(n)));
});

test("barra di avanzamento: fasi, stati e percentuale in estrazione, import e senza estrazione", () => {
  const app = loadBundle();
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=11;`);
  const M = (now) => JSON.parse(app.run(`JSON.stringify(qlikProgressModel(${now}))`));
  // prima del primo messaggio dell'estrattore: 0%, e la barra non scende mai
  app.run(`QLIK_UI.busy=true;qlikProgBegin("Consuntivo",true);QLIK_UI.t0=500000;QLIK_UI.stepT0=500000;`);
  assert.strictEqual(M(520000).pct, 0);
  app.run(`QLIK_UI.step=1;QLIK_UI.stepT0=520000;`);
  assert.ok(M(520100).pct >= 0);
  app.run(`QLIK_UI.pctMax=40;`);
  assert.strictEqual(M(520200).pct, 40);                       // monotona: non torna indietro
  // estrazione: terzo passo (BDG) in corso da 10 s
  app.run(`QLIK_UI.busy=true;qlikProgBegin("Consuntivo",true);QLIK_UI.step=3;QLIK_UI.total=4;QLIK_UI.t0=1000000;QLIK_UI.stepT0=1000000;`);
  let m = M(1010000);
  assert.deepStrictEqual(m.ext.map(x => x.state), ["done", "done", "active", "pending"]);
  assert.deepStrictEqual(m.imp.map(x => x.state), ["pending", "pending", "pending"]);
  assert.match(m.now, /^Lettura da Qlik — BDG/);
  assert.match(m.hint, /45 s/);
  assert.ok(m.pct > 28 && m.pct < 36, "pct=" + m.pct);       // (2 passi + ~0,2) / 7
  assert.strictEqual(m.elapsed, 10);
  // piu' tempo nello stesso passo: la percentuale cresce ma non supera il passo successivo
  assert.ok(M(1090000).pct > m.pct && M(1090000).pct < 57);
  // import: primo caricamento fatto, secondo in corso
  app.run(`QLIK_UI.phase="import";QLIK_UI.impDone=1;QLIK_UI.impIdx=1;QLIK_UI.stepT0=2000000;`);
  m = M(2000500);
  assert.deepStrictEqual(m.ext.map(x => x.state), ["done", "done", "done", "done"]);
  assert.deepStrictEqual(m.imp.map(x => x.state), ["done", "active", "pending"]);
  assert.match(m.now, /^Caricamento nell'app — SAS Store/);
  assert.ok(m.pct >= 70 && m.pct < 99);
  // messaggio di preparazione (esubero del mese precedente) ha la precedenza
  app.run(`QLIK_UI.sub="Preparazione BDG — esubero del mese precedente";`);
  assert.strictEqual(M(2000500).now, "Preparazione BDG — esubero del mese precedente");
  // «Importa ultima estrazione»: nessuna fase di lettura da Qlik
  app.run(`PRIZE_MODE="fcvm";QLIK_UI.sub="";QLIK_UI.busy=true;qlikProgBegin("FcVmConsuntivo",false);`);
  m = M(Date.now());
  assert.strictEqual(m.extract, false);
  assert.deepStrictEqual(m.imp.map(x => x.label), ["Risultati", "SAS Negozi", "SAS Area", "Mese precedente"]);
  assert.deepStrictEqual(m.imp.map(x => x.state), ["active", "pending", "pending", "pending"]);
  // html: percentuale, tempo, chip e pulsante annulla
  const h = app.run("qlikProgressHtml()");
  assert.match(h, /Importazione ultima estrazione/);
  assert.match(h, /FC\+VM CONSUNTIVO Novembre 2026/);
  assert.match(h, /qk-chip active/);
  assert.match(h, /qlikCancel\(\)/);
  assert.doesNotMatch(h, /Lettura da Qlik<\/span>/);
});

test("barra di avanzamento: nel pannello solo mentre c'e' un lavoro in corso", () => {
  const app = loadBundle();
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=11;QLIK_HOST={status:"ok",info:{engineFound:true,qlikCredential:true,sqlCredential:true,qlikExpiry:""}};`);
  assert.doesNotMatch(app.run("qlikPanelHtml()"), /qk-card/);
  app.run(`QLIK_UI.busy=true;qlikProgBegin("Consuntivo",true);`);
  const h = app.run("qlikPanelHtml()");
  assert.match(h, /id="qlikProgress"/);
  assert.match(h, /qk-card/);
  assert.match(h, /disabled/);                                  // i due bottoni restano disabilitati
  assert.match(h, /Avvio dell'estrattore e connessione a Qlik/); // prima del primo messaggio dell'estrattore
});

test("Fonti Dati: la vecchia tabella «Connettori Dati» non c'e' piu' (sostituita dal pannello Qlik)", () => {
  const app = loadBundle();
  for (const [prize, region] of [["mensile", "international"], ["mensile", "italia"], ["seasonal", "international"]]) {
    app.run(`PRIZE_MODE=${J(prize)};REGION=${J(region)};MODE="consuntivo";CFG_YEAR=2026;CFG_MONTH=11;`);
    app.run("rSources()");
    const html = String(app.elements.p4.innerHTML);
    assert.ok(html.length > 500, prize + "/" + region + ": pannello vuoto");
    assert.doesNotMatch(html, /Connettori Dati|toggleConn|connBody|data-load-id|conn-verify/, prize + "/" + region);
    assert.doesNotMatch(html, /Errore rendering Fonti Dati/, prize + "/" + region);
  }
  // le altre sezioni restano
  app.run(`PRIZE_MODE="mensile";REGION="international";rSources()`);
  assert.match(String(app.elements.p4.innerHTML), /Regole Attive/);
  assert.match(String(app.elements.p4.innerHTML), /Completezza/);
});

test("exe vecchio senza ponte Qlik (nessuna risposta a qlikInfo): l'app resta usabile, il pannello invita ad aggiornare; Italia non lo vede", () => {
  const app = loadBundle({ manualTimers: true });
  // host «vecchio»: esiste chrome.webview ma ignora i messaggi sconosciuti
  app.run(`window.chrome={webview:{postMessage:function(){},addEventListener:function(){}}};_hasWebMsg=true;PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=11;QLIK_HOST={status:"unknown",info:null};`);
  app.run("rSources()");
  assert.strictEqual(app.run("QLIK_HOST.status"), "probing");
  app.flushTimers();
  assert.strictEqual(app.run("QLIK_HOST.status"), "old");
  app.run("rSources()");
  const intl = String(app.elements.p4.innerHTML);
  assert.match(intl, /non supporta l'estrazione Qlik/);
  assert.doesNotMatch(intl, /qlikStart\(true\)/);                // nessun bottone che non puo' funzionare
  assert.match(intl, /Carica Excel Results/);                      // i caricamenti manuali ci sono tutti
  assert.match(intl, /Completezza/);
  // Italia: stesso comportamento dell'Internazionale (exe vecchio -> invito ad aggiornare, nessun errore)
  app.run(`QLIK_HOST={status:"unknown",info:null};REGION="italia";`);
  app.run("rSources()");
  assert.strictEqual(app.run("QLIK_HOST.status"), "probing");
  app.flushTimers();
  assert.strictEqual(app.run("QLIK_HOST.status"), "old");
  app.run("rSources()");
  assert.match(String(app.elements.p4.innerHTML), /non supporta l'estrazione Qlik/);
  // modalita' fuori perimetro (seasonal): nessuna interrogazione dell'exe, solo la nota
  app.run(`QLIK_HOST={status:"unknown",info:null};PRIZE_MODE="seasonal";`);
  app.run("rSources()");
  assert.strictEqual(app.run("QLIK_HOST.status"), "unknown");
  const it = String(app.elements.p4.innerHTML);
  assert.match(it, /solo per i <b>Premi mensili e FC\+VM \(Internazionale e Italia\)/);
  assert.match(it, /Carica Excel Results/);
  assert.doesNotMatch(it, /Errore rendering/);
  assert.deepStrictEqual(Array.from(app.errors), []);
});

test("Italia consuntivo mensile: BDG e SAS importati, vendite personali USA saltate (non servono), barra senza il passo USA", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="italia";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};D.c={};D.t={};D.usa={};
    E.length=0;ES_NEXT_STORE={"202611":{map:{"1104":5000}}};`);
  assert.strictEqual(app.run("qlikEligible()"), true);
  app.run(`QLIK_UI.busy=true;qlikProgBegin("Consuntivo",true);`);
  assert.deepStrictEqual(JSON.parse(app.run("JSON.stringify(QLIK_UI.plan.imp)")), ["BDG", "SAS Store"]);
  assert.strictEqual(JSON.parse(app.run("JSON.stringify(QLIK_UI.plan.ext)")).length, 4);   // l'estrattore legge comunque USA
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "Consuntivo", year: 2026, month: 12, runName: "R_IT", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", subscriptionMeasure: "week", warnings: [],
    datasets: { BDG: { rows: 3, csv: BDG_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, USA: { rows: 2, csv: USA_CSV } }
  });
  assert.strictEqual(res.e, null, String(res.e));
  assert.deepStrictEqual(Array.from(res.s.items, i => i.label.split(" ")[0]), ["BDG", "SAS"]);
  assert.strictEqual(app.run('D.c["1104"].es'), 5000);
  assert.strictEqual(app.run('D.c["1104"].sasv'), 31952.36);
  assert.strictEqual(app.run('Object.keys(D.usa).length'), 0);
  assert.ok(res.s.notes.some(n => /Vendite personali USA non importate/.test(n)));
  // Internazionale: il passo USA c'e' ancora
  app.run(`REGION="international";QLIK_UI.busy=true;qlikProgBegin("Consuntivo",true);`);
  assert.deepStrictEqual(JSON.parse(app.run("JSON.stringify(QLIK_UI.plan.imp)")), ["BDG", "SAS Store", "Vendite USA"]);
});

test("stato automatico (state.json): i timbri degli import e l'esubero congelato sopravvivono alla riapertura dell'app", () => {
  const A = loadBundle();
  A.run(`PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=11;
    E.length=0;E.push({m:"M1",c:"ROSSI",n:"MARIO",cu:"EUR",si:1104,ps:"NO",j:"SM"});D.t={"1104":{to:100}};D.c={"1104":{sc:90,es:5}};
    IMPORT_STAMPS={cons_bdg_results:{label:"Consuntivo negozi",file:"BDG NOVEMBRE 2026 (Qlik).xlsx",m:11,y:2026,fm:11,ts:"2026-12-07T15:00:00.000Z",q:{at:"2026-12-07T14:00:00+01:00",run:"RUN_X",rows:177,sub:true}}};
    ES_NEXT_STORE={"202611":{at:"2026-12-07T15:00:00Z",src:"Qlik RUN_X",map:{"1104":1234.5}}};autoSave();`);
  const saved = A.run('localStorage.getItem("boggi_state")');
  assert.ok(saved && saved.length > 100, "autoSave non ha scritto lo stato");
  // «riapertura»: app nuova con lo stato salvato
  const B = loadBundle({ storage: { boggi_state: saved } });
  assert.strictEqual(B.run('IMPORT_STAMPS.cons_bdg_results&&IMPORT_STAMPS.cons_bdg_results.q.run'), "RUN_X");
  assert.strictEqual(B.run('ES_NEXT_STORE["202611"].map["1104"]'), 1234.5);
  B.run(`CFG_YEAR=2026;CFG_MONTH=11;`);
  assert.match(B.run('qlikBadgeFor("Risultati BDG")'), /\u26a1/);
  assert.strictEqual(B.run('D.c["1104"].sc'), 90);
});

test("dataset senza righe (mese non ancora disponibile in Qlik): voce segnalata con chiarezza, niente «Foglio vuoto», avviso", async () => {
  const app = appWithRealXlsx();
  app.run(`PRIZE_MODE="fcvm";MODE="consuntivo";REGION="italia";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};FC_RESULTS={};FC_PREV_RESULTS={};FC_AREA_SAS={};FC_EMP={};`);
  const emptyRes = BOM + q(FC_DIMS.concat(["Gross Sales After Returns 2026", "Traffic Out 2026"])) + "\r\n";
  const emptySas = BOM + q(["store_id", "retail_year", "retail_month", "month_start_date", "month_end_date", "pct_accepted", "pct_speed", "acceptance_label", "speed_label", "recognised_pct", "store_sas_value_eur", "store_sas_value_lc", "recognised_value_eur", "recognised_value_lc"]) + "\r\n";
  const res = await applyAndWait(app, {
    ok: true, found: true, mode: "FcVmConsuntivo", year: 2026, month: 12, runName: "R_EMPTY", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", warnings: [],
    datasets: { FCVM_RESULTS: { rows: 0, csv: emptyRes }, SAS_STORE: { rows: 0, csv: emptySas }, SAS_FC: { rows: 0, csv: SASFC_CSV.split("\r\n")[0] + "\r\n" }, FCVM_PREV: { rows: 2, csv: FCPREV_CSV } }
  });
  assert.strictEqual(res.e, null, String(res.e));
  assert.deepStrictEqual(Array.from(res.s.items, i => i.ok), [false, false, false, true]);
  assert.ok(res.s.items.slice(0, 3).every(i => /nessun dato in Qlik/.test(i.detail) && i.msg === ""));
  assert.match(res.s.notes[0], /Qlik non ha ancora dati per Dicembre 2026/);
  assert.strictEqual(app.run("Object.keys(FC_RESULTS).length"), 0);      // nessun dato sporco
  assert.strictEqual(app.run('Object.keys(FC_PREV_RESULTS).length'), 2);  // la voce con dati si importa comunque
});

test("messaggi d'errore dell'estrattore: causa reale + suggerimento su cosa fare", () => {
  const app = loadBundle();
  const h = e => app.run(`qlikHint(${J(e)})`);
  assert.match(h("Estrazione non riuscita (exit 1): Credenziale QLIK non configurata. Aprire Configurazione credenziali."), /menu Start .* Credenziali/);
  assert.match(h("Estrazione non riuscita (exit 1): Impossibile effettuare la connessione al server remoto."), /rete aziendale o VPN .* chiave Qlik/);
  assert.match(h("Estrazione non riuscita (exit 1): BDG vuoto: verificare anno/mese e disponibilita dati."), /riprova a periodo chiuso/);
  assert.strictEqual(h("Estrazione interrotta o scaduta (10 minuti)."), "Estrazione interrotta o scaduta (10 minuti).");   // nessun suggerimento fuorviante
});

// ── File BDG «BDG <MESE> <ANNO>.xlsx» salvato nella cartella CONSUNTIVO del mese ─────────────────────────────
test("file BDG manuale: stesse colonne e formule del file preparato a mano (tot sales, delta, bdg/si/no, ESUBERO PER mese dopo)", () => {
  const app = appWithRealXlsx();
  const X = app.ctx.XLSX;
  const wb = app.run(`qlikBuildBdgManualFile(qlikParseCsv(${J(BDG_CSV)}),{"1104":5000},"NOVEMBRE","GENNAIO",true)`);
  const back = X.read(X.write(wb, { type: "base64", bookType: "xlsx" }), { type: "base64", cellFormula: true });
  const ws = back.Sheets[back.SheetNames[0]];
  const H = []; for (let c = 0; c < 21; c++) { const x = ws[X.utils.encode_cell({ r: 0, c })]; if (x) H.push(x.v); }
  assert.deepStrictEqual(H.slice(7, 12), ["Fcst Gross Sales After Returns in LC2026", "Gross Sales After Returns in LC 2026", "esubero novembre", "tot sales", "delta vs forecast"]);
  assert.deepStrictEqual(H.slice(-2), ["bdg/si/no", "ESUBERO PER GENNAIO"]);
  assert.strictEqual(H.length, 21);                                          // 20 colonne del file a mano + ESUBERO PER
  assert.strictEqual(ws.K2.f, "I2+J2");
  assert.strictEqual(ws.L2.f, "IFERROR((K2-H2)/H2,0)");
  assert.strictEqual(ws.T2.f, 'IF(K2>=H2,"si","no")');
  assert.strictEqual(ws.U2.f, "IF(I2>H2,I2-H2,0)");
  // valori in cache gia' calcolati (il file si legge anche senza ricalcolare)
  assert.strictEqual(ws.J2.v, 5000);
  assert.strictEqual(ws.K2.v, 312815.33523208537 + 5000);
  assert.strictEqual(ws.T2.v, "si");
  assert.strictEqual(ws.U2.v, 312815.33523208537 - 280457.94392523367);
  assert.strictEqual(ws.T3.v, "no");
  assert.strictEqual(ws.U3.v, 0);
  assert.strictEqual(ws.L4.v, 0);                                            // forecast assente: delta 0, nessuna divisione per zero
  // Subscription non attendibile (estrattore vecchio): colonna presente ma vuota, mai valori sbagliati
  const wb2 = app.run(`qlikBuildBdgManualFile(qlikParseCsv(${J(BDG_CSV)}),{},"NOVEMBRE","GENNAIO",false)`);
  const iSub = H.findIndex(x => /subscription/i.test(x));
  assert.ok(iSub > 0);
  assert.strictEqual(wb2.Sheets.Sheet1[X.utils.encode_cell({ r: 1, c: iSub })], undefined);
});

test("cartella radice del file BDG: accetta radice, cartella del mese o CONSUNTIVO", () => {
  const app = loadBundle();
  const n = p => app.run(`qlikBdgRootNormalize(${J(p)})`);
  const root = "C:\\Desktop\\INCENTIVI\\NUOVO PROGRAMMA INCENTIVI";
  assert.strictEqual(n(root), root);
  assert.strictEqual(n(root + "\\"), root);
  assert.strictEqual(n(root + "\\NOVEMBRE 2026"), root);
  assert.strictEqual(n(root + "\\NOVEMBRE 2026\\CONSUNTIVO"), root);
  assert.strictEqual(n(root + "\\Consuntivo"), root);
  assert.strictEqual(n(root + "\\ALTRO 2026"), root + "\\ALTRO 2026");      // non e' un mese
  assert.strictEqual(app.run(`qlikBdgFolder(${J(root)},2026,11)`), root + "\\NOVEMBRE 2026\\CONSUNTIVO");
});

function fakeHost(app, selected) {
  const reply = selected === null ? "folderCancelled" : "folderSelected:" + selected;
  app.run(`window.__sent=[];window.__ls=[];
    window.__emit=function(d){__ls.slice().forEach(function(f){f({data:d});});};
    window.chrome={webview:{
      addEventListener:function(t,f){__ls.push(f);},
      removeEventListener:function(t,f){__ls=__ls.filter(function(x){return x!==f;});},
      postMessage:function(m){__sent.push(m);
        if(m.type==="selectPdfFolder")setTimeout(function(){__emit(${J(reply)});},0);
        if(m.type==="saveFileBase64")setTimeout(function(){__emit("fileSaved:"+m.fileName);},0);}}};
    _hasWebMsg=true;`);
}
const BDG_PAYLOAD = {
  ok: true, found: true, mode: "Consuntivo", year: 2026, month: 12, runName: "RUN_TEST", runDir: "x", completedAt: "2026-12-08T09:00:00+01:00", subscriptionMeasure: "week", durationSeconds: 62, warnings: [],
  datasets: { BDG: { rows: 3, csv: BDG_CSV }, SAS_STORE: { rows: 2, csv: SAS_CSV }, USA: { rows: 2, csv: USA_CSV } }
};
const BDG_SETUP = `PRIZE_MODE="mensile";MODE="consuntivo";REGION="international";CFG_YEAR=2026;CFG_MONTH=12;IMPORT_STAMPS={};D.c={};D.t={};D.usa={};
  E.length=0;E.push({m:"2500022",c:"ROSSI",n:"MARIO",cu:"USD",si:3126,ps:"NO"});QLIK_BDG_ROOT="";
  ES_NEXT_STORE={"202611":{at:"2026-12-01T10:00:00Z",src:"test",map:{"1104":5000}}};`;

test("import consuntivo: il file BDG viene salvato in <mese>\\CONSUNTIVO; la cartella si chiede una volta sola e si ricorda", async () => {
  const app = appWithRealXlsx();
  const root = "C:\\Desktop\\INCENTIVI\\NUOVO PROGRAMMA INCENTIVI";
  app.run(BDG_SETUP);
  fakeHost(app, root + "\\NOVEMBRE 2026\\CONSUNTIVO");                       // l'utente sceglie per sbaglio la cartella del mese precedente
  let res = await applyAndWait(app, BDG_PAYLOAD);
  assert.strictEqual(res.e, null, String(res.e));
  assert.deepStrictEqual(Array.from(res.s.items, i => i.ok), [true, true, true]);
  let sent = JSON.parse(app.run("JSON.stringify(__sent)")).filter(m => /^(selectPdfFolder|saveFileBase64)$/.test(m.type));
  assert.deepStrictEqual(sent.map(m => m.type), ["selectPdfFolder", "saveFileBase64"]);
  assert.strictEqual(sent[1].folderPath, root + "\\DICEMBRE 2026\\CONSUNTIVO");
  assert.strictEqual(sent[1].fileName, "BDG DICEMBRE 2026.xlsx");
  assert.strictEqual(app.run("QLIK_BDG_ROOT"), root);
  assert.ok(res.s.notes.some(n => /File «BDG DICEMBRE 2026\.xlsx» salvato in .*DICEMBRE 2026\\CONSUNTIVO/.test(n)), J(res.s.notes));
  // il file spedito si legge e contiene l'esubero del mese precedente
  const X = app.ctx.XLSX;
  const wb = X.read(sent[1].fileBase64, { type: "base64", cellFormula: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  assert.strictEqual(ws.J2.v, 5000);
  assert.strictEqual(ws.K2.f, "I2+J2");
  assert.strictEqual(ws.U1.v, "ESUBERO PER GENNAIO");
  // seconda importazione: nessuna domanda, stessa cartella
  app.run("__sent.length=0;IMPORT_STAMPS={};D.c={};D.t={};D.usa={};");
  res = await applyAndWait(app, BDG_PAYLOAD);
  sent = JSON.parse(app.run("JSON.stringify(__sent)")).filter(m => /^(selectPdfFolder|saveFileBase64)$/.test(m.type));
  assert.deepStrictEqual(sent.map(m => m.type), ["saveFileBase64"]);
});

test("file BDG: scelta della cartella annullata -> import riuscito comunque, nota che dice cosa fare; Italia e browser non salvano", async () => {
  const app = appWithRealXlsx();
  app.run(BDG_SETUP);
  fakeHost(app, null);                                                       // il selettore viene annullato
  let res = await applyAndWait(app, BDG_PAYLOAD);
  assert.strictEqual(res.e, null, String(res.e));
  assert.deepStrictEqual(Array.from(res.s.items, i => i.ok), [true, true, true]);
  assert.deepStrictEqual(JSON.parse(app.run("JSON.stringify(__sent.map(function(m){return m.type;}))")).filter(x => /^(selectPdfFolder|saveFileBase64)$/.test(x)), ["selectPdfFolder"]);
  assert.ok(res.s.notes.some(n => /non salvato .*alla prossima importazione/.test(n)), J(res.s.notes));
  assert.strictEqual(app.run("QLIK_BDG_ROOT"), "");
  // Italia: nessun salvataggio (le cartelle sono quelle dell'Internazionale)
  app.run(BDG_SETUP + `REGION="italia";QLIK_BDG_ROOT="C:\\\\X";__sent.length=0;`);
  res = await applyAndWait(app, BDG_PAYLOAD);
  assert.strictEqual(app.run("__sent.filter(function(m){return m.type==='selectPdfFolder'||m.type==='saveFileBase64';}).length"), 0);
  // browser (nessun ponte): nessun salvataggio e nessun errore
  const app2 = appWithRealXlsx();
  app2.run(BDG_SETUP);
  res = await applyAndWait(app2, BDG_PAYLOAD);
  assert.strictEqual(res.e, null, String(res.e));
  assert.ok(!res.s.notes.some(n => /BDG DICEMBRE 2026\.xlsx/.test(n)));
});
