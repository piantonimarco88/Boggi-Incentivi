
// ═══════════════════════════════════════════════════════════════════════
// ARCHIVIO RISERVE SAS — «Chiudi mese» e caricamento automatico nel consuntivo del mese dopo
// ═══════════════════════════════════════════════════════════════════════
// La riserva SAS in uscita (reserveOut) la calcola l'app: a fine consuntivo «Chiudi mese» la congela in un archivio
// (stato automatico di questo PC, come l'esubero in ES_NEXT_STORE) e ne scrive una copia JSON nella cartella CONSUNTIVO
// del mese. Nel consuntivo del mese successivo «Scarica da Qlik» / «Importa ultima estrazione» la ricarica da sola
// al posto della colonna «riserva sas» dell'Excel. Il preventivo non la cerca mai.
//   - ITA e INT stanno su PC diversi: l'archivio e' locale e la chiave contiene il perimetro (REGION).
//   - kind "neg" = premi mensili negozio (D.c[sid].sasr); kind "fcvm" = FC+VM (FC_AREA_SAS[matr].sasr_eur + negozi BDG extra).
//   - «Chiudi mese» sovrascrive sempre (la versione precedente va in storico_riserve\); l'app avvisa se il mese dopo
//     e' stato calcolato con una riserva poi cambiata, e se i dati sono stati modificati dopo la chiusura.
// SAS_RES = {e:{chiave:{...riserve}}, u:{chiaveMeseCorrente:{at}}}   chiave = REGION|kind|AAAAMM
var SAS_RES=(function(){var s=window._autoState&&window._autoState.sas_res;return (s&&typeof s==="object"&&s.e&&s.u)?s:{e:{},u:{}};})();
var SAS_RES_FORMAT="boggi-riserve-sas";

function sasResKind(){return PRIZE_MODE==="fcvm"?"fcvm":"neg";}
function sasResKindLabel(k){return k==="fcvm"?"FC+VM":"negozi";}
function sasResKey(y,m,kind){return String(REGION)+"|"+(kind||sasResKind())+"|"+qlikKey(y,m);}
function sasResFileName(y,m,kind,ver){return "riserve_sas_"+REGION+"_"+kind+"_"+y+"-"+(m<10?"0":"")+m+(ver?".v"+ver:"")+".json";}
function sasResR2(x){return Math.round((x||0)*100)/100;}
function sasResMonthLbl(y,m){var n=QLIK_MN[m]||"";return n.charAt(0)+n.slice(1).toLowerCase()+" "+y;}
function sasResFmtEur(x){return "€ "+Math.round(x||0).toLocaleString("it-IT");}
// La riserva si cerca solo se il mese configurato e' un consuntivo con la policy SAS attiva e il mese prima la prevedeva
function sasResEligible(){return MODE==="consuntivo"&&(PRIZE_MODE==="mensile"||PRIZE_MODE==="fcvm")&&sasNewActive();}
// Unione con un archivio proveniente da una sessione salvata: per ogni mese vince la chiusura piu' recente
function sasResMerge(o){
  if(!o||!o.e||!o.u)return;
  Object.keys(o.e).forEach(function(k){var a=SAS_RES.e[k],b=o.e[k];if(!a||Date.parse(b.at)>Date.parse(a.at))SAS_RES.e[k]=b;});
  Object.keys(o.u).forEach(function(k){if(!SAS_RES.u[k])SAS_RES.u[k]=o.u[k];});
}
function sasResPrevExpected(){
  var p=qlikPrevPeriod(CFG_YEAR,CFG_MONTH);
  return (p.y>SAS_NEW_START_YEAR)||(p.y===SAS_NEW_START_YEAR&&p.m>=SAS_NEW_START_MONTH);
}
function sasResTotals(en){
  var t=0,n=0;["stores","areas","fcStores"].forEach(function(k){Object.keys(en[k]||{}).forEach(function(id){t+=en[k][id];n++;});});
  return {tot:sasResR2(t),n:n};
}

