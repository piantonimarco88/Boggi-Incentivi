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

test("vendite personali USA: un dipendente in piu' righe (New York + Florida) ha le vendite SOMMATE, non l'ultima riga", () => {
  const app = loadBundle({ manualTimers: true });
  const dir = path.join(__dirname, "..", "src", "vendor-xlsx");
  app.run(fs.readFileSync(path.join(dir, fs.readdirSync(dir).filter(f => /^010_/.test(f))[0]), "utf8"));
  const aoa = [
    ["Country Id", "Country Description", "Field Coach", "Employee Last Name", "Employee First Name", "Employee ID", "Gross Sales After Returns in LC 2026"],
    [244, "Boggi USA New York", "X", "BARTOW", "KYRA", "2500022", 37517.49],
    [244, "Boggi USA New York", "X", "DUPUY", "GUY", "2500009", 44380.75],
    [246, "Boggi USA Florida", "X", "BARTOW", "KYRA", "2500022", -318.87],
  ];
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";CFG_YEAR=2026;CFG_MONTH=11;REGION="international";
    E=[{m:"US1323_BARTOW_KYRA",c:"BARTOW",n:"KYRA",si:1323,cu:"USD"},{m:"US1322_DUPUY_GUY",c:"DUPUY",n:"GUY",si:1322,cu:"USD"}];
    D.usa={"US1323_BARTOW_KYRA":{cm:0.012,ps:-318.87},"US1322_DUPUY_GUY":{cm:0.02,ps:0}};
    var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(${JSON.stringify(aoa)}),"Sheet1");
    var __buf=XLSX.write(wb,{type:"array",bookType:"xlsx"});window.alert=function(m){window.__msg=m};`);
  app.nextFileText = app.run("__buf");
  app.run("loadResultsExcel({name:'VENDITE PERSONALI USA.xlsx'})");
  app.flushTimers();
  assert.strictEqual(app.run(`D.usa["US1323_BARTOW_KYRA"].ps`), 37198.62);   // 37517.49 - 318.87
  assert.strictEqual(app.run(`D.usa["US1322_DUPUY_GUY"].ps`), 44380.75);
  // reimportare lo stesso file non raddoppia: ogni import riparte dal valore del file
  app.nextFileText = app.run("__buf");
  app.run("loadResultsExcel({name:'VENDITE PERSONALI USA.xlsx'})");
  app.flushTimers();
  assert.strictEqual(app.run(`D.usa["US1323_BARTOW_KYRA"].ps`), 37198.62);
});

test("vendite personali USA: nome e cognome uniti (cognome spezzato/troncato) abbinano se l'abbinamento e' unico", () => {
  const app = loadBundle({ manualTimers: true });
  const dir = path.join(__dirname, "..", "src", "vendor-xlsx");
  app.run(fs.readFileSync(path.join(dir, fs.readdirSync(dir).filter(f => /^010_/.test(f))[0]), "utf8"));
  const m = (a, b) => app.run(`_usaTokensMatch(_usaNameTokens(${JSON.stringify(a[0])},${JSON.stringify(a[1])}),_usaNameTokens(${JSON.stringify(b[0])},${JSON.stringify(b[1])}))`);
  assert.strictEqual(m(["SMITH", "ALISON CHRISTOVIC"], ["Christovich-Smith", "Alison"]), true);   // troncato + cognome composto
  assert.strictEqual(m(["BASIT", "JAMEEL"], ["ABDOUL BASIT", "JAMEEL"]), true);                  // cognome spezzato
  assert.strictEqual(m(["SMITH", ""], ["Christovich-Smith", "Alison"]), false);                  // solo cognome: non basta
  assert.strictEqual(m(["SERRANO", "HERIBERTO"], ["EDDIE", "SERRANO"]), false);                  // senza alias non combaciano
  const aoa = [
    ["Country Id", "Country Description", "Field Coach", "Employee Last Name", "Employee First Name", "Employee ID", "Gross Sales After Returns in LC 2026"],
    [244, "NY", "X", "SMITH", "ALISON CHRISTOVIC", "100189", 37812.8],
    [244, "NY", "X", "SERRANO", "HERIBERTO", "2500069", 2454.07],
    [245, "ECOMM", "X", "HEAKYUNG CHAI", "ANNE", "72082966", 9843.79],
    [245, "ECOMM", "X", "OMARJE", "DAVID", "72126096", 21261.0],
  ];
  app.run(`PRIZE_MODE="mensile";MODE="consuntivo";CFG_YEAR=2026;CFG_MONTH=11;REGION="international";
    E=[{m:"US1323_Christ_Alis",c:"Christovich-Smith",n:"Alison",si:1323,cu:"USD"},{m:"US1321_EDDIE_SERR",c:"EDDIE",n:"SERRANO",si:1321,cu:"USD"},{m:"US1334_HATCHE_ANNE",c:"HATCHEAKUNG",n:"ANNE",si:1334,cu:"USD"}];
    D.usa={"US1323_Christ_Alis":{cm:0.02,ps:0},"US1321_EDDIE_SERR":{cm:0.01,ps:0},"US1334_HATCHE_ANNE":{cm:0.01,ps:0}};
    var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(${JSON.stringify(aoa)}),"Sheet1");
    var __buf=XLSX.write(wb,{type:"array",bookType:"xlsx"});window.alert=function(x){window.__msg=x};`);
  app.nextFileText = app.run("__buf");
  app.run("loadResultsExcel({name:'v.xlsx'})");
  app.flushTimers();
  assert.strictEqual(app.run(`D.usa["US1323_Christ_Alis"].ps`), 37812.8);
  // nomi confermati a mano (soprannome / refuso): abbinati e segnalati
  assert.strictEqual(app.run(`D.usa["US1321_EDDIE_SERR"].ps`), 2454.07);   // SERRANO HERIBERTO = EDDIE SERRANO
  assert.strictEqual(app.run(`D.usa["US1334_HATCHE_ANNE"].ps`), 9843.79);  // HEAKYUNG CHAI ANNE = HATCHEAKUNG ANNE
  const msg = app.run("window.__msg");
  assert.match(msg, /abbinate unendo nome e cognome/);
  assert.match(msg, /nome confermato/);
  assert.match(msg, /OMARJE DAVID/);                                       // non in anagrafica: resta non abbinato
});
