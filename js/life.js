// Living planet: species and ecosystems on land and sea
/* ---------- life ---------- */
// Five kinds share one species list: 0 land plants, 1 grazers (eat plants), 2 predators (eat grazers),
// 3 plankton (drift in the sea), 4 sea animals (eat plankton). Life begins in the sea.
// Each kind has its own grid: the species living in a cell, and its density 0..1.
// Traits (simple game rules, not biology): t/tt = favourite temperature and tolerance; p/pt = favourite rainfall (log10 mm) and tolerance (plants);
// d = dispersal; c = a plant's defence chemistry, or the defence a grazer can digest;
// z = a grazer's body size, or the prey size a predator is built to hunt.
const MAXS=9000,CAPK=[200,110,70,90,60,45],KN=['plant','grazer','predator','plankton','sea animal','sea predator'],MARINE=k=>k>=3;
let occ=new Uint16Array(N),nOcc=new Uint16Array(N),pop=new Float32Array(N),nPop=new Float32Array(N);
let gOcc=new Uint16Array(N),nGOcc=new Uint16Array(N),gPop=new Float32Array(N),nGPop=new Float32Array(N);
let cOcc=new Uint16Array(N),nCOcc=new Uint16Array(N),cPop=new Float32Array(N),nCPop=new Float32Array(N);
// sea life stays in the water as plates move beneath it
const mOcc=new Uint16Array(N),mPop=new Float32Array(N),sOcc=new Uint16Array(N),sPop=new Float32Array(N),NUT=new Float32Array(N);
const pOcc=new Uint16Array(N),pPop=new Float32Array(N);
const eOcc=new Uint16Array(N),ePop=new Float32Array(N),LGP=new Float32Array(N),CLAB=new Int32Array(N),SCNT=new Int32Array(MAXS+2);
const GT=new Float32Array(MAXS+2),GTT=new Float32Array(MAXS+2),GP=new Float32Array(MAXS+2),GPT=new Float32Array(MAXS+2);
const GD=new Float32Array(MAXS+2),GPK=new Float32Array(MAXS+2),GC=new Float32Array(MAXS+2),GZ=new Float32Array(MAXS+2),KIND=new Uint8Array(MAXS+2);
let sp=[null],alive=0,aliveK=[0,0,0,0,0,0],deaths=[],sel=0,nOccK=[0,0,0,0,0,0];
const OCCLK=[0,1,2,3,4,5].map(()=>new Int32Array(N));
const GS=['thal','vor','cel','myr','pha','dra','lum','sil','quor','bel','ner','ost','kal','zin','oph','tra','mel','pyr','sau','cor'];
const GE=['ora','is','on','ia','us','ex','ella','um','ax','ida'];
const ES=['vesc','rub','alt','mir','gran','silv','aur','fusc','long','pall','ferr','luc','noct','bor','aust','vir','tenu'];
const EE=['a','is','um','ens','ica','ata'];
const pick=(a,r=rngE)=>a[(r()*a.length)|0];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const nm=id=>sp[id]?`${sp[id].gen} ${sp[id].epi}`:'';
const grids=()=>[[occ,pop],[gOcc,gPop],[cOcc,cPop],[mOcc,mPop],[sOcc,sPop],[pOcc,pPop]];
const habitable=(k,i)=>MARINE(k)?elev[i]<=set.sea&&!(k===3&&T[i]<-5):elev[i]>set.sea;
function setG(id){
  const s=sp[id],g=s.g;KIND[id]=s.kind;GT[id]=g.t;GTT[id]=g.tt;GP[id]=g.p??0;GPT[id]=g.pt??1;GD[id]=g.d;GC[id]=g.c??0;GZ[id]=g.z??0;
  GPK[id]=s.kind===3?(1-0.3*g.d)*Math.pow(8/g.tt,0.2)*(1-0.12*(g.c??0)) // plankton
    :s.kind?Math.pow(8/g.tt,0.2)*(1-0.3*g.d) // animals: specialists and stay-at-homes compete harder
    :(1-0.45*g.d)*Math.pow(7/g.tt,0.22)*Math.pow(0.35/g.pt,0.22)*(1-0.12*(g.c??0)); // plants: toxins cost growth
}
function newSpecies(par,g,newGenus,kind,r=rngE){
  if(sp.length>MAXS)return 0;
  const p=par?sp[par]:null;kind=kind??(p?p.kind:0);
  const id=sp.length,same=p&&p.kind===kind;
  const gen=(!same||newGenus)?(s=>s[0].toUpperCase()+s.slice(1))(pick(GS,r)+pick(GE,r)):p.gen;
  const hue=same?(p.hue+(r()-0.5)*26+360)%360:[110+r()*60,28+r()*22,340+r()*25,180+r()*30,245+r()*35,295+r()*25][kind]%360;
  sp.push({id,par,kind,born:time,died:null,g,hue,gen,epi:pick(ES,r)+pick(EE,r)});
  setG(id);return id;
}
// a new species varies its parent's traits a little
function vary(g,k,r=rngE){
  const m={t:g.t+(r()-0.5)*7*k,tt:clamp(g.tt*(1+(r()-0.5)*0.45*k),3,16),d:clamp(g.d+(r()-0.5)*0.16*k,0.04,0.7)};
  if(g.p!==undefined){m.p=clamp(g.p+(r()-0.5)*0.35*k,1.8,3.7);m.pt=clamp(g.pt*(1+(r()-0.5)*0.45*k),0.12,0.7)}
  if(g.c!==undefined)m.c=clamp(g.c+(r()-0.5)*0.5*k,0,1);
  if(g.z!==undefined)m.z=clamp(g.z+(r()-0.5)*0.3*k,0,1);
  return m;
}
function fit(s,i){const a=(T[i]-GT[s])/GTT[s],b=(LGP[i]-GP[s])/GPT[s];return GPK[s]*Math.exp(-0.5*(a*a+b*b))}
function fitM(s,i){const a=(T[i]-GT[s])/GTT[s];return GPK[s]*Math.exp(-0.5*a*a)*NUT[i]}
function clim(s,i){const a=(T[i]-GT[s])/GTT[s];return GPK[s]*Math.exp(-0.5*a*a)}
function match(a,b){const x=(a-b)/0.22;return Math.exp(-x*x)}
// sea animals are filter feeders with broad diets; land grazers are picky
const eat=(pl,gr)=>KIND[gr]===4?Math.exp(-(((GC[pl]-GC[gr])/0.45)**2)):match(GC[pl],GC[gr]),hunt=(gr,pr)=>match(GZ[gr],GZ[pr]);
function convert(O,i,from,to){
  O[i]=to;
  for(let d=0;d<4;d++){const j=NB[i*4+d];if(O[j]===from)O[j]=to;for(let e=0;e<4;e++){const k=NB[j*4+e];if(O[k]===from)O[k]=to}}
}
function rgbOf(id){const s=sp[id];return s.rgb||(s.rgb=hsl(s.hue,0.62,0.56))}
function nutrients(){
  // shallow shelves and cold water are rich in nutrients; the open tropical ocean is poor
  const L=set.sea;
  for(let i=0;i<N;i++){
    if(elev[i]>L){NUT[i]=0;continue}
    const dep=L-elev[i],cold=Math.min(1,Math.max(0,(12-T[i])/15));
    NUT[i]=Math.min(1,0.4+0.4*(dep<1200?1:dep<2500?0.4:0)+0.25*cold);
  }
}
function seedLife(again){
  for(let i=0;i<N;i++)LGP[i]=Math.log10(Math.max(20,rain[i]*12000));
  nutrients();
  const L=set.sea,c=[];
  for(let i=0;i<N;i++)if(elev[i]<=L&&L-elev[i]<1200&&T[i]>14&&T[i]<29)c.push(i);
  if(!c.length)for(let i=0;i<N;i++)if(elev[i]<=L&&T[i]>0)c.push(i);
  if(!c.length)return;
  const i=c[(rngE()*c.length)|0],id=newSpecies(0,{t:T[i]-2,tt:9,d:0.5,c:0.2},true,3);
  for(let k=0;k<3;k++){const j=k?c[(rngE()*c.length)|0]:i;if(!mOcc[j])convert(mOcc,j,0,id)} // a few separate seas, so one closing bay can't end it
  for(let j=0;j<N;j++)if(mOcc[j]===id)mPop[j]=0.5;
  census();ev(again?`Life arises again in the sea: ${nm(id)}`:`Life begins in a warm, shallow sea: ${nm(id)}, a drifting plankton`);
}
const pickCell=k=>nOccK[k]?OCCLK[k][(rngE()*nOccK[k])|0]:-1;
function settle(kind,i,id,p){const [O,P]=grids()[kind];convert(O,i,0,id);for(let j=0;j<N;j++)if(O[j]===id)P[j]=p}
// coastal algae grow ashore and become the first land plants
function spawnPlants(){
  const L=set.sea;
  for(let tries=0;tries<300;tries++){
    const i=pickCell(3);if(i<0)return;
    for(let d=0;d<4;d++){
      const j=NB[i*4+d];if(elev[j]<=L||T[j]<0)continue;
      const al=mOcc[i],id=newSpecies(al,{t:T[j],tt:9,p:Math.min(3.2,LGP[j]),pt:0.55,d:0.35,c:GC[al]},true,0);if(!id)return;
      settle(0,j,id,0.5);
      const n=(flags.pln||0)+1;flags.pln=n;flags.pl=time;
      ev(n===1?`Life moves onto land: ${nm(id)}, the first plant, grows from coastal plankton ${nm(al)}`:`Plants colonise the land again: ${nm(id)}`);
      census();return;
    }
  }
}
// the first animals appear in the sea
function spawnSea(){
  const i=pickCell(3);if(i<0)return;
  const pl=mOcc[i],id=newSpecies(0,{t:T[i],tt:8,c:GC[pl],z:0.4,d:0.5},true,4);if(!id)return;
  settle(4,i,id,0.3);
  const n=(flags.swn||0)+1;flags.swn=n;flags.sw=time;
  ev(n===1?`The first animals appear in the sea: ${nm(id)}, grazing on ${nm(pl)}`:`New sea animals appear: ${nm(id)}`);
  census();
}
// sea predators branch off the sea animals they hunt
function spawnSeaHunter(){
  const i=pickCell(4);if(i<0)return;
  const prey=sOcc[i];if(!prey)return;
  const id=newSpecies(prey,{t:T[i],tt:8,z:GZ[prey],d:0.5},true,5);if(!id)return;
  settle(5,i,id,0.3);
  const n=(flags.sprn||0)+1;flags.sprn=n;flags.spr=time;
  ev(n===1?`The first sea predators appear: ${nm(id)}, hunting ${nm(prey)}`:`New sea predators appear: ${nm(id)}`);
  census();
}
// land animals: grazers crawl ashore from the sea; predators branch off grazers
function spawnAnimal(kind){
  const i=pickCell(kind-1);if(i<0)return;
  const food=kind===1?occ[i]:gOcc[i];if(!food)return;
  let par=kind===1?0:food;
  if(kind===1){const j=pickCell(4);if(j>=0&&sOcc[j])par=sOcc[j]}
  const g=kind===1?{t:T[i],tt:8,c:GC[food],z:0.3+rngE()*0.4,d:0.4}:{t:T[i],tt:8,z:GZ[food],d:0.45};
  const id=newSpecies(par,g,true,kind);if(!id)return;
  settle(kind,i,id,0.3);
  const key=kind===1?'g':'c',n2=(flags[key+'n']||0)+1;flags[key+'n']=n2;flags[key]=time;
  if(kind===1)ev(n2>1?`New grazers appear: ${nm(id)}`:par?`Animals crawl ashore: ${nm(id)}, descended from sea animal ${nm(par)}, grazes on ${nm(food)}`:`The first land animals appear: ${nm(id)}, a grazer feeding on ${nm(food)}`);
  else ev(n2===1?`The first predators appear: ${nm(id)}, hunting ${nm(food)}`:`New predators appear: ${nm(id)}`);
  census();
}
// how well species s would do if it moved into cell j
function value(kind,s,j){
  if(kind===0){const g=gOcc[j];return fit(s,j)*(g?1-0.5*eat(s,g)*gPop[j]:1)}
  if(kind===1){const pl=occ[j];return pl?2*eat(pl,s)*pop[j]*clim(s,j):0}
  if(kind===2){const g=gOcc[j];return g?2*hunt(g,s)*gPop[j]*clim(s,j):0}
  if(kind===3){const w=sOcc[j];return fitM(s,j)*(w?1-0.5*eat(s,w)*sPop[j]:1)}
  if(kind===4){const pl=mOcc[j];return pl?2*eat(pl,s)*mPop[j]*clim(s,j):0}
  const w=sOcc[j];return w?2*hunt(w,s)*sPop[j]*clim(s,j):0;
}
const TH=[0.08,0.12,0.1,0.08,0.12,0.1],START=[0.1,0.08,0.06,0.1,0.08,0.06];
function spread(kind){
  const [O,P]=grids()[kind];
  for(let pass=0;pass<2;pass++){
    eOcc.set(O);ePop.set(P);
    for(let i=0;i<N;i++){
      const s=eOcc[i];if(!s||rngE()>GD[s]*3)continue;
      const j=NB[i*4+((rngE()*4)|0)];if(!habitable(kind,j))continue;
      const o=eOcc[j];
      if(!o){if(!O[j]&&value(kind,s,j)>TH[kind]){O[j]=s;P[j]=START[kind]}}
      else if(o!==s&&!civ&&rngE()<0.3&&value(kind,s,j)>value(kind,o,j)*(0.75+0.5*ePop[j])){O[j]=s;P[j]=0.15} // no displacement on the short clock of people
    }
  }
}
// now and then a new variant appears, with traits nudged toward where it arose: its climate, its food
function variants(kind,rate){
  const [O,P]=grids()[kind],Lk=OCCLK[kind],n=nOccK[kind];let tries=n*rate*(set.evo||1);
  while(tries>0&&n&&aliveK[kind]<CAPK[kind]){
    if(tries<1&&rngE()>tries)break;tries--;
    const i=Lk[(rngE()*n)|0],s=O[i];if(!s)continue;
    const g=vary(sp[s].g,1);g.t+=0.35*(T[i]-g.t);
    if(kind===0)g.p+=0.35*(LGP[i]-g.p);
    else if(kind===1&&occ[i])g.c+=0.35*(GC[occ[i]]-g.c);
    else if(kind===2&&gOcc[i])g.z+=0.35*(GZ[gOcc[i]]-g.z);
    else if(kind===4&&mOcc[i])g.c+=0.35*(GC[mOcc[i]]-g.c);
    else if(kind===5&&sOcc[i])g.z+=0.35*(GZ[sOcc[i]]-g.z);
    const c=newSpecies(s,g,rngE()<0.15);
    if(c){convert(O,i,s,c);P[i]=Math.max(P[i],0.3);aliveK[kind]++;alive++}
  }
}
// producers grow toward what their surroundings allow, minus what is eaten;
// consumers grow on matching food, pay upkeep, and lose their share to hunters
function producer(O,P,i,ok,f,EO,EP){
  const s=O[i];if(!s)return;
  if(!ok){O[i]=0;P[i]=0;return}
  const e=EO[i],graze=e?0.35*eat(s,e)*EP[i]:0;
  const p=P[i]+0.3*(f(s,i)-P[i])-graze*P[i];
  if(p<0.04){O[i]=0;P[i]=0}else P[i]=p;
}
function consumer(O,P,i,ok,food,hunted){
  const s=O[i];if(!s)return;
  if(!ok){O[i]=0;P[i]=0;return}
  const G=P[i],v=G+G*(1.3*food*clim(s,i)*(1-G)-0.12-0.08*GZ[s]-hunted);
  if(v<0.02){O[i]=0;P[i]=0}else P[i]=v>1?1:v;
}
// hunters grow on prey of the body size they are built for
function hunter(O,P,i,ok,PO,PP){
  const c=O[i];if(!c)return;
  if(!ok){O[i]=0;P[i]=0;return}
  const C=P[i],gr=PO[i],food=gr?hunt(gr,c)*PP[i]:0;
  const v=C+C*(1.1*food*clim(c,i)*(1-C)-0.12);
  if(v<0.02){O[i]=0;P[i]=0}else P[i]=v>1?1:v;
}
function ecology(){
  const L=set.sea;
  for(let i=0;i<N;i++)LGP[i]=Math.log10(Math.max(20,rain[i]*12000));
  nutrients();
  for(let i=0;i<N;i++){
    const land=elev[i]>L;
    producer(occ,pop,i,land,fit,gOcc,gPop);
    const g=gOcc[i],c=cOcc[i];
    if(g)consumer(gOcc,gPop,i,land,occ[i]?eat(occ[i],g)*pop[i]:0,c?0.8*hunt(g,c)*cPop[i]:0);
    hunter(cOcc,cPop,i,land,gOcc,gPop);
    producer(mOcc,mPop,i,!land&&T[i]>=-5,fitM,sOcc,sPop);
    const w=sOcc[i],q=pOcc[i];
    if(w)consumer(sOcc,sPop,i,!land,mOcc[i]?eat(mOcc[i],w)*mPop[i]:0,q?0.8*hunt(w,q)*pPop[i]:0);
    hunter(pOcc,pPop,i,!land,sOcc,sPop);
  }
  for(let k=0;k<6;k++)spread(k);
  if(!civ){variants(0,0.0003);variants(1,0.00015);variants(2,0.0002);variants(3,0.000025);variants(4,0.00003);variants(5,0.00004);if(rngE()<0.3)raft()}
  census();
  if(civ)return; // in the age of people, new variants are too slow to matter
  if(!flags.sw&&nOccK[3]>1500&&time>=25)spawnSea();
  else if(flags.sw&&!flags.spr&&nOccK[4]>800&&time-flags.sw>=30)spawnSeaHunter();
  if(!flags.pl&&nOccK[3]>1200&&time>=15)spawnPlants();
  else if(flags.pl&&!flags.g&&nOccK[0]>600&&time-flags.pl>=20)spawnAnimal(1);
  else if(flags.g&&!flags.c&&nOccK[1]>300&&time-flags.g>=40)spawnAnimal(2);
}
function raft(){
  const L=set.sea,i=(rngE()*N)|0,s=occ[i];if(!s||aliveK[0]>=CAPK[0])return;
  const d=(rngE()*4)|0,len=3+((rngE()*16)|0);let j=i,wet=false,landed=false;
  for(let k=0;k<len;k++){j=NB[j*4+d];if(elev[j]<=L)wet=true;else if(wet){landed=true;break}}
  if(!landed||occ[j]===s)return;
  const fj=fit(s,j),fo=occ[j]?fit(occ[j],j)*pop[j]:0;
  if(fj>0.15&&fj>fo){
    const c=newSpecies(s,vary(sp[s].g,0.6),rngE()<0.3);if(!c)return;
    occ[j]=c;pop[j]=0.3;
    if(!flags.raft){flags.raft=1;ev(`${nm(c)} rafts across the sea and settles new land`)}
  }
}
function census(){
  SCNT.fill(0,0,sp.length);
  const G=grids();
  for(let k=0;k<6;k++){const O=G[k][0],Lk=OCCLK[k];let n=0;for(let i=0;i<N;i++)if(O[i]){SCNT[O[i]]++;Lk[n++]=i}nOccK[k]=n}
  alive=0;aliveK=[0,0,0,0,0,0];
  for(let id=1;id<sp.length;id++){
    const s=sp[id];if(s.died!==null)continue;
    if(SCNT[id]===0){
      s.died=time;deaths.push(time);
      if(civ){
        s.cdy=civ.year;civ.extinct++;
        if(civ.extinct===1)ev(`${nm(id)}, a ${KN[s.kind]}, is the first species lost in the age of people`,['hunting, farming and the changes people bring']);
        else if([10,25,50,100].includes(civ.extinct))ev(`${civ.extinct} species lost since people appeared`);
      }
    }else{alive++;aliveK[s.kind]++}
  }
}
// populations cut off from the rest of their species become new species
function vicariance(kind){
  const O=grids()[kind][0];
  CLAB.fill(0);const cs=[0],csz=[0];let lab=0;
  for(let i=0;i<N;i++){
    const s=O[i];if(!s||CLAB[i])continue;
    lab++;let qh=0,qt=0;Q[qt++]=i;CLAB[i]=lab;
    while(qh<qt){const j=Q[qh++];for(let d=0;d<4;d++){const n=NB[j*4+d];if(!CLAB[n]&&O[n]===s){CLAB[n]=lab;Q[qt++]=n}}}
    cs.push(s);csz.push(qt);
  }
  const big=new Map();
  for(let c=1;c<=lab;c++){const b=big.get(cs[c]);if(b===undefined||csz[c]>csz[b])big.set(cs[c],c)}
  const to=new Int32Array(lab+1);let made=0;
  for(let c=1;c<=lab;c++){
    if(csz[c]<15||big.get(cs[c])===c||aliveK[kind]+made>=CAPK[kind])continue;
    const id=newSpecies(cs[c],vary(sp[cs[c]].g,0.5),rngE()<0.12);if(id){to[c]=id;made++}
  }
  if(made){for(let i=0;i<N;i++){const t=to[CLAB[i]];if(t)O[i]=t}census()}
}
