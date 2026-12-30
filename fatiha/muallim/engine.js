// تشغيل نموذج «المعلم القرآني» في متصفح القارئ. الصوت لا يغادر الجهاز.
// معدّل عن web/inference.js في مشروع obadx/quran-muaalem، برخصة QML 1.1 (انظر LICENSE وNOTICE).
import * as core from './litert/core.js';
const HF='https://huggingface.co/obadx/muaalem-fastconformer-base-v1/resolve/main/';
const PROC='fastconformer_streaming_processor_f32.tflite',ASR='fastconformer_streaming_int8.tflite';
const SIZE={[PROC]:1187284,[ASR]:120192384},PARTS={[PROC]:1,[ASR]:4},CACHE='talqin-muallim-v1';
export const VOCAB=44,RATE=16000;
let proc,asr,ready;

async function dir(){try{return await(await navigator.storage.getDirectory()).getDirectoryHandle(CACHE,{create:true})}catch{return null}}
async function stream(url,onChunk){
 const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);
 const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)return;onChunk(value)}
}
async function get(name,tick){
 const d=await dir(),size=SIZE[name];
 if(d)try{const f=await(await d.getFileHandle(name)).getFile();if(f.size==size){tick(size);return new Uint8Array(await f.arrayBuffer())}}catch{}
 const buf=new Uint8Array(size);let at=0;
 const push=c=>{if(at+c.length>size)throw new Error('size');buf.set(c,at);at+=c.length;tick(at)};
 // من موقع النموذج، وإن مُنع فمن أجزاء مرفقة بالصفحة إن وُجدت
 try{await stream(HF+name,push)}
 catch{at=0;for(let i=0;i<PARTS[name];i++)await stream(new URL(`./model/${name}.${i}.bin`,import.meta.url),push)}
 if(at!=size)throw new Error('incomplete');
 if(d)try{const h=await(await d.getFileHandle(name,{create:true})).createWritable();await h.write(buf);await h.close()}catch{}
 return buf;
}
export function load(progress=()=>{}){
 return ready??=(async()=>{
  await core.loadLiteRt(new URL('./litert/',import.meta.url).href,{threads:false});
  const opt={accelerator:'wasm',cpuOptions:{numThreads:1}},all=SIZE[PROC]+SIZE[ASR];
  proc=await core.loadAndCompile(await get(PROC,n=>progress(n/all)),opt);
  asr=await core.loadAndCompile(await get(ASR,n=>progress((SIZE[PROC]+n)/all)),opt);
 })().catch(e=>{ready=null;throw e});
}
const rest=()=>new Promise(r=>setTimeout(r));
const T=(a,s)=>new core.Tensor(a,s);
// يعيد احتمالات الأصوات لكل 40 جزءًا من الألف من الثانية
export async function listen(x,step=()=>{}){
 const n=x.length,mel=[],chunks=Math.max(1,Math.floor((n-8560)/8320)+2);
 for(let c=0;c<chunks;c++){
  const s=c*8320,a=new Float32Array(8680);a.set(x.subarray(s,s+8560),120);
  const i=[T(a,[1,8680]),T(new Int32Array([8680]),[1])],o=await proc.run(i),d=await o[0].data();
  const last=s+8560>=n;for(let t=c?2:0;t<(c&&last?55:54);t++){const f=new Float32Array(80);for(let b=0;b<80;b++)f[b]=d[b*55+t];mel.push(f)}
  [...i,...o].forEach(t=>t.delete());
 }
 const total=Math.floor((n+120)/160)+1;mel.length=Math.min(mel.length,total);
 let cache=asr.getInputDetails().slice(1).map(d=>{const z=d.shape.reduce((a,b)=>a*b,1);return T(d.dtype=='int32'?new Int32Array(z):new Float32Array(z),Array.from(d.shape))});
 const out=[];
 for(let k=0;;k++){
  const off=k?44+52*(k-1):0,w=k?0:8;if(off>=mel.length)break;
  const m=new Float32Array(80*57);for(let t=w;t<57;t++){const f=mel[off+t-w];if(f)for(let b=0;b<80;b++)m[b*57+t]=f[b]}
  const i=T(m,[1,80,57]),o=await asr.run([i,...cache]);
  out.push(Float32Array.from(await o[4].data()));
  [i,...cache,...o.slice(0,12)].forEach(t=>t.delete());cache=o.slice(12,15);
  step(Math.min(1,(off+57)/mel.length));await rest();
 }
 cache.forEach(t=>t.delete());
 const frames=Math.min(out.length*13,Math.floor((Math.floor(total/2)+1)/2)+1),L=new Float32Array(frames*VOCAB);
 out.forEach((o,i)=>{const s=i*13*VOCAB;if(s<L.length)L.set(o.subarray(0,L.length-s),s)});
 return L;
}
