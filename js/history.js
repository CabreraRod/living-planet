// Living planet: analysis, events, rewind history and the simulation step
/* ---------- analysis, events, history ---------- */
function analyze(silent){
  const L=set.sea;let land=0,ts=0,mx=-1e9;
  for(let y=0;y<H;y++){const w=COSL[y];for(let x=0;x<W;x++){const i=y*W+x;ts+=T[i]*w;if(elev[i]>L)land+=w;if(elev[i]>mx)mx=elev[i]}}
  LAB.fill(0);let comp=0,best=0,conts=0;
  for(let i=0;i<N;i++){
    if(LAB[i]||elev[i]<=L)continue;
    comp++;let qh=0,qt=0,a=0;Q[qt++]=i;LAB[i]=comp;
    while(qh<qt){const j=Q[qh++];a+=COSL[(j/W)|0];const o=j*4;
      for(let d=0;d<4;d++){const n=NB[o+d];if(!LAB[n]&&elev[n]>L){LAB[n]=comp;Q[qt++]=n}}}
    if(a>best)best=a;if(a>0.008*AR)conts++;
  }
  const share=land?best/land:0;
  st={land:land/AR,ice:iceFrac,temp:ts/AR,peak:mx-L,plates:plates.filter(p=>p&&p.alive).length,conts,share};
  if(silent===2)return; // refresh numbers only; leave milestones for the simulation to report
  const f=flags,say=silent?()=>{}:ev;
  if(!f.sup&&share>0.75&&st.land>0.12){f.sup=1;say('All land joins into one supercontinent')}
  else if(f.sup&&share<0.55){f.sup=0;say('The supercontinent breaks apart')}
  if(!f.ice&&iceFrac>0.2){f.ice=1;say('An ice age begins',iceCauses())}
  else if(f.ice&&iceFrac<0.13){f.ice=0;say('The ice age ends',thawCauses())}
  if(!f.snow&&iceFrac>0.55){f.snow=1;const e=say('The planet freezes over into a snowball world',iceCauses());if(e)tense(6,e)}
  else if(f.snow&&iceFrac<0.4){f.snow=0;say('The snowball thaws',thawCauses())}
  if(!f.peak&&st.peak>6500){f.peak=1;say('A mountain range climbs past 6,500 m')}
  else if(f.peak&&st.peak<5500)f.peak=0;
  const lv=f.div||0,next=[10,25,50,100,200][lv];
  if(next&&alive>=next){f.div=lv+1;say(`Life diversifies: ${alive} species now alive`)}
  deaths=deaths.filter(t=>t>time-20);
  if(!civ&&deaths.length>=8&&deaths.length>0.35*(alive+deaths.length)&&time-(f.mx??-99)>60){
    f.mx=time;const e=say(`Mass extinction: ${deaths.length} species vanish in 20 million years`,dyingCauses());if(e)tense(4,e);
  }
  if(alive===0&&sp.length>1&&!silent&&time<400){say('Every living thing dies out');seedLife(true)}
  else if(alive===0&&sp.length>1&&!f.dead){f.dead=1;say('The last species dies out. The planet is lifeless')}
  // food-web milestones: herds and hunters crash, kingdoms die out and may evolve again
  const old=spark.length>=3?spark[spark.length-2]:null;
  if(old){
    if(old.gc>300&&nOccK[1]<0.45*old.gc&&time-(f.gcr??-99)>50){f.gcr=time;say('Grazer herds crash across the planet')}
    if(old.pc>150&&nOccK[2]<0.45*old.pc&&time-(f.pcr??-99)>50){f.pcr=time;say('Predator numbers collapse')}
  }
  if(f.g&&aliveK[1]===0){f.g=0;f.c=0;say('The last grazer dies out. Plants have the land to themselves',recentCauses(40).slice(-2))}
  else if(f.c&&aliveK[2]===0){f.c=0;say('The last predator dies out')}
  if(f.sw&&aliveK[4]===0){f.sw=0;f.spr=0;say('The last sea animal dies out')}
  else if(f.spr&&aliveK[5]===0){f.spr=0;say('The last sea predator dies out')}
  if(old&&old.sc>300&&nOccK[4]<0.45*old.sc&&time-(f.scr??-99)>50){f.scr=time;say('Sea animal shoals crash')}
  if(f.pl&&aliveK[0]===0){f.pl=0;say('Plants vanish from the land')}
}
let capT=null;
const QUIET=/collide|spreading ridge|swallowed|welded|peoples now speak|Rewound|climate settles/;
function caption(e){
  const c=$('cap');if(!c||labOn||quiet||QUIET.test(e.text))return;
  c.textContent='';const b=document.createElement('b');b.textContent=e.y!==undefined?`Year ${fmt(e.y)}`:fmtShort(e.t);
  c.append(b,document.createTextNode(e.text));
  if(e.c&&e.c[0]){const s=document.createElement('small');s.textContent=`After ${causeShort(e.c[0])}`;c.append(s)}
  c.classList.add('on');
  clearTimeout(capT);capT=setTimeout(()=>c.classList.remove('on'),4500);
}
// every event gets an id, and may name its causes (earlier events or plain reasons)
function ev(text,causes){
  const e=civ?{t:time,y:civ.year,text}:{t:time,text};e.id=++evSeq;e.s=tick;
  if(causes){const c=causes.map(cz).filter(Boolean).slice(0,4);if(c.length)e.c=c}
  if(onEv)onEv(e);
  events.push(e);caption(e);annals.push(e);if(annals.length>3000)annals.splice(0,500);if(events.length>80)events.shift();renderEvents();
  return e;
}
function renderEvents(){
  if(quiet)return;
  const ol=$('events');ol.textContent='';
  for(let k=events.length-1;k>=0;k--){
    const li=document.createElement('li'),b=document.createElement('b');
    const e=events[k];if(e.ed)li.className='ed';b.textContent=e.y!==undefined?`Year ${fmt(e.y)}`:fmtShort(e.t);li.append(b,document.createTextNode(events[k].text));
    if(e.c){
      const w=document.createElement('button');w.className='whyb';w.textContent='Why?';w.setAttribute('aria-expanded','false');
      w.addEventListener('click',()=>{const open=w.getAttribute('aria-expanded')==='true';w.setAttribute('aria-expanded',String(!open));const old=li.querySelector('.why');if(old)old.remove();if(!open)li.append(whyList(e,1))});
      li.append(' ',w);
    }
    ol.append(li);
  }
}
function fmtShort(t){return t<1000?`${t} Myr`:`${(t/1000).toFixed(2)} Gyr`}
// an exact copy of the world at this step: everything the simulation needs to carry on identically
function snap(){return{t:time,tick,r:streamState(),e:elev.slice(),p:plate.slice(),c:cc.slice(),a:age.slice(),pl:JSON.stringify(plates),fb,ice:iceFrac,ns:nextSplit,fl:JSON.stringify(flags),
  L:grids().map(([O,P])=>[O.slice(),P.slice()]),nsp:sp.length,spx:JSON.stringify(sp.slice(1).map(s=>[s.died,s.cdy??null,s.fos?1:0,s.g])),
  ru:RU.slice(),rain:rain.slice(),M:M.slice(),T:T.slice(),deaths:deaths.slice(),col:col.slice(),grow,winter,shift:[shiftT,shiftTarget,shiftLeft],dry:JSON.stringify(dry),
  cs:JSON.stringify(cs),nar:JSON.stringify(nar),ruins:JSON.stringify(ruins),past:JSON.stringify(past),rb:RB.slice(),fbs:FB.slice(),pcy:PCY.slice(),mon:JSON.stringify(mon),
  set:{sun:set.sun,sea:set.sea,tect:set.tect,evo:set.evo,story:set.story}}}
