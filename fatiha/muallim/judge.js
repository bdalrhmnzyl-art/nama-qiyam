// الحَكَم: يقارن أصوات القارئ (احتمالات النموذج لكل إطار) بالآية حرفًا حرفًا.
// لكل حرف نحسب: كم يقترب التسجيل من قراءة خاطئة مشابهة مقارنةً بالقراءة الصحيحة؟
const V='ـ ـ ء ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي ا ۦ ۥ َ ُ ِ ۪ ـ ٲ ڇ ں ۾ ۜ ؙ'.split(' ');
const ID={};V.forEach((c,i)=>{if(i>1)ID[c]=i});
const NAME={'ء':'همزة','ب':'باء','ت':'تاء','ث':'ثاء','ج':'جيم','ح':'حاء','خ':'خاء','د':'دال','ذ':'ذال','ر':'راء','ز':'زاي','س':'سين','ش':'شين','ص':'صاد','ض':'ضاد','ط':'طاء','ظ':'ظاء','ع':'عين','غ':'غين','ف':'فاء','ق':'قاف','ك':'كاف','ل':'لام','م':'ميم','ن':'نون','ه':'هاء','و':'واو','ي':'ياء'};
const HAR={'َ':'مفتوحًا','ُ':'مضمومًا','ِ':'مكسورًا','':'ساكنًا'};
// الحروف التي يكثر إبدال الحرف بها
const NEAR={ب:'متفو',س:'صثشز',م:'بنو',ل:'رني',ه:'حخعء',ر:'لغو',ح:'هخعء',ن:'ملر'};
// c الحرف، d مشدد، v الحركة، m المد
export const WORDS=[
 {t:'بِسْمِ',u:[{t:'بِ',c:'ب',v:'ِ'},{t:'سْ',c:'س',v:''},{t:'مِ',c:'م',v:'ِ'}]},
 {t:'ٱللَّهِ',h:1,u:[{t:'لَّ',c:'ل',d:1,v:'َ',m:'اا'},{t:'هِ',c:'ه',v:'ِ'}]},
 {t:'ٱلرَّحْمَـٰنِ',h:1,u:[{t:'رَّ',c:'ر',d:1,v:'َ'},{t:'حْ',c:'ح',v:''},{t:'مَـٰ',c:'م',v:'َ',m:'اا'},{t:'نِ',c:'ن',v:'ِ'}]},
 {t:'ٱلرَّحِيمِ',h:1,u:[{t:'رَّ',c:'ر',d:1,v:'َ'},{t:'حِي',c:'ح',v:'ِ',m:'ۦۦ'},{t:'مِ',c:'م',v:'ِ'}]}];
// متى نقول «راجعه» ومتى نقول «خطأ»، لكل نوع. عايرناها على سبعة قراء (كلهم دون -10) وعلى أخطاء مركّبة.
// زمن المد والشدة يتفاوت في القراءة السليمة، فعتبتهما أعلى.
const LIMIT={letter:[-7,0],vowel:[-5,0],gone:[-5,0],shadda:[-3,0],madd:[0,3]};
const ph=(u,o={})=>{const x={...u,...o};return x.c.repeat(x.d?2:1)+x.v+(x.m||'')};

