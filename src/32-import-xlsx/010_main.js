// === CURRENCY & FC LOOKUP BY ENTE ===
var ENTE_CU={"209":{cu:"CHF",ex:1.3756},"211":{cu:"GBP",ex:1.1692},"213":{cu:"EUR",ex:1},"215":{cu:"EUR",ex:1},"216":{cu:"EUR",ex:1},"217":{cu:"EUR",ex:1},"219":{cu:"EUR",ex:1},"220":{cu:"HKD",ex:0.11764},"221":{cu:"EUR",ex:1},"222":{cu:"EUR",ex:1},"223":{cu:"SGD",ex:0.68603},"224":{cu:"SEK",ex:0.08836},"226":{cu:"HUF",ex:0.00253},"228":{cu:"EUR",ex:1},"230":{cu:"EUR",ex:1},"231":{cu:"EUR",ex:1},"240":{cu:"DKK",ex:0.13},"241":{cu:"USD",ex:0.9},"245":{cu:"USD",ex:0.9},"900":{cu:"EUR",ex:1}};
_origCU=JSON.stringify(ENTE_CU); // stato iniziale per «modifiche non salvate» (dichiarata in 86-session-io)
var ENTE_FC={};

// === JOB TITLE PARSER: take first recognized role from cell ===
function normalizeJob(raw){
  if(!raw)return{j:"SA",f:"SA"};
  var s=String(raw).toUpperCase().trim();
  // Match roles in priority order (longest first to avoid partial matches)
  var roles=["SSAP","SSA","SCS","VSM","SM","JSA","SA"];
  var f="SA";
  for(var i=0;i<roles.length;i++){
    // Match as whole word or at start: "SCS/SA" -> SCS, "SM / Visual" -> SM
    var rx=new RegExp("\\b"+roles[i]+"\\b");
    if(rx.test(s)){f=roles[i];break}
  }
  // j = f (modifiers DEPT/NO SAS/NO DIGITAL are applied by store settings)
  return{j:f,f:f};
}

