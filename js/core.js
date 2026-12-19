// Living planet: grid, climate tables, world state, random numbers and noise
const $=id=>document.getElementById(id);
const W=256,H=128,N=W*H,PI=Math.PI,TAU=2*PI,CELL=TAU/W,MAXP=24;

/* ---------- grid ---------- */
const PX=new Float32Array(N),PY=new Float32Array(N),PZ=new Float32Array(N);
const LATR=new Float32Array(H),COSL=new Float32Array(H);
let AR=0;
for(let y=0;y<H;y++){
  const la=(0.5-(y+0.5)/H)*PI;LATR[y]=la;COSL[y]=Math.cos(la);AR+=COSL[y]*W;
  for(let x=0;x<W;x++){const lo=(x+0.5)/W*TAU-PI,i=y*W+x;PX[i]=COSL[y]*Math.cos(lo);PY[i]=Math.sin(la);PZ[i]=COSL[y]*Math.sin(lo);}
}
const NB=new Int32Array(N*4); // E, W, N, S
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,o=i*4;
  NB[o]=y*W+(x+1)%W;NB[o+1]=y*W+(x+W-1)%W;
  NB[o+2]=y>0?(y-1)*W+x:y*W+(x+W/2)%W;
  NB[o+3]=y<H-1?(y+1)*W+x:y*W+(x+W/2)%W;
}
function cellOf(x,y,z){
  const la=Math.asin(y>1?1:y<-1?-1:y),lo=Math.atan2(z,x);
  let yi=Math.floor((0.5-la/PI)*H);if(yi<0)yi=0;else if(yi>=H)yi=H-1;
  let xi=Math.floor((lo+PI)/TAU*W);if(xi>=W)xi-=W;else if(xi<0)xi+=W;
  return yi*W+xi;
}

/* ---------- climate tables per latitude row ---------- */
const Y0=new Int32Array(H),Y1=new Int32Array(H),BX=new Int32Array(H),TY=new Float32Array(H),TX=new Float32Array(H);
const RFC=new Float32Array(N),CAP=new Float32Array(N),EVO=new Float32Array(N);
const BASE=new Float32Array(H),CONT=new Float32Array(H),UXC=new Float32Array(H),VYC=new Float32Array(H),RF=new Float32Array(H);
for(let y=0;y<H;y++){
  const la=LATR[y],d=la*180/PI,a=Math.abs(d),s=d>=0?1:-1,s2=Math.sin(la)**2;
  BASE[y]=30-42*s2;CONT[y]=-10*s2;
  const u=a<28?-0.7:a<60?0.9:-0.5;
  UXC[y]=Math.max(-3,Math.min(3,u/Math.max(COSL[y],0.25)));
  VYC[y]=a<28?-s*0.35:a<60?s*0.3:-s*0.25;
  let fy=y+VYC[y];fy=fy<0?0:fy>H-1?H-1:fy;Y0[y]=Math.floor(fy);TY[y]=fy-Y0[y];Y1[y]=Y0[y]<H-1?Y0[y]+1:Y0[y];
  const sh=-UXC[y];BX[y]=Math.floor(sh);TX[y]=sh-BX[y];
  RF[y]=Math.max(0.006,0.06+0.12*Math.exp(-((d/7)**2))-0.054*Math.exp(-(((a-25)/7)**2))+0.03*Math.exp(-(((a-55)/8)**2)));
}

/* ---------- state ---------- */
let elev=new Float32Array(N),nElev=new Float32Array(N),plate=new Uint8Array(N),nPlate=new Uint8Array(N);
let cc=new Uint8Array(N),nCc=new Uint8Array(N),age=new Float32Array(N),nAge=new Float32Array(N);
let M=new Float32Array(N),M2=new Float32Array(N);
const TN=new Float32Array(N),TMP=new Float32Array(N),T=new Float32Array(N),T0=new Float32Array(N),rain=new Float32Array(N);
const BIO=new Uint8Array(N),COLL=new Uint8ClampedArray(N*3),COLW=new Uint8ClampedArray(N*3),CLD=new Float32Array(N),LANDF=new Float32Array(N),COAST=new Uint8Array(N),LAB=new Int32Array(N),Q=new Int32Array(N);
let grow=0,plates=[],PRGB=[],hotspots=[],time=0,seed=0,fb=0,iceFrac=0,nextSplit=200;
let flags={},events=[],hist=[],spark=[],st={},dirty=true,lastCell=-1,wname='';
// tick counts every step taken; actions are the player's changes, stamped with the tick they happened after
let tick=0,actions=[],replaying=false,quiet=false,replayable=true,startSet={};
const SIMSET=['sun','sea','tect','evo','story']; // settings that shape the world, as opposed to how you view it
const set={sun:0,sea:0,tect:1,rate:15,layer:'terrain',troph:0,tree:'species',tool:'look',clouds:true,story:'balanced',evo:1,view:'globe',spin:!matchMedia('(prefers-reduced-motion: reduce)').matches,play:true};
let yaw=0.6,pitch=0.35;