export function logSoftmax(L,n){ // L مصفوفة مسطحة، n عدد الرموز
 const T=L.length/n,o=new Float64Array(L.length);
 for(let t=0;t<T;t++){let m=-1e30,s=0;for(let i=0;i<n;i++)m=Math.max(m,L[t*n+i]);for(let i=0;i<n;i++)s+=Math.exp(L[t*n+i]-m);s=m+Math.log(s);for(let i=0;i<n;i++)o[t*n+i]=L[t*n+i]-s}
 return o;
}
export function decode(lp,n){let r='',p=-1;for(let t=0;t<lp.length/n;t++){let b=0;for(let i=1;i<n;i++)if(lp[t*n+i]>lp[t*n+b])b=i;if(b!=p&&b>1)r+=V[b];p=b}return r}
const add=(a,b)=>{if(a<b)[a,b]=[b,a];return b<a-40?a:a+Math.log1p(Math.exp(b-a))};
export function ctc(lp,n,s){ // لوغاريتم احتمال أن يكون التسجيل هو s
 const y=[0];for(const c of s)y.push(ID[c],0);
 const T=lp.length/n,N=y.length;let a=new Float64Array(N).fill(-1e9),b=new Float64Array(N);a[0]=lp[0];if(N>1)a[1]=lp[y[1]];
 for(let t=1;t<T;t++){for(let i=0;i<N;i++){let v=a[i];if(i)v=add(v,a[i-1]);if(i>2&&i%2&&y[i]!=y[i-2])v=add(v,a[i-2]);b[i]=v+lp[t*n+y[i]]}[a,b]=[b,a]}
 return N>1?add(a[N-1],a[N-2]):a[0];
}
const product=a=>a.reduce((r,x)=>r.flatMap(p=>x.map(y=>[...p,y])),[[]]);
// كل الأوجه السليمة: وصل أو وقف بين الكلمات، وطول المد
function readings(ws){
 const last=ws.length-1;
 const per=ws.map((w,i)=>{
  const madd=w.u.map((u,k)=>u.m?(i==3?['ۦۦ','ۦۦۦۦ','ۦۦۦۦۦۦ']:i==last?['اا','اااا','اااااا']:['اا','اااا']).map(m=>({...u,m})):[u]);
  return product(madd);
 });
 // وصلة كل كلمة بما بعدها: 0 وصل، 1 وقف مع الحركة، 2 وقف بالسكون
 const joins=product(ws.map((_,i)=>i==last?[1,2]:[0,1,2])),out=[];
 for(const us of product(per))for(const j of joins){
  const units=[];
  us.forEach((u,i)=>u.forEach((x,k)=>{
   const end=k==u.length-1,y={...x,w:i,k,pre:!k&&ws[i].h&&(!i||j[i-1])?'ءَ':''};
   if(end&&j[i]==2){y.v='';y.cut=1}else if(end&&j[i]==1)y.free=1;
   units.push(y)}));
  out.push(units);
 }
 return out;
}
const str=us=>us.map(u=>u.pre+ph(u)).join('');
function alts(u){
 const r=[];
 for(const c of NEAR[u.c])r.push([{c},`سُمعت ${NAME[c]} بدل ${NAME[u.c]}`,'letter']);
 if(!u.cut)for(const v of['َ','ُ','ِ',''])if(v!=u.v&&!(v==''&&(u.free||u.d)))r.push([{v,m:''},`سُمع الحرف ${HAR[v]}، والصواب أن يكون ${HAR[u.v]}`,'vowel']);
 if(u.d)r.push([{d:0},'سُمع بلا شدة، والصواب تشديده','shadda']);
 if(u.m)r.push([{m:''},'سُمع قصيرًا، والصواب مدّه حركتين','madd']);
 return r;
}
// يحاذي ما سمعه النموذج مع القراءة الصحيحة، ويعيد مواضع الاختلاف
function align(a,b){
 const n=a.length,m=b.length,d=Array.from({length:n+1},(_,i)=>Array.from({length:m+1},(_,j)=>i?j?0:i:j));
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!=b[j-1]));
 const bad=new Set;let i=n,j=m,extra=0;
 while(i||j){if(i&&j&&d[i][j]==d[i-1][j-1]+(a[i-1]!=b[j-1])){if(a[i-1]!=b[j-1])bad.add(i-1);i--;j--}else if(i&&d[i][j]==d[i-1][j]+1){bad.add(--i)}else{j--;extra++}}
 return{dist:d[n][m],bad,extra};
}
/* which: 'all' للآية، أو رقم الكلمة. يعيد:
   {ok:false,why} إن لم تُعرف القراءة، أو {ok:true,heard,words:[{t,u:[{t,s:'ok|doubt|bad',msg}]}],extra} */
export function judge(logits,n,which='all'){
 const lp=logSoftmax(logits,n),heard=decode(lp,n);
 if(!heard)return{ok:false,why:'silent',heard};
 const all=which=='all',ws=all?WORDS:[WORDS[which]];
 const R=readings(ws);
 let best=null,b0=-1e30;
 for(const r of R){const s=ctc(lp,n,str(r));if(s>b0){b0=s;best=r}}
 const text=str(best),al=align([...text],[...heard]);
 // كلمة كاملة لم تُقرأ
 const lost=new Set;
 if(all)for(let s0=b0;;){
  let w=-1;
  ws.forEach((_,i)=>{if(lost.has(i))return;const s=ctc(lp,n,str(best.filter(u=>u.w!=i&&!lost.has(u.w))));if(s>s0){s0=s;w=i}});
  if(w<0)break;lost.add(w);if(lost.size==3)break;
 }
 if(lost.size)b0=ctc(lp,n,str(best.filter(u=>!lost.has(u.w))));
 if(al.dist/text.length>(all?.6:.7)||lost.size>2)return{ok:false,why:'other',heard};
 let pos=0;const words=ws.map(w=>({t:w.t,u:[]}));
 best.forEach((u,q)=>{
  const own=(u.pre+ph(u)).length,from=pos;pos+=own;
  const res={t:u.t,s:'ok',msg:'',m:-99,over:-99};
  if(lost.has(u.w)){res.s='bad';res.msg='لم تُسمع الكلمة'}
  else{
   const make=x=>str(best.map((y,i)=>i==q?x:y).filter(y=>y&&!lost.has(y.w)));
   // over: كم تجاوز البديل عتبة نوعه، ونأخذ أشدها
   const tryAlt=(x,msg,kind)=>{const m=ctc(lp,n,make(x))-b0,[a,b]=LIMIT[kind],o=m>b?100+m:m-a;if(o>res.over)Object.assign(res,{over:o,m,msg,kind})};
   for(const[o,msg,kind]of alts(u))tryAlt({...u,...o},msg,kind);
   tryAlt(null,'لم يُسمع هذا الحرف','gone');
   let differs=false;if(!lost.size)for(let i=from+u.pre.length;i<pos-(u.m||'').length;i++)if(al.bad.has(i))differs=true;
   res.s=res.over>=100?'bad':res.over>0||differs?'doubt':'ok';
   if(res.s=='doubt')res.msg='غير واضح، أعد قراءته. '+(res.over>0?`ربما ${res.msg}`:'');
   if(res.s=='ok')res.msg='';
  }
  words[u.w].u.push(res);
 });
 return{ok:true,heard,words,extra:al.extra>=3};
}
