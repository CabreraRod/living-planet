// Living planet: chance, faith, war, ruins, god tools, challenges and the chronicle
/* ---------- a living world: chance, memory, faith, war, ruins, chronicle, challenges ---------- */
let shiftT=0,shiftTarget=0,shiftLeft=0,ruins=[null],past=[],annals=[],ach={};
let RU=new Uint16Array(N),nRU=new Uint16Array(N);
const KW=['plant','grazer','predator','plankton','sea animal','sea predator'];
const pk=(a,b)=>a<b?a*65536+b:b*65536+a;
const cellVec=i=>[PX[i],PY[i],PZ[i]];
const capit=s=>s[0].toUpperCase()+s.slice(1);
function rndCell(land){for(let k=0;k<500;k++){const i=(rng()*N)|0;if(!land||elev[i]>set.sea)return i}return(rng()*N)|0}
function within(v,cosr,f){for(let i=0;i<N;i++){if(PX[i]*v[0]+PY[i]*v[1]+PZ[i]*v[2]>cosr)f(i)}}
// whole species are lost in a catastrophe: animals and rare species most of all
function cull(pAnimal,pPlant,thin){
  census();
  const DIE=new Uint8Array(sp.length);
  for(let id=1;id<sp.length;id++){
    const q=sp[id];if(q.died!==null)continue;
    const base=q.kind===0||q.kind===3?pPlant:pAnimal,range=SCNT[id]<150?1.3:SCNT[id]<800?1:0.6;
    if(rng()<base*range)DIE[id]=1;
  }
  grids().forEach(([O,P],k)=>{const die=(k===0||k===3?0.6:1)*thin;for(let i=0;i<N;i++)if(O[i]){if(DIE[O[i]]||rng()<die){O[i]=0;P[i]=0}else P[i]*=0.6}});
}
// peoples near a disaster remember it; memories can turn into legends and faiths
function rememberNear(v,cosr,k,place){
  if(!civ)return[];
  const hit=new Set(),made=[];within(v,cosr,i=>{if(CUL[i])hit.add(CUL[i])});
  for(const c of hit){const cu=cults[c];cu.mem=cu.mem||[];const m={k,p:place,y:civ.year,who:c};cu.mem.push(m);made.push(m);if(cu.mem.length>6)cu.mem.shift()}
  return made;
}
function ruinCity(i,why){
  if(RU[i]||!CITY.has(i))return;
  const c=CUL[i]||civ.owner?.[i]||0,cu=cults[c];
  const ru={name:CITY.get(i),people:cu?cu.name:'a forgotten people',year:civ.year,myr:civ.start,lvl:cu?cu.lvl:0,fa:-1};ruins.push(ru);RU[i]=ruins.length-1;
  if(why)ru.e=cz(ev(`${CITY.get(i)}, a city of ${cu?cname(c):'a forgotten people'}, ${why}. Its ruins remain`,c?blamesOf(c,600).slice(-2):[]));
  return ru;
}
function asteroid(v,natural){
  if(!natural)pushUndo();
  const rad=0.05,kill=0.22,place=placeName(v);
  const mems=civ?rememberNear(v,Math.cos(kill*2),'rock',place):[],lost=[];if(civ)within(v,Math.cos(kill),i=>{if(HP[i]>=30){const r=ruinCity(i,'');if(r)lost.push(r)}});
  for(let i=0;i<N;i++){
    const d=PX[i]*v[0]+PY[i]*v[1]+PZ[i]*v[2];if(d<0.98)continue;
    const ang=Math.acos(Math.min(1,d));
    if(ang<kill){for(const [O,P] of grids()){O[i]=0;P[i]=0}if(civ){HP[i]=0;CUL[i]=0}}
    if(ang<rad){const w=1-ang/rad;elev[i]-=1800*w*w}
    else if(ang<rad*1.6)elev[i]+=500*(1-(ang-rad)/(rad*0.6));
  }
  // dust darkens the sky everywhere: whole species are lost and survivors thin out
  cull(0.6,0.3,0.5);
  if(civ)for(let i=0;i<N;i++)HP[i]*=0.6;
  winter=16;impactFx={v,t0:performance.now()};
  const t=natural?`An asteroid strikes ${place}. Dust darkens the sky`:`You strike ${wname} with an asteroid ${place}. Dust darkens the sky`;
  const e=natural?ev(t):editEv(t);cs.winter=cz(e);noteDisaster(e,8);
  for(const m of mems){m.e=cz(e);blame(m.who,e)}for(const r of lost)r.e=cz(e);
  census();if(civ)civTally();analyze(2);recolor();ui();drawTL();dirty=true;
}
function volcanoSite(nearPeople){
  for(let k=0;k<600;k++){
    const i=rng()<0.3?hotspots[(rng()*hotspots.length)|0]:(rng()*N)|0,o=i*4;
    if(nearPeople&&civ&&k<500&&!CUL[i])continue;
    if(elev[i]>set.sea-500&&(plate[NB[o]]!==plate[i]||plate[NB[o+2]]!==plate[i]||hotspots.includes(i)))return i;
  }
  return rndCell(true);
}
function eruption(i,byYou){
  const v=cellVec(i),L=set.sea,place=placeName(v);
  const mems=civ?rememberNear(v,Math.cos(0.3),'volcano',place):[],lost=[];if(civ)within(v,Math.cos(0.1),j=>{if(HP[j]>=30){const r=ruinCity(j,'');if(r)lost.push(r)}});
  within(v,Math.cos(0.13),j=>{
    const a=Math.acos(Math.min(1,PX[j]*v[0]+PY[j]*v[1]+PZ[j]*v[2]));
    if(a<0.035){elev[j]=Math.max(elev[j],L+800)+1400*(1-a/0.035);cc[j]=1}
    for(const [O,P] of grids()){O[j]=0;P[j]=0}if(civ){HP[j]=0;CUL[j]=0}
  });
  // flood basalts poison the air for a while
  cull(0.15,0.07,0.15);winter=Math.max(winter,7);
  const t=`${byYou?'You awaken a':'A'} supervolcano ${byYou?'':'erupts '}${place}. Ash and gas darken the sky`;
  const e=byYou?editEv(t):ev(t);cs.winter=cz(e);noteDisaster(e,5);
  for(const m of mems){m.e=cz(e);blame(m.who,e)}for(const r of lost)r.e=cz(e);
  census();if(civ)civTally();analyze(2);recolor();ui();dirty=true;
}
function climateShift(sign,mag,len,byYou,text){
  shiftTarget=sign*mag;shiftLeft=len;
  const t=text?text:byYou?(sign<0?'You plunge the world into an ice age':'You heat the world into a hothouse')
    :civ?(sign<0?'Volcanic haze brings centuries of cold':'A long age of heat and drought begins')
    :(sign<0?'The world cools into an icehouse, and glaciers spread':'Volcanic gases and restless seas warm the world: a hothouse age begins');
  const e=byYou?editEv(t):ev(t);cs.shift=cz(e);if(mag>2.5)tense(sign<0?4:3,e);
  if(civ)for(let k=1;k<cults.length;k++)if(cults[k].died===null)blame(k,e);
}
function climateTick(){
  shiftT+=(shiftTarget-shiftT)*0.15;
  if(shiftLeft>0&&--shiftLeft===0){shiftTarget=0;ev('The climate settles back',[cs.shift]);cs.shift=null}
}
function epidemic(){
  census();
  const c=[];for(let id=1;id<sp.length;id++){const s=sp[id];if(s.died===null&&(s.kind===1||s.kind===2||s.kind===4)&&SCNT[id]>250)c.push(id)}
  if(!c.length)return;
  const id=c[(rng()*c.length)|0],[O,P]=grids()[sp[id].kind];
  for(let i=0;i<N;i++)if(O[i]===id&&rng()<0.75){O[i]=0;P[i]=0}
  noteDisaster(ev(`A disease sweeps through ${nm(id)}, killing most of these ${KW[sp[id].kind]}s`,[`${nm(id)} crowding ${fmt(SCNT[id])} places`]),3);
  census();
}
function randomDeep(){
  if(set.random===false)return;
  const r=rng();
  if(r<0.002)asteroid(cellVec((rng()*N)|0),true);
  else if(r<0.007)eruption(volcanoSite(false),false);
  else if(r<0.011&&!shiftLeft)climateShift(rng()<0.5?-1:1,3+rng()*5,20+((rng()*40)|0),false);
  else if(r<0.019)epidemic();
}

