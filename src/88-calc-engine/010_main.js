// === USA CONFIG ===
var USA_STORES=D.us||[1321,1322,1323];
function isUSA(si,e){if(e&&e.cu==="USD")return true;return USA_STORES.indexOf(Number(si))>=0}
// Negozio USA a livello di NEGOZIO (export Statistiche/SAS, Coefficiente Inventari), dove non c'è un dipendente
// da cui leggere la valuta. USA_STORES da solo non basta: è letto una volta all'avvio da D.us, si riempie solo
// importando l'anagrafica USA e una sessione/autosave con D.us vuoto lo azzera (ott. 2026: due export dello stesso
// mese con e senza 9 negozi USA). Si uniscono quindi: USA_STORES, D.us corrente, i negozi USA noti e i negozi con
// dipendenti in USD.
var USA_STORES_KNOWN=[1321,1322,1323,1331,1332,1333,1334,1335,1336,1337,1341];
function storeIsUSA(sid){
  var n=Number(sid),s=String(sid);
  if(USA_STORES.indexOf(n)>=0||USA_STORES_KNOWN.indexOf(n)>=0)return true;
  if(typeof D!=="undefined"&&D&&Array.isArray(D.us)&&D.us.indexOf(n)>=0)return true;
  return typeof E!=="undefined"&&Array.isArray(E)&&E.some(function(e){return String(e.si)===s&&e.cu==="USD";});
}
// USA_DATA rimosso: usare D.usa direttamente per evitare riferimento stale dopo reset/localStorage
// USA params per role: noTargetMult=% when target NOT hit, useStore=toggle store vs personal
var USA_P={
  "SM":{noTargetMult:0.4,targetMult:1.0,useStore:true},"VSM":{noTargetMult:0.4,targetMult:1.0,useStore:true},
  "SSAP":{noTargetMult:0.4,targetMult:1.0,useStore:false},"SSA":{noTargetMult:0.4,targetMult:1.0,useStore:false},
  "SA":{noTargetMult:0.4,targetMult:1.0,useStore:false},"JSA":{noTargetMult:0.4,targetMult:1.0,useStore:false},
  "SCS":{noTargetMult:0.4,targetMult:1.0,useStore:false},"STK":{noTargetMult:0.4,targetMult:1.0,useStore:true}
};

// Regola speciale USA (richiesta 28/08/2026): per questi due dipendenti la commissione
// raddoppia (es. 1%→2%) quando il negozio raggiunge il target di fatturato — match per nome/cognome.
var USA_COMM_DOPPIA=[{c:"HERNANDEZ",n:"LUIS"},{c:"IBERLUCEA RIVAS",n:"JUAN MANUEL"}];
function isUsaCommDoppia(e){
  var c=(e.c||"").trim().toUpperCase(),n=(e.n||"").trim().toUpperCase();
  return USA_COMM_DOPPIA.some(function(x){return x.c===c&&x.n===n});
}
function usaTargetMult(e,rp){return isUsaCommDoppia(e)?rp.targetMult*2:rp.targetMult;}
function usaMult(e,storeHit,rp){return storeHit?usaTargetMult(e,rp):rp.noTargetMult;}

