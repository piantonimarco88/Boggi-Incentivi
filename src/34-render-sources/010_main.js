function rSources(){try{
  if(PRIZE_MODE==="fcvm"){document.getElementById("p4").innerHTML=(typeof importChecksBoxHtml==="function"?importChecksBoxHtml():"")+rSourcesFcvm();if(typeof stepBarSoon==="function")stepBarSoon();return;}
  var isP=MODE==="preventivo",sh="";
  var isSeasonal=PRIZE_MODE==="seasonal";

  // === DATA LOADER ===
  sh+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83d\udce5 Carica Dati da File Excel</div>';
  sh+='<div style="font-size:10px;color:#8a8680;margin-bottom:10px">';
  if(isSeasonal){
    if(isP)sh+='Modalit\u00e0 <b>SEASONAL BONUS — PREVENTIVO</b>: carica i file con i <b>dati base semestrali</b> — anagrafica, cambi valuta, target fatturato, SY, Privilege, Accuracy.';
    else sh+='Modalit\u00e0 <b>SEASONAL BONUS — CONSUNTIVO</b>: carica i file con i <b>risultati semestrali</b>: consuntivo fatturato, SY, Privilege, Accuracy, risultato inventariale, SAS.';
  } else {
    if(isP)sh+='Modalit\u00e0 <b>MENSILE — PREVENTIVO</b>: carica il file con i <b>target e dati base</b> (anagrafica, budget, cambi, target digitale/SY/CR/Privilege/QTY, fatturato).';
    else sh+='Modalit\u00e0 <b>MENSILE — CONSUNTIVO</b>: i dati P+C sono gi\u00e0 caricati. Carica il file con i dati <b>solo consuntivo</b>: SAS, DCC'+(PARAMS.artEnabled?', articoli incentivati':'')+', malattie, esubero, visual in store, fatturato personale USA.';
  }
  sh+='</div>';
  sh+='<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">';
  sh+='<label class="exp-btn btn-green" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px">&#128101; Carica Anagrafica Excel<input type="file" accept=".xlsx,.xlsm,.xls" id="loadAnagrafica" style="display:none"></label>';
  if(typeof secondiActive==="function"&&secondiActive())sh+='<label class="exp-btn btn-blue" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px" title="Facoltativo. File condiviso di HR con i secondi/terzi negozi degli SM che Workday non mostra (M:\\Boggi\\Dashboard\\16_HR\\Secondi_Negozi_SM.xlsx). Ogni riga \u00e8 SOLO BDG (solo premio BDG del negozio) oppure NEGOZIO INDIPENDENTE (logiche classiche). Si aggiunge all\'anagrafica senza sostituirla">&#128101; Anagrafica doppi SM<input type="file" accept=".xlsx,.xlsm,.xls" id="loadAnagSecondi" data-picker-id="boggi-hr-secondi" style="display:none"></label>';
  sh+=manEmpButtonHtml();
  if(REGION==="international"&&PRIZE_MODE==="mensile")sh+='<label class="exp-btn btn-amber" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px">&#127482;&#127480; Carica Anagrafica USA Excel<input type="file" accept=".xlsx,.xlsm,.xls" id="loadAnagraficaUSA" style="display:none"></label>';
  if(REGION==="international"&&(PRIZE_MODE==="mensile"||PRIZE_MODE==="seasonal"))sh+='<label class="exp-btn btn-blue" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px" title="Stessa anagrafica FC+VM — estrae solo il mapping Store→FC per popolare le email FC dei dipendenti">&#128101; Mapping FC (xlsx)<input type="file" accept=".xlsx,.xlsm,.xls" id="loadFcMapping" style="display:none"></label>';
  sh+='<label class="exp-btn primary" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px">&#128194; Carica Excel Target<input type="file" accept=".xlsx,.xlsm,.xls,.csv" id="loadTarget" style="display:none"></label>';
  sh+='<label class="exp-btn btn-purple" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px">&#128202; Carica Excel Results<input type="file" accept=".xlsx,.xlsm,.xls,.csv" id="loadCons" style="display:none"></label>';
  // SAS (seasonal consuntivo): due caricamenti distinti, nella stessa riga degli altri bottoni
  var sasTurnOn=isSeasonal&&!isP&&(SEASON_PERIOD==="mid"?seasSasMidActive():seasSasPeriodActive());
  if(isSeasonal&&!isP){
    var _sb='cursor:pointer;display:inline-flex;align-items:center;gap:4px';
    sh+='<label class="exp-btn btn-blue" style="'+_sb+'" title="Ore medie di gestione SAS per negozio (colonna “ore medie” / “avg hours”). Serve solo al KPI SAS (raggiunto se le ore sono sotto il target): non aggiunge nulla al fatturato">&#9201; SAS Risultati KPI<input type="file" accept=".xlsx,.xlsm,.xls,.csv" onchange="loadSeasonalSasKpiExcel(this)" style="display:none"></label>';
    if(sasTurnOn){
      if(SEASON_PERIOD==="mid"){
        sh+='<label class="exp-btn btn-amber" style="'+_sb+'" title="File SAS mensili dei premi mensili (store id, % accettati, % gestiti entro 4h, valore SAS LC), anche più file insieme: il mese si legge dal file, ricaricare lo stesso mese lo sostituisce. Matrice di riconoscimento per mese, somma al fatturato dello sbarramento senza cap né riserva. Solo SM/VSM nei negozi con KPI SAS attivo">&#128176; Carica valore SAS mesi singoli<input type="file" multiple accept=".xlsx,.xlsm,.xls,.csv" onchange="loadSeasonalSasMidExcel(this)" style="display:none"></label>';
      } else if(seasSasFullFileActive()){
        sh+='<label class="exp-btn btn-amber" style="'+_sb+'" title="File con il valore SAS già calcolato dal tool esterno per l\'intero periodo: si somma al fatturato verso il target senza cap né riserva. Solo SM/VSM nei negozi con KPI SAS attivo">&#128176; Carica valore SAS Stagione<input type="file" accept=".xlsx,.xlsm,.xls,.csv" onchange="loadSeasonalSasFullExcel(this)" style="display:none"></label>';
      } else {
        sh+='<label class="exp-btn btn-amber" style="'+_sb+'" title="File SAS mensile di luglio (store id, % accettati, % gestiti entro 4h, valore SAS): matrice di riconoscimento, somma al fatturato senza cap né riserva">&#128176; Carica valore SAS Luglio<input type="file" accept=".xlsx,.xlsm,.xls,.csv" onchange="loadSeasonalSasJulExcel(this)" style="display:none"></label>';
        sh+='<label class="exp-btn btn-amber" style="'+_sb+'" title="File SAS mensile di agosto (store id, % accettati, % gestiti entro 4h, valore SAS): matrice di riconoscimento, somma al fatturato senza cap né riserva">&#128176; Carica valore SAS Agosto<input type="file" accept=".xlsx,.xlsm,.xls,.csv" onchange="loadSeasonalSasAugExcel(this)" style="display:none"></label>';
      }
    }
  }
  if(REGION==="international"&&!isP&&sasNewActive())sh+='<label class="exp-btn btn-amber" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px" title="Stesso formato BDG Results del mese precedente — estrae solo esubero per negozi USA">&#127482;&#127480; Esubero Prec. USA<input type="file" accept=".xlsx,.xlsm,.xls,.csv" onchange="loadUSAPrevResults(this.files[0]);this.value=\'\';" style="display:none"></label>';
  if(PRIZE_MODE==="mensile"&&!isP&&typeof demoltActive==="function"&&demoltActive())sh+='<label class="exp-btn" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px;border-color:#d4a94e;color:#a07d2c" title="Store Id, Working days, Sended/Completed tasks, Accuracy — riduce il premio negozio (SM/VSM) in base al Coefficiente Inventari">&#128203; Inventari + Accuracy<input type="file" accept=".xlsx,.xlsm,.xls" onchange="loadDemoltInventario(this.files[0]);this.value=\'\';" style="display:none"></label>';
  sh+='<button class="exp-btn btn-green" onclick="runValidationsAndReport(\'Verifica dati caricati\')" title="Esegue controlli di coerenza su anagrafica e configurazione: matricole duplicate, currency mancanti, store sconosciuti, ruoli non validi, ecc.">&#128269; Verifica Dati</button>';
  sh+='<button class="exp-btn btn-red" onclick="resetAllData()">&#128465; Reset Dati</button>';
  sh+='</div>';
  sh+='<div style="font-size:9px;color:#a09a92;margin-top:6px">Anagrafica: carica il file con matricola, cognome, nome, negozio, ruolo, stipendio. Auto-scan: cerca i dati necessari in tutti i fogli.<br>🇺🇸 Anagrafica USA: formato Estrazione_Piantoni — col. A=StoreID, B=Store, C=Nome, D=Cognome, E=Job, G=Commission%, I=Tipo negozio. Righe con 0% escluse automaticamente. Colonna "Email" (se presente, rilevata per header) popola la mail diretta del dipendente per il tab Distribuzione.</div>';
  if(isSeasonal&&!isP){
    var sasKpiCount=Object.keys(D.cs||{}).filter(function(k){return (D.cs[k].s4||0)>0;}).length;
    sh+='<div style="font-size:10px;margin-top:8px;display:flex;gap:14px;flex-wrap:wrap;align-items:center">';
    sh+='<span style="font-weight:600;color:'+(sasKpiCount>0?'#2d7a3a':'#a09a92')+'">&#9201; SAS KPI: '+(sasKpiCount>0?'✅ '+sasKpiCount+' negozi con ore SAS':'nessun dato')+'</span>';
    if(sasTurnOn){
      var sasSeasCount=Object.keys(D.cs||{}).filter(function(k){return seasSasHasData(D.cs[k]);}).length;
      sh+='<span style="font-weight:600;color:'+(sasSeasCount>0?'#2d7a3a':'#a09a92')+'">&#128176; SAS → Fatturato: '+(sasSeasCount>0?'✅ '+sasSeasCount+' negozi con valore SAS':'nessun dato')+'</span>';
      if(SEASON_PERIOD==="mid"){
        var midSum=seasSasMidSummary();
        midSum.forEach(function(ms){
          sh+='<span style="font-weight:600;color:#2d7a3a">✅ '+esc(seasSasMidKeyLabel(ms.key))+' · '+ms.n+' neg.</span>';
        });
        if(midSum.length>3)sh+='<span style="font-weight:700;color:#cf5b5b">⚠ '+midSum.length+' mesi caricati (il mid-season ne ha 3)</span>';
        if(midSum.length)sh+='<button class="exp-btn btn-red" style="font-size:10px;padding:3px 10px" onclick="clearSeasonalSasMid()">Azzera mesi SAS</button>';
      }
    }
    sh+='</div>';
  }
  sh+=manEmpListHtml();
  if(typeof secondiListHtml==="function")sh+=secondiListHtml();
  sh+='<div id="scanResults"></div></div>';

  // Shared checks used in both seasonal and mensile blocks
  var hasNonEUR=E.some(function(e){return e.cu&&e.cu!=="EUR"});
  // cambiOk: true se nessun non-EUR, oppure almeno un non-EUR ha ex != 1
  // USD dipendenti hanno ex=0.9 → check passa automaticamente anche senza file cambi esterni
  var cambiOk=!hasNonEUR||E.filter(function(e){return e.cu!=="EUR"}).some(function(e){return e.ex&&e.ex!==1});
  var isIT=REGION==="italia";
  var checks=[];

  var isMid=isSeasonal&&SEASON_PERIOD==="mid";
  if(isSeasonal){
    // Intestazione descrittiva
    sh+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\u2705 Completezza \u2014 '+(isMid?"MID-SEASON":"SEASONAL BONUS")+' — '+(isP?"PREVENTIVO":"CONSUNTIVO")+"</div>";
    var stKeys=Object.keys(SEAS_TARGETS||{});
    var hasSeaTo=stKeys.some(function(k){return(SEAS_TARGETS[k].to||0)>0});
    var hasSeaSY=stKeys.some(function(k){return SEAS_TARGETS[k].sy!=null&&SEAS_TARGETS[k].sy>0});
    var hasSeaPr=stKeys.some(function(k){return SEAS_TARGETS[k].pr!=null&&SEAS_TARGETS[k].pr>0});
    var hasSeaCR=stKeys.some(function(k){return SEAS_TARGETS[k].cr!=null&&SEAS_TARGETS[k].cr>0});
    var hasDeptInt=REGION==="international"&&E.some(function(e){return isD(e.si)});
    var hasSeaQt=!hasDeptInt||stKeys.some(function(k){return(SEAS_TARGETS[k].qt||0)>0});
    // Brian & Barry (Italia, da FW26): KPI UPT — target/consuntivo richiesti solo se ci sono SM/VSM B&B
    var hasBBSeas=seasKpiHasBB();
    var bbSids=hasBBSeas?E.filter(function(e){return isSMVSM(e)&&isBBSeasEmp(e);}).map(function(e){return String(e.si);}):[];
    var hasSeaUpt=!hasBBSeas||bbSids.some(function(s){return SEAS_TARGETS[s]&&(SEAS_TARGETS[s].up||0)>0;});

    if(isMid){
      // Mid-season: richiede fatturato + CR (sbarramento), SY, sub. — NO inventario
      checks=[
        {l:"Anagrafica",ok:E.length>0,v:E.length+" dip."},
        {l:"Cambi Valuta",ok:cambiOk,v:cambiOk?"OK":"Da caricare"},
        {l:"Target Fatturato",ok:hasSeaTo,v:hasSeaTo?stKeys.length+" neg.":"Da caricare"},
        {l:"Target CR (sbarramento)",ok:hasSeaCR,v:hasSeaCR?"OK":"⚠ Richiesto per sbarramento"},
        {l:"Target SY",ok:hasSeaSY,v:hasSeaSY?"OK":"Da caricare"},
        {l:"Target Subscription Rate",ok:hasSeaPr,v:hasSeaPr?"OK":"Da caricare"}
      ];
      if(hasBBSeas)checks.push({l:"Target UPT (Brian & Barry)",ok:hasSeaUpt,v:hasSeaUpt?"OK":"Da caricare"});
      if(!isP){
        var cKeys=Object.keys(D.cs||{});
        var hasSC=cKeys.some(function(k){return(D.cs[k].sc||0)>0});
        var hasSY=cKeys.some(function(k){return(D.cs[k].sy||0)>0});
        var hasNF=cKeys.some(function(k){return(D.cs[k].nf||0)>0});
        var hasCR=cKeys.some(function(k){return D.cs[k].cr!=null&&D.cs[k].cr>0});
        var hasSAS=cKeys.some(function(k){return(D.cs[k].s4||0)>0});
        var hasAV=cKeys.some(function(k){return D.cs[k].av!=null&&D.cs[k].av>0});
        checks.push({l:"Consuntivo Fatturato",ok:hasSC,v:hasSC?cKeys.length+" neg.":"Da caricare"});
        checks.push({l:"Consuntivo CR (sbarramento)",ok:hasCR,v:hasCR?"OK":"⚠ Richiesto per sbarramento"});
        checks.push({l:"Consuntivo SY",ok:hasSY,v:hasSY?"OK":"Da caricare"});
        checks.push({l:"Consuntivo Subscription Rate",ok:hasNF,v:hasNF?"OK":"Da caricare"});
        checks.push({l:"SAS risultati KPI (ore)",ok:hasSAS,v:hasSAS?"OK":"Da caricare"});
        if(seasSasMidActive()){
          var hasMidSasTurn=cKeys.some(function(k){return seasSasHasData(D.cs[k]);});
          checks.push({l:"SAS → Fatturato",ok:hasMidSasTurn,v:hasMidSasTurn?"OK":"Da caricare (se nessun negozio gestisce SAS, opzionale)"});
        }
        // Accuracy nel mid-season ha peso 0% di default (non è un parametro del premio): il controllo compare
        // solo se almeno un SM/VSM (non Dept) ha il KPI davvero attivo, cioè peso > 0 nel suo set KPI
        // (Configurazione) e negozio senza flag "No Accuracy".
        var accWeighted=E.some(function(e){return isSMVSM(e)&&!isD(e.si)&&seasKpiActive("acc",e)&&(seasKpiDef("acc",e).weight||0)>0;});
        if(accWeighted)checks.push({l:"Consuntivo Accuracy",ok:hasAV,v:hasAV?"OK":"Da caricare"});
        if(hasBBSeas){var hasUP0=bbSids.some(function(s){return D.cs[s]&&(D.cs[s].up||0)>0;});checks.push({l:"Consuntivo UPT (Brian & Barry)",ok:hasUP0,v:hasUP0?"OK":"Da caricare"});}
        // Inventario NON richiesto in mid-season
        checks.push({l:"Inventario",ok:true,v:"Non richiesto (mid-season)"});
      }
    } else {
      // Totale seasonal: logica originale
      checks=[
        {l:"Anagrafica",ok:E.length>0,v:E.length+" dip."},
        {l:"Cambi Valuta",ok:cambiOk,v:cambiOk?"OK":"Da caricare"},
        {l:"Target Fatturato",ok:hasSeaTo,v:hasSeaTo?stKeys.length+" neg.":"Da caricare"},
        {l:"Target SY",ok:hasSeaSY,v:hasSeaSY?"OK":"Da caricare"},
        {l:"Target Privilege",ok:hasSeaPr,v:hasSeaPr?"OK":"Da caricare"}
      ];
      if(hasBBSeas)checks.push({l:"Target UPT (Brian & Barry)",ok:hasSeaUpt,v:hasSeaUpt?"OK":"Da caricare"});
      if(hasDeptInt) checks.push({l:"Target QTY Dept",ok:hasSeaQt,v:hasSeaQt?stKeys.filter(function(k){return(SEAS_TARGETS[k].qt||0)>0}).length+" neg.":"Da caricare"});
      if(!isP){
        var cKeys=Object.keys(D.cs||{});
        var hasCons=cKeys.length>0;
        var hasSC=hasCons&&cKeys.some(function(k){return(D.cs[k].sc||0)>0});
        var hasSY=hasCons&&cKeys.some(function(k){return(D.cs[k].sy||0)>0});
        var hasNF=hasCons&&cKeys.some(function(k){return(D.cs[k].nf||0)>0});
        var hasAV=hasCons&&cKeys.some(function(k){return D.cs[k].av!=null&&D.cs[k].av>0});
        var hasIV=hasCons&&cKeys.some(function(k){return D.cs[k].iv!=null});
        var hasES=hasCons&&cKeys.some(function(k){return(D.cs[k].es||0)>0});
        var hasSAS=hasCons&&cKeys.some(function(k){return(D.cs[k].s4||0)>0});
        var hasQC=!hasDeptInt||cKeys.some(function(k){return(D.cs[k].qc||0)>0});
        checks.push({l:"Consuntivo Fatturato",ok:hasSC,v:hasSC?cKeys.length+" neg.":"Da caricare"});
        checks.push({l:"Consuntivo SY",ok:hasSY,v:hasSY?"OK":"Da caricare"});
        checks.push({l:"Consuntivo Privilege",ok:hasNF,v:hasNF?"OK":"Da caricare"});
        if(hasBBSeas){var hasUP=bbSids.some(function(s){return D.cs[s]&&(D.cs[s].up||0)>0;});checks.push({l:"Consuntivo UPT (Brian & Barry)",ok:hasUP,v:hasUP?"OK":"Da caricare"});}
        checks.push({l:"Consuntivo Accuracy",ok:hasAV,v:hasAV?"OK":"Da caricare"});
        checks.push({l:"Risultato Inventariale",ok:hasIV||hasES,v:(hasIV||hasES)?"OK":"Da caricare"});
        checks.push({l:"SAS risultati KPI (ore)",ok:hasSAS,v:hasSAS?"OK":"Da caricare"});
        var hasSeasSasTurn=hasCons&&cKeys.some(function(k){return seasSasHasData(D.cs[k]);});
        checks.push({l:"SAS → Fatturato",ok:hasSeasSasTurn,v:hasSeasSasTurn?"OK":"Da caricare (se nessun negozio gestisce SAS, opzionale)"});
        if(hasDeptInt) checks.push({l:"Consuntivo QTY Dept",ok:hasQC,v:hasQC?cKeys.filter(function(k){return(D.cs[k].qc||0)>0}).length+" neg.":"Da caricare"});
      }
    }
  } else {
    // Completeness - Premi mensili
    sh+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\u2705 Completezza \u2014 MENSILE — '+(isP?"PREVENTIVO":"CONSUNTIVO")+"</div>";
    // Premi mensili
    var tradOk=Object.keys(D.tr||{}).length>0;
    checks=[
      {l:"Anagrafica",ok:E.length>0,v:E.length+" dip."},
      {l:"Target Fatturato",ok:Object.keys(D.t||{}).length>0,v:Object.keys(D.t||{}).length+" neg."},
      {l:"Cambi Valuta",ok:cambiOk,v:cambiOk?"OK":"Da caricare"},
      {l:"Traduzioni",ok:tradOk,v:tradOk?(Object.keys(D.tr).length+" lingue"):"Da caricare"},
      {l:"Target SY",ok:Object.keys(D.t||{}).some(function(k){return(D.t[k].sy||0)>0}),v:"OK"},
      {l:"Target CR",ok:Object.keys(D.t||{}).some(function(k){return(D.t[k].cr||0)>0}),v:"OK"},
      {l:"Target Privilege",ok:Object.keys(D.t||{}).some(function(k){return(D.t[k].pr||0)>0}),v:"OK"},
      {l:"SY LY Last Year",ok:Object.keys(MONTHLY_SYLY).length>0,v:Object.keys(MONTHLY_SYLY).length>0?(Object.keys(MONTHLY_SYLY).length+" store"):"Da caricare"}
    ];
    // Da gen. 2027 (nuova logica mensile): il target SY non serve piu' al premio (resta SY risultato + SY LY per il paracadute);
    // il target Privilege diventa il target Subscription Rate della matrice.
    if(typeof subNewActive==='function'&&subNewActive()){
      checks=checks.filter(function(c){return c.l!=="Target SY";}).map(function(c){return c.l==="Target Privilege"?{l:"Target Subscription Rate",ok:c.ok,v:c.v}:c;});
    }
    if(!isIT)checks.push({l:"Target QTY",ok:Object.keys(D.t||{}).some(function(k){return(D.t[k].qt||0)>0}),v:"OK"});
    // Anagrafica USA: visibile sia in preventivo che consuntivo (solo internazionale)
    if(!isIT){
      var hasUSAAnag=E.some(function(e){return e.cu==="USD"&&D.usa&&D.usa[e.m]&&(D.usa[e.m].cm||0)>0});
      checks.push({l:"\ud83c\uddfa\ud83c\uddf8 Anagrafica USA",ok:hasUSAAnag,v:hasUSAAnag?(E.filter(function(e){return e.cu==="USD";}).length+" dip. USA"):"Da caricare"});
    }
    // Secondi negozi SM (file HR 16_HR): facoltativo
    if(typeof secondiActive==="function"&&secondiActive()){
      var _nSec=E.filter(function(e){return e.sec}).length;
      checks.push({l:"👥 Anagrafica doppi SM (opt.)",ok:true,v:_nSec?_nSec+" righe":"Opzionale"});
    }
    // Visual In Store: sempre visibile P+C; obbligatorio solo per internazionale
    var hasVL=Object.keys(VL).length>0;
    checks.push({l:"\ud83c\udfa8 Visual In Store",ok:isIT?true:hasVL,v:hasVL?Object.keys(VL).length+" dip.":(isIT?"Opzionale":"Da caricare")});
    // Preventivo nuova logica: la lettera mostra il massimo previsto degli Articoli incentivati (categorie dal file)
    if(isP&&typeof subNewActive==='function'&&subNewActive()&&PARAMS.artEnabled){
      var hasArtP=Object.keys(D.c||{}).some(function(k){return(D.c[k].ac||0)>0});
      checks.push({l:"Articoli incentivati (file categorie)",ok:true,v:hasArtP?"OK":"Opzionale — senza file la lettera mostra solo il massimo per categoria"});
    }
    if(!isP){
      var hasCons=Object.keys(D.c).length>0;
      var hasSC=hasCons&&Object.keys(D.c).some(function(k){return(D.c[k].sc||0)>0});
      // SAS: da luglio 2026 si controlla il NUOVO dato (accettazione/velocità/valore),
      // prima il vecchio conteggio "SAS on target" (s4).
      var _sasNew=typeof sasNewActive==='function'&&sasNewActive();
      var hasSAS=hasCons&&Object.keys(D.c).some(function(k){return _sasNew?(D.c[k].sasv!=null||D.c[k].vel!=null||D.c[k].sa!=null):((D.c[k].s4||0)>0);});
      var hasMal=E.some(function(e){return(e.ml||0)>0});
      var hasDigC=hasCons&&Object.keys(D.c).some(function(k){return(D.c[k].pd||0)>0});
      checks.push({l:"Risultati BDG",ok:hasSC,v:hasSC?Object.keys(D.c).length+" neg.":"Da caricare"});
      checks.push({l:_sasNew?"SAS (valore→fatturato)":"SAS",ok:hasSAS,v:hasSAS?"OK":"Da caricare"});
      checks.push({l:"Malattie",ok:hasMal,v:hasMal?"OK":"Da caricare"});
      if(typeof subNewActive==='function'&&subNewActive()){
        var hasNFc=hasCons&&Object.keys(D.c).some(function(k){return(D.c[k].nf||0)>0});
        checks.push({l:"Subscription rate (cons.)",ok:hasNFc,v:hasNFc?"OK":"Da caricare"});
      }else checks.push({l:"% Digital (cons.)",ok:hasDigC,v:hasDigC?"OK":"Da caricare"});
      checks.push({l:"Esubero",ok:hasCons&&Object.keys(D.c).some(function(k){return(D.c[k].es||0)>0}),v:"OK"});
      // Diagnostico: la riserva SAS mese prec. (colonna "riserva"/"sas reserve" nel
      // file SAS) è opzionale — se assente la lettera semplicemente non mostra la
      // riga "riserva mese prec.", non è un bug. Conteggio qui per capire al volo
      // se il file di riserva del mese scorso è stato ricaricato o no.
      if(_sasNew){var _nResIn=Object.keys(D.c).filter(function(k){return(D.c[k].sasr||0)>0}).length;checks.push({l:"Riserva SAS prec. (opt.)"+(_nResIn>0?" — "+_nResIn+" neg.":""),ok:_nResIn>0,v:"Opzionale"});}
      var hasDCC=hasCons&&Object.keys(D.c).some(function(k){return(D.c[k].dv||0)>0});
      var hasArt=hasCons&&Object.keys(D.c).some(function(k){return(D.c[k].ac||0)>0});
      checks.push({l:"DCC",ok:hasDCC,v:hasDCC?"OK":"Da caricare"});
      // Coefficiente Inventari (da ott. 2026): senza il file inventari+accuracy il premio SM/VSM non viene ridotto
      if(typeof demoltActive==="function"&&demoltActive()){var _dS=demoltCheckState("s");checks.push({l:"Inventari + Accuracy"+(_dS.n>0?" — "+_dS.n+" neg.":"")+(_dS.nE+_dS.nW>0?" ⚠ "+(_dS.nE+_dS.nW)+" da verificare":""),ok:_dS.ok,v:_dS.ok?"OK":"Da caricare"});}
      if(PARAMS.artEnabled)checks.push({l:"Articoli Incentivati",ok:hasArt,v:hasArt?"OK":"Da caricare"});
      if(!isIT){
        var hasUSAps=Object.keys(D.usa||{}).length>0&&Object.keys(D.usa).some(function(k){return(D.usa[k].ps||0)>0});
        checks.push({l:"Fatt. Personale USA",ok:hasUSAps,v:hasUSAps?"OK":"Da caricare"});
        if(sasNewActive()){var hasUSAesP=Object.keys(D.c||{}).some(function(k){return USA_STORES.indexOf(Number(k))>=0&&(D.c[k].esP||0)>0;});checks.push({l:"🇺🇸 Esubero Prec. USA",ok:hasUSAesP,v:hasUSAesP?"OK":"Opzionale"});}
      }
    }
  }
  window.SRC_CHECKS={checks:checks}; // anche per la barra a passi (passo Import)
  var ld=0;checks.forEach(function(ck){if(ck.ok)ld++});var pO=Math.round(ld/checks.length*100);
  sh+='<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px"><div style="flex:1;height:8px;background:#e5e1db;border-radius:4px;overflow:hidden"><div style="height:100%;width:'+pO+'%;background:'+(pO===100?"#2d7a3a":"#c9a96e")+';border-radius:4px"></div></div><span style="font-size:12px;font-weight:700">'+pO+"%</span></div>";
  sh+='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px">';
  checks.forEach(function(ck){sh+='<div style="display:flex;align-items:center;gap:6px;padding:5px 8px;background:'+(ck.ok?"#f0faf2":"#fef6f0")+';border-radius:5px;border:1px solid '+(ck.ok?"#d4edda":"#f8d7da")+'"><span style="font-size:12px">'+(ck.ok?"\u2705":"\u274c")+'</span><span style="font-size:10px;font-weight:600">'+ck.l+(typeof qlikBadgeFor==="function"?qlikBadgeFor(ck.l):"")+"</span></div>"});
  sh+="</div></div>";
  if(PRIZE_MODE==="mensile"&&!isP)sh+=demoltCheckPanelHtml("s");

  // === SEASONAL: import Mid-Season gi\u00e0 erogato (solo semestrale, consuntivo) ===
  if(isSeasonal&&!isMid&&!isP){
    var midCount=0;E.forEach(function(e){if(isSMVSM(e)&&SEAS[e.m]&&SEAS[e.m].midPaid>0)midCount++;});
    sh+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83e\uddfe Mid-Season gi\u00e0 erogato</div>';
    sh+='<div style="font-size:10px;color:#8a8680;margin-bottom:10px">Importa gli importi realmente erogati a met\u00e0 stagione, per matricola (es. lo stesso file esportato dal tab Mid-Season, colonna <b>MID-SEASON LC</b>). Vengono detratti automaticamente dal premio di fine stagione, in tab calcoli, export e lettere.</div>';
    sh+='<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">';
    sh+='<label class="exp-btn btn-amber" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px">\ud83d\udcc2 Carica Mid-Season Erogato (.xlsx)<input type="file" accept=".xlsx,.xls,.csv" onchange="loadMidSeasonPaidExcel(this)" style="display:none"></label>';
    if(midCount>0)sh+='<span style="font-size:10px;color:#2d7a3a;font-weight:600">\u2705 '+midCount+' dipendenti con acconto registrato</span>';
    else sh+='<span style="font-size:10px;color:#a09a92">Nessun acconto registrato</span>';
    sh+='</div></div>';
  }

  // === VISUAL IN STORE: import diretto (solo mensile, P+C) ===
  if(!isSeasonal){
    var vlCount=Object.keys(VL).length;
    sh+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">🎨 Visual In Store</div>';
    sh+='<div style="font-size:10px;color:#8a8680;margin-bottom:10px">Importa il file Excel con i premi Visual In Store. Colonne attese: MATRICOLA, STORE ID, BDG (una riga per negozio per dipendente; importi sommati per matricola).'+(isIT?' <span style="color:#c9a96e">Opzionale per Italia.</span>':'')+'</div>';
    sh+='<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">';
    sh+='<label class="exp-btn btn-purple" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px">📂 Carica Visual In Store (.xlsx)<input type="file" accept=".xlsx,.xls,.csv" onchange="loadVisualExcel(this)" style="display:none"></label>';
    if(vlCount>0)sh+='<span style="font-size:10px;color:#2d7a3a;font-weight:600">✅ '+vlCount+' dipendenti caricati</span>';
    else sh+='<span style="font-size:10px;color:#a09a92">Nessun dato caricato</span>';
    sh+='</div></div>';
  }

  // Estrazione automatica Qlik (in test: mensile e FC+VM Internazionale). Sostituisce la vecchia tabella «Connettori Dati».
  if(typeof qlikPanelHtml==="function"){if(typeof qlikProbe==="function"&&qlikEligible())qlikProbe();sh+='<div class="wg" id="qlikPanelWrap" style="margin-bottom:20px">'+qlikPanelHtml()+'</div>';}

  // Rules — dynamic based on PRIZE_MODE
  sh+='<div class="nb"><div style="font-size:12px;font-weight:700;margin-bottom:8px">Regole Attive &mdash; '+(isSeasonal?("&#127942; Seasonal Bonus &nbsp;<span style=\"font-size:10px;font-weight:400;color:#8a8680\">"+CFG_SEASON+" "+CFG_YEAR+"</span>"):("&#128197; Mensile &nbsp;<span style=\"font-size:10px;font-weight:400;color:#8a8680\">"+getMonthYearLabel()+"</span>"))+'</div>';
  if(isSeasonal){
    // Seasonal rules summary
    sh+='<div style="font-size:10px;color:#6b6560;line-height:1.8">';
    sh+='<b>Base incentivo:</b> '+Math.round(SEAS_CFG.basePct*100)+'% della retribuzione semestrale lorda';
    sh+=' &nbsp;&#183;&nbsp; <b>Max (100% KPI × moltiplicatori):</b> 30%';
    sh+='<br>';
    // KPI weights standard
    sh+='<b>KPI Standard:</b> ';
    var kpiParts=[];
    (SEAS_CFG.kpi||[]).forEach(function(k){if(k.weight>0)kpiParts.push(k.label+' '+Math.round(k.weight*100)+'% (soglia '+Math.round(k.threshold*100)+'%)')});
    sh+=kpiParts.join(' &nbsp;&#183;&nbsp; ');
    sh+='<br>';
    // KPI No SAS
    var noSasParts=[];
    (SEAS_CFG.kpi_nosas||[]).forEach(function(k){if(k.weight>0)noSasParts.push(k.label+' '+Math.round(k.weight*100)+'% (soglia '+Math.round(k.threshold*100)+'%)')});
    if(noSasParts.length)sh+='<b>KPI No SAS:</b> '+noSasParts.join(' &nbsp;&#183;&nbsp; ')+'<br>';
    // KPI No Accuracy
    var noAccParts=[];
    (SEAS_CFG.kpi_noacc||[]).forEach(function(k){if(k.weight>0)noAccParts.push(k.label+' '+Math.round(k.weight*100)+'% (soglia '+Math.round(k.threshold*100)+'%)')});
    if(noAccParts.length)sh+='<b>KPI No Accuracy:</b> '+noAccParts.join(' &nbsp;&#183;&nbsp; ')+'<br>';
    // KPI Brian & Barry (Italia, da FW26)
    if(REGION==="italia"&&seasBBPeriodActive()){
      var bbParts=[];
      (SEAS_CFG.kpi_bb||[]).forEach(function(k){if(k.weight>0)bbParts.push(k.label+' '+Math.round(k.weight*100)+'% (soglia '+Math.round(k.threshold*100)+'%)')});
      if(bbParts.length)sh+='<b>KPI Brian &amp; Barry / Double B (store '+(SEAS_CFG.bbFrom||5000)+'&ndash;'+(SEAS_CFG.bbTo||5100)+' e '+(SEAS_CFG.dbFrom||6000)+'&ndash;'+(SEAS_CFG.dbTo||6999)+'):</b> '+bbParts.join(' &nbsp;&#183;&nbsp; ')+'<br>';
    }
        // Moltiplicatore fatturato
    sh+='<b>Molt. Fatturato:</b> ';
    var moltParts=[];
    (SEAS_CFG.molt_turnover||[]).forEach(function(m){if(isFinite(m.from)||isFinite(m.to))moltParts.push(m.label+' → ×'+m.coeff.toFixed(2))});
    sh+=moltParts.join(' &nbsp;&#183;&nbsp; ')+'<br>';
    // Moltiplicatore inventario
    sh+='<b>Molt. Inventario (&Delta; su COGS):</b> ';
    var invParts=[];
    (SEAS_CFG.molt_inventario||[]).forEach(function(m){invParts.push(m.label+' \u2192 \u00d7'+m.coeff.toFixed(2))});
    sh+=invParts.join(' &nbsp;&#183;&nbsp; ');
    sh+='</div>';
  } else {
    // Mensile rules summary
    sh+='<div style="font-size:10px;color:#6b6560;line-height:1.8">';
    sh+="<b>BDG:</b> 100% a &ge;"+(PARAMS.bdg100*100)+"% store | "+(PARAMS.bdg60mult*100)+"% a &ge;"+(PARAMS.bdg60*100)+"% &nbsp;&#183;&nbsp; <b>Soglia KPI (SY/Priv/QTY):</b> &ge;"+(PARAMS.kpi100*100)+"%";
    if(subNewActive()){sh+=" &nbsp;&#183;&nbsp; <b>Matrice Subscription:</b> "+(PARAMS.subBands||[]).map(function(b,i){return subBandLbl(i)+" \u2192 "+Math.round(b.c*100)+"%";}).join(" | ")+" sul BDG <span style='color:#a09a92'>(Digital, SY e Privilege non sono pi\u00f9 premi a s\u00e9)</span><br>";}else{
    sh+=" &nbsp;&#183;&nbsp; <b>Digital:</b> "+(PARAMS.digPct*100)+"% BDG se &ge;"+(PARAMS.digMinClassic*100)+"% (classico) / "+(PARAMS.digMinMobility*100)+"% (mobility)";var mobCount=Object.keys(STORE_FLAGS).filter(function(s){return STORE_FLAGS[s]&&STORE_FLAGS[s].digType==="mobility"&&STORE_FLAGS[s].digMinMob>0;}).length;if(mobCount>0)sh+=" <span style='color:#8b7ec8'>("+mobCount+" store con % personalizzata)</span>";
    sh+=" &nbsp;&#183;&nbsp; <b>SY:</b> "+(PARAMS.syPct*100)+"%";
    sh+=" &nbsp;&#183;&nbsp; <b>Privilege:</b> "+(PARAMS.privPct*100)+"%<br>";}
    sh+="<b>SAS:</b> &euro;"+PARAMS.sasRate+" max &euro;"+PARAMS.sasMax;
    sh+=" &nbsp;&#183;&nbsp; <b>DCC:</b> "+(PARAMS.dccRate*100).toFixed(1)+"% max &euro;"+PARAMS.dccMax+" <span style=\"opacity:.7\">(GBP/CHF "+PARAMS.dccMax+"; altre valute = controvalore)</span>";
    if(PARAMS.artEnabled)sh+=" &nbsp;&#183;&nbsp; <b>Art.Inc:</b> "+(PARAMS.artPct*100)+"% BDG/cat";
    sh+=" &nbsp;&#183;&nbsp; <b>QTY:</b> "+(PARAMS.qtyPct*100)+"%";
    sh+=" &nbsp;&#183;&nbsp; <b>Malattia:</b> "+SICK_50+"gg=50%, "+SICK_0+"gg=0%";
    sh+='</div>';
  }
  sh+='</div>';
  document.getElementById("p4").innerHTML=(typeof importChecksBoxHtml==="function"?importChecksBoxHtml():"")+sh;
  if(typeof stepBarSoon==="function")stepBarSoon();
  // Bind file loaders
  var loadAnag=document.getElementById("loadAnagrafica");
  if(loadAnag)loadAnag.onchange=function(){if(this.files[0]){var f=this.files[0];this.value="";loadAnagraficaExcel(f)}};
  var loadAnagSec=document.getElementById("loadAnagSecondi");
  if(loadAnagSec)loadAnagSec.onchange=function(){if(this.files[0]){var f=this.files[0];this.value="";loadAnagSecondi(f)}};
  var loadAnagUSA=document.getElementById("loadAnagraficaUSA");
  if(loadAnagUSA)loadAnagUSA.onchange=function(){if(this.files[0]){var f=this.files[0];this.value="";loadAnagraficaUSA(f)}};
  var loadFcMapping=document.getElementById("loadFcMapping");
  if(loadFcMapping)loadFcMapping.onchange=function(){if(this.files[0]){var f=this.files[0];this.value="";loadFcMappingForMensile(f)}};
  var loadTarget=document.getElementById("loadTarget");
  if(loadTarget)loadTarget.onchange=function(){if(this.files[0]){var f=this.files[0];this.value="";scanExcelFile(f,"target")}};
  var loadCons=document.getElementById("loadCons");
  if(loadCons)loadCons.onchange=function(){if(this.files[0]){var f=this.files[0];this.value="";scanExcelFile(f,"cons")}};


}catch(ex){console.error("rSources error:",ex);var _p4=document.getElementById("p4");if(_p4)_p4.innerHTML='<div style="padding:20px;color:#cf5b5b">Errore rendering Fonti Dati: '+ex.message+(ex.stack?'<br><details style="margin-top:8px"><summary style="cursor:pointer;font-size:10px">Dettagli tecnici</summary><pre style="font-size:9px;white-space:pre-wrap;color:#a09a92">'+ex.stack+'</pre></details>':'')+'</div>';}}
try{ rSources(); }catch(_e){ try{_afterScripts(rSources)}catch(_e2){} }

// ==== TAB 7: NEGOZI (Store Settings) ====
var storeFilter="";
/*BUNDLE_INSERT:96-render-negozi*/
// ==== TAB 6: DISTRIBUZIONE ====
/*BUNDLE_INSERT:97-render-distribuzione*/
/*BUNDLE_INSERT:98-outlook-bridge*/
</script>
<script>
// ═══════════════════════════════════════════════════════════════════════
// FC + VM — UI, lettera, fonti dati
// ═══════════════════════════════════════════════════════════════════════

/*BUNDLE_INSERT:99a-render-fcvm-base*/// ── Builder lettera ───────────────────────────────────────────
/*BUNDLE_INSERT:48-letter-builder-fcvm*/
