// Living planet: exact replay, the action log, and testing a cause by replaying history without it

/* ---------- the action log ---------- */
// Every change the player makes is recorded with the step it happened after. Seed + actions = the whole history.
function act(type,data){
  if(replaying)return;
  actions.push({s:tick,type,...data});
  // the event the action just produced can point back to it, so it can be tested like any other cause
  const e=annals[annals.length-1];if(e&&e.ed&&e.s===tick&&e.act===undefined)e.act=actions.length-1;
}
function applyAction(a){
  const keep=sel;
  switch(a.type){
    case 'set':set[a.k]=a.v;break;
    case 'drought':drought(a.v,true);break;
    case 'volcano':eruption(a.i,true);break;
    case 'introduce':sel=a.id;introduce(a.v);sel=keep;break;
    case 'extinct':sel=a.id;extinguish();sel=keep;break;
    case 'traits':Object.assign(sp[a.id].g,a.g);setG(a.id);editEv(`You reshape the traits of ${nm(a.id)}`);break;
    case 'influence':influence(a.c,a.how);break;
    case 'climate':climateShift(a.sign,a.mag,a.len,true);break;
    case 'move':for(const [ax,th] of a.steps)movePlate(a.k,ax,th);finishMove(a.k,a.axis,a.moved);break;
    case 'brush':for(const v of a.strokes)brush(v,a.t==='raise'?1:-1);finishBrush(a.t,a.strokes[0]);break;
    case 'civ':startCiv(false);break;
    case 'endage':endAge('you');break;
    case 'nociv':flags.nociv=1;break;
  }
}

/* ---------- saving and restoring the whole world ---------- */
function saveWorld(){
  return{s:snap(),c:civ?civSnap():null,civ:civ?{...civ,hist:civ.hist.slice(),spark:civ.spark.slice()}:null,
    spArr:sp.slice(),seed,wname,nseed,hot:hotspots.slice(),TN:TN.slice(),
    annals:annals.slice(),events:events.slice(),spark:spark.slice(),hist:hist.slice(),actions:actions.slice(),undo:undo.slice(),
    ach:{...ach},evSeq,sel,selCul,replayable,play:set.play,startSet:{...startSet}};
}
function restoreWorld(w){
  const other=seed!==w.seed;
  seed=w.seed;wname=w.wname;nseed=w.nseed;hotspots=w.hot;TN.set(w.TN);sp=w.spArr;
  load(w.s);
  if(w.civ){civ=w.civ;civApply(w.c);civTally()}else{civ=null;cults=[null];HP.fill(0);CUL.fill(0);CITY.clear()}
  annals=w.annals;events=w.events;spark=w.spark;hist=w.hist;actions=w.actions;undo=w.undo;
  ach=w.ach;evSeq=w.evSeq;sel=w.sel;selCul=w.selCul;replayable=w.replayable;set.play=w.play;startSet=w.startSet;
  if(other)startDetail();
  census();analyze(2);
}
// a fingerprint of everything that changes: two worlds with the same fingerprint are the same world
function worldHash(){
  let h=2166136261>>>0;
  const mix=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,16777619)}};
  for(const a of[elev,age,plate,cc,rain,HP,CUL,RU])mix(a);
  for(const [O,P] of grids()){mix(O);mix(P)}
  for(const v of[...streamState(),tick,sp.length]){h^=v;h=Math.imul(h,16777619)}
  return(h>>>0).toString(16).padStart(8,'0');
}
// run steps a few dozen milliseconds at a time without freezing the page; message channels keep going in background tabs
const runCh=new MessageChannel();let runJob=null;
runCh.port1.onmessage=()=>{if(!runJob)return;const t=performance.now();while(runJob&&performance.now()-t<50)if(runJob.tick())break;if(runJob)runCh.port2.postMessage(0)};
function runJobs(job){runJob=job;runCh.port2.postMessage(0)}
function enterQuiet(){quiet=true;replaying=true;labOn=true}
function leaveQuiet(){quiet=false;replaying=false;labOn=false;syncCtl();resize();recolor();ui();renderEvents();drawTL();drawTree();renderCh();showSel();dirty=true}

