// Initialize STORE_FLAGS from DEPT list if not already set
function initStoreFlags(){DEPT.forEach(function(sid){var k=String(sid);if(!STORE_FLAGS[k])STORE_FLAGS[k]={dept:true,noSas:false,noDig:false}})}
function isD(s){var sf=STORE_FLAGS[String(s)];return sf?sf.dept:false}
// Il box «Valore SAS → fatturato» compare nelle lettere mensili solo per i negozi che fanno SAS: non per i Dept stores
// (non lo fanno) né per i negozi con il flag No SAS.
function storeHasSasLetter(s){var sf=STORE_FLAGS[String(s)];return !(sf&&(sf.dept||sf.noSas));}