/* ---------- peoples: faith, rule, war and peace, plague, collapse, ruins, discovery ---------- */
function foundFaith(c){
  const cu=cults[c],L=set.sea,mem=cu.mem||[];
  const m=mem.find(x=>x.k==='rock'||x.k==='volcano'||x.k==='ruin')||mem[0];
  let god;
  if(m&&m.k==='rock')god=`the burning star that fell ${/^at /.test(m.p)?'from the sky':m.p}`;
  else if(m&&m.k==='volcano')god=`the fire mountain that buried ${/^at /.test(m.p)?'the old lands':m.p.replace(/^near the city of /,'the city of ')}`;
  else if(m&&m.k==='ruin')god=`the Old Ones who built ${m.p}`;
  else if(m&&m.k==='plague')god=`the pale mother who sent ${m.p}`;
  else{
    const h=cu.home;let coast=false;for(let d=0;d<4;d++)if(elev[NB[h*4+d]]<=L)coast=true;
    const beast=gOcc[h]||cOcc[h];
    if(beast&&rng()<0.5)god=`the sacred ${KW[sp[beast].kind]} ${nm(beast)}`;
    else if(coast)god='the mother of the sea';
    else if(elev[h]-L>1800)god='the spirits of the high peaks';
    else if(T[h]>22)god='the sun';
    else if(T[h]<2)god='the long winter';
    else god='the rains and the green earth';
  }
  cu.faith={name:word(cu.lang,2),god,y:civ.year};
  const n=(civ.first.faiths||0)+1;civ.first.faiths=n;
  civ.told=civ.told||{};const key='faith:'+god;
  if(n<=4&&!civ.told[key]){civ.told[key]=1;ev(`The ${cu.faith.name} faith arises among ${cname(c)}, who worship ${god}`,m&&m.e?[m.e]:[])}
}
function govOf(cu){
  if(cu.lvl<1)return'bands';if(cu.lvl<3)return'chiefdom';
  if(cu.rev)return cu.lvl>=9?'democracy':'republic';
  if(cu.lvl>=5&&cu.cells>150)return'empire';
  return cu.cells>40?'kingdom':'city-states';
}
function politics(){
  for(let k=1;k<cults.length;k++){
    const cu=cults[k];if(cu.died!==null)continue;
    if(cu.lvl>=1&&!cu.faith&&cu.pop>20)foundFaith(k);
    if(cu.faith&&cu.faith.from&&!cu.faith.told&&cu.pop>=200){cu.faith.told=1;ev(`A schism: ${cname(k)} break with the ${cu.faith.from} faith and found the ${cu.faith.name} faith`)}
    // revolutions once ideas spread by print
    if(cu.lvl>=7&&!cu.rev&&(cu.gov==='kingdom'||cu.gov==='empire')&&rng()<0.12+(cu.hurt?0.2:0)){
      cu.rev=1;if(cu.pop>=100){const e=ev(`Revolution: ${cname(k)} overthrow their rulers and declare a republic`,[...blamesOf(k,500).slice(-1),'printing spreading new ideas']);tense(2,e);blame(k,e)}
    }
    const g=govOf(cu);
    if(g!==cu.gov){
      cu.govs=cu.govs||[];cu.govs.push([civ.year,g]);
      if(g==='empire'&&cu.pop>=500&&!cu.wasEmpire){cu.wasEmpire=1;ev(`${Cname(k)} forge an empire of ${fmtPop(cu.pop)} people`)}
      cu.gov=g;
    }
    cu.hurt=0;
    // legends: old disasters become myth
    for(const m of cu.mem||[]){
      if(m.leg||civ.year-m.y<800||rng()>0.25)continue;
      m.leg=1;civ.told=civ.told||{};if(cu.pop<100||civ.told[m.k+m.p]||(m.k==='ruin'&&(civ.told.ruins||0)>=3))continue;civ.told[m.k+m.p]=1;if(m.k==='ruin')civ.told.ruins=(civ.told.ruins||0)+1;
      const t=m.k==='rock'?`the fall of the burning star ${m.p} has become legend among ${cname(k)}: they say a god struck the earth`
        :m.k==='volcano'?`the fire mountain ${m.p} lives on in the legends of ${cname(k)} as the anger of the gods`
        :m.k==='plague'?`${cname(k)} still tell of ${m.p} as a punishment from the gods`
        :`${cname(k)} come to believe the builders of ${m.p} were gods`;
      ev(capit(t),m.e?[m.e]:[]);
    }
  }
}
function diplomacy(){
  const R=civ.rel,Wr=civ.war,A2=civ.ally;
  const routes=new Set(civ.routes.map(r=>pk(CUL[r.a],CUL[r.b])));let told=0;const say=(t,c)=>told<2?(told++,ev(t,c)):null;
  for(const k of civ.pairs){
    const a=Math.floor(k/65536),b=k%65536,A=cults[a],B=cults[b];
    if(!A||!B||A.died!==null||B.died!==null)continue;
    let r=R[k]??0;
    r+=(rng()-0.5)*0.35-0.04+(A.faith&&B.faith&&A.faith.name===B.faith.name?0.09:0)+(routes.has(k)?0.08:0)-(Math.abs(A.lvl-B.lvl)>=3?0.06:0);
    r=Math.max(-1,Math.min(1,r));R[k]=r;
    const big=A.pop>=100&&B.pop>=100;
    if(!Wr[k]&&r<-0.55&&A.lvl>=1&&B.lvl>=1){
      Wr[k]=civ.year;civ.wars++;A.wars=(A.wars||0)+1;B.wars=(B.wars||0)+1;
      const why=[];if(civ.discord&&civ.discord[k])why.push(civ.discord[k]);
      if(A.lead>civ.year||B.lead>civ.year)why.push(`the ambitions of a conqueror among the ${(A.lead>civ.year?A:B).name}`);
      why.push(A.faith&&B.faith&&A.faith.name!==B.faith.name?`rival faiths, the ${A.faith.name} and the ${B.faith.name}`:'rivalry along their border');
      if(big){const e=say(`War breaks out between ${cname(a)} and ${cname(b)}`,why);if(e){tense(1.5,e);blame(a,e);blame(b,e)}}
    }else if(Wr[k]&&(r>-0.1||rng()<0.12)){
      const yrs=civ.year-Wr[k];delete Wr[k];R[k]=Math.max(r,0);
      if(big&&yrs>=50)say(`${Cname(a)} and ${cname(b)} make peace after ${fmt(yrs)} years of war`,civ.peaceBy&&civ.peaceBy[k]?[civ.peaceBy[k]]:['exhaustion after long years of war']);
    }
    if(!A2[k]&&r>0.65){A2[k]=civ.year;if(A.pop>=1000&&B.pop>=1000)say(`${Cname(a)} and ${cname(b)} swear an alliance`)}
    else if(A2[k]&&r<0.2)delete A2[k];
  }
  civ.warSet=new Set(Object.keys(Wr).map(Number));
}
function plague(){
  const cand=[];let tot=0;
  for(let k=1;k<cults.length;k++){const cu=cults[k];if(cu.died===null&&cu.lvl>=2&&cu.pop>200){cand.push(k);tot+=cu.pop}}
  if(!cand.length)return;
  let x=rng()*tot,c=cand[0];for(const k of cand){x-=cults[k].pop;if(x<=0){c=k;break}}
  const adj=new Map();
  for(const k of civ.pairs){const a=Math.floor(k/65536),b=k%65536;(adj.get(a)||adj.set(a,[]).get(a)).push(b);(adj.get(b)||adj.set(b,[]).get(b)).push(a)}
  for(const r of civ.routes){const a=CUL[r.a],b=CUL[r.b];if(a&&b&&a!==b){(adj.get(a)||adj.set(a,[]).get(a)).push(b);(adj.get(b)||adj.set(b,[]).get(b)).push(a)}}
  const hit=new Set([c]);let front=[c];
  for(let round=0;round<3;round++){const nx=[];for(const a of front)for(const b of adj.get(a)||[])if(!hit.has(b)&&rng()<0.45){hit.add(b);nx.push(b)}front=nx}
  const name=`the ${word(cults[c].lang,2).toLowerCase()} fever`;let lost=0;
  for(let i=0;i<N;i++)if(CUL[i]&&hit.has(CUL[i])){const f=0.55+rng()*0.25;lost+=HP[i]*(1-f);HP[i]*=f}
  const ms=[];for(const k of hit){const cu=cults[k];cu.hurt=1;cu.mem=cu.mem||[];const m={k:'plague',p:name,y:civ.year};cu.mem.push(m);ms.push(m);if(cu.mem.length>6)cu.mem.shift()}
  const city=civ.cities.find(q=>q.c===c);
  const pe=ev(`${capit(name)} breaks out ${city?`in ${city.name}`:`among ${cname(c)}`}${hit.size>2?` and spreads to ${hit.size-1} more peoples`:hit.size>1?' and spreads to a neighbouring people':''}: ${fmtPop(lost)} die`,[civ.routes.length?'crowded cities linked by trade routes':'crowded towns']);
  for(const m of ms)m.e=cz(pe);for(const k of hit)blame(k,pe);noteDisaster(pe,3);
}
// a people breaks into n pieces around random seeds
function breakApart(k,n){
  const cells=[];for(let i=0;i<N;i++)if(CUL[i]===k)cells.push(i);
  if(cells.length<n*3)return 0;
  CLAB.fill(0);let qh=0,qt=0;const ids=[k];
  for(let s=0;s<n;s++){const i=cells[(rng()*cells.length)|0];if(CLAB[i])continue;const id=s?newCulture(k,driftLang(cults[k].lang),i):k;ids.push(id);CLAB[i]=id;Q[qt++]=i}
  while(qh<qt){const j=Q[qh++];for(let d=0;d<4;d++){const x=NB[j*4+d];if(CUL[x]===k&&!CLAB[x]){CLAB[x]=CLAB[j];Q[qt++]=x}}}
  for(const i of cells)if(CLAB[i])CUL[i]=CLAB[i];
  return ids.length-2;
}
function collapses(){
  for(let k=1;k<cults.length;k++){
    const cu=cults[k];if(cu.died!==null)continue;
    if(cu.pop>(cu.peak||0))cu.peak=cu.pop;
    const calm=civ.year-(cu.fellAt??-9999)<1500,fell=!calm&&cu.ph>800&&cu.pop<0.5*cu.ph,decline=!calm&&cu.gov==='empire'&&rng()<0.04;
    cu.ph=cu.pop;
    if(!fell&&!decline)continue;
    cu.fellAt=civ.year;
    for(let i=0;i<N;i++)if(CUL[i]===k)HP[i]*=fell?0.7:0.85;
    const parts=breakApart(k,2+((rng()*3)|0));
    if(parts>0&&cu.peak>=200){const e=ev(decline?`The ${cu.name} empire fractures into ${parts+1} rival peoples`:`The ${cu.name} civilisation collapses and splits into ${parts+1} peoples`,decline?[...blamesOf(k,800).slice(-2),'an empire grown too large to hold together']:blamesOf(k,600).slice(-3));tense(4,e)}
  }
}
// great cities that empty out become ruins
function ruinWatch(){
  civ.pkc=civ.pkc||{};
  for(const c of civ.cities){const r=civ.pkc[c.i];if(!r||HP[c.i]>r.hp)civ.pkc[c.i]={hp:HP[c.i],c:c.c}}
  for(const key of Object.keys(civ.pkc)){
    const i=+key,r=civ.pkc[key];
    if(r.hp>=80&&HP[i]<r.hp*0.08&&!RU[i]){const keep=CUL[i];CUL[i]=CUL[i]||r.c;ruinCity(i,'empties as its people leave');CUL[i]=keep;delete civ.pkc[key]}
  }
}
function discoveries(){
  const L=set.sea;let found=0;
  for(let i=0;i<N&&found<2;i++){
    const r=RU[i];if(!r||!CUL[i])continue;
    const ru=ruins[r],cu=cults[CUL[i]];
    if(ru.fa===civ.start||cu.lvl<(elev[i]>L?5:9)||rng()>0.2)continue;
    ru.fa=civ.start;found++;
    cu.mem=cu.mem||[];cu.mem.push({k:'ruin',p:ru.name,y:civ.year});
    const rwhy=ru.e?[ru.e]:[`the end of the age of the ${ru.people}`];
    if(ru.myr<civ.start){ev(`Archaeologists of ${cname(CUL[i])} uncover ${ru.name}${elev[i]<=L?' beneath the sea':''}, a city of the ${ru.people}, abandoned ${fmt(civ.start-ru.myr)} million years ago`,rwhy);achieve('ruins')}
    else ev(`${Cname(CUL[i])} dig up the ruins of ${ru.name}, a city of the ${ru.people} abandoned in year ${fmt(ru.year)}`,rwhy);
  }
  // naturalists find fossils of creatures long gone
  let best=0;for(let k=1;k<cults.length;k++){const cu=cults[k];if(cu.died===null&&cu.lvl>=7&&(!best||cu.pop>cults[best].pop))best=k}
  if(best&&(civ.fos||0)<15&&rng()<0.35){
    const c=[];for(let id=1;id<sp.length;id++){const s=sp[id];if(s.died!==null&&s.kind!==3&&!s.fos&&s.died<civ.start)c.push(id)}
    if(c.length){const id=c[(rng()*c.length)|0],s=sp[id];s.fos=1;civ.fos=(civ.fos||0)+1;
      ev(`Naturalists of ${cname(best)} describe fossils of ${nm(id)}, a ${KW[s.kind]} that died out ${fmt(civ.start-s.died)} million years before people`)}
  }
}
function randomCiv(){
  if(set.random===false)return;
  const r=rng();
  if(r<0.06)plague();
  else if(r<0.075)eruption(volcanoSite(true),false);
  else if(r<0.095&&!shiftLeft)climateShift(rng()<0.5?-1:1,2+rng()*2,40,false);
  else if(r<0.0965)asteroid(cellVec((rng()*N)|0),true);
}
function civWorld(){ // every 250 years
  politics();diplomacy();collapses();ruinWatch();discoveries();narrateCiv();spaceTick();
}
// the age of people can end, and the world goes on: ruins ride the plates into deep time
function endAge(reason){
  if(!civ)return;
  let n=0;
  for(let i=0;i<N;i++)if(HP[i]>=30&&CITY.has(i)&&!RU[i]){
    const cu=cults[CUL[i]];ruins.push({name:CITY.get(i),people:cu.name,year:civ.year,myr:civ.start,lvl:cu.lvl,fa:-1});RU[i]=ruins.length-1;n++;
  }
  let top=1;for(let k=1;k<cults.length;k++)if((cults[k].peak||0)>(cults[top].peak||0))top=k;
  const spc=civ.space;
  past.push({start:civ.start,years:civ.year,name:cults[top]?.name||'',peoples:cults.length-1,lvl:civ.ms,ruins:n,sp:nm(civ.sp),wars:civ.wars,
    colonies:spc?spc.colonies.map(c=>c.w):[],met:spc?spc.stars.filter(t=>t.met).map(t=>t.aname):[]});
  const yrs=civ.year;
  if(spc&&spc.colonies.length)setTimeout(()=>ev(`Far from ${wname}, the colonies on ${spc.colonies.map(c=>c.w).join(', ')} live on`),0);
  const keepEv=reason==='gone'?`The age of people ends after ${fmt(yrs)} years: the last of them are gone`:`You let the ages pass. After ${fmt(yrs)} years the people of ${wname} fade away`;
  civ=null;cults=[null];HP.fill(0);CUL.fill(0);CITY.clear();selCul=0;undo=[];
  flags.civEnd=time;
  const ee=ev(`${keepEv}, leaving ${n} ruined cities`,reason==='gone'?recentCauses(1e9).slice(-2):['your hand']);
  for(const r of ruins)if(r&&!r.e&&r.myr===past[past.length-1].start)r.e=cz(ee);
  if(set.layer==='people')set.layer='terrain';if(set.tree==='lang')set.tree='species';
  census();spin();analyze(2);syncCtl();recolor();ui();drawTL();drawTree();showSel();dirty=true;
}

