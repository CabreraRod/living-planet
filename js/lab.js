// Living planet: the laboratory, which grows several planets in the background and compares their histories

let lab=null,labOn=false,labN=5;
// chunks are scheduled through a message channel: unlike timers, it keeps running at full speed in a background tab
const labCh=new MessageChannel();labCh.port1.onmessage=()=>labNext();
const labLater=()=>labCh.port2.postMessage(0);
const labSeed=k=>(Math.imul(seed,31)+Math.imul(k+1,7919))>>>0;
function labStart(){
  if(lab)return;
  lab={n:labN,civ:$('labCiv').checked,i:0,phase:'init',k:0,rows:[],saved:saveWorld(),play:set.play,story:set.story||'balanced'};
  set.play=false;labOn=true;quiet=true;
  $('labGo').disabled=true;$('labMsg').textContent='Starting…';
  labLater();
}
function labRow(){
  const R=lab.row,c=re=>annals.filter(e=>re.test(e.text)).length;
  Object.assign(R,{
    final:alive,mass:c(/^Mass extinction/),ice:c(/^An ice age begins/),beats:nar.beats,
    bridges:c(/land bridge/),breaks:c(/^A breakthrough/),
    people:civ?fmtShort(civ.start):'',know:civ?LV[civ.ms]:'',peoples:civ?civ.n:'',wars:civ?civ.wars:'',ruins:ruins.length-1,
    secs:((performance.now()-R.t0)/1000).toFixed(1)});
  lab.rows.push(R);
}
// a few dozen milliseconds of simulation at a time, so the page stays responsive
function labNext(){
  const L=lab,t=performance.now();
  while(performance.now()-t<60&&L.phase!=='done'){
    if(L.phase==='init'){
      const s=labSeed(L.i);newPlanet(s);
      L.row={seed:s,name:wname,peak:0,t0:performance.now()};L.phase='deep';L.k=0;
    }else if(L.phase==='deep'){
      step();L.k++;if(alive>L.row.peak)L.row.peak=alive;
      if(L.k>=600){
        if(L.civ&&canStartCiv()){startCiv(false);L.phase='civ';L.k=0}
        else L.phase='end';
      }
    }else if(L.phase==='civ'){
      if(!civ){L.phase='end';continue}
      step();L.k++;if(L.k>=400)L.phase='end';
    }else if(L.phase==='end'){
      labRow();L.i++;L.phase=L.i<L.n?'init':'done';
    }
  }
  if(L.phase!=='done'){
    const w=Math.min(L.i+1,L.n);
    $('labMsg').textContent=`Growing world ${w} of ${L.n}: ${wname}, ${civ?`year ${fmt(civ.year)} of its people`:fmtShort(time)}`;
    labLater();return;
  }
  labDone();
}
function labDone(){
  const rows=lab.rows,play=lab.play,story=lab.story,withCiv=lab.civ;
  restoreWorld(lab.saved);set.play=play;lab=null;labOn=false;quiet=false;
  syncCtl();resize();recolor();ui();renderEvents();drawTL();drawTree();renderCh();showSel();dirty=true;
  $('labGo').disabled=false;
  $('labMsg').textContent=`Done: ${rows.length} worlds grown for 600 million years${withCiv?', then 10,000 years of people where people could appear':''}, with the ${story} storyteller. Your own world is back exactly as it was.`;
  labTable(rows,withCiv);
}
function labTable(rows,withCiv){
  const cols=[['World',r=>r.name],['Species at peak',r=>r.peak],['Species at the end',r=>r.final],['Mass extinctions',r=>r.mass],['Ice ages',r=>r.ice],
    ['Storyteller beats',r=>r.beats],['Breakthroughs',r=>r.breaks],['Land bridges',r=>r.bridges]];
  if(withCiv)cols.push(['People at',r=>r.people||'never'],['Know-how reached',r=>r.know||''],['Wars',r=>r.wars],['Ruins',r=>r.ruins]);
  cols.push(['Seconds',r=>r.secs]);
  const tb=$('labT');tb.textContent='';
  const th=document.createElement('thead'),hr=document.createElement('tr');
  for(const [h] of cols){const x=document.createElement('th');x.textContent=h;hr.append(x)}
  th.append(hr);tb.append(th);
  const bd=document.createElement('tbody');
  for(const r of rows){
    const tr=document.createElement('tr');
    cols.forEach(([h,f],k)=>{
      const td=document.createElement('td');
      if(!k){const b=document.createElement('button');b.className='b';b.textContent=`${f(r)} (${r.seed})`;b.title='Grow this world';b.addEventListener('click',()=>newPlanet(r.seed));td.append(b)}
      else td.textContent=String(f(r));
      tr.append(td);
    });
    bd.append(tr);
  }
  // averages of the numeric columns
  const tr=document.createElement('tr');tr.className='avg';
  cols.forEach(([h,f],k)=>{const td=document.createElement('td');
    if(!k)td.textContent='Average';else{const v=rows.map(f).map(Number).filter(x=>!isNaN(x));td.textContent=v.length===rows.length?(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1):''}
    tr.append(td)});
  bd.append(tr);tb.append(bd);
}
document.querySelectorAll('[data-ln]').forEach(b=>b.addEventListener('click',()=>{labN=+b.dataset.ln;document.querySelectorAll('[data-ln]').forEach(q=>q.setAttribute('aria-pressed',q===b))}));
$('labGo').addEventListener('click',labStart);
$('replayGo').addEventListener('click',()=>{
  if(runJob||lab)return;
  const b=$('replayGo');b.disabled=true;$('replayMsg').textContent=`Replaying ${fmt(tick)} steps and ${actions.length} actions from seed ${seed}…`;
  replayCheck(r=>{
    b.disabled=false;
    $('replayMsg').textContent=r.ok===null?r.why:r.ok?`Identical. Seed ${seed} plus ${r.actions} recorded actions rebuilt this world exactly after ${fmt(r.steps)} steps (fingerprint ${r.got}, ${r.secs} s).`
      :`Different: the replay gave fingerprint ${r.got} instead of ${r.want}. Something in the simulation is not yet deterministic.`;
  });
});
