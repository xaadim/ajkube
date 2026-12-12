/* Cubix — cours : suivi, favoris, parcours (carte), leçons, mini cubes et feuille d'animation */
let demo={algo:null,idx:0,playing:false};
/* ---------- suivi (J'apprends / C'est bon), favoris, mini cubes ---------- */
let prog={},favs=new Set(),variants={},variantChoice={},suggestionCache={};
try{
  prog=JSON.parse(localStorage.getItem('cubix.prog')||'{}');
  Object.keys(prog).forEach(k=>{if(prog[k]==='no')prog[k]='learn'});
  favs=new Set(JSON.parse(localStorage.getItem('cubix.fav')||'[]'));
  variants=JSON.parse(localStorage.getItem('cubix.variants')||'{}');
  variantChoice=JSON.parse(localStorage.getItem('cubix.variantChoice')||'{}');
  suggestionCache=JSON.parse(localStorage.getItem('cubix.suggestionCache')||'{}');
}catch(e){}
const aid=a=>a.cat+'|'+a.title+'|'+a.seq;
const ALL=Object.entries(COURSES).flatMap(([lv,c])=>c.algos.map(a=>(a.lv=lv,a.id=aid(a),a)));
ALL.forEach((a,i)=>a.k=i);
const LVN={n1:'N1',cfop:'CFOP',adv:'Avancé'};
const stOf=a=>prog[a.id]||'none';
const cnt=l=>l.filter(a=>stOf(a)==='ok').length,cntL=l=>l.filter(a=>stOf(a)==='learn').length;
const store=()=>{try{
  localStorage.setItem('cubix.prog',JSON.stringify(prog));
  localStorage.setItem('cubix.fav',JSON.stringify([...favs]));
  localStorage.setItem('cubix.variants',JSON.stringify(variants));
  localStorage.setItem('cubix.variantChoice',JSON.stringify(variantChoice));
  localStorage.setItem('cubix.suggestionCache',JSON.stringify(suggestionCache));
}catch(e){}};
function refresh(){renderMap();renderLesson();renderFav();syncSheet()}
function setProg(a,v){if(prog[a.id]===v)delete prog[a.id];else prog[a.id]=v;store();refresh()}
function toggleFav(a){if(favs.has(a.id))favs.delete(a.id);else favs.add(a.id);store();refresh()}

function miniSVG(a){
  if(a._svg)return a._svg;
  const f2l=a.cat.startsWith('f2l_');
  // F2L : les pièces du dernier étage (hors paire) sont grisées pour ne montrer que le cas
  const {U,F,R}=grids(stateOf(expandSeq(a.seq).reverse().map(inv)),f2l?(col,i)=>Math.floor((i%9)/3)===0?'#8c95a8':col:null);
  const X=[.866,.5],Y=[0,1],Z=[-.866,.5],P=(x,y,z)=>[x*X[0]+y*Y[0]+z*Z[0],x*X[1]+y*Y[1]+z*Z[1]];
  const pt=p=>p[0].toFixed(2)+','+p[1].toFixed(2);
  let o='';
  const base=(...q)=>{o+=`<polygon points="${q.map(pt).join(' ')}" fill="#0c0f16" stroke="#0c0f16" stroke-width=".12" stroke-linejoin="round"/>`};
  base(P(-1.5,-1.5,-1.5),P(1.5,-1.5,-1.5),P(1.5,-1.5,1.5),P(-1.5,-1.5,1.5));
  base(P(-1.5,-1.5,1.5),P(1.5,-1.5,1.5),P(1.5,1.5,1.5),P(-1.5,1.5,1.5));
  base(P(1.5,-1.5,1.5),P(1.5,-1.5,-1.5),P(1.5,1.5,-1.5),P(1.5,1.5,1.5));
  const cell=(q,col)=>{const m=[0,1].map(i=>q.reduce((s,p)=>s+p[i],0)/4);
    o+=`<polygon points="${q.map(p=>pt([m[0]+(p[0]-m[0])*.84,m[1]+(p[1]-m[1])*.84])).join(' ')}" fill="${col}" stroke="${col}" stroke-width=".1" stroke-linejoin="round"/>`};
  for(let r=0;r<3;r++)for(let c=0;c<3;c++){
    const x=c-1,z=r-1,y=r-1,zr=1-c;
    cell([P(x-.5,-1.5,z-.5),P(x+.5,-1.5,z-.5),P(x+.5,-1.5,z+.5),P(x-.5,-1.5,z+.5)],U[r][c]);
    cell([P(x-.5,y-.5,1.5),P(x+.5,y-.5,1.5),P(x+.5,y+.5,1.5),P(x-.5,y+.5,1.5)],F[r][c]);
    cell([P(1.5,y-.5,zr-.5),P(1.5,y-.5,zr+.5),P(1.5,y+.5,zr+.5),P(1.5,y+.5,zr-.5)],R[r][c])}
  return a._svg=`<svg viewBox="-2.75 -3.1 5.5 6.2" aria-hidden="true">${o}</svg>`}