/* ---------- god tools ---------- */
function introduce(v){
  if(!sel||!sp[sel])return;
  pushUndo();
  const s=sp[sel],k=s.kind,[O,P]=grids()[k],i=cellOf(v[0],v[1],v[2]);let n=0;
  within(v,Math.cos(0.035),j=>{if(habitable(k,j)){O[j]=sel;P[j]=0.5;n++}});
  if(!n){undo.pop();return}
  s.died=null;
  editEv(`You release ${nm(sel)} ${placeName(v)}`);
  census();recolor();ui();dirty=true;
}
function extinguish(){
  if(!sel||!sp[sel])return;
  pushUndo();
  const [O,P]=grids()[sp[sel].kind];for(let i=0;i<N;i++)if(O[i]===sel){O[i]=0;P[i]=0}
  editEv(`You wipe out ${nm(sel)}`);
  census();recolor();ui();drawTree();showSel();dirty=true;
}
const GENES=[
  ['t','Favourite temperature','°C',-25,40,1,k=>true],
  ['tt','Tolerance','± °C',3,16,0.5,k=>true],
  ['p','Favourite rain','mm',100,4000,50,k=>k===0],
  ['c','Toxins it makes or can eat','',0,1,0.05,k=>k===0||k===1||k===3||k===4],
  ['z','Body size (or prey size)','',0,1,0.05,k=>k===1||k===2||k===4||k===5],
  ['d','How far it spreads','',0.04,0.7,0.01,k=>true]];
