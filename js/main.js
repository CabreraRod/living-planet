// Living planet: the main loop, and saving across reloads
/* ---------- loop ---------- */
let last=performance.now(),acc=0,lastDraw=0;
function frame(now){
  if(labOn){last=now;requestAnimationFrame(frame);return} // the laboratory has the simulation for now
  const dt=Math.min(0.1,(now-last)/1000);last=now;
  if(set.play){
    acc+=dt*set.rate;const t0=performance.now();let did=0;
    while(acc>=1&&performance.now()-t0<24){step();acc-=1;did++}
    if(acc>3)acc=3;
    if(did){recolor();ui();dirty=true;lapseTick(did)}
  }
  if(anim){
    const k=Math.min(1,(now-anim.t0)/anim.dur),e=k<0.5?2*k*k:1-((-2*k+2)**2)/2,a=anim.a,b=anim.b;
    yaw=a.yaw+(b.yaw-a.yaw)*e;pitch=a.pitch+(b.pitch-a.pitch)*e;
    const z=Math.exp(Math.log(a.z)+(Math.log(b.z)-Math.log(a.z))*e);if(z!==Z){Z=z;resize()}
    dirty=true;if(k>=1){const f=anim.done;anim=null;f&&f()}
  }else if(set.spin&&!drag&&set.view==='globe'&&!valleyOn&&Z<1.5&&set.tool==='look'){yaw-=dt*0.12;dirty=true}
  if(markFx)dirty=true;
  followTick();lapsePlayTick(now);drawSpace(now);
  if(DT&&dtRow<DH)detailChunk();
  if(set.clouds&&set.layer==='terrain'&&!valleyOn&&(set.play||set.spin)){cloudShift+=dt*(set.play?14:5);dirty=true}
  // while you drag, fly or follow, draw every frame; an idly spinning globe is smooth at 30 a second
  const busy=drag||anim||edit||follow||markFx;
  if(dirty&&!valleyOn&&(busy||now-lastDraw>=32)){render();dirty=false;lastDraw=now}
  if(valleyOn&&vdirty){drawValley();vdirty=false}
  requestAnimationFrame(frame);
}

