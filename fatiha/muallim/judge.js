// الحَكَم: يقارن أصوات القارئ (احتمالات النموذج لكل إطار) بالآية حرفًا حرفًا. الآية من data.js.
// لكل حرف نحسب: كم يقترب التسجيل من قراءة خاطئة مشابهة مقارنةً بالقراءة الصحيحة؟
const V='ـ ـ ء ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي ا ۦ ۥ َ ُ ِ ۪ ـ ٲ ڇ ں ۾ ۜ ؙ'.split(' ');
const ID={};V.forEach((c,i)=>{if(i>1)ID[c]=i});
const NAME={'ء':'همزة','ب':'باء','ت':'تاء','ث':'ثاء','ج':'جيم','ح':'حاء','خ':'خاء','د':'دال','ذ':'ذال','ر':'راء','ز':'زاي','س':'سين','ش':'شين','ص':'صاد','ض':'ضاد','ط':'طاء','ظ':'ظاء','ع':'عين','غ':'غين','ف':'فاء','ق':'قاف','ك':'كاف','ل':'لام','م':'ميم','ن':'نون','ه':'هاء','و':'واو','ي':'ياء'};
const HAR={'َ':'مفتوحًا','ُ':'مضمومًا','ِ':'مكسورًا','':'ساكنًا'};
// الحروف التي يكثر إبدال الحرف بها
const NEAR={ء:'عه',ب:'متفو',ت:'طدثك',د:'تضطذ',ذ:'زدظث',س:'صثشز',ص:'سضز',ض:'دظطص',ط:'تدض',ع:'ءحغه',غ:'خعقء',ق:'كغخ',ك:'قتخ',ل:'رني',م:'بنو',ن:'ملر',ه:'حخعء',ح:'هخعء',ر:'لغو',و:'بفم',ي:'ءلج'};
// متى نقول «راجعه» ومتى نقول «خطأ»، لكل نوع. عايرناها على سبعة قراء (كلهم دون -10) وعلى أخطاء مركّبة.
// زمن المد والشدة يتفاوت في القراءة السليمة، فعتبتهما أعلى.
const LIMIT={letter:[-4,0],weak:[-7,0],vowel:[-4.5,0],gone:[-4,0],shadda:[-3,0],madd:[1,6]};
// الهاء والحاء يخلط بينهما النموذج أكثر من غيرهما، فنشك فيهما أسرع
const WEAK=['حه','هح'];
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
// القراءة بوصلات وأطوال مدود محددة. وصلة الكلمة بما بعدها: 0 وصل، 1 وقف مع الحركة، 2 وقف بالسكون
function reading(ws,j,len){
 const out=[];
 ws.forEach((w,i)=>w.unit.forEach((x,k)=>{
  const end=k==w.unit.length-1,y={...x,v0:x.v,w:i,k,h:'',pre:!k&&w.h&&(!i||j[i-1])?w.h:''};
  if(x.m)y.m=x.drop&&!j[i]&&ws[i+1]?.h?'':x.m[0].repeat(len[i+'.'+k]);
  if(!x.m)if(end&&j[i]==2){y.v='';y.cut=1}else if(end&&j[i]==1)y.free=1;
  out.push(y)}));
 return out;
}
// أقرب الأوجه السليمة إلى التسجيل: نحسّن وصلة واحدة أو مدًّا واحدًا في كل مرة حتى لا يبقى تحسين
function closest(ws,score){
 const last=ws.length-1,j=ws.map((_,i)=>i==last?2:0),len={},opt=[];
 ws.forEach((w,i)=>{opt.push([j,i,i==last?[1,2]:[0,1,2]]);w.unit.forEach((u,k)=>{if(!u.m)return;
  // المد اللازم 4 أو 6، والعارض للسكون في آخر الكلمة 2 أو 4 أو 6، والطبيعي 2 (وقد يطول قليلًا عند النموذج)
  const n=i+'.'+k;len[n]=u.laz?6:2;opt.push([len,n,u.laz?[4,6]:k==w.unit.length-2?[2,4,6]:[2,4]])})});
 let best=reading(ws,j,len),b0=score(best);
 for(let round=0,better=true;better&&round<4;round++){better=false;
  for(const[o,k,vals]of opt)for(const v of vals){const was=o[k];if(v==was)continue;o[k]=v;const r=reading(ws,j,len),s=score(r);if(s>b0+1e-9){b0=s;best=r;better=true}else o[k]=was}}
 return[best,b0];
}
// يحسب احتمال بدائل كثيرة لنص واحد بسرعة: يعيد استعمال ما قبل الموضع المتغير وما بعده
function variants(lp,n,s){
 const y=[0];for(const c of s)y.push(ID[c],0);
 const T=lp.length/n,N=y.length,A=new Float64Array(T*N).fill(-1e9),Z=new Float64Array(T*N).fill(-1e9);
 A[0]=lp[0];if(N>1)A[1]=lp[y[1]];
 for(let t=1;t<T;t++)for(let i=0;i<N;i++){const q=(t-1)*N+i;let v=A[q];if(i)v=add(v,A[q-1]);if(i>2&&i%2&&y[i]!=y[i-2])v=add(v,A[q-2]);A[t*N+i]=v+lp[t*n+y[i]]}
 Z[T*N-1]=lp[(T-1)*n];if(N>1)Z[T*N-2]=lp[(T-1)*n+y[N-2]];
 for(let t=T-2;t>=0;t--)for(let i=0;i<N;i++){const q=(t+1)*N+i;let v=Z[q];if(i<N-1)v=add(v,Z[q+1]);if(i%2&&i<N-2&&y[i]!=y[i+2])v=add(v,Z[q+2]);Z[t*N+i]=v+lp[t*n+y[i]]}
 // احتمال النص بعد إبدال رموزه من p إلى q بـ x
 return(p,q,x)=>{
  const L=2*p,R=2*q+1,w=[y[L-1]??-1,0];for(const c of x)w.push(ID[c],0); // w[1] الفراغ قبل الموضع
  const M=w.length;let a=new Float64Array(M).fill(-1e9),b=new Float64Array(M),out=-1e9;
  for(let t=0;t<T;t++){
   b[0]=L?A[t*N+L-1]:-1e9;b[1]=A[t*N+L];
   for(let i=2;i<M;i++){let v=t?add(a[i],a[i-1]):i==2&&!L?0:-1e9;if(t&&i%2==0&&w[i]!=w[i-2]&&(i>2||L))v=add(v,a[i-2]);b[i]=v+lp[t*n+w[i]]}
   if(R<N&&t<T-1){const z=Z[(t+1)*N+R];out=add(out,b[M-1]+z);if((M>2||L)&&w[M-2]!=y[R])out=add(out,b[M-2]+z)}
   [a,b]=[b,a];
  }
  if(R<N){if(!L&&!x.length)out=add(out,Z[R]);return out}
  return add(a[M-1],M>2||L?a[M-2]:-1e9);
 };
}
const str=us=>us.map(u=>u.pre+ph(u)).join('');
function alts(u){
 const r=[];
 for(const c of NEAR[u.c])r.push([{c},`سُمعت ${NAME[c]} بدل ${NAME[u.c]}`,WEAK.includes(u.c+c)?'weak':'letter']);
 for(const v of['َ','ُ','ِ',''])if(v!=u.v0&&!(v==''&&(u.cut||u.free||u.d)))r.push([{v,m:''},`سُمع الحرف ${HAR[v]}، والصواب أن يكون ${HAR[u.v0]}`,'vowel']);
 if(u.d)r.push([{d:0},'سُمع بلا شدة، والصواب تشديده','shadda']);
 if(u.m)r.push(u.laz?[{m:'اا'},'سُمع مدّه قصيرًا، والصواب مدّه ست حركات','madd']:[{m:''},'سُمع قصيرًا، والصواب مدّه حركتين','madd']);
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
/* words: كلمات الآية من data.js. which: 'all' للآية، أو رقم الكلمة. يعيد:
   {ok:false,why} إن لم تُعرف القراءة، أو {ok:true,heard,words:[{t,u:[{t,s:'ok|doubt|bad',msg}]}],extra} */
export function judge(logits,n,words_,which='all'){
 const lp=logSoftmax(logits,n),heard=decode(lp,n);
 if(!heard)return{ok:false,why:'silent',heard};
 const all=which=='all',ws=all?words_:[words_[which]],many=Math.floor(ws.length/2);
 let[best,b0]=closest(ws,r=>ctc(lp,n,str(r)));
 const text=str(best),al=align([...text],[...heard]);
 // كلمة كاملة لم تُقرأ
 const lost=new Set;
 if(ws.length>1)for(let s0=b0;;){
  let w=-1;
  ws.forEach((_,i)=>{if(lost.has(i))return;const s=ctc(lp,n,str(best.filter(u=>u.w!=i&&!lost.has(u.w))));if(s>s0){s0=s;w=i}});
  if(w<0)break;lost.add(w);if(lost.size>many)break;
 }
 if(lost.size)b0=ctc(lp,n,str(best.filter(u=>!lost.has(u.w))));
 if(al.dist/text.length>(all?.6:.7)||lost.size>many)return{ok:false,why:'other',heard};
 const put=variants(lp,n,str(best.filter(u=>!lost.has(u.w))));
 let pos=0,at=0;const words=ws.map(w=>({t:w.t,u:[]}));
 best.forEach((u,q)=>{
  const own=(u.pre+ph(u)).length,from=pos;pos+=own;
  const res={t:u.t,s:'ok',msg:'',m:-99,over:-99};
  if(lost.has(u.w)){res.s='bad';res.msg='لم تُسمع الكلمة'}
  else{
   const p=at;at+=own;
   // over: كم تجاوز البديل عتبة نوعه، ونأخذ أشدها
   const tryAlt=(x,msg,kind)=>{const m=(x?put(p+u.pre.length,p+own,ph(x)):put(p,p+own,''))-b0,[a,b]=LIMIT[kind],o=m>b?100+m:m-a;if(o>res.over)Object.assign(res,{over:o,m,msg,kind})};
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
