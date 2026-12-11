var E=D.e;
// Migrate legacy "SM VSM" jobs to individual SM/VSM based on e.f
// Also uppercase store names and employee names
E.forEach(function(e){
  if(e.j&&e.j.indexOf("SM VSM")>=0){
    var mods=e.j.replace("SM VSM","").trim();
    e.j=(e.f==="VSM"?"VSM":"SM")+(mods?" "+mods:"");
  }
  if(e.s)e.s=e.s.toUpperCase();
  if(e.c)e.c=e.c.toUpperCase();
  if(e.n)e.n=e.n.toUpperCase();
});
document.getElementById("hs").textContent=E.length+" dipendenti \u00b7 "+Object.keys(D.s).length+" negozi";
document.getElementById("modeP").onclick=function(){setMode("preventivo")};
document.getElementById("modeC").onclick=function(){setMode("consuntivo")};
document.getElementById("regInt").onclick=function(){setRegion("international")};
document.getElementById("regIt").onclick=function(){setRegion("italia")};
// Restore visual mode + region state
document.getElementById("modeP").className="gbtn"+(MODE==="preventivo"?" on":"");
document.getElementById("modeC").className="gbtn"+(MODE==="consuntivo"?" on":"");
document.getElementById("regInt").className="gbtn"+(REGION==="international"?" on":"");
document.getElementById("regIt").className="gbtn"+(REGION==="italia"?" on":"");

// 7 TABS: Analisi, Storico, Confronto e Simulatore sono passati a statistiche.html (v9.152)
var TD=[{k:"0",l:"\ud83d\udcca Calcolo Premi"},{k:"1",l:"\ud83d\udcc4 Lettera"},{k:"5",l:"\u270f\ufe0f Aggiunte"},{k:"7",l:"\ud83c\udfea Negozi"},{k:"6",l:"\ud83d\udce7 Distribuzione"},{k:"3",l:"\u2699\ufe0f Configurazione"},{k:"4",l:"\ud83d\uddc2\ufe0f Fonti Dati"}];
var tbE=document.getElementById("tabs");
TD.forEach(function(td,i){var b=document.createElement("button");b.className="tab"+(i===0?" on":"");b.textContent=td.l;
  if(td.k==="5")b.id="tab-aggiunte";
  b.onclick=function(){document.querySelectorAll(".tab").forEach(function(t){t.className="tab"});b.className="tab on";
    document.querySelectorAll(".pnl").forEach(function(p){p.className="pnl"});document.getElementById("p"+td.k).className="pnl on";
    if(td.k==="0")rC();if(td.k==="3")rT();if(td.k==="4")rSources();if(td.k==="5")rAgg();if(td.k==="6")rDist();if(td.k==="7")rStores();};tbE.appendChild(b)});
function updateAggiunteTabVisibility(){
  var t=document.getElementById("tab-aggiunte");
  if(!t)return;
  t.style.display=PRIZE_MODE==="seasonal"?"none":"";
  // If currently on Aggiunte tab and switching to seasonal, go to tab 0
  if(PRIZE_MODE==="seasonal"&&t.classList&&t.classList.contains("on")){
    document.querySelectorAll(".tab").forEach(function(tb){tb.className="tab"});
    document.querySelector(".tab").className="tab on";
    document.querySelectorAll(".pnl").forEach(function(p){p.className="pnl"});
    document.getElementById("p0").className="pnl on";
    rC();
  }
}
var cF={q:"",j:"ALL",s:"ALL"},cSort={col:"si_m",dir:1};
var cFS={q:"",s:"ALL"}; // seasonal filter state
function rebuildFilters(){
  var jS={},sS={};uJ=["ALL"];uS=["ALL"];
  E.forEach(function(e){if(e.j&&!jS[e.j]){jS[e.j]=1;uJ.push(e.j)}if(e.s&&!sS[e.s]){sS[e.s]=1;uS.push(e.s)}});
  uJ.sort();uS.sort();
}
var uJ=["ALL"],uS=["ALL"];
rebuildFilters();