const LVMETA={
 n1:{n:'1',name:'N1 · Débutant',sub:'Les bases : mouvements, croix, couronne et face jaune'},
 cfop:{n:'2',name:'CFOP · 2-Look',sub:'Cross, les 41 cas F2L, puis OLL et PLL en deux temps'},
 adv:{n:'3',name:'Avancé · Pro',sub:'X-Cross, F2L avancés, PLL et OLL complets'}};
const LABEL={ok:'C’est bon',learn:'J’apprends',none:'À découvrir'};
// une leçon = une catégorie ; le parcours les enchaîne dans l'ordre N1 -> CFOP -> Avancé
const LESSONS=[];
Object.keys(LVMETA).forEach(lv=>COURSES[lv].cats.forEach(c=>LESSONS.push({id:c.id,lv,name:c.name,tip:c.tip,algos:COURSES[lv].algos.filter(a=>a.cat===c.id)})));
LESSONS.forEach((l,i)=>l.i=i);
const lessonState=l=>{const o=cnt(l.algos);return o===l.algos.length?'ok':(o||cntL(l.algos))?'learn':'none'};
let curLesson=null;

function tileHTML(a){
  const v=stOf(a),f=favs.has(a.id);
  return `<div class="tile st-${v}" data-k="${a.k}">${f?'<span class="tile-star">★</span>':''}
    <button class="tile-open" data-act="open" aria-label="Voir l’aperçu : ${a.title}"><span class="tile-cube">${miniSVG(a)}</span><span class="tile-t">${a.title}</span><span class="tile-s">${a.tag}</span></button>
    <div class="tile-b"><button class="s-learn${v==='learn'?' on':''}" data-act="learn" aria-pressed="${v==='learn'}" aria-label="J’apprends : ${a.title}">✎</button><button class="s-ok${v==='ok'?' on':''}" data-act="ok" aria-pressed="${v==='ok'}" aria-label="C’est bon : ${a.title}">✓</button></div></div>`}

