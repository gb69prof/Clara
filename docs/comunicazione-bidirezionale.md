# Comunicazione bidirezionale — 29 novembre 2026

## Causa del comportamento segnalato

Il sorgente pubblicato era v9 (versione Sites 10). La home chiamava soltanto `ClaraTransport.message(text)`; `clara_chat_read` era usato solo per vecchi link. Non creava nuove richieste, non chiedeva `clara_chat_reply` e non recuperava nuove risposte. Il mancato ritorno era quindi coerente con il codice, non la prova di un errore del modello.

## Flusso v10 nell’app ChatGPT

1. La UI salva la domanda con `clara_chat_request`, riutilizzando lo stesso UUID in caso di retry.
2. Solo dopo conferma del salvataggio invia `ui/message` alla conversazione attiva; usa l’alias ufficiale `sendFollowUpMessage` soltanto quando la capacità standard manca. Nessun secondo tentativo automatico dopo un timeout ambiguo.
3. La consegna chiede a ChatGPT di leggere `clara_chat_read`, rispondere e chiamare `clara_chat_reply` con il requestId. La risposta è prodotta dal modello nella conversazione, non dal server del sito.
4. La UI riceve un eventuale risultato tool e interroga `clara_chat_read` con polling limitato a due minuti, ogni tre secondi. Poi resta il controllo manuale. Nascondere la pagina interrompe il polling; tornare alla pagina lo riattiva.
5. Il testo consegnato viene mostrato con `textContent`, mai eseguito come HTML. Non vengono fabbricate risposte in caso di errore, assenza del tool, permesso negato o attesa.
6. Una nuova domanda indica lo scambio precedente. `clara_chat_read` restituisce la catena disponibile; se mancano scambi scaduti lo dichiara. La conversazione ChatGPT conserva il suo contesto disponibile, indipendentemente dalla finestra temporanea di Clara.

L’esecuzione del tool di consegna dipende dal modello, dagli strumenti attivi e dalle autorizzazioni. Non esiste una garanzia che ogni risposta finale della chat venga automaticamente copiata nella UI. Se il modello risponde soltanto in chat, il docente può chiedergli di completare `clara_chat_reply` con la consegna già preparata.

## Sito autonomo e Safari

Un sito aperto da Safari non ha il bridge della conversazione ChatGPT. Il login Sites autorizza l’archivio privato, non offre un’API per invocare il modello dell’abbonamento.

La UI distingue il caso: **Prepara per ChatGPT** salva la richiesta senza dichiararla inviata; **Copia consegna per ChatGPT** prepara un testo da incollare nella conversazione da continuare. Dopo la risposta via plugin, tornare al sito e usare **Controlla risposta**. Nessun reindirizzamento automatico, scraping, endpoint ChatGPT interno o token di sessione riutilizzato. Un iframe di anteprima Sites non viene confuso con un’app MCP: l’HTTP è disponibile solo dalla pagina del sito, mentre il widget usa gli strumenti autorizzati.

Questo trasferimento manuale permette di leggere la risposta nello stesso sito, ma **non è un chatbot autonomo senza passaggi intermedi**. Non è stata aggiunta un’API LLM, una chiave, un servizio a pagamento o una nuova automazione.

## Voce

La dettatura usa `SpeechRecognition` soltanto se disponibile, in contesto sicuro e con permessi microfono compatibili. Il docente rivede il testo prima di inviarlo. Il servizio di dettatura può dipendere dal browser e dalla rete.

La lettura usa `SpeechSynthesis` dopo il tocco su **Ascolta risposta**, sul testo effettivamente ricevuto. La disponibilità e la voce italiana dipendono dal dispositivo. Cambiare sezione, nascondere la pagina o toccare **Ferma lettura** interrompe la lettura. Non è la voce nativa di ChatGPT e non si promette una specifica voce Siri.

## Dot Segretaria

La documentazione ufficiale conferma che un dot può utilizzare plugin supportati installati, abilitati e autorizzati. Segretaria può quindi ricevere nella propria conversazione la consegna di Clara e usare `clara_chat_read` / `clara_chat_reply` se quei tool le sono disponibili. Questa sessione può usare i tool di Clara; non può attestare il loro funzionamento dentro Segretaria senza una prova fatta dal dot.

Non è stata trovata, nelle superfici e nella documentazione consultate, un’API pubblica gratuita Sites → dot per inviare messaggi a un dot scelto per nome. Non è stato aggiunto un pulsante che finga di contattare Segretaria. Non sono state cambiate le istruzioni del dot, la memoria operativa o l’automazione dei progetti. Il collegamento come plugin non equivale a un canale di messaggistica bidirezionale automatico dal sito.

## Dati e grafica

CSS, immagini e codice di gestione didattica invariati. I soli controlli aggiunti sono il controllo della risposta e la lettura/stop, nelle classi grafiche esistenti. Le etichette spiegano il percorso reale.

Gli scambi usano il contenitore temporaneo già esistente, massimo 10 e 24 ore; nessun duplicato dell’intera cronologia o delle memorie ChatGPT. `sessionStorage` conserva soltanto l’UUID dell’ultimo scambio nella scheda, non il testo. La cronologia estesa va continuata nella stessa chat. I writer degli scambi non alterano progetti, note, eventi, preferiti, configurazione dell’agente o storico operativo.

## Collaudo

Vedi REPORT.md e la pull request per gli esiti raccolti. Distinguere sempre:

- test unitari/DOM con risposte di fixture, che non sono risposte mostrate come reali all’utente;
- scambio reale tramite servizi pubblicati e tool MCP, con risposta elaborata dal modello;
- ciclo UI → host ChatGPT → tool → UI, che richiede il pannello autenticato;
- Safari e audio sul dispositivo reale, che non sono provati da Chrome o da un DOM simulato.

Nell’ambiente iniziale il browser locale non risultava collegato, Safari non era disponibile e Chrome cloud mostrava la richiesta di login del sito privato. Nessuna credenziale di servizio è stata inserita nel browser per aggirare il login. L’immagine allegata è un ritaglio di 8 pixel e non consente un’ispezione grafica della pagina completa.

## Fonti

Consultate il 29 novembre 2026:

- https://developers.openai.com/plugins/build/chatgpt-ui — bridge, tool results e messaggi.
- https://developers.openai.com/plugins/reference — alias ufficiali e visibilità degli strumenti.
- https://developers.openai.com/plugins/build/extensions — entrypoint globale e thread.
- https://learn.chatgpt.com/docs/sites/data-and-connections — dati, login e connessioni Sites.
- https://learn.chatgpt.com/docs/dots — canali del dot, plugin autorizzati e continuità.
- Istruzioni ufficiali Sites disponibili nell’ambiente: pipeline, accesso di servizio e MCP. Autenticazione web, accesso di servizio e autorizzazione MCP sono distinti.
