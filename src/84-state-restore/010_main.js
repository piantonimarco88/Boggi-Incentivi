// Restore config from autosaved state if available
if(window._autoState){try{
  var as=window._autoState;
  if(as.tc)TC=tcMigrateLegacy(as.tc);
  if(as.sick50!==undefined)SICK_50=as.sick50;
  if(as.sick0!==undefined)SICK_0=as.sick0;
  if(as.params){paramsMigrate(as.params);for(var k in as.params)if(PARAMS.hasOwnProperty(k))PARAMS[k]=as.params[k]}
  if(as.usa_p){for(var r in as.usa_p)USA_P[r]=as.usa_p[r]}
  if(as.store_flags){STORE_FLAGS={};for(var sid in as.store_flags)STORE_FLAGS[sid]=as.store_flags[sid]}
  if(as.seas_cfg){
    if(as.seas_cfg.basePct!==undefined)SEAS_CFG.basePct=as.seas_cfg.basePct;
    if(as.seas_cfg.accTarget!==undefined)SEAS_CFG.accTarget=as.seas_cfg.accTarget;
    if(as.seas_cfg.kpi)SEAS_CFG.kpi=as.seas_cfg.kpi;
    if(as.seas_cfg.kpi_nosas)SEAS_CFG.kpi_nosas=as.seas_cfg.kpi_nosas;
    if(as.seas_cfg.kpi_noacc)SEAS_CFG.kpi_noacc=as.seas_cfg.kpi_noacc;
    if(as.seas_cfg.kpi_bb)SEAS_CFG.kpi_bb=as.seas_cfg.kpi_bb;
    if(as.seas_cfg.bbFrom!==undefined)SEAS_CFG.bbFrom=as.seas_cfg.bbFrom;
    if(as.seas_cfg.bbTo!==undefined)SEAS_CFG.bbTo=as.seas_cfg.bbTo;
    if(as.seas_cfg.dbFrom!==undefined)SEAS_CFG.dbFrom=as.seas_cfg.dbFrom;
    if(as.seas_cfg.dbTo!==undefined)SEAS_CFG.dbTo=as.seas_cfg.dbTo;
    if(as.seas_cfg.molt_turnover){SEAS_CFG.molt_turnover=as.seas_cfg.molt_turnover.map(function(r){return{from:r.from===null?-Infinity:r.from,to:r.to===null?Infinity:r.to,coeff:r.coeff,label:r.label||""};})}
    if(as.seas_cfg.molt_inventario){SEAS_CFG.molt_inventario=as.seas_cfg.molt_inventario.map(function(r){return{from:r.from===null?-Infinity:r.from,to:r.to===null?Infinity:r.to,coeff:r.coeff,label:r.label||""};})}
  }
  if(as.sas_matrix){
    if(as.sas_matrix.grid)SAS_MATRIX.grid=as.sas_matrix.grid;
    if(as.sas_matrix.accBands)SAS_MATRIX.accBands=as.sas_matrix.accBands;
    if(as.sas_matrix.velBands)SAS_MATRIX.velBands=as.sas_matrix.velBands;
    if(as.sas_matrix.velLabel!==undefined)SAS_MATRIX.velLabel=as.sas_matrix.velLabel;
  }
  if(as.demolt_matrix_store){
    if(as.demolt_matrix_store.grid)DEMOLT_MATRIX_STORE.grid=as.demolt_matrix_store.grid;
    if(as.demolt_matrix_store.bpA)DEMOLT_MATRIX_STORE.bpA=as.demolt_matrix_store.bpA;
    if(as.demolt_matrix_store.bpB)DEMOLT_MATRIX_STORE.bpB=as.demolt_matrix_store.bpB;
  }
  demoltLoadDept(as.demolt_matrix_store,as.demolt_matrix_dept);
  if(as.demolt_matrix_fc){
    if(as.demolt_matrix_fc.grid)DEMOLT_MATRIX_FC.grid=as.demolt_matrix_fc.grid;
    if(as.demolt_matrix_fc.bpA)DEMOLT_MATRIX_FC.bpA=as.demolt_matrix_fc.bpA;
    if(as.demolt_matrix_fc.bpB)DEMOLT_MATRIX_FC.bpB=as.demolt_matrix_fc.bpB;
  }
  if(as.demolt_result_store)DEMOLT_RESULT_STORE=as.demolt_result_store;
  if(as.demolt_result_fc)DEMOLT_RESULT_FC=as.demolt_result_fc;
  if(as.demolt_check)DEMOLT_CHECK=as.demolt_check;
  if(as.cfg_month)CFG_MONTH=as.cfg_month;
  if(as.cfg_year)CFG_YEAR=as.cfg_year;
  if(as.cfg_pdf_path!==undefined)CFG_PDF_PATH=as.cfg_pdf_path;
  if(as.cfg_season)CFG_SEASON=as.cfg_season;
  if(as.mode)MODE=as.mode;
  if(as.region)REGION=as.region;
  if(as.prize_mode)PRIZE_MODE=as.prize_mode;
  if(as.season_period)SEASON_PERIOD=as.season_period;
  if(as.agg)AGG=as.agg;
  if(as.vl)VL=as.vl;
  if(as.monthly_syly)MONTHLY_SYLY=as.monthly_syly;
  if(as.monitor_snaps)MONITOR_SNAPS=as.monitor_snaps;
  if(as.mail_log)MAIL_LOG=as.mail_log;
  // FC+VM: ripristina prima di setPrizeMode (che chiama rAFcvm con lang già popolato)
  if(as.fc_emp)FC_EMP=as.fc_emp;
  if(as.fc_map)FC_MAP=as.fc_map;
  if(as.fc_targets)FC_TARGETS=as.fc_targets;
  if(as.fc_results)FC_RESULTS=as.fc_results;
  if(as.fc_syly)FC_SYLY=as.fc_syly;
  if(as.fc_store_flags)FC_STORE_FLAGS=as.fc_store_flags;
  if(as.agg_fcvm)AGG_FCVM=as.agg_fcvm;
  if(as.fc_overrides)FC_OVERRIDES=as.fc_overrides;
  if(as.fc_prev_results)FC_PREV_RESULTS=as.fc_prev_results;
  if(as.fc_area_sas)FC_AREA_SAS=as.fc_area_sas;
  delete window._autoState;
}catch(ex){/* autoState restore failed, use defaults */}}
// Ensure all RL roles exist in TC (runs ALWAYS, even if autoState restore failed)
tcFillMissing();

