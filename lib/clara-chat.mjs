import {mutate,readState} from './clara-store.mjs';

// Same owner-only workspace and CAS rules as the existing project archive.
// No model API, credentials or demo answers live in this service.
const TTL=24*60*60*1000;
const validId=id=>typeof id==='string'&&/^[a-f\d-]{36}$/.test(id);
const clean=(value,max)=>{
  if(typeof value!=='string'||!value.trim()||value.length>max)throw new Error('Testo mancante o troppo lungo.');
  return value.trim();
};
function find(state,id){
  if(!validId(id))throw new Error('Richiesta non valida.');
  const item=(state.dialogues||[]).find(item=>item.id===id&&item.createdAt>Date.now()-TTL);
  if(!item)throw new Error('Richiesta scaduta o non trovata. Invia una nuova richiesta.');
  return item;
}
export async function createChat(db,{requestId,message,responseMode,previousRequestId}){
  if(!validId(requestId))throw new Error('Identificativo non valido.');
  const question=clean(message,4000);
  if(!['voice','text'].includes(responseMode))throw new Error('Modalità non valida.');
  const result=await mutate(db,state=>{
    const existing=(state.dialogues||[]).find(item=>item.id===requestId);
    if(existing){
      if(existing.question!==question||existing.responseMode!==responseMode||(existing.previousRequestId||null)!==(previousRequestId||null))throw new Error('Identificativo già usato per un’altra richiesta.');
      find(state,requestId);
      return {replayed:true,chat:existing};
    }
    if(previousRequestId){
      if(previousRequestId===requestId)throw new Error('Uno scambio non può precedere se stesso.');
      find(state,previousRequestId);
    }
    const chat={id:requestId,question,responseMode,createdAt:Date.now(),status:'waiting',reply:'',...(previousRequestId?{previousRequestId}:{})};
    state.dialogues=[chat,...(state.dialogues||[]).filter(item=>item.createdAt>Date.now()-TTL)].slice(0,10);
    return {chat};
  });
  return result.chat;
}
export async function readChat(db,requestId){
  const state=(await readState(db)).state,chat=find(state,requestId),context=[],seen=new Set([requestId]);
  let previous=chat.previousRequestId,contextIncomplete=false;
  while(previous&&context.length<9){
    if(seen.has(previous)){contextIncomplete=true;break;}
    seen.add(previous);
    let item;try{item=find(state,previous);}catch{contextIncomplete=true;break;}
    context.unshift({id:item.id,question:item.question,reply:item.reply,status:item.status});
    previous=item.previousRequestId;
  }
  if(previous&&context.length===9)contextIncomplete=true;
  return {...chat,context,contextIncomplete};
}
export async function replyChat(db,{requestId,reply}){
  const answer=clean(reply,20000);
  const result=await mutate(db,state=>{
    const chat=find(state,requestId);
    if(chat.status==='answered'){
      if(chat.reply!==answer)throw new Error('Risposta già consegnata. Non sovrascrivere uno scambio completato.');
      return {replayed:true,chat};
    }
    chat.reply=answer;chat.status='answered';chat.answeredAt=Date.now();
    return {chat};
  });
  return result.chat;
}
