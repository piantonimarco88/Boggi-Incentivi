# File dei secondi negozi degli SM — guida di compilazione per HR

**File:** `M:\Boggi\Dashboard\16_HR\Secondi_Negozi_SM.xlsx` — foglio **Anagrafica**
**Per:** HR
**Aggiornamento richiesto:** prima del calcolo dei premi di ogni mese

## A cosa serve

Workday permette una sola assegnazione dipendente–negozio. Quando uno Store Manager gestisce **anche** uno o più altri negozi, il secondo (e il terzo) negozio non compare nell'anagrafica Workday e l'app non può calcolare il premio relativo.
Questo file serve a dichiararli: **una riga per ogni negozio aggiuntivo**.

Il file è condiviso e **non è obbligatorio**: se non ci sono SM con più negozi, il foglio resta vuoto e non serve fare nulla.

## Come compilare una riga

La testata è identica all'export di Workday e **non va modificata** (né colonne spostate, né rinominate, né aggiunte). Il foglio deve restare «Anagrafica».

Colonne che l'app legge:

| Colonna | Cosa inserire |
|---|---|
| **Employee ID** | Lo **stesso ID** che la persona ha in Workday (solo cifre, come in export). |
| **First Name / Last Name** | Come in Workday. |
| **Primary Job Title** | Come in Workday: normalmente `SM` (accettati anche `Deputy SM`, `ASM`, `Deputy ASM`). |
| **Company** | Società **esattamente** come in Workday (es. `BOGGI FRANCE SARL`). Una società non riconosciuta fa escludere la riga. |
| **Cost Center** | Il **negozio aggiuntivo**, nel formato Workday: `<codice> <descrizione>`, es. `1104 GENEVA`. Deve iniziare con il codice numerico del negozio. |
| **Emails** | Email della persona (serve per l'invio della lettera). |
| **Time Type / FTE** | Come in Workday (full/part-time). |
| **Hire Date** | Data di assunzione, formato `gg/mm/aaaa`. |
| **Termination Date - All** | Vuota se la persona è attiva. |
| **Prorated Monthly Salary** | Vedi sotto: **dipende dal tipo**. |
| **Currency, Frequency** | Valuta della società (es. `EUR`) e `Monthly`. |
| **Budget Amount** | **Obbligatorio.** BDG mensile del negozio aggiuntivo. |
| **Budget Currency** | Stessa valuta della società. |
| **Budget Frequency** | Deve essere `Monthly`: con qualsiasi altro valore la riga non viene importata. |
| **Tipo Assegnazione Premio** | **Obbligatoria.** Menu a tendina, vedi sotto. |

Le altre colonne (Supervisory Organization, Business Title, Scheduled Weekly Hours, Active Status, Original Hire Date, End Employment Date, Full Time Monthly Salary) l'app non le usa: si possono compilare per riferimento o lasciare vuote.

## Tipo Assegnazione Premio (ultima colonna, in giallo)

Scegliere sempre uno dei due valori dal menu a tendina. Senza valore (o con un valore diverso) **la riga non viene importata**.

| Valore | Significato | Prorated Monthly Salary |
|---|---|---|
| **SOLO BDG** | Per questo negozio la persona matura **solo il premio BDG** del negozio (nessun'altra voce di premio). | **Lasciare vuoto.** |
| **NEGOZIO INDIPENDENTE** | Secondo negozio **a sé stante**, con le logiche di premio di un negozio normale. | Indicare **solo la quota** di stipendio attribuita a questo negozio. |

**Attenzione allo stipendio.** Lo stipendio intero della persona resta nella riga principale di Workday. Se lo si ripete uguale nella riga del secondo negozio, nei report il costo della persona risulta **doppio**. In caso di dubbio, lasciare vuoto e avvisare.

## Esempi

| Employee ID | Cost Center | Prorated Monthly Salary | Budget Amount | Tipo Assegnazione Premio |
|---|---|---|---|---|
| 6000001 | 1104 GENEVA | *(vuoto)* | 300 | SOLO BDG |
| 6000001 | 1105 LYON | 800 | 250 | NEGOZIO INDIPENDENTE |
| 6000002 | 1106 PARIS | *(vuoto)* | 280 | SOLO BDG |

- La persona `6000001` ha **tre** negozi: il principale (in Workday) e due aggiuntivi (righe 1 e 2).
- Per un terzo negozio si aggiunge un'altra riga con lo stesso Employee ID.

## Quando e come aggiornare

- **Ogni mese**, prima del calcolo: aggiungere le nuove assegnazioni e **cancellare** le righe degli SM che non gestiscono più quel negozio. L'app importa tutte le righe presenti nel file.
- Non lasciare righe «di prova» o esempi nel foglio **Anagrafica**: verrebbero importate.
- Se un SM cambia negozio principale in Workday, aggiornare anche le sue righe qui.
- Un solo file, un solo foglio dati: non creare copie del file né spostare l'originale.

## Cosa succede dopo

Chi calcola i premi carica il file nell'app (bottone «Anagrafica doppi SM»). L'app mostra un report con le righe importate e quelle **escluse con il motivo** (es. tipo mancante, società non riconosciuta, BDG non mensile, ID non valido). Le righe escluse vanno corrette nel file e ricaricate.

Per ogni negozio aggiuntivo la persona riceve una **lettera separata**, con l'importo di quel negozio. Nei file dei premi la persona si riconosce dalla colonna `MATRICOLA BASE` (il suffisso `_2`, `_3` serve solo a distinguere le righe).

## Righe che non vengono importate

| Motivo | Cosa correggere |
|---|---|
| Tipo Assegnazione Premio mancante o diverso da `SOLO BDG` / `NEGOZIO INDIPENDENTE` | Scegliere il valore dal menu a tendina |
| Budget Amount vuoto, o frequenza diversa da `Monthly` | Compilare il BDG mensile |
| Cost Center senza codice numerico iniziale | Usare `<codice> <descrizione>` |
| Società non riconosciuta, o valuta diversa da quella della società | Copiare società e valuta da Workday |
| Primary Job Title non di negozio | Usare `SM` (o Deputy SM / ASM / Deputy ASM) |
| Employee ID non numerico | Copiare l'ID da Workday |
| Stipendio vuoto per un `NEGOZIO INDIPENDENTE` | Indicare la quota di stipendio |
| Persona cessata, o assunta dopo il giorno 5 del mese di calcolo | Verificare le date |
| Negozio USA | Non gestito da questo file |
