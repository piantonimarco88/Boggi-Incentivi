# Boggi Incentivi Extractor — modifiche richieste per la v1.4

Ciao, grazie per l'extractor: lo stiamo integrando in BoggiIncentivi (bottone «Scarica da Qlik» in Fonti Dati).
Dai confronti con i file che finora scarichiamo a mano (ottobre e novembre 2026) servono **tre modifiche**
al motore `Extract_Incentivi.ps1` (più una riga in `Common.ps1`). Le ho già provate: in allegato c'è la patch
`extractor_v1.3_to_v1.4.patch` (si applica sui file v1.3 e riproduce le versioni finali byte per byte; 77 righe toccate).

Per applicarla, nella cartella del pacchetto: `git apply extractor_v1.3_to_v1.4.patch`
(oppure `patch -p1 --binary < extractor_v1.3_to_v1.4.patch`). Poi reinstallare con INSTALLA.bat e alzare la versione a 1.4.

## 1. Subscription Rate: usare le misure `week`, non `month`  (BUG da correggere)
Nel motore la Subscription Rate usa due master measure sbagliate rispetto a quelle del foglio Sales Monitor che usiamo a mano:

| Dove | Oggi (da cambiare) | Deve diventare |
|---|---|---|
| BDG, colonna `Subscription Rate <anno>` (riga ~390) | `cdc7c148-6032-4a6f-b53c-5b1b86b4ee87` (`subscription_rate_month_cy`) | `1d008ba4-d64e-4bae-abe0-163e3b8f8101` (`subscription_rate_week_cy`) |
| Subscription LY, colonna `Subscription Rate <anno-1>` (riga ~395) | `f2414306-ba0e-4c43-ab2c-c8bf6027756b` (`subscription_rate_month_ly`) | `609b8fe2-43b6-416d-9715-eceb8a97db23` (`subscription_rate_week_ly`) |

**Perché:** la misura *month* ha come denominatore gli ordini «w_alterations», la *week* gli ordini dopo resi meno gli ordini con cliente
più i nuovi clienti. Con la *month* i valori escono mediamente **15% più bassi** del nostro file (ott 2026: mediana 0,85 per il mese in corso, 0,83 per l'anno prima);
con la *week* lo scarto mediano è **0,005** (mese in corso) e **0,018** (anno prima), e sui premi di novembre la differenza è **0 euro**.
Nomi e posizione delle colonne restano identici: cambia solo l'ID.

## 2. Marcatura nel manifest (`COMPLETATO.json`)
Aggiunto il campo `"subscription_measure": "week"` (subito dopo `status`). L'app lo legge per **non importare** per errore estrazioni
vecchie fatte con la misura mensile. Se in futuro cambiate di nuovo misura, cambiate anche questo valore.

## 3. Nuove modalità CLI per i premi FC+VM (`-Mode FcVmConsuntivo` / `-Mode FcVmPreventivo`)
I premi FC+VM usano dati che oggi l'extractor non produce (fatturato **in EUR**, traffico). Ho aggiunto due modalità **solo da riga di comando**,
la GUI non cambia e le modalità `Consuntivo` / `Preventivo` / `Entrambi` sono invariate (stessi dataset, stesse colonne).

| Modalità | Dataset (file) | Colonne (nomi esatti, l'app legge per intestazione) | Misure Qlik (master item id) |
|---|---|---|---|
| `FcVmConsuntivo` | `SAS_STORE`, `SAS_FC` | come oggi | come oggi (SQL) |
| | `FCVM_RESULTS` → `INCENTIVI_FCVM_RISULTATI_<AAAAMM>.csv` | dimensioni store come il BDG + `Gross Sales After Returns <anno>`, `Traffic Out <anno>` | `12719b2f-afa1-490c-912a-87fc316ffc0c` (gross_sales_after_returns_cy, **EUR**), `65d49a5a-db14-4b15-854d-ee25e51d4700` (traffic_out_cy) — periodo = mese richiesto |
| | `FCVM_PREV` → `INCENTIVI_FCVM_PREC_<AAAAMM del mese prima>.csv` | `Fcst Gross Sales After Returns <anno>`, `Gross Sales After Returns <anno>` | `2023` (fcst_gross_sales_after_returns_cy, EUR), `12719b2f-…` — periodo = **mese precedente** (gennaio → dicembre dell'anno prima) |
| `FcVmPreventivo` | `FCVM_SYLY` → `INCENTIVI_FCVM_SYLY_<AAAAMM anno prec.>.csv` | `Gross Sales After Returns <anno-1>`, `Traffic Out <anno-1>` | `12719b2f-afa1-490c-912a-87fc316ffc0c-ly` (EUR), `7a42ba2d-7dcd-4ddc-8f32-3ff3a02d8559` (traffic_out_ly) — stato `Ly` |

Perimetro dei tre dataset FC+VM (nuova funzione `Select-FcVmRows`): stesse tipologie retail del BDG, `store_id` tra 1 e 99999, **Russia (229) esclusa, Polonia inclusa**,
si tengono le righe con almeno una misura diversa da zero. Verificato su novembre 2026: stessi negozi dei file manuali (±1–3 negozi a zero), traffico identico,
fatturato entro lo 0,8% (rettifiche successive al file manuale).
Il manifest ha `mode` = `FcVmConsuntivo` / `FcVmPreventivo` e la cartella si chiama `INCENTIVI_<AAAAMM>_FCVMCONSUNTIVO_…`.
Non ho incluso `Orders Sales After Returns` (presente nei nostri file manuali ma mai usato dall'app).

Se volete mostrare queste modalità anche nella GUI (`Avvia_Incentivi.ps1`) vanno aggiunti l'elenco dei dataset attesi e il conteggio in `Get-RunStatus` e `Complete-Run`
(controllano dataset e numero per modo): finché non lo fate restano CLI e la GUI non le vede.

## Cosa NON cambiare
Nomi e ordine dei dataset, nomi delle colonne, separatore `;`, UTF-8 BOM, `COMPLETATO.json` (l'app valida modo/anno/mese, dataset attesi e presenza dei CSV),
nessuna sovrascrittura delle cartelle. Le chiavi duplicate nel perimetro continuano a bloccare la pubblicazione.

## Verifiche fatte
- Estrazioni reali ott e nov 2026 (modalità classiche + FC+VM) completate, exit code 0, sintassi PowerShell verificata.
- Confronto con i file manuali di ottobre/novembre per BDG, SAS, USA, SY LY, Subscription, risultati FC+VM, mese precedente, SY LY FC+VM.
- Premi di novembre ricalcolati nell'app con i dati Qlik: 0 euro di differenza sui premi mensili internazionali e sui premi FC+VM.

## Due cose da guardare voi
1. **Dati che si rivalutano**: la % di velocità SAS e alcuni fatturati (resi tardivi) cambiano di poco nei giorni successivi alla chiusura. Sarebbe utile una regola «dati definitivi dal giorno X del mese dopo».
2. **Cambio EUR**: il BDG ha solo il fatturato in valuta locale; se aggiungete anche quello in EUR l'app potrà derivare il cambio effettivo per negozio.
