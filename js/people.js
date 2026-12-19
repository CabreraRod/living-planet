// Living planet: peoples, languages, know-how and cities
/* ---------- people ---------- */
// The age of people runs on its own clock: each step is 25 years. Plates and new variants pause,
// but ecosystems keep reacting to people. A culture is a people with its own language and know-how.
const YSTEP=25;
const LV=['foraging','farming','boats','bronze and writing','iron','roads and empires','ocean-going ships','printing','steam power','electricity','spaceflight'];
const LVCAP=[0,30,40,60,80,100,120,160,600,900,1200],LVR=[0.03,0.05,0.06,0.07,0.08,0.09,0.1,0.12,0.22,0.25,0.2];
let civ=null,cults=[null],selCul=0;
const HP=new Float32Array(N),CUL=new Uint16Array(N),FQ=new Float32Array(N),FISH=new Float32Array(N),CITY=new Map();
const CONS=['t','k','m','n','r','s','l','d','b','v','z','h','p','g','th','sh','ch','w','y','f','q','x'];
const VOW=['a','e','i','o','u','ai','ei','au','ou','ia'];
const ENDS=['','n','r','s','l','m'];
function newLang(){
  const c=[],v=[];
  while(c.length<7){const x=pick(CONS,rngP);if(!c.includes(x))c.push(x)}
  while(v.length<3){const x=pick(VOW,rngP);if(!v.includes(x))v.push(x)}
  return{c,v,e:pick(ENDS,rngP)};
}
// languages drift: a sound or two changes, so daughter tongues stay recognisable
function driftLang(l){
  const n={c:l.c.slice(),v:l.v.slice(),e:l.e};
  if(rngP()<0.8)n.c[(rngP()*n.c.length)|0]=pick(CONS,rngP);
  if(rngP()<0.5)n.v[(rngP()*n.v.length)|0]=pick(VOW,rngP);
  if(rngP()<0.3)n.e=pick(ENDS,rngP);
  return n;
}
function word(l,k){let s='';for(let i=0;i<k;i++)s+=pick(l.c,rngP)+pick(l.v,rngP);s+=l.e;return s[0].toUpperCase()+s.slice(1)}
// the same, from a separate generator: for display only, so looking at things never changes history
function wordFx(l,k,r){const p=a=>a[(r()*a.length)|0];let s='';for(let i=0;i<k;i++)s+=p(l.c)+p(l.v);s+=l.e;return s[0].toUpperCase()+s.slice(1)}
function newCulture(par,lang,i){
  const p=par?cults[par]:null,id=cults.length,lg=lang||newLang();
  const faith=p&&p.faith?(rngP()<0.2?{name:word(lg,2),god:p.faith.god,y:civ.year,from:p.faith.name}:{...p.faith}):null;
  cults.push({id,par,born:civ.year,died:null,lang:lg,name:word(lg,2),hue:p?(p.hue+(rngP()-0.5)*70+360)%360:rngP()*360,tp:p?p.tp:0,lvl:p?p.lvl:0,pop:0,cells:0,home:i,
    faith,mem:p&&p.mem?p.mem.map(m=>({...m})):[],gov:p?p.gov:'bands',govs:[],wars:0,peak:0,ph:0,rev:p?p.rev:0});
  return id;
}
const cname=id=>cults[id]?`the ${cults[id].name}`:'';
const Cname=id=>cults[id]?`The ${cults[id].name}`:'';
function cultRGB(id){const c=cults[id];return c.rgb||(c.rgb=hsl(c.hue,0.68,0.56))}
function fmtPop(k){
  const n=k*1000;
  return n>=1e9?(n/1e9).toFixed(1)+' billion':n>=1e6?(n/1e6).toFixed(n>=1e7?0:1)+' million':n>=1e3?Math.round(n/1e3)+' thousand':String(Math.round(n));
}
function canStartCiv(){return !civ&&(aliveK[1]+aliveK[2])>0&&(!flags.civEnd||time-flags.civEnd>=30)}
// farmland quality and coastal fishing, refreshed now and then
function landQuality(){
  const L=set.sea;
  for(let i=0;i<N;i++){
    if(elev[i]<=L){FQ[i]=0;FISH[i]=0;continue}
    const a=(T[i]-18)/10,b=(LGP[i]-3.0)/0.35;FQ[i]=Math.exp(-(a*a+b*b));
    let f=0;for(let d=0;d<4;d++){const j=NB[i*4+d];if(elev[j]<=L&&sPop[j]>f)f=sPop[j]}FISH[i]=f;
  }
}
// how many people (in thousands) a cell can feed: wild food, fish, and fields once farming is known
function capacity(i,lvl){
  if(T[i]<-10)return 0.05;
  return 3*(pop[i]+1.5*gPop[i]+0.5*cPop[i])+2.5*FISH[i]*(lvl>=2?2:1)+FQ[i]*LVCAP[lvl]+0.2;
}
function startCiv(auto){
  if(!canStartCiv())return;
  // the cleverest lineage: the most widespread land animal
  let best=0,bc=0;
  for(let id=1;id<sp.length;id++){const s=sp[id];if(s.died===null&&(s.kind===1||s.kind===2)&&SCNT[id]>bc){bc=SCNT[id];best=id}}
  if(!best)return;
  undo=[];
  const pre={snap:snap(),hist:hist.slice(),spark:spark.slice(),events:events.slice(),annals:annals.slice(),died:sp.map(s=>s&&s.died),an:actions.length};
  civ={start:time,year:0,sp:best,warm:0,emit:0,extinct:0,first:{},cities:[],routes:[],spark:[],hist:[],pre,pop:0,n:0,ncity:0,ms:0,rel:{},war:{},ally:{},wars:0,pairs:[],warSet:new Set(),pkc:{},fos:0};
  for(let i=0;i<N;i++)LGP[i]=Math.log10(Math.max(20,rain[i]*12000));
  landQuality();
  const O=sp[best].kind===1?gOcc:cOcc,c=[];
  for(let i=0;i<N;i++)if(O[i]===best&&FQ[i]>0.3&&T[i]>2)c.push(i);
  if(!c.length)for(let i=0;i<N;i++)if(O[i]===best&&T[i]>0)c.push(i);
  if(!c.length)for(let i=0;i<N;i++)if(elev[i]>set.sea&&T[i]>5)c.push(i);
  if(!c.length){civ=null;return}
  const i=c[(rngP()*c.length)|0];
  cults=[null];HP.fill(0);CUL.fill(0);CITY.clear();selCul=0;
  const id=newCulture(0,null,i);
  CUL[i]=id;HP[i]=5;for(let d=0;d<4;d++){const j=NB[i*4+d];if(elev[j]>set.sea){CUL[j]=id;HP[j]=2}}
  ev(`${past.length?`Again, ${fmt(time-past[past.length-1].start)} million years after the last age of people, `:auto?`After ${fmt(time)} million years, `:''}${nm(best)}, a ${KN[sp[best].kind]}, grows clever. The first people, ${cname(id)}, appear`);achieve('mind');
  set.layer='people';
  civTally();cities();civ.spark.push(civPt());civ.hist.push(civSnap());
  syncCtl();recolor();ui();drawTL();drawTree();dirty=true;
}
function civStep(){
  civ.year+=YSTEP;
  climate(3,false);winter*=0.9;climateTick();
  ecology();
  if(civ.year%250===0)landQuality();
  people();
  civTally();
  techStep();
  civ.warm+=civ.emit;
  if(civ.year%250===0){
    civWorld();if(!civ)return;
    splitCultures();cities();civTally();analyze(false);checkEverywhere();renderChron();
    if(civ.pop===0){endAge('gone');return}
    civ.spark.push(civPt());
    civ.hist.push(civSnap());if(civ.hist.length>20)civ.hist=civ.hist.filter((_,k)=>k%2===0||k===civ.hist.length-1);
    drawTL();drawTree();
  }
}
function people(){
  const L=set.sea;
  for(let i=0;i<N;i++){
    const c=CUL[i];if(!c)continue;
    if(elev[i]<=L){CUL[i]=0;HP[i]=0;continue}
    const cu=cults[c],lvl=cu.lvl,K=capacity(i,lvl);
    let h=HP[i];h+=LVR[lvl]*h*Math.max(-0.5,1-h/K); // overcrowded places shrink, they don't vanish in a year
    if(h<0.05){CUL[i]=0;HP[i]=0;continue}
    HP[i]=h;
    // people press on wildlife: hunting, and fields replacing wild plants
    const press=Math.min(0.5,0.012*Math.sqrt(h));
    gPop[i]*=1-press;cPop[i]*=1-Math.min(0.6,press*1.3);
    if(lvl>=1){const f=Math.min(0.85,FQ[i]*h/(K+1)*1.5);if(pop[i]>1-f)pop[i]=Math.max(0.05,1-f)}
    if(h>0.4*K||rngP()<0.04)migrate(i,c,cu,h);
  }
}
function migrate(i,c,cu,h){
  const L=set.sea,dir=(rngP()*4)|0;let j=NB[i*4+dir],voyage=false;
  if(elev[j]<=L){
    const reach=cu.lvl>=6?30:cu.lvl>=2?5:0;if(!reach)return;
    let k=0;while(k<reach&&elev[j]<=L){j=NB[j*4+dir];k++}
    if(elev[j]<=L||rngP()>0.3)return; // most voyages fail
    voyage=true;
  }
  if(T[j]<-10)return;
  const m=Math.max(0.1,0.1*h),o=CUL[j];
  if(!o){
    CUL[j]=c;HP[j]=m;HP[i]-=m;
    if(voyage&&!civ.first.sea){civ.first.sea=1;ev(`${Cname(c)} sail across the sea and settle new shores`)}
  }else if(o===c){if(HP[j]<HP[i]){HP[j]+=m;HP[i]-=m}}
  else{
    // conquest: numbers and know-how against the defenders
    const a=h*Math.pow(1+cu.lvl,1.5),b=HP[j]*Math.pow(1+cults[o].lvl,1.5),war=(civ.warSet&&civ.warSet.has(pk(c,o)))||cu.lead>civ.year;
    if(war){HP[j]*=0.985;HP[i]*=0.99}
    if(a>(war?1.05:1.5)*b&&rngP()<(war?0.35:0.15)){CUL[j]=c;HP[j]*=0.6}
  }
}
function civTally(){
  for(let k=1;k<cults.length;k++){cults[k].pop=0;cults[k].cells=0}
  let tot=0,emit=0,n=0,ms=0;
  for(let i=0;i<N;i++){const c=CUL[i];if(!c)continue;const cu=cults[c];cu.pop+=HP[i];cu.cells++;tot+=HP[i]}
  for(let k=1;k<cults.length;k++){
    const cu=cults[k];if(cu.died!==null)continue;
    if(!cu.cells){cu.died=civ.year;continue}
    n++;if(cu.lvl>ms)ms=cu.lvl;
    if(cu.lvl>=8)emit+=cu.pop*(cu.lvl>=10?0.2:1);
  }
  civ.pop=tot;civ.n=n;civ.ms=ms;civ.emit=emit*1.5e-8;
  if(tot===0&&!civ.first.gone){civ.first.gone=1;ev('The last people vanish')}
}
const techCost=L=>L+0.25*L*(L-1);
const TECH=[null,
  c=>`${Cname(c)} begin farming`,
  c=>`${Cname(c)} build the first boats`,
  c=>`${Cname(c)} work bronze and invent writing`,
  c=>`${Cname(c)} smelt iron`,
  c=>`${Cname(c)} build roads and the first empire`,
  c=>`${Cname(c)} build ships that cross oceans`,
  c=>`${Cname(c)} invent printing`,
  c=>`${Cname(c)} harness steam. Industry begins, and the air starts to warm`,
  c=>`${Cname(c)} light their cities with electricity`,
  c=>`${Cname(c)} launch the first rocket into orbit. Life on ${wname} has reached space`];
