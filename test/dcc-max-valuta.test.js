// Tetto DCC per valuta: EUR/GBP/CHF = PARAMS.dccMax (100) tale e quale; le altre valute
// (SEK, DKK, HUF, HKD, SGD...) = controvalore di dccMax euro arrotondato a 2 cifre significative.
// Esecuzione:  node build/build.js && node --test test/dcc-max-valuta.test.js
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { loadBundle } = require("../build/bundle-harness");

test("dccMaxFor: EUR, GBP e CHF restano 100", () => {
  const app = loadBundle();
  for (const cu of ["EUR", "GBP", "CHF"]) {
    assert.strictEqual(app.run(`dccMaxFor({cu:"${cu}"})`), 100, cu);
  }
  assert.strictEqual(app.run("dccMaxFor({})"), 100);
  assert.strictEqual(app.run("dccMaxFor(null)"), 100);
});

test("dccMaxFor: altre valute = controvalore di 100 EUR arrotondato", () => {
  const app = loadBundle();
  const atteso = { SEK: 1100, DKK: 770, HUF: 40000, HKD: 850, SGD: 150 };
  for (const [cu, v] of Object.entries(atteso)) {
    assert.strictEqual(app.run(`dccMaxFor({cu:"${cu}"})`), v, cu);
  }
});

test("dccMaxFor: segue dccMax e il cambio di ENTE_CU; valuta sconosciuta = dccMax", () => {
  const app = loadBundle();
  assert.strictEqual(app.run(`PARAMS.dccMax=200;dccMaxFor({cu:"DKK"})`), 1500); // 200/0,13 = 1538 -> 1500
  assert.strictEqual(app.run(`PARAMS.dccMax=100;ENTE_CU["240"].ex=0.1;dccMaxFor({cu:"DKK"})`), 1000);
  assert.strictEqual(app.run(`dccMaxFor({cu:"XYZ"})`), 100);
});

test("premio DCC: il tetto e` quello della valuta (consuntivo e preventivo)", () => {
  const app = loadBundle();
  app.run(`PRIZE_MODE="mensile";REGION="italia";STORE_FLAGS={};initStoreFlags();
    D.t={"9001":{to:100000},"9002":{to:100000},"9003":{to:100000}};
    D.c={"9001":{sc:100000,dv:1000000},"9002":{sc:100000,dv:10000000},"9003":{sc:100000,dv:1000000}};
    MODE="consuntivo";CFG_YEAR=2026;CFG_MONTH=11;`);
  const val = (cu) => app.run(`getVal({si:"${cu === "SEK" ? 9001 : cu === "GBP" ? 9002 : 9003}",m:"x",cu:"${cu}",ib:0,j:"Store Manager"},"rdc")`);
  // 0,2% di 1.000.000 = 2.000 -> tetto
  assert.strictEqual(val("SEK"), 1100);
  assert.strictEqual(val("GBP"), 100);
  assert.strictEqual(val("EUR"), 100);
  app.run(`MODE="preventivo"`);
  assert.strictEqual(val("SEK"), 1100);
  assert.strictEqual(val("GBP"), 100);
});
