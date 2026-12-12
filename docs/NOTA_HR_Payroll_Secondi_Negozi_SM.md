# Secondi negozi degli SM — cosa cambia nei file dei premi

**Per:** HR e Payroll (Internazionale, premi mensili)
**Dalla versione app:** 9.164 (dicembre 2026)

## In breve

Alcuni Store Manager gestiscono più di un negozio, ma Workday permette una sola assegnazione dipendente-negozio.
I negozi aggiuntivi vengono quindi inseriti da HR in un file dedicato e l'app calcola un premio anche per quelli.

Per questo, nei file che l'app produce, **la stessa persona può comparire su più righe**: una per il negozio principale e una per ogni negozio aggiuntivo.

**Regola da ricordare: per riconoscere la persona usare `MATRICOLA BASE`, non `MATRICOLA DIPENDENTE`.**

## Cosa trovate nell'Excel dei premi (`Incentivi_consuntivo_<mese>_<anno>…xlsx`)

Le colonne esistenti sono invariate. In fondo al foglio ci sono due colonne nuove:

| Colonna | Righe normali | Righe dei negozi aggiuntivi |
|---|---|---|
| `MATRICOLA DIPENDENTE` | ID Workday (es. `6000001`) | ID con suffisso: `6000001_2`, per un terzo negozio `6000001_3` |
| `MATRICOLA BASE` | uguale a `MATRICOLA DIPENDENTE` | **ID Workday della persona** (es. `6000001`) |
| `TIPO ASSEGNAZIONE` | vuoto | `SOLO BDG` oppure `NEGOZIO INDIPENDENTE` |

Il suffisso `_2` / `_3` serve solo a distinguere le righe: **non è una matricola Workday** e non si trova negli altri sistemi.

### I due tipi

- **`SOLO BDG`** — per quel negozio la persona matura solo il premio BDG del negozio (nessun'altra voce: né Digital, né SAS, né DCC, né Articoli…). Lo stipendio della riga è vuoto.
- **`NEGOZIO INDIPENDENTE`** — secondo negozio a sé stante, con le logiche di premio di un negozio normale.

## Cosa fare

1. **Per pagare o riepilogare per persona**, raggruppare per `MATRICOLA BASE` e sommare `TOTALE INCENTIVO EROGATO (LC)` / `(EURO)`.
   Non cercare `6000001_2` in Workday o in altri elenchi: non esiste.
2. **Negozio e centro di costo**: ogni riga ha il suo negozio (`STORE ID`, `DESCR FILIALE`). Il premio di una riga va imputato al negozio di quella riga.
3. **Un solo importo per persona in busta paga** (se così è la prassi): è la somma delle righe con la stessa `MATRICOLA BASE`.
4. **Malattia**: i giorni di malattia sono quelli della persona e valgono su tutte le sue righe.
5. **Stipendio (RML)**: nelle righe dei negozi aggiuntivi lo stipendio è vuoto (`SOLO BDG`) oppure è solo la quota attribuita a quel negozio (`NEGOZIO INDIPENDENTE`). Non sommare gli stipendi di più righe della stessa persona: lo stipendio intero è quello della riga principale.

## Esempio

| MATRICOLA DIPENDENTE | MATRICOLA BASE | STORE ID | TIPO ASSEGNAZIONE | Premio erogato |
|---|---|---|---|---|
| 6000001 | 6000001 | 1103 | | 400 |
| 6000001_2 | 6000001 | 1104 | SOLO BDG | 300 |

Persona `6000001`: **700** in totale, di cui 400 dal negozio 1103 e 300 dal negozio 1104.

## Lettere e mail

Ogni riga ha la propria lettera e il proprio PDF (`6000001_2_<mm>_<aaaa>.pdf`).
La persona quindi riceve **una lettera per negozio**, ciascuna con il proprio importo. Nella lettera `SOLO BDG` compare solo la sezione del BDG, senza stipendio.

Anche il file CSV usato per l'invio delle mail ha una colonna nuova in fondo: `TIPO_ASSEGNAZIONE`.

## Chi compila il file dei secondi negozi (HR)

File condiviso: `M:\Boggi\Dashboard\16_HR\Secondi_Negozi_SM.xlsx`, foglio **Anagrafica**.

- Una riga per ogni negozio aggiuntivo, con lo **stesso Employee ID** della persona in Workday e il `Cost Center` del negozio aggiuntivo (`<codice> <descrizione>`, es. `1104 GENEVA`).
- L'ultima colonna, `Tipo Assegnazione Premio`, è obbligatoria: scegliere `SOLO BDG` oppure `NEGOZIO INDIPENDENTE` dal menu a tendina. Senza valore la riga non viene importata.
- `Budget Amount` mensile obbligatorio. `Prorated Monthly Salary`: vuoto per `SOLO BDG`; per `NEGOZIO INDIPENDENTE` solo la quota di stipendio attribuita a quel negozio.
- Il file va aggiornato prima del calcolo del mese; il caricamento nell'app è facoltativo (senza il file l'app funziona come prima).

## Compatibilità

- Le colonne esistenti dei file non cambiano posizione né nome; le due nuove sono sempre in fondo.
- Strumenti che leggono i file **per nome di colonna** continuano a funzionare. Chi legge per **posizione** l'ultima colonna del foglio vedrà ora `TIPO ASSEGNAZIONE` (nel formato attuale, prima di gennaio 2027, l'ultima colonna era `% OCCUPAZIONE`).
- `statistiche.html` aggiornata alla stessa versione conta la persona una volta sola e somma i suoi negozi; una copia vecchia la conterebbe come due dipendenti.