/* ---------- random + noise ---------- */
// a small seeded generator whose state can be read and restored, so a saved moment replays exactly
function mulberry(a){const f=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.get=()=>a|0;f.set=v=>{a=v|0};return f}
let nseed=0;
// separate random streams, one per system, so changing one event doesn't reshuffle everything else
let rngT=mulberry(1),rngE=mulberry(2),rngP=mulberry(3),rngN=mulberry(4);
const STREAM_SALT=[0x7a3d1,0x51e2b,0x2c9f7,0x6b843];
function seedStreams(base){rngT=mulberry(base^STREAM_SALT[0]);rngE=mulberry(base^STREAM_SALT[1]);rngP=mulberry(base^STREAM_SALT[2]);rngN=mulberry(base^STREAM_SALT[3])}
const streamState=()=>[rngT.get(),rngE.get(),rngP.get(),rngN.get()];
function setStreams(a){rngT.set(a[0]);rngE.set(a[1]);rngP.set(a[2]);rngN.set(a[3])}
// a private stream for one event, from the world's seed, the step and the kind of event:
// removing that event leaves every other draw in history untouched
function fx(tag){let h=(seed^Math.imul(tick+1,2654435761))>>>0;for(let k=0;k<tag.length;k++)h=Math.imul(h^tag.charCodeAt(k),16777619);return mulberry(h)}
function hsh(i,j,k){let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(k,1274126177)^nseed;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296}
function lerp(a,b,t){return a+(b-a)*t}
function vnoise(x,y,z){
  const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi;
  const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf);
  return lerp(lerp(lerp(hsh(xi,yi,zi),hsh(xi+1,yi,zi),u),lerp(hsh(xi,yi+1,zi),hsh(xi+1,yi+1,zi),u),v),
              lerp(lerp(hsh(xi,yi,zi+1),hsh(xi+1,yi,zi+1),u),lerp(hsh(xi,yi+1,zi+1),hsh(xi+1,yi+1,zi+1),u),v),w);
}
function fbm(x,y,z,o){let s=0,a=0.5,f=1,n=0;for(let i=0;i<o;i++){s+=a*vnoise(x*f+i*17.3,y*f-i*9.1,z*f);n+=a;a*=0.5;f*=2.03}return s/n}
function randUnit(){const z=rngT()*2-1,t=rngT()*TAU,r=Math.sqrt(1-z*z);return[r*Math.cos(t),z,r*Math.sin(t)]}
function norm(v){const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
const depth=a=>-2300-3200*(1-Math.exp(-a/50));
const SY=['va','ro','th','el','ka','mi','su','dor','an','ix','ol','ne','ri','tal','um','ze','qua','lis','or','en'];
function nameOf(s){const r=mulberry(s^0x9e3779b9);let n='';const k=2+Math.floor(r()*2);for(let i=0;i<k;i++)n+=SY[Math.floor(r()*SY.length)];return n[0].toUpperCase()+n.slice(1)}
function hsl(h,s,l){const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))))};return[f(0),f(8),f(4)]}
function platesRGB(){PRGB=plates.map(p=>p?hsl(p.hue,0.5,0.58):[0,0,0])}
function mkPlate(axis,spd){const a=norm(axis||randUnit());return{ax:a[0],ay:a[1],az:a[2],spd:spd??0.15+rngT()*0.45,acc:rngT(),alive:true,hue:rngT()*360}}