function sparkPt(){return{t:time,land:st.land,ice:st.ice,sp:aliveK[0],an:aliveK[1]+aliveK[2],sea:aliveK[3]+aliveK[4]+aliveK[5],gc:nOccK[1],pc:nOccK[2],sc:nOccK[4]}}
function load(s){
  elev.set(s.e);plate.set(s.p);cc.set(s.c);age.set(s.a);
  plates=JSON.parse(s.pl);time=s.t;tick=s.tick;fb=s.fb;iceFrac=s.ice;nextSplit=s.ns;flags=JSON.parse(s.fl);platesRGB();
  grids().forEach(([O,P],k)=>{O.set(s.L[k][0]);P.set(s.L[k][1])});
  RU.set(s.ru);rain.set(s.rain);M.set(s.M);T.set(s.T);deaths=s.deaths.slice();col.set(s.col);grow=s.grow;winter=s.winter;[shiftT,shiftTarget,shiftLeft]=s.shift;dry=JSON.parse(s.dry);
  if(s.rb){RB.set(s.rb);FB.set(s.fbs);PCY.set(s.pcy);mon=JSON.parse(s.mon)}
  Object.assign(cs,JSON.parse(s.cs));Object.assign(nar,JSON.parse(s.nar));ruins=JSON.parse(s.ruins);past=JSON.parse(s.past);
  sp.length=s.nsp;
  JSON.parse(s.spx).forEach((a,k)=>{const q=sp[k+1];q.died=a[0];if(a[1]===null)delete q.cdy;else q.cdy=a[1];if(a[2])q.fos=1;else delete q.fos;q.g=a[3];setG(k+1)});
  Object.assign(set,s.set);setStreams(s.r);curKey='';
  if(sel>=sp.length)sel=0;census();analyze(2);
}
function rewind(s){
  undo=[];
  load(s);
  // the saved moment is exact: left alone it replays the same future; change something and history branches
  actions=actions.filter(a=>a.s<s.tick);
  hist=hist.filter(h=>h.t<=s.t);spark=spark.filter(p=>p.t<=s.t);const keep=e=>e.t<s.t||(e.t===s.t&&e.y===undefined);events=events.filter(keep);annals=annals.filter(keep);
  ev(`Rewound to ${fmtShort(s.t)}. Change something and history branches from here`);syncCtl();
  recolor();ui();drawTL();drawTree();dirty=true;
}

/* ---------- step ---------- */
function step(){
  tick++;
  if(civ){civStep();return}
  if(time>=1000&&!flags.nociv&&canStartCiv()&&(!flags.civEnd||time-flags.civEnd>=250)){startCiv(true);return}
  time++;
  tectonics();surface();
  if(time%5===0)plateMaint();
  // climate changes little within a million years: refresh it every other step, a little more thoroughly
  if(time%2===0||winter>0.5||shiftLeft||dry.left)climate(8,false);winter*=0.65;
  ecology();narrateDeep();climateTick();
  if(time%10===0){
    for(let k=0;k<6;k++)vicariance(k);
    analyze(false);monitors();spark.push(sparkPt());checkEverywhere();
    if(!ach.five&&alive>0&&annals.filter(e=>/Mass extinction/.test(e.text)).length>=5)achieve('five');
    renderChron();
    if(spark.length>800)spark=spark.filter((_,i)=>i%2===0);
    if(time%Math.max(10,hist.length>1?hist[1].t-hist[0].t:10)===0){hist.push(snap());if(hist.length>30)hist=hist.filter((_,i)=>i%2===0)}
    drawTL();drawTree();
  }
}
