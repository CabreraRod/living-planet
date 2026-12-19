// Living planet: pointer and control input
/* ---------- input ---------- */
let drag=null,down=null,Z=1,anim=null,valleyOn=false;
function setZoom(z){Z=Math.max(1,Math.min(7,z));resize();dirty=true}
// fly the camera over a cell, closing in, then call done
function flyTo(i,z,done){
  const la=LATR[(i/W)|0],lo=((i%W)+0.5)/W*TAU-PI;
  let ty=lo-PI/2;while(ty-yaw>PI)ty-=TAU;while(ty-yaw<-PI)ty+=TAU;
  anim={t0:performance.now(),dur:1100,a:{yaw,pitch,z:Z},b:{yaw:ty,pitch:Math.max(-1.3,Math.min(1.3,la)),z},done};
}
cv.addEventListener('wheel',e=>{if(set.view!=='globe')return;e.preventDefault();setZoom(Z*Math.exp(-e.deltaY*0.0015))},{passive:false});
function evCell(e){
  const rc=cv.getBoundingClientRect(),px=(e.clientX-rc.left)*cv.width/rc.width,py=(e.clientY-rc.top)*cv.height/rc.height;
  if(set.view==='map'){const x=Math.floor(px/cv.width*W),y=Math.floor(py/cv.height*H);return x>=0&&x<W&&y>=0&&y<H?y*W+x:-1}
  const c=S/2,nx=(px-c)/R,ny=(c-py)/R,q=nx*nx+ny*ny;if(q>=1)return-1;
  return viewToCell(-nx,ny,Math.sqrt(1-q));
}
cv.addEventListener('pointerdown',e=>{
  const i=evCell(e);if(i>=0)inspect(i);
  if(set.tool!=='look'){down=null;editDown(e);return}
  down={x:e.clientX,y:e.clientY,i};
  if(set.view!=='globe')return;drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('click',e=>{
  // a tap (not a drag) on the Life layer follows that species
  if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;
  if(set.layer==='people'){const c=CUL[down.i];if(down.i>=0&&c)selectCul(c===selCul?0:c);return}
  if(set.layer!=='life')return;
  const i=down.i,O=grids()[set.troph][0];if(i>=0&&O[i]&&habitable(set.troph,i))select(O[i]===sel?0:O[i]);
});
cv.addEventListener('pointermove',e=>{
  if(edit){editMove(e);return}
  if(drag){
    yaw-=(e.clientX-drag.x)*0.006/Z;pitch=Math.max(-1.3,Math.min(1.3,pitch+(e.clientY-drag.y)*0.006/Z));
    drag.x=e.clientX;drag.y=e.clientY;dirty=true;
  }else if(e.pointerType==='mouse'){const i=evCell(e);if(i>=0)inspect(i)}
});
const endDrag=()=>{drag=null;if(edit)editUp()};
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);

$('play').addEventListener('click',()=>{set.play=!set.play;syncCtl()});
$('civbtn').addEventListener('click',()=>{if(civ)backToDeep();else{startCiv(false);if(civ)act('civ',{})}});
document.querySelectorAll('[data-t]').forEach(b=>b.addEventListener('click',()=>{if(b.disabled)return;set.tree=b.dataset.t;syncCtl();showSel();drawTree()}));
$('new').addEventListener('click',()=>{newPlanet((Math.random()*1e9)>>>0)});
// the same seed always grows the same planet with the same history, as long as you only watch
$('seedForm').addEventListener('submit',e=>{e.preventDefault();const v=parseInt($('seedIn').value,10);if(v>=0)newPlanet(v>>>0)});
$('view').addEventListener('click',()=>{set.view=set.view==='globe'?'map':'globe';syncCtl();resize()});
document.querySelectorAll('.chip').forEach(b=>b.addEventListener('click',()=>{set.layer=b.dataset.l;syncCtl();recolor();dirty=true}));
for(const k of['sun','sea','tect','rate'])$(k).addEventListener('input',e=>{
  set[k]=+e.target.value;syncCtl();
  if(k==='sun'||k==='sea'){analyze(2);recolor();ui();dirty=true}
});
$('spin').addEventListener('change',e=>{set.spin=e.target.checked});
$('clouds').addEventListener('change',e=>{set.clouds=e.target.checked;dirty=true});
$('evo').addEventListener('input',e=>{set.evo=+e.target.value;$('oEvo').textContent=`${set.evo}×`});
// slider changes that alter the world are logged once the slider is let go
for(const k of['sun','sea','tect','evo'])$(k).addEventListener('change',()=>act('set',{k,v:set[k]}));
$('agebtn').addEventListener('click',()=>{endAge('you');act('endage',{})});
$('iceAge').addEventListener('click',()=>{const len=civ?60:40;pushUndo();climateShift(-1,9,len,true);act('climate',{sign:-1,mag:9,len})});
$('hothouse').addEventListener('click',()=>{const len=civ?60:40;pushUndo();climateShift(1,7,len,true);act('climate',{sign:1,mag:7,len})});
$('scale').addEventListener('click',e=>{
  const b=e.target.closest('[data-k]');if(!b)return;
  set.troph=+b.dataset.k;if(sel&&sp[sel].kind!==set.troph){sel=0;showSel();drawTree()}
  syncCtl();recolor();dirty=true;
});
const roW=new ResizeObserver(()=>resize());roW.observe(wrap);
const roT=new ResizeObserver(()=>drawTL());roT.observe(tl);
const roTree=new ResizeObserver(()=>drawTree());roTree.observe(tree);