// Riserva in uscita di questo mese, ricalcolata dai motori dell'app (stesse funzioni dei tab: coerenza agente↔tab)
function sasResCollect(kind){
  var out={stores:{},areas:{},fcStores:{}};
  if(kind==="neg"){
    Object.keys(D.c||{}).forEach(function(sid){
      var i=storeSasInfo(sid);
      if(i.active&&i.reserveOut>0.005)out.stores[sid]=sasResR2(i.reserveOut);
    });
  }else{
    Object.keys(FC_EMP||{}).forEach(function(matr){
      var r=calcFcVmPremio(matr);if(!r)return;
      if((r.totSasReserveOut||0)>0.005)out.areas[matr]=sasResR2(r.totSasReserveOut);
      (r.bdgDetail||[]).forEach(function(b){if((b.sasResOut||0)>0.005)out.fcStores[String(b.sid)]=sasResR2(b.sasResOut);});
    });
  }
  return out;
}
// Confronto tra due archivi dello stesso mese: righe cambiate e variazione totale
function sasResDiff(oldE,newE){
  var ch=0,ids={};
  ["stores","areas","fcStores"].forEach(function(k){
    var a=oldE[k]||{},b=newE[k]||{};
    Object.keys(a).concat(Object.keys(b)).forEach(function(id){
      var key=k+":"+id;if(ids[key])return;ids[key]=1;
      if(Math.abs((a[id]||0)-(b[id]||0))>0.005)ch++;
    });
  });
  return {changed:ch,delta:sasResR2(sasResTotals(newE).tot-sasResTotals(oldE).tot)};
}
function sasResEntryJson(en){
  return JSON.stringify({formato:SAS_RES_FORMAT,v:1,region:en.region,kind:en.kind,year:en.year,month:en.month,version:en.version,savedAt:en.at,
    totale:sasResTotals(en).tot,stores:en.stores||{},areas:en.areas||{},fcStores:en.fcStores||{}},null,1);
}

// ── scrittura della copia JSON nella cartella CONSUNTIVO (ponte C# «saveFileBase64», nessuna modifica all'exe) ──
function sasResSaveText(folder,name,text){
  return new Promise(function(resolve){
    var fin=false,t,b64;
    try{b64=btoa(unescape(encodeURIComponent(text)));}catch(e){resolve("⚠ File «"+name+"» non salvato: "+((e&&e.message)||e));return;}
    var h=function(ev){var d=ev.data;if(typeof d!=="string")return;
      if(d==="fileSaved:"+name)end("");
      else if(d==="fileSaveError:"+name)end("⚠ File «"+name+"» NON salvato: impossibile scrivere in "+folder+".");};
    function end(msg){if(fin)return;fin=true;clearTimeout(t);try{chrome.webview.removeEventListener("message",h);}catch(e){}resolve(msg);}
    try{
      chrome.webview.addEventListener("message",h);
      t=setTimeout(function(){end("⚠ File «"+name+"» non confermato dal programma: controllare la cartella "+folder+".");},20000);
      chrome.webview.postMessage({type:"saveFileBase64",folderPath:folder,fileName:name,fileBase64:b64});
    }catch(e){end("⚠ File «"+name+"» non salvato: "+((e&&e.message)||e));}
  });
}
// Cartella radice dei mesi (la stessa del file BDG): chiesta una volta sola. Mai bloccante.
function sasResEnsureRoot(){
  return new Promise(function(resolve){
    if(!qlikHasHost()){resolve("");return;}
    if(QLIK_BDG_ROOT){resolve(QLIK_BDG_ROOT);return;}
    if(!confirm("Salvo anche una copia del file delle riserve SAS nella cartella CONSUNTIVO del mese (serve come backup e per caricarle su un altro PC).\n\nScegli la cartella che contiene le cartelle dei mesi (es. «NUOVO PROGRAMMA INCENTIVI»). Il selettore si intitola «cartella con i PDF», ma è lo stesso.\n\nOK = scegli la cartella · Annulla = nessuna copia su file (le riserve restano comunque nell'archivio dell'app)")){resolve("");return;}
    qlikBdgPickRoot(function(root){if(root){QLIK_BDG_ROOT=root;try{autoSave();}catch(e){}}resolve(root||"");});
  });
}
function sasResMirror(en,oldEn){
  return sasResEnsureRoot().then(function(root){
    if(!root)return "Copia su file non salvata (nessuna cartella): le riserve sono nell'archivio dell'app.";
    var folder=qlikBdgFolder(root,en.year,en.month),notes=[],p=Promise.resolve();
    if(oldEn)p=p.then(function(){return sasResSaveText(folder+"\\storico_riserve",sasResFileName(en.year,en.month,en.kind,oldEn.version),sasResEntryJson(oldEn));}).then(function(m){if(m)notes.push(m);});
    return p.then(function(){return sasResSaveText(folder,sasResFileName(en.year,en.month,en.kind),sasResEntryJson(en));}).then(function(m){
      if(m)notes.push(m);
      return notes.length?notes.join(" "):"Copia salvata in "+folder+" («"+sasResFileName(en.year,en.month,en.kind)+"»"+(oldEn?"; versione precedente in storico_riserve":"")+").";
    });
  });
}

