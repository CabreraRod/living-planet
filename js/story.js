// Living planet: causes behind events, and the storyteller that paces the world

/* ---------- causality ---------- */
// Every event can name what led to it. A cause is a small copy of an earlier event ({id,text,t,y})
// or a plain reason ({text}), so chains survive even after old events scroll out of the log.
let evSeq=0;
const cs={winter:null,shift:null,dry:null,recent:[]}; // conditions in force right now, and the disasters behind them
function cz(x){
  if(!x)return null;
  if(typeof x==='string')return{text:x};
  return x.id!==undefined?{id:x.id,text:x.text,t:x.t,y:x.y,s:x.s}:{text:x.text};
}
function noteDisaster(e,x){
  if(!e)return;
  cs.recent.push(cz(e));if(cs.recent.length>12)cs.recent.shift();
  tense(x,e);
}
const recentCauses=span=>cs.recent.filter(c=>c.y===undefined?time-c.t<=span:!civ||c.t===civ.start);
function iceCauses(){
  const c=[];
  if(shiftT<-1.5&&before(cs.shift))c.push(cs.shift);
  if(winter>2&&before(cs.winter))c.push(cs.winter);
  if(set.sun<=-2)c.push(`a dimmer sun (Sun strength set to ${set.sun} °C)`);
  if(civ&&civ.warm<-0.5)c.push('a cooling climate');
  if(!c.length)c.push('bright ice reflecting sunlight and cooling the world further');
  return c;
}
function thawCauses(){
  const c=[];
  if(shiftT>1&&cs.shift)c.push(cs.shift);
  if(set.sun>=2)c.push(`a brighter sun (Sun strength set to +${set.sun} °C)`);
  if(civ&&civ.warm>0.5)c.push('industry warming the air');
  if(!c.length)c.push('the climate warming back once the cold had passed');
  return c;
}
function dyingCauses(){
  const c=recentCauses(25).slice(-3);
  if(flags.ice)c.push('an ice age');
  if(!c.length)c.push('a changing climate and fierce competition');
  return c;
}
// people remember what hurt them: these become the causes of collapses, revolutions and wars
function blame(k,e){if(!e)return;const cu=cults[k];if(!cu)return;cu.blame=cu.blame||[];cu.blame.push({e:cz(e),y:civ.year});if(cu.blame.length>8)cu.blame.shift()}
const blamesOf=(k,yrs)=>((cults[k]&&cults[k].blame)||[]).filter(b=>civ.year-b.y<=yrs).map(b=>b.e);
// short form of a cause for prose: its first sentence, with its date
function causeShort(c){
  let t=c.text.split('. ')[0].replace(/\.$/,'');
  if(LOWER.test(t))t=t[0].toLowerCase()+t.slice(1);
  if(c.y!==undefined)return`${t} (year ${fmt(c.y)})`;
  if(c.t!==undefined)return`${t} (${fmtShort(c.t)})`;
  return t;
}
const becauseOf=e=>e.c&&e.c.length?e.c.slice(0,2).map(causeShort).join(', and '):'';
function annalById(id){for(let k=annals.length-1;k>=0;k--)if(annals[k].id===id)return annals[k];return null}
// the "why?" panel under an event: its causes, and what led to those, up to three steps back
function whyList(e,depth){
  const ul=document.createElement('ul');ul.className='why';
  for(const c of e.c||[]){
    const li=document.createElement('li');
    const when=c.y!==undefined?`Year ${fmt(c.y)}`:c.t!==undefined?fmtShort(c.t):'';
    if(when){const b=document.createElement('b');b.textContent=when;li.append(b)}
    li.append(document.createTextNode(c.text));
    const full=c.id!==undefined?annalById(c.id):null,deeper=depth<3?full:null;
    // a cause the world can remove: replay history without it and see whether the effect still happens
    if(full&&testableKind(full)&&full.s!==undefined&&e.s!==undefined&&full.s<=e.s){
      const tb=document.createElement('button');tb.className='whyb';tb.textContent='Test this cause';
      const out=document.createElement('span');out.className='testout';
      tb.addEventListener('click',()=>{
        if(runJob){out.textContent=' Another test is running.';return}
        tb.disabled=true;out.textContent=' Starting…';
        testCause(e,full,m=>{out.textContent=' '+m},r=>{
          tb.disabled=false;
          if(r.error){out.textContent=' '+r.error;return}
          const verdict=r.withN===0?'The effect did not come back even with the cause, so this replay cannot judge it.'
            :r.withoutN<r.withN?(r.withoutN===0?(r.withN===r.n?'Confirmed: without it, the effect never happened.':'Needed, but not enough: without it the effect never happened, yet with it the effect came back only sometimes, so chance played a part too.'):'It mattered: without it, the effect became less likely.')
            :'Not needed: the effect happened anyway without it.';
          out.textContent=` With it: ${r.withN} of ${r.n} replays. Without it: ${r.withoutN} of ${r.n}. ${verdict}${r.exact?' The first replay reproduced history exactly.':''}`;
        });
      });
      li.append(' ',tb,out);
    }
    if(deeper&&deeper.c&&deeper.c.length)li.append(whyList(deeper,depth+1));
    ul.append(li);
  }
  return ul;
}

