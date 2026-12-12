// ── SECONDI (E TERZI) NEGOZI DEGLI SM — file condiviso HR, solo internazionale mensile ─────────────────────────────
// Workday permette una sola assegnazione dipendente-negozio: HR inserisce i negozi aggiuntivi degli SM in
// M:\Boggi\Dashboard\16_HR\Secondi_Negozi_SM.xlsx (stessa testata dell'export Workday + colonna finale
// "Tipo Assegnazione Premio"). Caricamento FACOLTATIVO: senza il file l'app funziona come prima.
//   SOLO BDG              -> la riga (e.sb=1) matura SOLO il premio BDG del negozio indicato (getVal restituisce 0 per ogni altra voce)
//   NEGOZIO INDIPENDENTE  -> secondo negozio a se' stante: segue le logiche classiche come una riga normale
// Le righe sono marcate e.sec=1, matricola "<ID>_2" (_3 per il terzo negozio: stessa convenzione del "Secondo negozio"
// manuale) e restano in anagrafica anche dopo un nuovo import dell'anagrafica Workday principale.
function secondiActive(){return REGION==="international"&&PRIZE_MODE==="mensile";}
function secBaseM(m){return String(m==null?"":m).replace(/_\d+$/,"");}
// Colonne aggiunte agli export (Excel premi, CSV distribuzione, snapshot, Monitor) perche' chi li importa (statistiche.html, altri file)
// riconosca le righe dei secondi negozi: MATRICOLA BASE = ID Workday della persona (uguale a MATRICOLA per le righe normali),
// TIPO ASSEGNAZIONE = vuoto per le righe normali, "SOLO BDG" / "NEGOZIO INDIPENDENTE" per le righe del file HR.
// Sempre in fondo alle colonne esistenti e con le stesse etichette del file HR: nulla si sposta per chi legge per posizione.
var SEC_TIPO_BDG="SOLO BDG",SEC_TIPO_IND="NEGOZIO INDIPENDENTE";
function secTipoLabel(e){return e&&e.sec?(e.sb?SEC_TIPO_BDG:SEC_TIPO_IND):"";}
function secMatrBase(e){return e?String(e.mb||(e.m==null?"":e.m)):"";}

// Assegna le matricole con suffisso: 1° negozio extra di un ID -> _2, 2° -> _3. Salta i suffissi gia' usati da righe non-sec.
function secAssignM(list,emps){
  var seen={},used={};
  (emps||[]).forEach(function(e){if(!e.sec)used[String(e.m)]=1;});
  list.forEach(function(emp){
    var base=String(emp.m),n=(seen[base]||0)+1;seen[base]=n;
    var k=n+1,m;do{m=base+"_"+k;k++;}while(used[m]);
    used[m]=1;emp.mb=base;emp.m=m;
  });
}
// I giorni di malattia sono della persona: le righe dei secondi negozi li copiano dalla riga principale (stessa matricola base)
function secSyncMl(){
  var main={};
  E.forEach(function(e){if(!e.sec)main[String(e.m)]=e;});
  E.forEach(function(e){if(!e.sec)return;var b=main[e.mb||secBaseM(e.m)];if(b)e.ml=b.ml||0;});
}

function loadAnagSecondi(file){
  if(!secondiActive()){alert("Il file dei secondi negozi SM vale solo per Internazionale — Mensile.");return;}
  var reader=new FileReader();
  reader.onload=function(ev){setTimeout(function(){try{
    var wb=XLSX.read(new Uint8Array(ev.target.result),{type:"array",cellDates:true});
    var sheet=null;
    wb.SheetNames.forEach(function(sn){if(!sheet&&sn.toLowerCase().indexOf("anagrafica")>=0)sheet=sn;});
    if(!sheet)sheet=wb.SheetNames[0];
    var ws=wb.Sheets[sheet];fixSheetRef(ws);
    var json=XLSX.utils.sheet_to_json(ws,{header:1,defval:null,raw:true});
    var hdrRow=-1;
    for(var ri=0;ri<Math.min(5,json.length);ri++){
      var r=json[ri];if(!r)continue;
      if(r.some(function(c){return wdNorm(c)==="EMPLOYEE ID";})){hdrRow=ri;break;}
    }
    if(hdrRow<0){alert("File non riconosciuto: manca la colonna \"Employee ID\". Usare il file Secondi_Negozi_SM.xlsx di HR (foglio Anagrafica).");return;}
    var det=wdDetect(json[hdrRow]);
    if(!det){alert("Intestazione non riconosciuta: servono le colonne Workday (Employee ID, Primary Job Title, Cost Center...).");return;}
    if(det.missing.length){alert("File secondi negozi: colonne mancanti ("+det.missing.join(", ")+"). Controlla l'intestazione del file.");return;}
    if(det.W.tipo<0){alert("Manca la colonna \"Tipo Assegnazione Premio\" (ultima colonna del file HR dei secondi negozi).");return;}
    var cutoffDate=new Date(CFG_YEAR,CFG_MONTH-1,5),cutoffStr=cutoffDate.toISOString().slice(0,10);
    var res=wdParseAnagrafica(json,hdrRow,det.W,{secondo:true,parseHireDate:anagParseDate,cutoffDate:cutoffDate,cutoffStr:cutoffStr,cutoffMonth:CFG_MONTH,cutoffYear:CFG_YEAR});
    showSecondiReport(res.imported,res.errors,sheet,file.name,cutoffStr);
  }catch(ex){
    console.error("Errore import secondi negozi:",ex);
    alert("Errore lettura file secondi negozi: "+ex.message);
  }},50);};
  reader.readAsArrayBuffer(file);
}