// ── «Chiudi mese» ────────────────────────────────────────────────────────
function sasResClose(){
  if(!sasResEligible()){alert("«Chiudi mese» è disponibile solo nel consuntivo dei premi mensili o FC+VM, con la policy SAS attiva.");return;}
  var kind=sasResKind(),y=CFG_YEAR,m=CFG_MONTH,key=sasResKey(y,m,kind),old=SAS_RES.e[key]||null,lbl=sasResMonthLbl(y,m);
  var col=sasResCollect(kind),en={region:REGION,kind:kind,year:y,month:m,version:(old?old.version+1:1),at:new Date().toISOString(),stores:col.stores,areas:col.areas,fcStores:col.fcStores};
  var tt=sasResTotals(en);en.n=tt.n;en.tot=tt.tot;
  var msg;
  if(old){
    var d=sasResDiff(old,en);
    msg="Il mese di "+lbl+" ("+sasResKindLabel(kind)+") è già stato chiuso il "+qlikFmtDt(old.at)+" (v"+old.version+", "+old.n+" righe, "+sasResFmtEur(old.tot)+").\n\nSovrascrivere con le riserve attuali ("+en.n+" righe, "+sasResFmtEur(en.tot)+")?\nRighe cambiate: "+d.changed+" · variazione totale "+(d.delta>=0?"+":"")+sasResFmtEur(d.delta).replace("€ -","-€ ")+".\n\nLa versione precedente viene conservata nello storico.";
  }else{
    msg="Chiudo il mese di "+lbl+" ("+sasResKindLabel(kind)+")?\n\nRiserve SAS da portare al mese dopo: "+en.n+" righe, "+sasResFmtEur(en.tot)+".\nVerranno caricate in automatico nel consuntivo del mese successivo.";
  }
  if(!confirm(msg))return;
  SAS_RES.e[key]=en;
  window._autoSaveQuiet=true;try{autoSave();}finally{window._autoSaveQuiet=false;} // la chiusura non e' una «modifica dei dati»
  qlikRefreshPanel();
  sasResMirror(en,old).then(function(r){
    SAS_RES_LAST_MSG="Mese di "+lbl+" chiuso ("+sasResKindLabel(kind)+"): "+en.n+" righe, "+sasResFmtEur(en.tot)+". "+r;
    qlikRefreshPanel();
  });
}
var SAS_RES_LAST_MSG="";

