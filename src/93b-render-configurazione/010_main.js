function rT(){try{
  // FC+VM mode: show only FCVM parameters + Periodo/Output
  if(PRIZE_MODE==="fcvm"){
    var h='<div style="font-size:12px;color:#6b6560;margin-bottom:14px"><b>Modifiche immediate.</b> Salva per esportare.</div>';
    h+='<div style="margin-bottom:16px"><button class="exp-btn primary" onclick="saveConfig()" style="margin-right:8px">&#128190; Salva Configurazione</button><label class="exp-btn" style="cursor:pointer;display:inline-block">&#128194; Carica Configurazione<input type="file" accept=".json" onchange="loadConfig(event)" style="display:none"></label></div>';
    // Periodo e Output
    h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">&#128197; Periodo e Output</div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Mese</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><select id="cfgMonth2" class="cfg-input" style="width:130px;padding:4px 6px">';
    for(var mm=1;mm<=12;mm++){h+='<option value="'+mm+'"'+(CFG_MONTH===mm?' selected':'')+'>'+MONTH_NAMES.IT[mm]+'</option>';}
    h+='</select></div></div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Anno</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" id="cfgYearFcvm" value="'+CFG_YEAR+'" min="2024" max="2030" step="1"></div></div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Percorso base PDF</span><span style="font-size:9px;color:#a09a92">I PDF verranno salvati in: percorso/'+getPdfSubfolder().prev+'/ e /'+getPdfSubfolder().cons+'/</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:260px" type="text" id="cfgPdfPathFcvm" value="'+esc(CFG_PDF_PATH)+'" placeholder="C:\\Boggi\\Incentivi\\"></div></div></div>';
    // Parametri FC+VM
    h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">&#128084; FC + VM &mdash; Parametri Calcolo Premio</div>';
    h+='<div style="font-size:10px;color:#8a8680;margin-bottom:12px">Soglie e percentuali per il calcolo del premio FC e VM. Il fatturato area è sempre in EUR.</div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Soglia premio pieno</span><span style="font-size:9px;color:#a09a92">% minima del target area per erogare il 100% del premio massimale (default 99,5%)</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" id="fcvm_soglia100" value="'+(FCVM_PARAMS.soglia100*100).toFixed(1)+'" step="0.1" min="50" max="100"><span style="font-size:10px;color:#8a8680">%</span></div></div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Soglia premio ridotto</span><span style="font-size:9px;color:#a09a92">% minima per erogare il premio ridotto (richiede SY CY > SY LY, default 95%)</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" id="fcvm_soglia60" value="'+(FCVM_PARAMS.soglia60*100).toFixed(1)+'" step="0.1" min="50" max="99"><span style="font-size:10px;color:#8a8680">%</span></div></div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">% Premio ridotto</span><span style="font-size:9px;color:#a09a92">Percentuale del massimale erogata quando si raggiunge solo la soglia ridotta (default 60%)</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" id="fcvm_pct60" value="'+(FCVM_PARAMS.pct60*100).toFixed(1)+'" step="1" min="1" max="99"><span style="font-size:10px;color:#8a8680">%</span></div></div>';
    h+='<div style="font-size:10px;color:#8a8680;margin-top:12px;padding:8px 12px;background:#faf9f7;border-radius:5px;border:1px solid #e5e1db">';
    h+='<b>Logica premio:</b><br>';
    h+='&#9679; Area ≥ '+fPct(FCVM_PARAMS.soglia100)+' del target → <b>Premio pieno (100% del massimale)</b><br>';
    h+='&#9679; Area ≥ '+fPct(FCVM_PARAMS.soglia60)+' + SY CY > SY LY → <b>Premio ridotto ('+fPct(FCVM_PARAMS.pct60)+' del massimale)</b><br>';
    h+='&#9679; Altrimenti → <b>Nessun premio</b>';
    h+='</div></div>';
    // SAS — condivide SAS_MATRIX col mensile (usata sia per l'area FC/VM che per i bdg_stores)
    if(sasNewActive()){
      h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">&#128202; SAS &mdash; FC + VM</div>';
      h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">Stessa matrice usata in modalità Mensile. % del valore SAS del negozio riconosciuta nel fatturato verso il target (area e negozi BDG). Fino al 100% del target; l\'avanzo diventa riserva SAS riportata al mese dopo.</div>';
      h+='<div class="cfg-row"><span class="cfg-label">Etichetta velocità</span><input class="cfg-input" id="sasVelLabel" type="text" value="'+esc(SAS_MATRIX.velLabel)+'" style="width:170px"></div>';
      var _ab=SAS_MATRIX.accBands,_vb=SAS_MATRIX.velBands;
      var _bandLbl=function(b,k){return k===0?'<'+Math.round(b[0]*100)+'%':(k===3?'≥'+Math.round(b[2]*100)+'%':Math.round(b[k-1]*100)+'-'+Math.round(b[k]*100)+'%');};
      h+='<div style="font-size:10px;font-weight:700;color:#6b6560;text-align:center;margin:12px 0 2px">VELOCITÀ (asse orizzontale) — '+esc(SAS_MATRIX.velLabel)+' →</div>';
      h+='<table style="width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 8px"><thead><tr><th style="width:130px;font-size:9px;font-weight:700;color:#6b6560;padding:3px 8px;text-align:right;white-space:nowrap;vertical-align:bottom">% ACCETTAZIONE<br>(asse verticale) ↓</th>';
      for(var _c=0;_c<4;_c++)h+='<th style="font-size:9px;font-weight:700;color:#8a8680;padding:3px 8px;text-align:center">'+_bandLbl(_vb,_c)+'</th>';
      h+='</tr></thead><tbody>';
      [3,2,1,0].forEach(function(_ai){
        h+='<tr><td style="font-size:9px;color:#6b6560;font-weight:700;padding:3px 8px;text-align:right;white-space:nowrap">'+_bandLbl(_ab,_ai)+'</td>';
        for(var _c2=0;_c2<4;_c2++)h+='<td style="padding:2px;text-align:center"><input class="cfg-input sas-cell" type="number" data-sasr="'+_ai+'" data-sasc="'+_c2+'" value="'+Math.round(SAS_MATRIX.grid[_ai][_c2]*100)+'" step="1" min="0" max="100" style="width:62px;text-align:center"></td>';
        h+='</tr>';
      });
      h+='</tbody></table>';
      h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>accettazione</b> (%, bassa→alta)</div><div style="display:flex;gap:6px;margin-bottom:6px">';
      for(var _i=0;_i<3;_i++)h+='<input class="cfg-input sas-accband" type="number" data-i="'+_i+'" value="'+Math.round(_ab[_i]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
      h+='</div>';
      h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>velocità</b> (%, bassa→alta)</div><div style="display:flex;gap:6px;margin-bottom:8px">';
      for(var _i2=0;_i2<3;_i2++)h+='<input class="cfg-input sas-velband" type="number" data-i="'+_i2+'" value="'+Math.round(_vb[_i2]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
      h+='</div></div>';
    }
    // Coefficiente Inventari — Area (FC): sempre visibile (etichetta se non ancora attivo),
    // si applica solo al ruolo Field Coach, mai ai Visual Merchandiser (vedi 88-calc-engine/70-fcvm-calc)
    h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">&#128203; Coefficiente Inventari &mdash; Area (FC)</div>';
    if(!demoltActive())h+='<div style="font-size:10px;color:#a07d2c;background:#fff8ee;border:1px solid #f0e2c4;border-radius:5px;padding:6px 10px;margin-bottom:8px">Attivo da '+MONTH_NAMES.IT[DEMOLT_CUTOFF_MONTH]+' '+DEMOLT_CUTOFF_YEAR+' &mdash; i valori qui sotto si possono già impostare in anticipo.</div>';
    h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">Riduce il premio d\'area in base a % Invio («% DCC Sent corretta») e % Completamento («% DCC Executed») lette dalla scheda Matrice FC del file &mdash; si applica solo al ruolo <b>Field Coach</b>, mai ai Visual Merchandiser.</div>';
    // Fasce effettive del mese configurato: da novembre 2026 il % completamento (DCC eseguiti) FC usa le fasce del negozio
    var _dFcMx=demoltMatrixFc(),_dFcAl=demoltFcAligned();
    var _dab=_dFcMx.bpA,_dbb=_dFcMx.bpB;
    if(_dFcAl)h+='<div style="font-size:10px;color:#4a7c59;background:#f1f8f3;border:1px solid #cfe3d5;border-radius:5px;padding:6px 10px;margin-bottom:8px">Dal '+MONTH_NAMES.IT[DEMOLT_FCALIGN_MONTH]+' '+DEMOLT_FCALIGN_YEAR+' le fasce <b>% completamento (DCC eseguiti)</b> dei FC sono <b>allineate a quelle del negozio</b> ('+demoltBandLbl(_dbb,0)+' / '+demoltBandLbl(_dbb,1)+' / '+demoltBandLbl(_dbb,2)+'): si modificano nella matrice Negozio, asse «% completamento». Le fasce % invio e i valori della griglia restano quelli qui sotto.</div>';
    else h+='<div style="font-size:10px;color:#a07d2c;background:#fff8ee;border:1px solid #f0e2c4;border-radius:5px;padding:6px 10px;margin-bottom:8px">Dal '+MONTH_NAMES.IT[DEMOLT_FCALIGN_MONTH]+' '+DEMOLT_FCALIGN_YEAR+' le fasce <b>% completamento (DCC eseguiti)</b> dei FC saranno allineate a quelle del negozio; fino ad allora valgono le soglie sotto.</div>';
    h+='<div style="font-size:10px;font-weight:700;color:#6b6560;text-align:center;margin:6px 0 2px">% COMPLETAMENTO (asse orizzontale) →</div>';
    h+='<table style="width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 8px"><thead><tr><th style="width:130px;font-size:9px;font-weight:700;color:#6b6560;padding:3px 8px;text-align:right;white-space:nowrap;vertical-align:bottom">% INVIO<br>(asse verticale) ↓</th>';
    for(var _dc=0;_dc<3;_dc++)h+='<th style="font-size:9px;font-weight:700;color:#8a8680;padding:3px 8px;text-align:center">'+demoltBandLbl(_dbb,_dc)+'</th>';
    h+='</tr></thead><tbody>';
    [2,1,0].forEach(function(_dai){
      h+='<tr><td style="font-size:9px;color:#6b6560;font-weight:700;padding:3px 8px;text-align:right;white-space:nowrap">'+demoltBandLbl(_dab,_dai)+'</td>';
      for(var _dc2=0;_dc2<3;_dc2++)h+='<td style="padding:2px;text-align:center"><input class="cfg-input dem-fc-cell" type="number" data-demr="'+_dai+'" data-demc="'+_dc2+'" value="'+Math.round(DEMOLT_MATRIX_FC.grid[_dai][_dc2]*100)+'" step="1" min="0" max="100" style="width:62px;text-align:center"></td>';
      h+='</tr>';
    });
    h+='</tbody></table>';
    h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>invio</b> (%, bassa→alta)</div><div style="display:flex;gap:6px;margin-bottom:6px">';
    for(var _di=0;_di<2;_di++)h+='<input class="cfg-input dem-fc-bandA" type="number" data-i="'+_di+'" value="'+Math.round(_dab[_di]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
    h+='</div>';
    h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>completamento</b> (%, bassa→alta)</div><div style="display:flex;gap:6px;margin-bottom:8px">';
    for(var _di2=0;_di2<2;_di2++)h+='<input class="cfg-input dem-fc-bandB" type="number" data-i="'+_di2+'" value="'+Math.round(_dbb[_di2]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center'+(_dFcAl?';background:#f1efe9;color:#8a8680':'')+'"'+(_dFcAl?' disabled title="Allineata alla fascia del negozio"':'')+'>';
    h+='</div></div>';
    // Malattia FC+VM
    h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">&#129298; Malattia &mdash; FC + VM (Consuntivo)</div>';
    h+='<div style="font-size:10px;color:#8a8680;margin-bottom:12px">Soglie giorni assenza per riduzione premio. Stessi parametri del mensile.</div>';
    h+='<div class="cfg-row"><span class="cfg-label">Giorni per 50%</span><input class="cfg-input" type="number" id="sick50_fcvm" value="'+SICK_50+'" min="1" max="30"></div>';
    h+='<div class="cfg-row"><span class="cfg-label">Giorni per 0%</span><input class="cfg-input" type="number" id="sick0_fcvm" value="'+SICK_0+'" min="1" max="31"></div>';
    h+='<div style="font-size:10px;color:#8a8680;margin-top:8px;padding:8px 12px;background:#faf9f7;border-radius:5px;border:1px solid #e5e1db">Assenze &ge; <b>'+SICK_50+'gg</b> → 50% del premio &nbsp;&#183;&nbsp; Assenze &ge; <b>'+SICK_0+'gg</b> → 0%</div></div>';
    document.getElementById("p3").innerHTML=h+cfgRatesSectionHtml()+cfgRulesSectionHtml();cfgRatesBind();cfgRulesBind();
    // Bindings
    var selM=document.getElementById("cfgMonth2");
    if(selM)selM.onchange=function(){CFG_MONTH=parseInt(this.value);markDirty();updateHeader();rC();rT();};
    var inpY=document.getElementById("cfgYearFcvm");
    if(inpY)inpY.onchange=function(){CFG_YEAR=parseInt(this.value)||2026;markDirty();updateHeader();rT();};
    var inpPdf=document.getElementById("cfgPdfPathFcvm");
    if(inpPdf)inpPdf.onchange=function(){CFG_PDF_PATH=this.value.trim();markDirty();};
    var inp100=document.getElementById("fcvm_soglia100");
    if(inp100)inp100.onchange=function(){FCVM_PARAMS.soglia100=Math.max(0.5,Math.min(1,parseFloat(this.value)/100));markDirty();rC();rT();};
    var inp60=document.getElementById("fcvm_soglia60");
    if(inp60)inp60.onchange=function(){FCVM_PARAMS.soglia60=Math.max(0.5,Math.min(0.999,parseFloat(this.value)/100));markDirty();rC();rT();};
    var inpPct=document.getElementById("fcvm_pct60");
    if(inpPct)inpPct.onchange=function(){FCVM_PARAMS.pct60=Math.max(0.01,Math.min(0.99,parseFloat(this.value)/100));markDirty();rC();rT();};
    var inpS50f=document.getElementById("sick50_fcvm");
    if(inpS50f)inpS50f.onchange=function(){SICK_50=parseInt(this.value)||1;markDirty();rC();rT();};
    var inpS0f=document.getElementById("sick0_fcvm");
    if(inpS0f)inpS0f.onchange=function(){SICK_0=parseInt(this.value)||2;markDirty();rC();rT();};
    cfgSubMatrixBind();
  // SAS matrix bindings (celle + soglie fasce + etichetta velocità) — condivisi col mensile
    var _svlF=document.getElementById("sasVelLabel");if(_svlF)_svlF.onchange=function(){SAS_MATRIX.velLabel=this.value;markDirty();};
    document.querySelectorAll(".sas-cell").forEach(function(inp){inp.onchange=function(){
      var r=parseInt(inp.getAttribute("data-sasr")),c=parseInt(inp.getAttribute("data-sasc")),v=parseFloat(inp.value);
      if(isNaN(v))return;SAS_MATRIX.grid[r][c]=Math.max(0,Math.min(1,v/100));markDirty();rC();}});
    document.querySelectorAll(".sas-accband").forEach(function(inp){inp.onchange=function(){
      var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
      if(isNaN(v))return;SAS_MATRIX.accBands[i]=v/100;markDirty();rC();}});
    document.querySelectorAll(".sas-velband").forEach(function(inp){inp.onchange=function(){
      var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
      if(isNaN(v))return;SAS_MATRIX.velBands[i]=v/100;markDirty();rC();}});
    // Coefficiente Inventari — Area (FC) matrix bindings
    document.querySelectorAll(".dem-fc-cell").forEach(function(inp){inp.onchange=function(){
      var r=parseInt(inp.getAttribute("data-demr")),c=parseInt(inp.getAttribute("data-demc")),v=parseFloat(inp.value);
      if(isNaN(v))return;DEMOLT_MATRIX_FC.grid[r][c]=Math.max(0,Math.min(1,v/100));markDirty();}});
    document.querySelectorAll(".dem-fc-bandA").forEach(function(inp){inp.onchange=function(){
      var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
      if(isNaN(v))return;DEMOLT_MATRIX_FC.bpA[i]=v/100;markDirty();rT();}});
    document.querySelectorAll(".dem-fc-bandB").forEach(function(inp){inp.onchange=function(){
      var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
      if(isNaN(v))return;DEMOLT_MATRIX_FC.bpB[i]=v/100;markDirty();rT();}});
    return;
  }
  // In seasonal mode, show only Periodo/Output + Seasonal Config
  if(PRIZE_MODE==="seasonal"){
    var h='<div style="font-size:12px;color:#6b6560;margin-bottom:14px"><b>Modifiche immediate.</b> Salva per esportare.</div>';
    h+='<div style="margin-bottom:16px"><button class="exp-btn primary" onclick="saveConfig()" style="margin-right:8px">&#128190; Salva Configurazione</button><label class="exp-btn" style="cursor:pointer;display:inline-block">&#128194; Carica Configurazione<input type="file" accept=".json" onchange="loadConfig(event)" style="display:none"></label></div>';
    // Periodo e Output (always needed)
    h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83d\udcc5 Periodo e Output</div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Stagione</span><span style="font-size:9px;color:#a09a92">Stagione di riferimento per lettere, export e PDF</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><select id="cfgSeason" class="cfg-input" style="width:130px;padding:4px 6px">';
    h+='<option value="SS"'+(CFG_SEASON==="SS"?" selected":"")+'>SS \u2014 Spring/Summer</option>';
    h+='<option value="FW"'+(CFG_SEASON==="FW"?" selected":"")+'>FW \u2014 Fall/Winter</option>';
    h+='</select></div></div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Anno</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" id="cfgYear" value="'+CFG_YEAR+'" min="2024" max="2030" step="1"></div></div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Percorso base PDF</span><span style="font-size:9px;color:#a09a92">I PDF verranno salvati in: percorso/'+getPdfSubfolder().prev+'/ e /'+getPdfSubfolder().cons+'/</span></div>';
    h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:260px" type="text" id="cfgPdfPath" value="'+esc(CFG_PDF_PATH)+'" placeholder="C:\\Boggi\\Incentivi\\"></div></div>';
    h+='<div style="font-size:10px;color:#a09a92;margin-top:6px">Stagione attiva: <b style="color:#4e4b48">'+getMonthYearLabel()+'</b> \u2014 Cartelle: <b style="color:#4e4b48">'+getPdfSubfolder().prev+'/ &nbsp;|&nbsp; '+getPdfSubfolder().cons+'/</b></div></div>';
  // === SEASONAL CONFIG SECTION ===
  h+='<div class="wg" style="margin-bottom:20px;margin-top:24px"><div class="wg-title">\ud83c\udfc6 Seasonal Bonus &mdash; Configurazione</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:12px">Parametri per il calcolo dell\u2019incentivo semestrale SM/VSM. La somma dei pesi KPI deve essere 100%.</div>';

  // Base %
  h+='<div style="font-size:11px;font-weight:700;color:#c9a96e;margin:8px 0 6px;text-transform:uppercase;letter-spacing:1px">Base</div>';
  h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">% Retrib. semestrale (base)</span><span style="font-size:9px;color:#a09a92">Default 20% &mdash; massimo raggiungibile 30%</span></div>';
  h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" id="seas_basePct" value="'+(SEAS_CFG.basePct*100).toFixed(1)+'" step="0.5" min="1" max="50"><span style="font-size:10px;color:#8a8680">%</span></div></div>';
  h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Target Accuracy</span><span style="font-size:9px;color:#a09a92">Default 99% &mdash; obiettivo di accuratezza (KPI Accuracy e lettere seasonal)</span></div>';
  h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" id="seas_accTarget" value="'+(SEAS_CFG.accTarget*100).toFixed(1)+'" step="0.1" min="1" max="100"><span style="font-size:10px;color:#8a8680">%</span></div></div>';

  // KPI weights + thresholds
  h+='<div style="font-size:11px;font-weight:700;color:#5b6abf;margin:14px 0 6px;text-transform:uppercase;letter-spacing:1px">KPI &mdash; Pesi e Soglie</div>';
  h+='<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed"><colgroup><col style="width:40%"><col style="width:18%"><col style="width:28%"><col style="width:14%"></colgroup><thead><tr style="background:#f5f2ee">';
  h+='<th style="text-align:left;padding:6px 10px;font-weight:700;color:#6b6560">KPI</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Peso (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Soglia raggiungimento (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Peso attuale</th>';
  h+='</tr></thead><tbody>';
  var seasWeightSum=0;
  SEAS_CFG.kpi.forEach(function(kdef,ki){
    seasWeightSum+=kdef.weight;
    h+='<tr style="background:'+(ki%2?"#faf9f7":"#fff")+'">';
    h+='<td style="padding:6px 10px;font-weight:600">'+esc(kdef.label)+'</td>';
    h+='<td style="padding:4px 6px;text-align:center"><input class="cfg-input seas-kw" style="width:65px;text-align:center" type="number" data-ki="'+ki+'" data-kfield="weight" value="'+(kdef.weight*100).toFixed(1)+'" step="0.5" min="0" max="100"></td>';
    h+='<td style="padding:4px 6px;text-align:center"><input class="cfg-input seas-ks" style="width:65px;text-align:center" type="number" data-ki="'+ki+'" data-kfield="threshold" value="'+(kdef.threshold*100).toFixed(1)+'" step="0.5" min="0" max="100"></td>';
    h+='<td style="padding:6px 10px;text-align:center;font-weight:700;color:#5b6abf" id="seas_kw_disp_'+ki+'">'+(kdef.weight*100).toFixed(0)+'%</td>';
    h+='</tr>';
  });
  var wSumPct=Math.round(seasWeightSum*100);
  h+='<tr style="background:#f0ece8"><td style="padding:6px 10px;font-weight:700">TOTALE</td><td colspan="2"></td>';
  h+='<td style="padding:6px 10px;text-align:center;font-weight:800;color:'+(wSumPct===100?'#2d7a3a':'#c0392b')+'" id="seas_wsum">'+wSumPct+'%</td></tr>';
  h+='</tbody></table></div>';

  // KPI No SAS section
  h+='<div style="font-size:11px;font-weight:700;color:#5b6abf;margin:18px 0 6px;text-transform:uppercase;letter-spacing:1px">KPI &mdash; Pesi e Soglie NO SAS</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:6px">Configurazione alternativa per store con flag <b>No SAS</b> attivo. Il peso SAS viene ridistribuito tra gli altri KPI.</div>';
  h+='<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed"><colgroup><col style="width:40%"><col style="width:18%"><col style="width:28%"><col style="width:14%"></colgroup><thead><tr style="background:#f5f2ee">';
  h+='<th style="text-align:left;padding:6px 10px;font-weight:700;color:#6b6560">KPI</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Peso (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Soglia raggiungimento (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Peso attuale</th>';
  h+='</tr></thead><tbody>';
  var seasNsWeightSum=0;
  SEAS_CFG.kpi_nosas.forEach(function(kdef,ki){
    seasNsWeightSum+=kdef.weight;
    var isSas=kdef.k==="sas";
    h+='<tr style="background:'+(ki%2?'#faf9f7':'#fff')+';opacity:'+(isSas?'0.35':'1')+'">';
    h+='<td style="padding:6px 10px;font-weight:600">'+esc(kdef.label)+(isSas?' <span style="font-size:9px;color:#a09a92">(disattivato)</span>':'')+'</td>';
    h+='<td style="padding:4px 6px;text-align:center"><input class="cfg-input seas-kw-ns" style="width:65px;text-align:center" type="number" data-ki="'+ki+'" data-kfield="weight" value="'+(kdef.weight*100).toFixed(1)+'" step="0.5" min="0" max="100"'+(isSas?' disabled':'')+' ></td>';
    h+='<td style="padding:4px 6px;text-align:center"><input class="cfg-input seas-ks-ns" style="width:65px;text-align:center" type="number" data-ki="'+ki+'" data-kfield="threshold" value="'+(kdef.threshold*100).toFixed(1)+'" step="0.5" min="0" max="100"'+(isSas?' disabled':'')+' ></td>';
    h+='<td style="padding:6px 10px;text-align:center;font-weight:700;color:#5b6abf" id="seas_kw_disp_ns_'+ki+'">'+(kdef.weight*100).toFixed(0)+'%</td>';
    h+='</tr>';
  });
  var nsWSum=Math.round(seasNsWeightSum*100);
  h+='<tr style="background:#f0ece8"><td style="padding:6px 10px;font-weight:700">TOTALE</td><td colspan="2"></td>';
  h+='<td style="padding:6px 10px;text-align:center;font-weight:800;color:'+(nsWSum===100?'#2d7a3a':'#c0392b')+'" id="seas_wsum_ns">'+nsWSum+'%</td></tr>';
  h+='</tbody></table></div>';

  // KPI No Accuracy section
  h+='<div style="font-size:11px;font-weight:700;color:#5b6abf;margin:18px 0 6px;text-transform:uppercase;letter-spacing:1px">KPI &mdash; Pesi e Soglie NO ACCURACY</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:6px">Configurazione alternativa per store con flag <b>No Accuracy</b> attivo. Il peso Accuracy (disattivato) non viene ridistribuito automaticamente.</div>';
  h+='<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed"><colgroup><col style="width:40%"><col style="width:18%"><col style="width:28%"><col style="width:14%"></colgroup><thead><tr style="background:#f5f2ee">';
  h+='<th style="text-align:left;padding:6px 10px;font-weight:700;color:#6b6560">KPI</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Peso (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Soglia raggiungimento (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Peso attuale</th>';
  h+='</tr></thead><tbody>';
  var seasNaWeightSum=0;
  SEAS_CFG.kpi_noacc.forEach(function(kdef,ki){
    seasNaWeightSum+=kdef.weight;
    var isAcc=kdef.k==="acc";
    h+='<tr style="background:'+(ki%2?'#faf9f7':'#fff')+';opacity:'+(isAcc?'0.35':'1')+'">';
    h+='<td style="padding:6px 10px;font-weight:600">'+esc(kdef.label)+(isAcc?' <span style="font-size:9px;color:#a09a92">(disattivato)</span>':'')+'</td>';
    h+='<td style="padding:4px 6px;text-align:center"><input class="cfg-input seas-kw-na" style="width:65px;text-align:center" type="number" data-ki="'+ki+'" data-kfield="weight" value="'+(kdef.weight*100).toFixed(1)+'" step="0.5" min="0" max="100"'+(isAcc?' disabled':'')+' ></td>';
    h+='<td style="padding:4px 6px;text-align:center"><input class="cfg-input seas-ks-na" style="width:65px;text-align:center" type="number" data-ki="'+ki+'" data-kfield="threshold" value="'+(kdef.threshold*100).toFixed(1)+'" step="0.5" min="0" max="100"'+(isAcc?' disabled':'')+' ></td>';
    h+='<td style="padding:6px 10px;text-align:center;font-weight:700;color:#5b6abf" id="seas_kw_disp_na_'+ki+'">'+(kdef.weight*100).toFixed(0)+'%</td>';
    h+='</tr>';
  });
  var naWSum=Math.round(seasNaWeightSum*100);
  h+='<tr style="background:#f0ece8"><td style="padding:6px 10px;font-weight:700">TOTALE</td><td colspan="2"></td>';
  h+='<td style="padding:6px 10px;text-align:center;font-weight:800;color:'+(naWSum===100?'#2d7a3a':'#c0392b')+'" id="seas_wsum_na">'+naWSum+'%</td></tr>';
  h+='</tbody></table></div>';

  // KPI Brian & Barry (SM/VSM Italia, da FW26)
  var bbActive=REGION==="italia"&&seasBBPeriodActive();
  h+='<div style="font-size:11px;font-weight:700;color:#5b6abf;margin:18px 0 6px;text-transform:uppercase;letter-spacing:1px">KPI &mdash; Pesi e Soglie BRIAN &amp; BARRY / DOUBLE B</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:6px">Per SM/VSM dei negozi <b>Brian &amp; Barry</b> e <b>Double B</b> (Italia, dalla stagione <b>FW26</b>): 3 KPI dedicati (Shopper Yield, Subscription Rate, UPT). Restano il &ldquo;cancello&rdquo; dello step 2 il moltiplicatore Fatturato (turnover) e il moltiplicatore Inventario, come per i negozi Boggi. '+(bbActive?'<b style="color:#2d7a3a">Regola attiva per questa stagione/regione.</b>':'<b style="color:#a09a92">Non attiva ora (serve regione Italia e stagione FW26 o successive).</b>')+'</div>';
  h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Store ID Brian &amp; Barry</span><span style="font-size:9px;color:#a09a92">Intervallo di store id (inclusi) a cui si applicano i KPI dedicati</span></div>';
  h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:70px" type="number" id="seas_bbFrom" value="'+(SEAS_CFG.bbFrom||5000)+'" step="1" min="0"><span style="font-size:10px;color:#8a8680">&ndash;</span><input class="cfg-input" style="width:70px" type="number" id="seas_bbTo" value="'+(SEAS_CFG.bbTo||5100)+'" step="1" min="0"></div></div>';
  h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Store ID Double B</span><span style="font-size:9px;color:#a09a92">Intervallo di store id (inclusi): stessi KPI e stessi pesi di Brian &amp; Barry</span></div>';
  h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:70px" type="number" id="seas_dbFrom" value="'+(SEAS_CFG.dbFrom||6000)+'" step="1" min="0"><span style="font-size:10px;color:#8a8680">&ndash;</span><input class="cfg-input" style="width:70px" type="number" id="seas_dbTo" value="'+(SEAS_CFG.dbTo||6999)+'" step="1" min="0"></div></div>';
  h+='<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed"><colgroup><col style="width:40%"><col style="width:18%"><col style="width:28%"><col style="width:14%"></colgroup><thead><tr style="background:#f5f2ee">';
  h+='<th style="text-align:left;padding:6px 10px;font-weight:700;color:#6b6560">KPI</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Peso (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Soglia raggiungimento (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Peso attuale</th>';
  h+='</tr></thead><tbody>';
  var seasBbWeightSum=0;
  (SEAS_CFG.kpi_bb||[]).forEach(function(kdef,ki){
    seasBbWeightSum+=kdef.weight;
    h+='<tr style="background:'+(ki%2?'#faf9f7':'#fff')+'">';
    h+='<td style="padding:6px 10px;font-weight:600">'+esc(kdef.label)+'</td>';
    h+='<td style="padding:4px 6px;text-align:center"><input class="cfg-input seas-kw-bb" style="width:65px;text-align:center" type="number" data-ki="'+ki+'" data-kfield="weight" value="'+(kdef.weight*100).toFixed(1)+'" step="0.5" min="0" max="100"></td>';
    h+='<td style="padding:4px 6px;text-align:center"><input class="cfg-input seas-ks-bb" style="width:65px;text-align:center" type="number" data-ki="'+ki+'" data-kfield="threshold" value="'+(kdef.threshold*100).toFixed(1)+'" step="0.5" min="0" max="100"></td>';
    h+='<td style="padding:6px 10px;text-align:center;font-weight:700;color:#5b6abf" id="seas_kw_disp_bb_'+ki+'">'+(kdef.weight*100).toFixed(0)+'%</td>';
    h+='</tr>';
  });
  var bbWSum=Math.round(seasBbWeightSum*100);
  h+='<tr style="background:#f0ece8"><td style="padding:6px 10px;font-weight:700">TOTALE</td><td colspan="2"></td>';
  h+='<td style="padding:6px 10px;text-align:center;font-weight:800;color:'+(bbWSum===100?'#2d7a3a':'#c0392b')+'" id="seas_wsum_bb">'+bbWSum+'%</td></tr>';
  h+='</tbody></table></div>';

  // Molt Turnover table
  h+='<div style="font-size:11px;font-weight:700;color:#cf8b4e;margin:18px 0 6px;text-transform:uppercase;letter-spacing:1px">Molt. Turnover &mdash; scostamento fatturato (%)</div>';
  h+='<div style="font-size:9px;color:#a09a92;margin-bottom:6px">Scostamento = (Consuntivo &minus; Budget) / Budget &times; 100</div>';
  h+=_seasMoltTable('turnover', SEAS_CFG.molt_turnover);

  // Molt Inventario table
  h+='<div style="font-size:11px;font-weight:700;color:#5ba4cf;margin:18px 0 6px;text-transform:uppercase;letter-spacing:1px">Molt. Inventario &mdash; incidenza differenza negativa inventariale (%)</div>';
  h+='<div style="font-size:9px;color:#a09a92;margin-bottom:6px">Valore = Difference on Cogs dal file Inventory Monitor. Negativo = merce mancante. Positivo = eccedenza (&rarr; coeff 1).</div>';
  h+=_seasMoltTable('inventario', SEAS_CFG.molt_inventario);
  h+='</div>';


  // --- Close seasonal early-return path ---
  document.getElementById("p3").innerHTML=h+cfgRatesSectionHtml()+cfgRulesSectionHtml();cfgRatesBind();cfgRulesBind();
  // Seasonal-only bindings
  var seasBase2=document.getElementById("seas_basePct");
  if(seasBase2)seasBase2.onchange=function(){SEAS_CFG.basePct=parseFloat(this.value)/100||0.2;markDirty();autoSave();rC();};
  var seasAcc2=document.getElementById("seas_accTarget");
  if(seasAcc2)seasAcc2.onchange=function(){SEAS_CFG.accTarget=parseFloat(this.value)/100||0.99;markDirty();autoSave();rC();};
  document.querySelectorAll(".seas-kw").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi[ki])return;
    SEAS_CFG.kpi[ki].weight=parseFloat(inp.value)/100||0;
    markDirty();autoSave();
    var sum=0;SEAS_CFG.kpi.forEach(function(k){sum+=k.weight;});
    var sp=Math.round(sum*100);
    var el=document.getElementById("seas_wsum");
    if(el){el.textContent=sp+"%";el.style.color=sp===100?"#2d7a3a":"#c0392b";}
    var disp=document.getElementById("seas_kw_disp_"+ki);
    if(disp)disp.textContent=(SEAS_CFG.kpi[ki].weight*100).toFixed(0)+"%";
    rC();
  };});
  document.querySelectorAll(".seas-kw-ns").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi_nosas[ki])return;
    SEAS_CFG.kpi_nosas[ki].weight=parseFloat(inp.value)/100||0;
    markDirty();autoSave();
    var sum=0;SEAS_CFG.kpi_nosas.forEach(function(k){sum+=k.weight;});
    var sp=Math.round(sum*100);
    var el=document.getElementById("seas_wsum_ns");
    if(el){el.textContent=sp+"%";el.style.color=sp===100?"#2d7a3a":"#c0392b";}
    var disp=document.getElementById("seas_kw_disp_ns_"+ki);
    if(disp)disp.textContent=(SEAS_CFG.kpi_nosas[ki].weight*100).toFixed(0)+"%";
    rC();
  };});
  document.querySelectorAll(".seas-ks").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi[ki])return;
    SEAS_CFG.kpi[ki].threshold=parseFloat(inp.value)/100||0.995;
    markDirty();autoSave();rC();
  };});
  document.querySelectorAll(".seas-ks-ns").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi_nosas[ki])return;
    SEAS_CFG.kpi_nosas[ki].threshold=parseFloat(inp.value)/100||0.995;
    markDirty();autoSave();rC();
  };});
  document.querySelectorAll(".seas-kw-na").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi_noacc[ki])return;
    SEAS_CFG.kpi_noacc[ki].weight=parseFloat(inp.value)/100||0;
    markDirty();autoSave();
    var sum=0;SEAS_CFG.kpi_noacc.forEach(function(k){sum+=k.weight;});
    var sp=Math.round(sum*100);
    var el=document.getElementById("seas_wsum_na");
    if(el){el.textContent=sp+"%";el.style.color=sp===100?"#2d7a3a":"#c0392b";}
    var disp=document.getElementById("seas_kw_disp_na_"+ki);
    if(disp)disp.textContent=(SEAS_CFG.kpi_noacc[ki].weight*100).toFixed(0)+"%";
    rC();
  };});
  document.querySelectorAll(".seas-ks-na").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi_noacc[ki])return;
    SEAS_CFG.kpi_noacc[ki].threshold=parseFloat(inp.value)/100||0.995;
    markDirty();autoSave();rC();
  };});
  // KPI Brian & Barry: pesi, soglie, intervallo store id
  document.querySelectorAll(".seas-kw-bb").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi_bb[ki])return;
    SEAS_CFG.kpi_bb[ki].weight=parseFloat(inp.value)/100||0;
    markDirty();autoSave();
    var sum=0;SEAS_CFG.kpi_bb.forEach(function(k){sum+=k.weight;});
    var sp=Math.round(sum*100);
    var el=document.getElementById("seas_wsum_bb");
    if(el){el.textContent=sp+"%";el.style.color=sp===100?"#2d7a3a":"#c0392b";}
    var disp=document.getElementById("seas_kw_disp_bb_"+ki);
    if(disp)disp.textContent=(SEAS_CFG.kpi_bb[ki].weight*100).toFixed(0)+"%";
    rC();
  };});
  document.querySelectorAll(".seas-ks-bb").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi_bb[ki])return;
    SEAS_CFG.kpi_bb[ki].threshold=parseFloat(inp.value)/100||0.995;
    markDirty();autoSave();rC();
  };});
  var bbRangeFields={seas_bbFrom:["bbFrom",5000],seas_bbTo:["bbTo",5100],seas_dbFrom:["dbFrom",6000],seas_dbTo:["dbTo",6999]};
  Object.keys(bbRangeFields).forEach(function(id){
    var el=document.getElementById(id);if(!el)return;
    el.onchange=function(){
      var key=bbRangeFields[id][0],v=parseInt(this.value,10);
      if(isNaN(v)||v<0){this.value=SEAS_CFG[key]||bbRangeFields[id][1];return;}
      SEAS_CFG[key]=v;
      markDirty();autoSave();rC();
    };
  });
  document.querySelectorAll(".seas-molt-coeff").forEach(function(inp){inp.onchange=function(){
    var tbl=inp.getAttribute("data-tbl"),idx=parseInt(inp.getAttribute("data-idx"));
    var t=tbl==="turnover"?SEAS_CFG.molt_turnover:SEAS_CFG.molt_inventario;
    if(t[idx])t[idx].coeff=parseFloat(inp.value)||0;
    markDirty();autoSave();rC();
  };});
  document.querySelectorAll(".seas-molt-from,.seas-molt-to").forEach(function(inp){inp.onchange=function(){
    var tbl=inp.getAttribute("data-tbl"),idx=parseInt(inp.getAttribute("data-idx")),fld=inp.getAttribute("data-fld");
    var t=tbl==="turnover"?SEAS_CFG.molt_turnover:SEAS_CFG.molt_inventario;
    if(t[idx]){
      var v=parseFloat(inp.value);
      if(!isNaN(v)){
        // Per inventario: l'input è in % (es. -0.50), salviamo raw (/100 → -0.005)
        t[idx][fld]=(tbl==="inventario")?v/100:v;
      }
      t[idx].label=_seasRangeLabel(t[idx]);
    }
    markDirty();autoSave();
  };});
  var selSeas=document.getElementById("cfgSeason");if(selSeas)selSeas.onchange=function(){CFG_SEASON=this.value;markDirty();updateHeader();rC();rT();};
  var selM2=document.getElementById("cfgMonth");if(selM2)selM2.onchange=function(){CFG_MONTH=parseInt(this.value);markDirty();updateHeader();rC();rT();};
  var inpY2=document.getElementById("cfgYear");if(inpY2)inpY2.onchange=function(){CFG_YEAR=parseInt(this.value)||2026;markDirty();updateHeader();rT();};
  var inpP2=document.getElementById("cfgPdfPath");if(inpP2)inpP2.onchange=function(){CFG_PDF_PATH=this.value.trim();markDirty();rT();};
  return; // end seasonal early path
  }

  var h='<div style="font-size:12px;color:#6b6560;margin-bottom:14px"><b>Modifiche immediate.</b> Salva per esportare.</div>';
  h+='<div style="margin-bottom:16px"><button class="exp-btn primary" onclick="saveConfig()" style="margin-right:8px">&#128190; Salva Configurazione</button><label class="exp-btn" style="cursor:pointer;display:inline-block">&#128194; Carica Configurazione<input type="file" accept=".json" onchange="loadConfig(event)" style="display:none"></label></div>';
  // === PERIODO E PERCORSO PDF ===
  h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83d\udcc5 Periodo e Output</div>';
  h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Mese</span><span style="font-size:9px;color:#a09a92">Mese di riferimento per lettere, export e PDF</span></div>';
  h+='<div style="display:flex;align-items:center;gap:4px"><select id="cfgMonth" class="cfg-input" style="width:130px;padding:4px 6px">';
  for(var mi=1;mi<=12;mi++){h+='<option value="'+mi+'"'+(mi===CFG_MONTH?' selected':'')+'>'+mi+' - '+MONTH_NAMES.IT[mi]+'</option>'}
  h+='</select></div></div>';
  h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Anno</span></div>';
  h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" id="cfgYear" value="'+CFG_YEAR+'" min="2024" max="2030" step="1"></div></div>';
  h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">Percorso base PDF</span><span style="font-size:9px;color:#a09a92">Es: C:\\Boggi\\Incentivi\\ \u2014 i PDF verranno salvati in: percorso/'+getPdfSubfolder().base+'/Preventivo/ e /Consuntivo/</span></div>';
  h+='<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:260px" type="text" id="cfgPdfPath" value="'+esc(CFG_PDF_PATH)+'" placeholder="C:\\Boggi\\Incentivi\\"></div></div>';
  h+='<div style="font-size:10px;color:#a09a92;margin-top:6px">Periodo attivo: <b style="color:#4e4b48">'+getMonthYearLabel()+'</b> \u2014 Cartella: <b style="color:#4e4b48">'+getPdfSubfolder().base+'/</b></div></div>';

  h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83d\udcca Parametri di Calcolo</div>';
  h+='<div style="font-size:11px;font-weight:700;color:#c9a96e;margin:8px 0 6px;text-transform:uppercase;letter-spacing:1px">Budget</div>';
  h+=pRow("bdg100","Soglia 100% Store","Soglia % fatturato negozio per riconoscere il premio BDG pieno",PARAMS.bdg100*100,"%",0.01)+pRow("kpi100","Soglia 100% KPI","Soglia per riconoscere raggiunto il target di SY, Privilege e QTY (es. 99,5% = accetta 99,5% del target)",PARAMS.kpi100*100,"%",0.01)+pRow("bdg60","Soglia ridotto","Paracadute: % minima fatturato per erogare il premio ridotto (store normali: richiede SY CY > SY LY; Dept Store: richiede QTY target raggiunto)",PARAMS.bdg60*100,"%",0.01)+pRow("bdg60mult","Molt. ridotto","Paracadute — % del massimale erogata: prima linea se SY CY > SY LY, Dept Store se target QTY raggiunto",PARAMS.bdg60mult*100,"%",0.01)+pRow("workgamePct","Workgame (% BDG)","Bonus manuale come % del premio BDG personale",(PARAMS.workgamePct||0)*100,"%",0.1);
  h+=cfgSubMatrixHtml();
  var _retired=subNewActive()?' <span style="font-weight:400;text-transform:none;letter-spacing:0;color:#a09a92">\u2014 non pi\u00f9 un premio a s\u00e9 nel periodo corrente (vale per i mesi fino a dicembre 2026)</span>':'';
  h+='<div style="font-size:11px;font-weight:700;color:#8b7ec8;margin:12px 0 6px;text-transform:uppercase;letter-spacing:1px">Digital'+_retired+'</div>';
  h+=pRow("digMinClassic","% min Digital Classico","Soglia digitale per store classici",PARAMS.digMinClassic*100,"%",0.01)+pRow("digMinMobility","% min Digital Mobilit\u00e0","Soglia digitale per store mobilit\u00e0",PARAMS.digMinMobility*100,"%",0.01)+pRow("digPct","Premio (% BDG)","",PARAMS.digPct*100,"%",0.01);
  // Sezione negozi mobilità con % target per-store
  var mobStores=Object.keys(STORE_FLAGS).filter(function(sid){return STORE_FLAGS[sid]&&STORE_FLAGS[sid].digType==="mobility";});
  if(mobStores.length>0){
    h+='<div style="margin-top:10px;border:1px solid #e5e1db;border-radius:6px;overflow:hidden">';
    h+='<div id="digMobHdr" style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;background:#f5f2ee;cursor:pointer" onclick="toggleDigMob()">';
    h+='<span style="font-size:11px;font-weight:700;color:#8b7ec8">% Target Digital Mobilità per Negozio</span>';
    h+='<span id="digMobArr" style="color:#8b7ec8;font-size:12px">▾</span></div>';
    h+='<div id="digMobBody" style="display:block;padding:10px 14px">';
    h+=''; // aperto di default per visibilità immediata
    var MOB_STD=0.10;
    h+='<div style="font-size:10px;color:#8a8680;margin-bottom:10px">Soglia % digitale individuale per negozio. Se non impostata usa il valore globale Mobilit\u00e0 ('+fPct(PARAMS.digMinMobility)+').</div>';
    mobStores.sort().forEach(function(sid){
      var sf=STORE_FLAGS[sid];
      var storeName=function(){var n="";E.forEach(function(e){if(String(e.si)===sid&&e.s){n=e.s;}}); return n||("Store "+sid);}();
      var curVal=sf.digMinMob!=null?sf.digMinMob*100:null;
      var isStd=curVal!=null&&Math.abs(curVal-10)<0.01;
      h+='<div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid #f0ece8">';
      var cleanName=storeName.replace(new RegExp('^'+sid+'\\s*'),'').trim();
      h+='<div style="flex:1;font-size:11px;color:#4e4b48;font-weight:600">'+esc(sid)+' '+esc(cleanName)+'</div>';
      h+='<div style="display:flex;align-items:center;gap:6px">';
      h+='<input type="number" data-digmob="'+sid+'" value="'+(curVal!=null?curVal.toFixed(2):"")+'" placeholder="'+fPct(PARAMS.digMinMobility)+'" min="0" max="100" step="0.5" style="width:90px;padding:4px 8px;border:1px solid '+(curVal!=null?(isStd?'#8b7ec8':'#2d7a3a'):'#d5d0c8')+';border-radius:4px;font-size:11px;text-align:right;font-family:inherit;background:'+(curVal!=null?(isStd?'#f5f0ff':'#f0faf2'):'#fff')+'">';
      h+='<span style="font-size:11px;color:#6b6560">%</span>';
      h+='<button onclick="resetDigMob(\''+sid+'\')" style="font-size:10px;color:#cf5b5b;border:none;background:none;cursor:pointer;padding:2px 4px" title="Ripristina valore globale">\u2715</button>';
      h+='</div></div>';
    });
    h+='</div></div>';
  }
  h+='<div style="font-size:11px;font-weight:700;color:#5ba4cf;margin:12px 0 6px;text-transform:uppercase;letter-spacing:1px">SY'+_retired+'</div>';
  h+=pRow("syPct","% RLM","",PARAMS.syPct*100,"%",0.01);
  h+='<div style="font-size:11px;font-weight:700;color:#5bb98c;margin:12px 0 6px;text-transform:uppercase;letter-spacing:1px">Privilege'+_retired+'</div>';
  h+=pRow("privPct","% RLM","",PARAMS.privPct*100,"%",0.01);
  h+='<div style="font-size:11px;font-weight:700;color:#d4a94e;margin:12px 0 6px;text-transform:uppercase;letter-spacing:1px">SAS</div>';
  if(sasNewActive()){
    // NUOVA logica (da Luglio 2026): matrice accettazione (verticale) \u00d7 velocit\u00e0 (orizzontale)
    h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">% del valore SAS del negozio riconosciuta nel fatturato verso il target BDG. Fino al 100% del target; l\'avanzo diventa riserva SAS riportata al mese dopo.</div>';
    h+='<div class="cfg-row"><span class="cfg-label">Etichetta velocit\u00e0</span><input class="cfg-input" id="sasVelLabel" type="text" value="'+esc(SAS_MATRIX.velLabel)+'" style="width:170px"></div>';
    var _ab=SAS_MATRIX.accBands,_vb=SAS_MATRIX.velBands;
    var _bandLbl=function(b,k){return k===0?'<'+Math.round(b[0]*100)+'%':(k===3?'\u2265'+Math.round(b[2]*100)+'%':Math.round(b[k-1]*100)+'-'+Math.round(b[k]*100)+'%');};
    h+='<div style="font-size:10px;font-weight:700;color:#6b6560;text-align:center;margin:12px 0 2px">VELOCIT\u00c0 (asse orizzontale) \u2014 '+esc(SAS_MATRIX.velLabel)+' \u2192</div>';
    h+='<table style="width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 8px"><thead><tr><th style="width:130px;font-size:9px;font-weight:700;color:#6b6560;padding:3px 8px;text-align:right;white-space:nowrap;vertical-align:bottom">% ACCETTAZIONE<br>(asse verticale) \u2193</th>';
    for(var _c=0;_c<4;_c++)h+='<th style="font-size:9px;font-weight:700;color:#8a8680;padding:3px 8px;text-align:center">'+_bandLbl(_vb,_c)+'</th>';
    h+='</tr></thead><tbody>';
    [3,2,1,0].forEach(function(_ai){
      h+='<tr><td style="font-size:9px;color:#6b6560;font-weight:700;padding:3px 8px;text-align:right;white-space:nowrap">'+_bandLbl(_ab,_ai)+'</td>';
      for(var _c2=0;_c2<4;_c2++)h+='<td style="padding:2px;text-align:center"><input class="cfg-input sas-cell" type="number" data-sasr="'+_ai+'" data-sasc="'+_c2+'" value="'+Math.round(SAS_MATRIX.grid[_ai][_c2]*100)+'" step="1" min="0" max="100" style="width:62px;text-align:center"></td>';
      h+='</tr>';
    });
    h+='</tbody></table>';
    h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>accettazione</b> (%, bassa\u2192alta)</div><div style="display:flex;gap:6px;margin-bottom:6px">';
    for(var _i=0;_i<3;_i++)h+='<input class="cfg-input sas-accband" type="number" data-i="'+_i+'" value="'+Math.round(_ab[_i]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
    h+='</div>';
    h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>velocit\u00e0</b> (%, bassa\u2192alta)</div><div style="display:flex;gap:6px;margin-bottom:8px">';
    for(var _i2=0;_i2<3;_i2++)h+='<input class="cfg-input sas-velband" type="number" data-i="'+_i2+'" value="'+Math.round(_vb[_i2]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
    h+='</div>';
  } else {
    // VECCHIA logica (fino a Giugno 2026): premio SAS individuale SCS
    h+='<div style="font-size:10px;color:#8a8680;margin-bottom:6px">Premio SAS individuale (SCS): \u20ac/SAS \u00d7 n. SAS on target, fino al massimale.</div>';
    h+=pRow("sasRate","\u20ac/SAS","",PARAMS.sasRate,"\u20ac",0.5)+pRow("sasMax","Max","",PARAMS.sasMax,"\u20ac",10);
  }
  h+='</div>';
  // Coefficiente Inventari \u2014 Negozio (SM/VSM): sempre visibile (etichetta se non ancora attivo)
  h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">&#128203; Coefficiente Inventari &mdash; Negozio</div>';
  if(!demoltActive())h+='<div style="font-size:10px;color:#a07d2c;background:#fff8ee;border:1px solid #f0e2c4;border-radius:5px;padding:6px 10px;margin-bottom:8px">Attivo da '+MONTH_NAMES.IT[DEMOLT_CUTOFF_MONTH]+' '+DEMOLT_CUTOFF_YEAR+' &mdash; i valori qui sotto si possono gi\u00e0 impostare in anticipo.</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">Riduce il premio in base a % Completamento (completed/sended) e Accuracy mensile dell\'inventario &mdash; si applica solo ai ruoli <b>SM</b> e <b>VSM</b>.</div>';
  var _dsab=DEMOLT_MATRIX_STORE.bpA,_dsbb=DEMOLT_MATRIX_STORE.bpB;
  h+='<div style="font-size:10px;font-weight:700;color:#6b6560;text-align:center;margin:6px 0 2px">ACCURACY (asse orizzontale) \u2192</div>';
  h+='<table style="width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 8px"><thead><tr><th style="width:130px;font-size:9px;font-weight:700;color:#6b6560;padding:3px 8px;text-align:right;white-space:nowrap;vertical-align:bottom">% COMPLETAMENTO<br>(asse verticale) \u2193</th>';
  for(var _dsc=0;_dsc<3;_dsc++)h+='<th style="font-size:9px;font-weight:700;color:#8a8680;padding:3px 8px;text-align:center">'+demoltBandLbl(_dsbb,_dsc)+'</th>';
  h+='</tr></thead><tbody>';
  [2,1,0].forEach(function(_dsai){
    h+='<tr><td style="font-size:9px;color:#6b6560;font-weight:700;padding:3px 8px;text-align:right;white-space:nowrap">'+demoltBandLbl(_dsab,_dsai)+'</td>';
    for(var _dsc2=0;_dsc2<3;_dsc2++)h+='<td style="padding:2px;text-align:center"><input class="cfg-input dem-st-cell" type="number" data-demr="'+_dsai+'" data-demc="'+_dsc2+'" value="'+Math.round(DEMOLT_MATRIX_STORE.grid[_dsai][_dsc2]*100)+'" step="1" min="0" max="100" style="width:62px;text-align:center"></td>';
    h+='</tr>';
  });
  h+='</tbody></table>';
  h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>completamento</b> (%, bassa\u2192alta)</div><div style="display:flex;gap:6px;margin-bottom:6px">';
  for(var _dsi=0;_dsi<2;_dsi++)h+='<input class="cfg-input dem-st-bandA" type="number" data-i="'+_dsi+'" value="'+Math.round(_dsab[_dsi]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
  h+='</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>accuracy</b> (%, bassa\u2192alta)</div><div style="display:flex;gap:6px;margin-bottom:8px">';
  for(var _dsi2=0;_dsi2<2;_dsi2++)h+='<input class="cfg-input dem-st-bandB" type="number" data-i="'+_dsi2+'" value="'+Math.round(_dsbb[_dsi2]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
  h+='</div></div>';
  // Coefficiente Inventari — Dept stores (SM/VSM): matrice propria, indipendente da quella dei negozi normali
  h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">&#128203; Coefficiente Inventari &mdash; Dept stores</div>';
  h+='<div style="font-size:10px;color:#a07d2c;background:#fff8ee;border:1px solid #f0e2c4;border-radius:5px;padding:6px 10px;margin-bottom:8px">Matrice a parte per gli SM/VSM dei <b>Dept stores</b>: i negozi normali usano quella del riquadro sopra. Vale dal mese '+MONTH_NAMES.IT[DEMOLT_DEPT_MONTH]+' '+DEMOLT_DEPT_YEAR+(demoltDeptActive()?' (attivo)':' (non ancora attivo: fino ad allora i Dept restano a premio pieno)')+' &mdash; modificabile in &laquo;Date di attivazione&raquo;. Valori di partenza: stesse fasce completamento e stessa griglia del negozio, accuracy &minus;3 punti per fascia.</div>';
  var _ddab=DEMOLT_MATRIX_DEPT.bpA,_ddbb=DEMOLT_MATRIX_DEPT.bpB;
  h+='<div style="font-size:10px;font-weight:700;color:#6b6560;text-align:center;margin:6px 0 2px">ACCURACY (asse orizzontale) \u2192</div>';
  h+='<table style="width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 8px"><thead><tr><th style="width:130px;font-size:9px;font-weight:700;color:#6b6560;padding:3px 8px;text-align:right;white-space:nowrap;vertical-align:bottom">% COMPLETAMENTO<br>(asse verticale) \u2193</th>';
  for(var _ddc=0;_ddc<3;_ddc++)h+='<th style="font-size:9px;font-weight:700;color:#8a8680;padding:3px 8px;text-align:center">'+demoltBandLbl(_ddbb,_ddc)+'</th>';
  h+='</tr></thead><tbody>';
  [2,1,0].forEach(function(_ddai){
    h+='<tr><td style="font-size:9px;color:#6b6560;font-weight:700;padding:3px 8px;text-align:right;white-space:nowrap">'+demoltBandLbl(_ddab,_ddai)+'</td>';
    for(var _ddc2=0;_ddc2<3;_ddc2++)h+='<td style="padding:2px;text-align:center"><input class="cfg-input dem-dp-cell" type="number" data-demr="'+_ddai+'" data-demc="'+_ddc2+'" value="'+Math.round(DEMOLT_MATRIX_DEPT.grid[_ddai][_ddc2]*100)+'" step="1" min="0" max="100" style="width:62px;text-align:center"></td>';
    h+='</tr>';
  });
  h+='</tbody></table>';
  h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>completamento</b> (%, bassa\u2192alta)</div><div style="display:flex;gap:6px;margin-bottom:6px">';
  for(var _ddi=0;_ddi<2;_ddi++)h+='<input class="cfg-input dem-dp-bandA" type="number" data-i="'+_ddi+'" value="'+Math.round(_ddab[_ddi]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
  h+='</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin:2px 0">Soglie fasce <b>accuracy</b> (%, bassa\u2192alta)</div><div style="display:flex;gap:6px;margin-bottom:8px">';
  for(var _ddi2=0;_ddi2<2;_ddi2++)h+='<input class="cfg-input dem-dp-bandB" type="number" data-i="'+_ddi2+'" value="'+Math.round(_ddbb[_ddi2]*100)+'" step="1" min="0" max="100" style="width:56px;text-align:center">';
  h+='</div></div>';
  h+='<div class="wg" style="margin-bottom:20px">';
  h+='<div style="font-size:11px;font-weight:700;color:#cf5b5b;margin:12px 0 6px;text-transform:uppercase;letter-spacing:1px">DCC</div>';
  h+=pRow("dccRate","Aliquota","",PARAMS.dccRate*100,"%",0.01)+pRow("dccMax","Max","EUR, GBP e CHF: importo tale e quale; altre valute (SEK, DKK, HUF...): controvalore arrotondato",PARAMS.dccMax,"\u20ac",10);
  h+='<div style="font-size:11px;font-weight:700;color:#cf8b4e;margin:12px 0 6px;text-transform:uppercase;letter-spacing:1px;display:flex;align-items:center;justify-content:space-between">Articoli Incentivati<label style="display:flex;align-items:center;gap:5px;cursor:pointer;font-size:10px;font-weight:400;color:#6b6560;text-transform:none;letter-spacing:0"><input type="checkbox" id="artEnabled"'+(PARAMS.artEnabled?' checked':'')+' style="accent-color:#cf8b4e;width:14px;height:14px;cursor:pointer"> Attivo</label></div>';
  h+='<div id="artEnabledWrap"'+(PARAMS.artEnabled?'':' style="display:none"')+'>'+pRow("artPct","% BDG per categoria","Premio = % x BDG nominale x n. categorie raggiunte",PARAMS.artPct*100,"%",0.01)+'</div>';
  h+='<div style="font-size:11px;font-weight:700;color:#9b6ec9;margin:12px 0 6px;text-transform:uppercase;letter-spacing:1px">QTY</div>';
  h+=pRow("qtyPct","% BDG","",PARAMS.qtyPct*100,"%",0.01)+"</div>";
  h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83e\ude7a Malattia</div>';
  h+='<div class="cfg-row"><span class="cfg-label">Giorni per 50%</span><input class="cfg-input" type="number" id="sick50" value="'+SICK_50+'" min="1" max="30"></div>';
  h+='<div class="cfg-row"><span class="cfg-label">Giorni per 0%</span><input class="cfg-input" type="number" id="sick0" value="'+SICK_0+'" min="1" max="31"></div></div>';
  h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title" style="display:flex;justify-content:space-between;align-items:center">\ud83d\udd00 KPI per Ruolo<button id="toggleKPI" style="font-size:9px;padding:3px 10px;border:1px solid #d5d0c8;border-radius:4px;background:#faf9f7;color:#6b6560;cursor:pointer">Mostra varianti \u25bc</button></div><div style="overflow-x:auto"><table><thead class="tg-h"><tr><th>RUOLO</th>';
  KP.forEach(function(k){if(k==="Visual")return;
    if(subNewActive()&&k==="Privilege")h+='<th title="Da gen. 2027: ON = il ruolo ha la matrice Subscription sul BDG (la colonna Privilege non è più un premio)">Matrice Sub.</th>';
    else if(subNewActive()&&(k==="Digital"||k==="SY"))h+='<th title="Non più un premio a sé da gen. 2027: la colonna vale solo per i mesi precedenti" style="color:#a09a92">'+k+'*</th>';
    else h+="<th>"+k+"</th>"});h+="</tr></thead><tbody>";
  var baseRoles=["SM","VSM","SSA","SSAP","SA","JSA","SCS"];
  RL.forEach(function(r,ri){
    var isBase=baseRoles.indexOf(r)>=0;
    h+='<tr class="tg-d'+(isBase?'':' kpi-variant')+'" style="background:'+(ri%2?"#faf9f7":"#fff")+';'+(isBase?'':'display:none')+'"><td'+(isBase?' style="font-weight:700"':' style="padding-left:18px;color:#6b6560"')+'>'+esc(r)+"</td>";
    KP.forEach(function(k){if(k==="Visual")return;
      var on=TC[r]?TC[r][k]:false,locked=false;
      // Da Luglio 2026: vecchio SAS ritirato (off per tutti), SCS prende SY. Speculare a isOn().
      if(sasNewActive()){
        if(k==="SAS"){on=false;locked=true;}
        else if(k==="SY"&&r.indexOf("SCS")>=0&&r.indexOf("NO SY")<0){on=true;locked=true;}
      }
      h+='<td><button class="tb '+(on?"x":"o")+'" data-r="'+esc(r)+'" data-k="'+k+'"'+(locked?' disabled title="Forzato da Luglio 2026 — SCS: SAS off, SY on" style="opacity:.55;cursor:not-allowed"':'')+'><span class="tk"></span></button></td>'});h+="</tr>"});
  h+="</tbody></table></div></div>";

  // === USA CONFIG section (hidden for Italia) ===
  if(REGION!=="italia"){
  h+='<div class="wg" style="margin-bottom:20px;margin-top:24px"><div class="wg-title">\ud83c\uddfa\ud83c\uddf8 Configurazione Premi USA</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:12px">Commission% individuale da anagrafica. Per ogni ruolo: toggle per scegliere sottostante (fatturato negozio o personale), % se target raggiunto e % se NON raggiunto. No esubero per negozi USA.</div>';
  var usaColors={"SM":"#c9a96e","SSAP":"#cf8b4e","VSM":"#8b7ec8","SSA":"#5ba4cf","SA":"#5bb98c","JSA":"#d4a94e","SCS":"#cf5b5b","STK":"#9b6ec9"};
  var usaRoleLabels={"SM":"Store Manager","VSM":"Vice Store Manager","SSA":"Senior Sales Advisor","SSAP":"Sr. Sales Advisor Plus","SA":"Sales Advisor","JSA":"Junior Sales Advisor","SCS":"Customer Service","STK":"Stock Associate / Runner"};
  Object.keys(USA_P).forEach(function(r){
    var rp=USA_P[r],col=usaColors[r]||"#8a8680";
    var ntPct=(rp.noTargetMult*100).toFixed(0),tPct=((rp.targetMult||1)*100).toFixed(0);
    var baseLabel=rp.useStore?"fatturato negozio":"vendite personali";
    h+='<div style="font-size:11px;font-weight:700;color:'+col+';margin:14px 0 6px;text-transform:uppercase;letter-spacing:1px;display:flex;align-items:center;justify-content:space-between">'+(usaRoleLabels[r]||esc(r));
    // Toggle: ball LEFT (class o) = useStore=true (Fatt.Negozio), ball RIGHT (class x) = useStore=false (Fatt.Personale)
    h+='<span style="font-size:9px;font-weight:400;text-transform:none;letter-spacing:0;display:flex;align-items:center;gap:6px">';
    h+='<span style="color:'+(rp.useStore?"#2d7a3a":"#a09a92")+'">Fatt. Negozio</span>';
    h+='<button class="tb '+(rp.useStore?"o":"x")+'" data-ust="'+esc(r)+'" style="width:32px;height:16px"><span class="tk" style="width:10px;height:10px;top:3px"></span></button>';
    h+='<span style="color:'+(rp.useStore?"#a09a92":"#2d7a3a")+'">Fatt. Personale</span></span></div>';
    h+='<div style="font-size:9px;color:#a09a92;margin-bottom:4px">Sottostante attivo: <b style="color:#4e4b48">'+baseLabel+'</b> \u00d7 commission% individuale</div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">% se target raggiunto</span><span style="font-size:9px;color:#a09a92">Attualmente: '+tPct+'% della commission</span></div><div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" data-ur="'+esc(r)+'" data-uk="targetMult" value="'+tPct+'" step="1" min="0" max="200"><span style="font-size:10px;color:#8a8680">%</span></div></div>';
    h+='<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">% se target NON raggiunto</span><span style="font-size:9px;color:#a09a92">Attualmente: '+ntPct+'% della commission</span></div><div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" data-ur="'+esc(r)+'" data-uk="noTargetMult" value="'+ntPct+'" step="1" min="0" max="100"><span style="font-size:10px;color:#8a8680">%</span></div></div>';
  });
  h+='<div style="margin-top:12px;font-size:10px;color:#8a8680">Preventivo: si applica sempre la % con target raggiunto. La commission% individuale viene dall\u2019anagrafica.</div></div>';

  // === USA nuova logica (da set-2026): storico mensile per il premio trimestrale ===
  if(typeof usaNewActive==="function"&&usaNewActive()){
    var uqM=usaQuarterMonthsOf(CFG_YEAR,CFG_MONTH)||[];
    var uqStores={};
    E.forEach(function(e0){var u0=(D.usa||{})[e0.m];if(e0.cu==="USD"&&u0&&u0.nw===1&&(u0.qb||0)>0)uqStores[String(e0.si)]=e0.s;});
    var uqSids=Object.keys(uqStores).sort();
    h+='<div class="wg" style="margin-bottom:20px;margin-top:24px"><div class="wg-title">🇺🇸 USA — Premio trimestrale (storico mensile negozi)</div>';
    h+='<div style="font-size:10px;color:#8a8680;margin-bottom:10px">Chi ha 40/60 = NO e una % trimestrale riceve la % sul fatturato negozio dei 3 mesi se il negozio raggiunge il target dei 3 mesi. Trimestri: set–nov, dic–feb, mar–mag, giu–ago; il premio è erogato nel 3° mese. Fatturato e target di ogni mese vengono registrati automaticamente dal consuntivo; qui puoi verificarli o correggerli. Il mese corrente è letto in tempo reale dai tab.</div>';
    if(!uqSids.length||!uqM.length){h+='<div style="font-size:11px;color:#a09a92">Nessun dipendente con premio trimestrale in anagrafica.</div>';}
    else{
      h+='<table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr style="background:#2c2925;color:#f5f4f1"><th style="padding:5px 8px;text-align:left">Negozio</th>';
      uqM.forEach(function(x){h+='<th colspan="2" style="padding:5px 8px;text-align:center">'+usaMonthKey(x.y,x.m)+'</th>';});
      h+='</tr><tr style="background:#f5f4f1;color:#6b6560;font-size:9px"><th></th>';
      uqM.forEach(function(){h+='<th style="padding:2px 8px;text-align:right">Fatturato</th><th style="padding:2px 8px;text-align:right">Target</th>';});
      h+='</tr></thead><tbody>';
      uqSids.forEach(function(sid,ri){
        h+='<tr style="background:'+(ri%2?"#faf9f7":"#fff")+'"><td style="padding:4px 8px;font-weight:700">'+esc(uqStores[sid])+'</td>';
        uqM.forEach(function(x){
          var key=usaMonthKey(x.y,x.m),isCur=(x.y===CFG_YEAR&&x.m===CFG_MONTH);
          var rec=isCur?{sc:(D.c[sid]||{}).sc||0,to:(D.t[sid]||{}).to||0}:(((D.uq||{})[key]||{})[sid]||{});
          ['sc','to'].forEach(function(f){
            h+='<td style="padding:2px 6px;text-align:right">'+(isCur?'<span style="color:#6b6560">'+Math.round(rec[f]||0).toLocaleString("en-US")+'</span>':'<input class="cfg-input usaq-in" style="width:96px;text-align:right" type="number" step="1" data-key="'+key+'" data-sid="'+sid+'" data-f="'+f+'" value="'+(rec[f]||"")+'">')+'</td>';
          });
        });
        h+='</tr>';
      });
      h+='</tbody></table>';
    }
    h+='</div>';
  }
  }// end USA config hide for Italia


  h+='<div class="wb"><div style="font-size:11px;font-weight:700;color:#856404;margin-bottom:4px">\u26a0</div><div style="font-size:11px;color:#856404;line-height:1.5">Le modifiche ai parametri e toggle si applicano immediatamente ai calcoli e alle lettere.</div></div>';

  document.getElementById("p3").innerHTML=h+cfgRatesSectionHtml()+cfgRulesSectionHtml();cfgRatesBind();cfgRulesBind();
  document.getElementById("sick50").onchange=function(){SICK_50=parseInt(this.value)||1;markDirty();rC();rT()};
  // KPI variants toggle
  var togKPI=document.getElementById("toggleKPI");if(togKPI)togKPI.onclick=function(){var rows=document.querySelectorAll(".kpi-variant");var show=rows.length>0&&rows[0].style.display==="none";rows.forEach(function(r){r.style.display=show?"":"none"});togKPI.textContent=show?"Nascondi varianti \u25b2":"Mostra varianti \u25bc"};
  document.getElementById("sick0").onchange=function(){SICK_0=parseInt(this.value)||2;markDirty();rC();rT()};
  // Binding % digital mobilità per-store
  document.querySelectorAll("input[data-digmob]").forEach(function(inp){
    inp.onchange=function(){
      var sid=inp.getAttribute("data-digmob");
      var v=parseFloat(inp.value);
      if(!STORE_FLAGS[sid])STORE_FLAGS[sid]={digType:"mobility"};
      if(!isNaN(v)&&v>0){
        STORE_FLAGS[sid].digMinMob=Math.round(v*100)/10000;
        inp.style.borderColor="#2d7a3a";
      } else {
        delete STORE_FLAGS[sid].digMinMob;
        inp.style.borderColor="#d5d0c8";
      }
      markDirty();autoSave();rC();rL();
    };
  });

  document.querySelectorAll("input[data-pk]").forEach(function(inp){inp.onchange=function(){
    var pk=inp.getAttribute("data-pk"),v=parseFloat(inp.value);if(isNaN(v))return;
    if(["bdg100","kpi100","bdg60","bdg60mult","digMinClassic","digMinMobility","digPct","syPct","privPct","dccRate","qtyPct","workgamePct"].indexOf(pk)>=0)v=v/100;
    PARAMS[pk]=v;markDirty();rC();}});
  // SAS matrix bindings (celle + soglie fasce + etichetta velocità)
  var _svl=document.getElementById("sasVelLabel");if(_svl)_svl.onchange=function(){SAS_MATRIX.velLabel=this.value;markDirty();};
  document.querySelectorAll(".sas-cell").forEach(function(inp){inp.onchange=function(){
    var r=parseInt(inp.getAttribute("data-sasr")),c=parseInt(inp.getAttribute("data-sasc")),v=parseFloat(inp.value);
    if(isNaN(v))return;SAS_MATRIX.grid[r][c]=Math.max(0,Math.min(1,v/100));markDirty();rC();}});
  document.querySelectorAll(".sas-accband").forEach(function(inp){inp.onchange=function(){
    var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
    if(isNaN(v))return;SAS_MATRIX.accBands[i]=v/100;markDirty();rC();}});
  document.querySelectorAll(".sas-velband").forEach(function(inp){inp.onchange=function(){
    var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
    if(isNaN(v))return;SAS_MATRIX.velBands[i]=v/100;markDirty();rC();}});
  // Coefficiente Inventari — Negozio matrix bindings
  document.querySelectorAll(".dem-st-cell").forEach(function(inp){inp.onchange=function(){
    var r=parseInt(inp.getAttribute("data-demr")),c=parseInt(inp.getAttribute("data-demc")),v=parseFloat(inp.value);
    if(isNaN(v))return;DEMOLT_MATRIX_STORE.grid[r][c]=Math.max(0,Math.min(1,v/100));markDirty();}});
  document.querySelectorAll(".dem-st-bandA").forEach(function(inp){inp.onchange=function(){
    var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
    if(isNaN(v))return;DEMOLT_MATRIX_STORE.bpA[i]=v/100;markDirty();rT();}});
  document.querySelectorAll(".dem-st-bandB").forEach(function(inp){inp.onchange=function(){
    var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
    if(isNaN(v))return;DEMOLT_MATRIX_STORE.bpB[i]=v/100;markDirty();rT();}});
  // Coefficiente Inventari — Dept stores: matrice propria (ricalcola subito le % dei Dept già importati)
  document.querySelectorAll(".dem-dp-cell").forEach(function(inp){inp.onchange=function(){
    var r=parseInt(inp.getAttribute("data-demr")),c=parseInt(inp.getAttribute("data-demc")),v=parseFloat(inp.value);
    if(isNaN(v))return;DEMOLT_MATRIX_DEPT.grid[r][c]=Math.max(0,Math.min(1,v/100));demoltRepriceStores();markDirty();rT();}});
  document.querySelectorAll(".dem-dp-bandA").forEach(function(inp){inp.onchange=function(){
    var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
    if(isNaN(v))return;DEMOLT_MATRIX_DEPT.bpA[i]=v/100;demoltRepriceStores();markDirty();rT();}});
  document.querySelectorAll(".dem-dp-bandB").forEach(function(inp){inp.onchange=function(){
    var i=parseInt(inp.getAttribute("data-i")),v=parseFloat(inp.value);
    if(isNaN(v))return;DEMOLT_MATRIX_DEPT.bpB[i]=v/100;demoltRepriceStores();markDirty();rT();}});
  var artEnabledCb=document.getElementById("artEnabled");if(artEnabledCb)artEnabledCb.onchange=function(){PARAMS.artEnabled=this.checked;var wrap=document.getElementById("artEnabledWrap");if(wrap)wrap.style.display=this.checked?"":"none";markDirty();rC();};
  document.querySelectorAll(".tb").forEach(function(b){
    if(b.getAttribute("data-r")){b.onclick=function(){var r=b.getAttribute("data-r"),k=b.getAttribute("data-k");if(!TC[r]){TC[r]={};KP.forEach(function(kk){TC[r][kk]=false})}TC[r][k]=!TC[r][k];markDirty();rC();rT()}}
    if(b.getAttribute("data-ust")){b.onclick=function(){var r=b.getAttribute("data-ust");USA_P[r].useStore=!USA_P[r].useStore;markDirty();rC();rT()}}
  });
  document.querySelectorAll("input.usaq-in").forEach(function(inp){inp.onchange=function(){
    var key=inp.getAttribute("data-key"),sid=inp.getAttribute("data-sid"),f=inp.getAttribute("data-f"),v=parseFloat(inp.value);
    if(!D.uq)D.uq={};if(!D.uq[key])D.uq[key]={};if(!D.uq[key][sid])D.uq[key][sid]={sc:0,to:0};
    D.uq[key][sid][f]=isNaN(v)?0:v;markDirty();autoSave();rC();rT()}});
  document.querySelectorAll("input[data-ur]").forEach(function(inp){inp.onchange=function(){
    var r=inp.getAttribute("data-ur"),k=inp.getAttribute("data-uk"),v=parseFloat(inp.value);
    if(isNaN(v))return;
    if(k==="noTargetMult")USA_P[r].noTargetMult=v/100;
    if(k==="targetMult")USA_P[r].targetMult=v/100;
    markDirty();rC();rT()}});
  // Period & PDF path bindings
  var selM=document.getElementById("cfgMonth");if(selM)selM.onchange=function(){CFG_MONTH=parseInt(this.value);markDirty();updateHeader();rC();rT()};
  var inpY=document.getElementById("cfgYear");if(inpY)inpY.onchange=function(){CFG_YEAR=parseInt(this.value)||2026;markDirty();updateHeader();rT()};
  var inpP=document.getElementById("cfgPdfPath");if(inpP)inpP.onchange=function(){CFG_PDF_PATH=this.value.trim();markDirty();rT();};
  // Seasonal config bindings
  var seasBase=document.getElementById("seas_basePct");
  if(seasBase)seasBase.onchange=function(){SEAS_CFG.basePct=parseFloat(this.value)/100||0.2;markDirty();autoSave();rC();};
  var seasAcc=document.getElementById("seas_accTarget");
  if(seasAcc)seasAcc.onchange=function(){SEAS_CFG.accTarget=parseFloat(this.value)/100||0.99;markDirty();autoSave();rC();};
  document.querySelectorAll(".seas-kw").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi[ki])return;
    SEAS_CFG.kpi[ki].weight=parseFloat(inp.value)/100||0;
    markDirty();autoSave();
    // Update sum display
    var sum=0;SEAS_CFG.kpi.forEach(function(k){sum+=k.weight;});
    var sp=Math.round(sum*100);
    var el=document.getElementById("seas_wsum");
    if(el){el.textContent=sp+"%";el.style.color=sp===100?"#2d7a3a":"#c0392b";}
    var disp=document.getElementById("seas_kw_disp_"+ki);
    if(disp)disp.textContent=(SEAS_CFG.kpi[ki].weight*100).toFixed(0)+"%";
    rC();
  };});
  document.querySelectorAll(".seas-ks").forEach(function(inp){inp.onchange=function(){
    var ki=parseInt(inp.getAttribute("data-ki"));
    if(!SEAS_CFG.kpi[ki])return;
    SEAS_CFG.kpi[ki].threshold=parseFloat(inp.value)/100||0.995;
    markDirty();autoSave();rC();
  };});
  // Molt table cell bindings
  document.querySelectorAll(".seas-molt-coeff").forEach(function(inp){inp.onchange=function(){
    var tbl=inp.getAttribute("data-tbl"),idx=parseInt(inp.getAttribute("data-idx"));
    var t=tbl==="turnover"?SEAS_CFG.molt_turnover:SEAS_CFG.molt_inventario;
    if(t[idx])t[idx].coeff=parseFloat(inp.value)||0;
    markDirty();autoSave();rC();
  };});
}catch(ex){console.error("rT error:",ex);document.getElementById("p3").innerHTML='<div style="padding:20px;color:#cf5b5b">Errore rendering Configurazione: '+ex.message+'</div>'}}
function _seasMoltTable(tblKey, rows){
  // Per inventario: valori interni raw (es. -0.005), input mostra/salva in % (×100 = -0.50%)
  // Stessa grafica del turnover — celle editabili per from, to e coeff.
  var isInv=(tblKey==="inventario");
  var h='<div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:11px;min-width:440px"><thead><tr style="background:#f5f2ee">';
  h+='<th style="text-align:center;padding:6px 8px;font-weight:700;color:#6b6560">Da (%)</th>';
  h+='<th style="text-align:center;padding:6px 8px;font-weight:700;color:#6b6560">A (%)</th>';
  h+='<th style="text-align:center;padding:6px 10px;font-weight:700;color:#6b6560">Coefficiente</th>';
  h+='</tr></thead><tbody>';
  rows.forEach(function(r,idx){
    var isInfLow=(r.from==null||r.from<=-9999||r.from===-Infinity);
    var isInfHi=(r.to==null||r.to>=9999||r.to===Infinity);
    h+='<tr style="background:'+(idx%2?'#faf9f7':'#fff')+'">';
    // From cell
    if(isInfLow){
      h+='<td style="padding:4px 8px;text-align:center;color:#a09a92;font-style:italic">&minus;&infin;</td>';
    }else{
      // Inventario: converti raw→% per il display nell'input (es. -0.005 → -0.50)
      var fVal=isInv?Math.round(r.from*10000)/100:r.from;
      h+='<td style="padding:3px 6px;text-align:center"><input class="cfg-input seas-molt-from" style="width:68px;text-align:center" type="number" data-tbl="'+tblKey+'" data-idx="'+idx+'" data-fld="from" value="'+fVal+'" step="'+(isInv?'0.01':'0.1')+'"></td>';
    }
    // To cell
    if(isInfHi){
      h+='<td style="padding:4px 8px;text-align:center;color:#a09a92;font-style:italic">+&infin;</td>';
    }else{
      var tVal=isInv?Math.round(r.to*10000)/100:r.to;
      h+='<td style="padding:3px 6px;text-align:center"><input class="cfg-input seas-molt-to" style="width:68px;text-align:center" type="number" data-tbl="'+tblKey+'" data-idx="'+idx+'" data-fld="to" value="'+tVal+'" step="'+(isInv?'0.01':'0.1')+'"></td>';
    }
    h+='<td style="padding:4px 10px;text-align:center"><input class="cfg-input seas-molt-coeff" style="width:65px;text-align:center;font-weight:700;color:'+(r.coeff===0?'#c0392b':r.coeff>=1.3?'#2d7a3a':'#2c2925')+'" type="number" data-tbl="'+tblKey+'" data-idx="'+idx+'" value="'+r.coeff+'" step="0.05" min="0" max="3"></td>';
    h+='</tr>';
  });
  h+='</tbody></table></div>';
  return h;
}