function geneEditor(el){
  const s=sp[sel],g=s.g,box=document.createElement('div');box.className='genes';
  for(const [key,label,unit,min,max,step,ok] of GENES){
    if(!ok(s.kind))continue;
    const val=key==='p'?Math.round(10**(g.p??2.8)):g[key]??0.4;
    const lab=document.createElement('label');lab.htmlFor='g_'+key;
    const row=document.createElement('span');row.className='row';
    const a=document.createElement('span');a.textContent=label;const o=document.createElement('output');
    const inp=document.createElement('input');inp.type='range';inp.id='g_'+key;inp.min=min;inp.max=max;inp.step=step;inp.value=val;
    const show=()=>{o.textContent=`${(+inp.value).toFixed(step<1?2:0)} ${unit}`};show();inp.addEventListener('input',show);
    row.append(a,o);lab.append(row,inp);box.append(lab);
  }
  const go=document.createElement('button');go.className='b pri';go.textContent='Rewrite its genes';
  go.addEventListener('click',()=>{
    pushUndo();
    for(const [key] of GENES){const inp=$('g_'+key);if(!inp)continue;const v=+inp.value;g[key]=key==='p'?Math.log10(v):v}
    setG(sel);editEv(`You rewrite the genes of ${nm(sel)}`);recolor();showSel();dirty=true;
  });
  box.append(go);el.append(box);
}
function influence(c,how){
  if(!civ||!cults[c])return;
  pushUndo();
  const cu=cults[c];
  if(how==='inspire'){cu.tp+=1.2;editEv(`You inspire ${cname(c)}: new ideas spread among them`)}
  else for(const k of civ.pairs){
    const a=Math.floor(k/65536),b=k%65536;if(a!==c&&b!==c)continue;
    if(how==='discord')civ.rel[k]=-0.85;else{civ.rel[k]=0.6;delete civ.war[k]}
  }
  const ee=how==='discord'?editEv(`You sow discord between ${cname(c)} and their neighbours`):how==='peace'?editEv(`You bring peace to ${cname(c)} and their neighbours`):null;
  if(ee)for(const k of civ.pairs){const a=Math.floor(k/65536),b=k%65536;if(a!==c&&b!==c)continue;if(how==='discord'){civ.discord=civ.discord||{};civ.discord[k]=cz(ee)}else{civ.peaceBy=civ.peaceBy||{};civ.peaceBy[k]=cz(ee)}}
  diplomacy();showSel();
}