// ── caricamento nel mese corrente ──────────────────────────────────────────
// Sostituisce la riserva in ingresso con quella dell'archivio (se presente, l'archivio vince sull'Excel).
// Ritorna {n,orph,diffExcel}
function sasResApplyEntry(en,kind){
  var n=0,orph=0,diffExcel=0;
  if(kind==="neg"){
    Object.keys(D.c||{}).forEach(function(sid){
      var c=D.c[sid],nv=en.stores[sid]||0,ov=c.sasr||0;
      if(ov>0.005&&Math.abs(ov-nv)>0.5)diffExcel++;
      if(nv>0){c.sasr=nv;n++;}else if(c.sasr!=null)delete c.sasr;
    });
    Object.keys(en.stores||{}).forEach(function(sid){if(!D.c[sid])orph++;});
  }else{
    Object.keys(FC_AREA_SAS||{}).forEach(function(mt){var ov=FC_AREA_SAS[mt].sasr_eur||0,nv=en.areas[mt]||0;if(ov>0.005&&Math.abs(ov-nv)>0.5)diffExcel++;delete FC_AREA_SAS[mt].sasr_eur;});
    Object.keys(en.areas||{}).forEach(function(mt){if(!FC_AREA_SAS[mt])FC_AREA_SAS[mt]={};FC_AREA_SAS[mt].sasr_eur=en.areas[mt];n++;});
    Object.keys(FC_RESULTS||{}).forEach(function(sid){if(FC_RESULTS[sid])delete FC_RESULTS[sid].sasr_eur;});
    Object.keys(en.fcStores||{}).forEach(function(sid){if(FC_RESULTS[sid]){FC_RESULTS[sid].sasr_eur=en.fcStores[sid];n++;}else orph++;});
  }
  return {n:n,orph:orph,diffExcel:diffExcel};
}
// Passo iniziale dell'importazione consuntivo: archivio del mese prima. null = non applicabile / procedere senza.
// Promise: risolve {en,kind,p}|null; rifiuta (importazione interrotta) solo se l'utente lo sceglie.
function sasResResolvePrev(){
  return new Promise(function(resolve,reject){
    if(!sasResEligible()||!sasResPrevExpected()){resolve(null);return;}
    var kind=sasResKind(),p=qlikPrevPeriod(CFG_YEAR,CFG_MONTH),en=SAS_RES.e[sasResKey(p.y,p.m,kind)],lbl=sasResMonthLbl(p.y,p.m);
    if(en){resolve({en:en,kind:kind,p:p});return;}
    if(confirm("La riserva SAS ("+sasResKindLabel(kind)+") di "+lbl+" non è nell'archivio (nessuna «Chiudi mese» salvata né file JSON caricato).\n\nOK = procedi senza l'archivio (resta la riserva eventualmente caricata da Excel)\nAnnulla = interrompi l'importazione")){
      resolve({en:null,kind:kind,p:p});return;}
    reject("Importazione interrotta: riserva SAS di "+lbl+" non disponibile. Chiudi quel mese, oppure carica il file JSON delle riserve (pulsante «Carica riserve da file»).");
  });
}
// Applica il risultato di sasResResolvePrev ai dati gia' importati e riempie riepilogo/note. Mai bloccante.
function sasResApplyPrev(sr,sum){
  if(!sr)return;
  var lbl=sasResMonthLbl(sr.p.y,sr.p.m);
  if(!sr.en){sum.notes.push("⚠ Riserva SAS di "+lbl+" non presa dall'archivio (scelta di procedere senza): vale quella caricata da Excel, se presente.");return;}
  var r=sasResApplyEntry(sr.en,sr.kind);
  SAS_RES.u[sasResKey(CFG_YEAR,CFG_MONTH,sr.kind)]={at:sr.en.at};
  sum.items.push({label:"Riserva SAS "+lbl+" (archivio)",rows:r.n,ok:true,msg:"",detail:"chiusura del "+qlikFmtDt(sr.en.at)+" (v"+sr.en.version+") · "+sasResFmtEur(sr.en.tot)});
  sum.notes.push("Riserva SAS in ingresso da archivio ("+lbl+", chiusura del "+qlikFmtDt(sr.en.at)+", v"+sr.en.version+"): "+r.n+" righe."
    +(r.diffExcel?" ⚠ "+r.diffExcel+" valori diversi da quelli caricati da Excel: ha vinto l'archivio.":"")
    +(r.orph?" "+r.orph+" righe dell'archivio senza corrispondenza nei dati attuali (negozi/matricole non presenti).":""));
}

// ── caricamento manuale del file JSON (altro PC / ripristino) ───────────────────────
function sasResLoadFile(file){
  if(!file)return;
  var fr=new FileReader();
  fr.onerror=function(){alert("Impossibile leggere il file.");};
  fr.onload=function(ev){
    var o;try{o=JSON.parse(String(ev.target.result||"").replace(/^﻿/,""));}catch(e){alert("File non valido: non è un JSON.");return;}
    if(!o||o.formato!==SAS_RES_FORMAT||!o.year||!o.month||(o.kind!=="neg"&&o.kind!=="fcvm")){alert("File non riconosciuto: non è un file delle riserve SAS dell'app.");return;}
    if(o.region!==REGION){alert("Il file è del perimetro «"+o.region+"», questa app è su «"+REGION+"»: non lo carico per non mescolare Italia e Internazionale.");return;}
    var key=sasResKey(o.year,o.month,o.kind),old=SAS_RES.e[key];
    var en={region:o.region,kind:o.kind,year:o.year,month:o.month,version:o.version||1,at:o.savedAt||new Date().toISOString(),stores:o.stores||{},areas:o.areas||{},fcStores:o.fcStores||{}};
    var tt=sasResTotals(en);en.n=tt.n;en.tot=tt.tot;
    if(old&&Date.parse(old.at)>Date.parse(en.at)&&!confirm("Nell'archivio c'è già una chiusura più recente di "+sasResMonthLbl(o.year,o.month)+" ("+qlikFmtDt(old.at)+") rispetto al file ("+qlikFmtDt(en.at)+").\n\nSostituirla con il file?"))return;
    SAS_RES.e[key]=en;
    var msg="Riserve SAS di "+sasResMonthLbl(o.year,o.month)+" ("+sasResKindLabel(o.kind)+") caricate dal file: "+en.n+" righe, "+sasResFmtEur(en.tot)+".";
    var p=qlikPrevPeriod(CFG_YEAR,CFG_MONTH);
    if(sasResEligible()&&o.kind===sasResKind()&&o.year===p.y&&o.month===p.m){
      var r=sasResApplyEntry(en,o.kind);SAS_RES.u[sasResKey(CFG_YEAR,CFG_MONTH,o.kind)]={at:en.at};
      msg+=" Applicate al mese corrente ("+r.n+" righe"+(r.diffExcel?", "+r.diffExcel+" diverse dall'Excel: ha vinto il file":"")+").";
    }
    try{autoSave();}catch(e){}
    SAS_RES_LAST_MSG=msg;qlikRefreshPanel();try{if(typeof rSources==="function")rSources();}catch(e){}
  };
  fr.readAsText(file);
}

