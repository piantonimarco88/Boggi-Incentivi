// ── Occupazione (full-time / part-time) ─────────────────────────────────────
// e.po = % di occupazione (100 = full-time, <100 = part-time), assente se il file HR non la contiene.
function occPct(e){var p=e?e.po:null;return(p==null||isNaN(p))?null:Number(p);}
function occFmt(p){return String(Math.round(p*100)/100).replace(".",",");}
// Testo per la cella del tab: "FT" / "PT 60%" (vuoto se dato non disponibile)
function occCell(e){
  var p=occPct(e);
  if(p==null)return '<td style="text-align:center;color:#d5d0c8" title="Occupazione non presente nell\'anagrafica importata">—</td>';
  if(p>=99.995)return '<td style="text-align:center;font-size:10px;color:#8a8680" title="Full-time">FT</td>';
  var tip="Part-time "+occFmt(p)+"%"+(e.pt?" ("+e.pt+")":"");
  return '<td style="text-align:center;white-space:nowrap" title="'+esc(tip)+'"><span style="background:#fdf1d6;color:#a07d2c;border:1px solid #e3c98a;border-radius:3px;padding:1px 5px;font-size:10px;font-weight:700">PT '+Math.min(99,Math.round(p))+'%</span></td>';
}
// Valore per gli export Excel: % numerica (100 = full-time), cella vuota se non disponibile
function occExport(e){var p=occPct(e);return p==null?"":p;}

