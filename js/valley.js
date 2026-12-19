// Living planet: the 3D valley view
/* ---------- valley view ---------- */
// A 3D close-up about 250 km across. Its broad shape is the simulation's own height field;
// ridges, valleys and rivers inside each 156 km cell are filled in by noise and simulated rain erosion,
// then painted from the simulated climate, plants and people.
const vwrap=$('vwrap'),vcv=$('valley'),EX=3,VSPAN=1.6;
let gl=null,VG=null,vcam={yaw:0.7,pitch:0.5,dist:200,ty:0},vdrag=null,vback=null,vdirty=false;
function glInit(){
  if(gl)return true;
  gl=vcv.getContext('webgl',{antialias:true});
  if(!gl)return false;
  const ext=gl.getExtension('OES_element_index_uint');
  const vs='attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 m;uniform vec3 eye;varying vec3 vc;varying vec3 vn;varying float vd;'+
    'void main(){vc=c;vn=n;vd=distance(p,eye);gl_Position=m*vec4(p,1.0);}';
  const fs='precision mediump float;varying vec3 vc;varying vec3 vn;varying float vd;uniform vec3 sun;uniform vec3 sky;uniform float fogd;uniform float alpha;'+
    'void main(){float l=0.36+0.74*max(dot(normalize(vn),sun),0.0);vec3 col=vc*l;float f=1.0-exp(-(vd*vd)/(fogd*fogd));gl_FragColor=vec4(mix(col,sky,clamp(f,0.0,0.92)),alpha);}';
  const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr);
  const U=k=>gl.getUniformLocation(pr,k);
  VG={ext,loc:{p:gl.getAttribLocation(pr,'p'),n:gl.getAttribLocation(pr,'n'),c:gl.getAttribLocation(pr,'c'),m:U('m'),eye:U('eye'),sun:U('sun'),sky:U('sky'),fogd:U('fogd'),alpha:U('alpha')},meshes:[]};
  gl.enable(gl.DEPTH_TEST);
  return true;
}
function upload(pos,nor,col,idx){
  const mk=a=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);return b};
  const m={p:mk(pos),n:mk(nor),c:mk(col),count:idx?idx.length:pos.length/3,idx:null,big:false};
  if(idx){m.idx=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);m.big=idx instanceof Uint32Array}
  return m;
}
function freeMeshes(){for(const m of VG.meshes)for(const b of[m.p,m.n,m.c,m.idx])if(b)gl.deleteBuffer(b);VG.meshes=[]}
function drawMesh(m,alpha){
  const L=VG.loc;
  for(const k of['p','n','c']){gl.bindBuffer(gl.ARRAY_BUFFER,m[k]);gl.enableVertexAttribArray(L[k]);gl.vertexAttribPointer(L[k],3,gl.FLOAT,false,0,0)}
  gl.uniform1f(L.alpha,alpha);
  if(m.idx){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.idx);gl.drawElements(gl.TRIANGLES,m.count,m.big?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0)}
  else gl.drawArrays(gl.TRIANGLES,0,m.count);
}
// small matrix kit (column-major, as WebGL expects)
function persp(f,a,n,fa){const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]}
function lookAt(e,c){
  const z=norm([e[0]-c[0],e[1]-c[1],e[2]-c[2]]),x=norm(cross([0,1,0],z)),y=cross(z,x);
  return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1];
}
function mul4(a,b){const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o}