// ── riquadro nel pannello «Fonti Dati» ──────────────────────────────────────
function sasResPanelHtml(){
  if(!sasResEligible())return "";
  var kind=sasResKind(),y=CFG_YEAR,m=CFG_MONTH,key=sasResKey(y,m,kind),cur=SAS_RES.e[key],p=qlikPrevPeriod(y,m),prevKey=sasResKey(p.y,p.m,kind),prev=SAS_RES.e[prevKey],used=SAS_RES.u[key];
  var lbl=sasResMonthLbl(y,m),line='font-size:10px;color:#4e4b48;margin:3px 0';
  var h='<div style="margin-top:14px;padding-top:12px;border-top:1px solid #ece6d8"><div class="wg-title">🔒 Riserve SAS — archivio mese <span style="font-size:9px;font-weight:400;color:#a09a92">'+esc(sasResKindLabel(kind))+' · '+esc(String(REGION))+'</span></div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">A fine consuntivo «Chiudi mese» salva le riserve da portare al mese dopo; il consuntivo successivo le ricarica da solo (insieme a «Scarica da Qlik»), al posto dell\'Excel. Si può richiudere quante volte serve.</div>';
  // ingresso (mese prima)
  if(sasResPrevExpected()){
    h+='<div style="'+line+'"><b>In ingresso ('+esc(sasResMonthLbl(p.y,p.m))+'):</b> '+(prev?'archivio presente — chiusura del '+esc(qlikFmtDt(prev.at))+' (v'+prev.version+', '+prev.n+' righe, '+esc(sasResFmtEur(prev.tot))+')'+(used?(used.at===prev.at?' · <span style="color:#1e5a2a">caricato in questo mese ✓</span>':' · <span style="color:#a32d2d">⚠ la riserva di '+esc(sasResMonthLbl(p.y,p.m))+' è cambiata dopo il caricamento in questo mese: ripeti «Importa ultima estrazione»</span>'):' · <span style="color:#856404">non ancora caricato in questo mese</span>'):'<span style="color:#856404">nessun archivio: si usa la riserva da Excel, oppure «Carica riserve da file»</span>')+'</div>';
  }
  // uscita (questo mese)
  var lc=window._lastChangeTs,stale=!!(cur&&lc&&lc>new Date(cur.at));
  h+='<div style="'+line+'"><b>In uscita ('+esc(lbl)+'):</b> '+(cur?'chiuso il '+esc(qlikFmtDt(cur.at))+' (v'+cur.version+', '+cur.n+' righe, '+esc(sasResFmtEur(cur.tot))+')'+(stale?' · <span style="color:#a32d2d;font-weight:700">⚠ dati modificati dopo la chiusura: richiudi il mese</span>':' · <span style="color:#1e5a2a">aggiornato ✓</span>'):'<span style="color:#856404">non ancora chiuso</span>')+'</div>';
  h+='<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px">';
  h+='<button class="exp-btn btn-amber" onclick="sasResClose()" title="Congela le riserve SAS di questo mese per il consuntivo del mese successivo (sovrascrivibile)">🔒 '+(cur?'Richiudi':'Chiudi')+' mese — '+esc(lbl)+'</button>';
  h+='<button class="exp-btn" onclick="document.getElementById(\'sasResFile\').click()" title="Carica un file JSON delle riserve (altro PC o ripristino)">📥 Carica riserve da file</button>';
  h+='<input type="file" id="sasResFile" accept=".json,application/json" style="display:none" onchange="sasResLoadFile(this.files[0]);this.value=\'\'">';
  h+='</div>';
  if(SAS_RES_LAST_MSG)h+='<div style="margin-top:8px;font-size:10px;color:#5c4a00">'+esc(SAS_RES_LAST_MSG)+'</div>';
  return h+'</div>';
}
function qlikPanelHtml(){return qlikPanelHtmlCore()+sasResPanelHtml();}