// Parse number from string, handling thousand separators (1,234.56 or 1.234,56)
function parseNum(s){
  if(typeof s==="number")return s;
  var raw=String(s||"0").trim();
  // Formato contabile: (1.234,56) = negativo
  var neg=/^\(.*\)$/.test(raw);
  s=raw.replace(/[^\d.,\-]/g,"");
  if(!s||s==="0")return 0;
  // If both . and , present: last one is decimal separator
  var lastDot=s.lastIndexOf("."),lastComma=s.lastIndexOf(",");
  if(lastDot>=0&&lastComma>=0){
    if(lastComma>lastDot){s=s.replace(/\./g,"").replace(",",".")}// 1.234,56 -> 1234.56
    else{s=s.replace(/,/g,"")}// 1,234.56 -> 1234.56
  }else if(lastComma>=0){
    // Solo virgola: migliaia solo se a gruppi di 3 e senza zero iniziale
    // (2,900 -> 2900; 1,234,567 -> 1234567), altrimenti decimale (1,5 -> 1.5; 0,125 -> 0.125)
    if(/^-?[1-9]\d{0,2}(,\d{3})+$/.test(s))s=s.replace(/,/g,"");
    else s=s.replace(",",".");
  }else if(lastDot>=0){
    // Solo punto, regola italiana: punto = migliaia se a gruppi di 3 senza zero
    // iniziale (1.500 -> 1500; 1.234.567 -> 1234567), altrimenti decimale (12.5; 0.125)
    if(/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");
  }
  var n=parseFloat(s)||0;
  return neg?-Math.abs(n):n;
}

// Rapporti e percentuali (UPT, CR, accuracy, % SAS, % digital...): un solo separatore
// e` SEMPRE decimale, mai migliaia ("1.856" UPT -> 1.856; "12,345" -> 12.345).
// Con entrambi i separatori vale parseNum (l'ultimo e` il decimale).
function parseRatio(s){
  if(typeof s==="number")return s;
  var t=String(s==null?"":s).trim();
  if(t.indexOf(".")>=0&&t.indexOf(",")>=0)return parseNum(t);
  var neg=/^\(.*\)$/.test(t);
  t=t.replace(/[^\d.,\-]/g,"").replace(",",".");
  var n=parseFloat(t)||0;
  return neg?-Math.abs(n):n;
}

// === Ricerca colonna per intestazione (tutti gli import consuntivo/target) ===
// hdrs: intestazioni gia` in minuscolo; cands: candidati dal PIU` specifico al meno.
// Regole (prima: vinceva la prima colonna da sinistra che conteneva un candidato qualsiasi):
//  1. i candidati si provano nell'ordine; per ognuno prima l'intestazione identica, poi quella
//     che lo contiene;
//  2. se piu` colonne corrispondono allo stesso candidato (es. «cr 2025» e «cr 2026» per
//     «cr 20») si preferisce quella con l'anno configurato e si scartano quelle dell'anno
//     precedente o marcate LY/PY/prev; a parita` resta la prima e la scelta viene annotata.
// opt.skip: parti di intestazione da ignorare (es. ["fcst","forecast"]).
var HDR_NOTES=[]; // scelte ambigue dell'ultimo import, mostrate nel riepilogo
function _colLetter(i){var s="";i++;while(i>0){var r=(i-1)%26;s=String.fromCharCode(65+r)+s;i=Math.floor((i-1)/26);}return s;}
function _fixCol(label,idx){HDR_NOTES.push("Intestazione «"+label+"» non trovata: usata la colonna fissa "+_colLetter(idx)+" (posizione storica del file): controlla che sia giusta");}
// Foglio del mese m (1-12) per nome intero (italiano o inglese)
// o per numero come token isolato ("02", "2", "02-2026" si'; "2026" no). null se nessuno.
var MONTH_NAMES_IT=["","gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
var MONTH_NAMES_EN=["","january","february","march","april","may","june","july","august","september","october","november","december"];
function sheetForMonth(names,m){
  if(!m||!names)return null;
  var it=MONTH_NAMES_IT[m],en=MONTH_NAMES_EN[m];
  var num=new RegExp("(^|\\D)0?"+m+"(\\D|$)");
  var i,l;
  for(i=0;i<names.length;i++){l=String(names[i]).toLowerCase();if(l.indexOf(it)>=0||l.indexOf(en)>=0)return names[i];}
  for(i=0;i<names.length;i++){l=String(names[i]).toLowerCase();if(num.test(l))return names[i];}
  return null;
}
// Mese (1-12) riconosciuto nel nome di un file/foglio, o 0 se assente/ambiguo.
// Es. "Incentivi_consuntivo_AGOSTO_2026.xlsx" -> 8; "FCVM_08_2026 ITA.xlsx" -> 8; "DATI W31-34.xlsx" -> 0.
function monthFromName(name){
  var l=String(name||"").toLowerCase(),found=[];
  for(var m=1;m<=12;m++){if(l.indexOf(MONTH_NAMES_IT[m])>=0||l.indexOf(MONTH_NAMES_EN[m])>=0)found.push(m);}
  if(found.length===1)return found[0];
  if(found.length>1)return 0;
  // numero di mese accanto a un anno: 08_2026, 08-2026, 2026_08, 2026.08
  var r=l.match(/(?:^|\D)(0?[1-9]|1[0-2])[\s._-]+(20\d\d)(?:\D|$)/)||null;
  if(r)return parseInt(r[1],10);
  r=l.match(/(?:^|\D)(20\d\d)[\s._-]+(0?[1-9]|1[0-2])(?:\D|$)/);
  if(r)return parseInt(r[2],10);
  return 0;
}
function hdrFind(hdrs,cands,opt){
  opt=opt||{};var skip=opt.skip||[];
  var ok=function(h){if(!h)return false;for(var s=0;s<skip.length;s++)if(h.indexOf(skip[s])>=0)return false;return true;};
  var yr=typeof CFG_YEAR!=="undefined"?String(CFG_YEAR):"",ly=yr?String(CFG_YEAR-1):"";
  var score=function(h){var s=0;if(yr&&h.indexOf(yr)>=0)s+=2;
    if((ly&&h.indexOf(ly)>=0)||/(^|[^a-z])(ly|py)([^a-z]|$)|prev|last year|anno prec/.test(h))s-=2;return s;};
  var pick=function(list,cand){
    if(list.length<2)return list[0];
    var best=list[0],bs=score(hdrs[best]),tie=false;
    for(var i=1;i<list.length;i++){var sc=score(hdrs[list[i]]);if(sc>bs){best=list[i];bs=sc;tie=false;}else if(sc===bs)tie=true;}
    if(tie)HDR_NOTES.push("Colonna «"+String(cand).trim()+"»: trovate "+list.length+" colonne ("+list.map(function(c){return "«"+hdrs[c]+"»"}).join(", ")+"), usata «"+hdrs[best]+"»");
    return best;
  };
  for(var i=0;i<cands.length;i++){
    var c=String(cands[i]),ct=c.trim(),ex=[],inc=[];
    for(var ci=0;ci<hdrs.length;ci++){var h=hdrs[ci];if(!ok(h))continue;if(h===ct)ex.push(ci);else if(h.indexOf(c)>=0)inc.push(ci);}
    if(ex.length)return pick(ex,c);
    if(inc.length)return pick(inc,c);
  }
  return -1;
}

// === OCCUPAZIONE (full-time / part-time) ===
// e.po = % di occupazione: 100 = full-time, <100 = part-time (es. 60). Assente = dato non presente nel file HR
// (allora l'app non mostra nulla: mai assumere "full-time" per un dato che non c'e'). e.pt = tipo part-time Zucchetti.
function occNum(v){
  if(typeof v==="number")return isFinite(v)?v:null;
  var s=String(v==null?"":v).replace("%","").replace(",",".").replace(/[^\d.\-]/g,"");
  var n=parseFloat(s);return isNaN(n)?null:n;
}
// Zucchetti (Italia e vecchio estero): percentuale_ptime (0 = full-time) + tipo_parttime_descrizione (No/Orizzontale/Verticale/Misto)
function occFromZucchetti(pct,descr){
  var p=occNum(pct),d=String(descr==null?"":descr).trim(),dl=d.toLowerCase();
  var dTipo=(dl===""||dl==="no"||dl==="si"||dl==="sì")?"":d; // "si/no" non sono un tipo di part-time
  // Valori tra 0 e 1 = frazione (file ritoccati a mano, es. 0,857): un part-time all'1% non esiste, quindi x100
  if(p!=null&&p>0&&p<=1)p=p*100;
  if(p!=null&&p>=100)return{po:100,pt:""};
  if(p!=null&&p>0)return{po:Math.round(p*100)/100,pt:dTipo};
  if(dl!==""&&dl!=="no")return null; // part-time dichiarato ma senza percentuale: sconosciuto
  return{po:100,pt:""}; // 0, "No" o cella vuota con la colonna presente = full-time
}
// Workday: FTE (1 = full-time, 0.8 = 80%) + Time Type (Full time / Part time)
function occFromWorkday(fte,ttype){
  var f=occNum(fte);
  if(f!=null&&f>0)return{po:Math.min(100,Math.round(f*10000)/100),pt:""};
  if(wdNorm(ttype)==="FULL TIME")return{po:100,pt:""};
  return null;
}

// === WORKDAY: nuovo export HR (estero dal preventivo ottobre 2026, poi Italia) ===
// Colonne per nome header (identificate dal nome, non dall'indice). Stipendio = Prorated Monthly Salary (quello
// effettivamente pagato, come il vecchio CODICE_INTERNO), BDG = Amount del piano "Budget Amount" (mensile).
// Ruolo = Primary Job Title; ASM = VSM, STK = SA. FC / VM / HR e ogni ruolo non di negozio restano fuori.
var WD_ENTE={"BOGGI-SWITZERLAND SA":209,"BOGGI (UK) LTD":211,"BOGGI IRELAND FASHION LIMITED":213,"BOGGI FRANCE SARL":215,"BOGGI HISPANIA SL":216,"BOGGI DEUTSCHLAND GMBH":217,"BOGGI AUSTRIA GMBH":219,"BOGGI HONG KONG LTD":220,"BOGGI LUXEMBOURG SARL":221,"BOGGI BELGIUM NV":222,"BOGGI SINGAPORE PTE LTD":223,"BOGGI SWEDEN AB":224,"BOGGI HUNGARY KFT":226,"BOGGI HOLLAND BV":228,"BOGGI HELLAS SA":230,"B1939M UNIPESSOAL LDA":231,"BOGGI DENMARK APS":240};
// DEPUTY SM / DEPUTY ASM: ruolo acquisito (decisione utente 09/12/2026) = trattati come SM / VSM.
var WD_JOBS={"SM":"SM","DEPUTY SM":"SM","ASM":"VSM","DEPUTY ASM":"VSM","SSAP":"SSAP","SSA":"SSA","SCS":"SCS","SA":"SA","STK":"SA","JSA":"JSA"};
// Italia: tutta la forza lavoro e' nella societa' "BBB SPA" (ente 210, EUR)
var WD_ITALIA_COMPANY="BBB SPA",WD_ITALIA_ENTE=210;
// Gli export Workday dichiarano come area dati solo "A1" (dimension errata): senza correzione sheet_to_json vede 1 riga
// e l'app dice "Foglio vuoto". Ricalcola l'area reale dalle celle presenti.
function fixSheetRef(ws){
  if(!ws)return;
  var maxR=-1,maxC=-1,n=0;
  for(var k in ws){if(k.charAt(0)==="!")continue;var a=XLSX.utils.decode_cell(k);n++;if(a.r>maxR)maxR=a.r;if(a.c>maxC)maxC=a.c;}
  if(!n)return;
  var cur=ws["!ref"]?XLSX.utils.decode_range(ws["!ref"]):null;
  if(!cur||cur.e.r<maxR||cur.e.c<maxC)ws["!ref"]=XLSX.utils.encode_range({s:{r:0,c:0},e:{r:maxR,c:maxC}});
}
function wdNorm(s){return String(s==null?"":s).replace(/\s+/g," ").trim().toUpperCase();}
// Ritorna null se l'header non e' Workday; altrimenti {W:mappa colonne, missing:[nomi mancanti]}
function wdDetect(hdr){
  var H=(hdr||[]).map(function(c){return wdNorm(c).toLowerCase();});
  function col(name,nth){var n=0;for(var i=0;i<H.length;i++){if(H[i]===name){if(n===(nth||0))return i;n++;}}return -1;}
  // Cost Center: export di ottobre = colonna unica "Cost Center" ("1103 CRANS"); export di novembre = "Cost Center - ID" + "Cost Center - Name"
  var ccCol=col("cost center"),ccIdCol=col("cost center - id"),ccNameCol=col("cost center - name");
  if(col("employee id")<0||(ccCol<0&&ccIdCol<0)||col("primary job title")<0)return null;
  var W={id:col("employee id"),first:col("first name"),last:col("last name"),title:col("primary job title"),company:col("company"),cc:ccCol>=0?ccCol:ccIdCol,ccName:ccCol>=0?-1:ccNameCol,
    sal:col("prorated monthly salary"),salCur:col("currency",0),salFreq:col("frequency",0),
    hire:col("hire date"),term:col("termination date - all"),mail:col("emails"),
    fte:col("fte"),ttype:col("time type"),cf:col("codice fiscale"),
    tipo:col("tipo assegnazione premio")}; // occupazione e codice fiscale (Italia): facoltative (se mancano la % non si importa, nessun errore). "tipo": solo file HR dei secondi negozi SM
  // BDG: export di ottobre 2026 = colonne dedicate "Budget Amount / Budget Currency / Budget Frequency";
  // export di preventivo = piano "Compensation Plan"=Budget Amount con "Amount" e secondo "Frequency".
  if(col("budget amount")>=0){
    W.plan=-1;W.amt=col("budget amount");W.amtCur=col("budget currency");W.amtFreq=col("budget frequency");
  }else{
    W.plan=col("compensation plan");W.amt=col("amount");W.amtCur=-1;W.amtFreq=col("frequency",1);
  }
  var missing=[];for(var k in W){if(W[k]<0&&k!=="plan"&&k!=="amtCur"&&k!=="fte"&&k!=="ttype"&&k!=="ccName"&&k!=="cf"&&k!=="tipo")missing.push(k);}
  if(W.plan<0&&col("budget amount")<0)missing.push("plan");
  return{W:W,missing:missing};
}
// o: {parseHireDate,cutoffDate,cutoffStr,cutoffMonth,cutoffYear}. Ritorna {imported,errors}.
function wdParseAnagrafica(json,hdrRow,W,o){
  var imported=[],errors=[];
  var nextMonthStart=new Date(CFG_YEAR,CFG_MONTH,1);
  for(var ri=hdrRow+1;ri<json.length;ri++){
    var row=json[ri];if(!row)continue;
    var cognome=String(row[W.last]||"").trim(),nome=String(row[W.first]||"").trim();
    if(!cognome&&!nome)continue;
    var fullName=cognome+" "+nome;
    var ko=function(reason){errors.push({row:ri+1,name:fullName,reason:reason});};

    // Ruolo (Primary Job Title): solo ruoli di negozio
    var title=wdNorm(row[W.title]);
    var job=WD_JOBS[title];
    if(!job){ko("Ruolo '"+title+"' escluso (FC, VM, HR e ruoli non di negozio non si importano)");continue}
    if(PRIZE_MODE==="seasonal"&&job!=="SM"&&job!=="VSM"){ko("Seasonal: ruolo '"+title+"' escluso (solo SM/VSM)");continue}

    // File HR dei secondi negozi SM (o.secondo): modalita' premio dall'ultima colonna. SOLO BDG = sb 1 (solo premio BDG del negozio,
    // senza le altre voci); NEGOZIO INDIPENDENTE = sb 0 (negozio a se' stante, logiche classiche). Senza valore valido la riga non si importa.
    var sb=0;
    if(o.secondo){
      var tp=wdNorm(W.tipo>=0?row[W.tipo]:"");
      if(/BDG/.test(tp))sb=1;
      else if(/INDIP/.test(tp))sb=0;
      else{ko("Tipo Assegnazione Premio "+(tp?"'"+tp+"' non valido":"mancante")+" (scegliere SOLO BDG oppure NEGOZIO INDIPENDENTE) — riga non importata");continue}
    }

    // Cost Center = "<id negozio> <descrizione>"
    var ccRaw=(String(row[W.cc]==null?"":row[W.cc]).trim()+" "+(W.ccName>=0?String(row[W.ccName]==null?"":row[W.ccName]).trim():"")).trim();
    var ccm=ccRaw.match(/^(\d+)\s*(.*)$/);
    if(!ccm){ko(ccRaw?"Centro di costo '"+ccRaw+"' non di negozio — escluso":"Centro di costo mancante — escluso");continue}
    var cdc=parseInt(ccm[1],10);
    // Italia: stesso filtro negozi dell'anagrafica Zucchetti (mensile <= 6500; seasonal: store ammessi dal piano)
    if(o.italia&&(PRIZE_MODE==="seasonal"?!itSeasStoreAllowed(cdc):cdc>6500)){ko("Centro di costo "+cdc+" escluso"+(PRIZE_MODE==="seasonal"?" (seasonal: solo store ≤ 4999 e "+seasBBRangesLabel()+" da FW26)":""));continue}
    var storeName=(cdc+" "+(ccm[2].trim()||"Store "+cdc)).toUpperCase();

    // Cessazione: stessa regola dell'anagrafica Zucchetti (escluso se cessa nel mese premi o prima)
    var termRaw=row[W.term];
    if(termRaw!=null&&String(termRaw).trim()!==""){
      var termDate=o.parseHireDate(termRaw);
      if(!termDate){ko("Data cessazione non leggibile: "+String(termRaw));continue}
      if(termDate<nextMonthStart){ko("Cessato/dimesso il "+termDate.toISOString().slice(0,10)+" (cessazione nel mese premi o precedente)");continue}
    }
    // Assunzione: limite giorno 5
    var hireRaw=row[W.hire],hireDate=o.parseHireDate(hireRaw);
    if(hireDate&&hireDate.toISOString().slice(0,10)>o.cutoffDate.toISOString().slice(0,10)){
      ko("Assunto il "+hireDate.toISOString().slice(0,10)+" — dopo il limite "+o.cutoffStr+" (giorno 5 di "+MONTH_NAMES.IT[o.cutoffMonth]+" "+o.cutoffYear+")");continue}
    if(!hireDate&&hireRaw){ko("Data assunzione non leggibile: "+hireRaw);continue}

    // Matricola: cosi' come nell'export HR (solo cifre; un ID corrotto non si importa)
    var eid=String(row[W.id]==null?"":row[W.id]).trim();
    // Italia: matricole alfanumeriche (A0000005, CW00012) oltre alle 6 cifre dei nuovi assunti
    if(!(o.italia?/^[A-Za-z0-9]+$/:/^\d+$/).test(eid)){ko("ID non valido: '"+eid+"'");continue}

    // Societa' -> ente (valuta e cambio da ENTE_CU)
    var comp=wdNorm(row[W.company]),ente=WD_ENTE[comp];
    if(o.italia){
      if(comp!==WD_ITALIA_COMPANY){ko("Societa' '"+comp+"' non italiana (atteso "+WD_ITALIA_COMPANY+") — escluso dall'area Italia");continue}
      ente=WD_ITALIA_ENTE;
    }else if(comp===WD_ITALIA_COMPANY){ko("Societa' italiana ("+comp+"): importare il file dall'area Italia");continue}
    if(!ente){ko("Societa' '"+comp+"' non riconosciuta (manca la mappatura ente)");continue}
    var cuInfo=ENTE_CU[String(ente)]||{cu:"EUR",ex:1};
    var fileCu=wdNorm(row[W.salCur]);
    if(fileCu&&fileCu!==cuInfo.cu){ko("Valuta stipendio "+fileCu+" diversa da quella dell'ente "+ente+" ("+cuInfo.cu+")");continue}
    // I negozi USA hanno un calcolo a parte (commissioni): non gestibili con i secondi negozi
    if(o.secondo&&(cuInfo.cu==="USD"||USA_STORES.indexOf(cdc)>=0)){ko("Negozio USA ("+cdc+"): non gestito dal file dei secondi negozi");continue}

    // Stipendio e BDG. Estero: senza uno dei due non si importa. Italia (come Zucchetti): escluso solo se mancano entrambi.
    var sal=parseNum(row[W.sal]);
    var bdg=parseNum(row[W.amt]);
    if(o.italia){
      if(!(sal>0)&&!(bdg>0)){ko("BDG lordo e stipendio entrambi vuoti — escluso dal piano incentivi");continue}
    }else{
      if(!(sal>0)&&!sb){ko("Stipendio mancante — escluso dal piano incentivi");continue} // SOLO BDG: serve solo il BDG, lo stipendio non entra nel calcolo
      if(!(bdg>0)){ko("BDG mancante — escluso dal piano incentivi");continue}
    }
    if(bdg>0&&((W.plan>=0&&wdNorm(row[W.plan])!=="BUDGET AMOUNT")||wdNorm(row[W.amtFreq])!=="MONTHLY")){ko("BDG non valido (piano '"+(W.plan>=0?row[W.plan]:"Budget Amount")+"', frequenza '"+row[W.amtFreq]+"': atteso Budget Amount mensile)");continue}
    var bdgCu=W.amtCur>=0?wdNorm(row[W.amtCur]):"";
    if(bdgCu&&bdgCu!==cuInfo.cu){ko("Valuta BDG "+bdgCu+" diversa da quella dell'ente "+ente+" ("+cuInfo.cu+")");continue}
    if(sal>0&&wdNorm(row[W.salFreq])!=="MONTHLY")errors.push({row:ri+1,name:fullName,reason:"IMPORTATO CON AVVISO: frequenza stipendio '"+row[W.salFreq]+"' (atteso Monthly) — verificare con HR"});

    // Mid-season internazionale: dept store esclusi
    if(!o.italia&&PRIZE_MODE==="seasonal"&&SEASON_PERIOD==="mid"&&isD(cdc)){ko("Dept store ("+cdc+") escluso dal Mid-Season — premio solo a fine stagione");continue}

    // FC del negozio: FC_MAP, fallback ENTE_FC (il file Workday non ha la colonna FC). Italia: come Zucchetti, fc vuoto e solo mf da FC_MAP.
    var fc="";
    (function(){var _mp=FC_MAP[String(cdc)];if(_mp){var _fa=Array.isArray(_mp.fc)?_mp.fc[0]:_mp.fc;if(_fa&&FC_EMP[_fa]){var _fe=FC_EMP[_fa];fc=_fe.n+' '+_fe.c;return;}}fc=o.italia?'':(ENTE_FC[String(ente)]||'');})();

    // Email: "indirizzo (NOME)", anche piu' indirizzi su righe diverse -> il primo
    var em=String(row[W.mail]||"").match(/[^\s;,()<>]+@[^\s;,()<>]+/);
    var email=em?em[0]:"";

    var emp={
      si:cdc,s:storeName,m:eid,
      c:cognome.toUpperCase(),n:nome.toUpperCase(),
      j:job,f:job,rl:sal>0?sal:0,ib:bdg>0?bdg:0,
      fc:fc,en:ente,
      rb:0,rbn:0,rd:0,rs:0,rp:0,rsa:0,rdc:0,rcs:0,ra:0,
      ml:0,vi:0,tl:0,tn:0,sc:0,il:0,
      ps:"NO",dv:0,md:0,pq:0,
      cu:cuInfo.cu,ex:cuInfo.ex,
      mp:email,
      mf:fc?fc.toLowerCase().replace(/ /g,'.')+'@boggi.com':''
    };
    if(o.italia){emp.cf=W.cf>=0?sanitizeCF(row[W.cf]):"";emp.ibFromAY=false;}
    if(o.secondo){emp.sec=1;emp.sb=sb;} // riga del file HR dei secondi negozi (sb=1: solo premio BDG)
    var oc=occFromWorkday(W.fte>=0?row[W.fte]:null,W.ttype>=0?row[W.ttype]:null);
    if(oc)emp.po=oc.po;
    imported.push(emp);
  }
  return{imported:imported,errors:errors};
}

// Italia: la matricola dell'anagrafica (E[].m) e' la fonte di verita' e non viene mai modificata.
// Per i file secondari (malattie, articoli, Visual) ritorna la matricola ESATTA dell'anagrafica a cui il valore
// del file corrisponde: prima confronto identico, poi (solo se univoco) confronto sulle cifre senza zeri iniziali
// (es. "A0002134" o "2134" -> "0002134"). Se nessun dipendente corrisponde ritorna il valore del file invariato.
function matrItResolve(raw){
  var s=String(raw==null?"":raw).trim();if(!s)return "";
  var i,n=(typeof E!=="undefined"&&E)?E.length:0;
  for(i=0;i<n;i++){if(String(E[i].m)===s)return String(E[i].m);}
  var d=s.replace(/[^0-9]/g,"").replace(/^0+/,"");if(!d)return s;
  var hit=null,cnt=0;
  for(i=0;i<n;i++){var k=String(E[i].m).replace(/[^0-9]/g,"").replace(/^0+/,"");if(k===d){hit=String(E[i].m);cnt++;}}
  return cnt===1?hit:s;
}

// Data da vari formati (Date, aaaa-mm-gg, gg/mm/aaaa). Usata dall'import anagrafica e dall'import dei secondi negozi SM.
function anagParseDate(val){
  if(!val)return null;
  if(val instanceof Date)return val;
  var s=String(val).trim();
  s=s.replace(/\s*tbc\s*/gi,"").replace(/\?+/g,"").replace(/…+/g,"").replace(/\.{3,}/g,"").trim();
  if(!s)return null;
  var m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if(m)return new Date(parseInt(m[1]),parseInt(m[2])-1,parseInt(m[3]));
  m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if(m)return new Date(parseInt(m[3]),parseInt(m[2])-1,parseInt(m[1]));
  m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if(m&&parseInt(m[1])>12)return new Date(parseInt(m[3]),parseInt(m[2])-1,parseInt(m[1]));
  return null;
}

// === LOAD ANAGRAFICA FROM EXCEL ===
// Nuovo formato HR (foglio "db"): C(2)=dipendente, D(3)=cognome, E(4)=nome, H(7)=data_assunzione,
// I(8)=data_cessazione, O(14)=CODICE_INTERNO (e.rl/salary), P(15)=AZIENDA_PER_COSTI (e.ib/budget),
// U(20)=filiale (store_id), V(21)=filiale_descrizione, W(22)=unita_locale (ente→valuta), AX(49)=Cod_Mansione, DJ(113)=residenza_email
// Vecchio formato (backward compat via header detection): A(0)=Id Empl, C(2)=Ente, E(4)=Store, ...
function loadAnagraficaExcel(file){
  HDR_NOTES=[];
  var reader=new FileReader();
  reader.onload=function(ev){setTimeout(function(){
    try{
      var data=new Uint8Array(ev.target.result);
      var wb=XLSX.read(data,{type:"array",cellDates:true});
      // Find best sheet
      var sheet=null;
      var hints=["db","anagrafica","dipendenti","employees","personale","master"];
      wb.SheetNames.forEach(function(sn){
        var snl=sn.toLowerCase();
        if(!sheet){hints.forEach(function(h){if(snl.indexOf(h)>=0)sheet=sn})}
      });
      if(!sheet)sheet=wb.SheetNames[0];

      var ws=wb.Sheets[sheet];
      fixSheetRef(ws);
      var json=XLSX.utils.sheet_to_json(ws,{header:1,defval:null,raw:true});
      if(json.length<2){alert("Foglio vuoto.");return}

      // Find header row
      var hdrRow=0;
      for(var ri=0;ri<Math.min(5,json.length);ri++){
        var row=json[ri];if(!row)continue;
        var rowStr=row.map(function(c){return String(c||"").toLowerCase()}).join("|");
        // "employee id" = export Workday (da novembre 2026 la riga 1 e' un banner "Salary Plan Assignments", le intestazioni sono alla riga 2)
        if(rowStr.indexOf("cognome")>=0||rowStr.indexOf("id empl")>=0||rowStr.indexOf("employee id")>=0){hdrRow=ri;break}
      }

      // Hire date cutoff: giorno 5 del mese corrente dei premi
      // Seasonal: il limite e' 1 mese dopo l'inizio della stagione (SS=Marzo, FW=Settembre) — CFG_MONTH
      // non e' pertinente in seasonal (e' nascosto/stale in configurazione), va ignorato
      var cutoffMonth=CFG_MONTH,cutoffYear=CFG_YEAR;
      if(PRIZE_MODE==="seasonal"){
        var seasonStartMonth=CFG_SEASON==="FW"?9:3;
        cutoffMonth=seasonStartMonth+1;
        cutoffYear=CFG_YEAR;
      }
      var cutoffDate=new Date(cutoffYear,cutoffMonth-1,5);
      var cutoffStr=cutoffDate.toISOString().slice(0,10);

      // Parse date from various formats
      function parseHireDate(val){return anagParseDate(val);}

      // === ITALIA / WORKDAY (export HR "Worker Job Details", societa' BBB SPA) ===
      // Rilevato per nome colonna prima del ramo Zucchetti (che usa indici fissi).
      if(REGION==="italia"){
        var wdItDet=wdDetect(json[hdrRow]);
        if(wdItDet){
          if(wdItDet.missing.length){alert("Export Workday: colonne mancanti ("+wdItDet.missing.join(", ")+"). Controlla l'intestazione del file.");return}
          var wdItRes=wdParseAnagrafica(json,hdrRow,wdItDet.W,{italia:true,parseHireDate:parseHireDate,cutoffDate:cutoffDate,cutoffStr:cutoffStr,cutoffMonth:cutoffMonth,cutoffYear:cutoffYear});
          showImportReport(wdItRes.imported,wdItRes.errors,sheet,file.name,cutoffStr);
          return;
        }
      }
      // === ITALIA / ZUCCHETTI IMPORT ===
      if(REGION==="italia"){
        // Zucchetti columns (0-based): C(2)=Matricola, D(3)=Cognome, E(4)=Nome, N(13)=Job Title
        // O(14)=Gross Salary, P(15)=BDG lordo, Y(24)=CdC, Z(25)=CdC desc,
        // AY(50)=fallback BDG, CM(90)=Codice Fiscale, DG(110)=Email
        var ZC={matr:2,cogn:3,nome:4,hire:7,term:8,job:13,gross:14,bdg:15,cdc:24,cdcDesc:25,bdgFb:50,cf:90,email:110};
        // Rileva colonna email dall'header row (sovrascrive indice fisso)
        (json[hdrRow]||[]).forEach(function(cell,ci){var s=String(cell||'').toLowerCase().replace(/[\s\n\r]+/g,'');if(s.indexOf('email')>=0||s.indexOf('e-mail')>=0)ZC.email=ci;});
        // Rileva colonna codice fiscale dall'header (sovrascrive indice fisso 90)
        // Riconosce: codice_fiscale, codice fiscale, cf, cod_fiscale, codicefiscale, fiscal_code, tax_code…
        (json[hdrRow]||[]).forEach(function(cell,ci){
          var s=String(cell||'').toLowerCase().replace(/[\s\n\r_]+/g,'');
          if(s==='cf'||s==='codicefiscale'||s==='codfiscale'||s==='codfis'||s==='fiscalcode'||s==='taxcode'||s.indexOf('codicefis')>=0||s.indexOf('fiscal')>=0)ZC.cf=ci;
        });
        // Rileva colonna Field Coach dall'header
        var fcColIT=-1;
        (json[hdrRow]||[]).forEach(function(cell,ci){var s=String(cell||'').toLowerCase().replace(/[\s\n\r]+/g,'');if(s==='fc'||s.indexOf('fieldcoach')>=0||s.indexOf('field coach')>=0||s.indexOf('coach')>=0)fcColIT=ci;});
        // Rileva colonne BDG per nome header (sovrascrive indici fissi se trovati)
        // BDG lordo = "azienda_per_costi" (col P=15); BDG netto = "matricola_foglio_presenze" (col AY=50)
        (json[hdrRow]||[]).forEach(function(cell,ci){
          var s=String(cell||'').toLowerCase().replace(/[\s\n\r_]+/g,'');
          if(s.indexOf('azienda')>=0&&s.indexOf('costi')>=0)ZC.bdg=ci;
          if(s.indexOf('foglio')>=0&&s.indexOf('presenz')>=0)ZC.bdgFb=ci;
        });
        // Occupazione (full/part-time): colonne Zucchetti percentuale_ptime e tipo_parttime_descrizione, solo per nome header
        var ocPctCol=-1,ocDescCol=-1;
        (json[hdrRow]||[]).forEach(function(cell,ci){
          var s=String(cell||'').toLowerCase().replace(/[\s\n\r_]+/g,'');
          if(s==='percentualeptime')ocPctCol=ci;
          if(s==='tipoparttimedescrizione')ocDescCol=ci;
        });
        // Valid base job codes from incentive plan
        var validBaseJobs=PRIZE_MODE==="seasonal"?["SM","VSM"]:["SM","VSM","SSA","SSAP","SA","JSA","SCS"];
        function isValidJob(code){
          if(!code)return false;
          var up=String(code).toUpperCase().trim();
          for(var i=0;i<validBaseJobs.length;i++){if(up===validBaseJobs[i])return true}
          return false;
        }
        var itImported=[],itErrors=[];
        for(var ri=hdrRow+1;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          // Matricola — esattamente come nell'Excel (nessuna normalizzazione/padding/esclusione sul formato)
          var matricola=String(row[ZC.matr]==null?"":row[ZC.matr]).trim();
          if(!matricola)continue;

          var cognome=String(row[ZC.cogn]||"").trim().toUpperCase();
          var nome=String(row[ZC.nome]||"").trim().toUpperCase();
          var fullName=cognome+" "+nome;
          if(!cognome&&!nome)continue;

          // Cessazione (Col I): escludi solo se cessato PRIMA del primo giorno del mese successivo
          // Es. premio aprile → includi se data cessazione >= 1 maggio
          var termRaw=row[ZC.term];
          if(termRaw!=null&&String(termRaw).trim()!==""){
            var termDate=parseHireDate(termRaw);
            if(termDate){
              var nextMonthStart=new Date(CFG_YEAR,CFG_MONTH,1);// 1° giorno mese successivo
              if(termDate<nextMonthStart){
                itErrors.push({row:ri+1,name:fullName,reason:"Cessato/dimesso il "+termDate.toISOString().slice(0,10)+" (cessazione nel mese premi o precedente)"});
                continue;
              }
              // termDate >= nextMonthStart: attivo durante il mese premi, includi
            } else {
              // Data non parsabile: escludi per sicurezza
              itErrors.push({row:ri+1,name:fullName,reason:"Data cessazione non leggibile: "+String(termRaw)});
              continue;
            }
          }

          // Data assunzione (Col H): deve essere <= cutoffDate
          var hireDateRaw=row[ZC.hire];
          var hireDate=parseHireDate(hireDateRaw);
          if(hireDate&&hireDate.toISOString().slice(0,10)>cutoffDate.toISOString().slice(0,10)){
            var hdStr=hireDate.toISOString().slice(0,10);
            itErrors.push({row:ri+1,name:fullName,reason:"Assunto il "+hdStr+" \u2014 dopo il limite "+cutoffStr+" (giorno 5 di "+MONTH_NAMES.IT[cutoffMonth]+" "+cutoffYear+")"});
            continue;
          }
          if(!hireDate&&hireDateRaw){
            itErrors.push({row:ri+1,name:fullName,reason:"Data assunzione non leggibile: "+hireDateRaw});
            continue;
          }

          // Job title — filter: only valid plan jobs
          var rawJob=String(row[ZC.job]||"").trim().toUpperCase();
          if(!isValidJob(rawJob)){
            itErrors.push({row:ri+1,name:fullName,reason:"Job title '"+rawJob+"' non previsto nel piano incentivi (validi: "+validBaseJobs.join(", ")+")"});
            continue;
          }

          // BDG lordo: col P, fallback col AY
          var bdgVal=parseNum(String(row[ZC.bdg]||""));
          var ibFromAY=false;
          if(!bdgVal||bdgVal<=0){bdgVal=parseNum(String(row[ZC.bdgFb]||""));if(bdgVal>0)ibFromAY=true;}

          // Gross Salary (col O) — may be empty
          var grossSal=parseNum(String(row[ZC.gross]||""));

          // Centro di costo — store id: must start with digit and be <= 6500
          var cdcRaw=String(row[ZC.cdc]||"").trim();
          var cdcNum=parseInt(cdcRaw);
          if(!cdcRaw||!/^\d/.test(cdcRaw)||isNaN(cdcNum)){
            itErrors.push({row:ri+1,name:fullName,reason:"Centro di costo '"+cdcRaw+"' non numerico \u2014 escluso (sede/ufficio)"});
            continue;
          }
          if(PRIZE_MODE==="seasonal"?!itSeasStoreAllowed(cdcNum):cdcNum>6500){
            itErrors.push({row:ri+1,name:fullName,reason:"Centro di costo "+cdcNum+" escluso"+(PRIZE_MODE==="seasonal"?" (seasonal: solo store \u2264 4999 e "+seasBBRangesLabel()+" da FW26)":"")});
            continue;
          }
          var cdcDesc=String(row[ZC.cdcDesc]||"").trim();

          var cf=sanitizeCF(row[ZC.cf]);

          // Email
          var email=String(row[ZC.email]||"").trim().replace(/[\s\n\r]+/g,"");

          // Validation: must have either BDG or meaningful data
          if(!bdgVal&&!grossSal){
            itErrors.push({row:ri+1,name:fullName,reason:"BDG lordo e Gross Salary entrambi vuoti"});
            continue;
          }

          // Build store name
          var storeName=(!isNaN(cdcNum)?(cdcNum+" "):"")+(cdcDesc||cdcRaw||"N/D");
          storeName=storeName.toUpperCase();

          var emp={
            si:!isNaN(cdcNum)?cdcNum:cdcRaw,
            s:storeName,
            m:matricola,
            c:cognome,n:nome,
            j:rawJob,f:rawJob,
            rl:grossSal||0,ib:bdgVal||0,
            fc:"",en:210,// Italia = ente 210
            rb:0,rbn:0,rd:0,rs:0,rp:0,rsa:0,rdc:0,rcs:0,ra:0,
            ml:0,vi:0,tl:0,tn:0,sc:0,il:0,
            ps:"NO",dv:0,md:0,pq:0,
            cu:"EUR",ex:1,
            mp:email,
            mf:(function(){
              // 1. Colonna FC dall'anagrafica Excel (priorità massima)
              if(fcColIT>=0&&row[fcColIT]){var _fn=String(row[fcColIT]).trim();if(_fn)return _fn.toLowerCase().replace(/ /g,'.')+'@boggi.com';}
              // 2. FC_MAP da import FC+VM
              var _mp=FC_MAP[String(cdcNum)];if(_mp){var _fa=Array.isArray(_mp.fc)?_mp.fc[0]:_mp.fc;if(_fa&&FC_EMP[_fa]){var _fe=FC_EMP[_fa];return (_fe.n+' '+_fe.c).toLowerCase().replace(/ /g,'.')+'@boggi.com';}}
              return '';
            })(),
            cf:cf,// codice fiscale extra field
            ibFromAY:ibFromAY// true se BDG viene da colonna AY (→ trasferta, non premio di risultato)
          };
          if(ocPctCol>=0){var _oc=occFromZucchetti(row[ocPctCol],ocDescCol>=0?row[ocDescCol]:"");if(_oc){emp.po=_oc.po;if(_oc.pt)emp.pt=_oc.pt;}}
          itImported.push(emp);
        }
        showImportReport(itImported,itErrors,sheet,file.name,cutoffStr);
        return;
      }
      // === END ITALIA BRANCH ===

      // === FORMATO WORKDAY (export HR dal preventivo ottobre 2026) ===
      var wdDet=wdDetect(json[hdrRow]);
      if(wdDet){
        if(wdDet.missing.length){alert("Export Workday: colonne mancanti ("+wdDet.missing.join(", ")+"). Controlla l'intestazione del file.");return}
        var wdRes=wdParseAnagrafica(json,hdrRow,wdDet.W,{parseHireDate:parseHireDate,cutoffDate:cutoffDate,cutoffStr:cutoffStr,cutoffMonth:cutoffMonth,cutoffYear:cutoffYear});
        showImportReport(wdRes.imported,wdRes.errors,sheet,file.name,cutoffStr);
        return;
      }

      // === RILEVAZIONE COLONNE INTERNAZIONALI DAL HEADER ===
      // Il file HR pu\u00f2 cambiare struttura nel tempo (es. v31.03.2026 aggiunge colonna "Plus" che shifta Budget/Status/Hire).
      // Rileviamo le colonne per nome di header (lookup parziale, accent-insensitive) con fallback agli indici storici.
      var INT_HDR=json[hdrRow]||[];
      function _intNorm(s){return String(s||"").toLowerCase().replace(/[\s\n\r]+/g," ").replace(/[\u00e0\u00e1\u00e2\u00e3]/g,"a").replace(/[\u00e8\u00e9\u00ea\u00eb]/g,"e").replace(/[\u00ec\u00ed\u00ee\u00ef]/g,"i").replace(/[\u00f2\u00f3\u00f4\u00f5]/g,"o").replace(/[\u00f9\u00fa\u00fb\u00fc]/g,"u").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();}
      // Match per WORD boundary: il pattern deve combaciare come parola/inizio-parola, non come sottostringa.
      // (Es. "nome" NON deve combaciare con "cognome".)
      function _intFind(){
        var pats=[];for(var i=0;i<arguments.length;i++){var p=_intNorm(arguments[i]);if(p)pats.push(p);}
        // Pass 1: match come parola intera (delimitata da inizio/fine o spazio)
        for(var ci=0;ci<INT_HDR.length;ci++){
          var h=_intNorm(INT_HDR[ci]);if(!h)continue;
          var hw=" "+h+" ";
          for(var pi=0;pi<pats.length;pi++){
            if(hw.indexOf(" "+pats[pi]+" ")>=0)return ci;
          }
        }
        // Pass 2: match come INIZIO di una parola (prefix word)
        for(var ci=0;ci<INT_HDR.length;ci++){
          var h=_intNorm(INT_HDR[ci]);if(!h)continue;
          var hw=" "+h+" ";
          for(var pi=0;pi<pats.length;pi++){
            if(hw.indexOf(" "+pats[pi])>=0)return ci;
          }
        }
        return -1;
      }
      // Nuovo formato HR: dipendente(C2), cognome(D3), nome(E4), data_assunzione(H7), data_cessazione(I8),
      // CODICE_INTERNO(O14)=salary, AZIENDA_PER_COSTI(P15)=budget, filiale(U20), filiale_descrizione(V21),
      // unita_locale(W22)=ente/valuta, Cod_Mansione(AX49), residenza_email(DJ113)
      var C_ID    =_intFind("dipendente","id empl","employee id");                              if(C_ID<0){C_ID=2;_fixCol("ID dipendente",2);}
      var C_ENTE  =_intFind("unita locale","cod unita locale","cod unit","unit locale");        if(C_ENTE<0){C_ENTE=22;_fixCol("unità locale/ente",22);}
      var C_STORE =_intFind("filiale","cod cdc","cod c d c","store id");                        if(C_STORE<0){C_STORE=20;_fixCol("filiale/negozio",20);}
      var C_SDESC =_intFind("filiale descrizione","cdc description","store name","negozio");    if(C_SDESC<0){C_SDESC=21;_fixCol("descrizione negozio",21);}
      var C_COGN  =_intFind("cognome","surname","last name");                                    if(C_COGN<0){C_COGN=3;_fixCol("cognome",3);}
      var C_NOME  =_intFind("nome","first name");                                                if(C_NOME<0){C_NOME=4;_fixCol("nome",4);}
      var C_JOB   =_intFind("cod mansione","job title","job","ruolo");                           if(C_JOB<0){C_JOB=49;_fixCol("mansione",49);}
      var C_SAL   =_intFind("codice interno","salary","stipendio","gross salary");               if(C_SAL<0){C_SAL=14;_fixCol("stipendio",14);}
      // Budget: nuovo formato = "azienda per costi", vecchio formato = colonna "budget" (escludi "budget visual")
      var C_BDG=-1;
      for(var _bi=0;_bi<INT_HDR.length;_bi++){
        var _bh=_intNorm(INT_HDR[_bi]||"");
        if(_bh.indexOf("azienda per costi")>=0){C_BDG=_bi;break;}
      }
      if(C_BDG<0){
        for(var _bi=0;_bi<INT_HDR.length;_bi++){
          var _bh=_intNorm(INT_HDR[_bi]||"");
          if(_bh.indexOf("budget")>=0&&_bh.indexOf("visual")<0&&_bh.indexOf("vis ")<0){C_BDG=_bi;break;}
        }
      }
      if(C_BDG<0){C_BDG=15;_fixCol("budget",15);}
      // Status (vecchio formato: "Active/Dismissal") — non presente nel nuovo formato, -1 se non trovato
      var C_STATUS=_intFind("active dismissal","active/dismissal","dismissal resignation","status");
      if(C_STATUS<0)C_STATUS=-1;
      // Data assunzione e cessazione
      var C_HIRE  =_intFind("data assunzione","data inizio rapporto","hire date","start date");  if(C_HIRE<0){C_HIRE=7;_fixCol("data assunzione",7);}
      var C_TERM  =_intFind("data cessazione","data fine rapporto","termination date","end date"); if(C_TERM<0)C_TERM=-1;
      var C_EMAIL =_intFind("residenza email","e mail","email");                                  if(C_EMAIL<0){C_EMAIL=113;_fixCol("email",113);}
      // Occupazione (full/part-time): percentuale_ptime + tipo_parttime_descrizione (vecchio formato Zucchetti estero)
      var C_OCP=-1,C_OCD=-1;
      INT_HDR.forEach(function(cell,ci){var _h=_intNorm(cell);if(_h==="percentuale ptime")C_OCP=ci;if(_h==="tipo parttime descrizione")C_OCD=ci;});
      var C_FC    =-1;
      INT_HDR.forEach(function(cell,ci){var s=String(cell||"").toLowerCase().replace(/[\s\n\r]+/g,"");if(s==="fc"||s.indexOf("fieldcoach")>=0||s.indexOf("field coach")>=0)C_FC=ci;});

      var imported=[],errors=[];
      for(var ri=hdrRow+1;ri<json.length;ri++){
        var row=json[ri];if(!row)continue;
        var cdc=row[C_STORE];if(!cdc)continue;
        cdc=parseInt(cdc);if(isNaN(cdc))continue;

        var cognome=String(row[C_COGN]||"").trim();
        var nome=String(row[C_NOME]||"").trim();
        var fullName=cognome+" "+nome;
        if(!cognome&&!nome)continue;

        // Cessazione: nuovo formato = data_cessazione (date-based), vecchio formato = status "Active"
        if(C_TERM>=0){
          var termRaw=row[C_TERM];
          if(termRaw!=null&&String(termRaw).trim()!==""){
            var termDate=parseHireDate(termRaw);
            if(termDate){
              var nextMonthStart=new Date(CFG_YEAR,CFG_MONTH,1);
              if(termDate<nextMonthStart){
                errors.push({row:ri+1,name:fullName,reason:"Cessato/dimesso il "+termDate.toISOString().slice(0,10)+" (cessazione nel mese premi o precedente)"});
                continue;
              }
            }
          }
        } else if(C_STATUS>=0){
          var status=String(row[C_STATUS]||"").trim().toLowerCase();
          if(status&&status!=="active"){
            errors.push({row:ri+1,name:fullName,reason:"Status non Active: "+row[C_STATUS]});
            continue;
          }
        }

        // Hire date filter
        var hireDateRaw=row[C_HIRE];
        var hireDate=parseHireDate(hireDateRaw);
        if(hireDate&&hireDate.toISOString().slice(0,10)>cutoffDate.toISOString().slice(0,10)){
          var hdStr=hireDate.toISOString().slice(0,10);
          errors.push({row:ri+1,name:fullName,reason:"Assunto il "+hdStr+" \u2014 dopo il limite "+cutoffStr+" (giorno 5 di "+MONTH_NAMES.IT[cutoffMonth]+" "+cutoffYear+")"});
          continue;
        }
        if(!hireDate&&hireDateRaw){
          // Could not parse date, check if it contains future year/month hints
          var rawStr=String(hireDateRaw);
          // Try to detect if it's clearly in the future
          var possibleDate=rawStr.replace(/[^0-9\/\-]/g,"").trim();
          if(!possibleDate){
            errors.push({row:ri+1,name:fullName,reason:"Data assunzione non leggibile: "+hireDateRaw});
            continue;
          }
        }

        // Matricola
        var eid=row[C_ID];
        var matricola;
        if(eid){
          var eidNum=parseInt(String(eid).replace(/[^0-9]/g,""));
          if(!isNaN(eidNum)&&eidNum>0)matricola=String(eid).trim(); // usa matricola originale senza aggiungere A
          else{errors.push({row:ri+1,name:fullName,reason:"ID non valido: "+eid});continue}
        }else{
          matricola="X"+String(ri).padStart(7,"0");
          errors.push({row:ri+1,name:fullName,reason:"ID mancante, matricola temporanea: "+matricola+" (riga importata con warning)"});
          // Don't skip, import with warning
        }

        // Ente
        var ente=parseInt(row[C_ENTE])||210;
        var cuInfo=ENTE_CU[String(ente)]||{cu:"EUR",ex:1};
        // FC per negozio: FC_MAP se disponibile, fallback ENTE_FC[ente]
        var fc="";
        (function(){var _mp=FC_MAP[String(cdc)];if(_mp){var _fa=Array.isArray(_mp.fc)?_mp.fc[0]:_mp.fc;if(_fa&&FC_EMP[_fa]){var _fe=FC_EMP[_fa];fc=_fe.n+' '+_fe.c;return;}}fc=ENTE_FC[String(ente)]||'';})();

        // Job
        var rawJob=row[C_JOB]?String(row[C_JOB]).trim():"SA";
        var nj=normalizeJob(rawJob);

        // Seasonal: solo SM e VSM
        if(PRIZE_MODE==="seasonal"){
          var baseJobUp=nj.f?nj.f.toUpperCase():"";
          if(baseJobUp!=="SM"&&baseJobUp!=="VSM"){
            errors.push({row:ri+1,name:fullName,reason:"Seasonal: ruolo '"+rawJob+"' escluso (solo SM/VSM)"});
            continue;
          }
        }

        // Salary — handle thousand separators
        var salStr=String(row[C_SAL]||"0").trim();
        // "NO" testuale = escluso, anche se la cella ha altro testo/numeri residui (es. "NO 556,00")
        if(/^no(\s|$)/i.test(salStr)){errors.push({row:ri+1,name:fullName,reason:"Codice interno = \""+salStr+"\" — dipendente senza stipendio definito, escluso dal piano incentivi"});continue}
        var salary=parseNum(salStr);
        if(salary<=0){errors.push({row:ri+1,name:fullName,reason:"Stipendio zero o mancante"});continue}

        // Budget
        var bdg=parseNum(String(row[C_BDG]||"0").trim());

        // Store name
        var storeDesc=String(row[C_SDESC]||"").trim();
        var storeName=(cdc+" "+(storeDesc||"Store "+cdc)).toUpperCase();

        // FC + email columns rilevate sopra dal header
        var fcColINT=C_FC;
        var emailCol=C_EMAIL;
        var email=String(row[emailCol]||"").trim().replace(/[\s\n\r]+/g,"");

        var emp={
          si:cdc,s:storeName,m:matricola,
          c:cognome.toUpperCase(),n:nome.toUpperCase(),
          j:nj.j,f:nj.f,rl:salary,ib:bdg,
          fc:fc,en:ente,
          rb:0,rbn:0,rd:0,rs:0,rp:0,rsa:0,rdc:0,rcs:0,ra:0,
          ml:0,vi:0,tl:0,tn:0,sc:0,il:0,
          ps:"NO",dv:0,md:0,pq:0,
          cu:cuInfo.cu,ex:cuInfo.ex,
          mp:email,
          mf:(function(){
            // 1. Colonna FC dall'anagrafica Excel (priorità massima)
            if(fcColINT>=0&&row[fcColINT]){var _fn=String(row[fcColINT]).trim();if(_fn)return _fn.toLowerCase().replace(/ /g,'.')+'@boggi.com';}
            // 2. FC_MAP / ENTE_FC fallback
            return fc?fc.toLowerCase().replace(/ /g,'.')+'@boggi.com':'';
          })()
        };
        // Mid-season internazionale: escludi dept store (premio solo a fine stagione)
        if(PRIZE_MODE==="seasonal"&&SEASON_PERIOD==="mid"&&isD(cdc)){
          errors.push({row:ri+1,name:fullName,reason:"Dept store ("+cdc+") escluso dal Mid-Season — premio solo a fine stagione"});
          continue;
        }
        if(C_OCP>=0){var _oc=occFromZucchetti(row[C_OCP],C_OCD>=0?row[C_OCD]:"");if(_oc){emp.po=_oc.po;if(_oc.pt)emp.pt=_oc.pt;}}
        imported.push(emp);
      }

      showImportReport(imported,errors,sheet,file.name,cutoffStr);

    }catch(ex){
      var stk=(ex&&ex.stack)?String(ex.stack).split("\n").slice(0,5).join("\n"):"(no stack)";
      console.error("Errore import anagrafica:",ex);
      alert("Errore lettura: "+ex.message+"\n\nStack:\n"+stk);
    }
  },50)};
  reader.readAsArrayBuffer(file);
}

function showImportReport(imported,errors,sheet,filename,cutoffStr){
  var isIT=REGION==="italia";
  var h='<div class="wg" style="margin-top:16px"><div class="wg-title">\ud83d\udcca Report Importazione Anagrafica'+(isIT?' <span style="background:#0055a4;color:#fff;font-size:9px;padding:2px 6px;border-radius:3px;margin-left:6px">ITALIA / Zucchetti</span>':'')+'</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:4px">File: <b>'+esc(filename)+'</b> \u2014 Foglio: <b>'+esc(sheet)+'</b></div>';
  if(isIT)h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">Modalit\u00e0: <b>Italia</b> \u2014 Filtro job title piano incentivi \u2014 Data assunzione limite: <b>\u2264 '+esc(cutoffStr)+'</b></div>';
  else h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">Periodo: <b>'+getMonthYearLabel()+'</b> \u2014 Data assunzione limite: <b>\u2264 '+esc(cutoffStr)+'</b> '+(PRIZE_MODE==="seasonal"?"(giorno 5 del mese successivo all'inizio stagione)":"(giorno 5 del mese corrente)")+'</div>';
  // Bottoni in cima
  if(imported.length>0){
    h+='<div style="display:flex;gap:8px;margin-bottom:10px">';
    h+='<button class="exp-btn primary" onclick="applyImportedAnagrafica()">&#10004; Applica '+imported.length+' dipendenti</button>';
    h+='<button class="exp-btn" onclick="window._pendingImport=null;window._pendingErrors=null;window._pendingDuplicates=null;var el=document.getElementById(\'scanResults\');if(el)el.innerHTML=\'\'">&#10005; Cancella</button>';
    h+='<button class="exp-btn" onclick="downloadImportLog()" style="margin-left:auto">&#128190; Scarica Report</button>';
    h+='</div>';
    h+='<div style="background:#fff3cd;border:1px solid #ffc107;border-radius:6px;padding:8px 12px;margin-bottom:10px;font-size:10px;color:#856404">';
    h+='⚠ Cliccando "Applica" l\'anagrafica corrente verrà <b>sostituita</b> e tutti i dati di target/consuntivo verranno <b>azzerati</b>.</div>';
  }
  h+='<div style="display:flex;gap:16px;margin-bottom:12px">';
  h+='<div style="background:#f0faf2;border:1px solid #d4edda;border-radius:6px;padding:10px 16px;flex:1;text-align:center"><div style="font-size:24px;font-weight:800;color:#2d7a3a">'+imported.length+'</div><div style="font-size:10px;color:#6b6560">Importabili</div></div>';
  h+='<div style="background:'+(errors.length?"#fef6f0":"#f0faf2")+';border:1px solid '+(errors.length?"#f8d7da":"#d4edda")+';border-radius:6px;padding:10px 16px;flex:1;text-align:center"><div style="font-size:24px;font-weight:800;color:'+(errors.length?"#cf5b5b":"#2d7a3a")+'">'+errors.length+'</div><div style="font-size:10px;color:#6b6560">Esclusi</div></div></div>';
  // Occupazione (full/part-time): riepilogo per verificare che la colonna del file sia stata letta
  var _ocKnown=imported.filter(function(e){return e.po!=null;}).length,_ocPT=imported.filter(function(e){return e.po!=null&&e.po<99.995;}).length;
  if(imported.length)h+='<div style="font-size:10px;color:#6b6560;margin:-4px 0 10px">Occupazione: '+(_ocKnown?'<b>'+_ocPT+'</b> part-time e <b>'+(_ocKnown-_ocPT)+'</b> full-time'+(_ocKnown<imported.length?' — <span style="color:#cf5b5b">'+(imported.length-_ocKnown)+' senza dato</span>':''):'<span style="color:#cf5b5b">colonna non trovata nel file (percentuale_ptime / FTE): la % non viene importata</span>')+'</div>';

  // Seasonal Italia: riepilogo Brian & Barry / Double B (KPI dedicati da FW26). L'anteprima mostra solo
  // i primi 20 importati, quindi questi negozi non si vedrebbero: elenco completo qui.
  if(isIT&&PRIZE_MODE==="seasonal"){
    var bbL=[],dbL=[];
    imported.forEach(function(e){
      var n=parseInt(e.si,10);if(isNaN(n))return;
      if(n>=(SEAS_CFG.bbFrom||5000)&&n<=(SEAS_CFG.bbTo||5100))bbL.push(e);
      else if(n>=(SEAS_CFG.dbFrom||6000)&&n<=(SEAS_CFG.dbTo||6999))dbL.push(e);
    });
    var bbOn=seasBBPeriodActive();
    h+='<div style="border:1px solid '+(bbOn?'#c9a96e':'#d5d0c8')+';background:#fdf8ee;border-radius:6px;padding:10px 12px;margin-bottom:12px">';
    h+='<div style="font-size:11px;font-weight:700;color:#a07d2c;margin-bottom:4px">Brian &amp; Barry / Double B <span style="font-weight:400;color:#8a8680">('+esc(seasBBRangesLabel())+')</span></div>';
    h+='<div style="font-size:10px;color:#6b6560;margin-bottom:6px">'+(bbOn?'KPI dedicati attivi (SY, Subscription, UPT).':'<b style="color:#cf5b5b">Fuori stagione: i KPI dedicati valgono da FW26, questi store non vengono importati.</b>')+'</div>';
    [['Brian &amp; Barry',bbL],['Double B',dbL]].forEach(function(g){
      var stores={};g[1].forEach(function(e){stores[String(e.si)]=1;});
      var ids=Object.keys(stores).sort(function(a,b){return a-b;});
      h+='<div style="font-size:10px;margin-bottom:3px"><b>'+g[0]+':</b> <span style="color:'+(g[1].length?'#2d7a3a':'#cf5b5b')+';font-weight:700">'+g[1].length+' dipendenti importati</span>'+(ids.length?' in '+ids.length+' negozi ('+esc(ids.join(', '))+')':'')+'</div>';
    });
    var bbAll=bbL.concat(dbL);
    if(bbAll.length){
      h+='<div class="scroll-wrap" style="max-height:160px;margin-top:6px"><table style="font-size:9px;width:100%"><thead><tr style="background:#f5f2ee"><th style="padding:3px">Matricola</th><th style="padding:3px">Cognome</th><th style="padding:3px">Nome</th><th style="padding:3px">Job</th><th style="padding:3px">Negozio</th></tr></thead><tbody>';
      bbAll.slice(0,60).forEach(function(e){h+='<tr><td style="padding:2px 3px">'+esc(e.m)+'</td><td style="padding:2px 3px">'+esc(e.c)+'</td><td style="padding:2px 3px">'+esc(e.n)+'</td><td style="padding:2px 3px;font-weight:700">'+esc(e.j)+'</td><td style="padding:2px 3px">'+esc(e.s)+'</td></tr>';});
      if(bbAll.length>60)h+='<tr><td colspan="5" style="padding:3px;text-align:center;color:#8a8680;font-style:italic">... e altri '+(bbAll.length-60)+'</td></tr>';
      h+='</tbody></table></div>';
    }
    h+='</div>';
  }

  if(errors.length){
    h+='<div style="margin-bottom:12px"><div style="font-size:11px;font-weight:700;color:#856404;margin-bottom:4px">Dettaglio esclusi:</div>';
    h+='<div class="scroll-wrap" style="max-height:200px"><table style="font-size:9px;width:100%"><thead><tr style="background:#fef6f0"><th style="padding:4px">Riga Excel</th><th style="padding:4px">Dipendente</th><th style="padding:4px">Motivo esclusione</th></tr></thead><tbody>';
    errors.forEach(function(er){h+='<tr><td style="padding:3px">'+er.row+'</td><td style="padding:3px">'+esc(er.name)+'</td><td style="padding:3px;color:#cf5b5b">'+esc(er.reason)+'</td></tr>'});
    h+='</tbody></table></div></div>';
  }

  if(imported.length>0){
    // Preview first 20 imported
    h+='<div style="margin-bottom:12px"><div style="font-size:11px;font-weight:700;color:#2d7a3a;margin-bottom:4px">Anteprima importati (primi '+Math.min(20,imported.length)+' di '+imported.length+'):</div>';
    h+='<div class="scroll-wrap" style="max-height:220px"><table style="font-size:9px;width:100%"><thead><tr style="background:#f0faf2">';
    if(isIT)h+='<th style="padding:4px">Matricola</th><th style="padding:4px">Cognome</th><th style="padding:4px">Nome</th><th style="padding:4px">Job</th><th style="padding:4px">CdC</th><th style="padding:4px">CdC Desc</th><th style="padding:4px">BDG\u20ac</th><th style="padding:4px">CF</th><th style="padding:4px">Email</th>';
    else h+='<th style="padding:4px">Matricola</th><th style="padding:4px">Cognome</th><th style="padding:4px">Nome</th><th style="padding:4px">Job</th><th style="padding:4px">Store</th><th style="padding:4px">Salary</th><th style="padding:4px">BDG</th><th style="padding:4px">Valuta</th><th style="padding:4px">Email</th>';
    h+='</tr></thead><tbody>';
    imported.slice(0,20).forEach(function(e){
      h+='<tr>';
      if(isIT)h+='<td style="padding:3px">'+esc(e.m)+'</td><td style="padding:3px">'+esc(e.c)+'</td><td style="padding:3px">'+esc(e.n)+'</td><td style="padding:3px;font-weight:700">'+esc(e.j)+'</td><td style="padding:3px">'+esc(String(e.si))+'</td><td style="padding:3px">'+esc(e.s)+'</td><td style="padding:3px;text-align:right">'+e.ib+'</td><td style="padding:3px;font-family:monospace;font-size:8px">'+esc(e.cf||"")+'</td><td style="padding:3px;font-size:8px">'+esc(e.mp)+'</td>';
      else h+='<td style="padding:3px">'+esc(e.m)+'</td><td style="padding:3px">'+esc(e.c)+'</td><td style="padding:3px">'+esc(e.n)+'</td><td style="padding:3px;font-weight:700">'+esc(e.j)+'</td><td style="padding:3px">'+esc(e.si+" "+e.s)+'</td><td style="padding:3px;text-align:right">'+e.rl+'</td><td style="padding:3px;text-align:right">'+e.ib+'</td><td style="padding:3px">'+esc(e.cu)+'</td><td style="padding:3px;font-size:8px">'+esc(e.mp)+'</td>';
      h+='</tr>';
    });
    if(imported.length>20)h+='<tr><td colspan="9" style="padding:4px;text-align:center;color:#8a8680;font-style:italic">... e altri '+(imported.length-20)+' dipendenti</td></tr>';
    h+='</tbody></table></div></div>';
  }
  // Abbinamento secondo negozio — solo mensile internazionale
  if(!isIT&&PRIZE_MODE!=="seasonal"&&imported.length>0){
    h+='<div style="margin-top:14px;border:1px solid #d5d0c8;border-radius:6px;overflow:hidden">';
    h+='<div onclick="toggleDup2()" style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#f5f2ee;cursor:pointer">';
    h+='<span style="font-size:11px;font-weight:700;color:#6b6560">⇄ Secondo negozio <span id="dup2Badge" style="display:none;background:#c9a96e;color:#fff;border-radius:10px;padding:1px 7px;font-size:10px;margin-left:4px"></span></span>';
    h+='<span id="dup2Arr" style="font-size:10px;color:#8a8680">▸ espandi</span>';
    h+='</div>';
    h+='<div id="dup2Body" style="display:none;padding:10px 12px">';
    h+='<div style="font-size:10px;color:#8a8680;margin-bottom:10px">Abbina un dipendente a un secondo negozio. Verrà creata una riga identica (stesso stipendio, BDG, ruolo) ma con store diverso — i calcoli premi delle due righe sono indipendenti. La matricola del duplicato avrà suffisso <b>_2</b>.</div>';
    h+='<div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin-bottom:8px">';
    h+='<div style="flex:3;min-width:200px"><label style="font-size:10px;color:#6b6560;display:block;margin-bottom:3px">Dipendente</label>';
    h+='<select id="dup2EmpSel" style="width:100%;padding:5px 8px;border:1px solid #d5d0c8;border-radius:4px;font-size:11px"><option value="">— scegli —</option>';
    imported.forEach(function(e,i){h+='<option value="'+i+'">'+esc(e.c)+' '+esc(e.n)+' · Store '+esc(String(e.si))+' · '+esc(e.f)+'</option>';});
    h+='</select></div>';
    h+='<div style="flex:1;min-width:90px"><label style="font-size:10px;color:#6b6560;display:block;margin-bottom:3px">Store 2°</label>';
    h+='<input id="dup2StoreId" type="number" placeholder="ID store" style="width:100%;padding:5px 8px;border:1px solid #d5d0c8;border-radius:4px;font-size:11px;text-align:center"></div>';
    h+='<button onclick="addDup2()" style="padding:5px 16px;background:#4a7c59;color:#fff;border:none;border-radius:4px;font-size:11px;cursor:pointer;flex-shrink:0">+ Aggiungi</button>';
    h+='</div>';
    h+='<div id="dup2List"><div style="font-size:10px;color:#a09a92;font-style:italic">Nessun abbinamento aggiunto.</div></div>';
    h+='</div></div>';
  }
  h+='</div>';

  window._pendingImport=imported;
  window._pendingErrors=errors;
  window._pendingFile=filename;
  window._pendingDuplicates=[];

  var el=document.getElementById("scanResults");
  if(el)el.innerHTML=h;
}

function toggleDup2(){
  var b=document.getElementById("dup2Body"),a=document.getElementById("dup2Arr");
  if(!b||!a)return;
  var show=b.style.display==="none";
  b.style.display=show?"block":"none";
  a.textContent=show?"▾ comprimi":"▸ espandi";
}
function addDup2(){
  var sel=document.getElementById("dup2EmpSel"),inp=document.getElementById("dup2StoreId");
  if(!sel||!inp)return;
  var idx=parseInt(sel.value),si2=parseInt(inp.value);
  var imp=window._pendingImport||[];
  if(isNaN(idx)||idx<0||idx>=imp.length){alert("Seleziona un dipendente.");return;}
  if(isNaN(si2)||si2<=0){alert("Inserisci uno Store ID valido.");return;}
  var emp=imp[idx];
  if(!window._pendingDuplicates)window._pendingDuplicates=[];
  if(window._pendingDuplicates.some(function(d){return d.origM===emp.m&&d.si2===si2;})){alert("Abbinamento già presente.");return;}
  // Nome store 2°: cerca tra gli importati, fallback a stringa ID
  var s2=String(si2);
  imp.forEach(function(e){if(Number(e.si)===si2&&e.s)s2=e.s;});
  window._pendingDuplicates.push({origM:emp.m,empIdx:idx,si2:si2,s2:s2});
  renderDup2();
}
function removeDup2(i){if(window._pendingDuplicates)window._pendingDuplicates.splice(i,1);renderDup2();}
function renderDup2(){
  var el=document.getElementById("dup2List"),badge=document.getElementById("dup2Badge");
  if(!el)return;
  var dups=window._pendingDuplicates||[],imp=window._pendingImport||[];
  if(badge){badge.style.display=dups.length?"":"none";badge.textContent=dups.length;}
  if(!dups.length){el.innerHTML='<div style="font-size:10px;color:#a09a92;font-style:italic">Nessun abbinamento aggiunto.</div>';return;}
  var h='<table style="width:100%;font-size:10px;border-collapse:collapse"><thead><tr style="background:#f5f2ee">';
  h+='<th style="padding:4px 6px;text-align:left">Dipendente</th><th style="padding:4px 6px;text-align:center">Store orig.</th>';
  h+='<th style="padding:4px 6px;text-align:center">Store 2°</th><th style="padding:4px 6px;text-align:center">Ruolo</th>';
  h+='<th style="padding:4px 6px;text-align:right">Stipendio</th><th style="padding:4px 6px;text-align:right">BDG</th><th></th></tr></thead><tbody>';
  dups.forEach(function(d,i){
    var e=imp[d.empIdx]||{c:"?",n:"",si:"",f:"",rl:0,ib:0,cu:"EUR"};
    h+='<tr style="background:'+(i%2?"#faf9f7":"#fff")+'">';
    h+='<td style="padding:3px 6px">'+esc(e.c)+' '+esc(e.n)+'</td>';
    h+='<td style="padding:3px 6px;text-align:center;color:#8a8680">'+esc(String(e.si))+'</td>';
    h+='<td style="padding:3px 6px;text-align:center;font-weight:700;color:#4a7c59">'+d.si2+'</td>';
    h+='<td style="padding:3px 6px;text-align:center">'+esc(e.f)+'</td>';
    h+='<td style="padding:3px 6px;text-align:right">'+e.rl+'</td>';
    h+='<td style="padding:3px 6px;text-align:right">'+e.ib+'</td>';
    h+='<td style="padding:3px 6px;text-align:center"><button onclick="removeDup2('+i+')" style="color:#cf5b5b;border:none;background:none;cursor:pointer;font-size:11px" title="Rimuovi">×</button></td></tr>';
  });
  h+='</tbody></table>';
  el.innerHTML=h;
}

function applyImportedAnagrafica(){
  if(!window._pendingImport||!window._pendingImport.length){alert("Nessun dato da importare.");return}
  if(!confirm("Sostituire l'anagrafica con "+window._pendingImport.length+" dipendenti?\n\nI dati di target fatturato, consuntivo e KPI verranno azzerati.\nDovrai ricaricarli per "+getMonthYearLabel()+"."))return;

  var oldLen=E.length;
  // Dipendenti inseriti a mano: vengono rimessi dopo l'import (se la matricola non e' nel file)
  var manualEmps=E.filter(function(e){return e.man});
  // Secondi negozi SM da file HR (e.sec): restano anche dopo un nuovo import dell'anagrafica principale
  var secEmps=E.filter(function(e){return e.sec});
  // Replace E array
  E.length=0;
  window._pendingImport.forEach(function(emp){E.push(emp)});
  D.e=E;

  // Reset target data (D.t) - clear all store targets
  D.t={};
  // Reset consuntivo data (D.c mensile) and D.cs (seasonal) - clear all
  D.c={};D.cs={};
  // Reset store summary (D.s) - rebuild empty from new employees
  D.s={};
  E.forEach(function(emp){
    var sid=String(emp.si);
    if(!D.s[sid])D.s[sid]={l:"",f:0,s:0,e:0,r:0};
  });
  // Reset employee variables (D.v)
  D.v={};
  // Reset USA data
  D.usa={};
  // Reset Visual In Store list
  VL={};
  // Reset Aggiunte
  AGG={};
  // Reset load results
  LOAD_RESULTS={};
  // Note: D.tr (translations) and ENTE_CU (exchange rates) are preserved
  // They can be reloaded separately via Fonti Dati if needed

  // Popola e.mf (email FC) da FC_MAP per dipendenti senza FC nel file anagrafica
  // (caso tipico: nuovo formato HR non ha colonna FC; FC_MAP già caricato da FC+VM)
  E.forEach(function(emp){
    if(!emp.mf||emp.mf.indexOf("@")<0){
      var _mp=FC_MAP[String(emp.si)];
      if(_mp){var _fa=Array.isArray(_mp.fc)?_mp.fc[0]:_mp.fc;if(_fa&&FC_EMP[_fa]){var _fe=FC_EMP[_fa];emp.mf=(_fe.n+" "+_fe.c).toLowerCase().replace(/ /g,".")+"@boggi.com";}}
    }
  });

  // Update header count
  var hs=document.getElementById("hs");
  updateHeaderCount();

  // Applica duplicati "secondo negozio"
  var dups2=window._pendingDuplicates||[];var dup2Count=0;
  dups2.forEach(function(d){
    var origEmp=(window._pendingImport||[])[d.empIdx];if(!origEmp)return;
    var dup={};for(var k in origEmp)dup[k]=origEmp[k];
    dup.m=origEmp.m+"_2";dup.si=d.si2;dup.s=d.s2||String(d.si2);
    // Reset campi calcolo premi
    dup.rb=0;dup.rbn=0;dup.rd=0;dup.rs=0;dup.rp=0;dup.rsa=0;dup.rdc=0;dup.rcs=0;dup.ra=0;
    dup.ml=0;dup.vi=0;dup.tl=0;dup.tn=0;dup.sc=0;dup.il=0;dup.ps="NO";dup.dv=0;dup.md=0;dup.pq=0;
    // FC per il nuovo store (FC_MAP se disponibile, altrimenti ENTE_FC)
    (function(){var _mp=FC_MAP[String(d.si2)];if(_mp){var _fa=Array.isArray(_mp.fc)?_mp.fc[0]:_mp.fc;if(_fa&&FC_EMP[_fa]){var _fe=FC_EMP[_fa];dup.fc=_fe.n+' '+_fe.c;dup.mf=(_fe.n+' '+_fe.c).toLowerCase().replace(/ /g,'.')+'@boggi.com';return;}}dup.fc=ENTE_FC[String(dup.en)]||'';dup.mf=dup.fc?dup.fc.toLowerCase().replace(/ /g,'.')+'@boggi.com':'';})();
    E.push(dup);
    if(!D.s[String(d.si2)])D.s[String(d.si2)]={l:"",f:0,s:0,e:0,r:0};
    dup2Count++;
  });
  window._pendingDuplicates=null;
  var manCount=manEmpReapplyE(manualEmps);
  var secCount=secEmps.length?manEmpReapplyE(secEmps):0;
  if(secCount)secSyncMl();
  // Rebuild all tabs
  updateHeaderCount();
  rC();rSources();rDist();rAgg();rT();autoSave();
  alert(importDone("anagrafica","Anagrafica",(window._pendingFile||""),"Anagrafica aggiornata: "+E.length+" dipendenti"+(dup2Count>0?" (di cui "+dup2Count+" secondo-negozio)":"")+(manCount>0?" (di cui "+manCount+" inseriti manualmente mantenuti)":"")+(secCount>0?" (di cui "+secCount+" secondi negozi SM da file HR mantenuti)":"")+" (precedenti: "+oldLen+").\n\nTarget, consuntivo e KPI azzerati. Ricarica i dati per "+getMonthYearLabel()+"."));
}

// ── IMPORT MAPPING FC PER MODALITÀ MENSILE INTERNAZIONALE ───────────────────
// Legge il file anagrafica FC+VM (stesso formato di loadFcVmAnagrafica) e
// estrae solo il mapping store → nome FC per popolare e.mf dei dipendenti mensili.
// Non tocca FC_EMP / FC_MAP / nessun dato esistente.
function loadFcMappingForMensile(file){
  var reader=new FileReader();
  reader.onload=function(ev){setTimeout(function(){try{
    var data=new Uint8Array(ev.target.result);
    var wb=XLSX.read(data,{type:'array'});
    // Stesso foglio detection di loadFcVmAnagrafica
    var sheet=wb.SheetNames[0];
    wb.SheetNames.forEach(function(sn){var snl=sn.toLowerCase();if(snl.indexOf('anag')>=0||snl.indexOf('fc')>=0||snl.indexOf('vm')>=0||snl.indexOf('testata')>=0)sheet=sn;});
    var ws=wb.Sheets[sheet];
    var json=XLSX.utils.sheet_to_json(ws,{header:1,defval:null});
    if(json.length<2){alert('Foglio vuoto o non riconosciuto.');return;}
    // Header detection (stessa logica di loadFcVmAnagrafica)
    var hdrRow=0,hdr={sid:-1,nome:-1,cogn:-1,ruolo:-1,email:-1};
    for(var ri=0;ri<Math.min(5,json.length);ri++){
      var row=json[ri];if(!row)continue;
      var rowStr=row.map(function(c){return String(c||'').toLowerCase().trim();});
      var found=false;
      rowStr.forEach(function(h,ci){
        if(h.indexOf('store id')>=0||h==='store_id'||h==='storeid'){hdr.sid=ci;found=true;}
        else if(h==='nome'||h==='nome '||h==='name'||h==='first name'){hdr.nome=ci;}
        else if(h==='cognome'||h==='surname'||h==='last name'){hdr.cogn=ci;}
        else if(h==='ruolo'||h==='role'||h==='funzione'){hdr.ruolo=ci;}
        else if(h==='email'||h==='e-mail'||h==='mail'||h==='e mail'||h.indexOf('email')>=0){hdr.email=ci;}
      });
      if(found){hdrRow=ri;break;}
    }
    // Colonna email: da header se trovata, altrimenti col J (indice 9)
    if(hdr.email<0)hdr.email=9;
    if(hdr.sid<0){alert('Colonna "Store ID" non trovata nel file.');return;}
    // Build store → FC email (primo FC per store)
    // Legge l'email direttamente dalla colonna; fallback costruzione nome.cognome solo se cella vuota
    var storeToFcEmail={};
    for(var ri=hdrRow+1;ri<json.length;ri++){
      var row=json[ri];if(!row)continue;
      var sid=String(parseInt(row[hdr.sid]||''));if(sid==='NaN')continue;
      if(storeToFcEmail[sid])continue;
      var ruolo=hdr.ruolo>=0?String(row[hdr.ruolo]||'').trim().toUpperCase():'FC';
      if(ruolo!=='FC')continue;
      var email=String(row[hdr.email]||'').trim();
      if(email&&email.indexOf('@')>0){
        storeToFcEmail[sid]=email;
      } else {
        // Fallback: costruisce da nome+cognome solo se la cella email è vuota
        var nome=hdr.nome>=0?String(row[hdr.nome]||'').trim():'';
        var cogn=hdr.cogn>=0?String(row[hdr.cogn]||'').trim():'';
        var fullName=(nome+' '+cogn).trim();
        if(fullName)storeToFcEmail[sid]=fullName.toLowerCase().replace(/ /g,'.')+'@boggi.com';
      }
    }
    // Aggiorna e.mf per tutti i dipendenti che non hanno già email FC
    var FC_FALLBACK='giulio.zaccaria@boggi.com';
    var updated=0,fallback=0,nStores=Object.keys(storeToFcEmail).length;
    E.forEach(function(e){
      if(e.mf&&e.mf.indexOf('@')>0)return;
      var fcEmail=storeToFcEmail[String(e.si)];
      if(fcEmail){e.mf=fcEmail;updated++;}
      else{e.mf=FC_FALLBACK;fallback++;}  // store non mappato → fallback
    });
    alert('✅ Mapping FC caricato:\n• '+nStores+' store con FC assegnato\n• '+updated+' dipendenti aggiornati\n• '+fallback+' dipendenti → fallback ('+FC_FALLBACK+')');
    rDist();autoSave();
  }catch(ex){alert('Errore lettura mapping FC:\n'+ex.message);}},50);};
  reader.readAsArrayBuffer(file);
}

// ── IMPORT ANAGRAFICA USA (formato Estrazione_Piantoni) ─────────────────────
// Percentuale come frazione: 0.003 -> 0.003; testo «0.30%» (cella scritta come testo) -> 0.003, non 0.3
// (parseFloat("0.30%") darebbe 0.3 = 30%: caso reale in USA_Commissions di novembre 2026).
function _usaPct(v){
  if(typeof v==="string"&&v.indexOf("%")>=0){var x=parseFloat(v.replace(",",".").replace("%",""));return isNaN(x)?0:x/100;}
  return parseFloat(v)||0;
}
// Parole di nome+cognome (maiuscole, senza spazi/apostrofi/trattini): «SMITH» + «ALISON CHRISTOVIC» -> [SMITH, ALISON, CHRISTOVIC]
function _usaNameTokens(c,n){
  return (String(c||"")+" "+String(n||"")).toUpperCase().split(/[\s'\-\.]+/).filter(function(t){return t.length>0;});
}
// Due nomi combaciano se ogni parola del più corto ha una parola corrispondente nell'altro (anche solo l'inizio:
// «CHRISTOVIC» troncato = «CHRISTOVICH»; «BASIT JAMEEL» dentro «ABDOUL BASIT JAMEEL») e il più corto ha almeno
// 2 parole (il solo cognome non basta). Il chiamante accetta l'abbinamento solo se è unico.
function _usaTokensMatch(a,b){
  if(a.length<2||b.length<2)return false;
  var near=function(x,y){return x===y||(Math.min(x.length,y.length)>=4&&(x.indexOf(y)===0||y.indexOf(x)===0));};
  var s=a.length<=b.length?a:b,l=a.length<=b.length?b:a;
  return s.every(function(x){return l.some(function(y){return near(x,y);});});
}
// Chiave di un nome: parole ordinate ("SERRANO"+"HERIBERTO" = "HERIBERTO SERRANO"), così non conta l'ordine nome/cognome.
function _usaNameKey(c,n){return _usaNameTokens(c,n).sort().join(" ");}
// Persone che nel file delle vendite hanno un nome diverso dall'anagrafica USA (soprannome, refuso): confermate
// a mano da Marco il 03/12/2026. Chiave = nome nel file delle vendite, valore = nome in anagrafica (entrambi come _usaNameKey).
var USA_NAME_ALIASES={
  "HERIBERTO SERRANO":"EDDIE SERRANO",          // Heriberto «Eddie» Serrano
  "ANNE CHAI HEAKYUNG":"ANNE HATCHEAKUNG"       // Anne Heakyung Chai / Hatcheakung
};
function loadAnagraficaUSA(file){
  var reader=new FileReader();
  reader.onload=function(ev){
    try{
      var wb=XLSX.read(ev.target.result,{type:"array"});
      // Il file può avere più fogli (es. mesi diversi accumulati, tipo "APRIL"/"JUNE COMMISSION").
      // Sceglie il foglio anagrafica valido (col. A = Store ID) con più colonne, così se un mese
      // più recente aggiunge campi (es. Email) viene preferito rispetto a un foglio più vecchio/incompleto.
      // A parità di colonne (di solito: tutti i mesi hanno lo stesso formato) vale il foglio del mese in corso,
      // poi quello del mese precedente, poi l'ULTIMO foglio (i mesi si aggiungono a destra). Prima si prendeva
      // il primo: con «USA Commissions» / «…_October26» / «…_November» si importava il foglio vecchio
      // (es. SHEM nel negozio 1321 invece che nel 3129).
      var ws=null,rows=null,wsBestScore=-1,wsName="";
      var _cand=[];
      wb.SheetNames.forEach(function(sn){
        var wsC=wb.Sheets[sn];
        var rowsC=XLSX.utils.sheet_to_json(wsC,{header:1,defval:null});
        if(!rowsC||rowsC.length<2||!rowsC[0])return;
        if(String(rowsC[0][0]||"").toLowerCase().indexOf("store")<0)return;
        var score=rowsC[0].length;
        _cand.push({sn:sn,ws:wsC,rows:rowsC,score:score});
        if(score>wsBestScore)wsBestScore=score;
      });
      if(_cand.length){
        var _tied=_cand.filter(function(c){return c.score===wsBestScore;});
        var _tn=_tied.map(function(c){return c.sn;});
        var _pm=CFG_MONTH>1?CFG_MONTH-1:12;
        var _pick=sheetForMonth(_tn,CFG_MONTH)||sheetForMonth(_tn,_pm)||_tn[_tn.length-1];
        var _c=_tied.filter(function(c){return c.sn===_pick;})[0]||_tied[_tied.length-1];
        ws=_c.ws;rows=_c.rows;wsName=_c.sn;
      }
      if(!ws){wsName=wb.SheetNames[0];ws=wb.Sheets[wsName];rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:null});}
      if(!rows||rows.length<2){alert("File USA vuoto o non leggibile.");return;}

      var imported=[],skipped=0,added=0;
      var newStores={}; // si -> store name

      // Rileva colonna Field Coach dall'header (riga 0)
      var fcColUSA=-1;
      (rows[0]||[]).forEach(function(cell,ci){var s=String(cell||'').toLowerCase().replace(/[\s\n\r]+/g,'');if(s==='fc'||s.indexOf('fieldcoach')>=0||s.indexOf('field coach')>=0||s.indexOf('coach')>=0)fcColUSA=ci;});
      // Rileva colonna Email dipendente dall'header (riga 0)
      var emailColUSA=-1;
      (rows[0]||[]).forEach(function(cell,ci){var s=String(cell||'').toLowerCase().replace(/[\s\n\r]+/g,'');if(s==='email'||s==='e-mail'||s.indexOf('email')>=0)emailColUSA=ci;});

      // Nuovo formato USA_Commissions_MASTER (da set-2026): header STORE ID / FIRST NAME / LAST NAME / ROLE /
      // COMMISSION RATE (%) / 40/60 / BONUS- STORE TARGET / QUARTERLY ... / EMAIL — colonne lette per nome.
      var hdrN=(rows[0]||[]).map(function(c){return String(c||'').toLowerCase().replace(/\s+/g,' ').trim();});
      function hIdx(){for(var ci=0;ci<hdrN.length;ci++){for(var k=0;k<arguments.length;k++){if(hdrN[ci].indexOf(arguments[k])===0)return ci;}}return -1;}
      var cRateN=hIdx('commission rate'),c4060N=hIdx('40/60'),cBonN=hIdx('bonus'),cQuaN=hIdx('quarterly');
      var cFirstN=hIdx('first name'),cLastN=hIdx('last name'),cRoleN=hIdx('role');
      var cStoreN=hIdx('store description','store name'),cTypeN=hIdx('type');
      var isNewFmt=(cRateN>=0&&c4060N>=0&&cFirstN>=0&&cLastN>=0&&cRoleN>=0);
      var storeNameBySi={};
      E.forEach(function(e0){if(e0.cu==="USD"&&e0.s&&!storeNameBySi[String(e0.si)])storeNameBySi[String(e0.si)]=e0.s;});
      var nNoRule=0,nQuarterly=0;

      for(var i=1;i<rows.length;i++){
        var r=rows[i];
        if(!r||!r[0])continue;

        var si=String(r[0]||"").trim();
        var storeName=String(r[1]||"").trim();
        var nome=String(r[2]||"").trim();
        var cognome=String(r[3]||"").trim();
        var jt=String(r[4]||"").trim();
        var cm=parseFloat(r[6])||0;            // col G (idx 6) = % commissione
        var storeType=String(r[8]||"").trim(); // col I (idx 8) = tipo negozio
        var newBn=0,newQb=0,newNw=0,newTy="";
        if(isNewFmt){
          nome=String(r[cFirstN]||"").trim();cognome=String(r[cLastN]||"").trim();jt=String(r[cRoleN]||"").trim();
          cm=_usaPct(r[cRateN]);
          // TYPE: "Store Sales" (Dept store) / "Personal Sales" -> base del premio per riga (ud.ty S/P)
          newTy=(cTypeN>=0&&String(r[cTypeN]||"").toLowerCase().indexOf("store")>=0)?"S":(cTypeN>=0&&String(r[cTypeN]||"").trim()?"P":"");
          storeType=(newTy==="S")?"dept":"";
          storeName=((cStoreN>=0&&r[cStoreN]?String(r[cStoreN]).trim():"")||(D.t[si]&&D.t[si].nm)||(storeNameBySi[si]||"").replace(/^\s*\d+\s*/,""));  // nome negozio: colonna STORE DESCRIPTION del file, poi file target (D.t[sid].nm), poi anagrafica già caricata
          newNw=String(r[c4060N]||"").trim().toUpperCase()==="NO"?1:0;
          newBn=cBonN>=0?_usaPct(r[cBonN]):0;
          newQb=cQuaN>=0?_usaPct(r[cQuaN]):0;
        }

        // Escludi righe con commissione 0
        if(!cm||cm<=0){skipped++;continue;}
        // Escludi righe senza store o nome
        if(!si||!nome){skipped++;continue;}

        // Dept Stores: useStore override a prescindere dal job
        var isDept=(storeType.toLowerCase().indexOf("dept")>=0);

        // Matricola sintetica: storeID + cognome + nome (no spazi)
        var matricola="US"+si+"_"+cognome.replace(/\s/g,"").substring(0,6)+"_"+nome.replace(/\s/g,"").substring(0,4);

        // Determina funzione normalizzata
        var fNorm=jt.replace(/\s+/g,"").toUpperCase();
        if(fNorm.indexOf("SM")>=0&&fNorm.indexOf("VSM")<0&&fNorm.indexOf("STOCK")<0&&fNorm.indexOf("ATOCK")<0)fNorm="SM";
        else if(fNorm.indexOf("VSM")>=0&&fNorm.indexOf("STOCK")<0&&fNorm.indexOf("ATOCK")<0)fNorm="VSM";
        else if(fNorm.indexOf("SSAP")>=0)fNorm="SSAP";
        else if(fNorm.indexOf("SSA")>=0)fNorm="SSA";
        else if(fNorm.indexOf("JSA")>=0)fNorm="JSA";
        else if(fNorm.indexOf("SCS")>=0)fNorm="SCS";
        else if(fNorm.indexOf("STOCK")>=0||fNorm.indexOf("ATOCK")>=0)fNorm="STK"; // STOCK/ATOCK → STK
        else if(fNorm.indexOf("SA")>=0)fNorm="SA";
        else fNorm="SA"; // default

        var emp={
          si:Number(si),
          s:(String(si)+" "+(storeName||"STORE "+si)).toUpperCase(),
          m:matricola,
          n:nome,
          c:cognome,
          j:jt,
          f:fNorm,
          rl:0,          // salary non disponibile in questo formato
          ib:0,          // budget non disponibile
          cu:"USD",
          ex:0.9, // 1 USD = 0.90 EUR (fixed rate)
          ml:0,
          vi:0,
          tl:0,
          tn:0,
          ps:"NO",       // USA employees: premio attivo di default
          fc:(fcColUSA>=0&&r[fcColUSA])?String(r[fcColUSA]).trim():"",
          en:241,        // ente USA
          mp:(emailColUSA>=0&&r[emailColUSA])?String(r[emailColUSA]).trim():"",
          mf:(function(){var _fn=(fcColUSA>=0&&r[fcColUSA])?String(r[fcColUSA]).trim():"";return _fn?_fn.toLowerCase().replace(/ /g,'.')+'@boggi.com':'';}()),
          rb:0,rbn:0,rd:0,rs:0,rp:0,rsa:0,rdc:0,rcs:0,ra:0,sc:0,il:0,dv:0,md:0,pq:0
        };

        newStores[si]=storeName;

        // Flag dept store in STORE_FLAGS (per la logica USA dept è useStore a prescindere dal job)
        if(isDept){
          if(!STORE_FLAGS[si])STORE_FLAGS[si]={};
          STORE_FLAGS[si].dept=true;
          STORE_FLAGS[si].usaDept=true; // flag distinto per logica USA dept
        }

        // Aggiorna/crea record in D.usa con la commissione
        if(!D.usa)D.usa={};
        D.usa[matricola]={
          cm:cm,
          ps:0,   // personal sales (da caricare a consuntivo)
          st:0,   // store turnover (da caricare)
          sb:0,   // store budget hit
          tp:0,   // total prize
          isDept:isDept  // flag dept store
        };
        if(isNewFmt){
          // dept: il nuovo formato non ha la colonna tipo negozio -> mantieni flag già noto
          if(STORE_FLAGS[si]&&STORE_FLAGS[si].usaDept)D.usa[matricola].isDept=true;
          if(newTy)D.usa[matricola].ty=newTy;   // S = Store Sales, P = Personal Sales (colonna TYPE)
          D.usa[matricola].nw=newNw;   // 1 = 40/60 NO -> nuova logica (da consuntivo set-2026)
          if(newNw){D.usa[matricola].bn=newBn;D.usa[matricola].qb=newQb;nNoRule++;if(newQb>0)nQuarterly++;}
        }

        // Se Dept Store: forza useStore=true nella configurazione USA_P per questo job
        // (già gestito globalmente dalla configurazione, ma salviamo il flag per riferimento)

        imported.push(emp);
        added++;
      }

      if(!added){
        alert("Nessun dipendente USA importato (tutte le righe hanno commissione 0 o dati mancanti).\nRighe scartate: "+skipped);
        return;
      }

      // Salva pending (NON modifica E ancora — aspetta conferma "Applica")
      window._pendingImportUSA=imported;
      window._pendingNewStoresUSA=newStores;
      window._pendingSkippedUSA=skipped;
      window._pendingFileUSA=file.name;

      // Mostra report nel div scanResults (come anagrafica standard)
      var storeList=Object.keys(newStores).map(function(si){return si+" "+newStores[si];}).join(", ");
      var repH='<div class="wg" style="margin-top:16px"><div class="wg-title">&#127482;&#127480; Report Importazione Anagrafica USA</div>';
      // Bottoni in cima (come nell'anagrafica standard)
      repH+='<div style="display:flex;gap:8px;margin-bottom:10px"><button class="exp-btn primary" onclick="applyImportedUSAAnagrafica()">✓ Applica '+added+' dipendenti USA</button>';
      repH+='<button class="exp-btn" onclick="downloadUSAImportLog()" style="margin-left:auto">⬇ Scarica Log</button></div>';
      repH+='<div style="font-size:10px;color:#8a8680;margin-bottom:6px">File: <b>'+esc(file.name)+'</b> — Foglio: <b>'+esc(wsName)+'</b>'+(wb.SheetNames.length>1?' (su '+wb.SheetNames.length+' fogli: '+esc(wb.SheetNames.join(' · '))+')':'')+'</div>';
      repH+='<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px">';
      repH+='<span style="background:#d4edda;color:#155724;padding:4px 10px;border-radius:5px;font-size:11px;font-weight:700">✓ '+added+' dipendenti importati</span>';
      if(isNewFmt)repH+='<span style="background:#e8f0fe;color:#1a3c7a;padding:4px 10px;border-radius:5px;font-size:11px;font-weight:700">Nuova logica 40/60: '+nNoRule+' NO ('+nQuarterly+' con trimestrale) · '+(added-nNoRule)+' YES (logica precedente)</span>';
      if(skipped>0)repH+='<span style="background:#fff3cd;color:#856404;padding:4px 10px;border-radius:5px;font-size:11px;font-weight:700">⚠ '+skipped+' righe escluse (cm=0)</span>';
      repH+='</div>';
      repH+='<div style="font-size:10px;color:#6b6560;margin-bottom:8px">Store USA rilevati: <b>'+storeList+'</b></div>';
      repH+='<table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:10px"><thead><tr style="background:#2c2925;color:#f5f4f1"><th style="padding:4px 8px;text-align:left">Matricola</th><th style="padding:4px 8px;text-align:left">Nome</th><th style="padding:4px 8px;text-align:left">Negozio</th><th style="padding:4px 8px;text-align:left">Ruolo</th><th style="padding:4px 8px;text-align:right">Comm%</th><th style="padding:4px 8px;text-align:center">Dept</th></tr></thead><tbody>';
      imported.forEach(function(emp,i){
        var ud=D.usa&&D.usa[emp.m]||{};
        repH+='<tr style="background:'+(i%2?'#faf9f7':'#fff')+'"><td style="padding:3px 8px;font-family:monospace">'+esc(emp.m)+'</td><td style="padding:3px 8px">'+esc(emp.n)+' '+esc(emp.c)+'</td><td style="padding:3px 8px">'+esc(emp.s)+'</td><td style="padding:3px 8px">'+esc(emp.f)+'</td><td style="padding:3px 8px;text-align:right">'+((ud.cm||0)*100).toFixed(2)+'%</td><td style="padding:3px 8px;text-align:center">'+(ud.isDept?'✓':'—')+'</td></tr>';
      });
      repH+='</tbody></table></div>';
      rSources(); // Ricostruisce il tab (incluso scanResults vuoto)
      var el=document.getElementById("scanResults");
      if(el)el.innerHTML=repH; // Ora mostra il report nel div appena ricreato
    }catch(ex){
      alert("Errore importazione anagrafica USA: "+ex.message);
      console.error(ex);
    }
  };
  reader.readAsArrayBuffer(file);
}

function applyImportedUSAAnagrafica(){
  var imported=window._pendingImportUSA;
  var newStores=window._pendingNewStoresUSA||{};
  if(!imported||!imported.length){alert("Nessun dato da applicare.");return;}
  if(!confirm("Aggiungere/sostituire "+imported.length+" dipendenti USA?\n\nI dipendenti non-USA rimarranno invariati."))return;
  // Applica stores
  Object.keys(newStores).forEach(function(si){var n=Number(si);if(USA_STORES.indexOf(n)<0)USA_STORES.push(n);});
  D.us=USA_STORES.slice();
  // Applica dipendenti
  var nonUSA=E.filter(function(e){return e.cu!=="USD";});
  E.length=0;nonUSA.forEach(function(e){E.push(e);});imported.forEach(function(e){E.push(e);});
  D.e=E;
  usaApplyStoreNames();
  updateHeaderCount();
  window._pendingImportUSA=null;
  window._pendingNewStoresUSA=null;
  var el=document.getElementById("scanResults");if(el)el.innerHTML="";
  rC();rSources();rAgg();autoSave();
  alert(importDone("anagrafica_usa","Anagrafica USA",(window._pendingFileUSA||""),"\u2705 Anagrafica USA applicata: "+imported.length+" dipendenti USA aggiornati."));
}

function downloadUSAImportLog(){
  var imp=window._pendingImportUSA||[];
  var lines=["REPORT IMPORTAZIONE ANAGRAFICA USA","File: "+(window._pendingFileUSA||""),"","IMPORTATI: "+imp.length,"ESCLUSI (cm=0): "+(window._pendingSkippedUSA||0),"","MATRICOLA;NOME;COGNOME;NEGOZIO;RUOLO;JOB_TITLE;COMMISSION%;DEPT"];
  imp.forEach(function(e){var ud=D.usa&&D.usa[e.m]||{};lines.push([e.m,e.n,e.c,e.s,e.f,e.j,((ud.cm||0)*100).toFixed(2)+"%",ud.isDept?"DEPT":""].join(";"));});
  var blob=new Blob([lines.join("\n")],{type:"text/csv;charset=utf-8;"});
  var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="import_usa_"+new Date().toISOString().slice(0,10)+".csv";a.click();
}

function downloadImportLog(){
  var imp=window._pendingImport||[];
  var err=window._pendingErrors||[];
  var isIT=REGION==="italia";
  var lines=["REPORT IMPORTAZIONE ANAGRAFICA"+(isIT?" (ITALIA / ZUCCHETTI)":"")+" - "+getMonthYearLabel(),"File: "+(window._pendingFile||""),"","IMPORTATI: "+imp.length,"SCARTATI/WARNING: "+err.length,""];
  lines.push("=== IMPORTATI ===");
  if(isIT){
    lines.push("MATRICOLA;COGNOME;NOME;JOB_TITLE;CDC;CDC_DESC;BDG_LORDO;GROSS_SALARY;CODICE_FISCALE;EMAIL");
    imp.forEach(function(e){lines.push([e.m,e.c,e.n,e.j,e.si,e.s,e.ib,e.rl,e.cf||"",e.mp].join(";"))});
  }else{
    lines.push("MATRICOLA;COGNOME;NOME;STORE;RUOLO_ORIG;FUNZIONE;SALARY;VALUTA;EMAIL");
    imp.forEach(function(e){lines.push([e.m,e.c,e.n,e.si+" "+e.s,e.j,e.f,e.rl,e.cu,e.mp].join(";"))});
  }
  if(err.length){
    lines.push("");lines.push("=== SCARTATI/WARNING ===");
    lines.push("RIGA;DIPENDENTE;MOTIVO");
    err.forEach(function(er){lines.push([er.row,er.name,er.reason].join(";"))});
  }
  var blob=new Blob(["\ufeff"+lines.join("\n")],{type:"text/csv;charset=utf-8;"});
  var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="import_report_"+(isIT?"italia_":"")+getPdfSubfolder().fileBase+".csv";a.click();
}

function scanExcelFile(file,phase){
  if(phase==="target"){loadTargetExcel(file)}
  else{loadResultsExcel(file)}
}

// === RESET ALL DATA ===

// ── resetEverything: azzera TUTTI i dati di tutte le modalità ─────────────
function resetEverything(){
  // Mensile / Internazionale
  E.length=0;D.e=E;
  D.s={};D.v={};D.usa={};
  D.t={};D.c={};
  VL={};AGG={};LOAD_RESULTS={};
  // Seasonal
  D.cs={};
  Object.keys(SEAS_TARGETS).forEach(function(k){
    SEAS_TARGETS[k]={to:0,pr:null,sy:null,sas:SEAS_CFG.sasMaxHours||4,acc:SEAS_CFG.accTarget,qt:0,up:null};
  });
  SEAS={};
  // FC+VM
  FC_EMP={};FC_MAP={};FC_TARGETS={};FC_RESULTS={};FC_SYLY={};FC_STORE_FLAGS={};AGG_FCVM={};FC_OVERRIDES={};FC_PREV_RESULTS={};FC_AREA_SAS={};
  MONTHLY_SYLY={};
  // Svuota DOM di tutti i pannelli immediatamente (evita dati residui visibili)
  ["p0","p1","p3","p4","p5","p6","p7"].forEach(function(id){
    var el=document.getElementById(id);
    if(el)el.innerHTML="";
  });
  // Stato UI
  var hs=document.getElementById("hs");
  if(hs)hs.textContent="0 dipendenti · 0 negozi";
  // Reset persistito su entrambi gli storage:
  //  - localStorage per dev/browser puro
  //  - chrome.webview.postMessage per il wrapper C# (cancella state.json in %LOCALAPPDATA%)
  try{localStorage.removeItem("boggi_state");}catch(ex){}
  if(_hasWebMsg){try{chrome.webview.postMessage({type:"resetState"})}catch(ex){}}
  window._pendingImportUSA=null;
  window._pendingNewStoresUSA=null;
}
function resetAllData(){
  if(!confirm("Vuoi svuotare TUTTI i dati (tutte le modalità)?\n\nVerranno cancellati:\n• Anagrafica dipendenti\n• Dati mensili, seasonal e FC+VM\n• Stato in localStorage\n\nLa configurazione viene mantenuta.\n\nContinuare?"))return;
  resetEverything();
  // Forza re-render di tutti i pannelli indipendentemente dal tab attivo
  try{rC();}catch(ex){}
  
  try{rSources();}catch(ex){}
  try{if(typeof rDist==="function")rDist();}catch(ex){}
  try{if(typeof rAgg==="function")rAgg();}catch(ex){}
  try{rT();}catch(ex){}
  try{if(typeof rStores==="function")rStores();}catch(ex){}
  try{rL();}catch(ex){}
  alert("✅ Tutti i dati svuotati.");
}

// Colonna UPT (Units Per Transaction) negli import seasonal (target e consuntivo, KPI Brian & Barry).
// "upt" come parola intera (non dentro altre parole) oppure "units per ...". skipFcst esclude le
// colonne forecast nei consuntivi (stessa guardia di fHP).
function seasFindUptCol(headers,skipFcst){
  for(var ci=0;ci<headers.length;ci++){
    var h=headers[ci]; if(!h) continue;
    if(skipFcst&&(h.indexOf("fcst")>=0||h.indexOf("forecast")>=0)) continue;
    if(/(^|[^a-z])upt([^a-z]|$)/.test(h)||h.indexOf("units per")>=0||h.indexOf("unit per")>=0||h.indexOf("unità per")>=0||h.indexOf("pezzi per scontrino")>=0) return ci;
  }
  return -1;
}

// === TARGET EXCEL LOADER ===
// In modalità mensile: aggiorna D.t (target mensili per negozio)
// In modalità seasonal: aggiorna SEAS_TARGETS (target semestrali per negozio)
// Riconosce: fatturato+SY+CR (target_03/pivot), fidelity/subscription, dept QTY
function loadTargetExcel(file){
  HDR_NOTES=[];
  var reader=new FileReader();
  reader.onload=function(ev){setTimeout(function(){
    try{
      var data=new Uint8Array(ev.target.result);
      var wb=XLSX.read(data,{type:"array",raw:true});

      var isSeasonal=PRIZE_MODE==="seasonal";

      // ── SEASONAL MODE: gestione separata per file pivot e fidelity ──
      if(isSeasonal){
        var ws0=wb.Sheets[wb.SheetNames[0]];
        var json0=XLSX.utils.sheet_to_json(ws0,{header:1,raw:true,defval:null});

        // Determina formato del file seasonal
        // Formato A - tabella pivot (Store_Kpi_Target): intestazione "Etichette di riga" in prima colonna
        // Formato B - fidelity (target_fidelity): intestazione con store_id, sub_target

        // Cerca riga intestazione
        // Cerca riga header nelle prime 6 righe
        // Criteri: contiene "store id", "store_id", o keywords target
        var hdrRow=-1, headers=[];
        for(var i=0;i<Math.min(6,json0.length);i++){
          var r=json0[i]; if(!r) continue;
          var hdr=r.map(function(c){return String(c==null?"":c).toLowerCase().trim();});
          if(hdr.some(function(h){return h.indexOf("store")>=0||h.indexOf("etichette")>=0||h.indexOf("retail_year")>=0})){
            hdrRow=i; headers=hdr; break;
          }
        }

        if(hdrRow<0){
          alert("Formato file seasonal non riconosciuto: nessuna riga header trovata nelle prime 6 righe.");
          return;
        }

        var imported=0, seasFormat="unknown";

        // Helper: cerca colonna per keyword nel titolo (case-insensitive, substring)
        function fSeasCol(){
          var args=arguments;
          for(var ci=0;ci<headers.length;ci++){
            var h=headers[ci]; if(!h) continue;
            for(var ai=0;ai<args.length;ai++){if(h.indexOf(args[ai])>=0)return ci;}
          }
          return -1;
        }

        // Identifica colonna store ID
        var cSeasSid=fSeasCol("store id","store_id");
        if(cSeasSid<0) cSeasSid=0; // fallback prima colonna

        // Identifica tipo file dalle colonne presenti
        var cSalesCol=fSeasCol("gross_sales","gross sales","sales_lc","sales after");
        var cSyCol=fSeasCol("sy gross","sy_gross","sy vat","shopper yield","sy ");
        // Fallback: intestazione "sy" nuda (2 caratteri) — più corta di ogni pattern sopra,
        // quindi mai trovata da fSeasCol (che cerca il pattern DENTRO l'header, non il
        // contrario). Vista nei nuovi export pivot ("Etichette di riga"/"Somma di
        // gross_sales_LC"/"Somma di footfall"/"sy").
        if(cSyCol<0){for(var ciSy=0;ciSy<headers.length;ciSy++){if(headers[ciSy]==="sy"){cSyCol=ciSy;break;}}}
        var cSubCol=-1;
        // sub_target: match esatto prima, poi fallback a "subscription"
        for(var ci=0;ci<headers.length;ci++){if(headers[ci]==="sub_target"){cSubCol=ci;break;}}
        if(cSubCol<0) cSubCol=fSeasCol("subscription","fidelity");
        var cQtyCol=fSeasCol("target qty","qty 2026","qty","pezzi");
        var cCrCol=fSeasCol("conversion rate","cr_","cr ","_cr","(cr)","\tcr","cr\t","cr,");if(cCrCol<0){for(var ci2=0;ci2<headers.length;ci2++){if(headers[ci2]==="cr"){cCrCol=ci2;break;}}}
        // UPT (Units Per Transaction): target KPI dedicato Brian & Barry (da FW26). Colonna nel file pivot
        // dei target oppure file dedicato (store id + UPT). Header "upt" come parola intera o "units per ...".
        var cUptCol=seasFindUptCol(headers);

        // Determina formato
        if(cSalesCol>=0||cSyCol>=0){
          // ── Formato PIVOT: fatturato + SY ──
          seasFormat="seas_pivot";
          for(var ri=hdrRow+1;ri<json0.length;ri++){
            var row=json0[ri]; if(!row) continue;
            var sid=row[cSeasSid]; if(!sid) continue;
            sid=String(parseInt(sid));
            if(sid==="NaN"||sid==="0") continue;
            // Ignora riga "Totale complessivo" o simili
            if(isNaN(parseInt(row[cSeasSid]))) continue;
            // Mid-season: escludi negozi dept (non hanno premio mid-season)
            if(SEASON_PERIOD==="mid"&&isD(sid)){continue;}
            var bdgTo=cSalesCol>=0?parseFloat(row[cSalesCol]):0;
            var sy=cSyCol>=0&&row[cSyCol]!=null?parseFloat(row[cSyCol]):null;
            var cr=cCrCol>=0&&row[cCrCol]!=null?parseFloat(row[cCrCol]):null;
            if(!SEAS_TARGETS[sid]) SEAS_TARGETS[sid]={to:0,pr:null,sy:null,cr:null,sas:SEAS_CFG.sasMaxHours||4,acc:SEAS_CFG.accTarget,qt:0};
            if(bdgTo>0) SEAS_TARGETS[sid].to=Math.round(bdgTo*100)/100;
            if(sy!==null&&!isNaN(sy)) SEAS_TARGETS[sid].sy=Math.round(sy*1000000)/1000000;
            if(cr!==null&&!isNaN(cr)) SEAS_TARGETS[sid].cr=Math.round(cr*1000000)/1000000;
            if(cUptCol>=0&&row[cUptCol]!=null){var upv=parseFloat(row[cUptCol]);if(!isNaN(upv)&&upv>0)SEAS_TARGETS[sid].up=Math.round(upv*1000000)/1000000;}
            imported++;
          }
        } else if(cUptCol>=0){
          // ── Formato UPT (Brian & Barry): target UPT per store ──
          seasFormat="seas_upt";
          for(var ri=hdrRow+1;ri<json0.length;ri++){
            var row=json0[ri]; if(!row) continue;
            var sid=row[cSeasSid]; if(!sid) continue;
            sid=String(parseInt(sid)); if(sid==="NaN"||sid==="0") continue;
            var uptVal=parseFloat(row[cUptCol]);
            if(isNaN(uptVal)||uptVal<=0) continue;
            if(!SEAS_TARGETS[sid]) SEAS_TARGETS[sid]={to:0,pr:null,sy:null,sas:SEAS_CFG.sasMaxHours||4,acc:SEAS_CFG.accTarget,qt:0,up:null};
            SEAS_TARGETS[sid].up=Math.round(uptVal*1000000)/1000000;
            imported++;
          }
        } else if(cQtyCol>=0){
          // ── Formato QTY dept store ──
          seasFormat="seas_qty_dept";
          for(var ri=hdrRow+1;ri<json0.length;ri++){
            var row=json0[ri]; if(!row) continue;
            var sid=row[cSeasSid]; if(!sid) continue;
            sid=String(parseInt(sid)); if(sid==="NaN"||sid==="0") continue;
            if(SEASON_PERIOD==="mid"&&isD(sid)){continue;}
            var qtVal=parseInt(row[cQtyCol]);
            if(isNaN(qtVal)||qtVal<=0) continue;
            if(!SEAS_TARGETS[sid]) SEAS_TARGETS[sid]={to:0,pr:null,sy:null,sas:SEAS_CFG.sasMaxHours||4,acc:SEAS_CFG.accTarget,qt:0};
            SEAS_TARGETS[sid].qt=qtVal;
            imported++;
          }
        } else if(cSubCol>=0){
          // ── Formato FIDELITY: sub_target per store ──
          seasFormat="seas_fidelity";
          var seenStores={};
          for(var ri=hdrRow+1;ri<json0.length;ri++){
            var row=json0[ri]; if(!row) continue;
            var sid=row[cSeasSid]; if(!sid) continue;
            sid=String(parseInt(sid)); if(sid==="NaN"||sid==="0") continue;
            if(seenStores[sid]) continue;
            var subVal=parseFloat(row[cSubCol]);
            if(isNaN(subVal)||subVal<=0) continue;
            if(!SEAS_TARGETS[sid]) SEAS_TARGETS[sid]={to:0,pr:null,sy:null,sas:SEAS_CFG.sasMaxHours||4,acc:SEAS_CFG.accTarget,qt:0};
            SEAS_TARGETS[sid].pr=Math.round(subVal*1000000)/1000000;
            seenStores[sid]=true;
            imported++;
          }
        } else {
          var colsFound=headers.filter(function(h){return h;}).join(", ");
          alert("Formato file seasonal non riconosciuto.\n\nColonne trovate: "+colsFound+"\n\nFile supportati:\n• Target KPI: deve avere colonna con 'store' e 'gross_sales' o 'SY'\n• Target QTY: deve avere colonna con 'store' e 'qty'\n• Target Fidelity: deve avere colonne 'store_id' e 'sub_target'");
          return;
        }

        var seasLabel={seas_pivot:"Target KPI Seasonal (Fatturato + SY"+(cUptCol>=0?" + UPT":"")+")",seas_fidelity:"Target Subscription Rate Seasonal",seas_qty_dept:"Target QTY Dept Store Seasonal",seas_upt:"Target UPT Seasonal (Brian & Barry)"}[seasFormat]||"Target Seasonal";
        alert(importDone("target_seas","Target seasonal",(file&&file.name),seasLabel+"\n\nNegozi aggiornati in SEAS_TARGETS: "+imported+"\nNegozi totali in SEAS_TARGETS: "+Object.keys(SEAS_TARGETS).length));
        rC();rSources();autoSave();
        return;
      }

      // ── MODALITÀ MENSILE: logica originale ──

      // Find best sheet: prefer sheet matching current month name, else first with data
      var targetMonth=CFG_MONTH;
      var mNames=["","gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
      var bestSheet=null;
      // Try month-named sheet first: prima per NOME del mese, poi per NUMERO come token a se`
      // (prima "02" veniva trovato anche dentro "2026" e vinceva l'ultimo foglio corrispondente)
      bestSheet=sheetForMonth(wb.SheetNames,targetMonth);
      // If file has Sheet1/default with month column, use that
      if(!bestSheet){
        wb.SheetNames.forEach(function(sn){
          if(!bestSheet){
            var ws=wb.Sheets[sn];
            var json=XLSX.utils.sheet_to_json(ws,{header:1,raw:true});
            if(json.length>1)bestSheet=sn;
          }
        });
      }
      if(!bestSheet)bestSheet=wb.SheetNames[0];

      var ws=wb.Sheets[bestSheet];
      var json=XLSX.utils.sheet_to_json(ws,{header:1,raw:true});
      if(json.length<2){alert("Foglio vuoto.");return}

      var headers=(json[0]||[]).map(function(h){return String(h||"").toLowerCase().trim()});

      // Detect file type by headers
      var type="unknown";
      var colMap={};

      // Type 1: Main target (target_03 style): store_id, gross_sales_LC, sy, cr, forex
      function findH(){for(var i=1;i<arguments.length;i++){var idx=headers.indexOf(arguments[i]);if(idx>=0)return idx;}return-1;}
      function findHPartial(){return hdrFind(headers,[].slice.call(arguments,1));}

      var cSid=findH(0,"store_id");if(cSid<0)cSid=findHPartial(0,"store id","store_id");
      var cSales=findHPartial(0,"gross_sales_lc","sales_lc","fcst sales","fcst_sales");
      var cSY=findH(0,"sy");if(cSY<0)cSY=findHPartial(0,"shopper","sy");
      var cCR=findH(0,"cr");if(cCR<0)cCR=findHPartial(0,"conversion","cr");
      var cForex=findH(0,"forex");if(cForex<0)cForex=findHPartial(0,"forex","fx");
      var cSub=findH(0,"sub_target");if(cSub<0)cSub=findHPartial(0,"subscription","fidelity");
      // Formato dept store nov-2026: "Mese | Mese nome | Store Id | Negozio | Country | Field Coach | Target pezzi"
      var cQTY=findHPartial(0,"target qty","target pezzi","qty");
      var cMonth=findHPartial(0,"retail_month","month");
      if(cMonth<0)cMonth=findH(0,"mese");
      // Nome negozio (opzionale): "Store Description" / "store_name" / "Store" (esatto, diverso da Store ID)
      var cStName=findHPartial(0,"store description","store_name","store name","description");
      if(cStName<0)cStName=findH(0,"store","negozio");

      if(cSid<0){
        // Try Store ID column
        cSid=findHPartial(0,"store");
        if(cSid<0){alert("Colonna store_id/Store ID non trovata.\nColonne: "+headers.filter(function(h){return h}).join(", "));return}
      }

      // Detect SY LY file: has "sy gross vat" / "sy.*vat.*return" column
      var cSyLy=-1;
      for(var ci=0;ci<headers.length;ci++){if(/sy.*(gross|vat|return)/i.test(headers[ci])){cSyLy=ci;break;}}

      // Determine type — SY LY check first: no sales column and SY col IS the gross vat col
      if(cSyLy>=0&&cSales<0&&cSub<0&&(cSY<0||cSY===cSyLy)){type="sy_ly";}
      else if(cSales>=0&&(cSY>=0||cCR>=0))type="main_target";
      else if(cSub>=0)type="fidelity";
      else if(cQTY>=0)type="dept_qty";
      else if(cSales>=0)type="turnover_only";
      else{alert("Non riesco a riconoscere il tipo di target.\nColonne trovate: "+headers.filter(function(h){return h}).join(", "));return}

      // SY LY file: redirect directly to dedicated loader
      if(type==="sy_ly"){
        MONTHLY_SYLY={};
        var syLyImported=0;
        for(var ri=1;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          var sid=row[cSid];if(!sid)continue;
          sid=String(parseInt(sid));if(sid==="NaN")continue;
          // Filter by month if present
          if(cMonth>=0){var m=parseInt(row[cMonth]);if(m!==targetMonth)continue;}
          var val=parseFloat(row[cSyLy]);
          if(!isNaN(val)){MONTHLY_SYLY[sid]=val;syLyImported++;}
        }
        alert(importDone("syly","SY LY mensile",(file&&file.name),"\u2705 SY LY mensile importata:\n\u2022 "+syLyImported+" store caricati\n\u2022 Colonna: "+headers[cSyLy]));
        rSources();rC();return;
      }

      var imported=0,skipped=0,overwritten=0,newStores=[];

      for(var ri=1;ri<json.length;ri++){
        var row=json[ri];if(!row)continue;
        var sid=row[cSid];if(!sid)continue;
        sid=String(parseInt(sid));if(sid==="NaN")continue;

        // Filter by month if column exists
        if(cMonth>=0){
          var m=parseInt(row[cMonth]);
          if(m!==targetMonth){skipped++;continue}
        }

        // Init D.t entry if needed
        var isNew=!D.t[sid];
        if(isNew){D.t[sid]={to:0,sy:0,pr:0,cr:0,di:0,cs:0,qt:0,fc:"",fl:"",mo:""};newStores.push(sid)}
        if(cStName>=0&&cStName!==cSid&&row[cStName]!=null&&isNaN(Number(row[cStName]))){var _nm=String(row[cStName]).trim();if(_nm)D.t[sid].nm=_nm;}

        if(type==="main_target"||type==="turnover_only"){
          if(cSales>=0){var v=parseNum(row[cSales]);if(v>0)D.t[sid].to=Math.round(v)}
          if(cSY>=0){var v=parseNum(row[cSY]);if(v>0)D.t[sid].sy=v}
          if(cCR>=0){var v=parseRatio(row[cCR]);if(v>0)D.t[sid].cr=v}
        }else if(type==="fidelity"){
          if(cSub>=0){var v=parseNum(row[cSub]);if(v>0)D.t[sid].pr=v}
        }else if(type==="dept_qty"){
          if(cSales>=0){var v=parseNum(row[cSales]);if(v>0)D.t[sid].to=Math.round(v)}
          if(cQTY>=0){var v=parseNum(row[cQTY]);if(v>0)D.t[sid].qt=Math.round(v)}
        }
        imported++;
      }

      // Show report
      var typeLabel={"main_target":"Target Fatturato + SY + CR","fidelity":"Target Fidelity/Subscription","dept_qty":"Target QTY Dept Store","turnover_only":"Target Fatturato"}[type];
      var msg="Target caricati: "+typeLabel+"\n\nFoglio: "+bestSheet+"\nRighe importate: "+imported+"\nRighe saltate (mese diverso): "+skipped+"\nNuovi store: "+newStores.length+"\n\nStore totali in D.t: "+Object.keys(D.t).length;

      alert(importDone("target_"+type,"Target ("+type+")",(file&&file.name),msg));
      try{usaApplyStoreNames()}catch(exn){}
      rC();rSources();autoSave();

    }catch(ex){alert("Errore lettura target: "+ex.message)}
  },50)};
  reader.readAsArrayBuffer(file);
}

// === RESULTS EXCEL LOADER (consuntivo) ===
// In modalità mensile: aggiorna D.c (consuntivi mensili per negozio/dipendente)
// In modalità seasonal: aggiorna SEAS_TARGETS[sid] con i campi consuntivo (sc, sy, nf, es, s4)
function loadResultsExcel(file){
  HDR_NOTES=[];
  var reader=new FileReader();
  reader.onload=function(ev){setTimeout(function(){
    try{
      var data=new Uint8Array(ev.target.result);
      var wb=XLSX.read(data,{type:"array",raw:true});

      // ── SEASONAL MODE: gestione separata per tipo di file consuntivo ──
      if(PRIZE_MODE==="seasonal"){
        // Cerca la riga intestazione (prime 5 righe) su TUTTI i fogli, non solo il primo:
        // i file export tipo "RISULTATI INVENTARI SEMESTRALI" hanno un foglio metadati
        // (senza intestazione store) seguito da un foglio dettaglio (una riga per evento
        // inventariale/negozio) e un foglio aggregato "PARAMETRI PER SEMESTRALI" (una riga
        // per negozio, quello corretto da usare). Tra più fogli candidati si preferisce
        // quello con "semestral" nel nome, poi quello con meno colonne (aggregato vs dettaglio).
        var json0=null, hdrRow=-1, headers=[];
        var bestScore=null;
        for(var siS=0;siS<wb.SheetNames.length;siS++){
          var snS=wb.SheetNames[siS];
          var wsS=wb.Sheets[snS];
          var jsonS=XLSX.utils.sheet_to_json(wsS,{header:1,raw:true,defval:null});
          for(var i=0;i<Math.min(5,jsonS.length);i++){
            var r=jsonS[i]; if(!r) continue;
            var hdr=r.map(function(c){return String(c==null?"":c).toLowerCase().trim();});
            if(hdr.some(function(h){return h&&(h.indexOf("store")>=0||h.indexOf("store id")>=0||h.indexOf("store_id")>=0)})){
              var nCols=hdr.filter(function(h){return h;}).length;
              // Fogli "di dettaglio" (più righe per lo stesso negozio: eventi inventariali, ecc.) dopo quelli
              // aggregati (una riga per negozio, es. il foglio "Ranking" del file Accuracy mid-season, dove
              // "Database" ha meno colonne ma 4000 righe di eventi e un negozio compare più volte).
              var sidC=hdr.indexOf("store id");if(sidC<0)sidC=hdr.indexOf("store_id");if(sidC<0)sidC=hdr.findIndex(function(h){return h&&h.indexOf("store")>=0;});
              var seenS={},totS=0,uniS=0;
              for(var rj=i+1;rj<jsonS.length;rj++){var rr=jsonS[rj];if(!rr||rr[sidC]==null||rr[sidC]==="")continue;totS++;var ks=String(rr[sidC]);if(!seenS[ks]){seenS[ks]=1;uniS++;}}
              var dupPen=(totS>0&&uniS/totS<0.9)?2:0;
              var score=(snS.toLowerCase().indexOf("semestral")>=0?0:1)+dupPen+(nCols/1000); // preferisci nome "semestrale", poi aggregato (negozi unici), poi meno colonne
              if(bestScore===null||score<bestScore){bestScore=score;json0=jsonS;hdrRow=i;headers=hdr;}
              break;
            }
          }
        }
        if(json0===null){var ws0=wb.Sheets[wb.SheetNames[0]];json0=XLSX.utils.sheet_to_json(ws0,{header:1,raw:true,defval:null});}
        if(hdrRow<0){alert("Formato file consuntivo seasonal non riconosciuto:\nnessuna colonna store trovata nelle prime 5 righe.");return;}

        // "fcst"/forecast escluso esplicitamente: il file consuntivo SS26 porta ANCHE una
        // colonna forecast ("Fcst Gross Sales After Returns in LC2026") prima di quella
        // vera ("Gross Sales After Returns in LC 2026") — senza questa guardia, cSales
        // matchava per prima la colonna forecast (sostanzialmente uguale al target),
        // facendo apparire il Dept Store sempre a target anche con un consuntivo reale
        // diverso (bug segnalato 25/08/2026, es. reale store 1318: target/fcst ~538k,
        // vero consuntivo 592k, mostrato sempre come 538k=target raggiunto).
        // "orders"/"ordini" esclusi: la colonna "Orders Sales After Returns" (numero ordini, per l'UPT)
        // contiene "sales after return" e verrebbe scambiata per il fatturato.
        function fHP(){return hdrFind(headers,[].slice.call(arguments),{skip:["fcst","forecast","orders","ordini"]});}

        // Identifica tipo file dal contenuto delle colonne
        var cSid=fHP("store id","store_id");
        // Consuntivo principale (FW25): gross sales, sy, subscription rate
        var cSales=fHP("gross sales","gross_sales","sales after return");
        var cSY=fHP("sy gross","sy_gross","sy vat","sy gross vat");
        var cSub=fHP("subscription rate","subscription_rate");
        // UPT (Units Per Transaction) consuntivo: KPI dedicato Brian & Barry (da FW26)
        var cUpt=seasFindUptCol(headers,true);
        // CR (Conversion Rate) consuntivo: col H (index 7) nel file risultati mid-season
        var cCR=fHP("conversion rate","cr ","cr_","conversion_rate");
        // Inventario: "difference on cogs" = incidenza % inventariale
        var cInvPct=fHP("difference on cogs","diff on cogs","cogs");
        // Accuracy: colonna "accuracy"
        var cAccVal=fHP("accuracy","accuratezza");
        // SAS ore: "ore medie","avg hours","sas hours","media ore", "avg h"
        var cSasH=fHP("ore medie","avg hours","sas hours","media ore","average hours","avg h");
        // Inventario assoluto (esubero in LC): fallback se no cogs
        var cEsub=fHP("esubero","surplus","waste");

        // QTY dept consuntivo: "qty sales","qty_sales","pezzi venduti"
        var cQtySales=fHP("qty sales","qty_sales","pezzi venduti","qty merch","qty after return");

        // UPT calcolato = quantità / ordini (file senza colonna UPT già pronta, es. "Qty Sales Merch After
        // Returns 2026" + "Orders Sales After Returns 2026", store Brian & Barry / Double B)
        var cOrd=hdrFind(headers,["orders","ordini"],{skip:["fcst","forecast"]});
        var uptFromQO=(cUpt<0&&cOrd>=0&&cQtySales>=0);

        var seasConsType="unknown";
        if(cSales>=0&&(cSY>=0||cSub>=0)) seasConsType="seas_main";     // fatturato + SY + subscription (+ UPT)
        else if((cUpt>=0||uptFromQO)&&cInvPct<0&&cAccVal<0&&cSasH<0) seasConsType="seas_upt"; // file dedicato UPT (Brian & Barry)
        else if(cInvPct>=0||cAccVal>=0)  seasConsType="seas_inv_acc";  // inventario % + accuracy (stesso file)
        else if(cSasH>=0)                seasConsType="seas_sas";       // SAS ore medie
        else if(cEsub>=0)                seasConsType="seas_inv_abs";   // esubero assoluto
        else if(cQtySales>=0)            seasConsType="seas_qty_dept";  // QTY dept stores

        if(seasConsType==="unknown"){
          // File SAS mensile (store id, % accettati, % entro 4h, valore SAS LC): non è un consuntivo
          // seasonal generico. Nel Mid-Season (da FW26) lo importo come mese singolo del SAS → Fatturato
          // (stessa logica del bottone dedicato); altrove rimando al riquadro giusto.
          var sasMC=_seasSasFindCols(headers);
          if(sasMC.sid>=0&&sasMC.acc>=0&&sasMC.vel>=0&&sasMC.valLc>=0){
            if(SEASON_PERIOD==="mid"&&seasSasMidActive()){
              var sasRr=_seasSasParseMonthlyFile(ev.target.result,"File \""+file.name+"\"");
              if(sasRr.error){alert(sasRr.error);return;}
              sasRr.name=file.name;sasRr.key=_seasSasMonthKey(sasRr,file.name);
              _seasSasApplyMid([sasRr]);
              return;
            }
            alert("Questo è un file SAS mensile (% accettati / % entro 4h / valore SAS), non un consuntivo seasonal.\nCaricalo dal riquadro «SAS → Fatturato» in Fonti Dati (disponibile in consuntivo, mid-season da FW26).");
            return;
          }
          alert("Formato file consuntivo seasonal non riconosciuto.\nColonne trovate: "+headers.filter(function(h){return h;}).slice(0,15).join(", "));
          return;
        }

        var imported=0, seasLabel="";

        for(var ri=hdrRow+1;ri<json0.length;ri++){
          var row=json0[ri]; if(!row) continue;
          var sid=row[cSid]; if(!sid) continue;
          sid=String(parseInt(sid)); if(sid==="NaN"||sid==="0") continue;
          // Ignora store con ID molto grande (canali digitali, Zalando, ecc.)
          if(parseInt(sid)>99999) continue;

          if(!D.cs[sid]) D.cs[sid]={sc:0,es:0,sy:0,nf:0,s4:0,iv:null,av:null,qc:0,cr:null,up:null};

          if(seasConsType==="seas_upt"){
            if(uptFromQO){var uq=parseNum(row[cQtySales]),uo=parseNum(row[cOrd]);if(!isNaN(uq)&&!isNaN(uo)&&uq>0&&uo>0)D.cs[sid].up=uq/uo;}
            else{var vu=parseRatio(row[cUpt]);if(!isNaN(vu)&&vu>0)D.cs[sid].up=vu;}
          } else if(seasConsType==="seas_main"){
            if(uptFromQO){var uq2=parseNum(row[cQtySales]),uo2=parseNum(row[cOrd]);if(!isNaN(uq2)&&!isNaN(uo2)&&uq2>0&&uo2>0)D.cs[sid].up=uq2/uo2;}
            if(cSales>=0){var v=parseNum(row[cSales]);if(!isNaN(v)&&v>0)D.cs[sid].sc=Math.round(v);}
            if(cSY>=0){var v=parseNum(row[cSY]);if(!isNaN(v)&&v>0)D.cs[sid].sy=v;}
            if(cSub>=0){var v=parseNum(row[cSub]);if(!isNaN(v)&&v>0)D.cs[sid].nf=v;}
            if(cUpt>=0){var vu2=parseRatio(row[cUpt]);if(!isNaN(vu2)&&vu2>0)D.cs[sid].up=vu2;}
            // QTY Dept Store: stesso file "seas_main" a volte porta anche questa colonna
            // (es. "Qty Sales Merch After Returns 2026") — non solo il formato dedicato
            // seas_qty_dept, altrimenti resta sempre a 0 anche quando il dato c'è.
            if(cQtySales>=0){var v=parseInt(row[cQtySales]);if(!isNaN(v)&&v>0)D.cs[sid].qc=v;}
            // CR: solo per intestazione riconosciuta — mai per posizione fissa (bug 25/08/2026:
            // il fallback "colonna H" prendeva Gross Sales in file senza una vera colonna CR,
            // es. CONSUNTIVO SS26.xlsx). Se non c'è una colonna CR nel file, resta assente:
            // meglio "dato mancante" che un numero sbagliato usato per lo sbarramento Mid-Season.
            if(cCR>=0&&row[cCR]!=null){var cv=parseRatio(row[cCR]);if(!isNaN(cv)&&cv>0)D.cs[sid].cr=cv;}
          } else if(seasConsType==="seas_inv_acc"){
            if(cInvPct>=0){var v=parseRatio(row[cInvPct]);if(!isNaN(v))D.cs[sid].iv=v;}
            if(cAccVal>=0){var v=parseRatio(row[cAccVal]);if(!isNaN(v)&&v>0)D.cs[sid].av=v;}
          } else if(seasConsType==="seas_sas"){
            if(cSasH>=0){
              var raw=row[cSasH];
              if(raw!==null&&raw!==undefined&&String(raw).trim()!=="-"){
                var v=parseRatio(raw);
                if(!isNaN(v)&&v>=0) D.cs[sid].s4=v;
              }
            }
          } else if(seasConsType==="seas_inv_abs"){
            if(cEsub>=0){var v=parseNum(row[cEsub]);if(!isNaN(v))D.cs[sid].es=Math.round(v);}
          } else if(seasConsType==="seas_qty_dept"){
            if(cQtySales>=0){var v=parseInt(row[cQtySales]);if(!isNaN(v)&&v>0)D.cs[sid].qc=v;}
          }
          imported++;
        }

        var seasLabels={"seas_main":"Fatturato + SY + Subscription Rate"+(cUpt>=0?" + UPT":""),"seas_upt":"UPT (Brian & Barry)"+(uptFromQO?" — calcolato Qty / Orders":""),"seas_inv_acc":"Inventario (% su COGS) + Accuracy","seas_sas":"SAS (ore medie)","seas_inv_abs":"Inventario/Esubero (valore assoluto)","seas_qty_dept":"QTY Dept Store"};
        alert(importDone("cons_seas_"+seasConsType,"Consuntivo seasonal ("+seasLabels[seasConsType]+")",(file&&file.name),"Consuntivo Seasonal: "+seasLabels[seasConsType]+"\n\nNegozi aggiornati in D.c: "+imported));
        rC();rSources();autoSave();
        return;
      }

      // ── MODALITÀ MENSILE: logica originale ──

      var type="unknown",bestSheet=null,bestJson=null,bestHeaders=null,bestDataStart=1;
      var fnLow=(file.name||"").toLowerCase();
      function findHP(hdrs){return function(){return hdrFind(hdrs,[].slice.call(arguments));}}

      var isDCC=fnLow.indexOf("dcc")>=0;
      var isArt=fnLow.indexOf("report_w4")>=0||fnLow.indexOf("report_1l")>=0||fnLow.indexOf("report_factory")>=0||fnLow.indexOf("articol")>=0||fnLow.indexOf("incentivo")>=0;

      for(var si=0;si<wb.SheetNames.length;si++){
        var sn=wb.SheetNames[si];
        var ws=wb.Sheets[sn];
        var json=XLSX.utils.sheet_to_json(ws,{header:1,raw:true});
        if(json.length<2)continue;

        var headerRow=-1,headers=[];
        for(var hr=0;hr<Math.min(6,json.length);hr++){
          var row=json[hr];if(!row||!Array.isArray(row))continue;
          var hdr=[];for(var hc=0;hc<row.length;hc++){hdr.push(String(row[hc]==null?"":row[hc]).toLowerCase().trim())}
          if(hdr.some(function(h){return h&&(h.indexOf("store")>=0||h.indexOf("etichette")>=0||h.indexOf("row label")>=0||h.indexOf("tot sales")>=0||h.indexOf("processed")>=0||h.indexOf("converted")>=0||h.indexOf("incentivo")>=0||h.indexOf("illness")>=0||h.indexOf("serial")>=0)})){
            headerRow=hr;headers=hdr;break;
          }
        }
        if(headerRow<0){headerRow=0;var r0=json[0]||[];headers=[];for(var hc=0;hc<r0.length;hc++){headers.push(String(r0[hc]==null?"":r0[hc]).toLowerCase().trim())}}
        if(headers.length<2)continue;
        var dStart=headerRow+1;
        var fH=findHP(headers);
        var cSid=fH("store id","store_id");
        var cEtich=fH("etichette di riga","row label");

        var cConv=fH("converted sales amt","converted amount","converted sales","converted bc value");
        if(cConv>=0&&(cSid>=0||cEtich>=0)){
          if(isDCC||type==="unknown"){type="dcc";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;if(isDCC)break;continue}
        }

        var cInc=fH("incentivo merce","riceve l'incentivo","riceve l\u2019incentivo","somma di riceve","incentivo da attribuire","somma di incentivo","da distribuire");
        if(cInc>=0&&(cSid>=0||cEtich>=0)){
          if(isArt||type==="unknown"){type="articoli";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;if(isArt)break;continue}
        }

        var cTotSales=fH("tot sales");
        if(cTotSales>=0&&cSid>=0&&type==="unknown"){type="bdg_results";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;continue}

        var cS4=fH("processed within 4","within 4h");
        // Formato QWRT (da luglio 2026): pct_accepted, pct_speed, store_sas_value_lc/eur
        var cSasQwrt=fH("pct_accepted","pct_speed","store_sas_value","recognised_pct");
        // Riserva SAS mese precedente: file di solo round-trip (Store ID + Riserva SAS LC/EUR),
        // esportato da "Esporta Riserva SAS Negozi" e re-importato qui il mese dopo.
        var cSasResCarry=fH("riserva sas");
        if((cS4>=0||cSasQwrt>=0||cSasResCarry>=0)&&cSid>=0&&type==="unknown"){type="sas_results";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;continue}

        var cIll=fH("illnesses","illness");var cInj=fH("injuries","injury");var cMat=fH("maternity","paternity");
        var cMatr=fH("serial no","matricola");if(cMatr<0)cMatr=headers.indexOf("a");
        if((cIll>=0||cInj>=0||cMat>=0)&&cMatr>=0&&type==="unknown"){type="malattie";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;continue}

        // Italia malattie v2: Matricola Zucchetti + Giorni assenza (formato Zucchetti ITA)
        var cMatrZuc=fH("matricola zucchetti","matr zucchetti","matr. zucchetti");
        var cGiorniAss=fH("giorni assenza","giorni ass");
        if(cMatrZuc>=0&&cGiorniAss>=0&&type==="unknown"){type="malattie_it_matr";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;continue}

        // Italia premi articoli incentivati: Matricola (con prefisso "A") + Importo INCENTIVO (individuale per dipendente)
        var cImportoIncent=fH("importo incentivo","importo inc");
        var cMatrArt=fH("matricola","matr");
        if(cImportoIncent>=0&&cMatrArt>=0&&type==="unknown"){type="articoli_incent";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;continue}

        // Articoli incentivati per categoria: una riga per negozio+categoria con flag 1/0
        // ("Codice","Store","Categoria","Incentivo (1 = sì, 0 = no)") → n. categorie incentivate per negozio (D.c[sid].ac)
        var cCatFl=fH("categoria","category");
        var cFlagFl=fH("incentivo (1","incentivo");
        var cCodFl=cSid>=0?cSid:fH("codice","cod");
        if(cCatFl>=0&&cFlagFl>=0&&cCodFl>=0&&cFlagFl!==cCodFl&&type==="unknown"){type="articoli_flag";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;continue}

        // Italia malattie v1: cognome + giorni di malattia (no matricola)
        var cGiorni=fH("giorni di malattia","giorni malattia","giorni");
        var cCogn=fH("cognome3","cognome");
        var cNomeIt=-1;if(cCogn>=0){for(var ci=0;ci<headers.length;ci++){if(ci!==cCogn&&headers[ci]&&(headers[ci].indexOf("nome")>=0)){cNomeIt=ci;break}}}
        if(cGiorni>=0&&cCogn>=0&&type==="unknown"){type="malattie_it";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart;continue}

        if(headers.some(function(h){return h&&h.indexOf("cloudfront-is-mobile")>=0})&&type==="unknown"){type="mobile_sales";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart}

        // USA personal sales: "employee id" + "employee last name" + "gross sales"
        var hasEmpId=headers.some(function(h){return h&&h.indexOf("employee id")>=0});
        var hasLastName=headers.some(function(h){return h&&h.indexOf("employee last name")>=0});
        var hasGrossSales2=headers.some(function(h){return h&&h.indexOf("gross sales")>=0});
        if(hasEmpId&&hasLastName&&hasGrossSales2&&type==="unknown"){type="usa_personal_sales";bestSheet=sn;bestJson=json;bestHeaders=headers;bestDataStart=dStart}
      }

      if(type==="unknown"||!bestJson){alert("Non riesco a riconoscere il tipo di file consuntivo.\nFogli: "+wb.SheetNames.join(", "));return}

      var json=bestJson,headers=bestHeaders,dataStart=bestDataStart;
      var fH=findHP(headers);
      var imported=0,report="";

      if(type==="dcc"){
        var cSid=fH("store id","store_id");var cEtich=fH("etichette di riga","row label");
        var cConv=fH("converted sales amt","converted amount","converted sales","converted bc value");
        var sidCol=cSid>=0?cSid:cEtich;
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          var sid=row[sidCol];if(!sid)continue;
          sid=String(parseInt(sid));if(sid==="NaN"||sid==="0")continue;
          if(!D.c[sid])D.c[sid]={sc:0,es:0,pd:0,cr:0,sy:0,nf:0,qc:0,s4:0,dv:0};
          D.c[sid].dv=Math.round(parseNum(row[cConv]));
          imported++;
        }
        report="DCC caricati: "+imported+" negozi (foglio: "+bestSheet+").";
      }

      else if(type==="articoli"){
        var cSid=fH("store id","store_id");var cEtich=fH("etichette di riga","row label");
        var cInc=fH("incentivo merce","riceve l'incentivo","riceve l\u2019incentivo","somma di riceve","incentivo da attribuire","somma di incentivo","da distribuire");
        var sidCol=cSid>=0?cSid:cEtich;
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          var sid=row[sidCol];if(!sid)continue;
          sid=String(parseInt(sid));if(sid==="NaN"||sid==="0")continue;
          var count=Math.round(parseNum(row[cInc]));
          if(!D.c[sid])D.c[sid]={sc:0,es:0,pd:0,cr:0,sy:0,nf:0,qc:0,s4:0,dv:0};
          D.c[sid].ac=(D.c[sid].ac||0)+count;
          imported++;
        }
        report="Articoli incentivati: "+imported+" negozi (foglio: "+bestSheet+").\nI conteggi si sommano se carichi pi\u00f9 file (1L + Factory).";
      }

      else if(type==="bdg_results"){
        var cSid=fH("store id","store_id");var cTotSales=fH("tot sales");
        var cFcst=fH("fcst gross","fcst_gross","forecast");var cEsubero=fH("esubero");
        var cDigital=fH("% digital","digital");var cCR=fH("cr 20","cr_20","cr ");
        var cSY=fH("sy gross","sy_gross","sy ");var cSub=fH("subscription","fidelity");
        var cQty=fH("qty sales","qty_sales","qty ");
        // Cambio reale del mese (opzionale): se il file ha anche il fatturato in EUR accanto a
        // quello in valuta locale, ricaviamo il cambio effettivo negozio per negozio invece di
        // usare quello statico/anagrafica (ENTE_CU o e.ex) — vedi applicazione a E più sotto.
        var cSalesEur=fH("gross sales eur","sales eur","tot sales eur","fatturato eur","gross_sales_eur");
        var withFx=0;
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;var sid=row[cSid];if(!sid)continue;
          sid=String(parseInt(sid));if(sid==="NaN")continue;
          if(!D.c[sid])D.c[sid]={sc:0,es:0,pd:0,cr:0,sy:0,nf:0,qc:0,s4:0,dv:0};
          var totSales=cTotSales>=0?parseNum(row[cTotSales]):0;
          var esubero=cEsubero>=0?parseNum(row[cEsubero]):0;
          D.c[sid].sc=Math.round(totSales-esubero);D.c[sid].es=Math.round(esubero);
          if(cDigital>=0){D.c[sid].pd=parseRatio(row[cDigital])}
          if(cCR>=0){D.c[sid].cr=parseRatio(row[cCR])}
          if(cSY>=0){D.c[sid].sy=parseNum(row[cSY])}
          if(cSub>=0){D.c[sid].nf=parseNum(row[cSub])}
          if(cQty>=0){D.c[sid].qc=Math.round(parseNum(row[cQty]))}
          if(cFcst>=0){var vf=parseNum(row[cFcst]);if(vf>0){if(!D.t[sid])D.t[sid]={to:0,sy:0,pr:0,cr:0,di:0,cs:0,qt:0,fc:"",fl:"",mo:""};D.t[sid].to=Math.round(vf)}}
          if(cSalesEur>=0&&totSales>0){
            var salesEur=parseNum(row[cSalesEur]);
            if(!isNaN(salesEur)&&salesEur>0){D.c[sid].fx=salesEur/totSales;withFx++;}
          }
          imported++;
        }
        // Applica il cambio derivato ai dipendenti del negozio (sovrascrive e.ex): da qui in poi
        // Premio EUR, lettere, export ecc. usano il cambio reale di questo mese invece di quello
        // statico. Se un negozio non ha il dato (colonna assente o fatturato LC a zero), e.ex
        // resta quello attuale (anagrafica/ENTE_CU) senza alcun avviso.
        // Guardrail: alcuni file (es. Danimarca) riportano la colonna EUR uguale a quella LC
        // (cambio≈1, non convertita) — su valute diverse da EUR questo è sempre un file senza
        // cambio, mai un cambio reale 1:1: in tal caso NON si sovrascrive e.ex, che resta quello
        // statico/anagrafica (vedi stessa logica in statistiche.html, RATE_FORCE_STATIC/guardrail).
        if(withFx>0){
          E.forEach(function(e){var fx=(D.c[String(e.si)]||{}).fx;if(fx&&!(e.cu&&e.cu!=="EUR"&&Math.abs(fx-1)<0.005))e.ex=Math.round(fx*100000)/100000;});
        }
        report="BDG caricati: "+imported+" negozi."+(withFx>0?(" Cambio reale derivato per "+withFx+" negozi."):"");
      }

      else if(type==="sas_results"){
        var cSid=fH("store id","store_id");
        // fHns: come fH ma ignora le colonne "recognised_*" — il valore riconosciuto/matrice lo
        // calcoliamo noi (sasMatrixPct/sasRecognizedValue), non lo importiamo dal file.
        function fHns(){return hdrFind(headers,[].slice.call(arguments),{skip:['recognised']});}
        var cSa=fHns("% sas accepted","sas accepted","% accepted","% accettati","accepted %","accepted","% accettazione","accettati %","% acceptance","pct_accepted","pct accepted");
        // NUOVA logica SAS (da luglio 2026): velocità %, valore SAS (LC/EUR), riserva riportata.
        // Richiede il simbolo "%" nell'header (fasi "processed within"/"gestiti"/"handled") per non
        // confondersi con la vecchia colonna "Processed within 4h" (conteggio, non percentuale, fino
        // a giugno 2026). "pct_speed"/"velocit(y)" sono nomi inequivocabilmente percentuali: nessun "%" richiesto.
        var cVel=-1;
        headers.forEach(function(hh,ci){if(!hh||hh.indexOf('recognised')>=0)return;
          var isUnambiguousPct=hh.indexOf('pct_speed')>=0||hh.indexOf('pct speed')>=0||hh.indexOf('velocit')>=0||hh.indexOf('velocity')>=0;
          var isPctPhraseWithSymbol=hh.indexOf('%')>=0&&(hh.indexOf('processed within')>=0||hh.indexOf('within 4h')>=0||hh.indexOf('gestiti entro')>=0||hh.indexOf('sas gestiti')>=0||hh.indexOf('handled')>=0);
          if(isUnambiguousPct||isPctPhraseWithSymbol)cVel=ci;
        });
        // Vecchio conteggio "SAS on target" (fino a giugno 2026): stesso testo ma senza "%"
        var cS4=fH("processed within 4","within 4h");if(cS4>=0&&cS4===cVel)cS4=-1;
        var cValE=fHns("valore eur","value eur","valore sas eur","sas value eur","valore euro","value_eur","sas_value_eur","store_sas_value_eur");
        var cValL=fHns("valore lc","value lc","valore sas lc","sas value lc","value_lc","sas_value_lc","store_sas_value_lc");
        var cValP=fHns("valore sas","sas value"); // senza suffisso → assunto LC
        var cValLc=cValL>=0?cValL:((cValP>=0&&cValP!==cValE)?cValP:-1);
        var cRes=fH("riserva sas","sas reserve","riserva carry","riserva");
        // Da luglio 2026: colonne retail year / retail month per filtrare per periodo
        var cRetYear=fH("retail year","retail_year");
        var cRetMonth=fH("retail month","retail_month");
        var withAcc=0,withVel=0,withVal=0,withRes=0;
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;var rawSid=row[cSid];if(rawSid==null||String(rawSid).trim()==="")continue;
          // Scarta righe non numeriche (es. riga di firma/report "28 lug 2026, 09:46" in fondo al file):
          // parseInt tronca al primo numero valido e creerebbe un negozio fantasma inesistente.
          if(!/^\d+$/.test(String(rawSid).trim()))continue;
          var sid=String(parseInt(rawSid));if(sid==="NaN")continue;
          // Filtra per anno/mese retail se le colonne sono presenti e valorizzate
          if(cRetYear>=0){var ry=parseInt(row[cRetYear]);if(!isNaN(ry)&&ry!==CFG_YEAR)continue;}
          if(cRetMonth>=0){var rm=parseInt(row[cRetMonth]);if(!isNaN(rm)&&rm!==CFG_MONTH)continue;}
          if(!D.c[sid])D.c[sid]={sc:0,es:0,pd:0,cr:0,sy:0,nf:0,qc:0,s4:0,dv:0};
          if(cS4>=0){var s4v=parseNum(row[cS4]);if(!isNaN(s4v))D.c[sid].s4=Math.round(s4v);}
          if(cSa>=0){
            var av=parseRatio(row[cSa]);
            if(!isNaN(av)){
              // Accept either 0..1 or 0..100
              if(av>1)av=av/100;
              if(av<0)av=0;if(av>1)av=1;
              D.c[sid].sa=av;withAcc++;
            }
          }
          if(cVel>=0){
            var vv=parseRatio(row[cVel]);
            if(!isNaN(vv)){if(vv>1)vv=vv/100;if(vv<0)vv=0;if(vv>1)vv=1;D.c[sid].vel=vv;withVel++;}
          }
          if(cValLc>=0){var sv=parseNum(row[cValLc]);if(!isNaN(sv)){D.c[sid].sasv=sv;withVal++;}}
          if(cValE>=0){var sve=parseNum(row[cValE]);if(!isNaN(sve))D.c[sid].sasv_eur=sve;}
          if(cRes>=0){var rv=parseNum(row[cRes]);if(!isNaN(rv)){D.c[sid].sasr=rv;withRes++;}}
          imported++;
        }
        report="SAS caricati: "+imported+" negozi"+(cSa>=0?(" · acc:"+withAcc):"")+(cVel>=0?(" · vel:"+withVel):"")+((cValLc>=0||cValE>=0)?(" · valore:"+withVal):"")+(cRes>=0?(" · riserva:"+withRes):"")+".";
      }

      else if(type==="malattie"){
        var cMatr=fH("serial no","matricola");if(cMatr<0)cMatr=headers.indexOf("a");
        var cIll=fH("illnesses","illness");var cInj=fH("injuries","injury");var cMat=fH("maternity","paternity");
        var matched=0,notFound=0;
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;var matr=row[cMatr];if(!matr)continue;
          matr=String(matr).trim().toUpperCase();
          // matr rimane invariata — usa la matricola originale dal file
          var days=0;
          if(cIll>=0)days+=parseNum(row[cIll]);if(cInj>=0)days+=parseNum(row[cInj]);if(cMat>=0)days+=parseNum(row[cMat]);
          days=Math.round(days);var found=false;
          for(var j=0;j<E.length;j++){if(E[j].m===matr){E[j].ml=days;found=true;break}}
          if(found)matched++;else notFound++;imported++;
        }
        if(typeof secSyncMl==="function")secSyncMl(); // secondi negozi SM: stessi giorni della riga principale
        report="Malattie: "+imported+" righe, "+matched+" abbinate, "+notFound+" non trovate.";
      }

      else if(type==="malattie_it_matr"){
        // Italia malattie v2: match by Matricola Zucchetti (7 cifre, senza "A")
        var cMatr=fH("matricola zucchetti","matr zucchetti","matr. zucchetti");
        var cGiorni=fH("giorni assenza","giorni ass","giorni");
        var matched=0,notFound=0,skipped=0;
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          // Abbinamento alla matricola dell'anagrafica (invariata): identica, oppure stesse cifre se univoco
          var rawMatr=String(row[cMatr]||"").trim();
          if(!rawMatr){skipped++;continue;}
          var matr=matrItResolve(rawMatr);
          var days=Math.round(parseNum(String(row[cGiorni]||"0")));
          var found=false;
          for(var j=0;j<E.length;j++){
            if(E[j].m===matr){E[j].ml=days;found=true;break;}
          }
          if(found)matched++;else notFound++;
          imported++;
        }
        report="Malattie Italia: "+imported+" righe elaborate · "+matched+" abbinate · "+(notFound>0?notFound+" non trovate":"tutte abbinate")+(skipped>0?" · "+skipped+" righe vuote ignorate":"")+".\n\nI giorni di assenza aggiornano il moltiplicatore malattia di ciascun dipendente.";
      }

      else if(type==="articoli_incent"){
        // Italia premi articoli incentivati: match per Matricola (strip "A" + pad 7 cifre), salva e.ra
        var cMatrI=fH("matricola","matr");
        var cImportoI=fH("importo incentivo","importo inc");
        var matched=0,notFound=0,skipped=0;
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          var rawMatr=String(row[cMatrI]||"").trim();
          if(!rawMatr){skipped++;continue;}
          var matr=matrItResolve(rawMatr);
          var importo=parseNum(String(row[cImportoI]||"0"));
          if(importo<=0){skipped++;continue;}
          var found=false;
          for(var j=0;j<E.length;j++){
            if(E[j].m===matr){E[j].ra=importo;found=true;break;}
          }
          if(found)matched++;else notFound++;
          imported++;
        }
        report="Premi articoli incentivati: "+imported+" righe · "+matched+" abbinate · "+(notFound>0?notFound+" non trovate":"tutte abbinate")+(skipped>0?" · "+skipped+" righe vuote/zero ignorate":"")+".\n\nImporto assegnato individualmente a ciascun dipendente (campo premio articoli).";
      }

      else if(type==="articoli_flag"){
        // Articoli incentivati per categoria: una riga per negozio+categoria, flag 1 = la categoria riceve l'incentivo.
        // Il premio e' "% BDG x n. categorie incentivate" (getVal "ra"), quindi qui si scrive solo il conteggio D.c[sid].ac.
        // Il conteggio SOSTITUISCE quello gia' presente (ricaricare lo stesso file non lo raddoppia); un negozio con tutte
        // le categorie a 0 va a 0. Chi ha un importo individuale (e.ra) lo mantiene: ha la precedenza.
        var cCodF=fH("store id","store_id");if(cCodF<0)cCodF=fH("codice","cod");
        var cCatF=fH("categoria","category"),cFlagF=fH("incentivo (1","incentivo");
        var perSt={},badCode=0,badFlag=0,dupCat=0,catSeen={};
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          var sidRaw=row[cCodF];if(sidRaw==null||String(sidRaw).trim()==="")continue;
          var sidF=parseInt(sidRaw,10);if(isNaN(sidF)||sidF<=0){badCode++;continue;}
          var catF=String(row[cCatF]==null?"":row[cCatF]).trim().toLowerCase();if(!catF)continue;
          var flS=String(row[cFlagF]==null?"":row[cFlagF]).trim().toLowerCase(),on;
          if(flS==="1"||flS==="si"||flS==="sì"||flS==="yes"||flS==="true")on=1;
          else if(flS==="0"||flS==="no"||flS==="false"||flS==="")on=0;
          else{badFlag++;continue;}
          var kF=String(sidF);
          if(!perSt[kF])perSt[kF]={cats:{}};
          if(perSt[kF].cats.hasOwnProperty(catF))dupCat++;
          perSt[kF].cats[catF]=Math.max(perSt[kF].cats[catF]||0,on);
          catSeen[catF]=1;
        }
        var nWith=0,nCat=0,fileSids=Object.keys(perSt);
        fileSids.forEach(function(k){
          var n=0;for(var c in perSt[k].cats)n+=perSt[k].cats[c];
          if(!D.c[k])D.c[k]={sc:0,es:0,pd:0,cr:0,sy:0,nf:0,qc:0,s4:0,dv:0};
          D.c[k].ac=n;if(n>0)nWith++;nCat+=n;imported++;
        });
        // Controlli sull'anagrafica caricata: negozi del file assenti, negozi senza riga nel file
        var empSids={};E.forEach(function(e){empSids[String(e.si)]=1;});
        var notInE=fileSids.filter(function(k){return !empSids[k];});
        var noRow=Object.keys(empSids).filter(function(k){return !perSt[k]&&!isNaN(parseInt(k,10))&&parseInt(k,10)<=6500;});
        var lst=function(a){return a.slice(0,10).join(", ")+(a.length>10?" … (+"+(a.length-10)+")":"");};
        report="Articoli incentivati (per categoria): "+imported+" negozi letti (foglio: "+bestSheet+") · categorie: "+Object.keys(catSeen).join(", ")+
          "\n"+nWith+" negozi con almeno una categoria incentivata · "+nCat+" categorie incentivate in totale · "+(imported-nWith)+" negozi a zero."+
          "\nIl premio per negozio = "+(PARAMS.artPct*100)+"% del BDG × n. categorie incentivate (il conteggio sostituisce quello precedente)."+
          (notInE.length&&E.length?"\nℹ "+notInE.length+" negozi del file non sono nell'anagrafica caricata (normale se il file contiene sia Italia sia Internazionale)":"")+
          (noRow.length&&E.length?"\n⚠ "+noRow.length+" negozi in anagrafica senza riga nel file (articoli = 0): "+lst(noRow):"")+
          (badFlag>0?"\n⚠ "+badFlag+" righe ignorate: valore incentivo non 1/0":"")+
          (badCode>0?"\n⚠ "+badCode+" righe ignorate: codice negozio non valido":"")+
          (dupCat>0?"\nℹ "+dupCat+" righe duplicate (stesso negozio e categoria): conta una sola volta, vale 1 se almeno una riga è 1":"");
      }

      else if(type==="malattie_it"){
        // Italia malattie v1: match by cognome+nome
        var cCogn=fH("cognome3","cognome");
        var cNome=-1;for(var ci=0;ci<headers.length;ci++){if(ci!==cCogn&&headers[ci]&&headers[ci].indexOf("nome")>=0){cNome=ci;break}}
        var cGiorni=fH("giorni di malattia","giorni malattia","giorni");
        var matched=0,notFound=0;
        // Build lookup: "COGNOME|NOME" -> employee index
        var nameLookup={};
        E.forEach(function(emp,idx){
          var key=(emp.c||"").toUpperCase().trim()+"|"+(emp.n||"").toUpperCase().trim();
          nameLookup[key]=idx;
        });
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          var cogn=String(row[cCogn]||"").toUpperCase().trim();
          var nome=cNome>=0?String(row[cNome]||"").toUpperCase().trim():"";
          if(!cogn)continue;
          var days=Math.round(parseNum(row[cGiorni]));
          if(days<=0)continue;
          var key=cogn+"|"+nome;
          var empIdx=nameLookup[key];
          if(empIdx!=null){E[empIdx].ml=days;matched++}
          else notFound++;
          imported++;
        }
        report="Malattie Italia: "+imported+" righe, "+matched+" abbinate, "+notFound+" non trovate.";
      }

      else if(type==="mobile_sales"){
        var currentStore=null,storeData={};
        for(var ri=1;ri<json.length;ri++){
          var row=json[ri];if(!row||!row[0])continue;var label=String(row[0]).trim();
          if(label.indexOf("CloudFront-Is-Mobile")>=0){if(currentStore)storeData[currentStore]=parseNum(row[1])}
          else if(label.indexOf("CloudFront")>=0||label.indexOf("Desktop")>=0){}
          else if(label.indexOf("Etichette")>=0||label.indexOf("Total")>=0||label.indexOf("(Tutto)")>=0||label==="orderDate"){}
          else{currentStore=label.toUpperCase()}
        }
        var storeNameToId={};
        E.forEach(function(e){var name=String(e.s||"").toUpperCase().replace(/^\d+\s*/,"");if(!storeNameToId[name])storeNameToId[name]=String(e.si)});
        for(var sname in storeData){var sid=storeNameToId[sname];if(sid){
          if(!D.c[sid])D.c[sid]={sc:0,es:0,pd:0,cr:0,sy:0,nf:0,qc:0,s4:0,dv:0};
          var sf=STORE_FLAGS[sid];if(sf&&sf.digType==="mobility"){D.c[sid].pd=storeData[sname];imported++}
        }}
        report="Mobile Sales: "+Object.keys(storeData).length+" negozi, "+imported+" applicati (Digital Mobilit\u00e0).";
      }

      else if(type==="usa_personal_sales"){
        // Trova colonne per posizione esatta nell'header (NON indexOf generico per evitare ambiguità)
        var cCogn2=-1,cNome2=-1,cSales2=-1,cEmpId2=-1;
        for(var ci2=0;ci2<headers.length;ci2++){
          var hh2=headers[ci2]||"";
          if(hh2==="employee last name"||hh2==="last name"||hh2==="cognome"||hh2==="surname") cCogn2=ci2;
          else if(hh2==="employee first name"||hh2==="first name"||hh2==="nome"||hh2==="given name") cNome2=ci2;
          else if(hh2.indexOf("gross sales")>=0) cSales2=ci2;
          else if(hh2==="employee id"||hh2==="employee_id"||hh2==="matricola") cEmpId2=ci2;
        }
        // Build lookup multiplo per matching robusto
        // 1. COGNOME|NOME (exact match)
        // 2. COGNOME_NORM (solo cognome normalizzato — fallback)
        // v9.111: 0. Employee ID = matricola in anagrafica (se coincide); il fallback sul solo
        // cognome vale SOLO se il cognome e` unico nel negozio della riga (o, senza colonna
        // negozio, tra i dipendenti USA). Prima: primo dipendente con quel cognome, quindi due
        // omonimi di cognome potevano scambiarsi le vendite.
        var cStore2=hdrFind(headers,["store id","store_id","store","location"]);
        var usaLookupExact={},usaLookupCogn={},usaById={};
        E.forEach(function(emp){
          if(emp.cu!=="USD")return;
          var c=(emp.c||"").toUpperCase().trim();
          var n=(emp.n||"").toUpperCase().trim();
          var cNorm=c.replace(/[\s'\-]/g,"");
          usaLookupExact[c+"|"+n]=emp.m;      // exact cognome+nome
          if(!usaLookupExact[n+"|"+c])usaLookupExact[n+"|"+c]=emp.m; // anagrafica con nome/cognome invertiti
          (usaLookupCogn[cNorm]=usaLookupCogn[cNorm]||[]).push(emp); // tutti i dipendenti con quel cognome
          usaById[String(emp.m).trim()]=emp.m;
        });
        var matched=0,notFound=0,skippedRows=0,ambiguous=0,summed=0,psSeen={};
        var notFoundList=[],ambiguousList=[],fuzzyList=[];
        var usaEmps=E.filter(function(emp){return emp.cu==="USD";});
        if(!D.usa)D.usa={};
        for(var ri=dataStart;ri<json.length;ri++){
          var row=json[ri];if(!row)continue;
          // Salta righe totale (Employee ID = "-" o vuoto)
          var empIdRaw=row[cEmpId2];
          if(cEmpId2>=0&&(!empIdRaw||String(empIdRaw).trim()==="-"||String(empIdRaw).trim()==="")){skippedRows++;continue;}
          var cogn=cCogn2>=0?String(row[cCogn2]||"").toUpperCase().trim():"";
          var nome=cNome2>=0?String(row[cNome2]||"").toUpperCase().trim():"";
          // parseNum: "1,234.56" e "$1,234" letti correttamente (prima parseFloat -> 1)
          var salesVal=cSales2>=0?parseNum(row[cSales2]):0;
          if(!cogn){skippedRows++;continue;}
          // Match: 0) Employee ID  1) cognome+nome esatto  2) solo cognome, se unico nel negozio
          var matr=cEmpId2>=0?usaById[String(row[cEmpId2]==null?"":row[cEmpId2]).trim()]:null;
          if(!matr)matr=usaLookupExact[cogn+"|"+nome];
          if(!matr){
            var cands=usaLookupCogn[cogn.replace(/[\s'\-]/g,"")]||[];
            var rowSid=cStore2>=0?parseInt(row[cStore2]):NaN;
            if(!isNaN(rowSid))cands=cands.filter(function(emp){return Number(emp.si)===rowSid;});
            if(cands.length===1)matr=cands[0].m;
            else if(cands.length>1){ambiguous++;if(ambiguousList.length<10)ambiguousList.push(cogn+(nome?" "+nome:"")+" ("+cands.length+" con lo stesso cognome"+(isNaN(rowSid)?"":" nel negozio "+rowSid)+")");continue;}
          }
          // 3) nome + cognome uniti: cognome spostato/spezzato tra le colonne o troncato (es. file «SMITH» /
          //    «ALISON CHRISTOVIC» contro anagrafica «Christovich-Smith» / «Alison»). Vale solo se un unico dipendente combacia.
          // 2b) nomi confermati a mano (USA_NAME_ALIASES): soprannome / refuso tra file vendite e anagrafica
          if(!matr){
            var aliasTo=USA_NAME_ALIASES[_usaNameKey(cogn,nome)];
            if(aliasTo){
              var al=usaEmps.filter(function(emp){return _usaNameKey(emp.c,emp.n)===aliasTo;});
              if(al.length===1){matr=al[0].m;fuzzyList.push(cogn+" "+nome+" → "+al[0].c+" "+al[0].n+" (nome confermato)");}
            }
          }
          if(!matr){
            var rowTok=_usaNameTokens(cogn,nome),fz=[];
            usaEmps.forEach(function(emp){if(_usaTokensMatch(rowTok,_usaNameTokens(emp.c,emp.n)))fz.push(emp);});
            if(fz.length===1){matr=fz[0].m;fuzzyList.push(cogn+" "+nome+" → "+fz[0].c+" "+fz[0].n);}
          }
          if(matr){
            if(!D.usa[matr])D.usa[matr]={cm:0,ps:0,st:0,sb:0,tp:0};
            // Lo stesso dipendente può avere più righe (es. New York + Florida): le vendite si SOMMANO.
            // Prima l'ultima riga sovrascriveva le altre (Bartow: 37.517 a New York, -319 in Florida -> restava -319).
            if(psSeen[matr]){D.usa[matr].ps=Math.round((D.usa[matr].ps+salesVal)*100)/100;summed++;}
            else{D.usa[matr].ps=Math.round(salesVal*100)/100;psSeen[matr]=1;matched++;}
          } else {
            notFound++;
            if(notFoundList.length<10)notFoundList.push(cogn+(nome?" "+nome:""));
          }
          imported++;
        }
        var notFoundMsg=notFound>0?("\n\u26a0 "+notFound+" righe non abbinate (cognome non trovato in anagrafica):\n  "+notFoundList.join(", ")+(notFound>10?" ...":"")):"";
        if(fuzzyList.length)notFoundMsg+="\nℹ "+fuzzyList.length+" righe abbinate unendo nome e cognome (controlla):\n  "+fuzzyList.join(", ");
        if(ambiguous>0)notFoundMsg+="\n\u26a0 "+ambiguous+" righe NON abbinate perch\u00e9 ambigue (nome diverso dall'anagrafica e cognome non unico): inserisci a mano le vendite di\n  "+ambiguousList.join(", ")+(ambiguous>10?" ...":"");
        report="\u2705 Vendite Personali USA: "+matched+" dipendenti aggiornati su "+(matched+summed+notFound)+" righe."+(summed>0?"\n"+summed+" righe di dipendenti presenti pi\u00f9 volte (es. due negozi) sommate alle precedenti.":"")+notFoundMsg+(skippedRows>0?"\n("+skippedRows+" righe totale/vuote ignorate)":"");
      }

      alert(importDone("cons_"+type,"Consuntivo ("+type+")",(file&&file.name),report));
      LOAD_RESULTS._lastCons=type;
      rC();rSources();autoSave();

    }catch(ex){alert("Errore lettura consuntivo: "+ex.message)}
  },50)};
  reader.readAsArrayBuffer(file);
}