// === USA: NUOVA LOGICA PREMI (da consuntivo settembre 2026) ===
// Colonna "40/60" del file USA_Commissions_MASTER:
//  - YES -> logica precedente (40/60: base store/personal x cm x moltiplicatore)
//  - NO  -> ud.nw=1: premio = vendite personali x COMMISSION RATE (ud.cm); se il negozio raggiunge il
//           target (esubero mese prec. incluso) il rate diventa BONUS-STORE TARGET (ud.bn, se >0).
//           Opzionale premio trimestrale (ud.qb): % del fatturato negozio dei 3 mesi se il negozio
//           raggiunge il target dei 3 mesi. Trimestri: set-nov, dic-feb, mar-mag, giu-ago (pagati nel 3° mese).
// D.uq = storico mensile fatturato/target per negozio USA {"YYYY-MM":{sid:{sc,to}}} per il trimestrale.
var USA_NEW_START_YEAR=2026,USA_NEW_START_MONTH=9;
function usaNewActive(){
  if(PRIZE_MODE!=="mensile")return false;
  return (CFG_YEAR>USA_NEW_START_YEAR)||(CFG_YEAR===USA_NEW_START_YEAR&&CFG_MONTH>=USA_NEW_START_MONTH);
}
// Base del premio. Da set-2026 la colonna TYPE del file USA (ud.ty: "S" Store Sales / "P" Personal Sales) decide per ogni riga
// (sostituisce toggle per ruolo e Dept); senza TYPE (anagrafica vecchio formato) resta ruolo/Dept.
function usaUseStore(e,ud,rp){
  if(usaNewActive()&&(ud.ty==="S"||ud.ty==="P"))return ud.ty==="S";
  var dept=ud.isDept||(STORE_FLAGS[String(e.si)]&&STORE_FLAGS[String(e.si)].usaDept);
  return !!(rp.useStore||dept);
}
function usaIsNewRule(e){var ud=(D.usa||{})[e.m];return !!(ud&&ud.nw===1&&usaNewActive());}
function usaMonthKey(y,m){return y+"-"+(m<10?"0"+m:m);}
// Mesi {y,m} del trimestre che contiene (y,m); null se prima dell'avvio (set-2026).
function usaQuarterMonthsOf(y,m){
  var off=(y*12+m-1)-(USA_NEW_START_YEAR*12+USA_NEW_START_MONTH-1);
  if(off<0)return null;
  var out=[];
  for(var k=off-off%3;k<off-off%3+3;k++){var ab=USA_NEW_START_YEAR*12+USA_NEW_START_MONTH-1+k;out.push({y:Math.floor(ab/12),m:ab%12+1});}
  return out;
}
// Come sopra, ma solo se (y,m) è il mese di chiusura del trimestre (3° mese), altrimenti null.
function usaQuarterMonths(y,m){
  var qm=usaQuarterMonthsOf(y,m);
  return (qm&&qm[2].y===y&&qm[2].m===m)?qm:null;
}
// Nome negozio dai target (D.t[sid].nm) per i dipendenti USA con nome segnaposto "<id> STORE <id>".
function usaApplyStoreNames(){
  E.forEach(function(e){
    if(e.cu!=="USD")return;
    var tg=D.t[String(e.si)];
    if(tg&&tg.nm&&(!e.s||e.s===(String(e.si)+" STORE "+e.si)))e.s=(String(e.si)+" "+tg.nm).toUpperCase();
  });
}
// Registra fatturato/target del mese corrente (consuntivo) per tutti i negozi USA: alimenta il trimestrale.
function usaQRecord(){
  if(MODE!=="consuntivo"||!usaNewActive())return;
  if(!D.uq)D.uq={};
  var key=usaMonthKey(CFG_YEAR,CFG_MONTH),any=false,rec={};
  USA_STORES.forEach(function(s){
    var sid=String(s),cn=D.c[sid],tg=D.t[sid];
    if(cn&&(cn.sc||0)>0){rec[sid]={sc:cn.sc||0,to:(tg&&tg.to)||0};any=true;}
  });
  if(any){if(!D.uq[key])D.uq[key]={};Object.keys(rec).forEach(function(sid){D.uq[key][sid]=rec[sid];});}
}
// Fatturato e target dei 3 mesi per un negozio. Il mese corrente è letto live dai tab.
function usaQuarterInfo(sid){
  var qm=usaQuarterMonths(CFG_YEAR,CFG_MONTH);if(!qm)return null;
  sid=String(sid);
  var sc=0,to=0,missing=[];
  qm.forEach(function(x){
    var rec;
    if(x.y===CFG_YEAR&&x.m===CFG_MONTH)rec={sc:(D.c[sid]||{}).sc||0,to:(D.t[sid]||{}).to||0};
    else rec=((D.uq||{})[usaMonthKey(x.y,x.m)]||{})[sid];
    if(!rec||!(rec.sc>0)){missing.push(usaMonthKey(x.y,x.m));return;}
    sc+=rec.sc;to+=rec.to||0;
  });
  return {months:qm,sc:sc,to:to,missing:missing,pct:to>0?sc/to:0,hit:missing.length===0&&to>0&&sc/to>=PARAMS.bdg100};
}
// Dettaglio premio nuova logica (NO). Unica fonte per calcolo, lettera, motivazioni ed export.
function usaNewDetail(e){
  var ud=(D.usa||{})[e.m]||{},sid=String(e.si),tg=D.t[sid]||{},cn=D.c[sid]||{};
  var esP=sasNewActive()?(cn.esP||0):0;
  var storePct=tg.to>0?((cn.sc||0)+esP)/tg.to:0;
  var storeHit=(tg.to>0&&cn.sc)?storePct>=PARAMS.bdg100:(ud.sb===1);
  if(MODE==="consuntivo"&&e.ov_b100==="SI")storeHit=true;
  var cm=ud.cm||0,bn=ud.bn||0;
  var useStore=ud.ty==="S";           // Store Sales: base = fatturato negozio, niente rate bonus al target
  if(useStore)bn=0;
  var rate=(storeHit&&bn>0)?bn:cm;
  var base=useStore?(MODE==="preventivo"?(tg.to||0):(cn.sc||0)):(ud.ps||0);
  var monthly=Math.round(base*rate*100)/100;
  var qb=ud.qb||0,qi=qb>0?usaQuarterInfo(sid):null,quarterly=0;
  if(qi&&qi.hit)quarterly=Math.round(qi.sc*qb*100)/100;
  return {cm:cm,bn:bn,rate:rate,base:base,useStore:useStore,storeHit:storeHit,storePct:storePct,esP:esP,monthly:monthly,qb:qb,qi:qi,quarterly:quarterly,prize:Math.round((monthly+quarterly)*100)/100};
}