function rC(){
  applyStoreFlags();
  rebuildFilters();
  if(PRIZE_MODE==="fcvm"){rCFcvm();return;}
  if(PRIZE_MODE==="seasonal"){rCSeasonal();return;}
  var mL=MODE==="preventivo"?'<span style="background:#fff3cd;color:#856404;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:700">\u26a0 PREVENTIVO</span>':'';
  mL+=' <button class="exp-btn" onclick="exportExcel()" style="font-size:10px;padding:4px 12px">&#128202; Export Excel</button>';
  if(MODE==="consuntivo")mL+=' <button class="exp-btn btn-lgreen" onclick="saveMonitorSnap()" style="font-size:10px;padding:4px 12px">&#128229; Salva per Monitor</button>';
  if(REGION==="italia"&&MODE==="consuntivo")mL+=' <button class="exp-btn btn-blue" onclick="exportExcelConsuntivoIT()" style="font-size:10px;padding:4px 12px">&#128202; Export Consuntivo IT</button>';
  if(REGION==="international"&&MODE==="consuntivo")mL+=' <button class="exp-btn btn-amber" onclick="exportExcelUSA()" style="font-size:10px;padding:4px 12px">&#127482;&#127480; Export Excel USA</button>';
  if(MODE==="consuntivo"&&typeof sasNewActive==='function'&&sasNewActive())mL+=' <button class="exp-btn btn-violet" onclick="exportSasJsonStores()" style="font-size:10px;padding:4px 12px" title="JSON con target/consuntivo/SAS per negozio, per import in statistiche">&#128202; Esporta SAS Negozi (JSON)</button>';
  if(MODE==="consuntivo"&&typeof sasNewActive==='function'&&sasNewActive())mL+=' <button class="exp-btn" onclick="exportSasReserveStores()" style="font-size:10px;padding:4px 12px" title="Excel con la riserva SAS non utilizzata questo mese, da ricaricare il mese prossimo (Carica Excel Results)">&#128230; Esporta Riserva SAS Negozi</button>';
  if(MODE==="consuntivo"&&typeof sasNewActive==='function'&&sasNewActive())mL+=' <button class="exp-btn btn-violet" onclick="exportStatsJsonStores()" style="font-size:10px;padding:4px 12px" title="JSON esteso (parachuteOk, Qty dept store, esubero riportato dal mese prec.) per il progetto statistiche esterno">&#128202; Esporta dati JSON per statistiche</button>';
  var fl=E.filter(function(e){if(cF.j!=="ALL"&&e.j!==cF.j)return false;if(cF.s!=="ALL"&&e.s!==cF.s)return false;
    if(cF.q){var q=cF.q.toLowerCase();return(e.c&&e.c.toLowerCase().indexOf(q)>=0)||(e.n&&e.n.toLowerCase().indexOf(q)>=0)||(e.m&&e.m.toLowerCase().indexOf(q)>=0)||(e.s&&e.s.toLowerCase().indexOf(q)>=0)}return true});
  fl.sort(function(a,b){var va,vb,col=cSort.col;
    if(col==="si_m"){var sa=Number(a.si)||0,sb=Number(b.si)||0;if(sa!==sb)return(sa-sb)*cSort.dir;va=(a.m||"").toLowerCase();vb=(b.m||"").toLowerCase();return va<vb?-1:va>vb?1:0}
    if(col==="tl"){va=calcE(a);vb=calcE(b)}else if(col==="ml"){va=a.ml||0;vb=b.ml||0}else if("cnsmj".indexOf(col)>=0&&col.length<=2){va=(a[col]||"").toLowerCase();vb=(b[col]||"").toLowerCase();return va<vb?-cSort.dir:va>vb?cSort.dir:0}
    else{va=getVal(a,col)*sickMult(a.ml);vb=getVal(b,col)*sickMult(b.ml)}return(va-vb)*cSort.dir});
  var tot=0;fl.forEach(function(e){tot+=calcEUR(e)});
  var h=mL+'<div class="flt"><input placeholder="Cerca..." id="cq" value="'+esc(cF.q)+'">';
  h+='<select id="cj">';uJ.forEach(function(j){h+='<option value="'+esc(j)+'"'+(cF.j===j?" selected":"")+">"+(j==="ALL"?"Tutti i ruoli":esc(j))+"</option>"});h+="</select>";
  h+='<select id="cs">';uS.forEach(function(s){h+='<option value="'+esc(s)+'"'+(cF.s===s?" selected":"")+">"+(s==="ALL"?"Tutti i negozi":esc(s))+"</option>"});h+="</select>";
  h+='<span style="font-size:11px;color:#8a8680">'+fl.length+" dip. \u00b7 Tot: "+fc(tot,"EUR")+"</span></div>";
  function thS(col,label){var ar=cSort.col===col?(cSort.dir>0?"\u25b2":"\u25bc"):"\u25b4";return'<th data-col="'+col+'"'+(cSort.col===col?' class="sorted"':"")+">"+label+' <span class="arrow">'+ar+"</span></th>"}
  h+='<div class="scroll-wrap"><table id="ctbl"><thead><tr>'+thS("m","Matr.")+thS("c","Cognome")+thS("n","Nome")+thS("si_m","Negozio")+thS("j","Ruolo")+'<th style="cursor:default" title="Occupazione: Full-time o Part-time con la % (dall\'anagrafica HR)">Occ.</th><th>Val.</th>'+thS("ml","Mal.")+'<th style="cursor:default;color:#c9a96e" title="Premio BDG moltiplicatore ridotto ('+Math.round(PARAMS.bdg60mult*100)+'%)">Rid.</th>';
  if(MODE==="consuntivo"&&typeof demoltActive==="function"&&demoltActive())h+='<th style="cursor:default;color:#a07d2c" title="Coefficiente Inventari (SM/VSM): riduzione premio da % completamento inventari + accuracy">Coef.</th>';
  if(MODE==="consuntivo"&&subNewActive())h+='<th style="cursor:default;color:#5bb98c" title="Matrice Subscription (da gen. 2027): coefficiente sul BDG in base al Subscription rate del negozio rispetto al target">Sub.</th>';
  IT.forEach(function(it){if(it.k==="ra"&&!PARAMS.artEnabled)return;if(itHidden(it.k))return;h+=thS(it.k,it.l)});h+='<th>Agg.</th>'+thS("tl","TOTALE")+(MODE==="consuntivo"?'<th style="cursor:default;font-size:9px;text-align:center" title="Riconosci premio BDG al 100%">100%</th><th style="cursor:default;font-size:9px;text-align:center" title="Riconosci Molt. ridotto ('+Math.round(PARAMS.bdg60mult*100)+'%)">B60</th><th style="cursor:default;font-size:9px;text-align:center" title="Riconosci Workgame ('+Math.round((PARAMS.workgamePct||0)*100)+'% BDG)">WG</th>':'')+' <th style="cursor:default">PS</th>'+(REGION!=="italia"?'<th style="cursor:default">&#128231;</th>':'')+'<th style="cursor:default" title="Salva il PDF della lettera nella cartella dei PDF">PDF</th>'+"</tr></thead><tbody>";
  fl.forEach(function(e){var t=calcE(e),cu=e.cu||"EUR",ml=e.ml||0,sm=sickMult(ml),at=aggTotal(e.m);
    var mlc=ml===0?"ml-0":ml<SICK_50?"ml-0":ml<SICK_0?"ml-low":"ml-high";
    var psOn=e.ps==="SI";
    var sf=STORE_FLAGS[String(e.si)]||{};
    var uUp=e.cu==="USD";
    var _negCell;
    if(_storeEditMatr===e.m){
      var _stOpts='';_allStoresList().forEach(function(st){_stOpts+='<option value="'+esc(String(st.si))+'"'+(String(st.si)===String(e.si)?' selected':'')+'>'+esc(st.s)+'</option>'});
      _negCell='<select onclick="event.stopPropagation()" onchange="event.stopPropagation();changeEmployeeStore(\''+esc(e.m)+'\',this.value)" style="font-size:9px;padding:2px 4px;border:1px solid #d5d0c8;border-radius:3px;max-width:150px;font-family:inherit">'+_stOpts+'</select><button onclick="event.stopPropagation();cancelEditStore()" style="background:none;border:none;color:#a09a92;cursor:pointer;font-size:11px;margin-left:2px;padding:0" title="Annulla">&#10005;</button>';
    }else{
      _negCell=(uUp?esc(e.s).toUpperCase():esc(e.s))+'<button onclick="event.stopPropagation();startEditStore(\''+esc(e.m)+'\')" style="background:none;border:none;color:#a09a92;cursor:pointer;font-size:10px;margin-left:4px;padding:0" title="Cambia negozio">&#9998;</button>';
    }
    if(e.sec)_negCell+=' <span class="bg" style="background:'+(e.sb?'#a07d2c':'#2d7a3a')+';color:#fff;font-size:8px" title="'+(e.sb?'Secondo negozio SM (file HR): solo premio BDG del negozio':'Secondo negozio SM (file HR): negozio indipendente, logiche classiche')+'">'+(e.sb?'SOLO BDG':'2° NEG.')+'</span>';
    h+='<tr class="ck" data-m="'+esc(e.m)+'"><td class="mn">'+esc(e.m)+"</td><td>"+(uUp?esc(e.c).toUpperCase():esc(e.c))+"</td><td>"+(uUp?esc(e.n).toUpperCase():esc(e.n))+'</td><td style="font-size:10px;color:#8a8680;white-space:nowrap">'+_negCell+'</td><td><span class="bg '+(sf.dept?"bg-d":"bg-n")+'" title="'+esc(e.j)+'">'+esc(e.f||e.j)+"</span></td>"+occCell(e);
    h+='<td style="font-size:9px;color:#a09a92">'+cu+'</td><td style="text-align:center;white-space:nowrap" onclick="event.stopPropagation()">'+malCellHtml(e,mlc,true)+"</td>";
    var ridotto=!psOn&&t>0&&isRidotto(e)&&isOn(e.j,"rb");
    h+='<td style="text-align:center;font-size:13px" title="'+(ridotto?"Premio BDG ridotto ("+Math.round(PARAMS.bdg60mult*100)+"%)":"—")+'">'+(ridotto?'<span style="color:#c9a96e">&#11044;</span>':'—')+"</td>";
    if(MODE==="consuntivo"&&typeof demoltActive==="function"&&demoltActive()){
      var _demR=demoltAppliesStore(e)?DEMOLT_RESULT_STORE[String(e.si)]:null;
      var _demTip=_demR&&_demR.pct!=null?("Coefficiente Inventari: "+Math.round(_demR.pct*100)+"% del premio riconosciuto"):"Nessun dato inventari importato per questo negozio";
      var _demColor=_demR&&_demR.pct!=null?(_demR.pct>=0.95?"#2d7a3a":(_demR.pct>=0.70?"#c9a96e":"#cf5b5b")):"#d5d0c8";
      h+='<td style="text-align:center;font-size:13px" title="'+esc(_demTip)+'">'+(_demR&&_demR.pct!=null?'<span style="color:'+_demColor+'">&#11044;</span>':'—')+"</td>";
    }
    if(MODE==="consuntivo"&&subNewActive()){
      var _subA=subApplies(e),_subI=_subA?subInfo(e.si):null;
      var _subTip=!_subA?"Matrice Subscription non applicata (Dept store, USA o ruolo senza Privilege)":(_subI.has?("Subscription "+fPct(_subI.rate)+" su target "+fPct(_subI.target)+" = "+(Math.round(_subI.ratio*1000)/10)+"% del target \u2192 "+Math.round(_subI.coeff*100)+"% del BDG"):"Dato Subscription non disponibile per questo negozio: nessuna riduzione");
      var _subColor=!_subA||!_subI.has?"#d5d0c8":(_subI.coeff>=1?"#2d7a3a":(_subI.coeff>=0.7?"#c9a96e":"#cf5b5b"));
      h+='<td style="text-align:center;font-size:13px" title="'+esc(_subTip)+'">'+(_subA&&_subI.has?'<span style="color:'+_subColor+'">&#11044;</span>':'\u2014')+"</td>";
    }
    IT.forEach(function(it){if(it.k==="ra"&&!PARAMS.artEnabled)return;if(itHidden(it.k))return;var on=it.k==="vi"?true:isOn(e.j,it.k),raw=getVal(e,it.k),val=on?raw*sm:0;
      // SAS azzerato per soglia % accettati non raggiunta \u2192 mostra "0" in rosso con tooltip
      if(it.k==="rsa"&&on&&!psOn&&sasZeroByAcc(e)){
        var cnSA=(D.c[String(e.si)]||{}).sa;
        var saTxt=(cnSA==null)?"n/d":((cnSA*100).toFixed(0)+"%");
        var tipSA="SAS azzerato: % accettati ("+saTxt+") sotto soglia "+Math.round(PARAMS.sasMinAccPct*100)+"%";
        h+='<td class="r mn b" style="color:#cf5b5b" title="'+esc(tipSA)+'">0</td>';
        return;
      }
      var _cellVal=val>0?fc(psOn?0:val,cu):"\u2014";
      if(it.k==="rb"&&e.ibFromAY&&val>0&&!psOn)_cellVal+='<sup style="font-size:7px;color:#c9a96e;font-weight:700;margin-left:2px" title="BDG NETTO \u2014 pagato come TRASFERTE (cod. 380)">N</sup>';
      // Indicatore SAS sul BDG (da luglio 2026): SAS applicato al fatturato verso il target
      if(it.k==="rb"&&!psOn&&typeof storeSasInfo==='function'&&sasNewActive()){
        var _siC=storeSasInfo(String(e.si));
        if(_siC&&_siC.active&&(_siC.used>0||(_siC.reserveIn||0)>0)){
          // Riserva mese prec. consumata PRIMA per colmare il gap (vedi sasReserveCalc):
          // quanto ne \u00e8 stato usato si ricava cos\u00ec, coerente col box SAS in lettera.
          var _resInUsedC=Math.min(_siC.reserveIn||0,_siC.used||0);
          var _resInExpC=(_siC.reserveIn||0)-_resInUsedC;
          var _tipS="SAS applicato al fatturato: "+fc(_siC.used,cu)+(_siC.pctMatrix!=null?(" \u2014 "+Math.round(_siC.pctMatrix*100)+"% di "+fc(_siC.sasv,cu)):"");
          if((_siC.reserveIn||0)>0)_tipS+=" \u2014 Riserva mese prec.: "+fc(_siC.reserveIn,cu)+" (usata "+fc(_resInUsedC,cu)+(_resInExpC>0?(", scaduta "+fc(_resInExpC,cu)):"")+")";
          if(_siC.reserveOut>0)_tipS+=" \u2014 Riserva riportata: "+fc(_siC.reserveOut,cu);
          _cellVal+='<sup style="font-size:7px;color:#a07d2c;font-weight:700;margin-left:2px" title="'+esc(_tipS)+'">S</sup>';
        }
      }
      h+='<td class="r mn '+(val>0&&!psOn?"g":"gy")+'"'+(on?"":" style=\"text-decoration:line-through;opacity:.3\"")+">"+_cellVal+"</td>"});
    h+='<td class="r mn" style="color:'+(at>0?"#c9a96e":"#d5d0c8")+'">'+(at>0?fc(psOn?0:at,cu):"\u2014")+"</td>";
    h+='<td class="r mn b" style="color:'+(t>0&&!psOn?"#2c2925":"#b0a99f")+'">'+fc(psOn?0:t,cu)+"</td>";
    if(MODE==="consuntivo"){h+='<td style="text-align:center"><button class="tb '+(e.ov_b100==="SI"?"x":"o")+'" data-ov-b100="'+esc(e.m)+'" style="width:28px;height:16px" title="BDG 100%" onclick="event.stopPropagation()"><span class="tk" style="width:10px;height:10px;top:3px"></span></button></td>';h+='<td style="text-align:center"><button class="tb '+(e.ov_rid==="SI"?"x":"o")+'" data-ov-rid="'+esc(e.m)+'" style="width:28px;height:16px" title="BDG ridotto" onclick="event.stopPropagation()"><span class="tk" style="width:10px;height:10px;top:3px"></span></button></td>';h+='<td style="text-align:center"><button class="tb '+(e.ov_wg==="SI"?"x":"o")+'" data-ov-wg="'+esc(e.m)+'" style="width:28px;height:16px" title="Workgame" onclick="event.stopPropagation()"><span class="tk" style="width:10px;height:10px;top:3px"></span></button></td>';}
    h+='<td style="text-align:center"><button class="tb '+(psOn?"x":"o")+'" data-ps="'+esc(e.m)+'" style="width:28px;height:16px" onclick="event.stopPropagation()"><span class="tk" style="width:10px;height:10px;top:3px"></span></button></td>';
    if(REGION!=="italia")h+='<td style="text-align:center;padding:1px">'+(psOn?'<span style="color:#6b6560;font-size:10px" title="Premio sospeso">—</span>':(e.mp&&e.mp.indexOf("@")>0?'<button class="exp-btn" onclick="event.stopPropagation();sendOneEmployeeMail(\''+esc(e.m)+'\')" style="padding:2px 7px;font-size:11px;min-width:0" title="Apri email per '+esc(e.n)+'">&#128231;</button>':'<span style="color:#6b6560;font-size:10px">—</span>'))+'</td>';
    h+='<td style="text-align:center;padding:1px">'+pdfRowBtn(e,psOn)+'</td>';
    h+="</tr>"});
  h+="</tbody></table></div><div id='cd'></div>";
  document.getElementById("p0").innerHTML=h+monitorBlockHtml();
  document.getElementById("cq").oninput=function(){cF.q=this.value;var el=this,pos=el.selectionStart;rC();var el2=document.getElementById("cq");if(el2){el2.focus();el2.selectionStart=el2.selectionEnd=pos}};
  document.getElementById("cj").onchange=function(){cF.j=this.value;rC()};
  document.getElementById("cs").onchange=function(){cF.s=this.value;rC()};
  document.querySelectorAll("#ctbl th[data-col]").forEach(function(th){th.onclick=function(){var c=th.getAttribute("data-col");if(cSort.col===c)cSort.dir*=-1;else{cSort.col=c;cSort.dir=c==="si_m"?1:-1}rC()}});
  document.querySelectorAll("#p0 tr.ck").forEach(function(row){row.onclick=function(){
    var mm=row.getAttribute("data-m"),emp;for(var j=0;j<E.length;j++){if(E[j].m===mm){emp=E[j];break}}if(!emp)return;
    var rr=gR(emp),cu=emp.cu||"EUR",d='<div class="dp"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><div><div style="font-size:16px;font-weight:700;color:#2c2925">'+esc(emp.n)+" "+esc(emp.c)+'</div><div style="font-size:12px;color:#8a8680">'+esc(emp.m)+" \u00b7 "+esc(emp.s)+" \u00b7 "+esc(emp.f||emp.j)+'</div></div><button style="background:none;border:none;font-size:18px;cursor:pointer;color:#b0a99f" onclick="document.getElementById(\'cd\').innerHTML=\'\'">&#10005;</button></div>';
    rr.forEach(function(r){d+='<div class="rs"><span class="'+(r.t==="success"?"bg-s":r.t==="fail"?"bg-f":r.t==="warn"?"bg-w":"bg-i")+'">'+(r.t==="success"?"\u2713":r.t==="fail"?"\u2717":"!")+'</span><span style="font-size:12px;line-height:1.4">'+r.x+"</span></div>"});
    d+='<div style="margin-top:12px;padding:14px;background:#2c2925;border-radius:6px;display:flex;justify-content:space-between;align-items:center"><div style="font-size:9px;color:#a09a92;text-transform:uppercase;letter-spacing:2px">Totale</div><div style="font-size:22px;font-weight:800;color:#c9a96e">'+fc(calcE(emp),cu)+"</div></div></div>";
    document.getElementById("cd").innerHTML=d}});
  // PS toggle bindings - preserve scroll position
  document.querySelectorAll("button[data-ps]").forEach(function(btn){btn.onclick=function(ev){
    ev.stopPropagation();var m=btn.getAttribute("data-ps");
    var sw=document.querySelector(".scroll-wrap");var scrollTop=sw?sw.scrollTop:0;
    for(var j=0;j<E.length;j++){if(E[j].m===m){E[j].ps=E[j].ps==="SI"?"NO":"SI";break}}
    rC();
    var sw2=document.querySelector(".scroll-wrap");if(sw2)sw2.scrollTop=scrollTop}});
  function _ovToggle(attr,prop){document.querySelectorAll("button["+attr+"]").forEach(function(btn){btn.onclick=function(ev){ev.stopPropagation();var m=btn.getAttribute(attr);var sw=document.querySelector(".scroll-wrap");var scrollTop=sw?sw.scrollTop:0;for(var j=0;j<E.length;j++){if(E[j].m===m){E[j][prop]=E[j][prop]==="SI"?"NO":"SI";break}}rC();var sw2=document.querySelector(".scroll-wrap");if(sw2)sw2.scrollTop=scrollTop}});}
  _ovToggle("data-ov-b100","ov_b100");
  _ovToggle("data-ov-rid","ov_rid");
  _ovToggle("data-ov-wg","ov_wg");
}
try{ rC(); }catch(_e){ try{_afterScripts(rC)}catch(_e2){} }
try{ updateAggiunteTabVisibility(); }catch(_e){ try{_afterScripts(updateAggiunteTabVisibility)}catch(_e2){} }