function showSecondiReport(imported,errors,sheet,filename,cutoffStr){
  var mainIds={};E.forEach(function(e){if(!e.sec)mainIds[String(e.m)]=1;});
  var noMain=imported.filter(function(e){return E.length>0&&!mainIds[String(e.m)];});
  var nBdg=imported.filter(function(e){return e.sb;}).length;
  var h='<div class="wg" style="margin-top:16px"><div class="wg-title">&#128101; Report Secondi negozi SM</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">File: <b>'+esc(filename)+'</b> \u2014 Foglio: <b>'+esc(sheet)+'</b> \u2014 Data assunzione limite: <b>\u2264 '+esc(cutoffStr)+'</b></div>';
  if(imported.length>0){
    h+='<div style="display:flex;gap:8px;margin-bottom:10px">';
    h+='<button class="exp-btn primary" onclick="applySecondiSM()">&#10004; Applica '+imported.length+' righe</button>';
    h+='<button class="exp-btn" onclick="window._pendingSecondi=null;var el=document.getElementById(\'scanResults\');if(el)el.innerHTML=\'\'">&#10005; Cancella</button></div>';
    h+='<div style="background:#fff3cd;border:1px solid #ffc107;border-radius:6px;padding:8px 12px;margin-bottom:10px;font-size:10px;color:#856404">Le righe dei secondi negozi gi\u00e0 presenti vengono <b>sostituite</b> con queste. Anagrafica principale, target e consuntivo non vengono toccati.</div>';
  }
  h+='<div style="display:flex;gap:16px;margin-bottom:12px">';
  h+='<div style="background:#f0faf2;border:1px solid #d4edda;border-radius:6px;padding:10px 16px;flex:1;text-align:center"><div style="font-size:24px;font-weight:800;color:#2d7a3a">'+imported.length+'</div><div style="font-size:10px;color:#6b6560">Importabili ('+nBdg+' solo BDG \u00b7 '+(imported.length-nBdg)+' indipendenti)</div></div>';
  h+='<div style="background:'+(errors.length?"#fef6f0":"#f0faf2")+';border:1px solid '+(errors.length?"#f8d7da":"#d4edda")+';border-radius:6px;padding:10px 16px;flex:1;text-align:center"><div style="font-size:24px;font-weight:800;color:'+(errors.length?"#cf5b5b":"#2d7a3a")+'">'+errors.length+'</div><div style="font-size:10px;color:#6b6560">Esclusi</div></div></div>';
  if(!imported.length&&!errors.length)h+='<div style="font-size:11px;color:#8a8680;margin-bottom:10px">Nessuna riga compilata nel file: nessun secondo negozio da importare.</div>';
  if(noMain.length)h+='<div style="font-size:10px;color:#a07d2c;margin-bottom:10px">\u26a0 '+noMain.length+' righe con Employee ID non presente nell\'anagrafica principale caricata ('+esc(noMain.slice(0,8).map(function(e){return e.m;}).join(", "))+(noMain.length>8?"\u2026":"")+'): verifica l\'ID oppure carica prima l\'anagrafica.</div>';
  // Stipendio uguale a quello della riga principale: negli export e in statistiche il costo/RML della persona si conterebbe due volte
  var mainRl={};E.forEach(function(e){if(!e.sec)mainRl[String(e.m)]=e.rl||0;});
  var dupSal=imported.filter(function(e){return !e.sb&&e.rl>0&&mainRl[String(e.m)]===e.rl;});
  if(dupSal.length)h+='<div style="font-size:10px;color:#a07d2c;margin-bottom:10px">\u26a0 '+dupSal.length+' righe INDIPENDENTE hanno lo stesso stipendio della riga principale ('+esc(dupSal.slice(0,6).map(function(e){return e.m;}).join(", "))+(dupSal.length>6?"\u2026":"")+'): negli export e in statistiche l\'RML della persona risulterebbe doppio. Chiedi a HR di indicare per il secondo negozio solo la quota di stipendio attribuita (o lasciarlo vuoto).</div>';
  if(errors.length){
    h+='<div style="margin-bottom:12px"><div style="font-size:11px;font-weight:700;color:#856404;margin-bottom:4px">Dettaglio esclusi:</div>';
    h+='<div class="scroll-wrap" style="max-height:200px"><table style="font-size:9px;width:100%"><thead><tr style="background:#fef6f0"><th style="padding:4px">Riga Excel</th><th style="padding:4px">Dipendente</th><th style="padding:4px">Motivo</th></tr></thead><tbody>';
    errors.forEach(function(er){h+='<tr><td style="padding:3px">'+er.row+'</td><td style="padding:3px">'+esc(er.name)+'</td><td style="padding:3px;color:#cf5b5b">'+esc(er.reason)+'</td></tr>';});
    h+='</tbody></table></div></div>';
  }
  if(imported.length){
    h+='<div class="scroll-wrap" style="max-height:260px"><table style="font-size:9px;width:100%"><thead><tr style="background:#f0faf2"><th style="padding:4px">Matricola</th><th style="padding:4px">Cognome</th><th style="padding:4px">Nome</th><th style="padding:4px">Job</th><th style="padding:4px">Negozio</th><th style="padding:4px">BDG</th><th style="padding:4px">Valuta</th><th style="padding:4px">Tipo</th></tr></thead><tbody>';
    imported.forEach(function(e){h+='<tr><td style="padding:3px">'+esc(e.m)+'</td><td style="padding:3px">'+esc(e.c)+'</td><td style="padding:3px">'+esc(e.n)+'</td><td style="padding:3px;font-weight:700">'+esc(e.j)+'</td><td style="padding:3px">'+esc(e.s)+'</td><td style="padding:3px;text-align:right">'+e.ib+'</td><td style="padding:3px">'+esc(e.cu)+'</td><td style="padding:3px;font-weight:700;color:'+(e.sb?'#a07d2c':'#2d7a3a')+'">'+(e.sb?'SOLO BDG':'INDIPENDENTE')+'</td></tr>';});
    h+='</tbody></table></div>';
  }
  h+='</div>';
  window._pendingSecondi=imported;
  window._pendingSecondiErr=errors;
  var el=document.getElementById("scanResults");
  if(el)el.innerHTML=h;
}

