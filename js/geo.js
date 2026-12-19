// Living planet: a new world, and plate tectonics
/* ---------- new world ---------- */
function newPlanet(s){
  seed=s>>>0;seedStreams(seed);tick=0;actions=[];replayable=true;
  // the world remembers the settings it was born with: they are part of its seed
  startSet={};for(const k of SIMSET)startSet[k]=set[k];nseed=Math.imul(seed,2654435761)|0;wname=nameOf(seed);
  // leftovers from the previous world must not leak into this one, or the same seed would grow a different history
  curKey='';grow=0;col.fill(0);winter=0;cloudShift=0;dry={v:[1,0,0],left:0,mag:0};mon={init:false,cur:-1e9,rain:-1e9,forest:-1e9};
  Object.assign(nar,{tension:0,last:0,lastY:0,peak:0,peakE:null,beats:0});cs.winter=cs.shift=cs.dry=null;cs.recent=[];
  time=0;fb=0;events=[];hist=[];spark=[];flags={};lastCell=-1;
  undo=[];winter=0;civ=null;cults=[null];HP.fill(0);CUL.fill(0);CITY.clear();selCul=0;if(set.layer==='people')set.layer='terrain';set.tree='species';
  shiftT=shiftTarget=shiftLeft=0;ruins=[null];past=[];annals=[];ach={};RU.fill(0);renderCh();
  for(const [O,P] of grids()){O.fill(0);P.fill(0)}sp=[null];alive=0;aliveK=[0,0,0,0,0,0];deaths=[];sel=0;
  const np=8+Math.floor(rngT()*4),seeds=[];plates=[];
  for(let k=0;k<np;k++){seeds.push(randUnit());const p=mkPlate();p.cont=rngT()-0.5;plates.push(p)}
  const v=new Float32Array(N);
  for(let i=0;i<N;i++){
    const x=PX[i],y=PY[i],z=PZ[i];
    const wx=x+0.5*(fbm(x*2+5,y*2,z*2,3)-0.5),wy=y+0.5*(fbm(x*2,y*2+9,z*2,3)-0.5),wz=z+0.5*(fbm(x*2,y*2,z*2+13,3)-0.5);
    let bk=0,bd=-9,sd=-9;for(let k=0;k<np;k++){const q=seeds[k],d=q[0]*wx+q[1]*wy+q[2]*wz;if(d>bd){sd=bd;bd=d;bk=k}else if(d>sd)sd=d}
    plate[i]=bk;
    v[i]=fbm(x*1.6+3,y*1.6,z*1.6,6)+0.09*plates[bk].cont+0.55*Math.min(bd-sd,0.2);
    TN[i]=(fbm(x*3+40,y*3,z*3,3)-0.5)*7;
  }
  const sorted=Float32Array.from(v).sort(),t=sorted[Math.floor(N*0.66)],vmax=sorted[N-1],vmin=sorted[0];
  for(let i=0;i<N;i++){
    if(v[i]>t){cc[i]=1;elev[i]=-400+Math.pow((v[i]-t)/(vmax-t),0.9)*3800;age[i]=0}
    else{cc[i]=0;age[i]=10+(t-v[i])/(t-vmin)*140;elev[i]=depth(age[i])}
  }
  hotspots=[];for(let k=0;k<3;k++)hotspots.push(Math.floor(rngT()*N*0.7+N*0.15));
  nextSplit=150+rngT()*150;M.fill(0.5);rain.fill(0.1);
  platesRGB();spin();analyze(true);
  if(!quiet)startDetail();
  ev(`${wname} forms. Its crust cools into ${np} plates`);
  seedLife();
  hist.push(snap());spark.push(sparkPt());
  recolor();ui();drawTL();drawTree();showSel();dirty=true;
}

