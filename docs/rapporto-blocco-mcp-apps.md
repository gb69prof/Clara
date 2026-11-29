# Clara — verifica del collegamento nativo MCP Apps

Data: 29 novembre 2026. Esito: requisito end-to-end non soddisfatto e collaudo del pannello bloccato. Nessuna nuova modifica funzionale o pubblicazione durante questa verifica.

## Requisito
Domanda scritta o dettata nella UI → registrazione requestId → invio automatico alla conversazione ChatGPT → risposta reale tramite clara_chat_reply → recupero e visualizzazione nella stessa UI. Copia/incolla e trasferimenti manuali sono esclusi.

## Cosa supporta la documentazione
OpenAI documenta UI MCP in iframe ospitati da ChatGPT, risorse collegate tramite _meta.ui.resourceUri, handshake ui/initialize, messaggi ui/message e chiamate tools/call. sendFollowUpMessage è un alias di compatibilità, non un'API liberamente disponibile nei siti esterni. L'estensione openai/message consente target active e send true; il supporto viene annunciato dall'host. I thread entrypoint aprono l'app dentro una conversazione. Questo rende tecnicamente pertinente l'architettura richiesta, senza un secondo modello o API LLM a pagamento.

Un sito Sites autonomo e un pannello MCP Apps sono superfici diverse. L'autenticazione del sito e l'esistenza del suo server MCP non bastano a conferire alla pagina un bridge verso una chat.

## Riscontri sul progetto
Sorgente Sites esaminato: b7a50f9742b7e35eff407d9dc55c163c08d25556, runtime v10; versione Sites corrente 12.
- public/bridge.js implementa già ui/initialize, capability detection, ui/message e l'alias sendFollowUpMessage. Non sono funzioni mancanti da aggiungere.
- public/home.js registra lo scambio prima dell'invio, inserisce requestId nella richiesta al modello e recupera la risposta con polling limitato e notifiche tool.
- lib/clara-mcp.mjs dichiara clara_conversation come thread entrypoint, la risorsa ui://clara/scrivania-v10.html e MIME text/html;profile=mcp-app.
- clara_conversation è ora presente nel catalogo degli strumenti di questa sessione e la chiamata riesce. Questo prova l'accesso al server, non il montaggio dell'iframe o il suo handshake.
- Il docente ha confermato che nel pannello vede «Prepara per ChatGPT».
- Nel sorgente corrente tale etichetta viene selezionata quando caps.canMessage è falso. Ciò significa che, al momento della valutazione, non risultano disponibili né initialized && hostCapabilities.message.text, né window.openai.sendFollowUpMessage.

## Punto preciso del blocco e incertezza residua
Il blocco osservabile è PRIMA dell'invio UI → ChatGPT: il frontend non rileva una capacità conversazionale utilizzabile. Senza un turno del modello, il semplice salvataggio della domanda non provoca clara_chat_reply.

L'etichetta non distingue fra:
1. pagina Sites/anteprima aperta al posto della risorsa MCP;
2. handshake assente o scaduto;
3. host inizializzato senza capacità message.text e senza alias;
4. pannello/versione precedente rimasto aperto.

Non abbiamo acquisito il risultato ui/initialize o un errore ui/message del pannello reale. Non è quindi corretto attribuire con certezza il problema a un divieto generale della piattaforma, né affermare che ripubblicare lo stesso bridge lo risolva.

## Limiti del collaudo
Il browser locale non è collegato al contesto di questa sessione. L'inventario CUA espone Chrome, non un pannello mcpapps controllabile; il precedente accesso cloud è rimasto alla verifica Google. Safari non è disponibile. Non sono stati usati token di servizio per autenticare il browser, endpoint interni, scraping o automazioni per inviare prompt.

I due scambi HTTP ↔ strumenti MCP del precedente intervento provano la persistenza e la consegna delle risposte, non il ciclo automatico avviato dall'interfaccia. I 30 test automatici e la build non sostituiscono questo collaudo.

## Decisione
Fermate le modifiche funzionali, come richiesto. Nessun nuovo deploy, cambio grafico, modifica di memoria/progetti, attivazione di API a pagamento o aggiornamento delle automazioni. La versione precedente rimane pubblicata con il percorso manuale preesistente, che NON è accettato come soluzione e NON viene dichiarato corretto.

## Evidenza necessaria per riprendere
Occorre osservare il pannello MCP autenticato effettivamente usato dal docente: risorsa caricata, esito ui/initialize, capacità restituite e presenza dell'alias. Se l'host espone il canale, eseguire dal pulsante un solo scambio con requestId, verificare l'arrivo del turno nella stessa chat, la chiamata reale a clara_chat_reply e la comparsa automatica della risposta, quindi un seguito dipendente dal contesto. Se l'host non lo espone, conservare il suo errore/capabilities come prova del limite specifico. Finché manca questa evidenza, lo stato resta bloccato, non completato.

## Fonti ufficiali consultate
- https://developers.openai.com/plugins/build/chatgpt-ui
- https://developers.openai.com/plugins/reference
- https://developers.openai.com/plugins/build/extensions
- https://github.com/openai/mcp-extensions/blob/main/docs/spec.md
- Documentazione Sites dell'ambiente: server MCP, pubblicazione e connessione al plugin.