// === rCSeasMid: Calcolo Premi Mid-Season ===
/*BUNDLE_INSERT:91-render-seasonal*/
function seasLiveUpdate(m){
  // Not called by editable inputs anymore (removed in consuntivo auto mode).
  // Kept for potential future use — simply re-renders the seasonal tab.
  rCSeasonal();
}

function pRow(pk,l,d,dv,u,step){return'<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">'+esc(l)+"</span>"+(d?'<span style="font-size:9px;color:#a09a92">'+esc(d)+"</span>":"")+"</div>"+'<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" data-pk="'+pk+'" value="'+dv+'" step="'+(step||1)+'" min="0"><span style="font-size:10px;color:#8a8680">'+u+"</span></div></div>"}
function usaRow(role,key,l,d,dv,u,step){return'<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">'+esc(l)+"</span>"+(d?'<span style="font-size:9px;color:#a09a92">'+esc(d)+"</span>":"")+"</div>"+'<div style="display:flex;align-items:center;gap:4px"><input class="cfg-input" style="width:75px" type="number" data-ur="'+esc(role)+'" data-uk="'+key+'" value="'+dv+'" step="'+(step||1)+'" min="0"><span style="font-size:10px;color:#8a8680">'+u+"</span></div></div>"}
// Defer per evitare race con funzioni definite in <script> successivi (vedi nota in 93-render-analisi).
try{ rT(); }catch(_e){ try{_afterScripts(rT)}catch(_e2){} }
try{ updateHeader(); }catch(_e){ try{_afterScripts(updateHeader)}catch(_e2){} }