// calcUSA: commission% from anagrafica (ud.cm). Base from role toggle (store or personal).
// Target hit -> 100% commission (raddoppiata per USA_COMM_DOPPIA). Not hit -> noTargetMult%. No esubero for USA.
// Dal consuntivo set-2026, per chi ha 40/60=NO vale la nuova logica (usaNewDetail).
function calcUSA(e){
  var ud=(D.usa||{})[e.m];if(!ud)return 0;
  if(usaIsNewRule(e))return usaNewDetail(e).prize;
  var sid=String(e.si),tg=D.t[sid],cn=D.c[sid];
  var cm=ud.cm||0;

  var storeHit=false;
  if(MODE==="preventivo"){storeHit=true}
  else if(tg&&cn){var _esP=sasNewActive()?(cn.esP||0):0;var pct=tg.to>0?(cn.sc+_esP)/tg.to:0;storeHit=pct>=PARAMS.bdg100}
  else{storeHit=ud.sb===1}
  if(MODE==="consuntivo"&&e.ov_b100==="SI")storeHit=true;

  var job=e.f||e.j||"";
  var rp=USA_P[job]||{noTargetMult:0.4,targetMult:1.0,useStore:false};
  // USA Dept Stores: forza store sales a prescindere dal job title
  var useStoreSales=usaUseStore(e,ud,rp);

  var base;
  if(useStoreSales){
    base=MODE==="preventivo"?(tg?tg.to:ud.st||0):(cn?cn.sc:ud.st||0);
  }else{
    base=ud.ps||0;
    if(MODE==="preventivo"&&base===0){base=0} // preventivo USA: non stimiamo
  }

  var mult=usaMult(e,storeHit,rp);
  return Math.round(base*cm*mult*100)/100;
}

// === VISUAL IN STORE LIST ===
// VL: matricola -> amount. Employee gets this amount if their store hits turnover target.
var VL=D.vl||{};// loaded from JSON, editable