/* ---------- replay from the seed ---------- */
// Rebuild the world from its seed and the action log alone, then compare fingerprints with the live world.
function replayCheck(done){
  if(!replayable){done({ok:null,why:'This world was reloaded from a save, so its history before the reload cannot be replayed from the seed.'});return}
  const w=saveWorld(),target=tick,want=worldHash(),acts=actions.slice(),t0=performance.now();
  enterQuiet();Object.assign(set,w.startSet);newPlanet(w.seed);
  let k=0;
  runJobs({tick(){
    while(k<acts.length&&acts[k].s===tick)applyAction(acts[k++]);
    if(tick>=target){
      const got=worldHash();runJob=null;restoreWorld(w);leaveQuiet();
      done({ok:got===want,want,got,steps:target,actions:acts.length,secs:((performance.now()-t0)/1000).toFixed(1)});return true;
    }
    step();return false;
  }});
}

/* ---------- testing a cause ---------- */
// Removing a cause: the event is suppressed at the step it happened, and nothing else changes,
// because every system draws from its own stream and each event from a private one.
let supp=null;
const blocked=(k,key)=>!!supp&&supp.k===k&&supp.tick===tick&&(supp.key===undefined||supp.key===key);
const normText=t=>t.replace(/\d[\d,.]*/g,'#');
// the nearest exact snapshot before a step, deep time or the age of people
function keyframeBefore(s){
  let best=null;
  for(const h of hist)if(h.tick<s&&(!best||h.tick>best.tick))best={tick:h.tick,s:h};
  if(civ)for(const h of civ.hist)if(h.base.tick<s&&(!best||h.base.tick>best.tick))best={tick:h.base.tick,c:h};
  return best;
}
function testableKind(e){return e&&(e.k||e.act!==undefined)?true:false}
// Replay from a keyframe to just past the effect, several times with and without the cause.
// Pairs share the same random reshuffle, so the only difference inside each pair is the cause.
function testCause(effect,cause,onProgress,done){
  const kf=keyframeBefore(cause.act!==undefined?cause.s+1:cause.s);
  if(!kf){done({error:'That is further back than the saved moments reach. Rewind points are kept every few steps; older ones thin out.'});return}
  if(effect.s-kf.tick>900){done({error:'Cause and effect are too far apart to test quickly.'});return}
  const w=saveWorld(),acts=actions.slice(),win=civ&&effect.y!==undefined?4:12,end=effect.s+win,want=normText(effect.text);
  const runs=[];for(let k=0;k<3;k++){runs.push({k,without:false});runs.push({k,without:true})}
  const res=[];let r=-1,cur=null,ai=0,found=false,log=[];
  const hit=e=>{if(Math.abs(e.s-effect.s)<=win&&normText(e.text)===want)found=true};
  const startRun=()=>{
    r++;if(r>=runs.length){finish();return true}
    cur=runs[r];found=false;
    if(kf.c){load(kf.c.base);if(!civ)civ=w.civ?{...w.civ}:civ;civApply(kf.c);civTally()}
    else{load(kf.s);if(civ&&w.civ&&kf.tick<w.civ.pre.snap.tick){civ=null;cults=[null];HP.fill(0);CUL.fill(0);CITY.clear()}}
    ai=acts.findIndex(a=>a.s>=kf.tick);if(ai<0)ai=acts.length;
    onProgress(`Replaying ${r+1} of ${runs.length}: ${cur.without?'without':'with'} the cause`);
    return false;
  };
  const finish=()=>{
    runJob=null;supp=null;onEv=null;restoreWorld(w);leaveQuiet();
    const withN=res.filter(x=>!x.without&&x.found).length,withoutN=res.filter(x=>x.without&&x.found).length;
    done({withN,withoutN,n:3,exact:res[0]&&res[0].found});
  };
  enterQuiet();onEv=hit;startRun();
  runJobs({tick(){
    // the cause is a player action: skip it in the runs without it
    while(ai<acts.length&&acts[ai].s===tick){const a=acts[ai];if(!(cur.without&&cause.act===ai))applyAction(a);ai++}
    if(tick>=end){res.push({k:cur.k,without:cur.without,found});return startRun()}
    // after the cause's moment, pairs k>0 reshuffle every stream the same way, to see whether the effect is robust
    if(cur.k>0&&tick===Math.max(kf.tick,cause.s)){const b=(seed^Math.imul(cur.k,0x9e3779b1)^Math.imul(cause.s,2654435761))>>>0;seedStreams(b)}
    supp=cur.without&&cause.k?{k:cause.k,tick:cause.s,key:cause.key}:null;
    step();return false;
  }});
}
let onEv=null;