// === Cambi valuta in Configurazione (v9.113) =================================
// ENTE_CU (32-import-xlsx) resta la tabella di partenza; qui diventa visibile e modificabile,
// con una data «valido dal», e viene salvata in sessione e nel file di configurazione.
// Si usa quando il file del mese non porta il cambio reale. Modificando un cambio l'app
// chiede se applicarlo ai dipendenti gia` caricati di quell'ente (FC+VM lo legge sempre da qui).
function cfgRatesSectionHtml(){
  // al primo disegno (durante il caricamento) ENTE_CU puo` non essere ancora assegnata
  if(typeof ENTE_CU==="undefined"||!ENTE_CU)return "";
  var keys=Object.keys(ENTE_CU).filter(function(k){return ENTE_CU[k]&&ENTE_CU[k].cu!=="EUR";}).sort();
  if(!keys.length)return "";
  var cnt={};(E||[]).forEach(function(e){var k=String(e.en);cnt[k]=(cnt[k]||0)+1;});
  var h='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83d\udcb1 Cambi valuta (valuta locale \u2192 EUR)</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:8px">Usati quando il file del mese non riporta il cambio. Se ne modifichi uno, ti viene chiesto se applicarlo ai dipendenti gi\u00e0 caricati di quell\'ente. Ente 209 (CHF): 1,3756 \u00e8 il valore storico dell\'app; lo strumento Statistiche usa 1,10.</div>';
  h+='<table style="width:100%;border-collapse:collapse;font-size:11px"><tr style="color:#8a8680;text-align:left"><th style="padding:4px">Ente</th><th style="padding:4px">Valuta</th><th style="padding:4px">1 unit\u00e0 = EUR</th><th style="padding:4px">Valido dal</th><th style="padding:4px">Dipendenti</th></tr>';
  keys.forEach(function(k){var c=ENTE_CU[k],lbl=(D.tr&&D.tr[k]&&D.tr[k].d)?D.tr[k].d:"";
    h+='<tr style="border-top:1px solid #eae7e1"><td style="padding:4px">'+esc(k)+(lbl&&lbl!==c.cu?' <span style="color:#a09a92">'+esc(lbl)+'</span>':'')+'</td><td style="padding:4px">'+esc(c.cu)+'</td>'+
      '<td style="padding:4px"><input class="cfg-input" style="width:100px" type="number" step="0.00001" min="0" data-cu-ex="'+esc(k)+'" value="'+c.ex+'"></td>'+
      '<td style="padding:4px"><input class="cfg-input" style="width:130px" type="date" data-cu-from="'+esc(k)+'" value="'+esc(c.from||"")+'"></td>'+
      '<td style="padding:4px;color:#8a8680">'+(cnt[k]||0)+'</td></tr>';});
  return h+'</table></div>';
}
function cfgRatesBind(){
  document.querySelectorAll("input[data-cu-ex]").forEach(function(inp){inp.onchange=function(){
    var k=inp.getAttribute("data-cu-ex"),v=parseFloat(String(inp.value).replace(",","."));
    if(!(v>0)||!ENTE_CU[k]){alert("Cambio non valido.");rT();return;}
    ENTE_CU[k].ex=v;
    var emps=(E||[]).filter(function(e){return String(e.en)===k&&e.cu===ENTE_CU[k].cu&&e.ex!==v;});
    if(emps.length&&confirm("Applicare il cambio "+v+" "+ENTE_CU[k].cu+"\u2192EUR ai "+emps.length+" dipendenti dell'ente "+k+" gi\u00e0 caricati?\n\nSe scegli Annulla il nuovo cambio vale solo per i prossimi import."))
      emps.forEach(function(e){e.ex=v;});
    markDirty();autoSave();rC();rT();
  };});
  document.querySelectorAll("input[data-cu-from]").forEach(function(inp){inp.onchange=function(){
    var k=inp.getAttribute("data-cu-from");if(!ENTE_CU[k])return;
    ENTE_CU[k].from=inp.value||"";markDirty();autoSave();
  };});
}