// AutoSave: persist full state to localStorage
// Aggiorna badge versione con APP_VERSION
(function(){var b=document.getElementById("appVerBadge");if(b&&typeof APP_VERSION!=="undefined")b.textContent="v"+APP_VERSION;})();

// Banner "novità" in-app: mostrato quando APP_VERSION cambia rispetto all'ultima volta
// che l'app è stata aperta su questo PC (localStorage, sopravvive alla sostituzione di
// app.html fatta dall'auto-update). Non richiede rebuild/reinstall del wrapper .exe.
// Non mostrato se non c'è mai stato uso precedente dell'app su questo PC (installazione
// pulita) — ma un'installazione con dati già salvati (stato autoSave/wrapper) conta come
// "uso precedente" anche se questa è la prima esecuzione del codice che traccia la versione
// vista (altrimenti il primo aggiornamento dopo l'introduzione di questa funzionalità
// verrebbe scambiato per un'installazione nuova e il banner non comparirebbe mai).
(function(){
  try{
    if(typeof APP_VERSION==="undefined")return;
    var _lastSeen=localStorage.getItem("boggi_last_seen_version");
    var _hasPriorUsage=!!_lastSeen||!!window.__BOGGI_HAS_STATE__||!!localStorage.getItem("boggi_state");
    if(_hasPriorUsage&&_lastSeen!==APP_VERSION){
      setTimeout(function(){_showChangelogBanner(APP_VERSION);},400);
    }
    localStorage.setItem("boggi_last_seen_version",APP_VERSION);
  }catch(ex){}
})();
function _showChangelogBanner(toVer){
  try{
    var items=(typeof APP_CHANGELOG!=="undefined"?APP_CHANGELOG:[]).slice(0,6);
    if(!items.length)return;
    var d=document.createElement("div");
    d.id="_changelogBanner";
    d.style.cssText="position:fixed;bottom:18px;right:18px;max-width:340px;max-height:calc(100vh - 100px);overflow-y:auto;background:#2c2925;color:#f5f4f1;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.35);padding:0 16px 14px;z-index:99999;font-family:inherit;font-size:12px;line-height:1.5";
    var h='<div style="position:sticky;top:0;background:#2c2925;display:flex;justify-content:space-between;align-items:center;padding:14px 0 8px">';
    h+='<div style="font-weight:700;color:#c9a96e;font-size:12px">✨ Aggiornato a v'+esc(toVer)+'</div>';
    h+='<button id="_changelogBannerClose" style="background:none;border:none;color:#a09a92;font-size:15px;cursor:pointer;line-height:1;padding:0 0 0 8px" title="Chiudi">&#10005;</button>';
    h+='</div>';
    h+='<ul style="margin:0;padding-left:16px">';
    items.forEach(function(it){h+='<li style="margin-bottom:3px">'+esc(it)+'</li>';});
    h+='</ul>';
    d.innerHTML=h;
    document.body.appendChild(d);
    var closeBtn=document.getElementById("_changelogBannerClose");
    if(closeBtn)closeBtn.onclick=function(){if(d.parentNode)d.parentNode.removeChild(d);};
    setTimeout(function(){if(d.parentNode)d.parentNode.removeChild(d);},20000);
  }catch(ex){}
}

