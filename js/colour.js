// Living planet: map colours for every layer
/* ---------- colour ---------- */
const BN=['Ocean','Ice sheet','Sea ice','Tundra','Boreal forest','Cold desert','Steppe','Temperate forest','Temperate rainforest','Hot desert','Savanna','Dry tropical forest','Rainforest','Bare rock'];
const BC=[[0,0,0],[240,245,250],[214,228,238],[150,152,128],[60,100,72],[176,162,128],[184,176,112],[78,132,62],[44,104,70],[222,196,138],[190,168,84],[110,150,56],[36,112,48],[128,118,106]];
function biomeOf(e,L,t,p){
  if(e<=L)return t<-5?2:0;
  if(t<-8)return 1;
  if(e-L>4200)return 13;
  if(t<-2)return 3;
  if(t<5)return p<250?5:4;
  if(t<19)return p<250?5:p<550?6:p<1700?7:8;
  return p<300?9:p<900?10:p<1700?11:12;
}
function lut(stops,min,max){
  const o=new Uint8Array(768);
  for(let k=0;k<256;k++){
    const v=min+(max-min)*k/255;let j=0;
    while(j<stops.length-2&&v>stops[j+1][0])j++;
    const a=stops[j],b=stops[j+1];let t=(v-a[0])/(b[0]-a[0]);t=t<0?0:t>1?1:t;
    for(let c=0;c<3;c++)o[k*3+c]=a[c+1]+(b[c+1]-a[c+1])*t;
  }
  return o;
}
const OCE=lut([[0,92,170,196],[200,54,132,178],[1500,30,86,146],[4000,16,50,104],[7000,8,26,64]],0,7000);
const ELV=lut([[0,80,138,84],[600,150,170,96],[1500,196,180,118],[3000,160,112,78],[5000,236,232,228],[8000,255,255,255]],0,8000);
const TML=lut([[-35,36,52,140],[-15,90,150,220],[0,232,238,244],[12,250,214,120],[24,232,120,60],[36,150,30,40]],-35,40);
const RNL=lut([[0,196,150,96],[300,222,200,120],[900,122,176,88],[1800,40,128,110],[3500,30,72,150]],0,3500);
function lk(v,min,max){let k=((v-min)/(max-min)*255)|0;return(k<0?0:k>255?255:k)*3}
// every cell gets two colours, as if it were land and as if it were sea, so the renderer
// can draw a detailed coastline through the middle of a cell
function recolor(){
  if(quiet)return; // replays and experiments run without touching the page
  const L=set.sea,lay=set.layer;
  for(let i=0;i<N;i++){CLD[i]=Math.min(1,rain[i]*12000/2600);LANDF[i]=elev[i]>L?1:0}
  // only cells within two of a coast ever need both colours
  for(let i=0;i<N;i++){const o=i*4,f=LANDF[i];COAST[i]=(LANDF[NB[o]]!==f||LANDF[NB[o+1]]!==f||LANDF[NB[o+2]]!==f||LANDF[NB[o+3]]!==f)?2:0}
  for(let i=0;i<N;i++)if(COAST[i]===2){const o=i*4;for(let d=0;d<4;d++){const j=NB[o+d];if(!COAST[j])COAST[j]=1}}
  for(const F of[1,2]){const OUT=F===1?COLL:COLW;
  for(let y=0;y<H;y++){
    const kx=0.05/(312*Math.max(COSL[y],0.15)),ky=0.05/312;
    for(let x=0;x<W;x++){
      const i=y*W+x;
      if(!COAST[i]&&(F===1)!==(LANDF[i]===1)){const j=i*3;if(F===2){OUT[j]=70;OUT[j+1]=128;OUT[j+2]=166}else{OUT[j]=150;OUT[j+1]=142;OUT[j+2]=112}continue} // a rare inland lake or open-sea islet
      const o=i*4,e0=elev[i],e=F===1?Math.max(e0,L+1):Math.min(e0,L),t=T[i],p=rain[i]*12000,land=F===1;
      const b=biomeOf(e,L,t,p);if((F===1)===(e0>L))BIO[i]=b;
      let r,g,bl,k;
      if(lay==='terrain'){
        if(b===0){k=lk(L-e,0,7000);r=OCE[k];g=OCE[k+1];bl=OCE[k+2];if(mOcc[i]){const f=0.4*mPop[i];r+=(46-r)*f;g+=(138-g)*f;bl+=(122-bl)*f}}
        else{const c=BC[b];r=c[0];g=c[1];bl=c[2];
          if(land&&b!==1){const f=Math.min(0.6,Math.max(0,(e-L-2200)/3000));r+=(128-r)*f;g+=(118-g)*f;bl+=(106-bl)*f}}
      }else if(lay==='elevation'){
        if(land){k=lk(e-L,0,8000);r=ELV[k];g=ELV[k+1];bl=ELV[k+2]}
        else{k=lk(L-e,0,7000);r=OCE[k];g=OCE[k+1];bl=OCE[k+2]}
      }else if(lay==='temperature'){
        k=lk(t,-35,40);r=TML[k];g=TML[k+1];bl=TML[k+2];if(!land){r*=0.8;g*=0.8;bl*=0.85}
      }else if(lay==='rainfall'){
        if(land){k=lk(p,0,3500);r=RNL[k];g=RNL[k+1];bl=RNL[k+2]}else{r=20;g=34;bl=60}
      }else if(lay==='people'){
        const cu=CUL[i];
        if(!land){r=14;g=26;bl=48}
        else if(!cu){const q=BC[b];r=q[0]*0.32+22;g=q[1]*0.32+22;bl=q[2]*0.32+22}
        else if(selCul&&cu!==selCul){const q=cultRGB(cu);r=q[0]*0.3+30;g=q[1]*0.3+28;bl=q[2]*0.3+26}
        else if(selCul){r=255;g=122;bl=89}
        else{const q=cultRGB(cu),f=0.35+0.65*Math.min(1,Math.log10(1+HP[i])/3);r=q[0]*f;g=q[1]*f;bl=q[2]*f}
      }else if(lay==='life'){
        const tk=set.troph,[O,PP]=grids()[tk],s=O[i],sea=tk>=3;
        if(sea?land:!land){if(sea){r=62;g=60;bl=56}else{r=14;g=26;bl=48}}
        else if(!s){if(sea){if((tk===4&&mOcc[i])||(tk===5&&sOcc[i])){r=22;g=56;bl=66}else{r=14;g=26;bl=48}}else if(tk&&occ[i]){r=56;g=70;bl=50}else{r=74;g=70;bl=64}}
        else if(sel&&s!==sel){const c=rgbOf(s);r=c[0]*0.3+30;g=c[1]*0.3+28;bl=c[2]*0.3+26}
        else if(sel){r=255;g=122;bl=89}
        else{const c=rgbOf(s),q=0.45+0.55*Math.min(1,PP[i]/0.8);r=c[0]*q;g=c[1]*q;bl=c[2]*q}
      }else{
        const pp=plate[i],c=PRGB[pp]||[90,90,90],m=cc[i]?1:0.55;r=c[0]*m;g=c[1]*m;bl=c[2]*m;
        if(plate[NB[o]]!==pp||plate[NB[o+2]]!==pp){r=255;g=122;bl=89}
      }
      if(lay!=='plates'){
        let s=((elev[NB[o]]-elev[NB[o+1]])*kx-(elev[NB[o+2]]-elev[NB[o+3]])*ky)*(land?1:0.08);
        s=s>0.45?0.45:s<-0.45?-0.45:s;s+=1;r*=s;g*=s;bl*=s;
      }
      OUT[i*3]=r;OUT[i*3+1]=g;OUT[i*3+2]=bl;
    }
  }}
}