// ----- parcours : une carte linéaire, on avance leçon après leçon -----
const WAVE=[50,70,76,70,50,30,24,30],SP=126;
function renderMap(){
  const T=ALL.length,ok=cnt(ALL),le=cntL(ALL),cur=LESSONS.find(l=>lessonState(l)!=='ok');
  $('#mapSum').innerHTML=`<div class="pline" style="margin-bottom:10px"><div class="pbar"><i style="width:${ok/T*100}%;background:var(--tob)"></i><i style="width:${le/T*100}%;background:var(--tlb)"></i></div><span><b>${ok}/${T}</b> maîtrisés</span></div>
    <div class="legend"><span><i class="lg-n"></i>À faire</span><span><i class="lg-l"></i>En cours</span><span><i class="lg-o"></i>Terminé</span></div>
    <div class="btns" style="margin-top:12px"><button class="btn" id="bFavs">⭐ Mes favoris${favs.size?' ('+favs.size+')':''}</button>${cur?`<button class="btn alt" data-l="${cur.id}">▶ Continuer</button>`:''}<button class="btn alt" id="bProgRst" style="margin-left:auto">Réinitialiser</button></div>`;
  $('#map').innerHTML=Object.keys(LVMETA).map(lv=>{
    const ls=LESSONS.filter(l=>l.lv===lv),m=LVMETA[lv],H=ls.length*SP+8;
    const pts=ls.map((l,i)=>[WAVE[i%8],i*SP+40]);
    const segs=pts.slice(1).map((p,i)=>{const a=pts[i],my=(a[1]+p[1])/2;return `<path d="M${a[0]} ${a[1]} C${a[0]} ${my},${p[0]} ${my},${p[0]} ${p[1]}" class="${lessonState(ls[i])==='ok'?'done':''}"/>`}).join('');
    const nodes=ls.map((l,i)=>{
      const s=lessonState(l),n=l.algos.length||1,o=cnt(l.algos),e=cntL(l.algos),A=o/n*100,B=A+e/n*100;
      return `<button class="pnode st-${s}${cur===l?' cur':''}" style="left:${pts[i][0]}%;top:${pts[i][1]-38}px" data-l="${l.id}" aria-label="${l.name} : ${o} sur ${n} validés">
        <span class="ring" style="background:conic-gradient(var(--tob) 0 ${A}%,var(--tlb) ${A}% ${B}%,var(--tnb) ${B}% 100%)"><span class="core">${s==='ok'?'✓':i+1}</span></span>
        <span class="plabel">${l.name}</span><span class="pcount">${o}/${l.algos.length}</span></button>`}).join('');
    return `<div class="lv-banner"><span class="hub-n">${m.n}</span><div><b>${m.name}</b><small>${m.sub}</small></div></div>
      <div class="pmap" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${segs}</svg>${nodes}</div>`}).join('');
}
// ----- page d'une leçon -----
function renderLesson(){
  const l=LESSONS.find(x=>x.id===curLesson);if(!l)return;
  const o=cnt(l.algos),all=o===l.algos.length,prev=LESSONS[l.i-1],next=LESSONS[l.i+1];
  $('#lsTitle').textContent=l.name;
  $('#lsSub').textContent=LVMETA[l.lv].name+' · leçon '+(l.i+1)+' sur '+LESSONS.length+' · '+o+'/'+l.algos.length+' validés';
  $('#lsTip').innerHTML=l.tip;
  $('#lsTiles').innerHTML=l.algos.map(tileHTML).join('');
  $('#lsNav').innerHTML=`<button class="btn ${all?'alt':''}" data-all="1">${all?'↺ Tout décocher':'✓ Tout marquer « C’est bon »'}</button>
    <div class="ls-pn">${prev?`<button class="btn alt" data-go="${prev.id}">‹ Précédente</button>`:'<span></span>'}${next?`<button class="btn" data-go="${next.id}">Suivante ›</button>`:'<span></span>'}</div>`;
}
function renderFav(){
  const l=ALL.filter(a=>favs.has(a.id));
  $('#favCount').textContent=l.length?l.length+' cas':'';
  $('#favGrid').innerHTML=l.length?l.map(tileHTML).join(''):`<div class="none-msg">Aucun favori pour l’instant.<br>Ouvre un cas dans une leçon et appuie sur ☆ pour le retrouver ici.</div>`}
function tileClick(e){
  const b=e.target.closest('button[data-act]');if(!b)return;
  const t=b.closest('.tile'),a=ALL[+t.dataset.k];if(!a)return;
  if(b.dataset.act==='open'){
    location.hash=t.closest('#favGrid')?'cours/favoris/'+a.k:'cours/'+a.cat+'/'+a.k;
  }
  else setProg(a,b.dataset.act)} // ✎ = J'apprends, ✓ = C'est bon, sans ouvrir l'aperçu
$('#map').onclick=e=>{const b=e.target.closest('[data-l]');if(b)location.hash='cours/'+b.dataset.l};
$('#mapSum').onclick=e=>{
  const b=e.target.closest('[data-l]');if(b){location.hash='cours/'+b.dataset.l;return}
  if(e.target.closest('#bFavs'))location.hash='cours/favoris';
  if(e.target.id==='bProgRst'&&confirm('Effacer toute ta progression (les favoris sont conservés) ?')){prog={};store();refresh()}};
$('#lsTiles').onclick=tileClick;$('#favGrid').onclick=tileClick;
$('#lsBack').onclick=()=>{location.hash='cours'};$('#favBack').onclick=()=>{location.hash='cours'};
$('#lsNav').onclick=e=>{
  const g=e.target.closest('[data-go]');if(g){location.hash='cours/'+g.dataset.go;return}
  if(e.target.closest('[data-all]')){const l=LESSONS.find(x=>x.id===curLesson),all=cnt(l.algos)===l.algos.length;l.algos.forEach(a=>{if(all)delete prog[a.id];else prog[a.id]='ok'});store();refresh()}};