function autoSave(){
  // barra a passi: ogni salvataggio «non silenzioso» è una modifica dei dati (serve a capire se
  // i PDF sono più vecchi dei dati); logMailSent salva in modo silenzioso
  if(!window._autoSaveQuiet){window._lastChangeTs=new Date();}
  if(typeof stepBarSoon==="function")stepBarSoon();
  try{
    try{usaQRecord()}catch(exq){}
    var state={
      v:AUTO_VERSION,
      D:{e:E,t:D.t,c:D.c,cs:D.cs,s:D.s,v:D.v,tr:D.tr,usa:D.usa,uq:D.uq,us:D.us,d:D.d,vl:D.vl},
      tc:TC,sick50:SICK_50,sick0:SICK_0,params:PARAMS,mode:MODE,region:REGION,prize_mode:PRIZE_MODE,season_period:SEASON_PERIOD,
      seas:SEAS,seas_cfg:SEAS_CFG,seas_targets:SEAS_TARGETS,sas_matrix:SAS_MATRIX,
      demolt_matrix_store:DEMOLT_MATRIX_STORE,demolt_matrix_dept:DEMOLT_MATRIX_DEPT,demolt_matrix_fc:DEMOLT_MATRIX_FC,
      demolt_result_store:DEMOLT_RESULT_STORE,demolt_result_fc:DEMOLT_RESULT_FC,demolt_check:DEMOLT_CHECK,
      agg:AGG,vl:VL,usa_p:USA_P,store_flags:STORE_FLAGS,
      cfg_month:CFG_MONTH,cfg_year:CFG_YEAR,cfg_pdf_path:CFG_PDF_PATH,cfg_season:CFG_SEASON,
      monthly_syly:MONTHLY_SYLY,
      fc_emp:FC_EMP,fc_map:FC_MAP,fc_targets:FC_TARGETS,fc_results:FC_RESULTS,
      fc_syly:FC_SYLY,fc_store_flags:FC_STORE_FLAGS,agg_fcvm:AGG_FCVM,
      fc_overrides:FC_OVERRIDES,fc_prev_results:FC_PREV_RESULTS,fc_area_sas:FC_AREA_SAS,
      monitor_snaps:MONITOR_SNAPS,mail_log:MAIL_LOG,
      es_next:(typeof ES_NEXT_STORE!=="undefined"?ES_NEXT_STORE:{}),sas_res:(typeof SAS_RES!=="undefined"?SAS_RES:{e:{},u:{}}),qlik_bdg_root:(typeof QLIK_BDG_ROOT!=="undefined"?QLIK_BDG_ROOT:""),
      import_stamps:(typeof IMPORT_STAMPS!=="undefined"?IMPORT_STAMPS:{}),
      ts:new Date().toISOString()
    };
    var payload=JSON.stringify(state);
    if(_hasWebMsg){
      // Wrapper C# attivo: persist su %LOCALAPPDATA%\BoggiIncentivi\state.json (debounce 500ms)
      try{chrome.webview.postMessage({type:"saveState",payload:payload})}catch(e){}
      // Migrazione one-shot: se c'erano dati solo in localStorage, ora che li abbiamo girati al C# possiamo ripulire
      if(_needsMigrationFromLS){
        try{localStorage.removeItem("boggi_state")}catch(e){}
        _needsMigrationFromLS=false;
      }
    }else{
      // Dev mode / browser puro: fallback su localStorage come prima
      localStorage.setItem("boggi_state",payload);
    }
  }catch(ex){/* quota exceeded or private mode */}
}

// Selettore file "Carica ...": il dialogo nativo di <input type=file> si apre sempre sulla cartella Download
// (e lì può bloccarsi). Dove disponibile uso showOpenFilePicker con startIn:'desktop' e un id fisso: la prima volta
// parte dal Desktop, poi ricorda l'ultima cartella scelta. Il file scelto viene passato all'input originale e
// scatta il suo evento change, quindi tutti gli handler esistenti (onchange="loadX(this)") restano invariati.
// Qualsiasi errore diverso dall'annullamento ripiega sul dialogo nativo.
(function(){
  if(typeof window.showOpenFilePicker!=="function"||typeof DataTransfer==="undefined")return;
  var bypass=false;
  document.addEventListener("click",function(ev){
    var inp=ev.target;
    if(bypass||!inp||inp.tagName!=="INPUT"||inp.type!=="file"||inp.webkitdirectory||inp.disabled)return;
    var exts=String(inp.accept||"").split(",").map(function(s){return s.trim().toLowerCase();}).filter(function(s){return /^\.[a-z0-9]+$/.test(s);});
    // data-picker-id: un bottone puo' avere una propria cartella ricordata (es. il file condiviso HR dei secondi negozi SM)
    var opts={id:(inp.getAttribute&&inp.getAttribute("data-picker-id"))||"boggi-carica-file",startIn:"desktop",multiple:!!inp.multiple,excludeAcceptAllOption:false};
    if(exts.length)opts.types=[{description:"File supportati",accept:{"application/octet-stream":exts}}];
    ev.preventDefault();
    window.showOpenFilePicker(opts).then(function(handles){
      return Promise.all(handles.map(function(h){return h.getFile();}));
    }).then(function(files){
      if(!files.length)return;
      var dt=new DataTransfer();
      files.forEach(function(f){dt.items.add(f);});
      inp.files=dt.files;
      inp.dispatchEvent(new Event("change",{bubbles:true}));
    }).catch(function(err){
      if(err&&err.name==="AbortError")return;
      bypass=true;try{inp.click();}finally{bypass=false;}
    });
  },true);
})();