// === Matrice Subscription (da gen. 2027, mensile ITA+INT) ====================
// Fasce di risultato÷target Subscription rate del negozio -> coefficiente sul BDG. Vivono in PARAMS.subBands
// (si salvano con sessione/configurazione come ogni parametro). Ultima fascia sempre da 0%.
function cfgSubMatrixHtml(){
  var b=PARAMS.subBands||[];
  var h='<div style="margin:14px 0 6px;padding:12px 14px;background:#faf8f4;border:1px solid #ece7df;border-radius:7px">';
  h+='<div style="font-size:11px;font-weight:700;color:#5bb98c;margin-bottom:4px;text-transform:uppercase;letter-spacing:1px">Matrice Subscription <span style="font-weight:600;color:#a07d2c;text-transform:none;letter-spacing:0">— da '+["","gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"][SUB_START_MONTH]+' '+SUB_START_YEAR+' (data in «Date di attivazione regole»)</span></div>';
  h+='<div style="font-size:10px;color:#8a8680;line-height:1.5;margin-bottom:8px">Mensile Italia + Internazionale. Conferma o riduce il premio di fatturato (BDG) in base al risultato Subscription rate del negozio rispetto al target (lo stesso target del vecchio Privilege). Si applica dopo l\'eventuale paracadute e prima del Coefficiente Inventari; non agisce su Articoli, Visual, DCC e QTY. Esclusi Dept stores, USA e ruoli senza Privilege. Se manca il target o il risultato il coefficiente è 100%.</div>';
  h+='<table style="border-collapse:collapse;font-size:11px;margin-bottom:6px"><thead><tr><th style="padding:3px 8px;text-align:left;color:#8a8680">Fascia</th><th style="padding:3px 8px;color:#8a8680">Risultato ÷ target ≥</th><th style="padding:3px 8px;color:#8a8680">% BDG riconosciuta</th><th></th></tr></thead><tbody>';
  b.forEach(function(x,i){
    var last=i===b.length-1;
    h+='<tr><td style="padding:3px 8px;font-weight:700;color:#6b6560">'+String.fromCharCode(65+i)+'</td>';
    h+='<td style="padding:3px 8px;text-align:right">'+(last?'<span style="color:#a09a92">0 %</span>':'<input class="cfg-input" style="width:70px" type="number" step="0.1" min="0" max="200" data-subf="'+i+'" value="'+Math.round(x.f*1000)/10+'"> %')+'</td>';
    h+='<td style="padding:3px 8px;text-align:right"><input class="cfg-input" style="width:70px" type="number" step="1" min="0" max="100" data-subc="'+i+'" value="'+Math.round(x.c*1000)/10+'"> %</td>';
    h+='<td style="padding:3px 8px">'+(b.length>2&&!last?'<button data-subdel="'+i+'" style="font-size:10px;color:#cf5b5b;border:none;background:none;cursor:pointer" title="Elimina la fascia">✕</button>':'')+'</td></tr>';
  });
  h+='</tbody></table><button class="exp-btn" data-subadd="1" style="font-size:10px;padding:3px 10px">+ fascia</button> <button class="exp-btn" data-subreset="1" style="font-size:10px;padding:3px 10px" title="Ripristina 99,5 / 95 / 90 → 100 / 80 / 60 / 40">Valori iniziali</button>';
  return h+'</div>';
}
function _subNormalize(){
  var b=PARAMS.subBands||[];
  b.forEach(function(x){x.f=Math.max(0,Math.min(2,isNaN(x.f)?0:x.f));x.c=Math.max(0,Math.min(1,isNaN(x.c)?0:x.c));});
  b.sort(function(x,y){return y.f-x.f;});
  if(b.length)b[b.length-1].f=0; // l'ultima fascia raccoglie tutto cio' che sta sotto
  PARAMS.subBands=b;
}
function cfgSubMatrixBind(){
  function after(){markDirty();autoSave();rC();rT();}
  document.querySelectorAll("input[data-subf]").forEach(function(inp){inp.onchange=function(){
    var i=parseInt(inp.getAttribute("data-subf"),10),v=parseFloat(String(inp.value).replace(",","."));
    if(isNaN(v)){rT();return;}PARAMS.subBands[i].f=v/100;_subNormalize();after();};});
  document.querySelectorAll("input[data-subc]").forEach(function(inp){inp.onchange=function(){
    var i=parseInt(inp.getAttribute("data-subc"),10),v=parseFloat(String(inp.value).replace(",","."));
    if(isNaN(v)){rT();return;}PARAMS.subBands[i].c=v/100;_subNormalize();after();};});
  document.querySelectorAll("button[data-subdel]").forEach(function(btn){btn.onclick=function(){
    PARAMS.subBands.splice(parseInt(btn.getAttribute("data-subdel"),10),1);_subNormalize();after();};});
  var add=document.querySelector("button[data-subadd]");
  if(add)add.onclick=function(){var b=PARAMS.subBands;var pen=b.length>1?b[b.length-2].f:1;b.splice(b.length-1,0,{f:Math.max(0,Math.round(pen*1000-50)/1000),c:b[b.length-1].c});_subNormalize();after();};
  var rst=document.querySelector("button[data-subreset]");
  if(rst)rst.onclick=function(){PARAMS.subBands=[{f:0.995,c:1},{f:0.95,c:0.8},{f:0.90,c:0.6},{f:0,c:0.4}];after();};
}