function techStep(){
  // neighbours and trading partners pass on what they know
  const pairs=new Set(),add=(a,b)=>{if(a&&b&&a!==b)pairs.add(a<b?a*65536+b:b*65536+a)};
  for(let i=0;i<N;i++){const c=CUL[i];if(!c)continue;add(c,CUL[NB[i*4]]);add(c,CUL[NB[i*4+3]])}
  for(const r of civ.routes)add(CUL[r.a],CUL[r.b]);
  civ.pairs=[...pairs];
  const part=new Map();
  for(const k of pairs){
    const a=Math.floor(k/65536),b=k%65536,A=cults[a],B=cults[b];
    part.set(a,(part.get(a)||0)+1);part.set(b,(part.get(b)||0)+1);
    if(A.tp>B.tp)B.tp+=0.03*(A.tp-B.tp);else A.tp+=0.03*(B.tp-A.tp);
  }
  for(let k=1;k<cults.length;k++){
    const cu=cults[k];if(cu.died!==null)continue;
    cu.tp+=0.004*Math.log10(1+cu.pop)*(1+0.3*Math.min(6,part.get(k)||0))*(1+0.25*cu.lvl);
    while(cu.lvl<10&&cu.tp>=techCost(cu.lvl+1)){cu.lvl++;if(!civ.first[cu.lvl]){civ.first[cu.lvl]=1;ev(TECH[cu.lvl](k));if(cu.lvl===7&&!civ.wars)achieve('peace');if(cu.lvl===10)achieve('space')}}
  }
}
function splitCultures(){
  let n=cults.filter(c=>c&&c.died===null).length;
  const before=cults.length;
  // groups cut off from their people become a people of their own
  CLAB.fill(0);const cs=[0],csz=[0],seed=[0];let lab=0;
  for(let i=0;i<N;i++){
    const c=CUL[i];if(!c||CLAB[i])continue;
    lab++;let qh=0,qt=0;Q[qt++]=i;CLAB[i]=lab;
    while(qh<qt){const j=Q[qh++];for(let d=0;d<4;d++){const k=NB[j*4+d];if(!CLAB[k]&&CUL[k]===c){CLAB[k]=lab;Q[qt++]=k}}}
    cs.push(c);csz.push(qt);seed.push(i);
  }
  const big=new Map();
  for(let c=1;c<=lab;c++){const b=big.get(cs[c]);if(b===undefined||csz[c]>csz[b])big.set(cs[c],c)}
  const to=new Int32Array(lab+1);
  for(let c=1;c<=lab;c++){
    if(csz[c]<4||big.get(cs[c])===c||n>=120)continue;
    to[c]=newCulture(cs[c],driftLang(cults[cs[c]].lang),seed[c]);n++;
  }
  for(let i=0;i<N;i++){const t=to[CLAB[i]];if(t)CUL[i]=t}
  // large peoples break apart along their far edges
  for(let k=1;k<before;k++){
    const cu=cults[k];if(cu.died!==null||cu.cells<100||n>=120||rngP()>cu.cells/2500)continue;
    const cells=[];for(let i=0;i<N;i++)if(CUL[i]===k)cells.push(i);
    if(!cells.length)continue;
    const id=newCulture(k,driftLang(cu.lang),cells[(rngP()*cells.length)|0]),lim=cells.length/3;
    let qh=0,qt=0;Q[qt++]=cults[id].home;CUL[cults[id].home]=id;
    while(qh<qt&&qt<lim){const j=Q[qh++];for(let d=0;d<4;d++){const x=NB[j*4+d];if(CUL[x]===k&&qt<lim){CUL[x]=id;Q[qt++]=x}}}
    n++;
  }
  if(cults.length>before){
    if(!civ.first.split){const c=cults[before];civ.first.split=1;ev(`${Cname(c.id)} break away from ${cname(c.par)}, speaking a new tongue`)}
    const lv=civ.first.np||0,next=[10,25,50,100][lv];
    if(next&&n>=next){civ.first.np=lv+1;ev(`${n} peoples now speak ${n} languages`)}
  }
}
function cities(){
  const cand=[];for(let i=0;i<N;i++)if(HP[i]>=50)cand.push(i);
  cand.sort((a,b)=>HP[b]-HP[a]);
  civ.ncity=cand.length;
  const top=cand.slice(0,24);
  civ.cities=top.map(i=>{if(!CITY.has(i))CITY.set(i,word(cults[CUL[i]].lang,2+(rngP()<0.4?1:0)));return{i,name:CITY.get(i),c:CUL[i]}});
  if(top.length&&!civ.first.city){civ.first.city=1;ev(`${CITY.get(top[0])}, the first city, rises among ${cname(CUL[top[0]])}`)}
  // trade links nearby cities of peoples who can write; ocean-going ships reach much farther
  civ.routes=[];
  for(let a=0;a<top.length;a++)for(let b=a+1;b<top.length;b++){
    const A=top[a],B=top[b],ca=cults[CUL[A]],cb=cults[CUL[B]];
    if(ca.lvl<3||cb.lvl<3||civ.routes.length>=40)continue;
    const d=PX[A]*PX[B]+PY[A]*PY[B]+PZ[A]*PZ[B];
    if(d>(ca.lvl>=6&&cb.lvl>=6?0.5:0.94))civ.routes.push({a:A,b:B});
  }
  if(civ.routes.length&&!civ.first.trade){const r=civ.routes[0];civ.first.trade=1;ev(`Traders link ${CITY.get(r.a)} and ${CITY.get(r.b)}`)}
}
function civPt(){return{y:civ.year,pop:civ.pop,n:civ.n,warm:civ.warm}}
function civSnap(){
  return{year:civ.year,base:snap(),HP:HP.slice(),CUL:CUL.slice(),cults:JSON.parse(JSON.stringify(cults.map(c=>c&&{...c,rgb:undefined}))),
    warm:civ.warm,first:{...civ.first},extinct:civ.extinct,city:[...CITY],
    fq:FQ.slice(),fish:FISH.slice(),
    pol:JSON.stringify({rel:civ.rel,war:civ.war,ally:civ.ally,wars:civ.wars,pkc:civ.pkc,fos:civ.fos,space:civ.space||null,cities:civ.cities,routes:civ.routes,pairs:civ.pairs,
      n:civ.n,ms:civ.ms,pop:civ.pop,ncity:civ.ncity,emit:civ.emit,told:civ.told||{},discord:civ.discord||{},peaceBy:civ.peaceBy||{}}),an:annals.length};
}
// put a people-era snapshot back (shared by rewind and undo)
function civApply(s){
  for(const x of sp)if(x&&x.cdy!==undefined&&x.cdy>s.year){x.died=null;delete x.cdy}
  HP.set(s.HP);CUL.set(s.CUL);cults=JSON.parse(JSON.stringify(s.cults));
  civ.year=s.year;civ.warm=s.warm;civ.first={...s.first};civ.extinct=s.extinct;
  Object.assign(civ,JSON.parse(s.pol));civ.warSet=new Set(Object.keys(civ.war).map(Number));
  CITY.clear();for(const [k,v] of s.city)CITY.set(k,v);
  if(s.fq){FQ.set(s.fq);FISH.set(s.fish)}
}
function civRewind(s){
  undo=[];
  load(s.base);civApply(s);actions=actions.filter(a=>a.s<s.base.tick);
  civ.spark=civ.spark.filter(p=>p.y<=s.year);civ.hist=civ.hist.filter(h=>h.year<=s.year);
  events=events.filter(e=>e.y===undefined||e.y<=s.year);annals=annals.filter(e=>e.y===undefined||e.t!==civ.start||e.y<=s.year);
  if(selCul>=cults.length)selCul=0;
  census();civTally();
  ev(`Rewound to year ${fmt(s.year)}. Change something and history branches from here`);syncCtl();
  recolor();ui();drawTL();drawTree();showSel();dirty=true;
}
function backToDeep(){
  const p=civ&&civ.pre;if(!p)return;
  undo=[];
  load(p.snap);actions.length=Math.min(actions.length,p.an);
  hist=p.hist;spark=p.spark;events=p.events;annals=p.annals||annals.filter(e=>e.y===undefined);
  civ=null;cults=[null];HP.fill(0);CUL.fill(0);CITY.clear();selCul=0;
  flags.nociv=1;act('nociv',{});
  if(set.layer==='people')set.layer='terrain';
  if(set.tree==='lang')set.tree='species';
  census();analyze(2);
  ev('Back in deep time, before people. New variants appear again');
  syncCtl();recolor();ui();drawTL();drawTree();showSel();dirty=true;
}
// screen position of a cell's centre, or null if it is on the far side of the globe
function cellScreen(i){
  if(set.view==='map')return[((i%W)+0.5)/W*cv.width,(((i/W)|0)+0.5)/H*cv.height];
  const cp=Math.cos(pitch),sp2=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
  const wx=PX[i],wy=PY[i],wz=PZ[i];
  const vx=wx*cy+wz*sy,z1=-wx*sy+wz*cy,vy=wy*cp-z1*sp2,vz=wy*sp2+z1*cp;
  if(vz<0.08)return null;
  return[S/2-vx*R,S/2-vy*R];
}
function drawCivOverlay(){
  if(!civ||!civ.cities.length)return;
  const k=cv.width/Math.max(1,cv.clientWidth);
  ctx.save();
  ctx.lineWidth=1.3*k;ctx.strokeStyle='rgba(255,214,150,0.75)';
  for(const r of civ.routes){const a=cellScreen(r.a),b=cellScreen(r.b);if(!a||!b)continue;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke()}
  ctx.font=`600 ${Math.round(13*k)}px Inter,system-ui,sans-serif`;ctx.textBaseline='middle';
  const boxes=[];
  civ.cities.slice(0,12).forEach((c,n)=>{
    const p=cellScreen(c.i);if(!p)return;
    ctx.fillStyle='#fff';ctx.strokeStyle='rgba(7,10,19,0.85)';ctx.lineWidth=3*k;
    ctx.beginPath();ctx.arc(p[0],p[1],(n<3?3.6:2.6)*k,0,TAU);ctx.stroke();ctx.fill();
    // biggest cities are labelled first; a name that would overlap one already drawn is left off
    const x=p[0]+6*k,y=p[1],tw=ctx.measureText(c.name).width,hh=15*k;
    if(boxes.some(q=>x<q.x+q.w&&x+tw>q.x&&Math.abs(y-q.y)<hh))return;
    boxes.push({x,y,w:tw});
    ctx.strokeText(c.name,x,y);ctx.fillText(c.name,x,y);
  });
  ctx.restore();
}