// ── Riassegnazione manuale negozio (tab Calcolo Premi, mensile) ──────────────
// Elenco unico {si,s} derivato dagli stessi dipendenti (nessuna anagrafica negozi
// separata in questo formato): un negozio "esiste" se almeno un dipendente ci è assegnato.
var _storeEditMatr=null;
function _allStoresList(){
  var seen={},list=[];
  E.forEach(function(e){var sid=String(e.si);if(e.si!=null&&!seen[sid]){seen[sid]=1;list.push({si:e.si,s:e.s||sid});}});
  list.sort(function(a,b){return(Number(a.si)||0)-(Number(b.si)||0);});
  return list;
}
function startEditStore(matr){_storeEditMatr=matr;rC();}
function cancelEditStore(){_storeEditMatr=null;rC();}
function changeEmployeeStore(matr,newSi){
  var emp=null;for(var i=0;i<E.length;i++){if(E[i].m===matr){emp=E[i];break;}}
  if(!emp)return;
  var target=null,stores=_allStoresList();
  for(var j=0;j<stores.length;j++){if(String(stores[j].si)===String(newSi)){target=stores[j];break;}}
  if(!target)return;
  emp.si=target.si;emp.s=target.s;
  if(!D.s[String(target.si)])D.s[String(target.si)]={l:"",f:0,s:0,e:0,r:0};
  // Riallinea l'email del Field Coach (usata per distribuzione/invio PDF raggruppato per FC):
  // altrimenti resterebbe quella del negozio precedente, perché _distMf() preferisce
  // e.mf se già valorizzata e non la ricalcola da sola.
  var _mp=FC_MAP[String(target.si)],_newMf="";
  if(_mp){var _fa=Array.isArray(_mp.fc)?_mp.fc[0]:_mp.fc;if(_fa&&FC_EMP[_fa]){var _fe=FC_EMP[_fa];_newMf=(_fe.n+" "+_fe.c).toLowerCase().replace(/ /g,".")+"@boggi.com";}}
  emp.mf=_newMf;
  _storeEditMatr=null;
  rebuildFilters();autoSave();rC();rSources();
}

// ── Modifica manuale giorni di malattia (tab Calcolo Premi, colonna Mal.) ────
// Scrive direttamente e.ml (lo stesso campo dell'import malattie): calcoli, lettere, export,
// distribuzione e monitor lo leggono tutti da lì, quindi l'effetto è immediato ovunque.
// Vale per il Calcolo Premi mensile (E) e per la tab FC+VM (FC_EMP).
var _malEditMatr=null;
function startEditMal(matr){_malEditMatr=matr;rC();setTimeout(function(){var i=document.getElementById("malEditInp");if(i){i.focus();i.select();}},0);}
function cancelEditMal(){_malEditMatr=null;rC();}
function _malFindEmp(matr){
  var isF=(typeof PRIZE_MODE!=="undefined"&&PRIZE_MODE==="fcvm");
  if(isF){return (typeof FC_EMP!=="undefined"&&FC_EMP[matr])?FC_EMP[matr]:null;}
  for(var i=0;i<E.length;i++){if(E[i].m===matr)return E[i];}
  return null;
}
function commitEditMal(matr,raw){
  var emp=_malFindEmp(matr);
  _malEditMatr=null;
  if(!emp){rC();return;}
  var n=parseInt(String(raw).replace(",","."),10);
  if(isNaN(n)||n<0)n=0;
  emp.ml=n; // solo intero
  try{if(typeof markDirty==="function")markDirty();}catch(e0){}
  try{autoSave();}catch(e1){}
  var sw=document.querySelector(".scroll-wrap"),st=sw?sw.scrollTop:0;
  rC();
  try{rL();}catch(e2){}
  try{if(typeof rSources==="function")rSources();}catch(e3){}
  var sw2=document.querySelector(".scroll-wrap");if(sw2)sw2.scrollTop=st;
}
// Cella «Mal.»: valore + matita, oppure input numerico intero in modifica
function malCellHtml(emp,mlc,showDot){
  var ml=emp.ml||0,m=esc(emp.m);
  if(_malEditMatr===emp.m){
    return '<input id="malEditInp" type="number" min="0" step="1" value="'+ml+'" onclick="event.stopPropagation()" '
      +'onkeydown="event.stopPropagation();if(event.key===\'Enter\'){this._done=1;commitEditMal(\''+m+'\',this.value)}else if(event.key===\'Escape\'){this._done=1;cancelEditMal()}" '
      +'onblur="if(!this._done){this._done=1;commitEditMal(\''+m+'\',this.value)}" '
      +'style="width:46px;font-size:11px;padding:2px 3px;border:1px solid #c9a96e;border-radius:3px;font-family:inherit;text-align:center">';
  }
  return (showDot?'<span class="ml-dot '+mlc+'"></span>':'')+ml
    +'<button onclick="event.stopPropagation();startEditMal(\''+m+'\')" style="background:none;border:none;color:#a09a92;cursor:pointer;font-size:10px;margin-left:4px;padding:0" title="Modifica giorni di malattia">&#9998;</button>';
}

// Store flags: modifiers applied to all employees in a store
var STORE_FLAGS={}; // {storeId: {dept:bool, noSas:bool, noDig:bool, digType:"classic"|"mobility"}}
initStoreFlags(); // seed from DEPT list