// Carica esubero mese precedente per negozi USA dallo stesso formato BDG Results
function loadUSAPrevResults(file){
  if(!file)return;
  var reader=new FileReader();
  reader.onload=function(ev){setTimeout(function(){try{
    var data=new Uint8Array(ev.target.result);
    var wb=XLSX.read(data,{type:"array",raw:true});
    var updated=0,skipped=0;
    for(var si=0;si<wb.SheetNames.length;si++){
      var sn=wb.SheetNames[si];
      var ws=wb.Sheets[sn];
      var json=XLSX.utils.sheet_to_json(ws,{header:1,raw:true});
      if(json.length<2)continue;
      // Trova header row
      var headerRow=-1,headers=[];
      for(var hr=0;hr<Math.min(6,json.length);hr++){
        var r=json[hr];if(!r||!Array.isArray(r))continue;
        var hdr=[];for(var hc=0;hc<r.length;hc++){hdr.push(String(r[hc]==null?"":r[hc]).toLowerCase().trim())}
        if(hdr.some(function(h){return h&&h.indexOf("store")>=0})){headerRow=hr;headers=hdr;break;}
      }
      if(headerRow<0)continue;
      function fH2(){return hdrFind(headers,[].slice.call(arguments));}
      var cSid=fH2("store id","store_id");var cTotSales=fH2("tot sales");var cEsubero=fH2("esubero");
      if(cSid<0||cTotSales<0)continue;
      for(var ri=headerRow+1;ri<json.length;ri++){
        var row=json[ri];if(!row)continue;
        var sid=row[cSid];if(!sid)continue;
        sid=String(parseInt(sid));if(sid==="NaN")continue;
        // Solo negozi USA
        if(USA_STORES.indexOf(Number(sid))<0){skipped++;continue;}
        var totSales=parseNum(row[cTotSales]);
        var esub=cEsubero>=0?parseNum(row[cEsubero]):0;
        var es=Math.round(esub);
        if(!D.c[sid])D.c[sid]={sc:0,es:0,pd:0,cr:0,sy:0,nf:0,qc:0,s4:0,dv:0};
        D.c[sid].esP=es;
        updated++;
      }
      break; // primo foglio con store trovato è sufficiente
    }
    autoSave();rC();rSources();
    alert(importDone("usa_prev","Esubero precedente USA",(file&&file.name),'Esubero precedente USA: '+updated+' negozi aggiornati'+(skipped>0?' ('+skipped+' negozi non-USA ignorati)':'')+'.'));
  }catch(ex){alert('Errore lettura esubero precedente USA:\n'+ex.message);}},50);};
  reader.readAsArrayBuffer(file);
}

