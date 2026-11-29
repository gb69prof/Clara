'use strict';
(() => {
  const el=id=>document.getElementById(id),form=el('composer'),input=el('request'),voice=el('voice');
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  const exchanges=new Map(),rows=new Map(),storageKey='clara.last-exchange.v10';
  let caps=ClaraTransport.capabilities(),busy=false,uncertain=false,recognition=null,micTimer=0,pollTimer=0;
  let active=null,prepared=null,pollUntil=0,polling=false,speechRun=0;
  const validId=id=>typeof id==='string'&&/^[a-f\d-]{36}$/.test(id);
  const canStore=()=>caps.siteAccess||caps.canCallTools;
  function status(text,bad=false){el('status').textContent=text;el('status').dataset.error=String(bad);}
  function remember(id){try{window.sessionStorage.setItem(storageKey,id);}catch{}}
  function remembered(){try{return window.sessionStorage.getItem(storageKey);}catch{return null;}}
  function micAvailable(){const policy=document.permissionsPolicy||document.featurePolicy;return !!Recognition&&!!window.isSecureContext&&caps.microphone&&(!policy?.allowsFeature||policy.allowsFeature('microphone'));}
  function controls(){
    el('send').disabled=busy||!!recognition||uncertain||!canStore();
    el('send').querySelector('span').textContent=busy?'Invio…':caps.canMessage?'Invia a ChatGPT':'Prepara per ChatGPT';
    input.readOnly=busy||!!recognition;form.setAttribute('aria-busy',String(busy));
    voice.disabled=busy||!micAvailable();voice.setAttribute('aria-pressed',String(!!recognition));
    el('voice-title').textContent=recognition?'Ti ascolto…':'Detta il messaggio';
    el('voice-help').textContent=recognition?'Tocca per terminare la dettatura.':micAvailable()?'Controlla il testo, poi invialo a ChatGPT.':'Dettatura non disponibile qui. Usa la tastiera o il suo microfono.';
    el('confirm-checked').hidden=!uncertain;el('check-reply').hidden=!active;
    el('copy-message').textContent=active?'Copia consegna per ChatGPT':'Copia messaggio';
  }
  function connection(next){
    caps=next;el('connection-status').textContent=caps.canMessage&&canStore()
      ?'Collegata a ChatGPT · la risposta consegnata apparirà qui'
      :caps.embedded?'Collegamento incompleto. Non posso garantire l’invio: puoi copiare la consegna nella chat.'
      :'Sito autonomo · prepara la domanda e trasferiscila nella chat';
    el('standalone-help').hidden=caps.canMessage&&canStore();controls();
  }
  function handoff(chat){return `Domanda inviata da Clara. requestId: ${chat.id}\nLeggi questa richiesta con clara_chat_read, inclusi gli scambi precedenti disponibili. Rispondi alla domanda seguente nel contesto di questa conversazione e consegna la risposta effettiva con clara_chat_reply usando lo stesso requestId, così potrò leggerla in Clara. Se uno strumento non è disponibile, dichiaralo: non simulare la consegna. Non modificare la memoria operativa o i progetti se la domanda non lo richiede esplicitamente.\n\nDomanda:\n${chat.question}`;}
  function stopSpeech(){speechRun++;window.speechSynthesis?.cancel();}
  function speak(text){
    stopSpeech();const run=speechRun,synth=window.speechSynthesis,Utterance=window.SpeechSynthesisUtterance;
    if(!synth||!Utterance){status('Lettura vocale non disponibile nel dispositivo.',true);return;}
    const chunks=text.match(/[\s\S]{1,1400}(?:\s|$)|[\s\S]{1,1400}/g)||[];
    const next=()=>{
      if(run!==speechRun||!chunks.length)return;
      const utterance=new Utterance(chunks.shift());utterance.lang='it-IT';
      const italian=synth.getVoices().find(v=>v.lang?.toLowerCase().startsWith('it'));if(italian)utterance.voice=italian;
      utterance.onend=next;utterance.onerror=()=>{if(run===speechRun)status('Lettura interrotta o non consentita. Il testo resta disponibile.',true);};
      synth.speak(utterance);
    };
    try{next();}catch{status('Impossibile avviare la lettura. Il testo resta disponibile.',true);}
  }
  function render(chat){
    if(!validId(chat.id))return;
    const previous=exchanges.get(chat.id);
    if(previous?.status==='answered'&&chat.status!=='answered')return;
    exchanges.set(chat.id,{...previous,...chat});chat=exchanges.get(chat.id);
    let row=rows.get(chat.id);
    if(!row){row=document.createElement('li');rows.set(chat.id,row);el('sent-messages').append(row);}
    row.replaceChildren();
    const who=document.createElement('strong'),question=document.createElement('p'),label=document.createElement('strong'),answer=document.createElement('p');
    who.textContent='Tu';question.textContent=chat.question;label.textContent=chat.status==='answered'?'ChatGPT':'Stato';
    answer.textContent=chat.reply||chat.deliveryNote||'In attesa di una risposta consegnata da ChatGPT.';
    row.append(who,question,label,answer);
    if(chat.status==='answered'){
      const listen=document.createElement('button'),stop=document.createElement('button');
      for(const button of [listen,stop]){button.type='button';button.className='ch-text-button';}
      listen.textContent='Ascolta risposta';listen.disabled=!(window.speechSynthesis&&window.SpeechSynthesisUtterance);listen.addEventListener('click',()=>speak(chat.reply));
      stop.textContent='Ferma lettura';stop.addEventListener('click',stopSpeech);row.append(listen,stop);
    }
    el('conversation').hidden=false;
  }
  function receive(chat){
    if(!chat||!validId(chat.id))return;
    for(const item of chat.context||[])render(item);
    render(chat);
    if(chat.id===active){
      if(chat.status==='answered'){
        clearTimeout(pollTimer);uncertain=false;prepared=null;controls();status('Risposta ricevuta da ChatGPT. Puoi continuare il dialogo o ascoltarla.');
      }else if(chat.contextIncomplete)status('Parte del contesto precedente non è più disponibile. Continua nella stessa chat o fornisci i riferimenti mancanti.',true);
    }
  }
  async function check(manual=false){
    if(!active||polling)return;
    clearTimeout(pollTimer);
    const id=active;polling=true;
    try{const result=await ClaraTransport.chatRead(id);if(id!==active)return;receive(result.chat);if(manual&&result.chat.status!=='answered')status('Nessuna risposta consegnata. Puoi copiare la consegna nella stessa chat e chiedere di completarla.');}
    catch(error){if(id===active){status(error.message||'Non riesco a recuperare la risposta.',true);if(error.code==='NOT_FOUND'||/scadut|non trovata/i.test(error.message)){active=null;prepared=null;uncertain=false;controls();}}}
    finally{
      polling=false;
      if(active&&exchanges.get(active)?.status!=='answered'&&!document.hidden){
        if(Date.now()<pollUntil)pollTimer=setTimeout(()=>check(),3000);
        else status('La risposta non è ancora arrivata. Il controllo automatico è terminato: usa «Controlla risposta» o copia la consegna nella chat.',true);
      }
    }
  }
  function watch(){clearTimeout(pollTimer);pollUntil=Date.now()+120000;pollTimer=setTimeout(()=>check(),1000);}
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy||recognition||uncertain||!canStore())return;
    const text=input.value.trim();if(!text||text.length>4000){status('Scrivi una richiesta da 1 a 4000 caratteri.',true);return;}
    stopSpeech();busy=true;controls();status('Preparo lo scambio…');
    try{
      // Keep the same ID if saving failed or a confirmed retry is requested.
      if(!prepared||prepared.message!==text)prepared={requestId:crypto.randomUUID(),message:text,responseMode:'text',...(active?{previousRequestId:active}:{})};
      const {chat}=await ClaraTransport.chatCreate(prepared);
      if(chat?.id!==prepared.requestId)throw new Error('Il server non ha confermato lo scambio. Il testo è rimasto qui.');
      active=chat.id;remember(active);render(chat);watch();
      if(caps.canMessage){
        await ClaraTransport.message(handoff(chat));
        render({...chat,deliveryNote:'Inviata alla conversazione. Attendo la consegna della risposta.'});
        status('Domanda inviata. La risposta comparirà qui quando ChatGPT la consegna.');
      }else{
        render({...chat,deliveryNote:'Salvata, non ancora inviata a ChatGPT. Copia la consegna nella chat.'});
        status('Domanda salvata. Tocca «Copia consegna per ChatGPT», incollala nella stessa chat (o in quella di Segretaria, con Clara disponibile), poi torna qui.');
      }
      input.value='';prepared=null;
    }catch(error){uncertain=error.code==='DELIVERY_UNKNOWN';status(error.message||'Operazione non riuscita. Il testo è rimasto qui.',true);}
    finally{busy=false;controls();}
  });
  input.addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)&&!event.isComposing){event.preventDefault();form.requestSubmit();}});
  el('confirm-checked').addEventListener('click',()=>{uncertain=false;controls();status('Riprova solo se il messaggio non è nella chat. La stessa richiesta sarà riutilizzata.');});
  el('check-reply').addEventListener('click',()=>{clearTimeout(pollTimer);pollUntil=Date.now()+120000;check(true);});
  el('copy-message').addEventListener('click',async()=>{
    const text=active&&exchanges.has(active)?handoff(exchanges.get(active)):input.value.trim();
    if(!text){status('Scrivi prima il messaggio.');return;}
    try{await navigator.clipboard.writeText(text);status('Consegna copiata. Incollala nella conversazione da continuare, poi torna qui e controlla la risposta.');}
    catch{const field=el('handoff-text');field.hidden=false;field.value=text;field.focus();field.select();status('Copia non disponibile: seleziona la consegna qui sotto e copiala con il comando del dispositivo.');}
  });
  function stopMic(){const session=recognition;recognition=null;clearTimeout(micTimer);session?.abort();controls();}
  voice.addEventListener('click',()=>{
    if(busy||!micAvailable())return;if(recognition){recognition.stop();return;}
    stopSpeech();let session;try{session=new Recognition();}catch{status('Dettatura non disponibile.',true);return;}
    recognition=session;let transcript='',failed=false;const draft=input.value;
    session.lang='it-IT';session.continuous=false;session.interimResults=false;
    session.onresult=event=>{if(recognition===session)transcript=Array.from(event.results).filter(r=>r.isFinal).map(r=>r[0].transcript).join(' ').trim();};
    session.onerror=event=>{if(recognition!==session)return;failed=true;status(['not-allowed','service-not-allowed'].includes(event.error)?'Microfono non autorizzato. Puoi scrivere il messaggio.':'Dettatura non riuscita. Puoi riprovare oppure scrivere.',true);};
    session.onend=()=>{if(recognition!==session)return;recognition=null;clearTimeout(micTimer);controls();if(failed)return;if(transcript){input.value=[draft.trim(),transcript].filter(Boolean).join('\n').slice(0,4000);status('Dettatura completata. Controlla il testo prima di inviarlo.');input.focus();}else status('Non ho ricevuto parole.');};
    try{session.start();controls();status('Dettatura in corso. Il testo non viene inviato automaticamente.');micTimer=setTimeout(()=>session.stop(),25000);}catch{recognition=null;controls();status('Non riesco ad avviare il microfono.',true);}
  });
  async function restore(id){if(!validId(id))return;active=id;remember(id);controls();watch();await check(true);}
  window.addEventListener('clara:chat',event=>restore(event.detail));
  window.addEventListener('clara:reply',event=>{if(exchanges.has(event.detail?.id)||event.detail?.id===active)receive(event.detail);});
  window.addEventListener('clara:connection',event=>connection(event.detail));
  window.addEventListener('hashchange',()=>{stopMic();stopSpeech();});
  window.addEventListener('pagehide',()=>{stopMic();stopSpeech();clearTimeout(pollTimer);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopMic();stopSpeech();clearTimeout(pollTimer);}else if(active){watch();check();}});
  controls();ClaraTransport.ready().then(async next=>{
    connection(next);const id=window.ClaraPendingChat||new URL(location.href).searchParams.get('chat')||remembered();
    if(validId(id))await restore(id);
  }).catch(()=>connection(caps));
})();
