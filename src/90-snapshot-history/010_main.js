// ── SNAPSHOT per statistiche.html: builder (dal v9.152 i tab Storico e Confronto non esistono piu') ─────────────────────────────────
// Salva snapshot dei calcoli correnti quando l'utente esegue "Salva Tutti i PDF".
// I file vengono letti dal tab "Snapshot" di statistiche.html (Prev vs Cons e Storico dipendente).
//
//
// Chiamato dal wrapper C# (BtnSaveAllPDF_Click) dopo che almeno un PDF e` stato salvato.
// Ritorna stringa JSON con meta + array employees con dettagli calcolo.
function buildSnapshotForHistory(){
  try{
    var isFcvm=PRIZE_MODE==="fcvm";
    var snap={
      schema_version:1,
      saved_at:new Date().toISOString(),
      app_version:(typeof APP_VERSION!=="undefined"?APP_VERSION:""),
      mode:MODE,
      region:REGION,
      prize_mode:PRIZE_MODE,
      season_period:SEASON_PERIOD,
      period:{
        month:CFG_MONTH,
        year:CFG_YEAR,
        season:(typeof CFG_SEASON!=="undefined"?CFG_SEASON:null)
      },
      params:isFcvm
        ?JSON.parse(JSON.stringify(FCVM_PARAMS||{}))
        :JSON.parse(JSON.stringify(PARAMS||{})),
      n_employees:isFcvm?Object.keys(FC_EMP||{}).length:(E||[]).length,
      employees:[]
    };

    if(isFcvm){
      // ── Snapshot FC+VM ──────────────────────────────────────────────────
      Object.values(FC_EMP||{}).forEach(function(emp){
        var r={};try{r=calcFcVmPremio(emp.m)||{};}catch(ex){}
        var exR=(typeof getFcVmExRate==="function")?getFcVmExRate(emp.cu||"EUR"):1;
        var agg=Math.round((AGG_FCVM[emp.m]||0)*exR*100)/100;
        var tl_eur=(r.hasBdg?r.totalPremioEur:r.premio_eur)||0;
        tl_eur=Math.round((tl_eur+agg)*100)/100;
        snap.employees.push({
          m:emp.m, c:emp.c, n:emp.n,
          s:emp.s||"", si:emp.si||"",
          j:emp.j, f:emp.j,
          cu:"EUR", ex:1,          // importo già in EUR
          tl:tl_eur, tl_eur:tl_eur,
          esito:r.esito||"",
          pct:r.pct||0,
          agg:AGG_FCVM[emp.m]||0,
          kpi:{}
        });
      });
    } else {
      // ── Snapshot Mensile / Seasonal ─────────────────────────────────────
      (E||[]).forEach(function(e){
        var t=0;try{t=calcE(e)||0}catch(ex){}
        var t_eur=0;try{t_eur=(typeof calcEUR==="function"?calcEUR(e):t)||0}catch(ex){t_eur=t;}
        var emp={
          m:e.m, c:e.c, n:e.n,
          s:e.s, si:e.si,
          j:e.j, f:e.f,
          cu:e.cu||"EUR",
          ex:(typeof e.ex==="number"?e.ex:1),
          ml:e.ml||0,
          ps:e.ps==="SI",
          tl:t,
          tl_eur:t_eur,
          agg:(typeof aggTotal==="function"?aggTotal(e.m):0)
        };
        // Secondi negozi SM (file HR): campi in piu' SOLO per quelle righe (schema_version resta 1: chi non li conosce li ignora).
        // mb = ID Workday della persona (statistiche.html unisce le righe della stessa persona), sb = 1 se SOLO BDG.
        if(e.sec){emp.mb=e.mb||String(e.m).replace(/_\d+$/,"");emp.sec=1;emp.sb=e.sb?1:0;}
        var kpi={};
        if(typeof IT!=="undefined" && Array.isArray(IT)){
          IT.forEach(function(it){
            if(it.k==="vi")return;
            try{
              var raw=(typeof getVal==="function")?getVal(e,it.k):0;
              if(raw)kpi[it.k]={v:raw,on:(typeof isOn==="function"?isOn(e.j,it.k):true)};
            }catch(ex){}
          });
        }
        emp.kpi=kpi;
        snap.employees.push(emp);
      });
    }
    return JSON.stringify(snap);
  }catch(ex){
    console.error("buildSnapshotForHistory:",ex);
    return null;
  }
}
