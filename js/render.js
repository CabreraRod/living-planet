// Living planet: drawing the globe and the flat map
/* ---------- rendering ---------- */
const cv=$('globe'),ctx=cv.getContext('2d'),wrap=$('wrap');
let S=0,R=0,img=null,b32=null,bg32=null,DI=null,DX=null,DY=null,DZ=null,LT=null,LN=null,LA=null,renderCap=640,renderMs=0;
function resize(){
  const w=wrap.clientWidth;if(!w)return;
  const dpr=Math.min(2,devicePixelRatio||1);
  if(set.view==='map'){cv.width=Math.round(Math.min(w*dpr,1600));cv.height=Math.round(cv.width/2);dirty=true;return}
  S=Math.round(Math.min(w*dpr,renderCap));cv.width=cv.height=S;R=S*0.43*Z;
  img=ctx.createImageData(S,S);b32=new Uint32Array(img.data.buffer);bg32=new Uint32Array(S*S);
  bg32.fill(0xff130a07);
  const r=mulberry(7);for(let k=0;k<S*S/700;k++){const v=60+Math.floor(r()*r()*195);bg32[Math.floor(r()*S*S)]=0xff000000|(v<<16)|(v<<8)|v}
  const c=S/2,list=[],l0=norm([-0.85,0.35,0.42]),la0=norm([-0.45,0.5,0.74]);
  for(let py=0;py<S;py++)for(let px=0;px<S;px++){const nx=(px+0.5-c)/R,ny=(c-py-0.5)/R;if(nx*nx+ny*ny<1)list.push(py*S+px)}
  const n=list.length;DI=Int32Array.from(list);DX=new Float32Array(n);DY=new Float32Array(n);DZ=new Float32Array(n);LT=new Float32Array(n);LN=new Float32Array(n);LA=new Float32Array(n);
  for(let j=0;j<n;j++){
    const px=DI[j]%S,py=(DI[j]/S)|0,nx=(px+0.5-c)/R,ny=(c-py-0.5)/R,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
    DX[j]=-nx;DY[j]=ny;DZ[j]=nz;
    // terrain view: a sun low on the left leaves a night side; data views: even light from the upper left
    const d=nx*l0[0]+ny*l0[1]+nz*l0[2],da=nx*la0[0]+ny*la0[1]+nz*la0[2],limb=0.75+0.25*Math.sqrt(nz);
    LT[j]=(0.16+0.95*Math.max(0,d))*limb;LN[j]=Math.min(1,Math.max(0,-d*3+0.05));LA[j]=(0.28+0.85*Math.max(0,da))*limb;
  }
  dirty=true;
}
function viewToCell(vx,vy,vz){
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
  const y1=vy*cp+vz*sp,z1=-vy*sp+vz*cp;
  return cellOf(vx*cy-z1*sy,y1,vx*sy+z1*cy);
}
// fine detail for coastlines, relief and clouds: a noise map about 26 km a texel, built a few rows per frame
const DW=1536,DH=768;let DT=null,dtRow=DH,cloudShift=0;
function startDetail(){DT=new Float32Array(DW*DH);dtRow=0;DDT=null}
// smooth sample of the detail map at texel coordinates (x wraps)
function dtAt(x,y){
  if(y<0)y=0;else if(y>DH-1.001)y=DH-1.001;
  x=((x%DW)+DW)%DW;const x0=x|0,y0=y|0,tx=x-x0,ty=y-y0,x1=x0+1>=DW?0:x0+1,r0=y0*DW,r1=r0+DW;
  return(DT[r0+x0]*(1-tx)+DT[r0+x1]*tx)*(1-ty)+(DT[r1+x0]*(1-tx)+DT[r1+x1]*tx)*ty;
}
const beltDir=a=>a<28?-1:a<60?1:-1;
// nearest texel: cheap, for things that need no smoothness
function dtN(x,y){x=x|0;y=y|0;if(x<0)x+=DW*(1+((-x/DW)|0));if(x>=DW)x%=DW;if(y<0)y=0;else if(y>=DH)y=DH-1;return DT[y*DW+x]}
function detailChunk(){
  const end=Math.min(DH,dtRow+40);
  for(let y=dtRow;y<end;y++){
    const la=(0.5-(y+0.5)/DH)*PI,cl=Math.cos(la),sy=Math.sin(la);
    for(let x=0;x<DW;x++){
      const lo=(x+0.5)/DW*TAU-PI,px=cl*Math.cos(lo)*14,py=sy*14,pz=cl*Math.sin(lo)*14;
      DT[y*DW+x]=(vnoise(px+31,py,pz)-0.5)*1.1+(vnoise(px*2.1+5,py*2.1,pz*2.1)-0.5)*0.6+(vnoise(px*4.3,py*4.3+9,pz*4.3)-0.5)*0.35;
    }
  }
  dtRow=end;if(dtRow>=DH){detailPost();dirty=true}
}
// colour of one point on the planet, as packed ABGR; l = sunlight, nt = how far into the night side
// tables derived once from the detail map: relief slope and the two warp offsets, so each pixel looks them up
let DDT=null,WXT=null,WYT=null;
function detailPost(){
  DDT=new Int8Array(DW*DH);WXT=new Int8Array(DW*DH);WYT=new Int8Array(DW*DH);
  const q=v=>{v=Math.round(v*100);return v>127?127:v<-127?-127:v};
  for(let y=0;y<DH;y++)for(let x=0;x<DW;x++){
    const i=y*DW+x,xr=x+1<DW?i+1:i-x,yd=y+1<DH?i+DW:i;
    DDT[i]=q(DT[xr]-DT[yd]);WYT[i]=q(DT[y*DW+(x+389)%DW]);WXT[i]=q(DT[(DH-1-y)*DW+(x+211)%DW]);
  }
}
// settings read once per frame, not once per pixel
let SH_L=0,SH_det=false,SH_z2=false,SH_plates=false,SH_terr=false,SH_cl=false,SH_civ=false;
function shadeFlags(){
  SH_L=set.sea;SH_det=!!(DT&&dtRow>=DH&&DDT);SH_z2=Z>2&&set.view==='globe';
  SH_plates=set.layer==='plates';SH_terr=set.layer==='terrain';SH_cl=!!set.clouds;SH_civ=!!civ;
}
// colour of one point on the planet, as packed ABGR; l = sunlight, nt = how far into the night side
function shade(la,lo,l,nt){
  let d=0,dd=0,gx=0,gy=0,wx=0,wy=0;
  if(SH_det){
    gx=(lo+PI)/TAU*DW-0.5;gy=(0.5-la/PI)*DH-0.5;
    let ix=gx<0?DW-1:gx|0,iy=gy<0?0:gy|0;if(ix>=DW)ix=DW-1;if(iy>DH-2)iy=DH-2;
    const ti=iy*DW+ix;
    if(SH_z2){
      // zoomed in close: smooth the coastline between texels
      const tx=gx<0?gx+1:gx-ix,ty=Math.min(1,Math.max(0,gy-iy)),t1=ix+1<DW?ti+1:ti-ix;
      d=(DT[ti]*(1-tx)+DT[t1]*tx)*(1-ty)+(DT[ti+DW]*(1-tx)+DT[t1+DW]*tx)*ty;
    }else d=DT[ti];
    dd=DDT[ti]*0.01;wy=WYT[ti]*0.008;wx=WXT[ti]*0.008;
  }
  // warp where the cells are sampled, so every border (coasts, forests, deserts) is irregular
  let fy=(0.5-la/PI)*H-0.5+wy;fy=fy<0?0:fy>H-1?H-1:fy;
  let fx=(lo+PI)/TAU*W-0.5+wx;if(fx<0)fx+=W;else if(fx>=W)fx-=W;
  const xi=fx|0,x0=xi>=W?0:xi,tx=fx-xi,x1=x0+1>=W?0:x0+1,y0=fy|0,ty=fy-y0,y1=y0+1<H?y0+1:y0;
  const i00=y0*W+x0,i10=y0*W+x1,i01=y1*W+x0,i11=y1*W+x1;
  const w00=(1-tx)*(1-ty),w10=tx*(1-ty),w01=(1-tx)*ty,w11=tx*ty;
  const L=SH_L,e=elev[i00]*w00+elev[i10]*w10+elev[i01]*w01+elev[i11]*w11;
  // coastlines wander through the cells: a smooth land fraction, nudged by the detail map
  const lf=LANDF[i00]*w00+LANDF[i10]*w10+LANDF[i01]*w01+LANDF[i11]*w11;
  const land=SH_det?lf+d*0.6>0.5:e>L,C=land?COLL:COLW,a=i00*3,b=i10*3,c=i01*3,q=i11*3;
  let r=C[a]*w00+C[b]*w10+C[c]*w01+C[q]*w11,g=C[a+1]*w00+C[b+1]*w10+C[c+1]*w01+C[q+1]*w11,bl=C[a+2]*w00+C[b+2]*w10+C[c+2]*w01+C[q+2]*w11;
  // relief texture: stronger in the mountains
  if(SH_det&&land&&!SH_plates){const s=1+dd*1.6*Math.min(1,Math.max(0.25,(e-L)/1500));r*=s;g*=s;bl*=s}
  r*=l;g*=l;bl*=l;
  if(SH_terr&&SH_det){
    // clouds follow the rain and drift with the wind belts; belts blend where they meet
    if(SH_cl){
      const ad=Math.abs(la)*180/PI,bd=ad<44?28:60,wt=Math.min(1,Math.max(0,0.5+(ad-bd)/10)),my=DH-1-gy;
      const n1=wt<1?dtN(gx+beltDir(bd-1)*cloudShift+517,my):0,n2=wt>0?dtN(gx+beltDir(bd+1)*cloudShift+517,my):0;
      const n=n1*(1-wt)+n2*wt,cl=CLD[i00]*w00+CLD[i10]*w10+CLD[i01]*w01+CLD[i11]*w11;
      let al=(n*1.2+cl*0.7-0.62)*1.9;al=al<0?0:al>0.8?0.8:al;
      if(al>0){const cw=240*Math.max(l,0.18);r+=(cw-r)*al;g+=(cw-g)*al;bl+=(cw*1.02-bl)*al}
    }
    // city lights on the night side: a fine speckle, brighter and denser where more people live
    if(SH_civ&&nt>0&&land){
      const hp=HP[i00]*w00+HP[i10]*w10+HP[i01]*w01+HP[i11]*w11;
      if(hp>0.3){const dens=Math.min(1,Math.log10(1+hp)/2.8),sp3=dtN(gx*3.7+97,(gy*3.7+41)%DH);
        if(sp3>0.5-dens*0.3){const gl2=Math.min(1,(sp3-0.2)*1.6)*dens*nt;r+=255*gl2;g+=190*gl2;bl+=100*gl2}}
    }
  }
  r=r>255?255:r<0?0:r|0;g=g>255?255:g<0?0:g|0;bl=bl>255?255:bl<0?0:bl|0;
  return 0xff000000|(bl<<16)|(g<<8)|r;
}
function renderGlobe(){
  if(!b32)return;
  b32.set(bg32);
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw),n=DI.length,t0=performance.now();
  shadeFlags();const terr=set.layer==='terrain',LL=terr?LT:LA;
  for(let j=0;j<n;j++){
    const vx=DX[j],vy=DY[j],vz=DZ[j];
    const y1=vy*cp+vz*sp,z1=-vy*sp+vz*cp,x2=vx*cy-z1*sy,z2=vx*sy+z1*cy;
    b32[DI[j]]=shade(Math.asin(y1>1?1:y1<-1?-1:y1),Math.atan2(z2,x2),LL[j],terr?LN[j]:0);
  }
  // keep spinning smooth on slower machines: draw fewer pixels if frames run long
  renderMs=renderMs*0.9+(performance.now()-t0)*0.1;
  if(renderMs>30&&renderCap>440){renderCap-=80;renderMs=0;setTimeout(resize,0)}
  ctx.putImageData(img,0,0);
  const c=S/2,gr=ctx.createRadialGradient(c,c,R*0.9,c,c,R*1.13);
  gr.addColorStop(0,'rgba(120,180,255,0)');gr.addColorStop(0.42,'rgba(120,180,255,0.38)');gr.addColorStop(1,'rgba(120,180,255,0)');
  ctx.fillStyle=gr;ctx.beginPath();ctx.arc(c,c,R*1.13,0,TAU);ctx.fill();
}
const MW=768,MH=384,moff=document.createElement('canvas');moff.width=MW;moff.height=MH;
const mctx=moff.getContext('2d'),mimg=mctx.createImageData(MW,MH),m32=new Uint32Array(mimg.data.buffer);
function renderMap(){
  shadeFlags();
  for(let y=0;y<MH;y++){const la=(0.5-(y+0.5)/MH)*PI;for(let x=0;x<MW;x++)m32[y*MW+x]=shade(la,(x+0.5)/MW*TAU-PI,1,0)}
  mctx.putImageData(mimg,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(moff,0,0,cv.width,cv.height);
}
function render(){if(set.view==='map')renderMap();else renderGlobe();if(civ&&(set.layer==='people'||set.layer==='terrain'))drawCivOverlay();if(set.layer==='people'||set.layer==='terrain')drawRuins();if(set.layer==='temperature')drawCurrents();drawImpact()}
function drawRuins(){
  if(ruins.length<2)return;
  const k=cv.width/Math.max(1,cv.clientWidth);let n=0;
  ctx.save();ctx.font=`italic ${Math.round(12*k)}px Inter,system-ui,sans-serif`;ctx.textBaseline='middle';
  for(let i=0;i<N&&n<80;i++){
    if(!RU[i])continue;const p=cellScreen(i);if(!p)continue;n++;
    const s=3*k;ctx.fillStyle='rgba(214,200,170,0.95)';ctx.strokeStyle='rgba(7,10,19,0.85)';ctx.lineWidth=2*k;
    ctx.beginPath();ctx.moveTo(p[0],p[1]-s);ctx.lineTo(p[0]+s,p[1]);ctx.lineTo(p[0],p[1]+s);ctx.lineTo(p[0]-s,p[1]);ctx.closePath();ctx.stroke();ctx.fill();
    if(Z>=2||!civ){const t=ruins[RU[i]].name;ctx.strokeText(t,p[0]+5*k,p[1]);ctx.fillText(t,p[0]+5*k,p[1])}
  }
  ctx.restore();
}
