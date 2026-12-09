// ═══════════════════════════════════════════════════════════════════════
// CONNETTORE QLIK — estrazione automatica dei dati mensili (Fonti Dati)
// ═══════════════════════════════════════════════════════════════════════
// L'app desktop (wrapper C#, MainWindow.Qlik.cs) lancia l'estrattore «Boggi Incentivi Data Extractor»
// per il mese configurato (Preventivo o Consuntivo) e consegna qui i CSV. Qui i CSV vengono:
//   1. convertiti nel formato dei file manuali (numeri veri, colonne calcolate del BDG);
//   2. passati ai loader ESISTENTI (loadResultsExcel / loadTargetExcel) come se fossero file caricati
//      a mano: stesse regole di riconoscimento, stessi timbri, stessa completezza (coerenza coi tab).
// Nessuna credenziale passa dall'app: le gestisce l'estrattore.
//
// Perimetro attuale (test): Premi mensili e FC+VM mensili — Internazionale e Italia.

var QLIK_REGIONS=["international","italia"];
// Subscription Rate: l'estrattore ora legge le misure *_week_* (subscription_rate_week_cy/ly), che coincidono col file
// manuale (ott 2026: scarto mediano 0,005; novembre: 0 euro di differenza sui premi internazionali). Le misure *_month_*
// usate dall'estrattore fino alla 1.3 davano valori ~15% piu' bassi: le estrazioni senza marcatura "week" NON si importano
// (vedi qlikSubFromRun). Interruttore: false = Subscription sempre dal file manuale.
var QLIK_SUB_TRUSTED=true;
var QLIK_HOST={status:"unknown",info:null}; // unknown | probing | ok | old (exe senza supporto) | none (browser)
var QLIK_UI={busy:false,step:0,total:0,label:"",error:"",last:null,plan:null,extract:false,phase:null,t0:0,stepT0:0,impIdx:-1,impDone:0,sub:""};
// Piano delle fasi mostrate nella barra di avanzamento (nomi leggibili, durata tipica in secondi per la stima della barra).
var QLIK_PLAN={
  Consuntivo:{ext:["SAS Store","SAS Field Coach / VM","BDG: fatturato e KPI","Vendite personali USA"],extT:[2,2,45,6],imp:["BDG","SAS Store","Vendite USA"]},
  Preventivo:{ext:["SY LY","Subscription LY"],extT:[4,3],imp:["SY LY"]},
  FcVmConsuntivo:{ext:["SAS Store","SAS Field Coach / VM","Risultati FC+VM","Mese precedente"],extT:[2,2,6,6],imp:["Risultati","SAS Negozi","SAS Area","Mese precedente"]},
  FcVmPreventivo:{ext:["SY LY FC+VM"],extT:[5],imp:["SY LY"]}
};
(function(){ // stile della barra (una volta sola)
  try{
    if(typeof document==="undefined"||!document.head||document.getElementById("qlikStyle"))return;
    var st=document.createElement("style");st.id="qlikStyle";
    st.textContent=".qk-card{border:1px solid #e5d9c0;background:linear-gradient(180deg,#fffdf8,#faf6ec);border-radius:8px;padding:12px 14px;margin-top:10px}"
    +".qk-bar{height:10px;background:#ece6d8;border-radius:6px;overflow:hidden}"
    +".qk-fill{height:100%;border-radius:6px;background-image:repeating-linear-gradient(45deg,#c9a96e 0,#c9a96e 8px,#d9c08a 8px,#d9c08a 16px);background-size:22px 22px;animation:qkStripe .9s linear infinite;transition:width .45s ease}"
    +"@keyframes qkStripe{from{background-position:0 0}to{background-position:22px 0}}"
    +".qk-spin{display:inline-block;width:9px;height:9px;border:2px solid #e6d3a3;border-top-color:#a07d2c;border-radius:50%;animation:qkSpin .8s linear infinite;vertical-align:-1px}"
    +"@keyframes qkSpin{to{transform:rotate(360deg)}}"
    +".qk-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:12px;font-size:10px;border:1px solid #e5e1db;background:#fff;color:#8a8680}"
    +".qk-chip.done{background:#f0faf2;border-color:#d4edda;color:#1e5a2a}"
    +".qk-chip.active{background:#fff7e3;border-color:#e6c97a;color:#7a5c14;font-weight:700}";
    document.head.appendChild(st);
  }catch(e){}
})();
// "AAAAMM" -> {at,src,map:{store:esubero}}: esubero da portare al mese dopo, congelato all'import di quel mese
var ES_NEXT_STORE=(window._autoState&&window._autoState.es_next)||{}; // ripristinato dallo stato automatico (84-state-restore gira prima di questa dichiarazione)
// Cartella che contiene le cartelle dei mesi («NUOVO PROGRAMMA INCENTIVI»): ci si salva il file BDG del mese. Solo per questo PC (stato automatico, non nelle sessioni).
var QLIK_BDG_ROOT=(window._autoState&&window._autoState.qlik_bdg_root)||"";
var _qlikReq={},_qlikSeq=0;
var QLIK_MN=["","GENNAIO","FEBBRAIO","MARZO","APRILE","MAGGIO","GIUGNO","LUGLIO","AGOSTO","SETTEMBRE","OTTOBRE","NOVEMBRE","DICEMBRE"];
var QLIK_TEXT_COLS={"field_coach":1,"Country Description":1,"Field Coach":1,"Store Type Description":1,"Store Description":1,"Employee Last Name":1,"Employee First Name":1,"Employee ID":1,"acceptance_label":1,"speed_label":1,"month_start_date":1,"month_end_date":1};

// ── messaggistica con il wrapper C# ───────────────────────────────────────
function qlikHasHost(){return typeof _hasWebMsg!=="undefined"&&!!_hasWebMsg;}
function qlikCall(type,payload,cb){
  var id="q"+(++_qlikSeq);payload=payload||{};payload.type=type;payload.reqId=id;
  if(cb)_qlikReq[id]=cb;
  try{chrome.webview.postMessage(payload);}catch(e){if(cb){delete _qlikReq[id];cb({ok:false,error:"Collegamento con l'app desktop non disponibile."});}}
  return id;
}
function qlikOnMessage(kind,obj){
  if(kind==="qlikInfo"){QLIK_HOST={status:"ok",info:obj};qlikRefreshPanel();return;}
  if(kind==="qlikProgress"){
    if(QLIK_UI.phase==="extract"){QLIK_UI.step=obj.step;QLIK_UI.total=obj.total;QLIK_UI.label=obj.label;QLIK_UI.stepT0=Date.now();}
    else QLIK_UI.sub="Estrazione del mese precedente (per l'esubero) — fase "+obj.step+"/"+obj.total+": "+obj.label;
    qlikRefreshPanel();return;
  }
  if(kind==="qlikDone"||kind==="qlikLatest"){var cb=_qlikReq[obj.reqId];if(cb){delete _qlikReq[obj.reqId];cb(obj);}}
}
(function(){
  if(!qlikHasHost())return;
  try{chrome.webview.addEventListener("message",function(ev){
    var d=ev.data;if(typeof d!=="string"||d.indexOf("qlik")!==0)return;
    var i=d.indexOf(":");if(i<0)return;
    var obj;try{obj=JSON.parse(d.slice(i+1));}catch(e){return;}
    qlikOnMessage(d.slice(0,i),obj);
  });}catch(e){}
})();
// Verifica una sola volta se il wrapper conosce i messaggi qlik* (un exe vecchio non risponde).
function qlikProbe(){
  if(QLIK_HOST.status!=="unknown")return;
  if(!qlikHasHost()){QLIK_HOST={status:"none",info:null};return;}
  QLIK_HOST.status="probing";
  qlikCall("qlikInfo",{},null); // la risposta (senza reqId) imposta status "ok" in qlikOnMessage
  setTimeout(function(){if(QLIK_HOST.status==="probing"){QLIK_HOST={status:"old",info:null};qlikRefreshPanel();}},2500);
}

