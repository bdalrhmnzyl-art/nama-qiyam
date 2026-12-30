import {load,listen,VOCAB,RATE} from './engine.js';
import {judge} from './judge.js';
const $=i=>document.getElementById(i),MAX=60;
const LABEL={ok:'سليم',doubt:'راجعه',bad:'خطأ'};
let AYA,WORDS,which='all',state='off',rec=null,mine=null,timer=0;
const player=new Audio;
const play=src=>{window.talqinStop?.();player.src=src;player.play().catch(()=>say('تعذّر تشغيل الصوت'))};
const say=t=>$('rmsg').textContent=t;

function draw(){
 $('rbig').textContent=which=='all'?WORDS.map(w=>w.t).join(' '):WORDS[which].t;
 $('rbig').className=which=='all'?'all':'';
 const b=$('rgo');b.disabled=state=='loading'||state=='busy';b.classList.toggle('live',state=='rec');
 b.textContent={off:'حمّل المصحح (120 ميغابايت)',loading:'يجري التحميل',idle:mine?'سجّل مرة أخرى':'ابدأ التسجيل',rec:'أنهيت القراءة',busy:'يستمع إليك'}[state];
 $('rmine').hidden=!mine||state=='rec';$('rref').disabled=state=='rec';
 [...$('rpick').children].forEach(c=>{c.setAttribute('aria-pressed',c.dataset.w==which);c.disabled=state=='rec'||state=='busy'});
 window.talqinLock?.(state=='rec'||state=='busy');
}
const set=s=>{state=s;draw()};

async function prepare(){
 set('loading');
 try{await load(p=>say(`يُحمَّل النموذج مرة واحدة ثم يُحفظ في جهازك: ${Math.floor(p*100)}%`));set('idle');say('المصحح جاهز. اضغط «ابدأ التسجيل» واقرأ بصوت واضح.')}
 catch(e){console.error(e);set('off');say('لم يكتمل تحميل المصحح. تأكد من الاتصال ثم أعد المحاولة.')}
}
async function start(){
 window.talqinStop?.();player.pause();
 let s;
 try{s=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:true}})}
 catch(e){say(e?.name=='NotFoundError'?'لم أجد ميكروفونًا في هذا الجهاز.':'لم يُسمح باستعمال الميكروفون. اسمح به ثم أعد المحاولة، وإن كنت داخل تطبيق فافتح الصفحة في المتصفح.');return}
 const parts=[];
 try{
  rec=new MediaRecorder(s);
  rec.ondataavailable=e=>parts.push(e.data);
  rec.onstop=()=>{s.getTracks().forEach(t=>t.stop());clearInterval(timer);check(new Blob(parts,{type:rec.mimeType}))};
  rec.start();
 }catch{s.getTracks().forEach(t=>t.stop());say('هذا المتصفح لا يدعم التسجيل.');return}
 $('rout').replaceChildren();set('rec');
 const t0=Date.now(),tick=()=>{const t=Math.floor((Date.now()-t0)/1000);say(`يسجّل الآن: ${t} ث. اقرأ ثم اضغط «أنهيت القراءة».`);if(t>=MAX&&rec.state=='recording')rec.stop()};
 tick();timer=setInterval(tick,500);
}
async function pcm(blob){
 const C=window.AudioContext||window.webkitAudioContext,c=new C;
 try{
  const a=await c.decodeAudioData(await blob.arrayBuffer()),pad=.3;
  const o=new OfflineAudioContext(1,Math.ceil((a.duration+2*pad)*RATE),RATE),n=o.createBufferSource();n.buffer=a;n.connect(o.destination);n.start(pad);
  return(await o.startRendering()).getChannelData(0);
 }finally{c.close()}
}
async function check(blob){
 set('busy');say('يستمع المصحح إلى قراءتك');
 if(mine)URL.revokeObjectURL(mine);mine=URL.createObjectURL(blob);
 try{
  const L=await listen(await pcm(blob),p=>say(`يراجع قراءتك: ${Math.floor(p*100)}%`));
  show(judge(L,VOCAB,WORDS,which=='all'?'all':+which));
 }catch(e){console.error(e);say('تعذّرت مراجعة التسجيل. أعد المحاولة.')}
 set('idle');
}
function el(t,c,txt){const e=document.createElement(t);if(c)e.className=c;if(txt)e.textContent=txt;return e}
function show(r){
 const out=$('rout');out.replaceChildren();
 if(!r.ok){say(r.why=='silent'?'لم أسمع قراءة. قرّب الجهاز وارفع صوتك قليلًا.':which=='all'?'لم أتعرف على الآية فيما سمعت. اقرأ الآية كاملة مرة أخرى.':'لم أتعرف على الكلمة فيما سمعت. اقرأها مرة أخرى.');return}
 const us=r.words.flatMap(w=>w.u),bad=us.some(u=>u.s=='bad'),mid=us.some(u=>u.s=='doubt');
 say(bad?'وجد المصحح مواضع تحتاج إلى تصحيح. اضغط الحرف لتسمع صوابه.':mid?'قراءة قريبة، وفيها مواضع غير واضحة. اضغط الحرف لتسمعه ثم أعد القراءة.':'أحسنت! لم يجد المصحح خطأ. اعرض قراءتك على معلمك للتثبت.');
 const ol=el('ol','rw');
 r.words.forEach((w,i)=>{
  const wi=which=='all'?i:+which,li=el('li'),row=el('div');li.append(el('p','',w.t),row);
  const lost=w.u.every(u=>u.msg=='لم تُسمع الكلمة');
  w.u.forEach((u,k)=>{const b=el('button',u.s);b.type='button';b.append(el('b','',u.t),el('span','',LABEL[u.s]));b.onclick=()=>play(WORDS[wi].unit[k].a.replace('audio/s/','audio/s/long/').replace('audio/letters/','audio/long/l'));row.append(b)});
  const notes=lost?['لم تُسمع هذه الكلمة']:w.u.filter(u=>u.msg).map(u=>`${u.t}: ${u.msg}`);
  if(notes.length){
   const ul=el('ul');notes.forEach(t=>ul.append(el('li','',t)));
   const h=el('button','hear','اسمع الكلمة صحيحة');h.type='button';h.onclick=()=>play(WORDS[wi].a);li.append(ul,h);
  }
  ol.append(li);
 });
 out.append(ol);
 if(r.extra)out.append(el('p','','سمع المصحح زيادة ليست من المقروء، كتكرار كلمة أو كلام جانبي.'));
}
export function open(aya){
 if(aya==AYA)return;
 AYA=aya;WORDS=aya.words;which='all';mine=null;$('rout').replaceChildren();
 $('rpick').replaceChildren(...[['all','الآية كاملة'],...WORDS.map((w,i)=>[i,w.t])].map(([k,t])=>{
  const b=el('button');b.type='button';b.dataset.w=k;b.append(el('span',k=='all'?'':'q',t));
  b.onclick=()=>{which=k;mine=null;$('rout').replaceChildren();if(state=='idle')say('اضغط «ابدأ التسجيل» واقرأ.');draw()};return b}));
 $('rgo').onclick=()=>state=='off'?prepare():state=='rec'?rec.state=='recording'&&rec.stop():start();
 $('rmine').onclick=()=>play(mine);
 $('rref').onclick=()=>play(which=='all'?AYA.full:WORDS[which].a);
 if(state!='loading')say(state=='idle'?'اضغط «ابدأ التسجيل» واقرأ.':'يستمع المصحح إلى قراءتك ويراجع كل حرف وحركة.');draw();
}
export function close(){player.pause();if(state=='rec'&&rec.state=='recording')rec.stop()}