// === EXPORT EXCEL (matching TESTATA template) ===
// Colonne «matrice Subscription» in coda agli Excel mensili (da gen. 2027). Mai in mezzo alle colonne storiche:
// chi legge il file per posizione (HR, statistiche) non slitta. Valori in valuta locale, dopo malattia dove indicato.
function subExportHeaders(){
  return subNewActive()?["BDG PRE-MATRICE SUBSCRIPTION","SUBSCRIPTION TARGET","SUBSCRIPTION RISULTATO","% RAGG. TARGET SUBSCRIPTION","COEFF. SUBSCRIPTION","RIDUZIONE SUBSCRIPTION","COEFF. INVENTARI"]:[];
}
function subExportValues(e){
  if(!subNewActive())return [];
  var st=premioSteps(e),ap=MODE==="consuntivo"&&subApplies(e)&&isOn(e.j,"rb"),si=ap?subInfo(e.si):null;
  return [
    isOn(e.j,"rb")?st.bdgRaw:"",
    si&&si.target>0?si.target:"",
    si&&si.rate>0?si.rate:"",
    si&&si.has?si.ratio:"",
    ap?(si.has?st.subC:1):"",
    ap?Math.round((st.bdgRaw-st.bdgSub)*st.sm*100)/100:"",
    st.invPct!=null?st.invPct:""
  ];
}
function exportExcel(){
  var headers=["MONTH","STORE ID","DESCR FILIALE","MATRICOLA DIPENDENTE","COGNOME","NOME","TIPO CONTRATTO","JOB","RML","CONCATENA","IMPORTO BDG","IMPORTO BDG1","BDG","FIELD COACH","FIELD","STORE ID2","DESCR FILIALE2","CF","TOTALE STIPENDIO COSTO AZIENDA","TOTALE INCENTIVO LORDO","TOTALE INCENTIVO COSTO AZIENDA","RISULTATO PREMIO BDG (LORDO)","RISULTATO PREMIO BDG (NETTO)","RISULTATO PREMIO DIGITAL","RISULTATO SHOPPER YIELD","RISULTATO NUOVE PRIVILEGE","RISULTATO SAS","RISULTATO DCC","RISULTATO CUSTOMER SERVICE","RISULTATO ARTICOLI INCENTIVATI","MALATTIE","VISUAL IN STORE","TOTALE INCENTIVO LORDO","TOTALE INCENTIVO NETTO","TOTALE INCENTIVO COSTO AZIENDA","TARGET TOP SA","FATTURATO PERSONALE CY TOP SA","INCENTIVO TOP SALES ADVISOR","INCENTIVO SEMESTRALE","TOTALE INCENTIVO EROGATO (LC)","TOTALE INCENTIVO EROGATO (EURO)","TOTALE COSTO AZIENDA","TOP SALES ADVISOR","ENTE","RML EURO","RISULTATO PREMIO BDG (LORDO) EURO","RISULTATO PREMIO BDG (NETTO) EURO","RISULTATO PREMIO DIGITAL EURO","RISULTATO SHOPPER YIELD EURO","RISULTATO NUOVE PRIVILEGE EURO","RISULTATO SAS EURO","RISULTATO DCC EURO","RISULTATO CUSTOMER SERVICE EURO","RISULTATO ARTICOLI INCENTIVATI EURO","VISUAL IN STORE EURO","MALATTIE","DOPPIO BDG","DOPPIO BDG LC","DOPPIO BDG EURO","TOP SALES ADVISOR EURO","SEMESTRALE EURO",
    // Massimali erogabili (premio se tutti i target raggiunti al 100%, senza riduzione malattia)
    "MASSIMALE BDG","MASSIMALE DIGITAL","MASSIMALE SHOPPER YIELD","MASSIMALE NUOVE PRIVILEGE","MASSIMALE SAS","MASSIMALE DCC","MASSIMALE CUSTOMER SERVICE","MASSIMALE ARTICOLI INCENTIVATI","MASSIMALE VISUAL IN STORE","MASSIMALE TOTALE",
    "MASSIMALE BDG EURO","MASSIMALE DIGITAL EURO","MASSIMALE SHOPPER YIELD EURO","MASSIMALE NUOVE PRIVILEGE EURO","MASSIMALE SAS EURO","MASSIMALE DCC EURO","MASSIMALE CUSTOMER SERVICE EURO","MASSIMALE ARTICOLI INCENTIVATI EURO","MASSIMALE VISUAL IN STORE EURO","MASSIMALE TOTALE EURO",
    // % occupazione dall'anagrafica HR: 100 = full-time, <100 = part-time (vuoto = dato non presente)
    "% OCCUPAZIONE"
  ].concat(subExportHeaders()).concat(["MATRICOLA BASE","TIPO ASSEGNAZIONE"]); // ultime due colonne: ID Workday della persona e tipo (vuoto / SOLO BDG / NEGOZIO INDIPENDENTE), vedi secTipoLabel
  var rows=[headers];
  E.forEach(function(e){
    if(e.ps==="SI")return;
    var sm=sickMult(e.ml),ex=e.ex||1;
    var rbCalc=isOn(e.j,"rb")?getVal(e,"rb")*sm:0;
    var rb=e.ibFromAY?0:rbCalc;
    var rbn=e.ibFromAY?rbCalc:0;
    var rd=isOn(e.j,"rd")?getVal(e,"rd")*sm:0;
    var rs=isOn(e.j,"rs")?getVal(e,"rs")*sm:0;
    var rp=isOn(e.j,"rp")?getVal(e,"rp")*sm:0;
    var rsa=isOn(e.j,"rsa")?getVal(e,"rsa")*sm:0;
    var rdc=isOn(e.j,"rdc")?getVal(e,"rdc")*sm:0;
    var rcs=isOn(e.j,"rcs")?(getVal(e,"rcs")||0)*sm:0;
    var ra=PARAMS.artEnabled&&isOn(e.j,"ra")?getVal(e,"ra")*sm:0;
    var vi=(getVal(e,"vi")||0)*sm,pq=isOn(e.j,"pq")?(getVal(e,"pq")||0)*sm:0;
    var wg=workgameAmt(e);
    var at=aggTotal(e.m);
    // Add aggiunte per-KPI
    var ag=AGG[e.m]||{};
    rb+=(ag.rb||0);rbn+=(ag.rbn||0);rd+=(ag.rd||0);rs+=(ag.rs||0);rp+=(ag.rp||0);rsa+=(ag.rsa||0);rdc+=(ag.rdc||0);rcs+=(ag.rcs||0);ra+=(ag.ra||0);pq+=(ag.pq||0);vi+=(ag.vi||0);
    var totLordo=rb+rbn+rd+rs+rp+rsa+rdc+rcs+ra+vi+pq+wg;
    var totLC=totLordo;var totEUR=totLC*ex;
    // ── Massimali: ogni KPI calcolato in preventivo (target=100%, sm=1) ─────
    var _savedMode=MODE;
    var mRb=0,mRd=0,mRs=0,mRp=0,mRsa=0,mRdc=0,mRcs=0,mRa=0,mVi=0;
    try{
      MODE="preventivo";
      mRb=isOn(e.j,"rb")&&!e.ibFromAY?getVal(e,"rb"):0;
      mRd=isOn(e.j,"rd")?getVal(e,"rd"):0;
      mRs=isOn(e.j,"rs")?getVal(e,"rs"):0;
      mRp=isOn(e.j,"rp")?getVal(e,"rp"):0;
      mRsa=isOn(e.j,"rsa")?getVal(e,"rsa"):0;
      mRdc=isOn(e.j,"rdc")?getVal(e,"rdc"):0;
      mRcs=isOn(e.j,"rcs")?(getVal(e,"rcs")||0):0;
      mRa=PARAMS.artEnabled&&isOn(e.j,"ra")?getVal(e,"ra"):0;
      mVi=getVal(e,"vi")||0;
    }catch(ex2){}finally{MODE=_savedMode;}
    var mTot=mRb+mRd+mRs+mRp+mRsa+mRdc+mRcs+mRa+mVi;
    var r=[
      CFG_MONTH,                 // MONTH
      e.si,                     // STORE ID
      e.s,                      // DESCR FILIALE
      e.m,                      // MATRICOLA
      e.c,                      // COGNOME
      e.n,                      // NOME
      e.j,                      // TIPO CONTRATTO (using job as proxy)
      e.f||e.j,                 // JOB
      e.rl,                     // RML
      e.si+"_"+e.m,             // CONCATENA
      e.ib,                     // IMPORTO BDG
      e.ib,                     // IMPORTO BDG1
      e.ib,                     // BDG
      e.fc,                     // FIELD COACH
      "",                       // FIELD
      e.si,                     // STORE ID2
      e.s,                      // DESCR FILIALE2
      "",                       // CF
      0,                        // TOT STIPENDIO COSTO AZIENDA
      totLordo,                 // TOT INCENTIVO LORDO
      0,                        // TOT INCENTIVO COSTO AZIENDA
      rb,                       // RISULTATO BDG LORDO
      rbn,                      // RISULTATO BDG NETTO
      rd,                       // RISULTATO DIGITAL
      rs,                       // RISULTATO SY
      rp,                       // RISULTATO PRIVILEGE
      rsa,                      // RISULTATO SAS
      rdc,                      // RISULTATO DCC
      rcs,                      // RISULTATO CS
      ra,                       // RISULTATO ARTICOLI
      e.ml||0,                  // MALATTIE
      vi,                       // VISUAL IN STORE
      totLordo,                 // TOT INCENTIVO LORDO (repeat)
      0,                        // TOT INCENTIVO NETTO
      0,                        // TOT INCENTIVO COSTO AZIENDA
      0,                        // TARGET TOP SA
      0,                        // FATTURATO PERSONALE CY
      0,                        // INCENTIVO TOP SA
      0,                        // INCENTIVO SEMESTRALE
      totLC,                    // TOT EROGATO LC
      totEUR,                   // TOT EROGATO EURO
      0,                        // TOT COSTO AZIENDA
      0,                        // TOP SALES ADVISOR
      e.en||210,                // ENTE
      e.rl*ex,                  // RML EURO
      rb*ex,                    // BDG LORDO EURO
      rbn*ex,                   // BDG NETTO EURO
      rd*ex,                    // DIGITAL EURO
      rs*ex,                    // SY EURO
      rp*ex,                    // PRIVILEGE EURO
      rsa*ex,                   // SAS EURO
      rdc*ex,                   // DCC EURO
      rcs*ex,                   // CS EURO
      ra*ex,                    // ARTICOLI EURO
      vi*ex,                    // VISUAL EURO
      e.ml||0,                  // MALATTIE (repeat)
      0,                        // DOPPIO BDG
      0,                        // DOPPIO BDG LC
      0,                        // DOPPIO BDG EURO
      0,                        // TOP SA EURO
      0,                        // SEMESTRALE EURO
      // Massimali LC
      mRb, mRd, mRs, mRp, mRsa, mRdc, mRcs, mRa, mVi, mTot,
      // Massimali EURO
      mRb*ex, mRd*ex, mRs*ex, mRp*ex, mRsa*ex, mRdc*ex, mRcs*ex, mRa*ex, mVi*ex, mTot*ex,
      occExport(e)              // % OCCUPAZIONE (100 = full-time)
    ].concat(subExportValues(e)).concat([secMatrBase(e),secTipoLabel(e)]); // MATRICOLA BASE, TIPO ASSEGNAZIONE
    rows.push(r);
  });
  var ws=XLSX.utils.aoa_to_sheet(rows);
  var wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,"Consuntivo");
  XLSX.writeFile(wb,"Incentivi_"+MODE+"_"+getPdfSubfolder().fileBase+".xlsx");
}

