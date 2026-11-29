const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const flush=()=>new Promise(setImmediate);
function setup({canMessage=true,canCallTools=true,fail,failCreate=false,recognition=false,tts=false,copyFails=false}={}){
 const elements={},events={},winEvents={},sent=[],created=[],chats=new Map(),timers=new Map(),spoken=[];let serial=0,session,cancelled=0,copied='';
 function node(){const handlers={};return {value:'',hidden:false,textContent:'',dataset:{},children:[],disabled:false,handlers,addEventListener(n,f){handlers[n]=f},setAttribute(){},focus(){},select(){this.selected=true},append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]}};}
 for(const m of fs.readFileSync('public/index.html','utf8').matchAll(/\bid="([^"]+)"/g)){assert(!elements[m[1]]);elements[m[1]]=node();}
 const el=id=>{assert(elements[id],'Missing real element '+id);return elements[id]};
 for(const [id,e]of Object.entries(elements))e.addEventListener=(n,f)=>events[id+':'+n]=f;
 el('send').querySelector=()=>node();
 const caps={canMessage,canCallTools:canMessage&&canCallTools,embedded:canMessage,siteAccess:!canMessage,microphone:true};
 const transport={capabilities:()=>caps,ready:async()=>caps,message:async prompt=>{sent.push(prompt);if(fail)throw Object.assign(new Error('Invio non confermato'),{code:fail})},
 chatCreate:async payload=>{created.push({...payload});if(failCreate)throw Error('Errore di salvataggio');const chat=chats.get(payload.requestId)||{id:payload.requestId,question:payload.message,reply:'',status:'waiting',previousRequestId:payload.previousRequestId};chats.set(chat.id,chat);return {chat}},
 chatRead:async id=>({chat:chats.get(id)})};
 const win={isSecureContext:true,addEventListener:(n,f)=>winEvents[n]=f,sessionStorage:{getItem:()=>null,setItem(){}}};
 if(recognition)win.SpeechRecognition=class{constructor(){session=this}start(){}stop(){this.onend()}abort(){}};
 if(tts){win.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};win.speechSynthesis={cancel:()=>cancelled++,getVoices:()=>[{lang:'it-IT'}],speak:u=>spoken.push(u)};}
 const doc={hidden:false,permissionsPolicy:{allowsFeature:()=>true},getElementById:el,createElement:node,addEventListener:(n,f)=>events['document:'+n]=f};
 vm.runInNewContext(fs.readFileSync('public/home.js','utf8'),{window:win,document:doc,ClaraTransport:transport,navigator:{clipboard:{writeText:async text=>{if(copyFails)throw Error('Denied');copied=text}}},crypto:require('node:crypto').webcrypto,location:{href:'https://clara.test/'},URL,Date,setTimeout:f=>{timers.set(++serial,f);return serial},clearTimeout:id=>timers.delete(id),console});
 return {el,events,winEvents,sent,created,chats,timers,spoken,cancelled:()=>cancelled,copied:()=>copied,session:()=>session,submit:()=>events['composer:submit']({preventDefault(){}}),reply(reply){const id=created.at(-1).requestId;chats.set(id,{...chats.get(id),reply,status:'answered'});winEvents['clara:reply']({detail:chats.get(id)});}};
}
test('home creates real exchange before sending requestId to host; renders returned reply safely and links follow-up',async()=>{
 const h=setup();await flush();h.el('request').value='Domanda <script>';await h.submit();
 assert.equal(h.created.length,1);assert.match(h.sent[0],new RegExp(h.created[0].requestId));assert.match(h.sent[0],/clara_chat_read/);assert.match(h.sent[0],/clara_chat_reply/);
 assert.equal(h.el('request').value,'');h.reply('Risposta <script>');assert.equal(h.el('sent-messages').children[0].children[3].textContent,'Risposta <script>');
 h.el('request').value='Continua';await h.submit();assert.equal(h.created[1].previousRequestId,h.created[0].requestId);
});
test('standalone saves without pretending to invoke ChatGPT, copies instructions and reads actual returned response',async()=>{
 const h=setup({canMessage:false});await flush();assert(!h.el('send').disabled);h.el('request').value='Una domanda';await h.submit();
 assert.equal(h.sent.length,0);assert.match(h.el('status').textContent,/salvata/);await h.events['copy-message:click']();assert.match(h.copied(),/clara_chat_reply/);
 const id=h.created[0].requestId;h.chats.set(id,{...h.chats.get(id),reply:'Risposta del servizio di test',status:'answered'});await h.events['check-reply:click']();await flush();assert.match(h.el('status').textContent,/Risposta ricevuta/);
});
test('ambiguous delivery preserves text and reuses one request ID after explicit check',async()=>{
 const h=setup({fail:'DELIVERY_UNKNOWN'});await flush();h.el('request').value='Non duplicare';await h.submit();await h.submit();assert.equal(h.sent.length,1);assert.equal(h.el('request').value,'Non duplicare');assert(h.el('send').disabled);
 h.events['confirm-checked:click']();await h.submit();assert.equal(h.created[0].requestId,h.created[1].requestId);
});
test('saving failure never invokes model and tool-unavailable panel disables send',async()=>{
 const h=setup({failCreate:true});await flush();h.el('request').value='Bozza';await h.submit();assert.equal(h.sent.length,0);assert.equal(h.el('request').value,'Bozza');
 const unavailable=setup({canCallTools:false});await flush();assert(unavailable.el('send').disabled);
});
test('clipboard failure leaves the draft intact; separate selectable handoff',async()=>{
 const h=setup({canMessage:false,copyFails:true});await flush();h.el('request').value='Domanda';await h.submit();h.el('request').value='Bozza successiva';await h.events['copy-message:click']();assert.equal(h.el('request').value,'Bozza successiva');assert(!h.el('handoff-text').hidden);assert.match(h.el('handoff-text').value,/requestId/);
});
test('dictation prepares a reviewed draft; denied mic preserves it and sends nothing',async()=>{
 const h=setup({recognition:true});await flush();h.el('request').value='Appunti';h.events['voice:click']();h.session().onresult({results:[Object.assign([{transcript:'su Foscolo'}],{isFinal:true})]});h.session().onend();assert.equal(h.el('request').value,'Appunti\nsu Foscolo');assert.equal(h.sent.length,0);
 h.events['voice:click']();h.session().onerror({error:'not-allowed'});h.session().onend();assert.equal(h.el('request').value,'Appunti\nsu Foscolo');assert.match(h.el('status').textContent,/non autorizzato/);
});
test('speech starts only on click with the actual returned answer and stops on navigation',async()=>{
 const h=setup({tts:true});await flush();h.el('request').value='Leggi';await h.submit();h.reply('Una risposta effettiva nel test');assert.equal(h.spoken.length,0);
 const row=h.el('sent-messages').children[0];row.children[4].handlers.click();assert.equal(h.spoken[0].text,'Una risposta effettiva nel test');const before=h.cancelled();h.winEvents.hashchange();assert(h.cancelled()>before);
});
test('unsolicited replies and stale waiting notifications cannot overwrite delivered answers',async()=>{
 const h=setup();await flush();h.el('request').value='X';await h.submit();h.reply('Consegnata');const original=h.chats.get(h.created[0].requestId);
 h.winEvents['clara:reply']({detail:{...original,status:'waiting',reply:''}});h.winEvents['clara:reply']({detail:{...original,id:require('node:crypto').randomUUID(),reply:'Estranea'}});
 assert.equal(h.el('sent-messages').children.length,1);assert.equal(h.el('sent-messages').children[0].children[3].textContent,'Consegnata');
});