/* ---------- challenges ---------- */
const CH=[
  ['mind','Create intelligent life','People appear on the planet.'],
  ['five','Survive five mass extinctions','Life endures five great dyings.'],
  ['every','One species on every continent','A single species lives on every continent, at least three.'],
  ['peace','A civilisation without war','Reach printing without a single war anywhere.'],
  ['space','Reach space','A people launches a rocket into orbit.'],
  ['ruins','Rediscover a lost age','Archaeologists find the ruins of an earlier age of people.'],
  ['colony','Settle another world','A people founds a colony beyond the home planet.'],
  ['contact','Make contact','Another civilisation among the stars answers.']];
function achieve(id){
  if(ach[id])return;
  ach[id]=civ?`year ${fmt(civ.year)} of the age of people`:`${fmtShort(time)}`;
  const c=CH.find(x=>x[0]===id);ev(`Challenge complete: ${c[1]}`);renderCh();
}
function renderCh(){
  const ul=$('chal');if(!ul)return;ul.textContent='';
  for(const [id,t,d] of CH){
    const li=document.createElement('li');if(ach[id])li.className='done';
    const b=document.createElement('b');b.textContent=(ach[id]?'Done: ':'')+t;
    const s=document.createElement('span');s.textContent=ach[id]?` at ${ach[id]}`:` ${d}`;
    li.append(b,s);ul.append(li);
  }
}
// one species spread over every continent
function checkEverywhere(){
  if(ach.every||st.conts<3)return;
  const L=set.sea;let n=0;
  const size=new Map();for(let i=0;i<N;i++){const c=LAB[i];if(c&&elev[i]>L)size.set(c,(size.get(c)||0)+COSL[(i/W)|0])}
  const big=new Map();for(const [c,a] of size)if(a>0.008*AR)big.set(c,n++);
  if(n<3)return;
  const mask=new Int32Array(sp.length),all=(1<<Math.min(n,30))-1;
  for(const O of[occ,gOcc,cOcc])for(let i=0;i<N;i++){const s=O[i];if(!s)continue;const b=big.get(LAB[i]);if(b!==undefined&&b<30)mask[s]|=1<<b}
  for(let id=1;id<sp.length;id++)if(mask[id]===all){ev(`${nm(id)} now lives on every continent`);achieve('every');return}
}