/* ---------- tectonics ---------- */
const mv=new Uint8Array(MAXP),RM=new Float32Array(MAXP*9);
function rotMat(o,p,th){
  const c=Math.cos(th),s=Math.sin(th),t=1-c,x=p.ax,y=p.ay,z=p.az;
  RM[o]=t*x*x+c;RM[o+1]=t*x*y-s*z;RM[o+2]=t*x*z+s*y;
  RM[o+3]=t*x*y+s*z;RM[o+4]=t*y*y+c;RM[o+5]=t*y*z-s*x;
  RM[o+6]=t*x*z-s*y;RM[o+7]=t*y*z+s*x;RM[o+8]=t*z*z+c;
}
const cN=new Uint8Array(N),cK=new Uint8Array(N),cS=new Int32Array(N),cE=new Float32Array(N),cC=new Uint8Array(N);
const cLC=new Uint8Array(N),cLE=new Float32Array(N),cLK=new Uint8Array(N),MASK=new Uint8Array(N),col=new Int32Array(MAXP);
function consider(i,k,s){
  const e=elev[s],c=cc[s];
  if(cN[i]===0){cK[i]=k;cS[i]=s;cE[i]=e;cC[i]=c;cLE[i]=-1e9;cLC[i]=0}
  else if(c>cC[i]||(c===cC[i]&&e>cE[i])){cLC[i]|=cC[i];if(cE[i]>cLE[i]){cLE[i]=cE[i];cLK[i]=cK[i]}cK[i]=k;cS[i]=s;cE[i]=e;cC[i]=c}
  else{cLC[i]|=c;if(e>cLE[i]){cLE[i]=e;cLK[i]=k}}
  cN[i]++;
}
function tectonics(){
  let any=false;
  for(let k=0;k<plates.length;k++){
    const p=plates[k];mv[k]=0;if(!p||!p.alive)continue;
    p.acc+=p.spd*set.tect;
    if(p.acc>=1){p.acc-=1;mv[k]=1;any=true}
  }
  if(!any)return;
  resample();
}
// move every plate flagged in mv by one step (or by ROT[k], a hand-made rotation), resolving collisions
const ROT=[];
function resample(){
  cN.fill(0);
  // plates that stay put keep their own cells
  for(let i=0;i<N;i++){const k=plate[i];if(!mv[k])consider(i,k,i)}
  // moving plates: find the cells they can reach, then look back to where each came from
  for(let k=0;k<plates.length;k++){
    if(!mv[k])continue;
    const p=ROT[k]||plates[k],th=ROT[k]?ROT[k].th:CELL;rotMat(0,p,th);
    MASK.fill(ROT[k]?1:0); // a hand-made move checks every cell
    if(!ROT[k])for(let i=0;i<N;i++){
      if(plate[i]!==k)continue;MASK[i]=1;
      const x=PX[i],y=PY[i],z=PZ[i];
      const t=cellOf(RM[0]*x+RM[1]*y+RM[2]*z,RM[3]*x+RM[4]*y+RM[5]*z,RM[6]*x+RM[7]*y+RM[8]*z),o=t*4;
      MASK[t]=1;MASK[NB[o]]=1;MASK[NB[o+1]]=1;MASK[NB[o+2]]=1;MASK[NB[o+3]]=1;
    }
    rotMat(0,p,-th);
    for(let i=0;i<N;i++){
      if(!MASK[i])continue;
      const x=PX[i],y=PY[i],z=PZ[i];
      const s=cellOf(RM[0]*x+RM[1]*y+RM[2]*z,RM[3]*x+RM[4]*y+RM[5]*z,RM[6]*x+RM[7]*y+RM[8]*z);
      if(plate[s]===k)consider(i,k,s);
    }
  }
  for(let i=0;i<N;i++){
    const n=cN[i];
    if(n===0){nPlate[i]=plate[i];nElev[i]=-2300;nCc[i]=0;nAge[i]=0;nOcc[i]=0;nPop[i]=0;nGOcc[i]=0;nGPop[i]=0;nCOcc[i]=0;nCPop[i]=0;nRU[i]=0;nRB[i]=rain[i];nFB[i]=0;continue}
    const q=cS[i];nRU[i]=RU[q];nRB[i]=RB[q];nFB[i]=FB[q];nOcc[i]=occ[q];nPop[i]=pop[q];nGOcc[i]=gOcc[q];nGPop[i]=gPop[q];nCOcc[i]=cOcc[q];nCPop[i]=cPop[q]; // life rides on its crust
    let e=cE[i],c=cC[i];
    if(n>1){
      if(c&&cLC[i]){e+=260+0.25*Math.max(0,cLE[i]);col[cK[i]]++;col[cLK[i]]++}
      else if(c)e+=110;
      else{e+=150;if(e>-500)c=1}
      if(e>8800)e=8800;
    }
    nPlate[i]=cK[i];nElev[i]=e;nCc[i]=c;nAge[i]=age[cS[i]];
  }
  let t;t=elev;elev=nElev;nElev=t;t=plate;plate=nPlate;nPlate=t;t=cc;cc=nCc;nCc=t;t=age;age=nAge;nAge=t;
  t=occ;occ=nOcc;nOcc=t;t=pop;pop=nPop;nPop=t;t=gOcc;gOcc=nGOcc;nGOcc=t;t=gPop;gPop=nGPop;nGPop=t;t=cOcc;cOcc=nCOcc;nCOcc=t;t=cPop;cPop=nCPop;nCPop=t;t=RU;RU=nRU;nRU=t;t=RB;RB=nRB;nRB=t;t=FB;FB=nFB;nFB=t;
}
function surface(){
  const L=set.sea;
  for(let i=0;i<N;i++){
    const o=i*4,e=elev[i],c=cc[i];let s=0,n=0;
    for(let d=0;d<4;d++){const j=NB[o+d];if(cc[j]===c){s+=elev[j];n++}}
    const av=n?s/n:e;let v;
    if(c){v=e+(e>L?0.07:0.03)*(av-e)-(e<0?0.015:0.004)*(e-350);if(e>4500)v-=(e-4500)*0.03}
    else{
      age[i]+=1;v=e+0.04*(depth(age[i])-e)+0.06*(av-e);
      if(grow>0&&4-n>=2&&rngT()<grow){cc[i]=1;v=Math.max(v,-150)} // sediment and arcs accrete onto margins
    }
    TMP[i]=v;
  }
  for(const h of hotspots){
    if(TMP[h]<4000)TMP[h]+=600;
    for(let d=0;d<4;d++){const j=NB[h*4+d];if(TMP[j]<3500)TMP[j]+=220}
  }
  elev.set(TMP);
}
const sizes=new Int32Array(MAXP),csz=new Int32Array(MAXP);
function plateMaint(){
  sizes.fill(0);csz.fill(0);
  let ca=0;
  for(let i=0;i<N;i++){sizes[plate[i]]++;if(cc[i]){csz[plate[i]]++;ca+=COSL[(i/W)|0]}}
  grow=Math.max(0,Math.min(0.15,(0.31-ca/AR)*1.2));
  // continents that collide stall their plates; stalled plates later set off in a new direction
  for(let k=0;k<plates.length;k++){
    const p=plates[k];if(!p||!p.alive){col[k]=0;continue}
    if(col[k]>20){
      p.spd*=0.5;
      if(p.spd<0.1){const a=randUnit();p.ax=a[0];p.ay=a[1];p.az=a[2];p.spd=0.15+rngT()*0.35}
      if(time-(flags.col||-99)>80){flags.col=time;ev('Two continents collide and a mountain belt rises')}
    }
    col[k]=0;
  }
  for(let k=0;k<plates.length;k++){
    const p=plates[k];
    if(p&&p.alive&&sizes[k]<50){
      p.alive=false;absorb(k);
      ev(csz[k]>sizes[k]/2?'A small plate is welded onto its neighbour':'An ocean plate is swallowed at a trench');
    }
  }
  for(let i=0;i<N;i++){const o=i*4,a=plate[NB[o]];if(plate[i]!==a&&a===plate[NB[o+1]]&&a===plate[NB[o+2]]&&a===plate[NB[o+3]])plate[i]=a}
  const alive=plates.filter(p=>p&&p.alive).length;
  if((time>=nextSplit||alive<6)&&alive<14)split();
}
function absorb(k){
  for(let pass=0;pass<300;pass++){
    let left=0;
    for(let i=0;i<N;i++){
      if(plate[i]!==k)continue;left++;
      for(let d=0;d<4;d++){const j=NB[i*4+d],q=plate[j];if(q!==k&&plates[q]&&plates[q].alive){plate[i]=q;break}}
    }
    if(!left)break;
  }
}
function split(){
  sizes.fill(0);for(let i=0;i<N;i++)sizes[plate[i]]++;
  let big=-1,bs=0;
  for(let k=0;k<plates.length;k++)if(plates[k]&&plates[k].alive&&sizes[k]>bs){bs=sizes[k];big=k}
  if(big<0)return;
  let cx=0,cy=0,cz=0;
  for(let i=0;i<N;i++)if(plate[i]===big){cx+=PX[i];cy+=PY[i];cz+=PZ[i]}
  const c=norm([cx,cy,cz]),n=norm(cross(c,randUnit()));
  let id=plates.findIndex(p=>!p||!p.alive);
  if(id<0){if(plates.length>=MAXP)return;id=plates.length;plates.push(null)}
  plates[id]=mkPlate(cross(c,n),0.25+rngT()*0.4);
  const old=plates[big],oa=norm(cross(n,c));old.ax=oa[0];old.ay=oa[1];old.az=oa[2];old.spd=0.2+rngT()*0.35;
  let cont=0,tot=0;
  for(let i=0;i<N;i++){
    if(plate[i]!==big)continue;
    const d=PX[i]*n[0]+PY[i]*n[1]+PZ[i]*n[2];
    if(d>0)plate[i]=id;
    tot++;if(cc[i])cont++;
    if(Math.abs(d)<0.035&&cc[i])elev[i]-=700;
  }
  nextSplit=time+140+rngT()*200;platesRGB();
  ev(cont>tot*0.3?'A rift tears a continent apart. A new ocean will open':'A spreading ridge splits an ocean plate in two');
}