function applySecondiSM(){
  var p=window._pendingSecondi;
  if(!p||!p.length){alert("Nessun dato da importare.");return;}
  var old=E.filter(function(e){return e.sec;}).length;
  if(!confirm("Importare "+p.length+" righe di secondi negozi SM?"+(old?"\n\nLe "+old+" righe gi\u00e0 presenti verranno sostituite.":"")+"\n\nL'anagrafica principale non viene modificata."))return;
  for(var i=E.length-1;i>=0;i--){if(E[i].sec)E.splice(i,1);}
  secAssignM(p,E);
  p.forEach(function(emp){
    E.push(emp);
    var sid=String(emp.si);if(!D.s[sid])D.s[sid]={l:"",f:0,s:0,e:0,r:0};
  });
  D.e=E;
  secSyncMl();
  window._pendingSecondi=null;
  var nB=p.filter(function(e){return e.sb;}).length;
  updateHeaderCount();
  rC();rSources();rDist();rAgg();rT();autoSave();
  alert("Secondi negozi SM importati: "+p.length+" righe ("+nB+" solo BDG, "+(p.length-nB)+" indipendenti).\n\nLe matricole hanno suffisso _2 (_3 per il terzo negozio).");
}

function secondiRemoveAll(){
  var n=E.filter(function(e){return e.sec;}).length;
  if(!n)return;
  if(!confirm("Rimuovere le "+n+" righe dei secondi negozi SM dall'anagrafica?"))return;
  for(var i=E.length-1;i>=0;i--){if(E[i].sec)E.splice(i,1);}
  D.e=E;
  updateHeaderCount();
  rC();rSources();rDist();rAgg();rT();autoSave();
}

// Elenco in Fonti Dati: cosa e' stato caricato dal file dei secondi negozi
function secondiListHtml(){
  if(!secondiActive())return "";
  var list=E.filter(function(e){return e.sec;});
  if(!list.length)return "";
  var h='<div style="margin-top:10px;border:1px solid #d5d0c8;border-radius:6px;padding:8px 10px;background:#faf8f4">';
  h+='<div style="display:flex;align-items:center;gap:8px;font-size:10px;font-weight:700;color:#6b6560;margin-bottom:4px">&#128101; Secondi negozi SM da file HR ('+list.length+') \u2014 restano anche dopo un nuovo import anagrafica<button onclick="secondiRemoveAll()" style="margin-left:auto;color:#cf5b5b;border:none;background:none;cursor:pointer;font-size:10px">Rimuovi tutti</button></div>';
  list.forEach(function(e){
    h+='<div style="display:flex;align-items:center;gap:8px;font-size:11px;padding:2px 0"><span style="font-family:monospace;color:#8a8680">'+esc(e.m)+'</span><span>'+esc(e.c)+' '+esc(e.n)+'</span><span style="color:#8a8680">'+esc(e.j)+' \u00b7 '+esc(e.s)+'</span><span style="font-weight:700;color:'+(e.sb?'#a07d2c':'#2d7a3a')+'">'+(e.sb?'SOLO BDG':'INDIPENDENTE')+'</span></div>';
  });
  return h+'</div>';
}
