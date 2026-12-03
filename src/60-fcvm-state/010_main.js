// ── FC+VM DATA ─────────────────────────────────────────────────────
var FC_EMP={};     // {matricola:{m,c,n,j,cu,ex,ib,lang}}
var FC_MAP={};     // {store_id:{fc:"matr",vm:"matr"}}
var FC_TARGETS={}; // {store_id:{to_eur,sy_cy,sy_ly}}
var FC_RESULTS={}; // {store_id:{sc_eur,sy_cy,sy_ly}}
var FC_SYLY={};   // {store_id:{sales_ly,footfall_ly,sy_ly}} — dati LY per calcolo SY LY area
var MONTHLY_SYLY={};  // {store_id: sy_value} — SY LY mensile (da file "SY Gross VAT After Returns")
var FC_STORE_FLAGS={}; // {store_id:{excl_fatt:bool, excl_sy:bool}}
var AGG_FCVM={};       // {matricola: importo aggiunta manuale FC+VM}
var _fcZipBlobs={};   // {unitKey: Blob} — ZIP blobs in memoria dopo generazione (unitKey = fcKey, o fcKey#p01/#p02… se diviso)
var _fcZipMetas={};   // {unitKey: {email,fileName,period,typeLabel,fc,part,parts,n}} — metadati per EML e invio
var _fcZipParts={};   // {fcKey: [unitKey,…]} — ZIP generati per ogni FC (più di uno se supera FC_ZIP_MAX_BYTES)
var FC_ZIP_MAX_BYTES=15*1024*1024; // dimensione massima di un ZIP FC: oltre si divide in più ZIP / più mail
var FC_OVERRIDES={};   // {matr: '100'|'60'} — override manuale esito premio area
var FC_PREV_RESULTS={}; // {store_id:{to_eur,sc_eur}} — risultati mese precedente
var FC_AREA_SAS={}; // {matricola:{acc,vel,sasv_eur,sasr_eur}} — SAS aggregato per l'intera area del Field Coach (da luglio 2026, formato QWRT per field_coach)
var FCVM_PARAMS={soglia100:0.995,soglia60:0.95,pct60:0.60};
