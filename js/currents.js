// Living planet: ocean currents
/* ---------- ocean currents ---------- */
// Winds push the sea along their belts. Where a coast blocks the flow, trade-wind water turns poleward
// (warm currents along eastern coasts) and westerly water turns toward the equator (cold currents along
// western coasts). Currents carry their temperature with them, so moving a continent changes coastal climates.
const CX=new Int8Array(N),CY=new Int8Array(N),UP=new Int32Array(N);let curKey='';
// the current map changes only as coasts move, so it is rebuilt every few million years
function currentField(){
  const L=set.sea;
  for(let y=0;y<H;y++){
    const lat=LATR[y]*180/PI,a=Math.abs(lat),dir=UXC[y]>0?1:-1,pole=lat>=0?-1:1,row=y*W;
    for(let x=0;x<W;x++){
      const i=row+x;
      if(elev[i]>L){CX[i]=0;CY[i]=0;UP[i]=-1;continue}
      let blocked=false;for(let k=1;k<=3;k++){let xx=x+dir*k;if(xx<0)xx+=W;else if(xx>=W)xx-=W;if(elev[row+xx]>L){blocked=true;break}}
      if(!blocked){CX[i]=dir;CY[i]=0}else{CX[i]=0;CY[i]=a<28?pole:a<60?-pole:pole}
      let ux=x-CX[i];if(ux<0)ux+=W;else if(ux>=W)ux-=W;
      const uy=Math.max(0,Math.min(H-1,y-CY[i])),j=uy*W+ux;
      UP[i]=elev[j]>L?-1:j;
    }
  }
}
function oceanCurrents(Tz){
  const key=`${civ?civ.start:time-time%4}|${set.sea}`;
  if(key!==curKey){curKey=key;currentField()}
  for(let it=0;it<12;it++){
    for(let i=0;i<N;i++){const j=UP[i];TMP[i]=j<0?Tz[i]:0.3*Tz[i]+0.7*Tz[j]}
    Tz.set(TMP);
  }
}
function drawCurrents(){
  const k=cv.width/Math.max(1,cv.clientWidth),L=set.sea;
  ctx.save();ctx.lineWidth=1.6*k;
  for(let y=2;y<H-2;y+=4)for(let x=(y*3)%5;x<W;x+=5){
    const i=y*W+x;if(elev[i]>L||(!CX[i]&&!CY[i]))continue;
    const j=Math.max(0,Math.min(H-1,y+CY[i]*2))*W+(((x+CX[i]*2)%W)+W)%W;
    const a=cellScreen(i),b=cellScreen(j);if(!a||!b)continue;
    const an=T[i]-(BASE[y]+set.sun+fb);
    ctx.strokeStyle=an>1.5?'rgba(255,140,100,0.9)':an<-1.5?'rgba(140,200,255,0.9)':'rgba(235,240,250,0.55)';
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<2*k||len>60*k)continue;
    const ux=dx/len,uy=dy/len,h=3.5*k;
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
    ctx.moveTo(b[0],b[1]);ctx.lineTo(b[0]-ux*h-uy*h*0.6,b[1]-uy*h+ux*h*0.6);
    ctx.moveTo(b[0],b[1]);ctx.lineTo(b[0]-ux*h+uy*h*0.6,b[1]-uy*h-ux*h*0.6);ctx.stroke();
  }
  ctx.restore();
}