/* ---------- the chronicle ---------- */
const LOWER=/^(The|A|An|Two|All|Life|Plants|Grazers|Predators|Sea|Every|Continents|Volcanic|Dust|Ash|You|Archaeologists|Naturalists|War|Revolution|Traders|Animals|Long|After|Again|Back|Mass|Challenge)\b/;
function sentence(e){
  const t=LOWER.test(e.text)?e.text[0].toLowerCase()+e.text.slice(1):e.text;
  const why=becauseOf(e);
  return(e.y!==undefined?`In year ${fmt(e.y)}, ${t}.`:`At ${fmtShort(e.t)}, ${t}.`)+(why?` This came after ${why}.`:'');
}
function chronicle(){
  const out=[],deep=annals.filter(e=>e.y===undefined),end=time,span=end>600?150:100;
  const boring=/collide|spreading ridge|swallowed|welded|diversifies|Rewound|Back in deep|peoples now speak/;
  for(let t0=0;t0<=end;t0+=span){
    const t1=Math.min(end,t0+span),ev2=deep.filter(e=>e.t>=t0&&e.t<t1+(t1===end?1:0));
    const born=sp.filter(s=>s&&s.born>=t0&&s.born<t1).length,died=sp.filter(s=>s&&s.died!==null&&s.died>=t0&&s.died<t1).length;
    const pts=spark.filter(p=>p.t>=t0&&p.t<=t1),last=pts[pts.length-1];
    const col=ev2.filter(e=>/collide/.test(e.text)).length,mass=ev2.some(e=>/Mass extinction/.test(e.text)),ice=pts.some(p=>p.ice>0.25);
    const title=mass?'A great dying':ice?'An age of ice':last&&last.an>Math.max(4,last.sp*0.5)?'The age of beasts':last&&last.sp>10?'The green age':last&&last.sea>0?'The living seas':'The barren ages';
    const p=[];
    if(last)p.push(`Land covers ${Math.round(last.land*100)}% of ${wname}${ice?', and ice reaches far from the poles':''}.`);
    if(col)p.push(col===1?'Two continents collide and push up a range of mountains.':`Continents collide ${col} times, raising great ranges.`);
    for(const e of ev2)if(!boring.test(e.text))p.push(sentence(e));
    if(born||died)p.push(`${born} species appear and ${died} die out.`);
    if(last&&(last.sp||last.an||last.sea))p.push(`By the end, ${last.sp} kinds of plant, ${last.an} of land animal and ${last.sea} of sea life are alive.`);
    out.push([`${title}, ${t0}–${t1} million years`,p.join(' ')]);
  }
  past.forEach((a,k)=>out.push([`${k?'Another':'The first'} age of people, from ${fmt(a.start)} million years`,
    `People arose from ${a.sp}. Over ${fmt(a.years)} years ${a.peoples} peoples rose and fell; the greatest were the ${a.name}. They reached ${LV[a.lvl]}, fought ${a.wars||0} wars, and left the ruins of ${a.ruins} cities behind.${a.colonies&&a.colonies.length?` Their colonies on ${a.colonies.join(', ')} outlived them.`:''}${a.met&&a.met.length?` They once spoke with the ${a.met.join(' and the ')} among the stars.`:''}`]));
  if(civ){
    const ce=annals.filter(e=>e.y!==undefined&&e.t===civ.start&&!boring.test(e.text)),step2=civ.year>8000?3000:2000;
    for(let y0=0;y0<=civ.year;y0+=step2){
      const y1=Math.min(civ.year,y0+step2),es=ce.filter(e=>e.y>=y0&&e.y<y1+(y1===civ.year?1:0));
      if(es.length)out.push([`The age of people, years ${fmt(y0)}–${fmt(y1)}`,es.map(sentence).join(' ')]);
    }
    const great=cults.filter(c=>c).sort((a,b)=>(b.peak||b.pop)-(a.peak||a.pop)).slice(0,5);
    for(const c of great){
      const govs=(c.govs||[]).map(g=>g[1]).filter((g,i,a)=>a.indexOf(g)===i);
      const towns=civ.cities.filter(x=>x.c===c.id).map(x=>x.name).slice(0,3);
      out.push([`The ${c.name}`,`A people since year ${fmt(c.born)}${c.par?`, who grew out of the ${cults[c.par].name}`:''}. ${c.faith?`They keep the ${c.faith.name} faith and worship ${c.faith.god}. `:''}${govs.length?`They have lived as ${govs.join(', then ')}. `:''}${c.wars?`They have fought ${c.wars} wars. `:''}${towns.length?`Their great cities: ${towns.join(', ')}. `:''}${c.died!==null?`They vanished in year ${fmt(c.died)}.`:`Today ${fmtPop(c.pop)} of them know ${LV[c.lvl]}.`}`]);
    }
  }
  const fos=sp.filter(s=>s&&s.fos).map(s=>nm(s.id)),dug=ruins.filter(r=>r&&r.fa>=0).map(r=>`${r.name} of the ${r.people}`);
  if(fos.length||dug.length)out.push(['The museum',`${fos.length?`Fossils described: ${fos.join(', ')}. `:''}${dug.length?`Ruins uncovered: ${dug.join(', ')}.`:''}`]);
  return out;
}
let chronAt=0,chronVis=false;
function renderChron(force){
  const el=$('chron');if(!el||(!force&&(!chronVis||performance.now()-chronAt<1500)))return;
  chronAt=performance.now();$('cname').textContent=wname;
  el.textContent='';
  for(const [h,p] of chronicle()){const a=document.createElement('h4');a.textContent=h;const b=document.createElement('p');b.textContent=p;el.append(a,b)}
}
const ioC=new IntersectionObserver(e=>{chronVis=e[0].isIntersecting;if(chronVis)renderChron(true)});ioC.observe($('chron'));
$('copyChron').addEventListener('click',()=>{
  const txt=`Chronicle of ${wname}\n\n`+chronicle().map(([h,p])=>`${h}\n${p}`).join('\n\n');
  navigator.clipboard?.writeText(txt).then(()=>{$('copyChron').textContent='Copied'},()=>{$('copyChron').textContent='Copy failed'});
  setTimeout(()=>{$('copyChron').textContent='Copy'},1800);
});
