// Living planet: following a species or people, and time-lapses
/* ---------- follow a species or a people ---------- */
let follow=null,followT=0;
function startFollow(kind,id){
  follow={kind,id};set.spin=false;syncCtl();showFollow();
  $('globe').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function stopFollow(){follow=null;showFollow()}
function showFollow(){
  const el=$('followbar');if(!el)return;
  el.hidden=!follow;if(!follow)return;
  $('followname').textContent=follow.kind==='sp'?nm(follow.id):Cname(follow.id);
}
// where the followed thing lives: the weighted centre of its range, and how spread out it is
function followAim(){
  let x=0,y=0,z=0,w=0;
  if(follow.kind==='sp'){
    const s=sp[follow.id];if(!s||s.died!==null)return null;
    const [O,P]=grids()[s.kind];for(let i=0;i<N;i++)if(O[i]===follow.id){const q=P[i]+0.05;x+=PX[i]*q;y+=PY[i]*q;z+=PZ[i]*q;w+=q}
  }else{
    if(!civ||!cults[follow.id]||cults[follow.id].died!==null)return null;
    for(let i=0;i<N;i++)if(CUL[i]===follow.id){const q=Math.log10(1+HP[i])+0.1;x+=PX[i]*q;y+=PY[i]*q;z+=PZ[i]*q;w+=q}
  }
  if(!w)return null;
  const len=Math.hypot(x,y,z)/w;
  return{v:norm([x,y,z]),spread:1-len};
}
function followTick(){
  if(!follow||valleyOn||anim||set.view!=='globe')return;
  if(++followT%12===0){
    const a=followAim();
    if(!a){const n=follow.kind==='sp'?nm(follow.id):Cname(follow.id);caption({t:time,y:civ?civ.year:undefined,text:`${n} ${follow.kind==='sp'?'has died out':'are gone'}. No longer following`});stopFollow();return}
    follow.aim=a;
  }
  const a=follow.aim;if(!a)return;
  const la=Math.asin(a.v[1]),lo=Math.atan2(a.v[2],a.v[0]);
  let ty=lo-PI/2;while(ty-yaw>PI)ty-=TAU;while(ty-yaw<-PI)ty+=TAU;
  yaw+=(ty-yaw)*0.08;pitch+=(Math.max(-1.3,Math.min(1.3,la))-pitch)*0.08;
  const tz=Math.max(1,Math.min(4,0.6/Math.max(0.1,a.spread)));
  if(Math.abs(tz-Z)>0.05){Z+=(tz-Z)*0.05;resize()}
  dirty=true;
}

/* ---------- time-lapse ---------- */
const LS=160,lcv=$('lapseCv'),lctx=lcv.getContext('2d');
let lapse=null,lapseArea=0.2;
function lapseFrame(){
  shadeFlags();SH_z2=true;
  const c=lapse.c,e=norm([-c[2],0,c[0]]),n=cross(e,c),s=lapse.size;
  const im=lctx.createImageData(LS,LS),u32=new Uint32Array(im.data.buffer);
  for(let py=0;py<LS;py++)for(let px=0;px<LS;px++){
    const u=(px/(LS-1)*2-1)*s,v=(1-py/(LS-1)*2)*s,p=norm([c[0]+u*e[0]+v*n[0],c[1]+u*e[1]+v*n[1],c[2]+u*e[2]+v*n[2]]);
    u32[py*LS+px]=shade(Math.asin(p[1]),Math.atan2(p[2],p[0]),1,0);
  }
  lapse.frames.push(im);lapse.when.push(civ?`Year ${fmt(civ.year)}`:fmtShort(time));
  if(lapse.frames.length>150){lapse.frames=lapse.frames.filter((_,k)=>k%2===0);lapse.when=lapse.when.filter((_,k)=>k%2===0);lapse.every*=2}
  showLapse(lapse.frames.length-1);
}
function showLapse(k){
  if(!lapse||!lapse.frames.length)return;
  k=Math.max(0,Math.min(lapse.frames.length-1,k));lapse.at=k;
  lctx.putImageData(lapse.frames[k],0,0);
  const sl=$('lapsePos');sl.max=lapse.frames.length-1;sl.value=k;
  $('lapseLbl').textContent=`${lapse.where} · frame ${k+1} of ${lapse.frames.length} · ${lapse.when[k]}`;
  $('lapsePlay').disabled=lapse.frames.length<2;
}
function lapseTick(stepsDone){
  if(!lapse||!lapse.rec)return;
  lapse.n=(lapse.n||0)+stepsDone;
  if(lapse.n>=lapse.every){lapse.n=0;lapseFrame()}
}
let lapseClock=0;
function lapsePlayTick(now){
  if(!lapse||!lapse.play)return;
  if(now-lapseClock<110)return;lapseClock=now;
  if(lapse.at>=lapse.frames.length-1){lapse.play=false;$('lapsePlay').textContent='Play';return}
  showLapse(lapse.at+1);
}
document.querySelectorAll('[data-a]').forEach(b=>b.addEventListener('click',()=>{lapseArea=+b.dataset.a;document.querySelectorAll('[data-a]').forEach(q=>q.setAttribute('aria-pressed',q===b))}));
$('lapseRec').addEventListener('click',()=>{
  if(lapse&&lapse.rec){lapse.rec=false;$('lapseRec').textContent='Record this place';return}
  const i=visitTarget();
  lapse={c:cellVec(i),size:lapseArea,frames:[],when:[],rec:true,every:civ?4:3,n:0,at:0,play:false,
    where:`${['Valley','Region','Continent'][[0.06,0.2,0.6].indexOf(lapseArea)]??'Area'} ${placeName(cellVec(i))}`};
  $('lapseRec').textContent='Stop recording';$('lapsePlay').textContent='Play';
  lapseFrame();
  if(!set.play){set.play=true;syncCtl()}
});
$('lapsePlay').addEventListener('click',()=>{
  if(!lapse)return;lapse.play=!lapse.play;
  if(lapse.play&&lapse.at>=lapse.frames.length-1)showLapse(0);
  $('lapsePlay').textContent=lapse.play?'Pause':'Play';
});
$('lapsePos').addEventListener('input',e=>{if(lapse){lapse.play=false;$('lapsePlay').textContent='Play';showLapse(+e.target.value)}});
$('followstop').addEventListener('click',stopFollow);
