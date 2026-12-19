// Living planet: stats, controls, inspector and selection panels
/* ---------- UI text ---------- */
const fmt=n=>Math.round(n).toLocaleString('en-US');
function ui(){
  if(quiet)return; // replays and experiments run without touching the page
  if(civ){$('time').textContent=`Year ${fmt(civ.year)}`;$('unit').textContent=`since the first people, ${fmt(civ.start)} million years after ${wname} formed`}
  else if(time<1000){$('time').textContent=fmt(time);$('unit').textContent='million years'}
  else{$('time').textContent=(time/1000).toFixed(2);$('unit').textContent='billion years'}
  $('civstats').hidden=!civ;
  if(civ){
    $('cPop').textContent=fmtPop(civ.pop);$('cN').textContent=fmt(civ.n);$('cCity').textContent=fmt(civ.ncity);
    $('cTech').textContent=LV[civ.ms][0].toUpperCase()+LV[civ.ms].slice(1);
    $('cWarm').textContent=`+${civ.warm.toFixed(1)} °C`;$('cExt').textContent=fmt(civ.extinct);
  }
  const cb=$('civbtn');
  cb.hidden=!!civ&&!civ.pre;
  cb.textContent=civ?'Back to deep time':'Bring forth people';
  cb.disabled=!civ&&!canStartCiv();$('agebtn').hidden=!civ;
  $('civhint').textContent=civ?'Go back to before people appeared, or let the ages pass: people fade away, their ruins drift with the continents, and new variants appear again.':canStartCiv()?'The most widespread land animal grows clever and the age of people begins. It also begins on its own at 1 billion years.':'People can appear once animals live on land.';
  $('wname').textContent=`${wname}, seed ${seed}`;if(document.activeElement!==$('seedIn'))$('seedIn').value=seed;
  $('sLand').textContent=Math.round(st.land*100)+'%';
  $('sIce').textContent=Math.round(st.ice*100)+'%';
  $('sTemp').textContent=st.temp.toFixed(1)+' °C';
  $('sPeak').textContent=fmt(Math.max(0,st.peak))+' m';
  $('sPlates').textContent=st.plates;
  $('sConts').textContent=st.conts;
  $('sPl').textContent=fmt(aliveK[0]);$('sGr').textContent=fmt(aliveK[1]);$('sPr').textContent=fmt(aliveK[2]);$('sSea').textContent=fmt(aliveK[3]+aliveK[4]+aliveK[5]);$('sAll').textContent=fmt(alive);
  $('sExt').textContent=fmt(sp.length-1-alive);
  syncStory();
  if(lastCell>=0)inspect(lastCell);
}
function syncCtl(){
  if(quiet)return; // replays and experiments run without touching the page
  $('play').textContent=set.play?'Pause':'Play';
  $('view').textContent=set.view==='globe'?'Flat map':'Globe';
  document.querySelectorAll('.chip[data-l]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===set.layer));
  for(const k of['sun','sea','tect','rate'])$(k).value=set[k];
  $('spin').checked=set.spin;$('evo').value=set.evo||1;$('oEvo').textContent=`${set.evo||1}×`;$('clouds').checked=set.clouds!==false;
  $('oSun').textContent=(set.sun>0?'+':set.sun<0?'−':'')+Math.abs(set.sun)+' °C';
  $('oSea').textContent=(set.sea>0?'+':set.sea<0?'−':'')+fmt(Math.abs(set.sea))+' m';
  $('oTect').textContent=set.tect.toFixed(1)+'×';
  $('oRate').textContent=civ?`${fmt(set.rate*YSTEP)} years a second`:set.rate+' Myr a second';
  $('chipPeople').hidden=!civ;$('tabLang').disabled=!civ;
  document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===(set.tree||'species')));
  $('wrap').classList.toggle('map',set.view==='map');
  $('zin').hidden=$('zout').hidden=set.view==='map';
  scaleBar();syncTools();
}
function scaleBar(){
  const el=$('scale'),l=set.layer;
  const m={elevation:[ELV,'Sea level','8,000 m'],temperature:[TML,'−35 °C · arrows: warm and cold ocean currents','40 °C'],rainfall:[RNL,'Dry','3,500 mm a year']}[l];
  el.textContent='';
  if(m){
    const st=[];for(let k=0;k<=8;k++){const q=Math.min(255,k*32)*3;st.push(`rgb(${m[0][q]},${m[0][q+1]},${m[0][q+2]})`)}
    const bar=document.createElement('div');bar.className='bar';bar.style.background=`linear-gradient(90deg,${st.join(',')})`;
    const row=document.createElement('div');row.className='row';
    const a=document.createElement('span'),b=document.createElement('span');a.textContent=m[1];b.textContent=m[2];row.append(a,b);
    el.append(bar,row);
  }else{
    if(l==='life'){
      const row=document.createElement('div');row.className='chips';row.setAttribute('role','group');row.setAttribute('aria-label','Which life to show');
      ['Plants','Grazers','Predators','Plankton','Sea animals','Sea predators'].forEach((t,k)=>{const b=document.createElement('button');b.className='chip';b.dataset.k=k;b.textContent=t;b.setAttribute('aria-pressed',set.troph===k);row.append(b)});
      el.append(row);
    }
    const p=document.createElement('p');
    p.textContent=l==='people'?'Each colour is one people with its own language; brighter means more crowded. White dots are the largest cities, and gold lines are trade routes. Tap a people to follow it.':l==='life'?['Each colour is one plant species; related species share similar colours, and brighter means denser. Grey land is bare. Tap a species to follow it.',
      'Grazers eat only plants whose defences they can digest. Brighter means a bigger herd; dull green is plants no grazer eats here.',
      'Predators hunt grazers of the body size they are built for. Brighter means more hunters; dull green is plants with no predator about.',
      'Plankton drift through the sea and bloom where water is shallow or cold and rich in nutrients. Brighter means a denser bloom. Grey is land.',
      'Sea animals graze plankton whose defences they can digest. Brighter means a bigger shoal; dull teal is plankton nothing eats here.',
      'Sea predators hunt sea animals of the body size they are built for. Brighter means more hunters; dull teal is shoals no predator hunts here.'][set.troph]:l==='plates'?'Each colour is one plate; continental crust is brighter. Coral lines are boundaries, where mountains, ridges and trenches form.':'Colours are biomes, set only by simulated temperature and rainfall. Grey is high bare rock, white is ice.';
    el.append(p);
  }
}
function inspect(i){
  lastCell=i;
  const L=set.sea,e=elev[i],y=(i/W)|0,x=i%W,la=LATR[y]*180/PI,lo=(x+0.5)/W*360-180;
  const pos=`${Math.abs(la).toFixed(0)}°${la>=0?'N':'S'} ${Math.abs(lo).toFixed(0)}°${lo>=0?'E':'W'}`;
  const h=e>L?`${fmt(e-L)} m high`:`${fmt(L-e)} m deep`;
  const parts=[BN[BIO[i]],h,`${T[i].toFixed(0)} °C`];
  if(e>L)parts.push(`${fmt(rain[i]*12000)} mm rain a year`);
  parts.push(cc[i]?'continental crust':`sea floor ${fmt(age[i])} Myr old`);
  const el=$('insp');el.textContent='';
  const b=document.createElement('b');b.textContent=parts[0];
  const s=document.createElement('span');s.className='dim';s.textContent=' · '+parts.slice(1).join(' · ')+' · '+pos;
  el.append(b,s);
  (e>L?[[occ[i],' · home of '],[gOcc[i],' · grazed by '],[cOcc[i],' · hunted by ']]:[[mOcc[i],' · plankton '],[sOcc[i],' · eaten by '],[pOcc[i],' · hunted by ']]).forEach(([id,t])=>{
    if(!id)return;const h=document.createElement('span');h.textContent=t;const n=document.createElement('i');n.textContent=nm(id);el.append(h,n)});
  if(RU[i]&&ruins[RU[i]]){const ru=ruins[RU[i]],h=document.createElement('span');h.textContent=` · ruins of ${ru.name}, a city of the ${ru.people}, abandoned ${civ&&ru.myr===civ.start?`in year ${fmt(ru.year)}`:`${fmt(time-ru.myr)} million years ago`}`;el.append(h)}
  if(civ&&CUL[i]&&e>L){
    const h=document.createElement('span');
    h.textContent=` · ${fmtPop(HP[i])} ${cults[CUL[i]].name} people${CITY.has(i)&&HP[i]>=50?` in the city of ${CITY.get(i)}`:''}, who know ${LV[cults[CUL[i]].lvl]}`;
    el.append(h);
  }
}
function describe(id){
  const s=sp[id],g=s.g,mm=fmt(10**(g.p??2));
  const life=s.died===null?`alive, across ${fmt(SCNT[id])} cells`:`extinct at ${fmtShort(s.died)}, after ${fmt(s.died-s.born)} million years`;
  const d=g.d<0.2?'stays put':g.d<0.4?'spreads steadily':'spreads fast';
  const def=c=>c<0.33?'lightly defended':c<0.66?'moderately toxic':'highly toxic',size=z=>z<0.33?'small':z<0.66?'medium-sized':'large';
  const what=s.kind===0?`a ${def(g.c??0)} plant that likes ${g.t.toFixed(0)} °C ± ${g.tt.toFixed(0)} and about ${mm} mm of rain`
    :s.kind===3?`${def(g.c??0)} plankton that likes ${g.t.toFixed(0)} °C ± ${g.tt.toFixed(0)} water`
    :s.kind===5?`a sea predator that hunts ${size(g.z)} sea animals and likes ${g.t.toFixed(0)} °C ± ${g.tt.toFixed(0)} water`
    :s.kind===4?`a ${size(g.z??0.4)} sea animal that eats ${def(g.c)} plankton and likes ${g.t.toFixed(0)} °C ± ${g.tt.toFixed(0)} water`
    :s.kind===1?`a ${size(g.z)} grazer that eats ${def(g.c)} plants and likes ${g.t.toFixed(0)} °C ± ${g.tt.toFixed(0)}`
    :`a predator that hunts ${size(g.z)} grazers and likes ${g.t.toFixed(0)} °C ± ${g.tt.toFixed(0)}`;
  return `${what} · appeared ${fmtShort(s.born)}${s.par?` from ${nm(s.par)}`:''} · ${life} · ${d}`;
}
function showSel(){
  if(quiet)return; // replays and experiments run without touching the page
  const el=$('spinfo');el.textContent='';
  if(set.tree==='lang'&&civ){
    if(!selCul||!cults[selCul]){
      const p=document.createElement('p');p.className='dim';
      p.textContent='Each branch is a people and its language. Coloured branches are alive; grey ones faded away or were absorbed.';el.append(p);return;
    }
    const b=document.createElement('b');b.textContent=Cname(selCul);
    const s=document.createElement('span');s.textContent=describeCul(selCul);
    const x=document.createElement('button');x.className='b';x.textContent='Clear';
    x.addEventListener('click',()=>{selCul=0;showSel();recolor();drawTree();dirty=true});
    el.append(b,s);
    if(cults[selCul].died===null){const fo=document.createElement('button');fo.className='b';fo.textContent='Follow them';fo.addEventListener('click',()=>startFollow('cul',selCul));el.append(fo)}
    if(cults[selCul].died===null)for(const [t,h] of[['Inspire them','inspire'],['Sow discord','discord'],['Bring peace','peace']]){
      const q=document.createElement('button');q.className='b';q.textContent=t;q.addEventListener('click',()=>influence(selCul,h));el.append(q);
    }
    el.append(x);return;
  }
  if(!sel||!sp[sel]){
    const p=document.createElement('p');p.className='dim';
    p.textContent='Coloured branches are alive; grey ones went extinct. Related species share similar colours.';el.append(p);return;
  }
  const b=document.createElement('b');b.textContent=nm(sel);
  const s=document.createElement('span');s.textContent=describe(sel);
  const x=document.createElement('button');x.className='b';x.textContent='Clear';
  x.addEventListener('click',()=>{sel=0;showSel();recolor();drawTree();syncTools();dirty=true});
  const rel=document.createElement('button');rel.className='b';rel.textContent='Release it elsewhere';
  rel.addEventListener('click',()=>{set.tool='introduce';syncTools();$('globe').scrollIntoView({block:'center'})});
  const gen=document.createElement('button');gen.className='b';gen.textContent='Adjust its traits';
  gen.addEventListener('click',()=>{const g=el.querySelector('.traits');if(g)g.remove();else traitEditor(el)});
  const kill=document.createElement('button');kill.className='b';kill.textContent='Wipe it out';kill.disabled=sp[sel].died!==null;
  kill.addEventListener('click',extinguish);
  const fol=document.createElement('button');fol.className='b';fol.textContent='Follow it';fol.disabled=sp[sel].died!==null;
  fol.addEventListener('click',()=>startFollow('sp',sel));
  el.append(b,s,fol,rel,gen,kill,x);
}
function describeCul(id){
  const c=cults[id],par=c.par?`, whose language grew out of ${cults[c.par].name}`:'';
  const life=c.died===null?`${fmtPop(c.pop)} people across ${fmt(c.cells)} cells`:`vanished in year ${fmt(c.died)}`;
  const towns=civ.cities.filter(x=>x.c===id).map(x=>x.name).slice(0,4);
  const fx=mulberry(seed^Math.imul(id,7919)),sample=[0,1,2].map(k=>wordFx(c.lang,1+(k%2),fx).toLowerCase()).join(', ');
  const foes=Object.keys(civ.war).map(Number).filter(k=>Math.floor(k/65536)===id||k%65536===id).map(k=>{const o=Math.floor(k/65536)===id?k%65536:Math.floor(k/65536);return cults[o].name});
  const friends=Object.keys(civ.ally).map(Number).filter(k=>Math.floor(k/65536)===id||k%65536===id).map(k=>{const o=Math.floor(k/65536)===id?k%65536:Math.floor(k/65536);return cults[o].name});
  return `a people since year ${fmt(c.born)}${par} · ${life} · knows ${LV[c.lvl]} · ruled as ${c.gov||'bands'}${c.faith?` · keeps the ${c.faith.name} faith, worshipping ${c.faith.god}`:''}${foes.length?` · at war with ${foes.slice(0,3).join(', ')}`:''}${friends.length?` · allied with ${friends.slice(0,3).join(', ')}`:''}${(c.mem||[]).length?` · remembers ${c.mem.map(m=>m.p).slice(-2).join(' and ')}`:''}${towns.length?` · cities: ${towns.join(', ')}`:''} · words sound like: ${sample}`;
}
function selectCul(id){
  selCul=id;if(id){sel=0;if(set.layer!=='people')set.layer='people';set.tree='lang';syncCtl()}
  showSel();recolor();drawTree();dirty=true;
}
function select(id){
  setTimeout(syncTools,0);
  sel=id;if(id&&(set.layer!=='life'||set.troph!==sp[id].kind)){set.layer='life';set.troph=sp[id].kind;syncCtl()}
  showSel();recolor();drawTree();dirty=true;
}