// === Date di attivazione regole e coefficienti seasonal (v9.113) ============
// Prima scritti nel codice: ora modificabili qui e salvati in sessione/configurazione
// (rule_cfg e seas_cfg). Default = valori storici.
function cfgRulesSectionHtml(){
  if(typeof SAS_NEW_START_YEAR==="undefined"||typeof USA_NEW_START_YEAR==="undefined"||typeof DEMOLT_CUTOFF_YEAR==="undefined"||SAS_NEW_START_YEAR==null||USA_NEW_START_YEAR==null||DEMOLT_CUTOFF_YEAR==null)return "";
  var MN=["","Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  function sel(id,y,m){
    var s='<select class="cfg-input" style="width:80px" data-rule-m="'+id+'">';
    for(var i=1;i<=12;i++)s+='<option value="'+i+'"'+(i===m?' selected':'')+'>'+MN[i]+'</option>';
    return s+'</select> <input class="cfg-input" style="width:75px" type="number" min="2020" max="2100" data-rule-y="'+id+'" value="'+y+'">';
  }
  var r=_ruleCfgGet();
  var row=function(l,d,ctl){return '<div class="cfg-row"><div style="flex:1"><span class="cfg-label" style="width:auto;display:block">'+l+'</span><span style="font-size:10px;color:#8a8680">'+d+'</span></div><div style="display:flex;gap:4px;align-items:center">'+ctl+'</div></div>';};
  var h='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83d\udcc6 Date di attivazione regole</div>';
  h+='<div style="font-size:10px;color:#8a8680;margin-bottom:6px">Dal mese indicato in poi vale la regola nuova; prima resta la precedente.</div>';
  h+=row("SAS nuova policy","SAS \u2192 fatturato (mensile e FC+VM); SAS individuale ritirato",sel("sas",r.sas[0],r.sas[1]));
  h+=row("USA nuova logica","Vendite personali \u00d7 rate/bonus target + trimestrale",sel("usa",r.usa[0],r.usa[1]));
  h+=row("Nuova logica premi mensili (Matrice Subscription)","Mensile ITA+INT: Digital, SY e Privilege non sono pi\u00f9 premi a s\u00e9; il BDG viene confermato o ridotto dalla matrice Subscription",sel("sub",r.sub[0],r.sub[1]));
  h+=row("Coefficiente Inventari","Riduzione premio SM/VSM e FC in base agli inventari",sel("demolt",r.demolt[0],r.demolt[1]));
  h+=row("Coefficiente Inventari — Dept stores","Dal mese indicato il coefficiente si applica anche agli SM/VSM dei Dept stores (prima no)",sel("demoltDept",r.demoltDept[0],r.demoltDept[1]));
  h+=row("Fasce DCC eseguiti FC = negozio","Le fasce % completamento dei FC diventano quelle del negozio",sel("demoltFc",r.demoltFc[0],r.demoltFc[1]));
  h+='</div>';
  h+='<div class="wg" style="margin-bottom:20px"><div class="wg-title">\ud83c\udfc6 Seasonal \u2014 coefficienti</div>';
  h+=row("Quota mid-season","Parte del premio di stagione pagata a met\u00e0 stagione",'<input class="cfg-input" style="width:75px" type="number" step="1" min="0" max="100" data-seas-coef="midPct" data-pct="1" value="'+Math.round(seasMidPct()*1000)/10+'"> %');
  h+=row("Mesi della stagione","Retribuzione e BDG Dept di stagione = mensile \u00d7 mesi",'<input class="cfg-input" style="width:75px" type="number" step="1" min="1" max="12" data-seas-coef="semMonths" value="'+seasSemMonths()+'">');
  h+=row("QTY Dept","Premio QTY = % del BDG Dept di stagione",'<input class="cfg-input" style="width:75px" type="number" step="1" min="0" max="200" data-seas-coef="deptQtyPct" data-pct="1" value="'+Math.round(seasDeptQtyPct()*1000)/10+'"> %');
  return h+'</div>';
}
function cfgRulesBind(){
  function upd(id){
    var m=document.querySelector('[data-rule-m="'+id+'"]'),y=document.querySelector('[data-rule-y="'+id+'"]');
    if(!m||!y)return;var o={};o[id]=[parseInt(y.value,10),parseInt(m.value,10)];
    var before=JSON.stringify(_ruleCfgGet());_applyRuleCfg(o);
    if(JSON.stringify(_ruleCfgGet())===before){alert("Data non valida (anno 2020-2100).");}
    markDirty();autoSave();rC();rT();
  }
  ["sas","usa","sub","demolt","demoltFc","demoltDept"].forEach(function(id){
    var m=document.querySelector('[data-rule-m="'+id+'"]'),y=document.querySelector('[data-rule-y="'+id+'"]');
    if(m)m.onchange=function(){upd(id);};if(y)y.onchange=function(){upd(id);};
  });
  document.querySelectorAll("input[data-seas-coef]").forEach(function(inp){inp.onchange=function(){
    var k=inp.getAttribute("data-seas-coef"),v=parseFloat(String(inp.value).replace(",","."));
    if(isNaN(v)){rT();return;}
    if(inp.getAttribute("data-pct"))v=v/100;
    SEAS_CFG[k]=v;markDirty();autoSave();rC();rT();
  };});
}
