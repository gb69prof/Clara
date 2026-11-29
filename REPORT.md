# REPORT — Clara, comunicazione bidirezionale

Data: 29 novembre 2026. Stato: correzione pubblicata e due scambi reali verificati attraverso HTTP e MCP; collaudo dei pulsanti nella sessione autenticata ancora da completare.

## Obiettivo e vincoli

Ricevere in Clara la risposta effettiva di ChatGPT usando clara_chat_read e clara_chat_reply, continuare il dialogo e poter ascoltare il testo. Nessuna API LLM a pagamento, risposta simulata nell’app, modifica alla grafica, alla memoria operativa o ai progetti.

## Fonti e diagnosi

Letti AGENTS.md e README GitHub, codice sorgente Sites al commit b0b0bb23d806331fe30c18d3d39d87bc95358770, trasporto, home, MCP, archivio, endpoint chat, generatore, test e pipeline. La home v9 non richiamava il percorso di ritorno. Fonti ufficiali e analisi in docs/comunicazione-bidirezionale.md.

## Lavoro svolto

Ripristinata la creazione degli scambi, invio nativo con consegna al tool, lettura con timeout e polling limitato, recupero manuale, collegamento allo scambio precedente e lettura vocale su gesto. Distinti invio nell’host e trasferimento manuale dal sito. Nessun servizio IA esterno o cambiamento alle automazioni.

## Decisioni

Il sito autonomo non finge di avviare ChatGPT: prepara la consegna da incollare nella chat. Il modello deve consegnare la risposta tramite MCP. Segretaria può usare il plugin se autorizzato, ma non è stato configurato o verificato un canale diretto Sites → dot. La finestra degli scambi resta 10/24 ore; memoria e gestione progetti non cambiano.

## Verifiche

30 test automatici superati su bridge, UI, HTML reale, scambi, contesto e stato operativo; controllo TypeScript e build di produzione superati. La suite include risposte di fixture esclusivamente nei test. `git diff --check` superato. Archivio di distribuzione verificato: REPORT.md e documentazione sorgente esclusi.

Collaudo sul servizio pubblicato: domanda creata via POST /api/chat, letta dallo strumento nativo clara_chat_read, risposta prodotta dal modello in questa conversazione e consegnata con clara_chat_reply, poi riletta via GET /api/chat. Seconda domanda collegata alla prima: contesto precedente presente, seconda risposta reale consegnata e riletta. Entrambi gli scambi sono diventati answered. Non è un test avviato dai pulsanti della UI: verifica separatamente il circuito dei servizi senza simulare il modello.

Confronto prima/dopo: stato operativo esposto dall’API invariato, esclusi metadati di revisione e timestamp; elenco progetti e memorie restituiti dal plugin identici al baseline precedente all’intervento. Sono stati aggiunti soltanto due scambi temporanei di collaudo.

ESLint: il comando su tutta la directory ha esaurito la memoria del processo; ripetuto sui soli sorgenti tracciati ha riportato 15 errori nei test CommonJS/mock (regole no-require-imports e no-this-alias) e 17 avvisi. Nessun errore nei file applicativi. Il lint completo non è dichiarato superato; non sono state disattivate regole per nasconderne l’esito.

Pubblicazione runtime v10 confermata succeeded dal servizio Sites e da /api/health. Prima ricevuta: deployment appgdep_6b0bf01ba8788191bc87af8d5039f1a5, sorgente 6d743402f31dc1c29fa4ba5bb59d814cae043f2f. L’eventuale aggiornamento successivo di questo report non modifica il codice runtime collaudato. Ricevuta finale nella PR.

## Limiti e problemi

Browser locale senza contesto collegato; Safari non disponibile; Chrome cloud richiede login. Nessuna prova UI autenticata, microfono Safari o dot viene dichiarata riuscita sulla base di test simulati. Non usare un token di servizio per autenticare un browser. Il test reale dei tool non basta a provare il percorso automatico dell’host.

## Ripristino e distribuzione

Versione precedente conservata in Sites e nel branch di sviluppo preesistente. Nuovo intervento in branch dedicato. Nessuna migrazione D1. REPORT.md resta nel repository e non viene inserito in public/ o nell’archivio di distribuzione.
