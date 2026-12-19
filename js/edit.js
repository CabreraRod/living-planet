// Living planet: tools for editing the world
/* ---------- editing the world ---------- */
// Change the world at the current moment, then let history play on from it.
let winter=0,undo=[],edit=null,impactFx=null;
const TOOLHINT={
  look:'',
  move:'Drag a continent to slide its whole plate. When you let go, it keeps drifting the way you pushed it.',
  raise:'Drag to raise new land and mountains.',
  sink:'Drag to sink land beneath the sea.',
  rock:'Click anywhere to strike the planet with an asteroid.',
  volcano:'Click to awaken a supervolcano.',
  introduce:'Click to release the selected species there. It may thrive, take over, or die out.'
};
function toolOk(t){return !(t==='move'&&civ)&&!(t==='introduce'&&!(sel&&sp[sel]))}
function screenVec(e){
  const rc=cv.getBoundingClientRect(),px=(e.clientX-rc.left)*cv.width/rc.width,py=(e.clientY-rc.top)*cv.height/rc.height;
  if(set.view==='map'){const lo=px/cv.width*TAU-PI,la=(0.5-py/cv.height)*PI;return[Math.cos(la)*Math.cos(lo),Math.sin(la),Math.cos(la)*Math.sin(lo)]}
  const c=S/2,nx=(px-c)/R,ny=(c-py)/R,q=nx*nx+ny*ny;if(q>=1)return null;
  const vx=-nx,vy=ny,vz=Math.sqrt(1-q),cp=Math.cos(pitch),sp2=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
  const y1=vy*cp+vz*sp2,z1=-vy*sp2+vz*cp;
  return[vx*cy-z1*sy,y1,vx*sy+z1*cy];
}
function placeName(v){
  if(civ)for(const c of civ.cities){const d=PX[c.i]*v[0]+PY[c.i]*v[1]+PZ[c.i]*v[2];if(d>0.995)return`near the city of ${c.name}`}
  const la=Math.asin(v[1])*180/PI,lo=Math.atan2(v[2],v[0])*180/PI;
  return`at ${Math.abs(la).toFixed(0)}°${la>=0?'N':'S'} ${Math.abs(lo).toFixed(0)}°${lo>=0?'E':'W'}`;
}
function pushUndo(){
  if(replaying)return;
  undo.push({s:snap(),c:civ?civSnap():null,ev:events.slice(),an:annals.length,acts:actions.length});
  if(undo.length>6)undo.shift();
  $('undo').disabled=false;
}
function undoEdit(){
  const u=undo.pop();if(!u)return;
  load(u.s);
  if(u.c&&civ){civApply(u.c);civTally()}
  actions.length=Math.min(actions.length,u.acts);
  events=u.ev;annals.length=Math.min(annals.length,u.an);renderEvents();census();analyze(2);
  $('undo').disabled=!undo.length;
  recolor();ui();drawTL();drawTree();dirty=true;
}
function editEv(text,causes){const e=ev(text,causes);e.ed=1;renderEvents();return e}
// slide one plate by hand, by angle th about axis a
function movePlate(k,a,th){
  // small sub-steps, so crust moves cleanly and collisions pile up mountains as they would in time
  const n=Math.ceil(th/(1.5*CELL));
  mv.fill(0);mv[k]=1;ROT[k]={ax:a[0],ay:a[1],az:a[2],th:th/n};
  for(let s=0;s<n;s++)resample();
  ROT[k]=null;mv.fill(0);
}
function brush(v,sign){
  const rad=0.055,L=set.sea;
  for(let i=0;i<N;i++){
    const d=PX[i]*v[0]+PY[i]*v[1]+PZ[i]*v[2];if(d<0.99)continue;
    const ang=Math.acos(Math.min(1,d));if(ang>rad)continue;
    const w=1-(ang/rad)**2;
    elev[i]=Math.max(-7000,Math.min(8000,elev[i]+sign*260*w));
    if(sign>0&&elev[i]>-500)cc[i]=1;
    if(sign<0&&elev[i]<L-1500&&cc[i]){cc[i]=0;age[i]=30}
  }
}
function editDown(e){
  const v=screenVec(e);if(!v)return;
  const t=set.tool;
  if(!toolOk(t))return;
  if(t==='rock'){asteroid(v);act('asteroid',{v});return}
  if(t==='volcano'){const i=cellOf(v[0],v[1],v[2]);pushUndo();eruption(i,true);act('volcano',{i});return}
  if(t==='introduce'){introduce(v);return}
  pushUndo();
  const i=cellOf(v[0],v[1],v[2]);
  edit={t,v,last:performance.now(),k:plate[i],axis:null,moved:0,start:v,steps:[],strokes:[]};
  cv.setPointerCapture(e.pointerId);
  if(t!=='move'){brush(v,t==='raise'?1:-1);edit.strokes.push(v);recolor();dirty=true}
}
function editMove(e){
  if(!edit)return;
  const v=screenVec(e);if(!v)return;
  if(edit.t==='move'){
    const d=Math.min(1,edit.v[0]*v[0]+edit.v[1]*v[1]+edit.v[2]*v[2]),ang=Math.acos(d);
    if(ang<CELL*0.9)return;
    const a=norm(cross(edit.v,v));
    movePlate(edit.k,a,ang);edit.steps.push([a,ang]);edit.axis=a;edit.moved+=ang;edit.v=v;
    recolor();dirty=true;
  }else{
    const now=performance.now();if(now-edit.last<40)return;edit.last=now;
    brush(v,edit.t==='raise'?1:-1);edit.strokes.push(v);recolor();dirty=true;
  }
}
// the end of a drag, shared by the live tool and by replays of the action log
function finishMove(k,axis,moved){
  const p=plates[k];p.ax=axis[0];p.ay=axis[1];p.az=axis[2];p.spd=0.7;
  const cont=(()=>{let c=0,n=0;for(let i=0;i<N;i++)if(plate[i]===k){n++;if(cc[i])c++}return c>n*0.15})();
  editEv(`You push ${cont?'a continent':'an ocean plate'} ${fmt(moved*6371)} km. It keeps drifting that way`);
  afterEdit();
}
function finishBrush(t,start){editEv(`You ${t==='raise'?'raise new land':'sink land beneath the sea'} ${placeName(start)}`);afterEdit()}
function afterEdit(){
  for(let i=0;i<N;i++)LGP[i]=Math.log10(Math.max(20,rain[i]*12000));
  spin();census();analyze(2);recolor();ui();drawTL();dirty=true;
  $('undo').disabled=!undo.length;
}
function editUp(){
  if(!edit)return;
  const E=edit;edit=null;
  if(E.t==='move'){
    if(E.axis&&plates[E.k]){finishMove(E.k,E.axis,E.moved);act('move',{k:E.k,steps:E.steps,axis:E.axis,moved:E.moved})}
    else{undo.pop();afterEdit()}
  }else{finishBrush(E.t,E.start);act('brush',{t:E.t,strokes:E.strokes})}
}
function drawImpact(){
  if(!impactFx)return;
  const age=(performance.now()-impactFx.t0)/1000;if(age>1.6){impactFx=null;return}
  const v=impactFx.v,p=cellScreen(cellOf(v[0],v[1],v[2]));if(!p)return;
  const k=cv.width/Math.max(1,cv.clientWidth),r=(8+age*70)*k;
  ctx.save();
  ctx.fillStyle=`rgba(255,240,210,${Math.max(0,0.9-age*1.2)})`;ctx.beginPath();ctx.arc(p[0],p[1],r*0.5,0,TAU);ctx.fill();
  ctx.strokeStyle=`rgba(255,122,89,${Math.max(0,1-age/1.6)})`;ctx.lineWidth=3*k;ctx.beginPath();ctx.arc(p[0],p[1],r,0,TAU);ctx.stroke();
  ctx.restore();
}
function syncTools(){
  if(!toolOk(set.tool))set.tool='look';
  document.querySelectorAll('[data-tool]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.tool===set.tool);b.disabled=!toolOk(b.dataset.tool)});
  $('toolhint').textContent=!toolOk('introduce')&&set.tool==='look'&&!civ?'Pick a species in the tree of life or on the Life map to release it elsewhere, adjust its traits or wipe it out.':set.tool==='look'&&civ?'Moving continents takes millions of years, so it is only possible in deep time.':TOOLHINT[set.tool];
  cv.classList.toggle('editing',set.tool!=='look');
}
document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>{set.tool=b.dataset.tool;syncTools()}));
$('undo').addEventListener('click',undoEdit);