function exportExcelConsuntivoIT(){
  var headers=["MONTH","STORE ID","DESCR FILIALE","MATRICOLA DIPENDENTE","COGNOME","NOME","JOB","RML","IMPORTO BDG","IMPORTO BDG1","BDG","RISULTATO PREMIO BDG (LORDO)","RISULTATO PREMIO BDG (NETTO)","RISULTATO PREMIO DIGITAL","RISULTATO SHOPPER YIELD","RISULTATO NUOVE PRIVILEGE","RISULTATO SAS","RISULTATO DCC","RISULTATO CUSTOMER SERVICE","RISULTATO ARTICOLI INCENTIVATI","MALATTIE","VISUAL IN STORE","% OCCUPAZIONE"].concat(subExportHeaders());
  var rows=[headers];
  E.forEach(function(e){
    if(e.ps==="SI")return;
    var sm=sickMult(e.ml);
    var rbCalc=isOn(e.j,"rb")?getVal(e,"rb")*sm:0;
    var rb=e.ibFromAY?0:rbCalc;
    var rbn=e.ibFromAY?rbCalc:0;
    // Workgame: nessun codice payroll dedicato — segue il BDG: cod. 225 (PREMIO DI RISULTATO,
    // colonna BDG LORDO) oppure, per chi ha il BDG in TRASFERTE (ibFromAY), cod. 380 (colonna
    // BDG NETTO). Stessa logica di exportTracciatoPagamenti(). Prima per ibFromAY veniva escluso.
    if(!e.ibFromAY)rb+=workgameAmt(e);else rbn+=workgameAmt(e);
    var rd=isOn(e.j,"rd")?getVal(e,"rd")*sm:0;
    var rs=isOn(e.j,"rs")?getVal(e,"rs")*sm:0;
    var rp=isOn(e.j,"rp")?getVal(e,"rp")*sm:0;
    var rsa=isOn(e.j,"rsa")?getVal(e,"rsa")*sm:0;
    var rdc=isOn(e.j,"rdc")?getVal(e,"rdc")*sm:0;
    var rcs=isOn(e.j,"rcs")?(getVal(e,"rcs")||0)*sm:0;
    var ra=PARAMS.artEnabled&&isOn(e.j,"ra")?getVal(e,"ra")*sm:0;
    var vi=(getVal(e,"vi")||0)*sm;
    var ag=AGG[e.m]||{};
    rb+=(ag.rb||0);rbn+=(ag.rbn||0);rd+=(ag.rd||0);rs+=(ag.rs||0);rp+=(ag.rp||0);rsa+=(ag.rsa||0);rdc+=(ag.rdc||0);rcs+=(ag.rcs||0);ra+=(ag.ra||0);vi+=(ag.vi||0);
    rows.push([CFG_MONTH,e.si,e.s,e.m,e.c,e.n,e.f||e.j,e.rl,e.ib,e.ib,e.ib,rb,rbn,rd,rs,rp,rsa,rdc,rcs,ra,e.ml||0,vi,occExport(e)].concat(subExportValues(e)));
  });
  var ws=XLSX.utils.aoa_to_sheet(rows);
  var wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,"Consuntivo");
  XLSX.writeFile(wb,"Incentivi_consuntivo_"+getPdfSubfolder().fileBase+".xlsx");
}