// sampling the coarse simulation at fractional cell coordinates (cell centres at +0.5; x wraps)
function cellAt(x,y){y=y<0?0:y>H-1?H-1:y;x=((x%W)+W)%W;return y*W+x}
function bil(A,u,v){
  const fx=u-0.5,fy=Math.max(0,Math.min(H-1.001,v-0.5)),x0=Math.floor(fx),y0=Math.floor(fy),tx=fx-x0,ty=fy-y0;
  return(A[cellAt(x0,y0)]*(1-tx)+A[cellAt(x0+1,y0)]*tx)*(1-ty)+(A[cellAt(x0,y0+1)]*(1-tx)+A[cellAt(x0+1,y0+1)]*tx)*ty;
}
function cubic(p0,p1,p2,p3,t){return p1+0.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0)))}
function bicubicElev(u,v){
  const fx=u-0.5,fy=v-0.5,x0=Math.floor(fx),y0=Math.floor(fy),tx=fx-x0,ty=fy-y0,r=[];
  for(let j=-1;j<3;j++)r.push(cubic(elev[cellAt(x0-1,y0+j)],elev[cellAt(x0,y0+j)],elev[cellAt(x0+1,y0+j)],elev[cellAt(x0+2,y0+j)],tx));
  return cubic(r[0],r[1],r[2],r[3],ty);
}
// rain erosion: droplets run downhill, pick up soil where they speed up and drop it where they slow
function erode(Hg,n,drops,sea,r){
  const FL=new Float32Array(n*n);
  const add=(k,fx,fy,a)=>{Hg[k]+=a*(1-fx)*(1-fy);Hg[k+1]+=a*fx*(1-fy);Hg[k+n]+=a*(1-fx)*fy;Hg[k+n+1]+=a*fx*fy};
  for(let d=0;d<drops;d++){
    let x=1+r()*(n-3),y=1+r()*(n-3),dx=0,dy=0,spd=1,w=1,sed=0;
    for(let s=0;s<50;s++){
      const ix=x|0,iy=y|0,fx=x-ix,fy=y-iy,k=iy*n+ix;
      const h00=Hg[k],h10=Hg[k+1],h01=Hg[k+n],h11=Hg[k+n+1];
      const h=h00*(1-fx)*(1-fy)+h10*fx*(1-fy)+h01*(1-fx)*fy+h11*fx*fy;
      if(h<sea){add(k,fx,fy,sed);break}
      const gx=(h10-h00)*(1-fy)+(h11-h01)*fy,gy=(h01-h00)*(1-fx)+(h11-h10)*fx;
      dx=dx*0.3-gx*0.7;dy=dy*0.3-gy*0.7;const len=Math.hypot(dx,dy);if(len<1e-7)break;
      dx/=len;dy/=len;const nx=x+dx,ny=y+dy;
      if(nx<1||ny<1||nx>=n-2||ny>=n-2)break;
      const jx=nx|0,jy=ny|0,gx2=nx-jx,gy2=ny-jy,q=jy*n+jx;
      const nh=Hg[q]*(1-gx2)*(1-gy2)+Hg[q+1]*gx2*(1-gy2)+Hg[q+n]*(1-gx2)*gy2+Hg[q+n+1]*gx2*gy2,dh=nh-h;
      const cap=Math.max(-dh*spd*w*4,0.001);
      if(sed>cap||dh>0){const dep=dh>0?Math.min(dh,sed):(sed-cap)*0.25;sed-=dep;add(k,fx,fy,dep)}
      else{const er=Math.min((cap-sed)*0.15,-dh);add(k,fx,fy,-er);sed+=er}
      spd=Math.sqrt(Math.max(0.01,spd*spd-dh*4));w*=0.98;FL[k]+=w;
      x=nx;y=ny;
    }
  }
  return FL;
}
// a few shapes to place on the land
function pushTri(P,Nr,C,a,b,c,col){
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],nn=norm(cross(u,v));
  for(const p of[a,b,c]){P.push(p[0],p[1],p[2]);Nr.push(nn[0],nn[1],nn[2]);C.push(col[0],col[1],col[2])}
}
function pushTree(P,Nr,C,x,y,z,s,col){
  const top=[x,y+s*2.4,z],r=s*0.7,base=[[x-r,y,z-r],[x+r,y,z-r],[x+r,y,z+r],[x-r,y,z+r]];
  for(let k=0;k<4;k++)pushTri(P,Nr,C,base[k],top,base[(k+1)%4],col);
}
function pushBox(P,Nr,C,x,y,z,w,h,d,wall,roof){
  const a=[x-w,y,z-d],b=[x+w,y,z-d],c=[x+w,y,z+d],e=[x-w,y,z+d],a2=[x-w,y+h,z-d],b2=[x+w,y+h,z-d],c2=[x+w,y+h,z+d],e2=[x-w,y+h,z+d];
  pushTri(P,Nr,C,a2,e2,c2,roof);pushTri(P,Nr,C,a2,c2,b2,roof);
  for(const [p,q,p2,q2] of[[a,b,a2,b2],[b,c,b2,c2],[c,e,c2,e2],[e,a,e2,a2]]){pushTri(P,Nr,C,p,p2,q2,wall);pushTri(P,Nr,C,p,q2,q,wall)}
}
const FOREST=new Set([4,7,8,11,12]);
function buildValley(ci){
  const n=VG.ext?161:101,L=set.sea,cx=(ci%W)+0.5,cy=((ci/W)|0)+0.5,km=VSPAN*156,step=km/(n-1);
  const r=mulberry((ci*7919)^seed^(time*131));
  for(let i=0;i<N;i++)LGP[i]=Math.log10(Math.max(20,rain[i]*12000));
  const Hm=new Float32Array(n*n),base=new Float32Array(n*n),U=new Float32Array(n*n),V=new Float32Array(n*n);
  for(let b=0;b<n;b++)for(let a=0;a<n;a++){
    const k=b*n+a,u=cx+(a/(n-1)-0.5)*VSPAN,v=Math.max(0.6,Math.min(H-0.6,cy+(b/(n-1)-0.5)*VSPAN));
    U[k]=u;V[k]=v;
    const h0=bicubicElev(u,v);base[k]=h0;
    // ridged noise for relief, stronger where the land is high
    const X=u*156/34,Y=v*156/34;let rid=0,amp=0.5,f=1;
    for(let o=0;o<5;o++){const q=1-Math.abs(vnoise(X*f,Y*f,7.7+o*3.1)*2-1);rid+=amp*q*q;amp*=0.5;f*=2.1}
    const land=h0>L-150,reliefAmp=land?160+0.5*Math.max(0,h0-L):90;
    Hm[k]=h0+reliefAmp*(rid-0.3)*2.4;
  }
  // erode in grid units (height in cell widths) so slopes behave
  const sc=1/(step*1000),Hg=new Float32Array(n*n);for(let k=0;k<n*n;k++)Hg[k]=Hm[k]*sc;
  const FL=erode(Hg,n,n*n*1.2|0,L*sc,r);
  for(let k=0;k<n*n;k++)Hm[k]=Hg[k]/sc;
  // rivers: each point drains to its lowest neighbour; channels form where enough upstream land collects
  const ord=new Uint32Array(n*n);for(let k=0;k<n*n;k++)ord[k]=k;
  ord.sort((x,y)=>Hm[y]-Hm[x]);
  const ACC=new Float32Array(n*n).fill(1);
  for(const k of ord){
    if(Hm[k]<=L)continue;
    const a=k%n,b=(k/n)|0;let lo=-1,lh=Hm[k];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const x=a+dx,y=b+dy;if((!dx&&!dy)||x<0||y<0||x>=n||y>=n)continue;
      const j=y*n+x,hj=Hm[j]+(dx&&dy?0.4:0)*(Hm[k]-Hm[j]);if(Hm[j]<lh){lh=Hm[j];lo=j}
    }
    if(lo>=0)ACC[lo]+=ACC[k];
  }
  for(let k=0;k<n*n;k++)FL[k]=ACC[k];
  const riverT=n*n*0.0045;let lf=[];for(let k=0;k<n*n;k++)if(Hm[k]>L&&FL[k]>riverT)lf.push(k);
  // terrain mesh
  const pos=new Float32Array(n*n*3),nor=new Float32Array(n*n*3),col=new Float32Array(n*n*3);
  const yOf=k=>(Hm[k]-L)/1000*EX;
  const near=k=>cellAt(Math.floor(U[k]),Math.floor(V[k]));
  const fieldCol=[[0.78,0.7,0.36],[0.5,0.62,0.3],[0.66,0.58,0.32]];
  for(let b=0;b<n;b++)for(let a=0;a<n;a++){
    const k=b*n+a,x=(a/(n-1)-0.5)*km,z=(b/(n-1)-0.5)*km;
    let y=yOf(k);const river=Hm[k]>L&&FL[k]>riverT;
    if(river)y-=Math.min(0.12,0.02*Math.log2(FL[k]/riverT+1))*EX;
    pos[k*3]=x;pos[k*3+1]=y;pos[k*3+2]=z;
    const al=a>0?k-1:k,ar=a<n-1?k+1:k,bu=b>0?k-n:k,bd=b<n-1?k+n:k;
    const sx=(yOf(ar)-yOf(al))/((ar-al)*step),sz=(yOf(bd)-yOf(bu))/((bd-bu)/n*step);
    const nn=norm([-sx,1,-sz]);nor[k*3]=nn[0];nor[k*3+1]=nn[1];nor[k*3+2]=nn[2];
    const slope=Math.hypot(sx,sz)/EX;
    let c;
    if(Hm[k]<=L){const d=Math.min(1,(L-Hm[k])/2500);c=[0.42-0.25*d,0.5-0.25*d,0.48-0.15*d]}
    else{
      // land colour from the nearby biomes, thinned where plants are sparse
      const u=U[k],v=V[k],x0=Math.floor(u-0.5),y0=Math.floor(v-0.5),tx=u-0.5-x0,ty=v-0.5-y0;c=[0,0,0];
      for(const [dx,dy,wt] of[[0,0,(1-tx)*(1-ty)],[1,0,tx*(1-ty)],[0,1,(1-tx)*ty],[1,1,tx*ty]]){
        const i=cellAt(x0+dx,y0+dy),bb=BIO[i],q=bb===0||bb===2?[210,198,150]:BC[bb];
        c[0]+=q[0]/255*wt;c[1]+=q[1]/255*wt;c[2]+=q[2]/255*wt;
      }
      const pl=Math.min(1,bil(pop,u,v)*1.6),bare=[0.68,0.6,0.47];
      for(let j=0;j<3;j++)c[j]=c[j]*(0.55+0.45*pl)+bare[j]*(1-pl)*0.45;
      const i=near(k),tv=bil(T,u,v)-0.0065*(Hm[k]-base[k]);
      // fields where farming people live
      if(civ&&CUL[i]&&cults[CUL[i]].lvl>=1&&slope<0.25){
        const ff=Math.min(0.8,HP[i]/(capacity(i,cults[CUL[i]].lvl)+1)*1.4)*FQ[i];
        const hsh2=((Math.floor(a/3)*73856093)^(Math.floor(b/3)*19349663)^seed)>>>0;
        if((hsh2%1000)/1000<ff)c=fieldCol[hsh2%3].slice();
      }
      if(Hm[k]-L<25&&tv>0)c=[0.84,0.79,0.6];
      if(slope>0.35){const f2=Math.min(1,(slope-0.35)*2.5);for(let j=0;j<3;j++)c[j]=c[j]*(1-f2)+[0.5,0.47,0.43][j]*f2}
      if(tv<-5){const f2=Math.min(1,(-5-tv)/3);for(let j=0;j<3;j++)c[j]=c[j]*(1-f2)+0.95*f2}
      if(river)c=[0.25,0.45,0.62];
      const jit=0.94+0.12*vnoise(a*0.7,b*0.7,3.3);for(let j=0;j<3;j++)c[j]*=jit;
    }
    col[k*3]=c[0];col[k*3+1]=c[1];col[k*3+2]=c[2];
  }
  const idx=n*n>65535?new Uint32Array((n-1)*(n-1)*6):new Uint16Array((n-1)*(n-1)*6);let q=0;
  for(let b=0;b<n-1;b++)for(let a=0;a<n-1;a++){const k=b*n+a;idx[q++]=k;idx[q++]=k+n;idx[q++]=k+1;idx[q++]=k+1;idx[q++]=k+n;idx[q++]=k+n+1}
  // forests, houses and towers
  const P=[],Nr=[],C=[];
  const treeCol=b=>b===4?[0.16,0.3,0.22]:b===12||b===11?[0.14,0.42,0.16]:[0.2,0.38,0.18];
  let trees=0;
  for(let t=0;t<14000&&trees<5000;t++){
    const a=1+((r()*(n-2))|0),b=1+((r()*(n-2))|0),k=b*n+a,i=near(k);
    if(Hm[k]<=L+20||FL[k]>riverT*0.5||!FOREST.has(BIO[i]))continue;
    if(col[k*3]>0.6&&col[k*3+1]>0.55)continue; // fields, sand, snow
    if(r()>Math.min(1,pop[i]*1.3))continue;
    const s=0.45+r()*0.35,c=treeCol(BIO[i]).map(x=>x*(0.85+r()*0.3));
    pushTree(P,Nr,C,pos[k*3]+(r()-0.5)*step,pos[k*3+1]-0.05,pos[k*3+2]+(r()-0.5)*step,s,c);trees++;
  }
  let houses=0,people=0,cityNames=[];
  if(civ){
    const seen=new Set();
    for(let k=0;k<n*n;k+=7){const i=near(k);if(!seen.has(i)&&CUL[i]){seen.add(i);people+=HP[i];if(CITY.has(i)&&HP[i]>=50)cityNames.push([HP[i],CITY.get(i)])}}
    for(let t=0;t<30000&&houses<3500;t++){
      const a=2+((r()*(n-4))|0),b=2+((r()*(n-4))|0),k=b*n+a,i=near(k);
      if(!CUL[i]||Hm[k]<=L+10)continue;
      const cu=cults[CUL[i]],slope=Math.hypot(pos[(k+1)*3+1]-pos[(k-1)*3+1],pos[(k+n)*3+1]-pos[(k-n)*3+1])/(2*step*EX);
      if(slope>0.2)continue;
      // houses gather into villages, near rivers and in crowded cells; towers stand at the heart of a city
      const ux=U[k]-Math.floor(U[k])-0.5,vy=V[k]-Math.floor(V[k])-0.5,core=Math.hypot(ux,vy);
      const isCity=HP[i]>=50&&core<0.1+0.08*Math.log10(HP[i]/50+1);
      const village=vnoise(a*0.16,b*0.16,9.1)>0.58;
      const pr=isCity?1:Math.min(1,HP[i]/300)*(village?2.2:0.12)*(FL[k]>riverT*0.3?1.8:1);
      if(r()>pr*0.5+0.002)continue;
      const city=isCity&&r()<0.85,ind=cu.lvl>=8;
      const h=city?(ind?1.2+r()*3.2:0.6+r()*1.0):0.3,w=city?0.35:0.28;
      const tower=city&&ind,wall=tower?[0.74,0.73,0.7]:city?[0.8,0.74,0.62]:[0.86,0.8,0.66],roof=tower?[0.4,0.42,0.44]:[0.64,0.3,0.2];
      pushBox(P,Nr,C,pos[k*3]+(r()-0.5)*step*0.8,pos[k*3+1]-0.02,pos[k*3+2]+(r()-0.5)*step*0.8,w,h,w,wall,roof);houses++;
    }
  }
  // broken stones where a city once stood
  for(let t=0,n2=0;t<6000&&n2<260;t++){
    const a=2+((r()*(n-4))|0),b=2+((r()*(n-4))|0),k=b*n+a,i=near(k);
    if(!RU[i]||Hm[k]<=L)continue;n2++;
    pushBox(P,Nr,C,pos[k*3]+(r()-0.5)*step,pos[k*3+1]-0.02,pos[k*3+2]+(r()-0.5)*step,0.18+r()*0.15,0.08+r()*0.5,0.18+r()*0.15,[0.62,0.6,0.56],[0.5,0.48,0.45]);
  }
  // the sea, as a sheet of water at sea level
  const hw=km*1.6,wp=new Float32Array([-hw,0,-hw,-hw,0,hw,hw,0,-hw,hw,0,-hw,-hw,0,hw,hw,0,hw]);
  freeMeshes();
  VG.meshes.push(upload(pos,nor,col,idx));
  if(P.length)VG.meshes.push(upload(new Float32Array(P),new Float32Array(Nr),new Float32Array(C)));
  VG.water=upload(wp,new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0]),new Float32Array(Array(6).fill([0.18,0.4,0.6]).flat()));
  VG.meshes.push(VG.water);
  const mid=((n/2)|0)*n+((n/2)|0);vcam.ty=Math.max(0,yOf(mid));
  return{trees,houses,people,cityNames:cityNames.sort((a,b)=>b[0]-a[0]).map(x=>x[1]),rivers:lf.length};
}
function drawValley(){
  if(!gl||!VG.meshes.length)return;
  const dpr=Math.min(2,devicePixelRatio||1),w=vcv.clientWidth,h=vcv.clientHeight;if(!w)return;
  if(vcv.width!==Math.round(w*dpr)){vcv.width=Math.round(w*dpr);vcv.height=Math.round(h*dpr)}
  gl.viewport(0,0,vcv.width,vcv.height);
  const sky=[0.62,0.77,0.9];
  gl.clearColor(sky[0],sky[1],sky[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const cp=Math.cos(vcam.pitch),e=[vcam.dist*cp*Math.sin(vcam.yaw),vcam.ty+vcam.dist*Math.sin(vcam.pitch),vcam.dist*cp*Math.cos(vcam.yaw)];
  const m=mul4(persp(0.85,w/h,0.5,1500),lookAt(e,[0,vcam.ty,0]));
  const L=VG.loc;
  gl.uniformMatrix4fv(L.m,false,m);gl.uniform3fv(L.eye,e);gl.uniform3fv(L.sun,norm([-0.5,0.75,0.35]));gl.uniform3fv(L.sky,sky);gl.uniform1f(L.fogd,330);
  for(const mesh of VG.meshes)if(mesh!==VG.water)drawMesh(mesh,1);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  drawMesh(VG.water,0.8);
  gl.depthMask(true);gl.disable(gl.BLEND);
}
function valleyText(ci,info){
  const L=set.sea,e=elev[ci],y=(ci/W)|0,x=ci%W,la=LATR[y]*180/PI,lo=(x+0.5)/W*360-180;
  const pos=`${Math.abs(la).toFixed(0)}°${la>=0?'N':'S'} ${Math.abs(lo).toFixed(0)}°${lo>=0?'E':'W'}`;
  const city=info.cityNames[0];
  $('vtitle').textContent=city?`Near the city of ${city}`:e>L?`A ${BN[BIO[ci]].toLowerCase()} valley at ${pos}`:`A stretch of coast and sea at ${pos}`;
  const bits=[`${BN[BIO[ci]]}, ${e>L?`${fmt(e-L)} m up`:`${fmt(L-e)} m deep`}, ${T[ci].toFixed(0)} °C, ${fmt(rain[ci]*12000)} mm of rain a year`];
  const life=[[occ[ci],'plants of'],[gOcc[ci],'grazed by'],[cOcc[ci],'hunted by']].filter(z=>z[0]).map(z=>`${z[1]} ${nm(z[0])}`);
  if(life.length)bits.push(life.join(', '));
  if(info.rivers)bits.push(`${info.rivers>600?'many rivers':'rivers'} carved by rain`);
  if(RU[ci]&&ruins[RU[ci]])bits.push(`the ruins of ${ruins[RU[ci]].name}, a city of the ${ruins[RU[ci]].people}`);
  if(civ&&info.people>0){
    const c=CUL[ci]||0;
    bits.push(`about ${fmtPop(info.people)} people${c?` of ${cname(c)}, who know ${LV[cults[c].lvl]}`:''}${info.cityNames.length>1?`; cities: ${info.cityNames.slice(0,4).join(', ')}`:''}`);
  }
  $('vinfo').textContent=bits.join(' · ')+'.';
}
function openValley(ci){
  if(!glInit()){$('vinfo').textContent='This browser cannot draw 3D, so the valley view is unavailable.';return}
  valleyOn=true;vback={play:set.play};set.play=false;syncCtl();
  vwrap.hidden=false;$('wrap').hidden=true;$('zbar').hidden=true;$('vpanel').hidden=false;$('insp').hidden=true;$('scale').hidden=true;
  vcam={yaw:0.7,pitch:0.5,dist:210,ty:0};
  const info=buildValley(ci);valleyText(ci,info);vdirty=true;
}
function closeValley(){
  valleyOn=false;vwrap.hidden=true;$('wrap').hidden=false;$('zbar').hidden=false;$('vpanel').hidden=true;$('insp').hidden=false;$('scale').hidden=false;
  if(vback){set.play=vback.play;vback=null}
  if(gl)freeMeshes();
  syncCtl();resize();dirty=true;
}
function visitTarget(){
  if(lastCell>=0)return lastCell;
  if(set.view==='map')return((H/2)|0)*W+((W/2)|0);
  return viewToCell(0,0,1);
}
$('visit').addEventListener('click',()=>{
  const i=visitTarget();
  if(set.view==='map'){openValley(i);return}
  flyTo(i,7,()=>openValley(i));
});
$('zin').addEventListener('click',()=>setZoom(Z*1.5));
$('zout').addEventListener('click',()=>setZoom(Z/1.5));
$('vback').addEventListener('click',closeValley);
$('vzin').addEventListener('click',()=>{vcam.dist=Math.max(25,vcam.dist/1.4);vdirty=true});
$('vzout').addEventListener('click',()=>{vcam.dist=Math.min(480,vcam.dist*1.4);vdirty=true});
vcv.addEventListener('pointerdown',e=>{vdrag={x:e.clientX,y:e.clientY};vcv.setPointerCapture(e.pointerId)});
vcv.addEventListener('pointermove',e=>{
  if(!vdrag)return;
  vcam.yaw-=(e.clientX-vdrag.x)*0.008;vcam.pitch=Math.max(0.12,Math.min(1.45,vcam.pitch+(e.clientY-vdrag.y)*0.006));
  vdrag={x:e.clientX,y:e.clientY};vdirty=true;
});
vcv.addEventListener('pointerup',()=>{vdrag=null});vcv.addEventListener('pointercancel',()=>{vdrag=null});
vcv.addEventListener('wheel',e=>{e.preventDefault();vcam.dist=Math.max(25,Math.min(480,vcam.dist*Math.exp(e.deltaY*0.0012)));vdirty=true},{passive:false});
const roV=new ResizeObserver(()=>{vdirty=true});roV.observe(vwrap);