var KM={"rb":"BDG","rd":"Digital","rs":"SY","rp":"Privilege","rsa":"SAS","rdc":"DCC","rcs":"CS","ra":"Articoli","vi":"Visual","pq":"QTY Dept"};
function isOn(j,k){
  var kn=KM[k];if(!kn)return true;
  // Nuova logica mensile da gen. 2027: Digital, SY e Privilege non sono piu' premi a se' (restano come DATI: SY per il
  // paracadute, Subscription per la matrice). Override per data -> robusto rispetto al TC salvato in sessione.
  if(subNewActive()&&(kn==="Digital"||kn==="SY"||kn==="Privilege"))return false;
  // Regole SAS da luglio 2026 (mensile + FC+VM): il vecchio premio SAS
  // individuale è ritirato per tutti; agli SCS si accende SY per compensare.
  // Override basato su data → robusto rispetto a TC salvato in sessione.
  if(sasNewActive()){
    if(kn==="SAS")return false;
    if(kn==="SY"&&j&&j.indexOf("SCS")>=0&&j.indexOf("NO SY")<0)return true;
  }
  // Direct lookup
  if(TC[j])return TC[j][kn]!==false;
  // Legacy fallback: "SM VSM" -> try "SM" then "VSM"
  if(j&&j.indexOf("SM VSM")>=0){
    var alt=j.replace("SM VSM","SM");
    if(TC[alt])return TC[alt][kn]!==false;
  }
  return true;
}
function sickMult(ml){ml=ml||0;if(MODE==="preventivo")return 1;if(ml>=SICK_0)return 0;if(ml>=SICK_50)return 0.5;return 1}
// === SAS → fatturato (mensile) ============================================
// Info SAS riconosciuto/riserva per un negozio. In LC (come fatturato e target).
// Quando sasNewActive è false (o negozio USA) ritorna il numeratore classico.
function storeSasInfo(sid){
  var tg=D.t[sid]||{},cn=D.c[sid]||{};
  var to=tg.to||0,base=(cn.sc||0)+(cn.es||0);
  if(!sasNewActive()||USA_STORES.indexOf(Number(sid))>=0){
    return {active:false,base:base,to:to,recognized:0,reserveIn:0,avail:0,used:0,reserveOut:0,gap:Math.max(0,to-base),num:base,pct:to>0?base/to:0,pctMatrix:null,acc:cn.sa,vel:cn.vel,sasv:cn.sasv||0};
  }
  var recognized=sasRecognizedValue(cn.sa,cn.vel,cn.sasv||0);
  var r=sasReserveCalc(base,to,recognized,cn.sasr||0);
  return {active:true,base:base,to:to,recognized:recognized,reserveIn:cn.sasr||0,avail:r.avail,used:r.used,reserveOut:r.reserveOut,gap:r.gap,num:r.num,pct:to>0?r.num/to:0,pctMatrix:sasMatrixPct(cn.sa,cn.vel),acc:cn.sa,vel:cn.vel,sasv:cn.sasv||0};
}
// % verso target, SAS incluso (cap 100%). Unico punto di verità per il BDG mensile.
function storePctOf(sid){return storeSasInfo(sid).pct;}