// ── Dashboard SAS → Fatturato (HTML scaricabile, standalone) ────────────────
// Template generico condiviso tra la versione Negozi e la versione FC+VM:
// riceve colonne/righe già pronte e produce un file .html autosufficiente,
// filtrabile e ordinabile, senza dipendenze esterne (apribile offline).
// ── Export SAS → Fatturato (JSON, per import nel progetto statistiche) ────
// La dashboard filtrabile vive ora in statistiche; qui produciamo solo il
// JSON con lo schema concordato (meta + columns + rows).
function _downloadJson(payload,filename){
  var blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json;charset=utf-8"});
  var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=filename;
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(a.href);},2000);
}

// Export SAS → Fatturato per negozio (mensile, consuntivo, da luglio 2026)
function exportSasJsonStores(){
  var storeNames={},storeEx={};
  E.forEach(function(e){if(e.si){if(!storeNames[e.si])storeNames[e.si]=e.s||String(e.si);if(storeEx[e.si]===undefined)storeEx[e.si]=e.ex||1;}});
  var sids=Object.keys(storeNames).filter(function(sid){
    if(storeIsUSA(sid))return false; // USA non usa la matrice SAS
    var info=storeSasInfo(sid);
    return info.active&&(info.to>0||info.base>0);
  });
  if(!sids.length){alert("Nessun negozio con dati SAS+fatturato disponibili.\nCarica Target, Risultati BDG e SAS dal tab Fonti Dati.");return;}
  var rows=sids.map(function(sid){
    var info=storeSasInfo(sid);
    var tg=D.t[sid]||{},cn=D.c[sid]||{};
    var ex=storeEx[sid]||1; // conversione in EUR: i dati grezzi (D.t/D.c) sono nella valuta del negozio
    var pctBase=info.to>0?info.base/info.to:0; // include l'esubero fatturato (solo il SAS resta escluso), NON tocca actual
    var pctFinal=info.pct;
    var determinante=pctBase<PARAMS.bdg100&&pctFinal>=PARAMS.bdg100;
    var esito=pctFinal>=PARAMS.bdg100?"full":(isRidottoStore(sid)?"ridotto":"none");
    var esitoLabel=esito==="full"?"Pieno":(esito==="ridotto"?"Ridotto 60%":"Nessuno");
    // Riserva SAS mese prec. consumata PRIMA per colmare il gap (vedi sasReserveCalc):
    // quanto ne è stato usato si ricava così, stessa formula delle lettere (v9.45+).
    var resInUsed=Math.min(info.reserveIn||0,info.used||0);
    return{sid:sid,name:storeNames[sid],target:Math.round(info.to*ex),
      // actual = consuntivo PURO (esubero escluso, coerente con l'export fcvm): invariante
      // pctFinal*target = actual+esubero+applied (arrotondamenti a parte).
      actual:Math.round((cn.sc||0)*ex),pctBase:pctBase,
      esubero:Math.round((cn.es||0)*ex),targetSY:tg.sy!=null?Math.round(tg.sy*ex*100)/100:null,resultSY:cn.sy!=null?Math.round(cn.sy*ex*100)/100:null,
      sasValue:Math.round((info.sasv||0)*ex),recPct:info.pctMatrix!=null?Math.round(info.pctMatrix*100):null,
      recValue:Math.round((info.recognized||0)*ex),applied:Math.round((info.used||0)*ex),
      esuberoSasPrec:Math.round((info.reserveIn||0)*ex),esuberoSasPrecUsed:Math.round(resInUsed*ex),
      sasReserveNext:Math.round((info.reserveOut||0)*ex),pctFinal:pctFinal,
      esito:esito,esitoLabel:esitoLabel,determinante:determinante};
  });
  var columns=[
    {key:"sid",label:"Store ID",type:"mono"},
    {key:"name",label:"Negozio",type:"text"},
    {key:"target",label:"Target",type:"eur"},
    {key:"actual",label:"Consuntivo",type:"eur"},
    {key:"esubero",label:"Esub. prec.",type:"eur-dash0"},
    {key:"targetSY",label:"Target SY",type:"dec1"},
    {key:"resultSY",label:"Risultato SY",type:"dec1"},
    {key:"pctBase",label:"% senza SAS",type:"pctbar"},
    {key:"sasValue",label:"Valore SAS",type:"eur-muted"},
    {key:"recPct",label:"Riconosciuto",type:"pct0"},
    {key:"recValue",label:"Valore ricon.",type:"eur-muted-dash0"},
    {key:"applied",label:"Applicato",type:"eur-dash0"},
    {key:"esuberoSasPrec",label:"Riserva SAS prec.",type:"eur-dash0"},
    {key:"esuberoSasPrecUsed",label:"Riserva SAS prec. usata",type:"eur-dash0"},
    {key:"sasReserveNext",label:"Riserva SAS riportata",type:"eur-dash0"},
    {key:"pctFinal",label:"% finale",type:"pctbar-badge"},
    {key:"esito",label:"Esito",type:"esitochip"}
  ];
  var payload={
    meta:{kind:"negozi",title:"SAS → Fatturato",
      subtitle:"Negozi "+(REGION==="italia"?"Italia":"International")+" — Consuntivo "+getMonthYearLabel(),
      generatedAt:new Date().toISOString(),source:"BoggiIncentivi",schemaVersion:2},
    columns:columns,
    rows:rows
  };
  _downloadJson(payload,"sas_negozi_"+_sessionFileTag()+".json");
}

