// Living planet: timeline, tree of life and tree of languages
/* ---------- timeline ---------- */
const tl=$('tl');let TLX=null;
function drawTL(){
  if(quiet)return; // replays and experiments run without touching the page
  const dpr=Math.min(2,devicePixelRatio||1),w=tl.clientWidth,h=tl.clientHeight;if(!w)return;
  tl.width=Math.round(w*dpr);tl.height=Math.round(h*dpr);
  const g=tl.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  if(civ){drawCivTL(g,w,h);return}
  const l=6,r=92,t=12,b=20,span=Math.max(10,time),X=v=>l+(v/span)*(w-l-r),Y=v=>t+(1-Math.min(1,v/0.6))*(h-t-b);
  TLX={l,r,w,span};
  g.strokeStyle='#222c4a';g.lineWidth=1;g.beginPath();g.moveTo(l,h-b+0.5);g.lineTo(w-r,h-b+0.5);g.stroke();
  for(const e of events)if(e.t>0){g.fillStyle=e.ed?'#bfe3ff':'#ff7a59';g.fillRect(X(e.t)-1,0,2,e.ed?12:7)}
  g.font='13px Inter,system-ui,sans-serif';
  const line=(key,col,label)=>{
    if(spark.length<1)return;
    g.strokeStyle=col;g.lineWidth=2;g.beginPath();
    spark.forEach((p,k)=>{const x=X(p.t),y=Y(p[key]);k?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();
    const p=spark[spark.length-1];g.fillStyle=col;g.textAlign='left';g.fillText(`${label} ${Math.round(p[key]*100)}%`,X(p.t)+6,Y(p[key])+4);
  };
  line('land','#e4c78f','Land');line('ice','#bfe3ff','Ice');
  // species on their own scale
  const mx=Math.max(10,...spark.map(p=>Math.max(p.sp||0,p.an||0,p.sea||0))),YS=v=>t+(1-v/mx)*(h-t-b);
  const sline=(key,col,label)=>{
    if(!spark.length)return;
    g.strokeStyle=col;g.lineWidth=2;g.beginPath();
    spark.forEach((p,k)=>{const x=X(p.t),y=YS(p[key]||0);k?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();
    const p=spark[spark.length-1];g.fillStyle=col;g.textAlign='left';g.fillText(`${label} ${p[key]||0}`,X(p.t)+6,YS(p[key]||0)+4);
  };
  sline('sp','#8fd17a','Plant sp.');sline('an','#f2a0c4','Animal sp.');sline('sea','#7cc6f0','Sea sp.');
  g.fillStyle='#9aa6bf';g.textAlign='left';g.fillText('0',l,h-4);g.textAlign='right';g.fillText(fmtShort(time),w-r,h-4);
}

function drawCivTL(g,w,h){
  const l=6,r=120,t=12,b=20,span=Math.max(250,civ.year),X=v=>l+(v/span)*(w-l-r),Yh=v=>t+(1-Math.min(1,v))*(h-t-b);
  TLX={l,r,w,span};
  g.strokeStyle='#222c4a';g.lineWidth=1;g.beginPath();g.moveTo(l,h-b+0.5);g.lineTo(w-r,h-b+0.5);g.stroke();
  for(const e of events)if(e.y>0){g.fillStyle=e.ed?'#bfe3ff':'#ff7a59';g.fillRect(X(e.y)-1,0,2,e.ed?12:7)}
  g.font='13px Inter,system-ui,sans-serif';
  const S2=civ.spark,mxn=Math.max(5,...S2.map(p=>p.n));
  const series=[['People','#f4f1ea',p=>Math.log10(1+p.pop)/7,p=>fmtPop(p.pop)],
    ['Peoples','#c9a0f2',p=>p.n/mxn,p=>fmt(p.n)],
    ['Warming','#ff7a59',p=>p.warm/3,p=>`+${p.warm.toFixed(1)} °C`]];
  for(const [name,c,f,lab] of series){
    if(!S2.length)continue;
    g.strokeStyle=c;g.lineWidth=2;g.beginPath();
    S2.forEach((p,k)=>{const x=X(p.y),y=Yh(f(p));k?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();
    const p=S2[S2.length-1];g.fillStyle=c;g.textAlign='left';g.fillText(`${name} ${lab(p)}`,X(p.y)+6,Yh(f(p))+4);
  }
  g.fillStyle='#9aa6bf';g.textAlign='left';g.fillText('Year 0',l,h-4);g.textAlign='right';g.fillText(`Year ${fmt(civ.year)}`,w-r,h-4);
}

/* ---------- tree of life, and of languages ---------- */
const tree=$('tree');let TRX=null;
function drawTree(){
  if(quiet)return; // replays and experiments run without touching the page
  const dpr=Math.min(2,devicePixelRatio||1),w=tree.clientWidth,h=tree.clientHeight;if(!w)return;
  tree.width=Math.round(w*dpr);tree.height=Math.round(h*dpr);
  const g=tree.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  const lang=set.tree==='lang'&&civ,nodes=lang?cults:sp,now=lang?civ.year:time,pickd=lang?selCul:sel,col=lang?cultRGB:rgbOf;
  if(nodes.length<2)return;
  // order so each lineage sits together: parent, then its descendants
  const kids=nodes.map(()=>[]);for(let id=1;id<nodes.length;id++)kids[nodes[id].par||0].push(id);
  const ord=[],stack=kids[0].slice().reverse();
  while(stack.length){const id=stack.pop();ord.push(id);const k=kids[id];for(let j=k.length-1;j>=0;j--)stack.push(k[j])}
  const row=new Int32Array(nodes.length);ord.forEach((id,r)=>row[id]=r);
  const l=6,r=12,t=6,b=20,span=Math.max(lang?250:10,now),X=v=>l+(v/span)*(w-l-r),Y=k=>t+(k+0.5)/ord.length*(h-t-b);
  TRX={l,r,t,b,w,h,span,ord,row,lang,now};
  const lw=Math.max(1,Math.min(lang?6:3,(h-t-b)/ord.length*0.8));
  for(const pass of[0,1]){ // gone first, living on top
    for(const id of ord){
      const s=nodes[id],live=s.died===null;if(live!==!!pass)continue;
      const x0=X(s.born),x1=X(live?now:s.died),y=Y(row[id]);
      if(live){const c=col(id);g.strokeStyle=`rgb(${c[0]},${c[1]},${c[2]})`}else g.strokeStyle='rgba(154,166,191,0.32)';
      g.lineWidth=lw;g.beginPath();g.moveTo(x0,y);g.lineTo(Math.max(x1,x0+1),y);
      if(s.par){g.moveTo(x0,y);g.lineTo(x0,Y(row[s.par]))}
      g.stroke();
    }
  }
  if(pickd&&nodes[pickd]){
    // the selected branch and its ancestors back to the root
    g.strokeStyle='#ff7a59';g.lineWidth=Math.max(2.5,lw);g.beginPath();
    let id=pickd,end=nodes[pickd].died??now;
    while(id){
      const s=nodes[id],y=Y(row[id]);
      g.moveTo(X(end),y);g.lineTo(X(s.born),y);
      if(s.par)g.lineTo(X(s.born),Y(row[s.par]));
      end=s.born;id=s.par;
    }
    g.stroke();
  }
  g.font='13px Inter,system-ui,sans-serif';g.textAlign='left';
  if(lang){
    // name the living peoples when there is room
    if(ord.length<=40){
      for(const id of ord){const c=cults[id];if(c.died!==null)continue;const q=cultRGB(id);g.fillStyle=`rgb(${q[0]},${q[1]},${q[2]})`;
        const y=Y(row[id]),tw=g.measureText(c.name).width;g.fillText(c.name,Math.max(l,Math.min(X(c.born)+4,w-r-tw)),Math.max(t+10,y-4))}
    }
    g.fillStyle='#9aa6bf';g.fillText('The first people',l,h-4);
    g.textAlign='right';g.fillText(`Year ${fmt(now)} · ${cults.length-1} peoples so far`,w-r,h-4);
    return;
  }
  // name each kingdom where it first branches off
  const seen=new Set(),boxes=[];
  for(const id of ord){const s=sp[id];if(seen.has(s.kind))continue;if(s.par&&sp[s.par].kind===s.kind)continue;
    seen.add(s.kind);const c=rgbOf(id);g.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;
    const txt=['Land plants','Grazers','Predators','Plankton','Sea animals','Sea predators'][s.kind],tw=g.measureText(txt).width;
    let x=Math.min(X(s.born)+4,w-r-tw),y=Math.max(t+11,Y(row[id])-4);
    for(const b of boxes)if(Math.abs(b.y-y)<14&&x<b.x+b.w+8&&x+tw>b.x-8)x=b.x+b.w+10;
    boxes.push({x,y,w:tw});g.fillText(txt,x,y)}
  if(civ&&w>520){g.fillStyle='#ff7a59';g.textAlign='right';g.fillText(`People arose from ${nm(civ.sp)}`,w-r,h-22)}
  g.fillStyle='#9aa6bf';g.textAlign='left';if(w>520)g.fillText('Origin of life',l,h-4);
  g.textAlign='right';g.fillText(`${fmtShort(time)} · ${sp.length-1} species so far`,w-r,h-4);
}
tree.addEventListener('click',e=>{
  if(!TRX)return;
  const nodes=TRX.lang?cults:sp;
  const rc=tree.getBoundingClientRect(),x=e.clientX-rc.left,y=e.clientY-rc.top;
  const tt=(x-TRX.l)/(TRX.w-TRX.l-TRX.r)*TRX.span,k=Math.round((y-TRX.t)/(TRX.h-TRX.t-TRX.b)*TRX.ord.length-0.5);
  let best=0,bd=1e9;
  const tol=Math.max(3,TRX.ord.length/60|0);
  for(let q=Math.max(0,k-tol);q<=Math.min(TRX.ord.length-1,k+tol);q++){
    const id=TRX.ord[q],s=nodes[id],end=s.died??TRX.now;
    const dx=tt<s.born?s.born-tt:tt>end?tt-end:0,d=Math.abs(q-k)+dx/TRX.span*40;
    if(d<bd){bd=d;best=id}
  }
  const pickd=bd<tol+4?best:0;
  if(TRX.lang)selectCul(pickd);else select(pickd);
});
tl.addEventListener('click',e=>{
  if(!TLX)return;
  const rc=tl.getBoundingClientRect(),x=e.clientX-rc.left,tt=(x-TLX.l)/(TLX.w-TLX.l-TLX.r)*TLX.span;
  if(civ){
    if(!civ.hist.length)return;
    let s=civ.hist[0];for(const h of civ.hist)if(h.year<=tt+100)s=h;
    civRewind(s);return;
  }
  if(!hist.length)return;
  let s=hist[0];for(const h of hist)if(h.t<=tt+5)s=h;
  rewind(s);
});