const C2=makeCube($('#stage2'),o=>$('#dOk').classList.toggle('on',o.hist.length>0&&(demo.algo?.lv==='cfop'?cfopStateSolved(demo.algo,o.cubies):o.solved())));
let demoCtx=[];
let caseReturn='#cours';
const F2L_SOURCE_CASES={
 A1:18,A2:17,A3:24,A4:23,B1:21,B2:20,B3:22,B4:19,
 C1:1,C2:11,C3:13,C4:15,D1:3,D2:7,D3:5,D4:9,
 E1:2,E2:12,E3:16,E4:14,F1:4,F2:8,F3:6,F4:10,
 G1:28,G2:29,G3:26,G4:25,G5:27,G6:30,
 H1:31,H2:32,H3:33,H4:34,H5:35,H6:36,
 I1:38,I2:40,I3:37,I4:39,I5:41
};
const OLL_SOURCE_CASES={
 'Ligne horizontale':45,
 'Point (Aucune arête jaune)':2,
 'Sune':27,
 'H (Double phares)':21,
 'Pi (Croix + 2 phares à gauche)':22,
 'Headlights / U (Phares devant)':23,
 'Caméléon / T':24
};
const CURATED_VARIANTS={
 'Insertion adjacente rapide':[
  {name:'Min2Phase · alternative calculée',seq:"L R' L' F D' R"}
 ],
 'Arête opposée inversée':[
  {name:'Min2Phase · alternative calculée',seq:"B F B' R' D' R F2"}
 ],
 'Exemple complet 6 mouvements':[
  {name:'Min2Phase · alternative calculée',seq:"R' F U' L R F' D' R2"}
 ],
 'Petit L (en haut à gauche)':[
  {name:'CuberPal · autre prise en main',seq:"U2 f R U R' U' f'"}
 ],
 'Anti-Sune':[
  {name:'CuberPal',seq:"U' R' U' R U' R' U2 R"}
 ],
 'Bowtie / L (Nœud papillon)':[
  {name:'CuberPal',seq:"U' F R' F' r U R U' r'"}
 ],
 'PLL T (Phares à gauche)':[
  {name:'CuberPal',seq:"R2 U R2 U' R2 U' D R2 U' R2 U R2 D'"}
 ],
 'PLL Y (Coins en diagonale)':[
  {name:'CuberPal',seq:"F R' F R2 U' R' U' R U R' F' R U R' U' F'"}
 ],
 'PLL Ua (Cycle anti-horaire)':[
  {name:'CuberPal',seq:"M2 U M U2 M' U M2"}
 ],
 'PLL Ub (Cycle horaire)':[
  {name:'CuberPal',seq:"M2 U' M U2 M' U' M2"}
 ],
 'PLL H (Échange opposé)':[
  {name:'CuberPal',seq:"R2 U2 R U2 R2 U2 R2 U2 R U2 R2"}
 ],
 'PLL Z (Échange adjacent)':[
  {name:'CuberPal',seq:"R' U' R U' R U R U' R' U R U R2 U' R'"}
 ]
};
const VARIANT_CACHE_TTL=24*60*60*1000;
const VARIANT_ERROR_TTL=5*60*1000;
const variantLoads={};
function variantSourceFor(algo){
  if(algo.lv!=='cfop')return null;
  if(algo.cat.startsWith('f2l_')){
    const match=algo.title.match(/^Cas ([A-I]\d+)$/),number=match&&F2L_SOURCE_CASES[match[1]];
    return number?{category:'F2L',number}:null;
  }
  if(algo.cat==='c_oll'){
    const number=OLL_SOURCE_CASES[algo.title];
    return number?{category:'OLL',number}:null;
  }
  return null;
}
function validSequence(sequence){
  const tokens=sequence.trim().split(/\s+/);
  return tokens.length>0&&tokens.every(token=>/^[RLUDFBMESrludfbxyz](?:2|')?$/.test(token));
}
function stateAfterCase(algo,sequence){
  return stateOf([...expandSeq(algo.seq).reverse().map(inv),...expandSeq(sequence)]);
}
function homePosition(index){return [Math.floor(index/9)-1,Math.floor(index/3)%3-1,index%3-1]}
function cubieAtHome(cubie,home){
  return cubie.p.every((position,axis)=>position===home[axis])&&cubie.st.every(([normal,color])=>COL[app(cubie.R,normal).map(Math.round).join()]===color);
}
function bottomLayersSolved(cubies){
  return cubies.every((cubie,index)=>{
    const home=homePosition(index);
    return home[1]<0||cubieAtHome(cubie,home);
  });
}
function cubeSolved(cubies){return cubies.every((cubie,index)=>cubieAtHome(cubie,homePosition(index)))}
function turnCubies(cubies,move){
  const [axis,layer,direction]=MV[move[0]],turns=move.endsWith('2')?2:1,sign=move.endsWith("'")?-1:1;
  const rotation=rot(axis,direction*sign*turns*Math.PI/2);
  return cubies.map(cubie=>{
    const copy={p:cubie.p.slice(),R:cubie.R.map(row=>row.slice()),st:cubie.st.map(([normal,color])=>[normal,color])};
    if(Math.round(copy.p[axis])===layer){
      copy.R=rnd(mul(rotation,copy.R));
      copy.p=app(rotation,copy.p).map(Math.round);
    }
    return copy;
  });
}
function cubeSolvedWithAuf(cubies){
  return ["","U","U'","U2"].some(auf=>cubeSolved(auf?turnCubies(cubies,auf):cubies));
}
function whiteCrossSolved(cubies){
  return cubies.every((cubie,index)=>{
    const home=homePosition(index);
    return cubie.st.length!==2||!cubie.st.some(([,color])=>color==='#f4f4f0')||home[1]!==1||cubieAtHome(cubie,home);
  });
}
function ollSolved(algo,cubies){
  const edgesOnly=/Ligne|Petit L|Point/.test(algo.title);
  return bottomLayersSolved(cubies)&&cubies
    .filter(cubie=>edgesOnly?cubie.st.length===2:cubie.st.some(([,color])=>color==='#ffd23a'))
    .every(cubie=>cubie.st.filter(([,color])=>color==='#ffd23a')
      .every(([normal])=>app(cubie.R,normal).map(Math.round).join()==='0,-1,0'));
}
function cfopStateSolved(algo,cubies){
  if(algo.cat==='c_cross')return whiteCrossSolved(cubies);
  if(algo.cat.startsWith('f2l_'))return bottomLayersSolved(cubies);
  if(algo.cat==='c_oll')return ollSolved(algo,cubies);
  if(algo.cat==='c_pll')return cubeSolvedWithAuf(cubies);
  return cubeSolved(cubies);
}
function validCfopVariant(algo,sequence){
  if(!validSequence(sequence))return false;
  return cfopStateSolved(algo,stateAfterCase(algo,sequence));
}
function moveScore(sequence){
  return sequence.split(/\s+/).reduce((score,move)=>{
    if(/^[xyz]/.test(move))return score+3;
    if(/^[MES]$/.test(move))return score+1.5;
    if(/^[rludfb]/.test(move))return score+1.4;
    return score+1;
  },0);
}
function choicesFor(algo){
  const choices=[{name:'Algorithme de référence',seq:algo.seq}],seen=new Set([algo.seq]);
  const automatic=[...(suggestionCache[algo.id]?.items||[]),...(CURATED_VARIANTS[algo.title]||[])];
  for(const choice of [...automatic,...(variants[algo.id]||[])]){
    if(!choice||typeof choice.seq!=='string'||seen.has(choice.seq)||!validCfopVariant(algo,choice.seq))continue;
    seen.add(choice.seq);
    choices.push(choice);
  }
  return choices;
}
function renderVariantSelect(algo,selectedSeq){
  const select=$('#variantSelect'),choices=choicesFor(algo);
  select.replaceChildren();
  choices.forEach((v,i)=>{
    const option=document.createElement('option');
    option.value=String(i);
    option.textContent=`${v.name} · ${v.seq.split(/\s+/).length} mouvements`;
    select.appendChild(option);
  });
  select.value=String(Math.max(0,choices.findIndex(v=>v.seq===selectedSeq)));
}
function generatedSolverVariant(algo){
  const scrambled=stateOf(expandSeq(algo.seq).reverse().map(inv));
  const answer=min2phase.solve(faceletsOf(scrambled));
  if(/^Error/.test(answer))throw new Error('Le solveur intégré a échoué : '+answer);
  const seq=answer.trim().split(/\s+/).filter(Boolean).join(' ');
  if(!seq||!validCfopVariant(algo,seq))throw new Error('La solution calculée ne valide pas cette étape CFOP.');
  return seq===algo.seq?[]:[{name:'Solution calculée · solveur intégré',seq}];
}
async function fetchVariantHtml(url){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  try{
    let response;
    try{response=await fetch(url,{signal:controller.signal})}catch(error){throw new Error('Connexion à SpeedCubeDB impossible : '+error)}
    if(!response.ok)throw new Error('SpeedCubeDB a répondu avec le statut '+response.status+'.');
    try{return await response.text()}catch(error){throw new Error('Lecture de la réponse SpeedCubeDB impossible : '+error)}
  }finally{clearTimeout(timeout)}
}
function updateVariantChoices(algo,message){
  if(demo.algo!==algo)return;
  const previous=demo.variantSeq,preferred=variantChoice[algo.id]||previous,choices=choicesFor(algo);
  renderVariantSelect(algo,preferred);
  const selected=choices.findIndex(choice=>choice.seq===preferred);
  if(selected>=0&&preferred!==previous)selectVariant(selected);
  $('#variantMessage').textContent=message;
}
async function loadCfopSuggestions(algo){
  const source=variantSourceFor(algo);
  if(!source)return;
  const cached=suggestionCache[algo.id];
  if(cached&&cached.expiresAt>Date.now()){
    const message=cached.networkError
      ?cached.items.length?'SpeedCubeDB est indisponible ; une solution du solveur intégré est proposée.':'SpeedCubeDB est indisponible ; les algorithmes enregistrés restent disponibles.'
      :cached.items.some(item=>item.name.startsWith('Solution calculée'))
        ?'Aucune variante externe vérifiée pour ce cas : une solution a été calculée par le solveur intégré.'
        :cached.items.length?`${cached.items.length} variante${cached.items.length>1?'s':''} SpeedCubeDB vérifiée${cached.items.length>1?'s':''}.`
          :'Aucune variante SpeedCubeDB vérifiée pour ce cas. La référence et tes variantes restent disponibles.';
    updateVariantChoices(algo,message);
    return;
  }
  if(variantLoads[algo.id])return variantLoads[algo.id];
  const url='https://www.speedcubedb.com/category.algs.php?'+new URLSearchParams({
    algname:`${source.category} ${source.number}`,d:'0',cat:source.category
  });
  variantLoads[algo.id]=(async()=>{
    if(demo.algo===algo)$('#variantMessage').textContent='Recherche de variantes CFOP…';
    try{
      const html=await fetchVariantHtml(url);
      const doc=new DOMParser().parseFromString(html,'text/html');
      const sequences=[...doc.querySelectorAll('.formatted-alg')]
        .map(element=>element.textContent.trim().replace(/[()]/g,'').replace(/\s+/g,' '))
        .filter(sequence=>validSequence(sequence)&&sequence.split(/\s+/).length<=24&&sequence!==algo.seq)
        .filter(sequence=>validCfopVariant(algo,sequence));
      const unique=[...new Set(sequences)];
      const items=unique.sort((a,b)=>moveScore(a)-moveScore(b)||a.split(/\s+/).length-b.split(/\s+/).length)
        .slice(0,5).map(seq=>({name:'SpeedCubeDB',seq}));
      if(!items.length&&algo.cat.startsWith('f2l_'))items.push(...generatedSolverVariant(algo));
      suggestionCache[algo.id]={expiresAt:Date.now()+VARIANT_CACHE_TTL,items};
      store();
      const message=items.some(item=>item.name.startsWith('Solution calculée'))
        ?'Aucune variante externe vérifiée pour ce cas : une solution a été calculée par le solveur intégré.'
        :items.length?`${items.length} variante${items.length>1?'s':''} SpeedCubeDB vérifiée${items.length>1?'s':''}.`
          :'Aucune variante SpeedCubeDB vérifiée pour ce cas. La référence et tes variantes restent disponibles.';
      updateVariantChoices(algo,message);
    }catch(error){
      console.warn('Chargement des variantes CFOP impossible.',error);
      let items=[],solverError='';
      if(algo.cat.startsWith('f2l_')){
        try{items=generatedSolverVariant(algo)}catch(fallbackError){
          solverError=' Le solveur intégré a également échoué : '+fallbackError.message;
          console.warn('Calcul de la solution F2L de secours impossible.',fallbackError);
        }
      }
      suggestionCache[algo.id]={expiresAt:Date.now()+VARIANT_ERROR_TTL,items,networkError:true};
      store();
      const message=items.length
        ?'SpeedCubeDB est indisponible ; une solution du solveur intégré est proposée.'
        :'SpeedCubeDB est indisponible ; la référence et tes variantes restent disponibles.'+solverError;
      updateVariantChoices(algo,message);
    }finally{
      delete variantLoads[algo.id];
    }
  })();
  return variantLoads[algo.id];
}
const pieceKey=cubie=>cubie.st.map(([,color])=>color).sort().join('|');
function movedPieces(sequence){
  return new Set(stateOf(expandSeq(sequence)).flatMap((cubie,i)=>{
    const home=[Math.floor(i/9)-1,Math.floor(i%9/3)-1,i%3-1];
    return cubie.p.some((position,axis)=>position!==home[axis])?[pieceKey(cubie)]:[];
  }));
}
function focusForCase(algo,cubie){
  const colors=cubie.st.map(([,color])=>color),has=color=>colors.includes(color);
  const piece=(...wanted)=>colors.length===wanted.length&&wanted.every(has);
  const white='#f4f4f0',yellow='#ffd23a',green='#1fb26b',orange='#ff8a2a';
  if(algo.tag.startsWith('X-Cross')){
    return colors.length===2&&has(white)||piece(white,green,orange)||piece(green,orange);
  }
  if(algo.cat.startsWith('f2l_')||algo.cat==='c_f2l'||algo.cat==='a_xcross'){
    return piece(white,green,orange)||piece(green,orange);
  }
  if(algo.cat==='c_cross'||/Cross|Croix/i.test(algo.tag+' '+algo.title)){
    return colors.length===2&&has(white);
  }
  if(['c_oll','c_pll','a_oll','a_pll'].includes(algo.cat)){
    return has(yellow)&&colors.length>1;
  }
  if(algo.cat==='n1_jaune'){
    const edge=/arête|arêtes/i.test(algo.tag+' '+algo.title);
    return colors.length===(edge?2:3)&&has(yellow);
  }
  if(algo.cat==='n1_belge'){
    if(/2ème Couronne/.test(algo.tag))return colors.length===2&&!has(white)&&!has(yellow);
    return colors.length===3&&has(white);
  }
  return true;
}
function showCaseCube(algo,sequence){
  C2.build();
  C2.instant(expandSeq(algo.seq).reverse().map(inv));
  C2.hist=[];C2.changed();
  const moved=movedPieces(sequence);
  const focus=C2.cubies.filter(cubie=>focusForCase(algo,cubie));
  const changed=focus.filter(cubie=>moved.has(pieceKey(cubie)));
  const visible=new Set((changed.length?changed:focus).map(pieceKey));
  C2.highlight(cubie=>visible.has(pieceKey(cubie)));
}
function openDemo(algo,ctx){
  const choices=choicesFor(algo);
  const chosen=choices.find(v=>v.seq===variantChoice[algo.id])||choices[0];
  const d=demo={algo,idx:0,playing:false,tokens:chosen.seq.trim().split(/\s+/),variantSeq:chosen.seq};
  if(ctx)demoCtx=ctx;
  const cat=COURSES[algo.lv].cats.find(c=>c.id===algo.cat);
  $('#demoName').textContent=algo.title;
  $('#demoSub').textContent='('+algo.tag+')';
  $('#caseLevel').textContent=LVN[algo.lv]+' · '+(cat?cat.name:'');
  $('#caseTitle').textContent=algo.title;
  $('#dDesc').innerHTML='<small style="color:var(--mu)">'+LVN[algo.lv]+' · '+(cat?cat.name:'')+'</small><br>'+algo.desc;
  $('#dSeq').textContent=chosen.seq;
  const box=$('#variantBox');
  box.hidden=algo.lv!=='cfop';
  if(algo.lv==='cfop'){
    renderVariantSelect(algo,chosen.seq);
    $('#variantMessage').textContent='Choisis une variante ou ajoute la tienne. Tes choix restent enregistrés sur cet appareil.';
    void loadCfopSuggestions(algo);
  }
  syncCase();
  C2.resetView();
  showCaseCube(algo,chosen.seq);
  updateDemoMoves();
}

function updateDemoMoves(){
  if(!demo.algo)return;
  $('#demoMoves').innerHTML=demo.tokens.map((t,i)=>`<span class="${i===demo.idx&&demo.playing?'act':i<demo.idx?'done':''}">${t}</span>`).join('');
  $('#dPlay').textContent=demo.playing?'⏸ Pause':'▶ Animer';
  syncCase();
}

async function stepDemo(){
  if(!demo.algo)return;
  if(demo.idx>=demo.tokens.length){openDemo(demo.algo,demoCtx);return}
  const d=demo,spd=+$('#demoSpd').value||320,moves=expandSeq(d.tokens[d.idx]);
  updateDemoMoves();
  for(const m of moves){await C2.turn(m,spd,true)}
  if(d!==demo)return;
  demo.idx++;
  updateDemoMoves();
}

async function playDemo(){
  if(!demo.algo||demo.playing)return;
  if(demo.idx>=demo.tokens.length){const a=demo.algo;openDemo(a,demoCtx);playDemo();return}
  const d=demo;d.playing=true;
  updateDemoMoves();
  while(demo===d&&d.playing&&d.idx<d.tokens.length){
    await stepDemo();
    if(demo===d&&d.playing)await new Promise(r=>setTimeout(r,110));
  }
  if(demo===d){d.playing=false;updateDemoMoves()}
}

$('#dSetup').onclick=()=>{if(demo.algo)openDemo(demo.algo,false)};
$('#dStep').onclick=()=>{demo.playing=false;stepDemo()};
$('#dPlay').onclick=()=>{if(demo.playing){demo.playing=false;updateDemoMoves()}else playDemo()};
function syncCase(){
  if(!demo.algo)return;
  const a=demo.algo,v=stOf(a),f=favs.has(a.id);
  $('#dLearn').classList.toggle('on',v==='learn');$('#dOkB').classList.toggle('on',v==='ok');
  $('#dFavB').classList.toggle('on',f);$('#dFavB').textContent=f?'★':'☆';
  const i=demoCtx.indexOf(a);$('#dPrev').disabled=i<1;$('#dNext').disabled=i<0||i>=demoCtx.length-1}
function stepCase(d){const n=demoCtx[demoCtx.indexOf(demo.algo)+d];if(n){demo.playing=false;openDemo(n,demoCtx)}}
$('#dPrev').onclick=()=>stepCase(-1);$('#dNext').onclick=()=>stepCase(1);
function selectVariant(index){
  if(!demo.algo)return;
  const choice=choicesFor(demo.algo)[index];if(!choice)return;
  variantChoice[demo.algo.id]=choice.seq;store();
  demo.variantSeq=choice.seq;demo.tokens=choice.seq.trim().split(/\s+/);demo.idx=0;demo.playing=false;
  $('#dSeq').textContent=choice.seq;
  showCaseCube(demo.algo,choice.seq);
  updateDemoMoves();
}
$('#variantSelect').onchange=e=>selectVariant(+e.target.value);
function solvesCase(algo,sequence){
  return validCfopVariant(algo,sequence);
}
$('#variantForm').onsubmit=e=>{
  e.preventDefault();
  const name=$('#variantName').value.trim(),seq=$('#variantSeq').value.trim();
  if(!validSequence(seq)){$('#variantMessage').textContent='Séquence invalide : utilise les mouvements du cube, les tranches M/E/S, les mouvements larges ou les rotations x/y/z.';return}
  if(!solvesCase(demo.algo,seq)){$('#variantMessage').textContent='Cette variante ne résout pas ce cas. Vérifie la séquence.';return}
  const list=variants[demo.algo.id]||(variants[demo.algo.id]=[]);
  if(choicesFor(demo.algo).some(v=>v.seq===seq)){$('#variantMessage').textContent='Cette séquence est déjà dans la liste.';return}
  list.push({name:name||'Ma variante '+(list.length+1),seq});store();
  $('#variantName').value='';$('#variantSeq').value='';
  renderVariantSelect(demo.algo,seq);
  $('#variantMessage').textContent='Variante ajoutée. Compare-la avec les autres pour choisir celle qui te convient.';
  selectVariant(+$('#variantSelect').value);
};
$('#dLearn').onclick=()=>{if(demo.algo)setProg(demo.algo,'learn')};
$('#dOkB').onclick=()=>{if(demo.algo)setProg(demo.algo,'ok')};
$('#dFavB').onclick=()=>{if(demo.algo)toggleFav(demo.algo)};
$('#caseBack').onclick=()=>{demo.playing=false;location.hash=caseReturn};