/* ---------- the storyteller ---------- */
// A director in the spirit of story-driven sims: it watches how tense the world is and how long it has
// been quiet, then sends a crisis, lets the world breathe, or offers an opportunity.
const STORY={
  calm:{rate:0.004,dis:0.35,max:6,civ:0.05},
  balanced:{rate:0.009,dis:0.6,max:9,civ:0.1},
  wild:{rate:0.02,dis:0.85,max:14,civ:0.2}};
const nar={tension:0,last:0,lastY:0,peak:0,peakE:null,beats:0};
function tense(x,e){
  nar.tension+=x;nar.last=time;if(civ)nar.lastY=civ.year;
  if(nar.tension>nar.peak){nar.peak=nar.tension;if(e)nar.peakE=cz(e)}
}
function moodOf(){const t=nar.tension;return t<1.5?'Quiet times':t<4?'Stirring':t<8?'Turbulent':'Catastrophe'}
function narrateDeep(){
  const S=STORY[set.story||'balanced'];
  nar.tension*=0.96;
  // after a great crisis has passed, say so
  if(nar.peak>6&&nar.tension<1.5){ev(`The worst is over: life recovers, and ${alive} species now live on ${wname}`,[nar.peakE]);nar.peak=0;nar.peakE=null}
  if(!S)return;
  const quiet=time-nar.last;
  let p=S.rate*(1+quiet/80);if(nar.tension>S.max)p*=0.1;
  if(rngN()>p)return;
  nar.beats++;
  if(nar.tension<S.max*0.5&&rngN()<S.dis){
    const r=rngN();
    if(r<0.15)drought(cellVec(rndCell(true)),false);
    else if(r<0.45)eruption(volcanoSite(false),false);
    else if(r<0.75&&!shiftLeft)climateShift(rngN()<0.5?-1:1,3+rngN()*5,20+((rngN()*40)|0),false);
    else if(!shiftLeft)climateShift(1,3+rngN()*3,25,false,'A long drought grips the continents');
  }else{
    const r=rngN();
    if(r<0.5){if(!breakthrough())landBridge()}
    else if(r<0.85){if(!landBridge())breakthrough()}
    else if(!shiftLeft)climateShift(1,1.5+rngN()*1.5,30,false,'A mild, gentle warmth settles over the world');
  }
}
function narrateCiv(){
  const S=STORY[set.story||'balanced'];if(!S)return;
  nar.tension*=0.8;
  const quiet=(civ.year-nar.lastY)/250;
  let p=S.civ*(1+quiet/8);if(nar.tension>S.max)p*=0.15;
  if(rngN()>p)return;
  nar.beats++;
  if(nar.tension<S.max*0.5&&rngN()<S.dis){
    const r=rngN();
    if(r<0.45)famine();
    else if(r<0.7)eruption(volcanoSite(true),false);
    else if(r<0.95||set.story!=='wild'){if(!shiftLeft)climateShift(rngN()<0.5?-1:1,2+rngN()*2,40,false)}
    else drought(cellVec(rndCell(true)),false);
  }else rngN()<0.55?goldenAge():conqueror();
}
// opportunities: the storyteller gives as well as takes
function breakthrough(){
  if(blocked('break'))return true;
  const R=fx('break');
  census();
  const c=[];for(let id=1;id<sp.length;id++){const s=sp[id];if(s.died===null&&SCNT[id]>=40&&SCNT[id]<=1500)c.push(id)}
  if(!c.length)return false;
  const par=c[(R()*c.length)|0],s=sp[par],g=mutate(s.g,0.4,R);
  g.tt=Math.min(16,g.tt*1.5);g.d=Math.min(0.7,g.d+0.08);if(g.pt!==undefined)g.pt=Math.min(0.7,g.pt*1.4);
  const id=newSpecies(par,g,true,undefined,R);if(!id)return false;
  const [O,P]=grids()[s.kind],L=OCCLK[s.kind],n=nOccK[s.kind];
  // start the new lineage somewhere the parent actually lives
  let i=-1;const o=n?(R()*n)|0:0;for(let k=0;k<n;k++){const j=L[(o+k)%n];if(O[j]===par){i=j;break}}
  if(i<0)return false;
  convert(O,i,par,id);for(let j=0;j<N;j++)if(O[j]===id)P[j]=0.5;
  const feat=[['seeds that wait out drought','roots that reach deep water'],['a gut that digests almost anything','thick fur against the cold'],
    ['pack hunting','keen night vision'],['tough shells','blooms that survive cold water'],['long migrations','gills for brackish water'],['speed in open water','ambush camouflage']][s.kind];
  ev(`A breakthrough: ${nm(id)} branches off from ${nm(par)} with ${pick(feat,R)}, and can thrive almost anywhere`).k='break';
  census();return true;
}
function landBridge(){
  if(blocked('bridge'))return true;
  const R=fx('bridge');
  const L=set.sea;
  for(let tr=0;tr<120;tr++){
    const i=(R()*N)|0;if(elev[i]<=L||!LAB[i])continue;
    const d=(R()*4)|0,path=[];let j=i;
    for(let k=0;k<14;k++){j=NB[j*4+d];if(elev[j]>L)break;path.push(j)}
    if(path.length<2||elev[j]<=L||!LAB[j]||LAB[j]===LAB[i])continue;
    for(const q of path){elev[q]=L+180+R()*220;cc[q]=1;const o=q*4;for(const x of[NB[o],NB[o+1],NB[o+2],NB[o+3]])if(elev[x]<L-300)elev[x]=L-150}
    ev(`A land bridge rises ${placeName(cellVec(path[path.length>>1]))}, joining two lands: plants and animals can cross`).k='bridge';
    analyze(2);census();return true;
  }
  return false;
}
// the storyteller spreads its gifts: larger peoples are likelier, but no one is chosen twice in a row
function chooseCulture(minLvl,minPop){
  const R=fx('gift');
  const c=[];let tot=0;
  for(let k=1;k<cults.length;k++){const cu=cults[k];if(cu.died===null&&cu.lvl>=minLvl&&cu.pop>=minPop&&civ.year-(cu.gift??-1e9)>2000){c.push(k);tot+=Math.sqrt(cu.pop)}}
  if(!c.length)return 0;
  let x=R()*tot;for(const k of c){x-=Math.sqrt(cults[k].pop);if(x<=0){cults[k].gift=civ.year;return k}}
  cults[c[0]].gift=civ.year;return c[0];
}
function goldenAge(){
  if(blocked('gold'))return;
  const k=chooseCulture(2,20);if(!k)return;
  cults[k].tp+=0.9;
  ev(`A golden age dawns among ${cname(k)}: art, trade and learning flourish`,['peace and plenty, and the storyteller\'s favour']).k='gold';
}
function conqueror(){
  if(blocked('lead'))return;
  const k=chooseCulture(1,100);if(!k)return;
  cults[k].lead=civ.year+500;
  const e=ev(`A great conqueror rises among ${cname(k)}, and their armies march`);e.k='lead';tense(2,e);
}
// storyteller controls
function syncStory(){
  document.querySelectorAll('[data-story]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.story===(set.story||'balanced')));
  $('mood').textContent=STORY[set.story||'balanced']?moodOf():'Off: only you change the world';
  $('tension').style.width=`${Math.min(100,nar.tension/14*100)}%`;
}
document.querySelectorAll('[data-story]').forEach(b=>b.addEventListener('click',()=>{set.story=b.dataset.story;act('set',{k:'story',v:set.story});syncStory()}));

/* ---------- watching the world for changes that link the layers ---------- */
// The world keeps slow baselines of rain and forest that ride with the crust. When a region falls well
// below its baseline, it becomes an event whose causes are whatever changed upstream: currents, climate, the land.
let RB=new Float32Array(N),nRB=new Float32Array(N),FB=new Float32Array(N),nFB=new Float32Array(N);
const PCY=new Int8Array(N),FORESTB=new Set([4,7,8,11,12]);
let mon={init:false,cur:-1e9,rain:-1e9,forest:-1e9};
const isForest=i=>elev[i]>set.sea&&FORESTB.has(biomeOf(elev[i],set.sea,T[i],rain[i]*12000));
const recentEv=(c,span)=>c&&(c.y===undefined?time-c.t<=span:true);
// a condition can only explain this step's climate if it was already in force before the climate was computed
const before=c=>c&&(c.s===undefined||c.s<tick);
const near=(a,b,d)=>!!a&&a[0]*b[0]+a[1]*b[1]+a[2]*b[2]>d;
function monitors(){
  const L=set.sea;
  if(!mon.init){for(let i=0;i<N;i++){RB[i]=rain[i];FB[i]=isForest(i)?1:0;PCY[i]=CY[i]}mon.init=true;return}
  // 1. ocean currents take new paths
  let n=0,sx=0,sy=0,sz=0;
  for(let i=0;i<N;i++){if(elev[i]>L){PCY[i]=0;continue}if(CY[i]!==PCY[i]){n++;sx+=PX[i];sy+=PY[i];sz+=PZ[i]}PCY[i]=CY[i]}
  if(n>140&&time-mon.cur>30){
    const geo=annals.filter(e=>e.y===undefined&&time-e.t<=30&&/collide|rift|land bridge|You push|You raise|You sink/.test(e.text)).slice(-2);
    const at=norm([sx,sy,sz]);
    const e=ev(`Ocean currents take new paths ${placeName(at)}`,geo.length?geo:['drifting continents reshaping the coasts']);
    cs.cur=cz(e);mon.cur=time;mon.curAt=at;
  }
  // 2. and 3. per continent: rain and forest against their baselines
  const reg=new Map();
  for(let i=0;i<N;i++){
    const c=LAB[i];if(!c||elev[i]<=L)continue;
    let g=reg.get(c);if(!g){g={n:0,r:0,rb:0,f:0,fb:0,x:0,y:0,z:0};reg.set(c,g)}
    const w=COSL[(i/W)|0];g.n+=w;g.r+=rain[i]*w;g.rb+=RB[i]*w;if(isForest(i))g.f+=w;g.fb+=FB[i]*w;g.x+=PX[i];g.y+=PY[i];g.z+=PZ[i];
  }
  let worstR=null,worstF=null;
  for(const g of reg.values()){
    if(g.n<0.006*AR)continue;
    const rr=g.r/Math.max(1e-6,g.rb),fr=g.f/Math.max(1e-6,g.fb);
    if(g.rb>0.004*g.n&&rr<0.68&&(!worstR||rr<worstR.v))worstR={v:rr,g};
    if(g.fb>0.08*g.n&&fr<0.68&&(!worstF||fr<worstF.v))worstF={v:fr,g};
  }
  if(worstR&&time-mon.rain>25){
    const g=worstR.g,at=norm([g.x,g.y,g.z]),where=placeName(at),c=[];
    // a cause has to be near enough to matter: currents within about 60 degrees
    if(recentEv(cs.cur,40)&&before(cs.cur)&&near(mon.curAt,at,0.5))c.push(cs.cur);
    if(shiftT<-1&&before(cs.shift))c.push(cs.shift);
    if(winter>2&&before(cs.winter))c.push(cs.winter);
    if(dry.left&&before(cs.dry)&&near(dry.v,at,0.5))c.push(cs.dry);
    if(!c.length)c.push('the land drifting away from its rains');
    const e=ev(`Rains fail across the land ${where}: rainfall drops by ${Math.round((1-worstR.v)*100)}%`,c);
    cs.rain=cz(e);mon.rain=time;mon.rainAt=at;noteDisaster(e,1);
  }
  if(worstF&&time-mon.forest>25){
    const g=worstF.g,at=norm([g.x,g.y,g.z]),where=placeName(at),c=[];
    if(recentEv(cs.rain,40)&&before(cs.rain)&&near(mon.rainAt,at,0.7))c.push(cs.rain);
    if(flags.ice)c.push('an ice age');
    if(shiftT<-1&&before(cs.shift))c.push(cs.shift);
    if(!c.length)c.push('a slow change of climate');
    const e=ev(`Forests shrink across the land ${where}: ${Math.round((1-worstF.v)*100)}% of them are lost`,c);
    cs.forest=cz(e);mon.forest=time;noteDisaster(e,1.5);
  }
  // baselines follow slowly
  for(let i=0;i<N;i++){RB[i]+=(rain[i]-RB[i])*0.15;FB[i]+=((isForest(i)?1:0)-FB[i])*0.15}
}
// in the age of people: where a people's rains have fallen far below normal, famine follows
function rainWatch(){
  if(!mon.init){for(let i=0;i<N;i++)RB[i]=rain[i];mon.init=true}
  const r=new Float64Array(cults.length),b=new Float64Array(cults.length);
  for(let i=0;i<N;i++){const c=CUL[i];if(c){r[c]+=rain[i];b[c]+=RB[i]}}
  let worst=0,wv=1;
  for(let k=1;k<cults.length;k++){const cu=cults[k];if(cu.died!==null||cu.pop<200||b[k]<=0)continue;const v=r[k]/b[k];if(v<wv&&civ.year-(cu.famAt??-1e9)>1000){wv=v;worst=k}}
  if(worst&&wv<0.75){
    const c=[];if(shiftT<-0.8&&before(cs.shift))c.push(cs.shift);if(winter>1&&before(cs.winter))c.push(cs.winter);
    if(dry.left&&before(cs.dry))c.push(cs.dry);
    if(!c.length)c.push('the winds carrying their rain elsewhere');
    const e=ev(`The rains fail across the lands of ${cname(worst)}: rainfall drops by ${Math.round((1-wv)*100)}%`,c);
    cs.rain=cz(e);famine(worst,e);
  }
  for(let i=0;i<N;i++)RB[i]+=(rain[i]-RB[i])*0.15;
}