// RECALC ENGINE
// Coefficiente Inventari (da ottobre 2026): riduce uniformemente ogni voce di premio dei
// ruoli SM/VSM in consuntivo, in base al risultato KPI inventari+accuracy del negozio (vedi
// 33-demolt-import/010_main.js). Wrapper sottile per non toccare la logica esistente sotto
// (_getValRaw ha molteplici return sparsi nello switch, rifattorizzarla sarebbe rischioso).
function getVal(e,kpiKey){
  var raw=_getValRaw(e,kpiKey);
  // Matrice Subscription (da gen. 2027): coefficiente sul solo BDG, dopo l'eventuale paracadute 60% e gli override
  // manuali, PRIMA del Coefficiente Inventari che segue sotto.
  if(MODE==="consuntivo"&&kpiKey==="rb"&&raw>0&&subNewActive()){var _sc=subCoeffFor(e);if(_sc<1)raw=Math.round(raw*_sc*100)/100;}
  if(MODE==="consuntivo"&&typeof demoltAppliesStore==="function"&&demoltAppliesStore(e)){
    var dr=DEMOLT_RESULT_STORE[String(e.si)];
    if(dr&&dr.pct!=null)return Math.round(raw*dr.pct*100)/100;
  }
  return raw;
}
// Tetto DCC in valuta locale: PARAMS.dccMax (100) tale e quale per EUR, GBP, CHF; per le altre valute
// (SEK, DKK, HUF, HKD, SGD...) il controvalore di dccMax euro, arrotondato a 2 cifre significative
// (es. 1100 SEK, 770 DKK, 40000 HUF) con il cambio di ENTE_CU della valuta.
function dccMaxFor(e){
  var cu=(e&&e.cu)||"EUR",base=PARAMS.dccMax;
  if(cu==="EUR"||cu==="GBP"||cu==="CHF"||typeof ENTE_CU==="undefined"||!ENTE_CU)return base;
  var ex=0;Object.keys(ENTE_CU).some(function(k){var c=ENTE_CU[k];if(c&&c.cu===cu&&c.ex>0){ex=c.ex;return true;}return false;});
  if(!(ex>0)||!(base>0))return base;
  var v=base/ex,p=Math.pow(10,Math.max(0,Math.floor(Math.log(v)/Math.LN10)-1));
  return Math.round(v/p)*p;
}
function _getValRaw(e,kpiKey){
  if(isUSA(e.si,e))return 0; // USA employees use calcUSA(), not individual KPI
  // Secondo negozio SM "SOLO BDG" (file HR 16_HR): solo il premio BDG del negozio assegnato, nessuna altra voce (Digital, SY, SAS, DCC, Articoli, Visual, QTY...)
  if(e.sb&&kpiKey!=="rb")return 0;
  if((kpiKey==="rd"||kpiKey==="rs"||kpiKey==="rp")&&subNewActive())return 0; // premi a se' ritirati da gen. 2027
  var sid=String(e.si),tg=D.t[sid]||{},cn=D.c[sid]||{},v=D.v[e.m]||{},dp=isD(e.si);
  if(MODE==="preventivo"){var _rl=e.rl||e.ib||0;switch(kpiKey){
    case "rb":return e.ib;case "rd":return Math.round(e.ib*PARAMS.digPct*100)/100;
    case "rs":return Math.round(_rl*PARAMS.syPct*100)/100;case "rp":return Math.round(_rl*PARAMS.privPct*100)/100;
    case "rsa":return PARAMS.sasMax;case "rdc":return dccMaxFor(e);case "rcs":return 0;case "ra":{if(!subNewActive()||!PARAMS.artEnabled)return 0;if((e.ra||0)>0)return e.ra;var _acP=(D.c[sid]||{}).ac||0;return _acP>0?Math.round(e.ib*PARAMS.artPct*_acP*100)/100:0}case "vi":{var _vle=VL[e.m];if(!_vle)return 0;if(Array.isArray(_vle)){var _vs=0;_vle.forEach(function(x){_vs+=x.amt||0;});return _vs;}return Number(_vle)||0;}
    case "pq":return dp?Math.round(e.ib*PARAMS.qtyPct*100)/100:0;default:return 0}}
  if(!tg.to&&!cn.sc)return 0;var storePct=storePctOf(sid);
  switch(kpiKey){
    case "rb":if(e.ov_b100==="SI")return e.ib;if(e.ov_rid==="SI")return Math.round(e.ib*PARAMS.bdg60mult*100)/100;if(storePct>=PARAMS.bdg100)return e.ib;if(isRidottoStore(sid))return Math.round(e.ib*PARAMS.bdg60mult*100)/100;return 0; // regola 60%: unica (isRidottoStore)
    case "rd":if(storePct>=PARAMS.bdg100&&(cn.pd||0)>=getDigMin(e.si))return Math.round(e.ib*PARAMS.digPct*100)/100;return 0;
    case "rs":if((tg.sy||0)>0&&(cn.sy||0)>=(tg.sy||0)*PARAMS.kpi100){var _rl2=e.rl||e.ib||0;return Math.round(_rl2*PARAMS.syPct*100)/100}return 0;
    case "rp":if((tg.pr||0)>0&&(cn.nf||0)>=(tg.pr||0)*PARAMS.kpi100){var _rl3=e.rl||e.ib||0;return Math.round(_rl3*PARAMS.privPct*100)/100}return 0;
    case "rsa":if(sasZeroByAcc(e))return 0;return Math.min((cn.s4||0)*PARAMS.sasRate,PARAMS.sasMax);
    case "rdc":return Math.round(Math.min((cn.dv||0)*PARAMS.dccRate,dccMaxFor(e))*100)/100;
    case "rcs":return e.rcs||0;case "ra":if(!PARAMS.artEnabled||isUSA(e.si,e))return 0;if((e.ra||0)>0)return e.ra;var ac=cn.ac||0;return ac>0?Math.round(e.ib*PARAMS.artPct*ac*100)/100:0;
    case "vi":{var _vle2=VL[e.m];if(!_vle2)return 0;
      if(!Array.isArray(_vle2)){
        var _vla=Number(_vle2)||0;if(_vla<=0)return 0;
        if(e.ov_b100==="SI")return _vla;
        if(e.ov_rid==="SI")return Math.round(_vla*PARAMS.bdg60mult*100)/100;
        var _sot=storeOvTier(sid);
        if(_sot==="full")return _vla;
        if(_sot==="rid")return Math.round(_vla*PARAMS.bdg60mult*100)/100;
        if(storePct>=PARAMS.bdg100)return _vla;
        if(isRidottoStore(sid))return Math.round(_vla*PARAMS.bdg60mult*100)/100;
        return 0;
      }
      var _vtot=0;var _nEmpty=_vle2.filter(function(x){return !String(x.sid||'').trim();}).length;
      _vle2.forEach(function(entry){
        var _esid=String(entry.sid||'').trim();if(_esid){var _pi=parseInt(_esid);if(!isNaN(_pi))_esid=String(_pi);}
        var _amt=entry.amt||0;if(_amt<=0)return;
        if(e.ov_b100==="SI"){_vtot+=_amt;return;}
        if(e.ov_rid==="SI"){_vtot+=Math.round(_amt*PARAMS.bdg60mult*100)/100;return;}
        if(!_esid&&_nEmpty!==1)return; // store ambiguo, non determinabile → 0 (comportamento invariato)
        var _ridSid=_esid||sid;
        // Override manuale del NEGOZIO abbinato alla riga (tutto il suo personale forzato 100%/60%)
        var _sot2=storeOvTier(_ridSid);
        if(_sot2==="full"){_vtot+=_amt;return;}
        if(_sot2==="rid"){_vtot+=Math.round(_amt*PARAMS.bdg60mult*100)/100;return;}
        var _spct=storePctOf(_ridSid);
        if(_spct>=PARAMS.bdg100){_vtot+=_amt;}
        else if(isRidottoStore(_ridSid)){_vtot+=Math.round(_amt*PARAMS.bdg60mult*100)/100;}
      });
      return _vtot;}
    case "pq":if((tg.qt||0)>0&&(cn.qc||0)>=(tg.qt||0)*PARAMS.kpi100)return Math.round(e.ib*PARAMS.qtyPct*100)/100;return 0;
    default:return 0}
}
// isRidottoStore: come isRidotto(e) ma per un negozio specifico (sid) invece che per il negozio
// "di casa" del dipendente — serve per premi multi-negozio come Visual In Store, dove ogni riga
// (entry) può appartenere a un negozio diverso e va valutata con i propri dati di target/consuntivo.
function isRidottoStore(sid){
  if(MODE!=="consuntivo")return false;
  var tg=D.t[sid]||{},cn=D.c[sid]||{},dp=isD(sid);
  if(!tg.to)return false;
  var storePct=storePctOf(sid);
  if(storePct>=PARAMS.bdg100||storePct<PARAMS.bdg60)return false;
  if(dp)return (tg.qt||0)>0&&(cn.qc||0)>=(tg.qt||0);
  var syLy=MONTHLY_SYLY[sid]||0;
  return (cn.sy||0)>syLy&&syLy>0;
}
// storeOvTier: override manuale 100%/60% attivo su un negozio, per il Visual In Store.
// I toggle (ov_b100/ov_rid) sono per dipendente: il negozio e' "forzato" se tutto il suo personale
// (esclusi i sospesi) ha il flag. Misto 100%/60% -> 60% (prudente). Ritorna "full" | "rid" | "".
function storeOvTier(sid){
  var n=0,f=0,r=0,s=String(sid);
  for(var i=0;i<E.length;i++){var x=E[i];if(String(x.si)!==s||x.ps==="SI")continue;n++;if(x.ov_b100==="SI")f++;else if(x.ov_rid==="SI")r++;}
  if(!n)return "";
  if(f===n)return "full";
  if(f+r===n)return "rid";
  return "";
}
// isRidotto: true se l'employee riceve il premio BDG moltiplicato ridotto (60%)
function isRidotto(e){
  if(isUSA(e.si,e))return false;
  return isRidottoStore(String(e.si));
}
// calcE: normal calc + aggiunte. Returns 0 if premio sospeso in consuntivo
function calcE(e){if(MODE==="consuntivo"&&e.ps==="SI")return 0;if(isUSA(e.si,e)){if(MODE==="preventivo")return 0;return calcUSA(e)+aggTotal(e.m);}var t=0,sm=sickMult(e.ml);IT.forEach(function(it){if(it.k==="vi")return;if(it.k==="ra"&&!PARAMS.artEnabled)return;if(isOn(e.j,it.k))t+=getVal(e,it.k)});t+=getVal(e,"vi");var result=Math.round(t*sm*100)/100+aggTotal(e.m);result+=workgameAmt(e);return result}
// Colonne/sezioni dei premi ritirati da gen. 2027 (Digital, SY, Privilege): da nascondere nelle schermate e negli output.
function itHidden(k){return (k==="rd"||k==="rs"||k==="rp")&&subNewActive();}
// Cascata di calcolo della nuova logica mensile (da gen. 2027) per lettera, tab calcolo ed export: usa le STESSE funzioni di
// calcE (_getValRaw/getVal), nessuna formula duplicata. Importi in valuta locale, prima di aggiunte e Workgame.
//   bdgPieno = BDG nominale; bdgRaw = dopo paracadute/override; subC/bdgSub = coefficiente e BDG dopo Subscription;
//   altri = {ra,vi,rdc,rsa,pq,rcs}; maturato = bdgSub + altri; invPct = coefficiente Inventari (null = non applicato);
//   dopoInv = totale dopo Inventari (somma di getVal); sm = moltiplicatore malattia; finale = dopo malattia.
function premioSteps(e){
  var sid=String(e.si),r2=function(x){return Math.round(x*100)/100;};
  var on=function(k){return k==="vi"?true:isOn(e.j,k)&&!(k==="ra"&&!PARAMS.artEnabled);};
  var bdgRaw=on("rb")?_getValRaw(e,"rb"):0;
  var subC=bdgRaw>0?subCoeffFor(e):1,bdgSub=subC<1?r2(bdgRaw*subC):bdgRaw;
  var altri={},sumAltri=0,dopoInv=0;
  ["rsa","rdc","rcs","ra","vi","pq"].forEach(function(k){var v=on(k)?_getValRaw(e,k):0;altri[k]=v;sumAltri+=v;dopoInv+=on(k)?getVal(e,k):0;});
  dopoInv+=on("rb")?getVal(e,"rb"):0;
  var dr=(MODE==="consuntivo"&&typeof demoltAppliesStore==="function"&&demoltAppliesStore(e))?DEMOLT_RESULT_STORE[sid]:null;
  var sm=sickMult(e.ml);
  return {bdgPieno:on("rb")?(e.ib||0):0,bdgRaw:bdgRaw,subC:subC,bdgSub:bdgSub,altri:altri,sumAltri:sumAltri,maturato:r2(bdgSub+sumAltri),
    invPct:(dr&&dr.pct!=null)?dr.pct:null,dopoInv:r2(dopoInv),sm:sm,finale:r2(dopoInv*sm)};
}
// Workgame (v9.113): UNICA formula, usata da calcolo, tab, analisi, monitor, lettera, export e
// tracciato pagamenti (prima ricopiata in 7 punti). In consuntivo, con la spunta Workgame e il
// BDG attivo per il ruolo: % workgame del BDG nominale, al centesimo, fuori da malattia e
// Coefficiente Inventari. mode: per il Monitor che ricalcola snapshot di un altro periodo.
function workgameOn(e,mode){return (mode||MODE)==="consuntivo"&&!!e&&!e.sb&&e.ov_wg==="SI"&&isOn(e.j,"rb");}
function workgameAmt(e,mode){return workgameOn(e,mode)?Math.round((e.ib||0)*(PARAMS.workgamePct||0)*100)/100:0;}
function toEUR(val,e){return(val||0)*(e.ex||1)}
function calcEUR(e){return toEUR(calcE(e),e)}
function gRC(j,f){if(f==="STK"||j==="STK"||(j&&(j.indexOf("STOCK")>=0||j.indexOf("ATOCK")>=0)))return"Stock Associate/Runner";if(f==="SM"||(j&&j.indexOf("SM")>=0&&j.indexOf("VSM")<0))return"Store Manager";if(f==="VSM"||(j&&j.indexOf("VSM")>=0))return"Vice Store Manager";if(f==="SSA"||f==="SSAP")return"Senior Sales Advisor";if(f==="JSA")return"Junior Sales Advisor";if(j&&j.indexOf("SCS")>=0)return"Addetto Cassa";return"Sales Advisor"}

