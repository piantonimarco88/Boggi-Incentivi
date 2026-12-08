// Incentive Monitor: vive in fondo a Calcolo Premi (ex tab Analisi), in tutti e tre i tipi di premio.
// Esecuzione:  node build/build.js && node --test test/

"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { loadBundle } = require("../build/bundle-harness");

const SNAP = '{id:"s1",type:"mensile",year:2026,month:11,label:"Mensile 11/2026",created_at:"2026-12-01T10:00:00Z",employees:[{rb_eur:100}]}';

function app_(prizeMode) {
  const a = loadBundle({ confirm: true });
  a.run('MODE="consuntivo";CFG_YEAR=2026;CFG_MONTH=11;MONITOR_SNAPS=[' + SNAP + '];');
  if (prizeMode) a.run('PRIZE_MODE="' + prizeMode + '";');
  return a;
}

test("Calcolo Premi mensile: l'Incentive Monitor e' in fondo, con gli snapshot salvati", () => {
  const a = app_();
  a.run("rC();");
  const h = a.run('document.getElementById("p0").innerHTML');
  assert.ok(/id="monDetails"/.test(h), "sezione presente");
  assert.ok(/Mensile 11\/2026/.test(h), "snapshot elencato");
  assert.ok(/\(1 snapshot salvati\)/.test(h));
  assert.deepStrictEqual(a.errors, []);
});

test("Analisi, Storico, Confronto e Simulatore non esistono piu' (passati a statistiche.html): 7 tab, nessun pannello orfano", () => {
  const a = app_();
  const labels = a.run("TD.map(function(t){return t.l}).join('|')");
  assert.strictEqual(a.run("TD.length"), 7);
  assert.ok(!/Analisi|Storico|Confronto|Simulatore/.test(labels), labels);
  for (const f of ["rA", "rAFcvm", "rASeasonal", "rStorico", "rConfronto", "rSimulatore"])
    assert.strictEqual(a.run('typeof ' + f), "undefined", f);
  // l'app continua a produrre gli snapshot che statistiche.html legge
  assert.strictEqual(a.run('typeof buildSnapshotForHistory'), "function");
  // (il DOM del bundle di test risponde a qualsiasi id: i pannelli si controllano nel sorgente HTML)
  const html = require("fs").readFileSync(require("path").join(__dirname, "..", "src", "_monolith", "app.html"), "utf8");
  for (const id of ["p2", "p8", "p9", "p10"]) assert.ok(!html.includes('id="' + id + '"'), "pannello " + id + " ancora presente");
  // nessun doppione di .mon-snap-cb: il Monitor e' solo in Calcolo Premi
  a.run("rC();");
  assert.strictEqual((a.run('document.getElementById("p0").innerHTML').match(/id="monDetails"/g) || []).length, 1);
});

test("FC+VM e Seasonal: il Monitor compare anche li' (anche senza dati caricati)", () => {
  for (const pm of ["fcvm", "seasonal"]) {
    const a = app_(pm);
    a.run("rC();");
    const h = a.run('document.getElementById("p0").innerHTML');
    assert.ok(/id="monDetails"/.test(h), pm);
    assert.deepStrictEqual(a.errors, [], pm);
  }
});

test("elimina snapshot: sparisce dall'elenco e Calcolo Premi si ridisegna", () => {
  const a = app_();
  a.run("rC();");
  a.run('deleteMonitorSnap("s1");');
  assert.strictEqual(a.run("MONITOR_SNAPS.length"), 0);
  const h = a.run('document.getElementById("p0").innerHTML');
  assert.ok(/\(0 snapshot salvati\)/.test(h));
  assert.ok(!/Mensile 11\/2026/.test(h));
  assert.deepStrictEqual(a.errors, []);
});

test("lo stato aperto/chiuso della sezione sopravvive al ridisegno di Calcolo Premi", () => {
  const a = app_();
  a.run("rC();");
  assert.ok(!/id="monDetails"[^>]*\sopen/.test(a.run('document.getElementById("p0").innerHTML')));
  a.run("_monOpen=true;rC();");
  assert.ok(/id="monDetails"[^>]*\sopen/.test(a.run('document.getElementById("p0").innerHTML')));
});
