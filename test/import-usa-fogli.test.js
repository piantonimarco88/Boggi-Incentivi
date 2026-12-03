// Import anagrafica USA: file con piu' fogli (un foglio per mese, stesso formato).
// Dati inventati; usa la vera libreria XLSX del bundle per costruire il file.
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { loadBundle } = require("../build/bundle-harness");

const HDR = ["Store Code ", "Store Description", "FIRST NAME", "LAST NAME", "ROLE", "HOURS", "STORE SALES TARGET (USD)", "STORE SALES ACTUAL (USD)", "PERSONAL SALES (USD)", "COMMISSION RATE (%)", "TYPE", "40/60", "BONUS- STORE TARGET", "QUARTERLY", "COMMISSION MULTIPLIER (%)", "COMMISSION EARNED (USD)", "EMAIL"];
const r = (si, desc, first, last, role) => [si, desc, first, last, role, 40, null, null, null, 0.02, "Personal Sales", "NO", 0, null, null, null, first.toLowerCase() + "@example.com"];

function importa(sheets, month) {
  const app = loadBundle({ manualTimers: true });
  const dir = path.join(__dirname, "..", "src", "vendor-xlsx");
  app.run(fs.readFileSync(path.join(dir, fs.readdirSync(dir).filter(f => /^010_/.test(f))[0]), "utf8"));
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";CFG_YEAR=2026;CFG_MONTH=${month};REGION="international";
    var wb=XLSX.utils.book_new();
    ${sheets.map(([n, rows]) => `XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(${JSON.stringify([HDR, ...rows])}),${JSON.stringify(n)});`).join("\n")}
    var __buf=XLSX.write(wb,{type:"array",bookType:"xlsx"});`);
  app.nextFileText = app.run("__buf");
  app.run("loadAnagraficaUSA({name:'USA_Commissions_MASTER.xlsx'})");
  app.flushTimers();
  return JSON.parse(app.run("JSON.stringify((window._pendingImportUSA||[]).map(function(e){return e.si+':'+e.n+':'+e.f}))"));
}

const SHEETS = [
  ["USA Commissions", [r("1321", "NEW YORK SOHO", "HAZEL", "SHEM", "VSM")]],                    // vecchio
  ["USA Commissions_October26", [r("1321", "NEW YORK SOHO", "HAZEL", "SHEM", "VSM")]],
  ["USA Commissions_November", [r("3129", "BELMONT PARK VILLAGE FACTORY", "SHEM", "HAZEL", "SM")]],
];

test("anagrafica USA: a parita' di formato si importa il foglio del mese in corso, non il primo", () => {
  assert.deepStrictEqual(importa(SHEETS, 11), ["3129:SHEM:SM"]);
});

test("anagrafica USA: senza foglio del mese in corso vale quello del mese precedente (preventivo di dicembre -> novembre)", () => {
  assert.deepStrictEqual(importa(SHEETS, 12), ["3129:SHEM:SM"]);
});

test("anagrafica USA: se nessun foglio ha il mese nel nome vale l'ultimo", () => {
  const s = [["Foglio A", [r("1321", "X", "UNO", "A", "SM")]], ["Foglio B", [r("3129", "Y", "DUE", "B", "SM")]]];
  assert.deepStrictEqual(importa(s, 5), ["3129:DUE:SM"]);
});

test("anagrafica USA: con un solo foglio nessun cambiamento", () => {
  assert.deepStrictEqual(importa([["Sheet1", [r("1321", "X", "UNO", "A", "SM")]]], 11), ["1321:UNO:SM"]);
});

test("anagrafica USA: percentuale scritta come testo («0.30%») vale 0.003, non 0.3", () => {
  const app = loadBundle();
  const p = v => app.run(`_usaPct(${JSON.stringify(v)})`);
  assert.strictEqual(p("0.30%"), 0.003);
  assert.strictEqual(p("1,5%"), 0.015);
  assert.strictEqual(p(0.0035), 0.0035);
  assert.strictEqual(p("0.02"), 0.02);
  assert.strictEqual(p(null), 0);
  assert.strictEqual(p("abc"), 0);
});
