// Living planet: the space age
/* ---------- the space age ---------- */
// Once a people reaches orbit, their space programme grows with their numbers: the moon, probes to every
// planet, crewed landings, colonies, probes to other stars, signals from other minds, and colony ships.
const PTYPES={hot:['a lava world','a scorched rock'],warm:['a desert world','an ocean world','a jungle world','a cloud-wrapped world'],cold:['a gas giant','a ringed gas giant','an ice giant','a frozen world with a hidden sea']};
function genSpace(lang){
  const r=mulberry(seed^0x51f15e),pk2=a=>a[(r()*a.length)|0];
  const n=5+((r()*4)|0),home=1+((r()*2)|0),planets=[];
  for(let k=0;k<n;k++){
    const au=0.35*Math.pow(1.65,k);
    if(k===home){planets.push({name:wname,type:'home',au,moons:1+((r()*2)|0),life:'everything you have watched',home:1});continue}
    const zone=au<0.75?'hot':au<1.7?'warm':'cold',type=pk2(PTYPES[zone]);
    const life=/ocean|jungle|hidden sea/.test(type)?(r()<0.25?'complex life':r()<0.55?'simple life':r()<0.5?'microbes':''):(r()<0.08?'microbes':'');
    planets.push({au,type,zone,moons:zone==='cold'?2+((r()*14)|0):(r()*2)|0,life,hab:zone==='warm'?(/ocean|jungle/.test(type)?0.8:0.4):zone==='cold'?0.15:0.05,phase:r()*TAU});
  }
  const stars=[];
  for(let k=0;k<9;k++){
    const d=4+r()*42,ang=r()*TAU;
    stars.push({d,x:Math.cos(ang)*d,y:Math.sin(ang)*d,kind:pk2(['a red dwarf','an orange star','a yellow star','a white star','a pair of stars']),
      planets:1+((r()*7)|0),life:r()<0.35?pk2(['microbes','simple life','forests of strange plants','complex animals']):'',hab:r()});
  }
  stars.sort((a,b)=>a.d-b.d);
  // perhaps someone else is out there
  if(r()<0.6){const s=stars[2+((r()*6)|0)];s.aliens=1;s.life='a civilisation';s.alang=newLang();s.aname=word(s.alang,2)}
  // the people who got there first name the worlds and stars
  for(const p of planets)if(!p.home)p.name=word(lang,2);
  for(const s of stars)s.name=word(lang,2);
  return{p:0,planets,stars,done:{},colonies:[],trips:[],by:''};
}
const SPACE=[
  [0.25,'moon',s=>{const h=s.planets.find(p=>p.home);return h.moons?`${s.by} walk on the moon of ${wname}`:`${s.by} land on a passing asteroid`}],
  [0.6,'probes',s=>{const odd=s.planets.filter(p=>!p.home).map(p=>`${p.name} is ${p.type}`).slice(0,3).join('; ');return`Probes of ${s.by} visit every planet of the system: ${odd}`}],
  [0.9,'alienlife',s=>{const p=s.planets.find(q=>q.life&&!q.home);return p?`Life beyond ${wname}! ${capit(p.life)} found on ${p.name}`:''}],
  [1.2,'landing',s=>{const p=bestWorld(s);return`${s.by} set foot on ${p.name}`}],
  [1.6,'colony',s=>{const p=bestWorld(s);s.colonies.push({w:p.name,pop:20,cap:p.hab*4e5,y:civ.year});achieve('colony');return`${s.by} found the first colony beyond ${wname}, on ${p.name}`}],
  [2.0,'outposts',s=>{const ps=s.planets.filter(p=>!p.home&&p!==bestWorld(s)).slice(0,2);for(const p of ps)s.colonies.push({w:p.name,pop:5,cap:Math.max(0.05,p.hab)*1e5,y:civ.year});return ps.length?`Outposts spread to ${ps.map(p=>p.name).join(' and ')}`:''}],
  [2.4,'probe',s=>{const t=s.stars[0];s.trips.push({to:0,kind:'probe',from:civ.year,arrive:civ.year+Math.round(t.d/0.1)});return`${s.by} launch a probe toward ${t.name}, ${t.d.toFixed(1)} light-years away`}],
  [3.0,'signal',s=>{const a=s.stars.find(t=>t.aliens);if(!a)return`${s.by} listen to the stars and hear only silence`;s.trips.push({to:s.stars.indexOf(a),kind:'reply',from:civ.year,arrive:civ.year+Math.round(a.d*2),why:`a signal from ${a.name}`});return`A signal from ${a.name}, ${a.d.toFixed(0)} light-years away: the ${a.aname} are out there. ${s.by} send a reply`}],
  [3.6,'ship',s=>{let b=0,bi=0;s.stars.forEach((t,k)=>{const v=t.hab/(t.d+5)*(t.aliens?0.3:1);if(v>b){b=v;bi=k}});const t=s.stars[bi];s.trips.push({to:bi,kind:'ship',from:civ.year,arrive:civ.year+Math.round(t.d/0.03),why:`a colony ship launched in year ${fmt(civ.year)}`});return`A great ship leaves for ${t.name}, carrying colonists on a journey of ${fmt(Math.round(t.d/0.03))} years`}]];