// Export SAS → Fatturato per area Field Coach/VM (FC+VM, consuntivo, da luglio 2026)
function exportSasJsonFcvm(){
  var pool=getFcVmPool();
  if(!pool.length){alert("Nessun dato FC+VM caricato.");return;}
  var rows=pool.map(function(emp){
    var r=calcFcVmPremio(emp.m);
    var pureCons=(r.totCons||0)-(r.totSasUsed||0);
    var pctBase=r.totTarget>0?(pureCons+(r.totEsubero||0))/r.totTarget:0;
    var pctFinal=r.pct||0;
    var determinante=pctBase<FCVM_PARAMS.soglia100&&pctFinal>=FCVM_PARAMS.soglia100;
    var esitoMap={full:["full","Pieno"],partial:["ridotto","Ridotto 60%"],partial_nosy:["none","Soglia/no SY"],none:["none","Nessuno"],sospeso:["none","Sospeso"],preventivo:["none","—"]};
    var em=esitoMap[r.esito]||["none",r.esito];
    // Riserva SAS mese prec. consumata PRIMA per colmare il gap (vedi sasReserveCalc):
    // quanto ne è stato usato si ricava così, stessa formula delle lettere (v9.45+).
    var resInUsed=Math.min(r.totSasReserveIn||0,r.totSasUsed||0);
    return{name:emp.n+" "+emp.c,role:emp.j,nStores:(r.stores||[]).length,target:Math.round(r.totTarget||0),
      // actual = consuntivo PURO (esubero e SAS esclusi): invariante
      // pctFinal*target = actual+esubero+applied (arrotondamenti a parte).
      actual:Math.round(pureCons),esubero:Math.round(r.totEsubero||0),targetSY:r.syLyArea!=null?r.syLyArea:null,resultSY:r.syAreaCy!=null?r.syAreaCy:null,
      // sasAreaValRaw/sasAreaPctMatrix da calcFcVmPremio: già 0/null se l'area ha SAS escluso (tutti i negozi "Escludi SAS")
      pctBase:pctBase,sasValue:Math.round(r.sasAreaValRaw||0),
      recPct:r.sasAreaPctMatrix!=null?Math.round(r.sasAreaPctMatrix*100):null,
      recValue:Math.round(r.totSasRec||0),applied:Math.round(r.totSasUsed||0),
      esuberoSasPrec:Math.round(r.totSasReserveIn||0),esuberoSasPrecUsed:Math.round(resInUsed),
      sasReserveNext:Math.round(r.totSasReserveOut||0),pctFinal:pctFinal,
      esito:em[0],esitoLabel:em[1],determinante:determinante};
  });
  var columns=[
    {key:"name",label:"Nome",type:"text"},
    {key:"role",label:"Ruolo",type:"mono"},
    {key:"nStores",label:"N. Negozi",type:"int"},
    {key:"target",label:"Target Area",type:"eur"},
    {key:"actual",label:"Consuntivo Area",type:"eur"},
    {key:"esubero",label:"Esub. prec.",type:"eur-dash0"},
    {key:"targetSY",label:"SY LY (rif.)",type:"dec1"},
    {key:"resultSY",label:"SY CY",type:"dec1"},
    {key:"pctBase",label:"% senza SAS",type:"pctbar"},
    {key:"sasValue",label:"Valore SAS",type:"eur-muted"},
    {key:"recPct",label:"Riconosciuto",type:"pct0"},
    {key:"recValue",label:"Valore ricon.",type:"eur-muted-dash0"},
    {key:"applied",label:"Applicato",type:"eur-dash0"},
    {key:"esuberoSasPrec",label:"Riserva SAS prec.",type:"eur-dash0"},
    {key:"esuberoSasPrecUsed",label:"Riserva SAS prec. usata",type:"eur-dash0"},
    {key:"sasReserveNext",label:"Riserva SAS riportata",type:"eur-dash0"},
    {key:"pctFinal",label:"% finale",type:"pctbar-badge"},
    {key:"esito",label:"Esito",type:"esitochip"}
  ];
  var payload={
    meta:{kind:"fcvm",title:"SAS → Fatturato",
      subtitle:"Field Coach + VM — Consuntivo "+getMonthYearLabel(),
      generatedAt:new Date().toISOString(),source:"BoggiIncentivi",schemaVersion:2},
    columns:columns,
    rows:rows
  };
  _downloadJson(payload,"sas_fcvm_"+_sessionFileTag()+".json");
}

// Info Subscription di un negozio per il JSON statistiche (null se la matrice non vale: prima di gen. 2027, Dept, USA, ruoli senza Privilege)
function _statsSub(sid,k){
  if(!subNewActive())return null;
  var emp=null;for(var i=0;i<E.length;i++){if(String(E[i].si)===String(sid)&&subApplies(E[i])){emp=E[i];break;}}
  if(!emp)return null;
  var si=subInfo(sid);
  if(!si.has)return k==="status"?"nodata":null;
  return k==="status"?"applied":(k==="target"?si.target:(k==="rate"?si.rate:(k==="ratio"?si.ratio:(k==="coeff"?si.coeff:null))));
}
// ── Export dati JSON per statistiche esterne (schema concordato col progetto statistiche,
// bottone "Esporta dati JSON per statistiche") ─────────────────────────────────────────────
// Export indipendente da exportSasJsonStores/Fcvm (che restano invariati): stessa base di
// calcolo (storeSasInfo/isRidottoStore/calcFcVmPremio, coerenza con i tab) ma con lo schema
// concordato 28/08/2026 — aggiunge parachuteOk/syLastYear/targetQty/resultQty (negozi).
// C'è un solo campo esubero nell'app (D.c[sid].es, vedi src/32-import-xlsx): è il riporto
// dal mese PRECEDENTE (non un dato "di questo mese" — confermato da import USA "esubero
// mese precedente" e dal box lettera "carry-over mese precedente"), quindi esposto SOLO
// come esuberoPrec (niente alias "esubero" duplicato, tolto il 28/08/2026 su segnalazione
// del consumer esterno che lo trovava sempre identico). esuberoPrecUsed è sempre uguale a
// esuberoPrec perché l'app non traccia un "usato parziale" per il fatturato (a differenza
// della riserva SAS): l'esubero si somma sempre per intero, senza cap/riserva residua
// (comportamento confermato intenzionale, 25/08/2026).
// Export per negozio (mensile, consuntivo, da luglio 2026)
function exportStatsJsonStores(){
  var storeNames={},storeEx={};
  E.forEach(function(e){if(e.si){if(!storeNames[e.si])storeNames[e.si]=e.s||String(e.si);if(storeEx[e.si]===undefined)storeEx[e.si]=e.ex||1;}});
  var sids=Object.keys(storeNames).filter(function(sid){
    if(storeIsUSA(sid))return false; // USA non usa la matrice SAS
    var info=storeSasInfo(sid);
    return info.active&&(info.to>0||info.base>0);
  });
  if(!sids.length){alert("Nessun negozio con dati SAS+fatturato disponibili.\nCarica Target, Risultati BDG e SAS dal tab Fonti Dati.");return;}
  var rows=sids.map(function(sid){
    var info=storeSasInfo(sid);
    var tg=D.t[sid]||{},cn=D.c[sid]||{};
    var ex=storeEx[sid]||1;
    var pctBase=info.to>0?info.base/info.to:0;
    var pctFinal=info.pct;
    var determinante=pctBase<PARAMS.bdg100&&pctFinal>=PARAMS.bdg100;
    var esito=pctFinal>=PARAMS.bdg100?"full":(isRidottoStore(sid)?"ridotto":"none");
    var esitoLabel=esito==="full"?"Pieno":(esito==="ridotto"?"Ridotto 60%":"Nessuno");
    var resInUsed=Math.min(info.reserveIn||0,info.used||0);
    var esuberoPrec=Math.round((cn.es||0)*ex);
    var dp=isD(sid);
    // parachuteOk: confronto nudo, indipendente dalla fascia 60-100% (può risultare true/false
    // anche quando il salvagente non è rilevante, es. negozio già al target). Stessa formula
    // di isRidottoStore ma senza il gate sulla fascia — vedi src/88-calc-engine isRidottoStore.
    var syLy=MONTHLY_SYLY[sid];
    // Coefficiente Inventari (da ott. 2026, solo SM/VSM): "applied" = coefficiente applicato,
    // "nodata" = si applicherebbe ma il negozio non ha un risultato (es. senza task inviati),
    // "na" = nessun SM/VSM nel negozio (o USA). null = coefficiente non ancora attivo nel mese.
    var demActive=typeof demoltActive==="function"&&demoltActive();
    var demR=demActive?DEMOLT_RESULT_STORE[String(sid)]:null;
    var demApplies=demActive&&E.some(function(e){return String(e.si)===String(sid)&&demoltAppliesStore(e);});
    var demStatus=!demActive?null:(!demApplies?"na":(demR&&demR.pct!=null?"applied":"nodata"));
    var parachuteOk=dp?((tg.qt||0)>0&&(cn.qc||0)>=(tg.qt||0)):((cn.sy||0)>(syLy||0)&&(syLy||0)>0);
    return{kind:"negozi",sid:sid,name:storeNames[sid],target:Math.round(info.to*ex),
      actual:Math.round((cn.sc||0)*ex),pctBase:pctBase,
      esuberoPrec:esuberoPrec,esuberoPrecUsed:esuberoPrec,
      targetSY:tg.sy!=null?Math.round(tg.sy*ex*100)/100:null,resultSY:cn.sy!=null?Math.round(cn.sy*ex*100)/100:null,
      targetQty:dp?(tg.qt||0):null,resultQty:dp?(cn.qc||0):null,
      syLastYear:dp?null:(syLy!=null?Math.round(syLy*ex*100)/100:null),
      parachuteOk:parachuteOk,
      sasValue:Math.round((info.sasv||0)*ex),recPct:info.pctMatrix!=null?Math.round(info.pctMatrix*100):null,
      recValue:Math.round((info.recognized||0)*ex),applied:Math.round((info.used||0)*ex),
      esuberoSasPrec:Math.round((info.reserveIn||0)*ex),esuberoSasPrecUsed:Math.round(resInUsed*ex),
      sasReserveNext:Math.round((info.reserveOut||0)*ex),pctFinal:pctFinal,
      esito:esito,esitoLabel:esitoLabel,determinante:determinante,
      demoltStatus:demStatus,demoltPct:demStatus==="applied"?demR.pct:null,
      demoltCompl:demStatus==="applied"&&demR.compl!=null?demR.compl:null,
      demoltAcc:demStatus==="applied"&&demR.acc!=null?demR.acc:null,
      subStatus:_statsSub(sid,"status"),subTarget:_statsSub(sid,"target"),subRate:_statsSub(sid,"rate"),subRatio:_statsSub(sid,"ratio"),subCoeff:_statsSub(sid,"coeff")};
  });
  var columns=[
    {key:"kind",label:"Tipo",type:"mono"},
    {key:"sid",label:"Store ID",type:"mono"},
    {key:"name",label:"Negozio",type:"text"},
    {key:"target",label:"Target",type:"eur"},
    {key:"actual",label:"Consuntivo",type:"eur"},
    {key:"esuberoPrec",label:"Esub. riportato dal mese prec. (unico dato disponibile — non esiste un secondo valore \"generato questo mese\")",type:"eur-dash0"},
    {key:"esuberoPrecUsed",label:"Esub. prec. usato (= esuberoPrec, sempre integrale: l'app non traccia un usato parziale)",type:"eur-dash0"},
    {key:"targetSY",label:"Target SY",type:"dec1"},
    {key:"resultSY",label:"Risultato SY",type:"dec1"},
    {key:"targetQty",label:"Target Qty (solo dept, pezzi)",type:"int"},
    {key:"resultQty",label:"Risultato Qty (solo dept, pezzi)",type:"int"},
    {key:"syLastYear",label:"SY anno precedente (solo negozi normali)",type:"dec1"},
    {key:"parachuteOk",label:"Salvagente 60% — confronto OK",type:"bool"},
    {key:"pctBase",label:"% senza SAS",type:"pctbar"},
    {key:"sasValue",label:"Valore SAS",type:"eur-muted"},
    {key:"recPct",label:"Riconosciuto",type:"pct0"},
    {key:"recValue",label:"Valore ricon.",type:"eur-muted-dash0"},
    {key:"applied",label:"Applicato",type:"eur-dash0"},
    {key:"esuberoSasPrec",label:"Riserva SAS prec.",type:"eur-dash0"},
    {key:"esuberoSasPrecUsed",label:"Riserva SAS prec. usata",type:"eur-dash0"},
    {key:"sasReserveNext",label:"Riserva SAS riportata",type:"eur-dash0"},
    {key:"pctFinal",label:"% finale",type:"pctbar-badge"},
    {key:"esito",label:"Esito",type:"esitochip"},
    {key:"demoltPct",label:"Coef. Inventari (SM/VSM)",type:"pct0"},
    {key:"demoltCompl",label:"Inventari — % completamento",type:"pct0"},
    {key:"demoltAcc",label:"Inventari — Accuracy",type:"pct0"},
    {key:"subStatus",label:"Matrice Subscription — stato (applied/nodata; vuoto = non applicabile o prima di gen. 2027)",type:"text"},
    {key:"subTarget",label:"Subscription rate — target",type:"pct0"},
    {key:"subRate",label:"Subscription rate — risultato",type:"pct0"},
    {key:"subRatio",label:"Subscription — % raggiungimento target",type:"pct0"},
    {key:"subCoeff",label:"Coef. Subscription sul BDG",type:"pct0"}
  ];
  var payload={
    meta:{kind:"negozi",title:"Dati per Statistiche",
      subtitle:"Negozi "+(REGION==="italia"?"Italia":"International")+" — Consuntivo "+getMonthYearLabel(),
      generatedAt:new Date().toISOString(),source:"BoggiIncentivi",schemaVersion:3},
    columns:columns,
    rows:rows
  };
  _downloadJson(payload,"stats_negozi_"+_sessionFileTag()+".json");
}

