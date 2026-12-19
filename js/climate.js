// Living planet: temperature, ice and rain
/* ---------- climate ---------- */
function climate(iters,full){
  const L=set.sea;
  for(let y=0;y<H;y++){const b=BASE[y]+set.sun+fb+(civ?civ.warm:0)-winter+shiftT,c=CONT[y];for(let x=0;x<W;x++){const i=y*W+x;T0[i]=elev[i]>L?b+c:b}}
  oceanCurrents(T0);
  for(let pass=0;pass<2;pass++){
    for(let i=0;i<N;i++){const o=i*4;TMP[i]=0.5*T0[i]+0.125*(T0[NB[o]]+T0[NB[o+1]]+T0[NB[o+2]]+T0[NB[o+3]])}
    T0.set(TMP);
  }
  let ice=0;
  for(let y=0;y<H;y++){const w=COSL[y];for(let x=0;x<W;x++){
    const i=y*W+x,e=elev[i],land=e>L,t=(land?T0[i]-0.0065*(e-L):T0[i])+TN[i];T[i]=t;
    if(land?t<-8:t<-5)ice+=w;
  }}
  iceFrac=ice/AR;
  fb+=(-24*(iceFrac-0.09)-fb)*(full?0.6:0.08);
  // per-cell constants for this call: rain-out rate (with uplift over mountains), capacity, evaporation
  for(let y=0;y<H;y++){
    const yn=Math.round(Math.min(H-1,Math.max(0,y+VYC[y])))*W,bx=Math.round(-UXC[y]);
    for(let x=0;x<W;x++){
      const i=y*W+x,e=elev[i],land=e>L,t=T[i];
      let xu=x+bx;xu=((xu%W)+W)%W;
      const hu=Math.max(elev[yn+xu],L);
      RFC[i]=RF[y]+(land?0.5*Math.min(1,Math.max(0,(e-hu)/1200)):0);
      CAP[i]=0.6*Math.exp(0.065*t);
      EVO[i]=land?-1:0.22*Math.min(1,Math.max(0.05,(t+2)/30));
    }
  }
  const k=full?1:0.35;
  for(let it=0;it<iters;it++){
    for(let y=0;y<H;y++){
      const r0=Y0[y]*W,r1=Y1[y]*W,ty=TY[y],bx=BX[y],tx=TX[y],row=y*W;
      for(let x=0;x<W;x++){
        const i=row+x;let x0=x+bx;if(x0<0)x0+=W;else if(x0>=W)x0-=W;const x1=x0+1===W?0:x0+1;
        const mu=(M[r0+x0]*(1-tx)+M[r0+x1]*tx)*(1-ty)+(M[r1+x0]*(1-tx)+M[r1+x1]*tx)*ty;
        let r=mu*RFC[i];const ev=EVO[i];
        let m=mu-r+(ev<0?0.45*rain[i]:ev);
        const cap=CAP[i];if(m>cap){r+=m-cap;m=cap}
        M2[i]=m;rain[i]+=(r-rain[i])*k;
      }
    }
    const tm=M;M=M2;M2=tm;
  }
  dryRain();
}
function spin(){for(let k=0;k<7;k++)climate(14,true)}