// ── CSV dell'estrattore (UTF-8 BOM, separatore ;, campi tra virgolette) ──────
function qlikParseCsv(text){
  text=String(text==null?"":text);
  if(text.charCodeAt(0)===0xFEFF)text=text.slice(1);
  var rows=[],row=[],cur="",q=false,i,c,n=text.length;
  for(i=0;i<n;i++){
    c=text.charAt(i);
    if(q){if(c==='"'){if(text.charAt(i+1)==='"'){cur+='"';i++;}else q=false;}else cur+=c;}
    else if(c==='"')q=true;
    else if(c===";"){row.push(cur);cur="";}
    else if(c==="\n"){row.push(cur);rows.push(row);row=[];cur="";}
    else if(c!=="\r")cur+=c;
  }
  if(cur!==""||row.length){row.push(cur);rows.push(row);}
  rows=rows.filter(function(r){return !(r.length===1&&r[0]==="");});
  return {headers:rows.length?rows[0]:[],rows:rows.slice(1)};
}
function qlikNum(s){if(s===null||s===undefined||s==="")return null;var v=Number(s);return isFinite(v)?v:null;}
// Stessi dati con numeri veri (le colonne di testo restano testo): SheetJS legge come testo i campi tra virgolette.
function qlikTypedAoa(parsed){
  var aoa=[parsed.headers.slice()];
  parsed.rows.forEach(function(r){
    aoa.push(parsed.headers.map(function(h,i){
      var v=r[i];if(v===undefined||v==="")return null;
      if(QLIK_TEXT_COLS[h])return v;
      var n=qlikNum(v);return n===null?v:n;
    }));
  });
  return aoa;
}
function qlikAoaToFile(aoa,fileName){
  var ws=XLSX.utils.aoa_to_sheet(aoa),wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,"Report");
  var buf=XLSX.write(wb,{type:"array",bookType:"xlsx"});
  return new File([buf],fileName,{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function qlikHdrCol(headers,prefix){for(var i=0;i<headers.length;i++){if(headers[i].indexOf(prefix)===0)return i;}return -1;}

// ── BDG: colonne che oggi si aggiungono a mano in Excel ───────────────────
// esubero (mese dopo) = max(0, fatturato - forecast): stessa formula del file manuale («ESUBERO PER <mese>»,
// =SE(fatturato>forecast; fatturato-forecast; 0)), verificata su 177 negozi ott→nov 2026. Forecast assente → 0.
function qlikEsuberoFromBdg(parsed){
  var h=parsed.headers,cS=h.indexOf("Store Id"),cF=qlikHdrCol(h,"Fcst Gross Sales"),cG=qlikHdrCol(h,"Gross Sales After Returns");
  var map={},noFcst=0;
  parsed.rows.forEach(function(r){
    var sid=String(parseInt(r[cS],10));if(sid==="NaN")return;
    var g=qlikNum(r[cG]),f=qlikNum(r[cF]);
    if(g===null)return;
    if(f===null||f<=0){noFcst++;return;}
    if(g>f)map[sid]=Math.round((g-f)*100)/100;
  });
  return {map:map,noFcst:noFcst};
}
// BDG nel formato del file manuale: tot sales = fatturato + esubero mese prec.; % digital = Dss / fatturato.
function qlikBuildBdgAoa(parsed,esPrevMap,prevMonthName,withSubOverride){
  var h=parsed.headers,cS=h.indexOf("Store Id");
  var cFc=qlikHdrCol(h,"Fcst Gross Sales"),cG=qlikHdrCol(h,"Gross Sales After Returns"),cDss=qlikHdrCol(h,"Gross Sales Dss"),
      cCR=qlikHdrCol(h,"CR "),cSY=qlikHdrCol(h,"SY Gross VAT"),cSub=qlikHdrCol(h,"Subscription Rate"),
      cQty=qlikHdrCol(h,"Qty Sales Merch"),cMar=qlikHdrCol(h,"Gross Margin");
  if(cS<0||cG<0)return null;
  var withSub=(withSubOverride===undefined?QLIK_SUB_TRUSTED:withSubOverride)&&cSub>=0;
  var head=h.slice(0,7).concat([h[cFc],h[cG],"esubero "+String(prevMonthName||"prec").toLowerCase(),"tot sales",h[cDss],"% digital",h[cCR],h[cSY]]);
  if(withSub)head.push(h[cSub]);
  head.push(h[cQty]);if(cMar>=0)head.push(h[cMar]);
  var aoa=[head];
  parsed.rows.forEach(function(r){
    var sid=String(parseInt(r[cS],10));if(sid==="NaN")return;
    var g=qlikNum(r[cG]);if(g===null)g=0;
    var es=(esPrevMap&&esPrevMap[sid])||0;
    var dss=qlikNum(r[cDss]);if(dss===null)dss=0;
    var z=function(i){var v=i>=0?qlikNum(r[i]):null;return v===null?0:v;};
    var row=[qlikNum(r[0]),r[1]||null,r[2]||null,r[3]||null,qlikNum(r[4]),r[5]||null,qlikNum(r[6]),
             (function(){var f=qlikNum(r[cFc]);return f===null?0:f;})(),g,es,g+es,dss,
             g>0?Math.round(dss/g*10000)/10000:0,z(cCR),z(cSY)];
    if(withSub)row.push(z(cSub));
    row.push(z(cQty));if(cMar>=0)row.push(z(cMar));
    aoa.push(row);
  });
  return aoa;
}
// ── File «BDG <MESE> <ANNO>.xlsx» nel formato manuale (con le formule), salvato nella cartella CONSUNTIVO del mese ──
// Serve anche fuori dall'app: stesse colonne e stesse formule del file che si preparava a mano da Qlik
// (tot sales, delta vs forecast, bdg/si/no, ESUBERO PER <mese dopo>). I valori nelle celle con formula sono gia' calcolati.
function qlikColLetter(i){var s="";i++;while(i>0){var m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;}
function qlikBuildBdgManualFile(parsed,esPrevMap,prevName,nextName,withSub){
  var h=parsed.headers,cS=h.indexOf("Store Id");
  var cFc=qlikHdrCol(h,"Fcst Gross Sales"),cG=qlikHdrCol(h,"Gross Sales After Returns"),cDss=qlikHdrCol(h,"Gross Sales Dss"),
      cCR=qlikHdrCol(h,"CR "),cSY=qlikHdrCol(h,"SY Gross VAT"),cSub=qlikHdrCol(h,"Subscription Rate"),
      cQty=qlikHdrCol(h,"Qty Sales Merch"),cMar=qlikHdrCol(h,"Gross Margin");
  if(cS<0||cG<0)return null;
  // colonne fisse: H=forecast, I=fatturato, J=esubero mese prec., K=tot sales, L=delta vs forecast (le formule le usano per lettera)
  var head=h.slice(0,7).concat([h[cFc],h[cG],"esubero "+String(prevName||"prec").toLowerCase(),"tot sales","delta vs forecast",h[cDss],"% digital",h[cCR],h[cSY]]);
  if(cSub>=0)head.push(h[cSub]);
  head.push(h[cQty]);if(cMar>=0)head.push(h[cMar]);
  var colBdg=head.length,colEs=colBdg+1;
  head.push("bdg/si/no");head.push("ESUBERO PER "+String(nextName||"").toUpperCase());
  var aoa=[head],forms=[];
  parsed.rows.forEach(function(r){
    var sid=String(parseInt(r[cS],10));if(sid==="NaN")return;
    var z=function(i){var v=i>=0?qlikNum(r[i]):null;return v===null?0:v;};
    var g=z(cG),fc=z(cFc),es=(esPrevMap&&esPrevMap[sid])||0,dss=z(cDss),tot=g+es;
    var n=aoa.length+1; // numero di riga Excel
    var row=[qlikNum(r[0]),r[1]||null,r[2]||null,r[3]||null,qlikNum(r[4]),r[5]||null,qlikNum(r[6]),
             qlikNum(r[cFc]),g,es,tot,fc>0?(tot-fc)/fc:0,dss,g>0?Math.round(dss/g*10000)/10000:0,z(cCR),z(cSY)];
    if(cSub>=0)row.push(withSub?z(cSub):null); // misura non attendibile (estrattore vecchio): colonna vuota, non valori sbagliati
    row.push(z(cQty));if(cMar>=0)row.push(z(cMar));
    row.push(tot>=fc?"si":"no");row.push(g>fc?g-fc:0);
    aoa.push(row);
    forms.push({n:n,
      K:"I"+n+"+J"+n,
      L:"IFERROR((K"+n+"-H"+n+")/H"+n+",0)",
      bdg:'IF(K'+n+'>=H'+n+',"si","no")',
      es:"IF(I"+n+">H"+n+",I"+n+"-H"+n+",0)"});
  });
  var ws=XLSX.utils.aoa_to_sheet(aoa);
  forms.forEach(function(f){
    var set=function(col,formula){var a=col+f.n,c=ws[a];if(c)c.f=formula;};
    set("K",f.K);set("L",f.L);set(qlikColLetter(colBdg),f.bdg);set(qlikColLetter(colEs),f.es);
  });
  var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Sheet1");
  return wb;
}
// Cartella radice (quella che contiene «NOVEMBRE 2026», ecc.): accetta anche la cartella del mese o CONSUNTIVO.
function qlikBdgRootNormalize(p){
  var parts=String(p||"").replace(/[\\\/]+$/,"").split(/[\\\/]/);
  if(parts.length&&/^CONSUNTIVO$/i.test(parts[parts.length-1]))parts.pop();
  if(parts.length){var m=/^(\S+) \d{4}$/.exec(parts[parts.length-1]);if(m&&QLIK_MN.indexOf(m[1].toUpperCase())>0)parts.pop();}
  return parts.join("\\");
}
function qlikBdgFolder(root,y,m){return root+"\\"+QLIK_MN[m]+" "+y+"\\CONSUNTIVO";}
function qlikBdgPickRoot(cb){
  var done=false;
  function fin(v){if(done)return;done=true;try{chrome.webview.removeEventListener("message",h);}catch(e){}cb(v);}
  function h(ev){var d=ev.data;if(typeof d!=="string")return;
    if(d.indexOf("folderSelected:")===0)fin(qlikBdgRootNormalize(d.slice("folderSelected:".length)));
    else if(d==="folderCancelled")fin("");}
  try{chrome.webview.addEventListener("message",h);chrome.webview.postMessage({type:"selectPdfFolder",initialPath:""});}catch(e){fin("");}
}
// Salva il file nella cartella CONSUNTIVO del mese (ponte C# gia' esistente «saveFileBase64»). Non fallisce mai:
// l'esito va nelle note del riepilogo. Solo Internazionale e solo dentro l'app desktop.
function qlikSaveBdgFile(parsed,esMap,subOk,sum){
  return new Promise(function(resolve){
    try{
      if(REGION!=="international"||!qlikHasHost()||typeof XLSX==="undefined"){resolve();return;}
      var y=CFG_YEAR,m=CFG_MONTH,p=qlikPrevPeriod(y,m),nx=m===12?1:m+1,name="BDG "+QLIK_MN[m]+" "+y+".xlsx";
      var wb=qlikBuildBdgManualFile(parsed,esMap,QLIK_MN[p.m],QLIK_MN[nx],subOk);
      if(!wb){resolve();return;}
      var b64=XLSX.write(wb,{type:"base64",bookType:"xlsx"});
      var go=function(){
        var folder=qlikBdgFolder(QLIK_BDG_ROOT,y,m),fin=false,t;
        var h=function(ev){var d=ev.data;if(typeof d!=="string")return;
          if(d==="fileSaved:"+name){end("File «"+name+"» salvato in "+folder+" (se esisteva già, è stato sostituito).");}
          else if(d==="fileSaveError:"+name){end("⚠ File «"+name+"» NON salvato: impossibile scrivere in "+folder+".");}};
        function end(msg){if(fin)return;fin=true;clearTimeout(t);try{chrome.webview.removeEventListener("message",h);}catch(e){}sum.notes.push(msg);resolve();}
        chrome.webview.addEventListener("message",h);
        t=setTimeout(function(){end("⚠ File «"+name+"» non confermato dal programma: controllare la cartella "+folder+".");},20000);
        chrome.webview.postMessage({type:"saveFileBase64",folderPath:folder,fileName:name,fileBase64:b64});
      };
      if(QLIK_BDG_ROOT){go();return;}
      if(!confirm("Salvo anche il file «"+name+"» nella cartella CONSUNTIVO del mese, come facevi a mano da Qlik.\n\nScegli la cartella che contiene le cartelle dei mesi (es. «NUOVO PROGRAMMA INCENTIVI»): il file andrà in «<mese> <anno>\\CONSUNTIVO». Il selettore si intitola «cartella con i PDF», ma è lo stesso. Un file con lo stesso nome verrà sostituito.\n\nOK = scegli la cartella · Annulla = non salvare ora")){
        sum.notes.push("File «"+name+"» non salvato (scelta della cartella annullata): verrà richiesto alla prossima importazione.");resolve();return;}
      qlikBdgPickRoot(function(root){
        if(!root){sum.notes.push("File «"+name+"» non salvato (nessuna cartella scelta): verrà richiesto alla prossima importazione.");resolve();return;}
        QLIK_BDG_ROOT=root;try{autoSave();}catch(e){}
        go();
      });
    }catch(e){sum.notes.push("⚠ File BDG non salvato: "+((e&&e.message)||e));resolve();}
  });
}
// L'estrazione usa la misura Subscription giusta (settimanale)? Solo se il manifest dell'estrattore (>= 1.4) la dichiara:
// campo assente (estrazioni 1.3 o precedenti) o diverso da "week" -> Subscription non importata.
function qlikSubFromRun(r){
  if(!QLIK_SUB_TRUSTED)return false;
  return r.subscriptionMeasure==="week";
}
function qlikPrevPeriod(y,m){return m===1?{y:y-1,m:12}:{y:y,m:m-1};}
function qlikKey(y,m){return String(y)+(m<10?"0":"")+m;}
function qlikFmtDt(iso){
  var d=new Date(iso);if(isNaN(d.getTime()))return String(iso||"");
  var p=function(n){return n<10?"0"+n:String(n);};
  return p(d.getDate())+"/"+p(d.getMonth()+1)+" "+p(d.getHours())+":"+p(d.getMinutes());
}

// ── applicazione ai loader esistenti ─────────────────────────────────────
// I loader non restituiscono nulla e chiudono con un alert(): in modalita' batch l'alert viene
// catturato (non mostrato) e segna la fine; l'esito si legge dal timbro IMPORT_STAMPS.
function qlikRunLoader(fn,file,stampKey){
  return new Promise(function(resolve){
    var oldAlert=window.alert,msgs=[],t0=Date.now(),fin=false;
    function finish(){
      if(fin)return;fin=true;window.alert=oldAlert;
      var s=IMPORT_STAMPS[stampKey];
      resolve({msg:msgs.join("\n"),ok:!!(s&&s.ts&&Date.parse(s.ts)>=t0-50)});
    }
    window.alert=function(m){msgs.push(String(m));setTimeout(finish,0);};
    setTimeout(finish,30000);
    try{fn(file);}catch(e){msgs.push("Errore: "+e.message);finish();}
  });
}
function qlikStampQ(stampKey,r,rows){
  if(IMPORT_STAMPS[stampKey])IMPORT_STAMPS[stampKey].q={at:r.completedAt,run:r.runName,rows:rows};
}
// Esubero del mese prima: 1) memoria app (congelato all'import di quel mese), 2) estrazione Qlik del mese prima
// presente in cartella, 3) estrazione al volo del mese prima, 4) conferma esplicita per partire da zero.
function qlikGetPrevEsubero(){
  return new Promise(function(resolve,reject){
    var p=qlikPrevPeriod(CFG_YEAR,CFG_MONTH),key=qlikKey(p.y,p.m),lbl=QLIK_MN[p.m].toLowerCase();
    if(ES_NEXT_STORE[key]&&ES_NEXT_STORE[key].map){
      resolve({map:ES_NEXT_STORE[key].map,src:"memoria dell'app (calcolato all'import di "+lbl+")"});return;
    }
    function fromRun(r){
      var es=qlikEsuberoFromBdg(qlikParseCsv(r.datasets.BDG.csv));
      resolve({map:es.map,src:"estrazione Qlik di "+lbl+" del "+qlikFmtDt(r.completedAt),noFcst:es.noFcst});
    }
    qlikCall("qlikLatest",{mode:"Consuntivo",year:p.y,month:p.m,want:["BDG"]},function(r){
      if(r&&r.found&&r.datasets&&r.datasets.BDG){fromRun(r);return;}
      if(confirm("L'esubero di "+lbl+" non è disponibile (né in memoria né da una estrazione Qlik).\n\nOK = estrai anche "+lbl+" da Qlik adesso (circa 1 minuto)\nAnnulla = altre opzioni")){
        QLIK_UI.sub="Estrazione di "+lbl+" per l'esubero…";QLIK_UI.stepT0=Date.now();qlikRefreshPanel();
        qlikCall("qlikExtract",{mode:"Consuntivo",year:p.y,month:p.m,want:["BDG"]},function(r2){
          if(r2&&r2.ok&&r2.found&&r2.datasets&&r2.datasets.BDG)fromRun(r2);
          else reject((r2&&r2.error)||"Estrazione del mese precedente non riuscita.");
        });
        return;
      }
      if(confirm("Procedere con esubero del mese precedente = 0 per tutti i negozi?\n\nI negozi che avevano esubero a "+lbl+" avrebbero un fatturato più basso.\n\nOK = procedi con 0 · Annulla = interrompi l'importazione")){
        resolve({map:{},src:"nessuna fonte: esubero precedente = 0",zero:true});return;
      }
      reject("Importazione interrotta: esubero del mese precedente non disponibile.");
    });
  });
}
// r = risposta del wrapper (found:true) per il mese configurato. done(errore|null, riepilogo)
function qlikApply(r,done){
  if(r.mode==="FcVmConsuntivo"||r.mode==="FcVmPreventivo"){qlikApplyFcvm(r,done);return;}
  var ds=r.datasets||{},mode=r.mode,q=r;
  if(r.year!==CFG_YEAR||r.month!==CFG_MONTH){done("Il mese configurato è cambiato durante l'estrazione: importazione annullata.");return;}
  var sum={mode:mode,at:r.completedAt,run:r.runName,duration:r.durationSeconds,warnings:(r.warnings||[]).filter(function(w){return !/TrustServerCertificate/.test(w);}),items:[],notes:[]};
  var chain=Promise.resolve(),mn=QLIK_MN[CFG_MONTH],sasRes=null;
  function load(label,fn,aoa,fileName,stampKey,rows,detail){
    if(rows===0){sum.items.push({label:label,rows:0,ok:false,msg:"",detail:"nessun dato in Qlik per questo mese"});sum.empty=true;return Promise.resolve();}
    qlikImpBegin();
    return qlikRunLoader(fn,qlikAoaToFile(aoa,fileName),stampKey).then(function(res){
      qlikImpEnd();
      if(res.ok){qlikStampQ(stampKey,q,rows);if(stampKey==="cons_bdg_results"&&IMPORT_STAMPS[stampKey].q)IMPORT_STAMPS[stampKey].q.sub=subOk;}
      sum.items.push({label:label,rows:rows,ok:res.ok,msg:res.msg,detail:detail||""});
    });
  }
  if(mode==="Preventivo"){
    chain=chain.then(function(){
      if(!ds.SY_LY)throw "Dataset SY LY mancante nell'estrazione.";
      return load("SY LY (anno precedente)",loadTargetExcel,qlikTypedAoa(qlikParseCsv(ds.SY_LY.csv)),"SY LY "+mn+" "+(CFG_YEAR-1)+" (Qlik).xlsx","syly",ds.SY_LY.rows);
    });
    sum.notes.push("Subscription LY: estratta ma non importata (serve al file dei target Subscription). Cartella estrazione: "+r.runDir);
    sum.notes.push("Il target di fatturato non viene da Qlik: resta il file del planning (Carica Excel Target).");
  }else{
    var esInfo=null,bdgParsed=null,subOk=false,pdKeep={};
    chain=chain.then(function(){return sasResResolvePrev().then(function(sr){sasRes=sr;});}); // riserva SAS del mese prima (archivio «Chiudi mese»): se manca si decide prima di caricare
    chain=chain.then(function(){if(!ds.BDG)throw "Dataset BDG mancante nell'estrazione.";bdgParsed=qlikParseCsv(ds.BDG.csv);QLIK_UI.sub="Preparazione BDG — esubero del mese precedente";qlikRefreshProgress();return qlikGetPrevEsubero();}).then(function(es){
      esInfo=es;
      // Digital Mobilita': per i negozi con flag «mobility» la % digital arriva dal file «cassa mobile» (caricato dopo il BDG),
      // non da Dss/fatturato. Il BDG sovrascrive pd per tutti i negozi: si conservano i valori gia' presenti (> 0).
      pdKeep={};Object.keys(STORE_FLAGS||{}).forEach(function(k){var f=STORE_FLAGS[k];if(f&&f.digType==="mobility"&&D.c[k]&&D.c[k].pd>0)pdKeep[k]=D.c[k].pd;});
      var p=qlikPrevPeriod(CFG_YEAR,CFG_MONTH);
      subOk=qlikSubFromRun(r);
      var aoa=qlikBuildBdgAoa(bdgParsed,es.map,QLIK_MN[p.m],subOk);
      if(!aoa)throw "BDG: colonne Store Id / Gross Sales non trovate.";
      return load("BDG (fatturato, KPI)",loadResultsExcel,aoa,"BDG "+mn+" "+CFG_YEAR+" (Qlik).xlsx","cons_bdg_results",ds.BDG.rows,
        "esubero mese prec.: "+es.src+" · "+Object.keys(es.map).length+" negozi con esubero");
    }).then(function(){
      var b0=sum.items[sum.items.length-1];
      return (b0&&b0.ok)?qlikSaveBdgFile(bdgParsed,esInfo.map,subOk,sum):null;
    }).then(function(){
      var nKeep=0;Object.keys(pdKeep).forEach(function(k){if(D.c[k]){D.c[k].pd=pdKeep[k];nKeep++;}});
      if(nKeep)sum.notes.push("Digital Mobilità: mantenuta la % digital del file «cassa mobile» già caricato per "+nKeep+" negozi (il BDG di Qlik non la sovrascrive). Se non l'hai ancora caricato, caricalo adesso.");
      var b=sum.items[sum.items.length-1];
      if(!b.ok)throw "BDG non importato"+(b.msg?": "+b.msg.split("\n")[0]:"")+". Importazione interrotta.";
      // esubero da portare al mese dopo: congelato ora, cosi' il mese successivo non dipende da riestrazioni
      var next=qlikEsuberoFromBdg(bdgParsed);
      ES_NEXT_STORE[qlikKey(CFG_YEAR,CFG_MONTH)]={at:new Date().toISOString(),src:"Qlik "+r.runName,map:next.map};
      if(esInfo.zero)sum.notes.push("⚠ Esubero del mese precedente impostato a 0 per scelta: controllare i negozi che ne avevano.");
      else sum.notes.push("Esubero mese precedente da "+esInfo.src+".");
      if(esInfo.noFcst||next.noFcst)sum.notes.push("Negozi senza forecast positivo: esubero 0 ("+(next.noFcst||esInfo.noFcst)+").");
      if(subOk)sum.notes.push("Subscription Rate importata (misura settimanale di Qlik): può differire di pochi centesimi dal file manuale.");
      else if(QLIK_SUB_TRUSTED)sum.notes.push("⚠ Subscription Rate NON importata: l'estrazione è stata fatta con la misura mensile precedente (valori ~15% più bassi). Rifare «Scarica da Qlik» oppure caricarla dal file manuale.");
      else sum.notes.push("Subscription Rate non importata da Qlik: caricarla dal file manuale.");
      if(!ds.SAS_STORE)throw "Dataset SAS Store mancante nell'estrazione.";
      var sasParsed=qlikParseCsv(ds.SAS_STORE.csv),ce=sasParsed.headers.indexOf("month_end_date"),maxEnd="";
      if(ce>=0)sasParsed.rows.forEach(function(x){if(x[ce]>maxEnd)maxEnd=x[ce];});
      var today=new Date(),iso=today.getFullYear()+"-"+("0"+(today.getMonth()+1)).slice(-2)+"-"+("0"+today.getDate()).slice(-2);
      if(maxEnd&&maxEnd>iso)sum.notes.push("⚠ Il periodo retail termina il "+maxEnd.split("-").reverse().join("/")+": i dati sono parziali (si aggiornano fino a fine periodo).");
      return load("SAS Store",loadResultsExcel,qlikTypedAoa(sasParsed),"SAS STORE "+mn+" "+CFG_YEAR+" (Qlik).xlsx","cons_sas_results",ds.SAS_STORE.rows);
    }).then(function(){
      if(REGION==="italia"){sum.notes.push("Vendite personali USA non importate: non servono ai premi Italia.");return;}
      if(!ds.USA)throw "Dataset Vendite USA mancante nell'estrazione.";
      return load("Vendite personali USA",loadResultsExcel,qlikTypedAoa(qlikParseCsv(ds.USA.csv)),"VENDITE PERSONALI USA "+mn+" "+CFG_YEAR+" (Qlik).xlsx","cons_usa_personal_sales",ds.USA.rows,
        "serve l'anagrafica USA già caricata per l'abbinamento");
    });
    sum.notes.push("SAS FC/VM estratto ma non usato (serve ai premi FC+VM). Malattie, DCC, inventari, visual, articoli: restano manuali.");
    // riserva SAS in ingresso dall'archivio «Chiudi mese» (dopo i loader: li' non c'e' colonna riserva)
    chain=chain.then(function(){if(sasRes)sasResApplyPrev(sasRes,sum);});
  }
  chain.then(function(){try{autoSave();}catch(e){}
    if(sum.empty)sum.notes.unshift("⚠ Qlik non ha ancora dati per "+qlikPeriodLabel()+" in almeno una voce (periodo non chiuso o dati non ancora consolidati): riprova a periodo chiuso.");
    done(null,sum);},function(e){done(typeof e==="string"?e:(e&&e.message)||String(e));});
}

// FC+VM mensile: stessi principi, ma con i loader del modulo FC+VM (99b-fcvm-sources).
// Ordine importante: i Risultati (loadFcVmResults) ricreano FC_RESULTS per negozio, quindi vanno caricati PRIMA
// del SAS Negozi che vi aggiunge acc/vel/valore.
function qlikApplyFcvm(r,done){
  var ds=r.datasets||{},mode=r.mode,q=r;
  if(r.year!==CFG_YEAR||r.month!==CFG_MONTH){done("Il mese configurato è cambiato durante l'estrazione: importazione annullata.");return;}
  var sum={mode:mode,at:r.completedAt,run:r.runName,duration:r.durationSeconds,warnings:(r.warnings||[]).filter(function(w){return !/TrustServerCertificate/.test(w);}),items:[],notes:[]};
  var chain=Promise.resolve(),mn=QLIK_MN[CFG_MONTH],sasRes=null;
  function need(k){if(!ds[k])throw "Dataset "+k+" mancante nell'estrazione.";return ds[k];}
  function load(label,fn,dsKey,fileName,stampKey,detail){
    var d=need(dsKey);
    if(d.rows===0){sum.items.push({label:label,rows:0,ok:false,msg:"",detail:"nessun dato in Qlik per questo mese"});sum.empty=true;return Promise.resolve();}
    qlikImpBegin();
    return qlikRunLoader(fn,qlikAoaToFile(qlikTypedAoa(qlikParseCsv(d.csv)),fileName),stampKey).then(function(res){
      qlikImpEnd();
      if(res.ok)qlikStampQ(stampKey,q,d.rows);
      sum.items.push({label:label,rows:d.rows,ok:res.ok,msg:res.msg,detail:detail||""});
      return res;
    });
  }
  if(mode==="FcVmPreventivo"){
    chain=chain.then(function(){return load("SY LY (fatturato EUR + traffico anno prec.)",loadFcVmSyLy,"FCVM_SYLY","SY LY "+mn+" "+(CFG_YEAR-1)+" EUR (Qlik).xlsx","fc_syly");});
    sum.notes.push("Il target di fatturato FC+VM non viene da Qlik: resta il file del planning (Target Fatturato). Anagrafica FC/VM, malattie e aggiunte restano manuali.");
  }else{
    chain=chain.then(function(){return sasResResolvePrev().then(function(sr){sasRes=sr;});}); // riserva SAS del mese prima (archivio «Chiudi mese»)
    chain=chain.then(function(){return load("Risultati (fatturato EUR + traffico)",loadFcVmResults,"FCVM_RESULTS","RISULTATI FC + VM "+mn+" "+CFG_YEAR+" (Qlik).xlsx","fc_results");})
    .then(function(){
      var sp=qlikParseCsv(need("SAS_STORE").csv),ce=sp.headers.indexOf("month_end_date"),maxEnd="";
      if(ce>=0)sp.rows.forEach(function(x){if(x[ce]>maxEnd)maxEnd=x[ce];});
      var t=new Date(),iso=t.getFullYear()+"-"+("0"+(t.getMonth()+1)).slice(-2)+"-"+("0"+t.getDate()).slice(-2);
      if(maxEnd&&maxEnd>iso)sum.notes.push("⚠ Il periodo retail termina il "+maxEnd.split("-").reverse().join("/")+": i dati sono parziali (si aggiornano fino a fine periodo).");
      return load("SAS Negozi (per BDG extra)",loadFcVmSas,"SAS_STORE","SAS STORE "+mn+" "+CFG_YEAR+" (Qlik).xlsx","fc_sas");
    }).then(function(){
      if(!Object.keys(FC_EMP).length)sum.notes.push("⚠ Anagrafica FC/VM non ancora caricata: il SAS Area non può essere abbinato ai Field Coach (carica l'anagrafica e poi «Importa ultima estrazione»).");
      return load("SAS Area (Field Coach)",loadFcVmSasArea,"SAS_FC","SAS FC + VM "+mn+" "+CFG_YEAR+" (Qlik).xlsx","fc_sas_area","abbinamento per nome del Field Coach");
    }).then(function(){return load("Mese precedente (forecast e fatturato EUR → esubero)",loadFcVmPrevResults,"FCVM_PREV","RISULTATI MESE PRECEDENTE (Qlik).xlsx","fc_prev");})
    .then(function(){if(sasRes)sasResApplyPrev(sasRes,sum);});
    sum.notes.push("Target, anagrafica FC/VM, malattie, inventari+accuracy e aggiunte restano manuali. Riserva SAS del mese prima: dall'archivio «Chiudi mese» (altrimenti da Excel).");
  }
  chain.then(function(){try{autoSave();}catch(e){}
    if(sum.empty)sum.notes.unshift("⚠ Qlik non ha ancora dati per "+qlikPeriodLabel()+" in almeno una voce (periodo non chiuso o dati non ancora consolidati): riprova a periodo chiuso.");
    done(null,sum);},function(e){done(typeof e==="string"?e:(e&&e.message)||String(e));});
}

// ── orchestrazione e interfaccia ─────────────────────────────────────────
function qlikEligible(){return (PRIZE_MODE==="mensile"||PRIZE_MODE==="fcvm")&&QLIK_REGIONS.indexOf(REGION)>=0;}
// Modo dell'estrattore: Consuntivo | Preventivo (premi negozio) oppure FcVmConsuntivo | FcVmPreventivo (premi FC+VM)
function qlikModeName(){var p=MODE==="preventivo"?"Preventivo":"Consuntivo";return PRIZE_MODE==="fcvm"?"FcVm"+p:p;}
function qlikModeLabel(){var m=qlikModeName();return (m.indexOf("FcVm")===0?"FC+VM ":"")+(m.indexOf("Preventivo")>=0?"PREVENTIVO":"CONSUNTIVO");}
function qlikPeriodLabel(){var n=QLIK_MN[CFG_MONTH]||"";return n.charAt(0)+n.slice(1).toLowerCase()+" "+CFG_YEAR;}
// ── barra di avanzamento ───────────────────────────────────────────────
function qlikProgBegin(mode,extract){
  var pl=QLIK_PLAN[mode]||{ext:[],extT:[],imp:[]};
  if(mode==="Consuntivo"&&REGION==="italia")pl={ext:pl.ext,extT:pl.extT,imp:pl.imp.filter(function(l){return l!=="Vendite USA";})};
  QLIK_UI.plan=pl;QLIK_UI.extract=!!extract;QLIK_UI.phase=extract?"extract":"import";
  QLIK_UI.t0=Date.now();QLIK_UI.stepT0=QLIK_UI.t0;QLIK_UI.pctMax=0;QLIK_UI.impIdx=extract?-1:0;QLIK_UI.impDone=0;QLIK_UI.sub="";
  qlikTickStart();
}
function qlikImpBegin(){QLIK_UI.impIdx=QLIK_UI.impDone;QLIK_UI.stepT0=Date.now();QLIK_UI.sub="";qlikRefreshProgress();}
function qlikImpEnd(){QLIK_UI.impDone++;QLIK_UI.stepT0=Date.now();qlikRefreshProgress();}
// Modello della barra: fasi (lettura da Qlik, poi caricamento nell'app), stato di ciascuna e percentuale.
// La fase attiva conta in modo asintotico (durata tipica) cosi' la barra avanza anche durante i passi lunghi.
function qlikProgressModel(now){
  var U=QLIK_UI,p=U.plan||{ext:[],extT:[],imp:[]};now=now||Date.now();
  var nExt=U.extract?p.ext.length:0,nImp=p.imp.length,total=(nExt+nImp)||1,units=0,ext=[],imp=[],cur="",hint="";
  var el=Math.max(0,(now-U.stepT0)/1000);
  if(U.extract){
    var act=U.phase==="extract"?Math.max(1,U.step||1):nExt+1;
    p.ext.forEach(function(l,i){
      var n=i+1,t=p.extT[i]||10,st=n<act?"done":(n===act?"active":"pending");
      ext.push({label:l,state:st});
      if(st==="done")units+=1;else if(st==="active"){units+=(U.phase==="extract"&&!U.step)?0:Math.min(0.95,1-Math.exp(-el/t));cur="Lettura da Qlik — "+l;hint=(t>=20?"di solito circa "+t+" s":"");}
    });
    if(U.phase==="extract"&&!U.step){cur="Avvio dell'estrattore e connessione a Qlik…";hint="";}
  }
  p.imp.forEach(function(l,i){
    var st=i<U.impDone?"done":(U.phase==="import"&&i===U.impIdx?"active":"pending");
    imp.push({label:l,state:st});
    if(st==="done")units+=1;else if(st==="active"){units+=Math.min(0.9,1-Math.exp(-el/1.5));cur="Caricamento nell'app — "+l;}
  });
  if(U.phase==="import"&&U.sub)cur=U.sub;
  if(U.phase==="import"&&!cur)cur=U.extract?"Controllo dei dati estratti…":"Ricerca dell'ultima estrazione…";
  var pct=Math.min(99,Math.round(units/total*100));U.pctMax=Math.max(U.pctMax||0,pct); // la barra non torna mai indietro
  return {pct:U.pctMax,ext:ext,imp:imp,now:cur,hint:hint,elapsed:Math.round((now-U.t0)/1000),secsInStep:Math.round(el),extract:U.extract};
}
function qlikProgressHtml(){
  var m=qlikProgressModel(),mmss=function(s){return ("0"+Math.floor(s/60)).slice(-2)+":"+("0"+(s%60)).slice(-2);};
  var chip=function(c){var ic=c.state==="done"?'<span style="color:#2d7a3a;font-weight:700">✓</span>':(c.state==="active"?'<span class="qk-spin"></span>':'<span style="color:#cfc9bf">○</span>');return '<span class="qk-chip '+c.state+'">'+ic+' '+esc(c.label)+'</span>';};
  var h='<div class="qk-card">';
  h+='<div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><b style="font-size:11px;color:#2c2925">⚡ '+(m.extract?'Importazione da Qlik':'Importazione ultima estrazione')+' — '+esc(qlikModeLabel()+' '+qlikPeriodLabel())+'</b>';
  h+='<span style="margin-left:auto;font-size:11px;color:#8a8680;font-variant-numeric:tabular-nums">'+mmss(m.elapsed)+'</span>';
  h+='<b style="font-size:13px;color:#a07d2c;min-width:38px;text-align:right;font-variant-numeric:tabular-nums">'+m.pct+'%</b>';
  h+='<button class="exp-btn btn-red" style="padding:3px 12px;font-size:10px" onclick="qlikCancel()">Annulla</button></div>';
  h+='<div class="qk-bar"><div class="qk-fill" style="width:'+m.pct+'%"></div></div>';
  h+='<div style="margin:9px 0 8px;font-size:11px;color:#4e4b48"><span class="qk-spin"></span> <b>'+esc(m.now)+'</b> <span style="color:#8a8680">· '+m.secsInStep+' s'+(m.hint?' ('+esc(m.hint)+')':'')+'</span></div>';
  h+='<div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center">';
  if(m.extract&&m.ext.length)h+='<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center"><span style="font-size:9px;font-weight:700;color:#a09a92;text-transform:uppercase;letter-spacing:.8px;margin-right:2px">Lettura da Qlik</span>'+m.ext.map(chip).join('')+'</div>';
  if(m.imp.length)h+='<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center"><span style="font-size:9px;font-weight:700;color:#a09a92;text-transform:uppercase;letter-spacing:.8px;margin-right:2px">Caricamento nell\'app</span>'+m.imp.map(chip).join('')+'</div>';
  h+='</div></div>';
  return h;
}
function qlikRefreshProgress(){try{var el=document.getElementById("qlikProgress");if(el)el.innerHTML=QLIK_UI.busy?qlikProgressHtml():"";}catch(e){}}
function qlikTickStart(){
  if(window._qlikTick)return;
  window._qlikTick=setInterval(function(){
    if(!QLIK_UI.busy){clearInterval(window._qlikTick);window._qlikTick=null;qlikRefreshPanel();return;}
    qlikRefreshProgress();
  },400);
}
// Suggerimento in coda ai messaggi d'errore piu' comuni dell'estrattore (credenziali, rete, chiave scaduta).
function qlikHint(err){
  err=String(err||"");
  if(/credenzial/i.test(err))return err+"\nCosa fare: apri l'estrattore dal menu Start → Credenziali e configura la password SQL / la chiave Qlik.";
  if(/interrott/i.test(err))return err;
  if(/connession|remoto|timeout|unauthor|401|403|rete/i.test(err))return err+"\nCosa fare: controlla di essere in rete aziendale o VPN e che la chiave Qlik sia valida e non scaduta (estrattore → Credenziali).";
  if(/BDG vuoto|senza righe|non disponibil/i.test(err))return err+"\nCosa fare: Qlik non ha ancora i dati di questo mese: riprova a periodo chiuso.";
  return err;
}
function qlikStart(extract){
  if(QLIK_UI.busy)return;
  if(!qlikEligible()){alert("L'estrazione Qlik è disponibile (in test) solo per i Premi mensili e FC+VM (Internazionale e Italia).");return;}
  var mode=qlikModeName();
  QLIK_UI.busy=true;QLIK_UI.error="";QLIK_UI.step=0;QLIK_UI.total=0;QLIK_UI.label=extract?"avvio estrattore…":"ricerca ultima estrazione…";
  qlikProgBegin(mode,extract);
  qlikRefreshPanel();
  function end(err,sum){
    QLIK_UI.busy=false;QLIK_UI.phase=null;QLIK_UI.sub="";
    if(err)QLIK_UI.error=qlikHint(err);else{QLIK_UI.error="";QLIK_UI.last=sum;}
    qlikRefreshPanel();try{rSources();}catch(e){}
  }
  qlikCall(extract?"qlikExtract":"qlikLatest",{mode:mode,year:CFG_YEAR,month:CFG_MONTH},function(r){
    if(!r||!r.ok||!r.found){end((r&&r.error)||"Nessuna estrazione "+mode+" completata trovata per "+qlikPeriodLabel()+". Usare «Scarica da Qlik».");return;}
    QLIK_UI.phase="import";QLIK_UI.stepT0=Date.now();QLIK_UI.impIdx=0;QLIK_UI.impDone=0;QLIK_UI.sub="";
    qlikRefreshPanel();
    qlikApply(r,end);
  });
}
function qlikCancel(){qlikCall("qlikCancel",{},null);}
// Spunta ⚡ accanto alle voci di completezza coperte da un import Qlik del mese configurato
function qlikBadgeFor(label){
  var key=null;
  if(PRIZE_MODE==="fcvm"){
    if(label==="SY LY (Fatt.+Traffico)")key="fc_syly";
    else if(label==="Risultati (Fatt.+Traffico CY)"||label==="SY CY calcolata")key="fc_results";
    else if(label.indexOf("Risultati Mese Precedente")===0)key="fc_prev";
    else if(label.indexOf("SAS Area (valore")===0)key="fc_sas_area";
    else if(label==="SAS Negozi (per BDG extra)")key="fc_sas";
  }else if(label==="Risultati BDG"||label==="Esubero"||label==="% Digital (cons.)")key="cons_bdg_results";
  else if(label==="Subscription rate (cons.)"){var sb=IMPORT_STAMPS.cons_bdg_results;if(sb&&sb.q&&sb.q.sub)key="cons_bdg_results";}
  else if(/^SAS( |$)/.test(label))key="cons_sas_results";
  else if(label==="Fatt. Personale USA")key="cons_usa_personal_sales";
  else if(label==="SY LY Last Year")key="syly";
  if(!key)return "";
  var s=IMPORT_STAMPS[key];
  if(!s||!s.q||s.m!==CFG_MONTH||s.y!==CFG_YEAR)return "";
  return ' <span title="Da estrazione Qlik del '+esc(qlikFmtDt(s.q.at))+' ('+esc(s.q.run||"")+')" style="color:#a07d2c;font-size:10px">⚡</span>';
}
function qlikPanelHtmlCore(){
  var h='<div class="wg-title">⚡ Estrazione automatica da Qlik <span style="font-size:9px;font-weight:400;color:#a09a92">test — Internazionale e Italia: premi mensili e FC+VM</span></div>';
  var box='font-size:10px;color:#8a8680;margin-bottom:8px';
  if(!qlikEligible())return h+'<div style="'+box+'">Disponibile, in questa fase di test, solo per i <b>Premi mensili e FC+VM (Internazionale e Italia)</b>.</div>';
  if(QLIK_HOST.status==="none")return h+'<div style="'+box+'">Disponibile solo nell\'app desktop (non nel browser).</div>';
  if(QLIK_HOST.status==="old")return h+'<div style="'+box+';color:#a32d2d">Questa versione dell\'app desktop non supporta l\'estrazione Qlik: installare l\'aggiornamento (BoggiIncentivi_Setup.exe).</div>';
  if(QLIK_HOST.status!=="ok")return h+'<div style="'+box+'">Verifica del collegamento con l\'estrattore…</div>';
  var info=QLIK_HOST.info||{},mode=qlikModeName(),lbl=qlikModeLabel()+" "+qlikPeriodLabel(),blockers=[];
  if(!info.engineFound)blockers.push("Estrattore non installato ("+esc(info.enginePath||"")+"): eseguire INSTALLA.bat del pacchetto Boggi Incentivi Extractor.");
  else{
    if(!info.qlikCredential)blockers.push("Credenziale Qlik non configurata: aprire «Boggi Incentivi» (estrattore) → Configurazione credenziali.");
    if((mode==="Consuntivo"||mode==="FcVmConsuntivo")&&!info.sqlCredential)blockers.push("Credenziale SQL non configurata (serve al consuntivo SAS): aprire l\'estrattore → Configurazione credenziali.");
    if(info.qlikExpiry){var days=Math.floor((new Date(info.qlikExpiry+"T00:00:00")-new Date())/86400000)+1;
      if(days<0)blockers.push("Chiave Qlik SCADUTA il "+esc(info.qlikExpiry.split("-").reverse().join("/"))+": rinnovarla nell\'estrattore.");
      else if(days<=30)h+='<div style="font-size:10px;color:#856404;margin-bottom:6px">⚠ Chiave Qlik in scadenza il '+esc(info.qlikExpiry.split("-").reverse().join("/"))+' ('+days+' giorni).</div>';}
  }
  var what=mode==="Preventivo"?'<b>SY LY</b> (anno precedente)':mode==="FcVmPreventivo"?'<b>SY LY</b> (fatturato EUR e traffico dell\'anno precedente)':mode==="FcVmConsuntivo"?'<b>risultati (fatturato EUR, traffico), mese precedente per l\'esubero, SAS Area e SAS Negozi</b>':(REGION==="italia"?'<b>BDG e SAS Store</b>':'<b>BDG, SAS Store e vendite personali USA</b>');
  h+='<div style="'+box+'">Scarica '+what+' del mese configurato e li carica come i file manuali. Prima di partire <b>chiudi Sales Monitor nel browser</b> (le selezioni Qlik possono interferire).</div>';
  blockers.forEach(function(b){h+='<div style="font-size:10px;color:#a32d2d;margin-bottom:4px">❌ '+b+'</div>';});
  var dis=QLIK_UI.busy||blockers.length;
  h+='<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">';
  h+='<button class="exp-btn btn-amber" '+(dis?'disabled style="opacity:.5;cursor:not-allowed"':'')+' onclick="qlikStart(true)" title="Lancia l\'estrattore Qlik per il mese configurato (consuntivo circa 1 minuto)">⚡ Scarica da Qlik — '+esc(lbl)+'</button>';
  h+='<button class="exp-btn" '+(dis?'disabled style="opacity:.5;cursor:not-allowed"':'')+' onclick="qlikStart(false)" title="Importa l\'ultima estrazione già completata per questo mese, senza interrogare Qlik">&#128194; Importa ultima estrazione</button>';
  h+='</div>';
  h+='<div id="qlikProgress">'+(QLIK_UI.busy?qlikProgressHtml():'')+'</div>';
  if(QLIK_UI.error)h+='<div style="margin-top:8px;padding:8px;background:#fef6f0;border:1px solid #f8d7da;border-radius:5px;font-size:10px;color:#a32d2d">'+esc(QLIK_UI.error)+'</div>';
  var L=QLIK_UI.last;
  if(L){
    h+='<div style="margin-top:10px;font-size:10px;color:#4e4b48"><b>Ultimo import ('+esc(L.mode)+')</b> — estrazione del '+esc(qlikFmtDt(L.at))+(L.duration?' ('+Math.round(L.duration)+' s)':'')+' · <span style="color:#a09a92">'+esc(L.run)+'</span></div>';
    h+='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px;margin-top:6px">';
    L.items.forEach(function(it){
      h+='<div title="'+esc(it.msg||"")+'" style="padding:5px 8px;border-radius:5px;border:1px solid '+(it.ok?'#d4edda':'#f8d7da')+';background:'+(it.ok?'#f0faf2':'#fef6f0')+';font-size:10px"><b>'+(it.ok?'✅ ':'❌ ')+esc(it.label)+'</b> · '+it.rows+' righe'+(it.detail?'<br><span style="color:#8a8680">'+esc(it.detail)+'</span>':'')+'</div>';
    });
    h+='</div>';
    var notes=(L.warnings||[]).concat(L.notes||[]);
    if(notes.length)h+='<ul style="margin:8px 0 0 18px;padding:0;font-size:10px;color:#5c4a00">'+notes.map(function(n){return '<li>'+esc(n)+'</li>';}).join("")+'</ul>';
  }
  return h;
}
function qlikRefreshPanel(){
  try{var el=document.getElementById("qlikPanelWrap");if(el)el.innerHTML=qlikPanelHtml();}catch(e){}
}