// Export per area Field Coach/VM (FC+VM, consuntivo, da luglio 2026)
function exportStatsJsonFcvm(){
  var pool=getFcVmPool();
  if(!pool.length){alert("Nessun dato FC+VM caricato.");return;}
  var rows=pool.map(function(emp){
    var r=calcFcVmPremio(emp.m);
    var pureCons=(r.totCons||0)-(r.totSasUsed||0);
    var pctBase=r.totTarget>0?(pureCons+(r.totEsubero||0))/r.totTarget:0;
    var pctFinal=r.pct||0;
    var determinante=pctBase<FCVM_PARAMS.soglia100&&pctFinal>=FCVM_PARAMS.soglia100;
    var esitoMap={full:["full","Pieno"],partial:["ridotto","Ridotto 60%"],partial_nosy:["none","Soglia/no SY"],none:["none","Nessuno"],sospeso:["none","Sospeso"],preventivo:["none","—"]};
    var em=esitoMap[r.esito]||["none",r.esito];
    var resInUsed=Math.min(r.totSasReserveIn||0,r.totSasUsed||0);
    var esuberoPrec=Math.round(r.totEsubero||0);
    // Coefficiente Inventari (da ott. 2026, solo FC, riduce solo il premio d'area — non i BDG singoli):
    // "applied" = applicato, "nodata" = FC senza risultato (es. Polonia: nessun dato inventari),
    // "na" = VM o FC con area interamente USA (o coefficiente non attivo → null).
    var demActive=typeof demoltActive==="function"&&demoltActive();
    var demStatus=!demActive?null:(emp.j!=="FC"?"na":(r.demoltDr?"applied":"nodata"));
    // Area interamente USA: gli USA non hanno parametri inventariali (regola a parte, calcUSA) → "non si applica", non "senza dati".
    if(demStatus==="nodata"){
      var _fcSids=Object.keys(FC_MAP).filter(function(sid){var mp=FC_MAP[sid],a=Array.isArray(mp.fc)?mp.fc:(mp.fc?[mp.fc]:[]);return a.indexOf(emp.m)>=0;});
      if(_fcSids.length&&_fcSids.every(function(sid){return storeIsUSA(sid);}))demStatus="na";
    }
    var demExRate=(emp.ex&&emp.ex!==1&&emp.ex>0)?emp.ex:getFcVmExRate(emp.cu);
    return{kind:"fcvm",name:emp.n+" "+emp.c,role:emp.j,nStores:(r.stores||[]).length,target:Math.round(r.totTarget||0),
      actual:Math.round(pureCons),
      esuberoPrec:esuberoPrec,esuberoPrecUsed:esuberoPrec,
      targetSY:r.syLyArea!=null?r.syLyArea:null,resultSY:r.syAreaCy!=null?r.syAreaCy:null,
      syLastYear:r.syLyArea!=null?r.syLyArea:null,
      pctBase:pctBase,sasValue:Math.round(r.sasAreaValRaw||0),
      recPct:r.sasAreaPctMatrix!=null?Math.round(r.sasAreaPctMatrix*100):null,
      recValue:Math.round(r.totSasRec||0),applied:Math.round(r.totSasUsed||0),
      esuberoSasPrec:Math.round(r.totSasReserveIn||0),esuberoSasPrecUsed:Math.round(resInUsed),
      sasReserveNext:Math.round(r.totSasReserveOut||0),pctFinal:pctFinal,
      esito:em[0],esitoLabel:em[1],determinante:determinante,
      demoltStatus:demStatus,demoltPct:demStatus==="applied"?r.demoltDr.pct:null,
      demoltInvio:demStatus==="applied"&&r.demoltDr.invio!=null?r.demoltDr.invio:null,
      demoltCompl:demStatus==="applied"&&r.demoltDr.compl!=null?r.demoltDr.compl:null,
      premioAreaPre:demStatus==="applied"?Math.round((r.demoltPre||0)*demExRate*100)/100:null,
      premioAreaPost:demStatus==="applied"?Math.round((r.premio_eur||0)*100)/100:null};
  });
  var columns=[
    {key:"kind",label:"Tipo",type:"mono"},
    {key:"name",label:"Nome",type:"text"},
    {key:"role",label:"Ruolo",type:"mono"},
    {key:"nStores",label:"N. Negozi",type:"int"},
    {key:"target",label:"Target Area",type:"eur"},
    {key:"actual",label:"Consuntivo Area",type:"eur"},
    {key:"esuberoPrec",label:"Esub. riportato dal mese prec. (unico dato disponibile — non esiste un secondo valore \"generato questo mese\")",type:"eur-dash0"},
    {key:"esuberoPrecUsed",label:"Esub. prec. usato (= esuberoPrec, sempre integrale: l'app non traccia un usato parziale)",type:"eur-dash0"},
    {key:"targetSY",label:"SY LY (rif.)",type:"dec1"},
    {key:"resultSY",label:"SY CY",type:"dec1"},
    {key:"syLastYear",label:"SY anno precedente",type:"dec1"},
    {key:"pctBase",label:"% senza SAS",type:"pctbar"},
    {key:"sasValue",label:"Valore SAS",type:"eur-muted"},
    {key:"recPct",label:"Riconosciuto",type:"pct0"},
    {key:"recValue",label:"Valore ricon.",type:"eur-muted-dash0"},
    {key:"applied",label:"Applicato",type:"eur-dash0"},
    {key:"esuberoSasPrec",label:"Riserva SAS prec.",type:"eur-dash0"},
    {key:"esuberoSasPrecUsed",label:"Riserva SAS prec. usata",type:"eur-dash0"},
    {key:"sasReserveNext",label:"Riserva SAS riportata",type:"eur-dash0"},
    {key:"pctFinal",label:"% finale",type:"pctbar-badge"},
    {key:"esito",label:"Esito",type:"esitochip"},
    {key:"demoltPct",label:"Coef. Inventari (solo FC)",type:"pct0"},
    {key:"demoltInvio",label:"Inventari — % invio area",type:"pct0"},
    {key:"demoltCompl",label:"Inventari — % completamento",type:"pct0"},
    {key:"premioAreaPre",label:"Premio area prima del coef. (EUR)",type:"eur-dash0"},
    {key:"premioAreaPost",label:"Premio area dopo il coef. (EUR)",type:"eur-dash0"}
  ];
  var payload={
    meta:{kind:"fcvm",title:"Dati per Statistiche",
      subtitle:"Field Coach + VM — Consuntivo "+getMonthYearLabel(),
      generatedAt:new Date().toISOString(),source:"BoggiIncentivi",schemaVersion:3},
    columns:columns,
    rows:rows
  };
  _downloadJson(payload,"stats_fcvm_"+_sessionFileTag()+".json");
}