function bestWorld(s){let b=null;for(const p of s.planets)if(!p.home&&(!b||p.hab>b.hab))b=p;return b}
function spaceTick(){ // every 250 years
  if(!civ||civ.ms<10)return;
  let pop=0,lead=0;for(let k=1;k<cults.length;k++){const c=cults[k];if(c.died===null&&c.lvl>=10){pop+=c.pop;if(!lead||c.pop>cults[lead].pop)lead=k}}
  if(!civ.space){if(!lead)return;civ.space=genSpace(cults[lead].lang);}
  const s=civ.space;
  if(lead)s.by=cname(lead);
  s.p+=0.02*Math.log10(1+pop)*(1+0.15*s.colonies.length);
  for(const [at,id,f] of SPACE)if(s.p>=at&&!s.done[id]){s.done[id]=civ.year;const t=f(s);if(t)ev(capit(t));break}
  for(const c of s.colonies)c.pop=Math.min(c.cap,c.pop*1.35+5);
  for(const t of s.trips){
    if(t.done||civ.year<t.arrive)continue;t.done=1;const st=s.stars[t.to];st.seen=1;
    if(t.kind==='probe')ev(`The probe reaches ${st.name}: ${st.kind} with ${st.planets} planets${st.life?`, and ${st.life} on one of them`:''}`);
    if(t.kind==='reply'){
      const mood=rngP();st.met=1;achieve('contact');
      ev((mood<0.5?`An answer from ${st.name}: the ${st.aname} share their knowledge, and ideas flood across ${wname}`
        :mood<0.8?`The ${st.aname} answer warily, then fall silent`:`The ${st.aname} answer with a warning: stay away`),[t.why]);
      if(mood<0.5)for(let k=1;k<cults.length;k++)if(cults[k].died===null)cults[k].tp+=0.8;
    }
    if(t.kind==='ship'){s.colonies.push({w:`${st.name} (another star)`,pop:10,cap:Math.max(0.2,st.hab)*5e5,y:civ.year,far:1});ev(`After ${fmt(t.arrive-t.from)} years the colonists reach ${st.name} and found a new world`,[t.why])}
  }
  showSpace();
}
// the solar system and the nearby stars, drawn live
const scv=$('spaceCv'),sctx=scv.getContext('2d');let spacePick=null,spaceHit=[];
function drawSpace(now){
  const sec=$('spaceband');if(!civ||!civ.space){if(!sec.hidden)sec.hidden=true;return}
  if(sec.hidden){sec.hidden=false;showSpace()}
  const dpr=Math.min(2,devicePixelRatio||1),w=scv.clientWidth;if(!w)return;
  // wide screens: system and stars side by side; narrow screens: stacked
  const wide=w>620,want=wide?380:Math.round(w*1.7);if(scv.clientHeight!==want)scv.style.height=want+'px';
  const h=want;
  if(scv.width!==Math.round(w*dpr)||scv.height!==Math.round(h*dpr)){scv.width=Math.round(w*dpr);scv.height=Math.round(h*dpr)}
  const g=sctx;g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#05070f';g.fillRect(0,0,w,h);
  const s=civ.space,bw=wide?w*0.55:w,bh=wide?h:h/2,cx=bw/2,cy=bh/2,np=s.planets.length,rmax=Math.min(bw,bh)/2-28;
  spaceHit=[];
  g.fillStyle='#ffd27a';g.beginPath();g.arc(cx,cy,9,0,TAU);g.fill();
  g.font='13px Inter,system-ui,sans-serif';g.textBaseline='middle';
  const t=now/1000;
  s.planets.forEach(p=>{
    const r=(0.16+0.84*s.planets.indexOf(p)/Math.max(1,np-1))*rmax,ang=(p.phase||0)+t*0.25/Math.pow(p.au,1.5);
    g.strokeStyle='rgba(154,166,191,0.25)';g.lineWidth=1;g.beginPath();g.arc(cx,cy,r,0,TAU);g.stroke();
    const x=cx+Math.cos(ang)*r,y=cy+Math.sin(ang)*r,col=s.colonies.some(c=>c.w===p.name);
    const rad=p.home?6:/giant/.test(p.type||'')?7:4.5;
    g.fillStyle=p.home?'#5aa8e6':/lava|scorched/.test(p.type)?'#d9774b':/ice|frozen/.test(p.type)?'#cfe6f5':/gas/.test(p.type)?'#d8b98a':/ocean/.test(p.type)?'#3f7fc4':/jungle/.test(p.type)?'#4f9b54':'#c9a777';
    g.beginPath();g.arc(x,y,rad,0,TAU);g.fill();
    if(col||p.home){g.strokeStyle=p.home?'#bfe3ff':'#ff7a59';g.lineWidth=2;g.beginPath();g.arc(x,y,rad+4,0,TAU);g.stroke()}
    if(s.done.probes||p.home){g.fillStyle='#e9eef8';g.fillText(p.name,x+rad+6,y)}
    spaceHit.push({x,y,r:rad+8,o:p,t:'p'});
  });
  {
    // the stars nearby, with probes and ships in flight
    const ox=wide?bw+(w-bw)/2:w/2,oy=wide?h/2:bh+bh/2,Rm=Math.min(wide?w-bw:w,bh)/2-34;
    // square-root distances so near and far stars both have room
    const at=st=>{const r2=Math.sqrt(st.d/48)*Rm,a=Math.atan2(st.y,st.x);return[ox+Math.cos(a)*r2,oy+Math.sin(a)*r2]},boxes=[];
    g.strokeStyle='rgba(154,166,191,0.18)';g.beginPath();if(wide){g.moveTo(bw,12);g.lineTo(bw,h-12)}else{g.moveTo(12,bh);g.lineTo(w-12,bh)}g.stroke();
    g.fillStyle='#ffd27a';g.beginPath();g.arc(ox,oy,4,0,TAU);g.fill();g.fillStyle='#9aa6bf';g.fillText(`${wname}'s sun`,ox+8,oy);
    s.stars.forEach((st,k)=>{
      const [x,y]=at(st);
      g.fillStyle=st.aliens&&st.met?'#f2a0c4':st.seen?'#ffffff':'#8a96ad';g.beginPath();g.arc(x,y,st.aliens&&st.met?4.5:3,0,TAU);g.fill();
      const tw=g.measureText(st.name).width;
      if(!boxes.some(b=>x+7<b.x+b.w&&x+7+tw>b.x&&Math.abs(y-b.y)<15)){boxes.push({x:x+7,y,w:tw});g.fillStyle=st.seen||st.met?'#e9eef8':'#9aa6bf';g.fillText(st.name,x+7,y)}
      spaceHit.push({x,y,r:10,o:st,t:'s'});
    });
    for(const tr of s.trips){
      const st=s.stars[tr.to],f=Math.min(1,(civ.year-tr.from)/Math.max(1,tr.arrive-tr.from));
      g.strokeStyle=tr.kind==='ship'?'rgba(255,122,89,0.8)':tr.kind==='reply'?'rgba(242,160,196,0.6)':'rgba(191,227,255,0.7)';g.setLineDash([4,4]);
      const [tx2,ty2]=at(st);g.beginPath();g.moveTo(ox,oy);g.lineTo(ox+(tx2-ox)*f,oy+(ty2-oy)*f);g.stroke();g.setLineDash([]);
    }
  }
}
function showSpace(){
  if(!civ||!civ.space)return;
  const s=civ.space,el=$('spaceinfo');
  const cols=s.colonies.map(c=>`${c.w} (${fmtPop(c.pop)})`);
  let t=`${capit(s.by||'their')} space programme · ${cols.length?`colonies: ${cols.join(', ')}`:'no colonies yet'}`;
  if(spacePick){const o=spacePick.o;t=spacePick.t==='p'?(o.home?`${wname}, home`:`${o.name}: ${o.type}, ${o.au.toFixed(2)} times ${wname}'s distance from the sun, ${o.moons} moon${o.moons===1?'':'s'}${s.done.probes?(o.life?`; ${o.life} lives here`:'; no life found'):'; not yet visited'}`)
    :`${o.name}: ${o.kind}, ${o.d.toFixed(1)} light-years away${o.seen||o.met?`, ${o.planets} planets${o.life?`, ${o.life}`:''}`:', not yet visited'}${o.met?`. Home of the ${o.aname}`:''}`}
  el.textContent=t;
}
scv.addEventListener('click',e=>{
  const rc=scv.getBoundingClientRect(),x=e.clientX-rc.left,y=e.clientY-rc.top;
  spacePick=spaceHit.find(h=>Math.hypot(h.x-x,h.y-y)<h.r)||null;showSpace();
});
