// Test sul BUNDLE COMPILATO: import anagrafica Workday per l'ITALIA (export "Worker Job Details", società BBB SPA,
// con codice fiscale). Dati inventati (nessun dato reale).
//
// Esecuzione:  node build/build.js && node --test test/

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const { loadBundle } = require("../build/bundle-harness");

const HDR = ["Employee ID", "Codice Fiscale", "Worker", "First Name", "Last Name", "Primary Job Title", "Company", "Cost Center - ID",
  "Cost Center - Name", "Time Type", "FTE", "Hire Date", "Termination Date - All", "Emails", "Prorated Monthly Salary", "Currency",
  "Frequency", "Budget Amount", "Budget Currency", "Budget Frequency"];
const CF = "RSSMRA80A01H501U";
const row = (id, last, first, job, cc, o = {}) => [id, o.cf === undefined ? CF : o.cf, first + " " + last, first, last, job,
  o.company || "BBB SPA", cc, o.ccName || "MILANO - STORE", o.tt || "Full time", o.fte == null ? 1 : o.fte, o.hire || "2020-01-10",
  o.term || null, first.toLowerCase() + "@example.com (" + first + ")\n\naltra@example.com",
  o.sal === undefined ? 2000 : o.sal, "EUR", "Monthly", o.bdg === undefined ? 300 : o.bdg, "EUR", "Monthly"];

// brokenRef: dopo la lettura l'area dati risulta "A1" con le celle presenti, come negli export Workday reali (dimension errata).
function importa(aoa, region = "italia", brokenRef = true) {
  const app = loadBundle({ manualTimers: true });
  const dir = path.join(__dirname, "..", "src", "vendor-xlsx");
  app.run(fs.readFileSync(path.join(dir, fs.readdirSync(dir).filter(f => /^010_/.test(f))[0]), "utf8"));
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";CFG_YEAR=2026;CFG_MONTH=11;REGION=${JSON.stringify(region)};
    var ws=XLSX.utils.aoa_to_sheet(${JSON.stringify(aoa)});
    var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Worker Job Details");
    var __buf=XLSX.write(wb,{type:"array",bookType:"xlsx"});
    ${brokenRef ? 'var __rd=XLSX.read;XLSX.read=function(){var w=__rd.apply(XLSX,arguments);w.SheetNames.forEach(function(n){w.Sheets[n]["!ref"]="A1"});return w};' : ""}`);
  app.nextFileText = app.run("__buf");
  app.run("loadAnagraficaExcel({name:'anagrafica.xlsx'})");
  app.flushTimers();
  return {
    app,
    imp: JSON.parse(app.run("JSON.stringify(window._pendingImport||[])")),
    err: JSON.parse(app.run("JSON.stringify(window._pendingErrors||[])")),
  };
}

const BANNER = ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "Salary Plan Assignments"];

test("Workday Italia: area dati 'A1', matricole A/CW/6 cifre, CF, SM/VSM/SSA, ruoli non di negozio esclusi", () => {
  const { app, imp, err } = importa([BANNER, HDR,
    row("A0000019", "Rossi", "Anna", "SM", "1034"),
    row("A0000020", "Bianchi", "Luca", "ASM", "1035"),
    row("100119", "Verdi", "Gina", "SA", "3017", { cf: "VRDGNI95B28A479K" }),
    row("CW00012", "Neri", "Pia", "SSA", "1014"),
    row("A0000031", "Gialli", "Max", "WAREHOUSE WORKER", "Maga"),     // ruolo non di negozio
    row("A0000032", "Blu", "Eva", "SSA", "A.P."),                     // centro di costo non numerico (aspettativa)
    row("A0000033", "Viola", "Ugo", "SA", "9100"),                    // > 6500
  ]);
  assert.deepStrictEqual(app.alerts, []);
  assert.deepStrictEqual(imp.map(e => [e.m, e.si, e.j, e.en, e.cu]), [
    ["A0000019", 1034, "SM", 210, "EUR"], ["A0000020", 1035, "VSM", 210, "EUR"],
    ["100119", 3017, "SA", 210, "EUR"], ["CW00012", 1014, "SSA", 210, "EUR"]]);
  assert.strictEqual(imp[0].rl, 2000);
  assert.strictEqual(imp[0].ib, 300);
  assert.strictEqual(imp[0].cf, CF);
  assert.strictEqual(imp[2].cf, "VRDGNI95B28A479K");
  assert.strictEqual(imp[0].mp, "anna@example.com");       // primo indirizzo
  assert.strictEqual(imp[0].s, "1034 MILANO - STORE");
  assert.strictEqual(err.length, 3);
});

test("Workday Italia: DEPUTY SM = SM e DEPUTY ASM = VSM (ruolo acquisito)", () => {
  const { imp } = importa([BANNER, HDR,
    row("A0000041", "Uno", "Dep", "DEPUTY SM", "1046"),
    row("A0000042", "Due", "Dep", "DEPUTY ASM", "1014"),
  ]);
  assert.deepStrictEqual(imp.map(e => [e.m, e.j, e.f]), [["A0000041", "SM", "SM"], ["A0000042", "VSM", "VSM"]]);
});

test("Workday Italia: part-time da FTE, cessati/assunti dopo il limite esclusi, senza BDG ma con stipendio importato", () => {
  const { imp, err } = importa([BANNER, HDR,
    row("A0000051", "Pt", "Anna", "SA", "1034", { fte: 0.6, tt: "Part time" }),
    row("A0000052", "Cess", "Luca", "SA", "1034", { term: "2026-10-31" }),
    row("A0000053", "Futuro", "Gina", "SA", "1034", { hire: "2026-12-20" }),
    row("A0000054", "NoBdg", "Pia", "SA", "1034", { bdg: null }),
    row("A0000055", "Vuoto", "Ugo", "SA", "1034", { bdg: null, sal: null }),
  ]);
  assert.deepStrictEqual(imp.map(e => e.m), ["A0000051", "A0000054"]);
  assert.strictEqual(imp[0].po, 60);
  assert.strictEqual(imp[1].ib, 0);
  assert.strictEqual(err.length, 3);
});

test("Workday Italia: area dati corretta (non 'A1') continua a funzionare", () => {
  const { imp } = importa([BANNER, HDR, row("A0000019", "Rossi", "Anna", "SM", "1034")], "italia", false);
  assert.strictEqual(imp.length, 1);
});

test("Workday: lo stesso file caricato nell'area Internazionale non importa le persone BBB SPA", () => {
  const { imp, err } = importa([BANNER, HDR, row("6000019", "Rossi", "Anna", "SM", "1034")], "international");
  assert.strictEqual(imp.length, 0);
  assert.match(err[0].reason, /italiana/);
});