// Esporta la riserva SAS non utilizzata questo mese (round-trip): il file va ricaricato
// il mese successivo tramite "Carica Excel Results" (mensile) — stesso file, stesso import,
// riconosciuto in automatico grazie alla colonna "RISERVA SAS LC" (vedi cSasResCarry).
function exportSasReserveStores(){
  var storeNames={},storeCu={},storeEx={};
  E.forEach(function(e){if(e.si){if(!storeNames[e.si])storeNames[e.si]=e.s||String(e.si);if(storeCu[e.si]===undefined){storeCu[e.si]=e.cu||"EUR";storeEx[e.si]=e.ex||1;}}});
  var rows=[["STORE ID","NEGOZIO","RISERVA SAS LC","VALUTA","CAMBIO","RISERVA SAS EUR"]];
  Object.keys(storeNames).forEach(function(sid){
    var info=storeSasInfo(sid);
    if(!info.active)return;
    var res=info.reserveOut||0;
    if(res<=0)return;
    var ex=storeEx[sid]||1;
    rows.push([sid,storeNames[sid],Math.round(res*100)/100,storeCu[sid]||"EUR",ex,Math.round(res*ex*100)/100]);
  });
  if(rows.length<=1){alert("Nessuna riserva SAS da riportare: tutti i negozi hanno riserva 0 (o dati SAS non caricati).");return;}
  var ws=XLSX.utils.aoa_to_sheet(rows);
  var wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,"Riserva SAS");
  XLSX.writeFile(wb,"riserva_sas_negozi_"+getPdfSubfolder().fileBase+".xlsx");
}

// Esporta la riserva SAS Area non utilizzata questo mese (round-trip): il file va ricaricato
// il mese successivo tramite il bottone "SAS Area (Field Coach)" — stesso import, riconosciuto
// in automatico grazie alla colonna "RISERVA SAS EUR" anche senza colonne acc/vel/valore.
function exportSasReserveFcvm(){
  var pool=getFcVmPool();
  if(!pool.length){alert("Nessun dato FC+VM caricato.");return;}
  var rows=[["NOME","RUOLO","RISERVA SAS EUR"]];
  pool.forEach(function(emp){
    var r=calcFcVmPremio(emp.m);
    var res=r.totSasReserveOut||0;
    if(res<=0)return;
    rows.push([emp.n+" "+emp.c,emp.j,Math.round(res*100)/100]);
  });
  if(rows.length<=1){alert("Nessuna riserva SAS da riportare: tutte le aree hanno riserva 0 (o dati SAS non caricati).");return;}
  var ws=XLSX.utils.aoa_to_sheet(rows);
  var wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,"Riserva SAS");
  XLSX.writeFile(wb,"riserva_sas_fcvm_"+getPdfSubfolder().fileBase+".xlsx");
}

function exportExcelUSA(){
  // Solo dipendenti USD (USA)
  var usaEmps=E.filter(function(e){return e.cu==="USD";});
  if(!usaEmps.length){alert("Nessun dipendente USA presente.");return;}

  var headers=[
    "EMPLOYEE ID",
    "FIRST NAME",
    "LAST NAME",
    "ROLE",
    "STORE SALES TARGET (USD)",
    "STORE SALES ACTUAL (USD)",
    "PERSONAL SALES (USD)",
    "COMMISSION RATE (%)",
    "40/60",
    "BONUS- STORE TARGET (%)",
    "QUARTERLY BONUS (%)",
    "COMMISSION MULTIPLIER (%)",
    "QUARTERLY BONUS EARNED (USD)",
    "COMMISSION EARNED (USD)"
  ];
  var rows=[headers];

  usaEmps.forEach(function(e){
    if(e.ps==="SI")return;
    var sid=String(e.si);
    var tg=D.t[sid]||{};
    var cn=D.c[sid]||{};
    var ud=(D.usa||{})[e.m]||{};
    if(usaIsNewRule(e)){
      // Nuova logica (40/60 = NO) da set-2026: vendite personali x rate (bonus se store a target) + trimestrale
      var nd=usaNewDetail(e);
      rows.push([
        e.m,(e.n||"").toUpperCase(),(e.c||"").toUpperCase(),(e.f||e.j||"").toUpperCase(),
        tg.to||0,cn.sc||0,nd.useStore?"":(nd.base||""),
        Math.round(nd.cm*10000)/100,
        "NO",
        nd.bn>0?Math.round(nd.bn*10000)/100:"",
        nd.qb>0?Math.round(nd.qb*10000)/100:"",
        100,                                  // nessun moltiplicatore 40/60: rate pieno (rate bonus se store a target)
        nd.qi?nd.quarterly:"",
        nd.prize
      ]);
      return;
    }
    var job=e.f||e.j||"";
    var rp=USA_P[job]||{noTargetMult:0.4,targetMult:1.0,useStore:false};
    var useStoreSales=usaUseStore(e,ud,rp);

    // Store hit logic (incl. esubero mese precedente USA da luglio 2026)
    var storePct=tg.to>0?((cn.sc||0)+(sasNewActive()?cn.esP||0:0))/tg.to:0;
    var storeHit=(tg.to>0&&cn.sc)?storePct>=PARAMS.bdg100:(ud.sb===1);
    var mult=usaMult(e,storeHit,rp);

    // Base for calculation
    var base=useStoreSales?(cn.sc||0):(ud.ps||0);
    var prize=Math.round(base*(ud.cm||0)*mult*100)/100;

    // Personal sales: present only if premio on personal sales
    var personalSales=(!useStoreSales&&(ud.ps||0)>0)?ud.ps:"";

    rows.push([
      e.m,                                  // EMPLOYEE ID (matricola sintetica)
      (e.n||"").toUpperCase(),              // FIRST NAME
      (e.c||"").toUpperCase(),              // LAST NAME
      (e.f||e.j||"").toUpperCase(),         // ROLE
      tg.to||0,                             // STORE SALES TARGET
      cn.sc||0,                             // STORE SALES ACTUAL
      personalSales,                        // PERSONAL SALES (solo se usato per il premio)
      Math.round((ud.cm||0)*10000)/100,     // COMMISSION RATE %
      usaNewActive()?"YES":"",              // 40/60
      "",                                   // BONUS- STORE TARGET %
      "",                                   // QUARTERLY BONUS %
      Math.round(mult*10000)/100,           // COMMISSION MULTIPLIER %
      "",                                   // QUARTERLY BONUS EARNED USD
      prize                                 // COMMISSION EARNED USD
    ]);
  });

  var ws=XLSX.utils.aoa_to_sheet(rows);
  // Colonne numeriche: larghezza
  ws['!cols']=[{wch:22},{wch:16},{wch:16},{wch:10},{wch:22},{wch:22},{wch:18},{wch:18},{wch:8},{wch:22},{wch:20},{wch:22},{wch:26},{wch:20}];
  var wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,"USA Commissions");
  XLSX.writeFile(wb,"USA_Commissions_"+getPdfSubfolder().fileBase+".xlsx");
}