/* ---------- save across reloads ---------- */
const toB64=u8=>{let s='';for(let i=0;i<u8.length;i+=8192)s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(s)};
const fromB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function pack(){
  return{v:6,rs:streamState(),tick,evSeq,nar:{...nar},cs:{...cs},ruins,past,ach,annals:annals.slice(-500),RU:toB64(new Uint8Array(RU.slice().buffer)),shift:[shiftT,shiftTarget,shiftLeft],dry,seed,time,fb,nextSplit,set:{...set},plates,hotspots,flags,events:events.slice(-40),yaw,pitch,sel,
    e:toB64(new Uint8Array(Int16Array.from(elev).buffer)),p:toB64(plate),c:toB64(cc),a:toB64(new Uint8Array(Uint16Array.from(age).buffer)),
    life:grids().map(([O,P])=>[toB64(new Uint8Array(O.slice().buffer)),toB64(Uint8Array.from(P,v=>v*255))]),
    sp:sp.slice(1).map(s=>[s.par,s.born,s.died,s.hue,s.gen,s.epi,s.g.t,s.g.tt,s.g.p??null,s.g.pt??null,s.g.d,s.g.c??null,s.g.z??null,s.kind,s.cdy??null,s.fos?1:0]),
    civ:civ&&{start:civ.start,year:civ.year,sp:civ.sp,warm:civ.warm,extinct:civ.extinct,first:civ.first,spark:civ.spark.slice(-200),selCul,pol:JSON.stringify({rel:civ.rel,war:civ.war,ally:civ.ally,wars:civ.wars,pkc:civ.pkc,fos:civ.fos,space:civ.space||null}),
      HP:toB64(new Uint8Array(HP.slice().buffer)),CUL:toB64(new Uint8Array(CUL.slice().buffer)),city:[...CITY],
      cults:cults.slice(1).map(c=>[c.par,c.born,c.died,c.hue,c.name,c.lang,c.tp,c.lvl,c.home,{faith:c.faith,mem:c.mem,gov:c.gov,govs:c.govs,wars:c.wars,peak:c.peak,ph:c.ph,rev:c.rev}])}};
}
function unpack(d){
  ruins=d.ruins||[null];past=d.past||[];ach=d.ach||{};annals=d.annals||[];[shiftT,shiftTarget,shiftLeft]=d.shift||[0,0,0];dry=d.dry||{v:[1,0,0],left:0,mag:0};
  RU.fill(0);if(d.RU)RU.set(new Uint16Array(fromB64(d.RU).buffer));
  curKey='';grow=0;col.fill(0);startSet={};
  evSeq=d.evSeq||0;Object.assign(nar,{tension:0,last:0,lastY:0,peak:0,peakE:null,beats:0},d.nar||{});Object.assign(cs,{winter:null,shift:null,dry:null,recent:[]},d.cs||{});
  if(d.set&&d.set.random===false&&!d.set.story)d.set.story='off';
  seed=d.seed>>>0;seedStreams(seed^d.time);if(d.rs)setStreams(d.rs);tick=d.tick||0;actions=[];replayable=false;nseed=Math.imul(seed,2654435761)|0;wname=nameOf(seed);
  Object.assign(set,d.set);time=d.time;fb=d.fb;nextSplit=d.nextSplit;plates=d.plates;hotspots=d.hotspots;flags=d.flags||{};
  events=d.events||[];yaw=d.yaw??yaw;pitch=d.pitch??pitch;
  elev.set(new Int16Array(fromB64(d.e).buffer));plate.set(fromB64(d.p));cc.set(fromB64(d.c));age.set(new Uint16Array(fromB64(d.a).buffer));
  for(let i=0;i<N;i++)TN[i]=(fbm(PX[i]*3+40,PY[i]*3,PZ[i]*3,3)-0.5)*7;
  startDetail();
  hist=[];spark=[];M.fill(0.5);rain.fill(0.1);platesRGB();spin();
  sp=[null];for(const [O,P] of grids()){O.fill(0);P.fill(0)}deaths=[];sel=0;
  if(d.sp){
    const un=v=>v===null?undefined:v;
    d.sp.forEach((a,k)=>{
      const kind=a[13]||0,g={t:a[6],tt:a[7],d:a[10]};
      if(!kind){g.p=a[8];g.pt=a[9]}
      if([0,1,3,4].includes(kind))g.c=un(a[11])??0.2;
      if([1,2,4,5].includes(kind))g.z=un(a[12])??0.4;
      const o={id:k+1,par:a[0],kind,born:a[1],died:a[2],hue:a[3],gen:a[4],epi:a[5],g};if(a[14]!=null)o.cdy=a[14];if(a[15])o.fos=1;
      sp.push(o);setG(k+1);
    });
    const lf=d.life||[[d.o,d.pp]];
    grids().forEach(([O,P],k)=>{if(!lf[k])return;O.set(new Uint16Array(fromB64(lf[k][0]).buffer));const pp=fromB64(lf[k][1]);for(let i=0;i<N;i++)P[i]=pp[i]/255});
    sel=d.sel&&d.sel<sp.length?d.sel:0;
    for(let i=0;i<N;i++)LGP[i]=Math.log10(Math.max(20,rain[i]*12000));nutrients();census();
    if(!flags.pl&&aliveK[0])flags.pl=1; // worlds saved before sea life already have land plants
  }else seedLife();
  analyze(true);
  hist.push(snap());spark.push(sparkPt());
  civ=null;cults=[null];HP.fill(0);CUL.fill(0);CITY.clear();
  if(d.civ){
    const c=d.civ;
    civ={start:c.start,year:c.year,sp:c.sp,warm:c.warm,emit:0,extinct:c.extinct,first:c.first||{},cities:[],routes:[],spark:c.spark||[],hist:[],pre:null,pop:0,n:0,ncity:0,ms:0};
    HP.set(new Float32Array(fromB64(c.HP).buffer));CUL.set(new Uint16Array(fromB64(c.CUL).buffer));
    for(const [k,v] of c.city)CITY.set(k,v);
    cults=[null,...c.cults.map((a,k)=>({id:k+1,par:a[0],born:a[1],died:a[2],hue:a[3],name:a[4],lang:a[5],tp:a[6],lvl:a[7],home:a[8],pop:0,cells:0,mem:[],govs:[],wars:0,peak:0,ph:0,...(a[9]||{})}))];
    Object.assign(civ,{rel:{},war:{},ally:{},wars:0,pairs:[],pkc:{},fos:0},c.pol?JSON.parse(c.pol):{});civ.warSet=new Set(Object.keys(civ.war).map(Number));
    selCul=c.selCul&&c.selCul<cults.length?c.selCul:0;
    spin();landQuality();civTally();cities();civ.hist.push(civSnap());
  }else if(set.layer==='people')set.layer='terrain';
  renderEvents();recolor();ui();drawTL();drawTree();showSel();
}
function start(d){
  try{if(d&&d.v>=1&&d.v<=6&&d.e)unpack(d);else newPlanet((Math.random()*1e9)>>>0)}
  catch(err){newPlanet((Math.random()*1e9)>>>0)}
  syncCtl();resize();drawTL();renderCh();dirty=true;requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(()=>pack());
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
