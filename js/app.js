/* L’Éclair du français — application (sans build, sans dépendance). */
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad3 = n => String(n).padStart(3, "0");
const store = {
  get(k){ try { return JSON.parse(localStorage.getItem("eclair." + k)); } catch { return null; } },
  set(k, v){ try { localStorage.setItem("eclair." + k, JSON.stringify(v)); } catch {} }
};
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Données (chargées à la demande) ---------- */
const cache = {};
const getJSON = url => cache[url] ||= window.eclairLocal ? Promise.resolve(eclairLocal[url]) : fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.json(); });
let LEVELS = [];
const level = id => LEVELS.find(l => l.id === id && !l.url);   // niveaux de cet aperçu
const levelHref = l => l.url || `#${l.id}`;                        // un niveau peut vivre dans un autre aperçu
const pageSrc = (lv, n, hd) => `pages/${lv}/${hd ? "hd" : "std"}/p${pad3(n)}.webp`;

/* ---------- Audio : un seul lecteur pour tout le site ---------- */
const audio = new Audio();
audio.preload = "none";
audio.addEventListener("error",()=>{
  $("audioStatus").textContent="Impossible de lire ce chant. Vérifie le fichier audio et réessaie.";
  $("audioStatus").hidden=false;
});
audio.addEventListener("playing",()=>{$("audioStatus").hidden=true});
let audioOwner = null;              // id de l'activité qui possède la piste
const audioListeners = new Set();
["play","pause","ended","timeupdate","seeked","loadedmetadata","ratechange"].forEach(ev =>
  audio.addEventListener(ev, () => audioListeners.forEach(f => f(ev))));
function loadTrack(id, src){
  if (audioOwner !== id || audio.error){ audio.pause(); audio.src = src; audioOwner = id; }
}
function stopAudio(){
  audio.pause();
  if (audio.src){ try { audio.currentTime = 0; } catch {} }
  document.body.classList.remove("playing");
}
audio.addEventListener("play", () => document.body.classList.add("playing"));
audio.addEventListener("pause", () => document.body.classList.remove("playing"));
audio.addEventListener("ended", () => document.body.classList.remove("playing"));

/* ---------- WebVTT ---------- */
function parseVTT(txt){
  const t = s => { const p = s.trim().split(":").map(Number); return p.length === 3 ? p[0]*3600 + p[1]*60 + p[2] : p[0]*60 + p[1]; };
  const cues = [];
  for (const block of txt.replace(/\r/g, "").split(/\n\n+/)){
    const lines = block.split("\n");
    const i = lines.findIndex(l => l.includes("-->"));
    if (i < 0) continue;
    const [a, b] = lines[i].split("-->");
    cues.push({ start: t(a), end: t(b.trim().split(/\s+/)[0]), text: lines.slice(i + 1).join(" ").trim() });
  }
  return cues;
}

/* ---------- Zoom / déplacement (page et images) ---------- */
function makeZoom(box, img, opts = {}){
  const S = { s: 1, x: 0, y: 0 };
  const max = opts.max || 4;
  const pts = new Map();
  let pinch = null, drag = null, lastTap = 0, swipe = null;
  const apply = () => {
    const w = box.clientWidth, h = box.clientHeight;
    S.x = Math.min(0, Math.max(w - w * S.s, S.x));
    S.y = Math.min(0, Math.max(h - h * S.s, S.y));
    img.style.transform = S.s === 1 ? "" : `translate(${S.x}px,${S.y}px) scale(${S.s})`;
    box.classList.toggle("zoomed", S.s > 1);
    opts.onChange?.(S.s);
  };
  const zoomAt = (ns, cx, cy) => {
    if (!Number.isFinite(ns))return;
    ns = Math.min(max, Math.max(1, ns));
    const r = box.getBoundingClientRect();
    const px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top;
    S.x = px - (px - S.x) * ns / S.s; S.y = py - (py - S.y) * ns / S.s; S.s = ns;
    if (ns === 1){ S.x = 0; S.y = 0; }
    apply();
  };
  box.addEventListener("pointerdown", e => {
    if (!e.target.closest?.(".hot")) box.setPointerCapture?.(e.pointerId);   // une zone touchable garde son clic
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2){
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: S.s }; drag = null; swipe = null;
    } else if (pts.size === 1){
      drag = { x: e.clientX, y: e.clientY, sx: S.x, sy: S.y };
      swipe = S.s === 1 ? { x: e.clientX, y: e.clientY, t: Date.now() } : null;
    }
  });
  box.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size === 2){
      const [a, b] = [...pts.values()];
      zoomAt(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (drag && S.s > 1){
      S.x = drag.sx + e.clientX - drag.x; S.y = drag.sy + e.clientY - drag.y; apply();
    }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (swipe && e.type === "pointerup"){
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - swipe.t < 1200) opts.onSwipe?.(dx < 0 ? 1 : -1);
      else if (Math.abs(dx) < 10 && Math.abs(dy) < 10){
        const now = Date.now();
        if (now - lastTap < 320){ zoomAt(S.s > 1 ? 1 : 2.2, e.clientX, e.clientY); lastTap = 0; }
        else lastTap = now;
      }
    } else if (e.type === "pointerup" && S.s > 1 && drag && Math.abs(e.clientX - drag.x) < 8 && Math.abs(e.clientY - drag.y) < 8){
      const now = Date.now();
      if (now - lastTap < 320){ zoomAt(1); lastTap = 0; } else lastTap = now;
    }
    if (!pts.size){ drag = null; swipe = null; }
  };
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", up);
  box.addEventListener("wheel", e => {
    if (!e.ctrlKey && S.s === 1) return;
    e.preventDefault();
    zoomAt(S.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY);
  }, { passive: false });
  addEventListener("resize", () => zoomAt(1));
  return { zoomAt, reset: () => zoomAt(1), get scale(){ return S.s; } };
}

/* ---------- Routeur ---------- */
const views = ["home", "reader", "activity"];
function show(view){
  const over = view === "activity" && !$("reader").hidden && !!R.lv;   // activité ouverte depuis la page
  views.forEach(v => $(v).hidden = v !== view && !(over && v === "reader"));
  document.querySelector(".top").inert=over;
  document.body.classList.toggle("over", over); $("reader").inert=over;
  document.body.classList.toggle("in-reader", view === "reader");
  document.body.classList.toggle("in-activity", view === "activity");
  document.querySelectorAll("#topNav a").forEach(a => a.removeAttribute("aria-current"));
}

// Conserver la liste et sa position, même si plusieurs niveaux sont disponibles.
let fromActivity=null, scrollBack=null;
document.addEventListener("click",event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
  const target=event.target.closest('a[href],button.hot');
  if(!target)return;
  if(target.classList.contains('backArrow')){
    if(fromActivity&&fromActivity.id===location.hash.slice(1)){
      event.preventDefault();
      scrollBack=fromActivity;
      history.back();
    }
    return;
  }
  const id=target.hash?.slice(1)||target.dataset.id||"";
  if(!/^(cp|ce1|ce2|cm1|cm2|ce6)-u[0-9]{2}-p[0-9]{3}-(oral|quiz|exercice|chant|poesie)$/.test(id))return;
  if(target.matches('button.k-chant'))return;
  if(!$("home").hidden||!$("reader").hidden){
    fromActivity={id,hash:location.hash,y:window.scrollY,home:!$("home").hidden,
      filter:store.get("filter"),origin:target.closest("#songs")?"songs":target.closest("#workshop")?"workshop":target.closest("#home")?"home":"reader"};
  }
},true);
function restorePosition(previous){
  requestAnimationFrame(()=>{
    if(previous.hash!==location.hash)return;
    scrollTo({top:previous.y,behavior:"instant"});
    const section=$(previous.origin);
    const button=section?.querySelector('a[href="#'+previous.id+'"],button[data-id="'+previous.id+'"]');
    if(button)button.focus({preventScroll:true});
  });
}
async function route(){
  const h = location.hash.slice(1);
  const previous=scrollBack?.hash===location.hash?scrollBack:null;
  scrollBack=null;
  if(previous?.home&&previous.filter)store.set("filter",previous.filter);
  $("audioStatus").hidden=true;
  if(document.fullscreenElement===$("reader")&&!/^(cp|ce1|ce2|cm1|cm2|ce6)(-p[0-9]{1,3})?$/.test(h)) document.exitFullscreen().catch(()=>{});

  stopAudio();
  stopSpeech();
  $("reader").inert=false;
  audio.defaultPlaybackRate=audio.playbackRate=1;

  hideMini();
  closeLightbox();
  $("toc").hidden = true;$("tocBtn").setAttribute("aria-expanded","false");
  if (!LEVELS.length) LEVELS = (await getJSON("data/levels.json")).filter(l => l.enabled !== false);   // un niveau apparaît dès que ses pages sont en ligne
  renderNav();
  let m;
  if (["","accueil","niveaux","chants","activites","main"].includes(h)){
    await renderHome();
    if (location.hash.slice(1)!==h) return;
    if(previous?.home){restorePosition(previous);return}
    const dest={niveaux:"levels",chants:"songs",activites:"workshop"}[h];
    if(dest) $(dest).scrollIntoView({behavior:reduceMotion?"instant":"smooth"}); else scrollTo({top:0,behavior:"instant"});
    return;
  }
  if ((m = h.match(/^(cp|ce1|ce2|cm1|cm2|ce6)(?:-p(\d{1,3}))?$/)) && level(m[1])){
    const saved = store.get("pos." + m[1]);
    await openReader(m[1], m[2] ? +m[2] : (saved || 1));
    if(previous&&!previous.home)restorePosition(previous);
    return;
  }
  if ((m = h.match(/^(cp|ce1|ce2|cm1|cm2|ce6)-u\d{2}-p\d{3}-[a-z]+$/)) && level(m[1])){
    const acts = await getJSON(level(m[1]).activities);
    const a = acts.find(x => x.id === h);
    if(location.hash.slice(1)!==h)return;
    if (a) return openActivity(a);
  }
  location.replace("#");
}
addEventListener("hashchange", route);

function renderNav(){
  $("topNav").innerHTML = LEVELS.map(l => `<a href="${esc(levelHref(l))}" data-lv="${l.id}">${esc(l.name)}</a>`).join("");
}

/* ---------- Accueil ---------- */
async function renderHome(){
  show("home");
  document.title = "L’Éclair du français – Manuels de français du CP au CE6";
  $("levelGrid").innerHTML = LEVELS.map(l => {
    const pos = +store.get("pos." + l.id) || 0, pct = pos ? Math.max(3, Math.round(pos / l.pages * 100)) : 0;
    const href = levelHref(l);
    return `
    <article class="shelf ${l.id}" aria-labelledby="sh-${l.id}">
      <a class="shelf-book" href="${esc(href)}" tabindex="-1" aria-hidden="true">
        <span class="b3d"><img src="${esc(l.cover)}" alt="" width="480" height="679"><i class="spine"></i><i class="leaves"></i></span>
      </a>
      <div class="shelf-info">
        <p class="shelf-grade">${esc(l.grade)}</p>
        <h3 id="sh-${l.id}">Manuel <b>${esc(l.name)}</b></h3>
        <ul class="shelf-stats" data-lv="${l.id}"><li><strong>${l.pages}</strong> pages</li><li><strong>6</strong> unités</li><li><strong>6</strong> chants</li></ul>
        ${pos ? `<div class="shelf-progress" role="img" aria-label="Lu jusqu’à la page ${pos} sur ${l.pages}"><span style="width:${pct}%"></span></div>
        <p class="shelf-where">Tu es à la page <strong>${pos}</strong></p>` : `<p class="shelf-where">Commence ta lecture à la première page.</p>`}
        <div class="shelf-units" data-lv="${l.id}"></div>
        <div class="shelf-actions">
          <a class="shelf-go" href="${esc(pos ? `#${l.id}-p${pad3(pos)}` : href)}"><svg class="ico" aria-hidden="true"><use href="#bookI"/></svg>${pos ? "Continuer la lecture" : "Lire le manuel"}</a>
          ${pos ? `<a class="shelf-alt" href="#${l.id}-p001">Depuis le début</a>` : ""}
        </div>
      </div>
    </article>`;
  }).join("");
  $("levelGrid").dataset.mv = "c"; // présentation « Panneaux » choisie
  // accès direct aux unités
  LEVELS.forEach(l => getJSON(l.toc).then(t => {
    const box = document.querySelector(`.shelf-units[data-lv="${l.id}"]`); if (!box || !t) return;
    box.innerHTML = t.units.map(u => `<a href="#${l.id}-p${pad3(u.start)}" aria-label="Unité ${u.n}, page ${u.start}">U${u.n}</a>`).join("");
  }).catch(() => {}));
  // nombre réel d’activités de chaque manuel
  LEVELS.forEach(l => getJSON(l.activities).then(acts => {
    const ul = document.querySelector(`.shelf-stats[data-lv="${l.id}"]`); if (!ul || !acts) return;
    const n = acts.filter(a => a.type !== "chant").length;
    if (n) ul.insertAdjacentHTML("beforeend", `<li><strong>${n}</strong> activités</li>`);
  }).catch(() => {}));
  document.querySelector(".hero-song").hidden = !level("cp");
  await renderSongs();
  const last = store.get("last");
  const lv = last && level(last.level);
  $("resume").hidden = $("resumeNote").hidden = !lv;
  $("openBook").hidden=!!lv;
  if (lv){
    $("resume").textContent="Reprendre · "+lv.name+" p. "+last.page;
    $("resume").href = `#${lv.id}-p${pad3(last.page)}`;
    $("resumeNote").textContent = `${lv.name}, page ${last.page}`;
  }
}
let work=[];
function updateWork(){
 const lv=$("pickLevel").value,u=+$("pickUnit").value,k=$("pickKind").value;
 const ls=work.filter(a=>a.level===lv&&a.unit===u&&(k==="all"||(k==="oral")===(a.type==="oral")));
 $("workList").innerHTML=ls.map(a=>`<a href="#${a.id}" class="workItem ${a.type}"><svg class="ico" aria-hidden="true"><use href="#${a.type==="oral"?"bookI":a.type==="poesie"?"musicI":"quizzI"}"/></svg><div><small>${a.type==="oral"?"Dialogue":esc(a.type==="exercice"?"Exercice":a.skill)} · p. ${a.pdfPage}</small><strong>${esc(a.title)}</strong></div></a>`).join("")||"<p>Choisis une autre unité.</p>";
 store.set('filter',[lv,u,k]);
}
for(const id of ['pickLevel','pickUnit','pickKind']) $(id).onchange=updateWork;
async function renderSongs(){
  const local = LEVELS.filter(l => !l.url);
  const lists = await Promise.all(local.map(l => getJSON(l.activities).catch(() => [])));
  work=lists.flat().filter(a=>a.type!=="chant");
  const [lv,unit,kind]=store.get('filter')||["cp",1,"all"];
  $("pickLevel").innerHTML=LEVELS.map(l=>`<option value="${l.id}">${l.name}</option>`).join("");
  $("pickUnit").innerHTML=[1,2,3,4,5,6].map(n=>`<option value="${n}">Unité ${n}</option>`).join("");
  $("pickLevel").value=lv;$("pickUnit").value=unit;$("pickKind").value=kind;updateWork();
  const songs = lists.flat().filter(a => a.type === "chant" && a.audio);
  $("songs").hidden = !songs.length;
  $("songGrid").innerHTML = songs.map(a => `
    <a class="listenCard" href="#${esc(a.id)}">
      <img src="${esc(a.art.small || a.art.src)}" alt="" loading="lazy">
      <div><strong>${esc(a.title)}</strong><span>${esc(level(a.level).name)} · Unité ${a.unit} · p. ${a.printedPage}</span></div><svg class="ico"><use href="#musicI"/></svg>
    </a>`).join("");
}
$("openBook").addEventListener("click", () => {
  $("levels").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });

});
const heroBtn = $("heroPlay");
heroBtn.addEventListener("click", async () => {
  const acts = await getJSON(level("cp").activities);
  const song = acts.find(a => a.id === "cp-u01-p008-chant");
  loadTrack(song.id, song.audio);
  if (audio.paused){ if (audio.ended) audio.currentTime = 0; audio.play().catch(() => {}); }
  else audio.pause();
});
audioListeners.add(() => {
  const on = audioOwner === "cp-u01-p008-chant" && !audio.paused;
  heroBtn.setAttribute("aria-pressed", on);
  $("heroPlayLabel").textContent = on ? "Pause" : "Écouter le chant";
});

/* ---------- Lecteur ---------- */
const R = { lv: null, page: 1, toc: null, acts: [], read: {}, hdLoaded: false, imgCache: new Map() };
function preload(src){
  if (R.imgCache.has(src)) return R.imgCache.get(src);
  const im = new Image(); im.decoding = "async"; im.src = src;
  R.imgCache.set(src, im);
  if (R.imgCache.size > 8) R.imgCache.delete(R.imgCache.keys().next().value);   // petit cache
  return im;
}
function sectionOf(n){
  const t = R.toc; if (!t) return null;
  const u = t.units.find(u => n >= u.start && n <= u.end);
  if (!u) return { unit: null, entry: [...t.front, ...(t.back || [])].filter(e => e.page <= n).pop() };
  const entry = u.entries.filter(e => e.page <= n).pop();
  return { unit: u, entry };
}
const port = $("pagePort"), paper = $("stage");
let viewSize=store.get("pageView")==="fit"?"fit":"read", ratio=1, baseWidth=0;
let paintFrame=0, navigation=0;
function pageMetrics(){
  const style=getComputedStyle(port);
  const available=port.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
  const height=port.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
  const read=Math.min(available,Math.max(920,Math.min(1140,innerWidth*.72)));
  return {read,fit:Math.min(available,height*2001/2830),height};
}
function upgradeImage(){
  if(!R.lv||R.hdLoaded||!$("pageLoading").hidden||paper.clientWidth*devicePixelRatio<810)return;
  const id=R.lv,n=R.page;
  R.hdLoaded=true;
  const high=preload(pageSrc(id,n,true));
  high.decode().then(()=>{
    if(R.lv===id&&R.page===n&&high.naturalWidth)$("pageImg").src=high.src;
  }).catch(()=>{if(R.lv===id&&R.page===n)R.hdLoaded=false});
}
function positionOnPaper(x,y){
  const rect=paper.getBoundingClientRect(),p=port.getBoundingClientRect();
  x??=p.left+p.width/2; y??=p.top+p.height/2;
  return {u:(x-rect.left)/rect.width,v:(y-rect.top)/rect.height,x:x-p.left,y:y-p.top};
}
function sizePage(anchor){
  if(!R.lv||$("reader").hidden||!port.clientWidth)return;
  const {read,fit,height}=pageMetrics();
  baseWidth=read;
  const width=viewSize==="fit"?fit:baseWidth*ratio;
  paper.style.setProperty("--pageWidth",Math.max(1,Math.floor(width))+"px");
  paper.style.marginTop=Math.max(0,Math.floor((height-paper.clientHeight)/2))+"px";
  port.classList.toggle("can-pan",port.scrollWidth>port.clientWidth+1);
  if(anchor&&viewSize!=="fit"){
    const r=paper.getBoundingClientRect(),p=port.getBoundingClientRect();
    port.scrollLeft+=r.left-p.left+anchor.u*r.width-anchor.x;
    port.scrollTop+=r.top-p.top+anchor.v*r.height-anchor.y;
  }else{
    port.scrollTop=0;
    port.scrollLeft=(port.scrollWidth-port.clientWidth)/2;
  }
  $("zoomLabel").textContent=Math.round(width/baseWidth*100)+" %";
  $("readMode").setAttribute("aria-pressed",viewSize==="read"&&ratio===1);
  $("fitMode").setAttribute("aria-pressed",viewSize==="fit");
  $("zoomOut").disabled=width<=Math.min(fit,read*.7)+1;
  $("zoomIn").disabled=width>=baseWidth*3-.5;
  upgradeImage();
}
function chooseMode(mode){
  viewSize=mode;ratio=1;store.set("pageView",mode);sizePage();
}
function magnify(scale,x,y,focus){
  if(!baseWidth||!Number.isFinite(scale))return;
  const {read,fit}=pageMetrics();
  const lower=Math.min(fit/read,.7);
  const anchor=focus||positionOnPaper(x,y);
  ratio=Math.min(3,Math.max(lower,scale));
  if(Math.abs(ratio-1)<.015)ratio=1;
  viewSize=Math.abs(ratio-fit/read)<.01&&ratio<1?"fit":"read";
  sizePage(anchor);
}
function zoomBy(k,x,y){magnify(paper.clientWidth/baseWidth*k,x,y)}
function resizeReading(){
  if(!R.lv||$("reader").hidden)return;
  cancelAnimationFrame(paintFrame);
  paintFrame=requestAnimationFrame(()=>{
    const anchor=positionOnPaper(undefined,port.getBoundingClientRect().top);
    sizePage(anchor);
  });
}
new ResizeObserver(resizeReading).observe(port);
$("readMode").onclick=()=>chooseMode("read");
$("fitMode").onclick=()=>chooseMode("fit");
$("zoomReset").onclick=()=>chooseMode("read");
$("zoomOut").onclick=()=>zoomBy(1/1.25);
$("zoomIn").onclick=()=>zoomBy(1.25);
port.addEventListener("wheel",e=>{
  if(!e.ctrlKey||!e.deltaY)return;
  e.preventDefault();zoomBy(e.deltaY<0?1.1:1/1.1,e.clientX,e.clientY);
},{passive:false});

function presentPage(lv,page,dir){
  const token=++navigation;
  const img=$("pageImg"),load=$("pageLoading");
  paper.getAnimations().forEach(a=>a.cancel());
  R.hdLoaded=false;
  img.alt="Manuel "+lv.name+", page "+page;
  img.style.visibility="hidden";
  load.textContent="Chargement…";load.hidden=false;
  sizePage();
  const entry=preload(pageSrc(lv.id,page));
  function display(){
    if(token!==navigation)return;
    if(!entry.naturalWidth){
      load.textContent="Page indisponible. Vérifie la connexion.";
      return;
    }
    img.src=entry.src;
    img.style.visibility="visible";load.hidden=true;
    if(dir&&!reduceMotion)paper.animate([
      {transform:"translateX("+dir*42+"%)",opacity:.28},
      {transform:"translateX(0)",opacity:1}
    ],{duration:300,easing:"cubic-bezier(.18,.8,.25,1)"});
    upgradeImage();
    if(!navigator.connection?.saveData){
      if(page<lv.pages)preload(pageSrc(lv.id,page+1));
      if(page>1)preload(pageSrc(lv.id,page-1));
    }
  }
  if(entry.complete&&entry.naturalWidth)display();
  else entry.decode().then(display,display);
}
async function openReader(lvId, page){
  const original=location.hash;
  const lv=level(lvId),oldPage=R.page;
  const continuing=R.lv===lvId&&!$("reader").hidden;
  const samePage=continuing&&oldPage===page&&R.toc;
  show("reader");
  document.querySelector('#topNav a[data-lv="'+lvId+'"]')?.setAttribute("aria-current","page");
  if(R.lv!==lvId||!R.toc){
    R.lv=lvId;R.toc=null;R.acts=[];R.read={};R.imgCache.clear();
    const result=await Promise.all([getJSON(lv.toc).catch(()=>null),getJSON(lv.activities).catch(()=>[]),lv.read?getJSON(lv.read).catch(()=>({})):{}]);
    if(lvId!==R.lv||$("reader").hidden||location.hash!==original)return;
    [R.toc,R.acts,R.read]=result;
    renderToc();
    $("bookLevels").innerHTML=LEVELS.map(l=>'<a href="'+esc(levelHref(l))+'" '+(l.id===lvId?'aria-current="page"':'')+'>'+esc(l.name)+'</a>').join("");
  }
  page=Math.min(lv.pages,Math.max(1,page|0));
  R.page=page;
  store.set("pos."+lvId,page);
  store.set("last",{level:lvId,page});
  const want=lvId+"-p"+pad3(page);
  if(location.hash.slice(1)!==want){try{history.replaceState(null,"","#"+want)}catch{location.replace("#"+want)}}
  document.title=lv.name+", page "+page+" · L’Éclair du français";
  const sec=sectionOf(page);
  $("readerLevel").textContent=lv.name+(sec?.unit?" · U"+sec.unit.n:"");
  $("readerLevel").setAttribute("aria-label",lv.name+(sec?.unit?" · Unité "+sec.unit.n:""));
  $("readerTitle").textContent=sec?.entry?.title||sec?.entry?.label||"Manuel de français";
  $("readerTitle").title=$("readerTitle").textContent;
  $("pageInput").value=page;
  $("pageTotal").textContent="/ "+lv.pages;
  $("bookSeek").max=lv.pages;$("bookSeek").value=page;
  $("bookSeek").setAttribute("aria-valuetext","Page "+page+" sur "+lv.pages);
  $("peekPage").hidden=true;
  $("prevPage").disabled=page<=1;
  $("nextPage").disabled=page>=lv.pages;
  if(!samePage){
    if(!continuing)ratio=1;
    presentPage(lv,page,continuing?Math.sign(page-oldPage):0);
    renderHot();
  }else if(!$("pageLoading").hidden){
    presentPage(lv,page,0);
  }
  scrollTo({top:0,behavior:"instant"});
  markToc();
}
function renderHot(){
  $("stage").querySelectorAll(".hot").forEach(b => b.remove());
  const here=R.acts.filter(a=>a.pdfPage===R.page),hasRead=!!(R.read?.[R.page]||[]).length;
  $("pageTools").hidden=!here.length&&!hasRead;
  $("pageTools").innerHTML=here.map(a=>{
    const chant=a.type==="chant",oral=a.type==="oral",poem=a.type==="poesie";
    const label=chant?(a.audio?"Chant et paroles":"Lire le chant"):oral?"Dialogue":poem?"Écouter la poésie":"Je m’entraîne";
    const icon=chant||poem?"musicI":oral?"bookI":"quizzI";
    return `<a class="btn btn-small ${chant?"btn-gold":""}" href="#${a.id}"><svg class="r-icon" aria-hidden="true"><use href="#${icon}"/></svg>${label}</a>`;
  }).join("");
  if(hasRead){$("pageTools").insertAdjacentHTML("beforeend",'<button type="button" class="read-hint" id="readPage">🔊 Écouter la page</button>');$("readPage").onclick=()=>sayZone(R.lv,R.page,R.read[R.page],0);}
  R.acts.filter(a => a.pdfPage === R.page && a.hotspot && (a.type !== "chant" || a.audio || a.lines)).forEach(a => {
    const [x, y, w, h] = a.hotspot, b = document.createElement("button");

    b.type = "button"; b.className = "hot"; b.dataset.id = a.id;
    b.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%`;
    const chant = a.type === "chant";
    b.classList.add("k-" + a.type);
    b.setAttribute("aria-label", chant ? `Écouter le chant « ${a.title} »` : a.type === "oral" ? `Écouter le dialogue : ${a.title}` : `${a.action} : ${a.title}`);
    b.title=b.getAttribute("aria-label");
    b.addEventListener("click", () => { if (Date.now() - (R.swiped || 0) < 180) return; chant && a.audio ? miniToggle(a) : a.type === "oral" && a.dialogue?.length ? sayDialogue(a) : (location.hash = a.id); });
    $("stage").append(b);
  });
  /* zones de lecture : toucher le texte le lit à voix haute */
  const zones=R.read?.[R.page]||[];
  zones.forEach((z,i)=>{
    const [x,y,w,h]=z.b,b=document.createElement("button");
    b.type="button";b.className="hot k-read";b.dataset.id=`read-${R.lv}-${R.page}-${i}`;
    b.style.cssText=`left:${x*100}%;top:${y*100}%;width:${w*100}%;height:${h*100}%`;
    b.setAttribute("aria-label","Écouter toute la page");b.title="Touche pour écouter la page";
    b.addEventListener("click",()=>{if(Date.now()-(R.swiped||0)<180)return;sayZone(R.lv,R.page,zones,i)});
    $("stage").append(b);
  });
}

/* mini-lecteur flottant (chant lancé depuis la page du manuel) */
const mini = document.createElement("div");
mini.className = "mini glass"; mini.id = "mini"; mini.hidden = true;
mini.setAttribute("role", "group"); mini.setAttribute("aria-label", "Lecteur du chant");
mini.innerHTML = `
  <button class="btn btn-round" id="mPlay" type="button" aria-pressed="false">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>
    <span class="sr" id="mPlayLabel">Écouter</span></button>
  <div><strong id="mTitle"></strong>
    <div class="mt"><span id="mCur">0:00</span><input type="range" id="mSeek" min="0" max="30" step="0.05" value="0" aria-label="Position dans le chant"><span id="mDur">0:00</span></div></div>
  <div class="acts"><button class="btn btn-glass" id="mAgain" type="button">Réécouter</button><a class="btn btn-gold" id="mLyrics" href="#">Paroles</a>
    <button class="rtool r-square" id="mClose" type="button" aria-label="Fermer le lecteur" title="Fermer le lecteur"><svg viewBox="0 0 24 24" class="r-icon" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div>`;
$("reader").querySelector(".rbar").after(mini);
$("mClose").onclick=()=>{
  stopAudio();hideMini();paper.querySelector(".hot")?.focus({preventScroll:true});
};
let miniAct = null, miniSeeking = false;

/* Lecture à voix haute depuis la page : dialogue (voix des personnages) ou texte de lecture. */
const sayBar=document.createElement("div");
sayBar.className="mini glass say";sayBar.id="say";sayBar.hidden=true;
sayBar.setAttribute("role","group");sayBar.setAttribute("aria-label","Lecture à voix haute");
sayBar.innerHTML=`<button class="btn btn-round" id="sPlay" type="button" aria-pressed="false">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>
    <span class="sr" id="sPlayLabel">Écouter</span></button>
  <div class="say-txt" aria-live="polite"><strong id="sWho"></strong><span id="sLine"></span></div>
  <div class="acts"><a class="btn btn-gold" id="sOpen" href="#">Ouvrir</a>
    <button class="rtool r-square" id="sClose" type="button" aria-label="Arrêter la lecture" title="Arrêter la lecture"><svg viewBox="0 0 24 24" class="r-icon" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div>`;
mini.after(sayBar);
let sayItems=[],sayI=0,sayOn=false,sayHot=null,sayLv="";
function sayState(on){
  sayOn=on;$("sPlay").setAttribute("aria-pressed",on);$("sPlayLabel").textContent=on?"Pause":"Écouter";
  $("stage").querySelector(`.hot[data-id="${sayHot}"]`)?.classList.toggle("on",on);
  if(!on)$("stage").querySelectorAll(".hot.reading").forEach(b=>b.classList.remove("reading"));
}
function sayRun(i,token){
  if(token!==voiceSession)return;
  if(i>=sayItems.length){sayI=0;sayState(false);return}
  sayI=i;const it=sayItems[i];
  $("sWho").textContent=it.who;$("sLine").textContent=it.text;
  $("stage").querySelectorAll(".hot.reading").forEach(b=>b.classList.remove("reading"));
  if(it.zone)$("stage").querySelector(`.hot[data-id="${it.zone}"]`)?.classList.add("reading");
  const u=utter(it.text,it.kind,it.k,sayLv);
  if(!u){$("sLine").textContent="Active une voix française sur ton appareil pour écouter.";sayState(false);return}
  u.onend=()=>{if(token===voiceSession)setTimeout(()=>sayRun(i+1,token),it.pause??280)};
  u.onerror=()=>{if(token===voiceSession)sayState(false)};
  speechSynthesis.speak(u);
}
function sayStart(items,{title,href,hot,lv}){
  stopAudio();hideMini();stopSpeech();
  if(sayHot)$("stage").querySelector(`.hot[data-id="${sayHot}"]`)?.classList.remove("on");
  sayItems=items;sayHot=hot;sayLv=lv;
  $("sOpen").hidden=!href;if(href)$("sOpen").href=href;
  $("sWho").textContent=title;$("sLine").textContent="";
  sayBar.hidden=false;sayState(true);sayRun(0,voiceSession);
}
function sayClose(){
  if(sayBar.hidden)return;
  stopSpeech();sayState(false);sayBar.hidden=true;sayItems=[];sayHot=null;
}
$("sPlay").onclick=()=>{
  if(sayOn){stopSpeech();sayState(false);return}
  stopSpeech();sayState(true);sayRun(sayI,voiceSession);
};
$("sClose").onclick=()=>{const h=sayHot;sayClose();$("stage").querySelector(`.hot[data-id="${h}"]`)?.focus({preventScroll:true})};
addEventListener("hashchange",sayClose);
function sayDialogue(a){
  if(sayHot===a.id&&!sayBar.hidden){$("sPlay").click();return}
  const items=a.dialogue.map(({role,text})=>{const [kind,k]=castOf(a,role);return{text,kind,k,who:role<0?"Le conteur":a.roles[role]}});
  sayStart(items,{title:a.title,href:"#"+a.id,hot:a.id,lv:a.level});
}
/* Texte d’une zone de lecture, découpé en phrases. */
function sentences(t){return(t.match(/[^.!?…]+(?:[.!?…]+[»"”)]*|$)/g)||[t]).map(x=>x.trim()).filter(Boolean)}
function sayZone(lvId,page,zones,i){
  const hot=`read-${lvId}-${page}`;
  if(sayHot===hot&&!sayBar.hidden){$("sPlay").click();return}
  /* une seule touche lit toute la page, de haut en bas */
  const order=zones.map((z,j)=>j).sort((x,y)=>zones[x].b[1]-zones[y].b[1]||zones[x].b[0]-zones[y].b[0]);
  const items=order.flatMap(j=>sentences(zones[j].t).map((text,n,arr)=>({text,kind:"reader",k:0,who:"Lecture de la page",zone:`read-${lvId}-${page}-${j}`,pause:n===arr.length-1?1500:850})));
  sayStart(items,{title:"Lecture de la page",href:"",hot,lv:lvId});
}
function miniToggle(a){
  sayClose();
  if (miniAct?.id !== a.id){
    miniAct = a; loadTrack(a.id, a.audio);
    $("mTitle").textContent = a.title; $("mCur").textContent="0:00";$("mSeek").value=0;
    $("mLyrics").href = "#" + a.id;
    $("mSeek").max = a.duration || 30; $("mDur").textContent = fmt(a.duration || 0);
    mini.hidden = false;
  }
  if (audio.paused){ if (audio.ended) audio.currentTime = 0; audio.playbackRate = 1; audio.play().catch(() => {}); }
  else audio.pause();
}
function hideMini(){
  mini.hidden=true;miniAct=null;miniSeeking=false;
  paper.querySelector(".hot.on")?.classList.remove("on");
}
$("mPlay").addEventListener("click", () => miniAct && miniToggle(miniAct));
$("mAgain").addEventListener("click", () => { if (!miniAct) return; audio.currentTime = 0; audio.play().catch(() => {}); });
$("mSeek").addEventListener("input", () => { miniSeeking = true; $("mCur").textContent = fmt(+$("mSeek").value); });
$("mSeek").addEventListener("change", () => { audio.currentTime = +$("mSeek").value; miniSeeking = false; });
audioListeners.add(ev => {
  if (!miniAct || audioOwner !== miniAct.id) return;
  const on = !audio.paused;
  $("mPlay").setAttribute("aria-pressed", on);
  $("mPlayLabel").textContent = on ? "Pause" : "Écouter";
  $("stage").querySelector(`.hot[data-id="${miniAct.id}"]`)?.classList.toggle("on", on);
  if (ev === "loadedmetadata" && isFinite(audio.duration)){ $("mSeek").max = audio.duration; $("mDur").textContent = fmt(audio.duration); }
  if (!miniSeeking) $("mSeek").value = audio.currentTime;
  $("mCur").textContent = fmt(audio.currentTime);
});

function goPage(n){
  if(!R.lv)return;
  n=Math.min(level(R.lv).pages,Math.max(1,Math.round(n)||R.page));
  $("pageInput").value=n;
  if(n!==R.page)location.hash=R.lv+"-p"+pad3(n);
}
$("prevPage").onclick=()=>goPage(R.page-1);
$("nextPage").onclick=()=>goPage(R.page+1);
$("gotoForm").onsubmit=e=>{
  e.preventDefault();goPage(Number($("pageInput").value));$("pageInput").blur();
};
$("pageInput").onfocus=e=>e.target.select();
$("pageInput").onchange=e=>goPage(Number(e.target.value));
$("bookSeek").oninput=e=>{
  const n=+e.target.value;
  const peek=$("peekPage");peek.textContent="Page "+n;peek.hidden=false;
  peek.style.setProperty("--knob",100*(n-1)/(+e.target.max-1)+"%");
  e.target.setAttribute("aria-valuetext","Page "+n+" sur "+e.target.max);
};
$("bookSeek").onchange=e=>{$("peekPage").hidden=true;goPage(+e.target.value)};
$("bookSeek").onblur=()=>{$("peekPage").hidden=true};
document.addEventListener("keydown",e=>{
  if(!R.lv||!document.body.classList.contains("in-reader")||!$("toc").hidden||
    e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable]')||
    e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==="ArrowRight"||e.key==="ArrowLeft"){
    e.preventDefault();goPage(R.page+(e.key==="ArrowRight"?1:-1));
  }else if(["+","-","="].includes(e.key)){
    e.preventDefault();zoomBy(e.key==="-"?1/1.25:1.25);
  }else if(["ArrowDown","ArrowUp","PageDown","PageUp"].includes(e.key)){
    e.preventDefault();
    port.scrollBy({top:(e.key.endsWith("Up")?-1:1)*(e.key.startsWith("Page")?port.clientHeight*.84:70),behavior:reduceMotion?"instant":"smooth"});
  }
});
// Défilement natif en hauteur. Lorsqu’on zoome, un glissement sert à déplacer la page.
let pointer=null,lastPress=null;
port.addEventListener("pointerdown",e=>{
  if(e.button!==0||!e.isPrimary){pointer=null;return}
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,top:port.scrollTop,left:port.scrollLeft,
    wide:port.classList.contains("can-pan"),mouse:e.pointerType==="mouse",hot:!!e.target.closest(".hot")};
  if(!pointer.hot)port.setPointerCapture?.(e.pointerId);
});
port.addEventListener("pointermove",e=>{
  const p=pointer;if(!p||p.id!==e.pointerId)return;
  const x=e.clientX-p.x,y=e.clientY-p.y;
  if(Math.hypot(x,y)<8)return;
  if(p.mouse&&(p.wide||Math.abs(y)>Math.abs(x))&&!p.horizontal){
    if(!p.dragging)port.setPointerCapture?.(e.pointerId);
    p.dragging=true;port.classList.add("dragging");
    port.scrollTop=p.top-y;port.scrollLeft=p.left-x;
  }else if(!p.wide&&!p.dragging&&Math.abs(x)>Math.abs(y)*1.5)p.horizontal=true;
});
function releasePage(e){
  const p=pointer;port.classList.remove("dragging");
  if(!p||p.id!==e.pointerId)return;
  pointer=null;
  if(e.type!=="pointerup")return;
  const x=e.clientX-p.x,y=e.clientY-p.y;
  if(p.dragging||Math.abs(x)+Math.abs(y)>14){
    R.swiped=Date.now();
    if(!p.dragging&&!p.wide&&Math.abs(x)>Math.min(64,port.clientWidth*.17)&&Math.abs(x)>Math.abs(y)*1.45)
      goPage(R.page+(x<0?1:-1));
  }else if(!p.hot){
    if(lastPress&&Date.now()-lastPress.t<340&&Math.hypot(lastPress.x-e.clientX,lastPress.y-e.clientY)<32){
      if(ratio>1.02)chooseMode("read");else magnify(viewSize==="fit"?1:1.75,e.clientX,e.clientY);
      lastPress=null;
    }else lastPress={t:Date.now(),x:e.clientX,y:e.clientY};
  }
}
port.addEventListener("pointerup",releasePage);
port.addEventListener("pointercancel",releasePage);
port.addEventListener("lostpointercapture",releasePage);
let pinchPage=null;
const distance=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
port.addEventListener("touchstart",e=>{
  if(e.touches.length!==2)return;
  pointer=null;
  const [a,b]=e.touches;
  pinchPage={width:paper.clientWidth/baseWidth,d:distance(e.touches),
    anchor:positionOnPaper((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2)};
},{passive:true});
port.addEventListener("touchmove",e=>{
  if(!pinchPage||e.touches.length!==2)return;
  if(e.cancelable)e.preventDefault();
  magnify(pinchPage.width*distance(e.touches)/pinchPage.d,null,null,pinchPage.anchor);
},{passive:false});
for(const event of ["touchend","touchcancel"])port.addEventListener(event,()=>{pinchPage=null},{passive:true});
// Plein écran
if (document.fullscreenEnabled || document.webkitFullscreenEnabled){
  $("fsBtn").hidden = false;
  $("fsBtn").addEventListener("click", () => {
    const el = $("reader");
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {});
  });
  document.addEventListener("fullscreenchange", () => { $("fsBtn").setAttribute("aria-label", document.fullscreenElement ? "Quitter le plein écran" : "Plein écran"); $("fsBtn").title=$("fsBtn").getAttribute("aria-label");resizeReading(); });
}

function renderToc(){
  const t = R.toc;
  if (!t){ $("tocList").innerHTML = ""; $("tocBtn").hidden = true; return; }
  $("tocBtn").hidden = false;
  const row = e => `<a href="#${R.lv}-p${pad3(e.page)}" data-p="${e.page}"><span>${e.label && e.title ? `<span class="k">${esc(e.label)}</span>` : ""}${esc(e.title || e.label)}</span><span class="p">p. ${e.page}</span></a>`;
  $("tocList").innerHTML =
    t.front.map(row).join("") +
    t.units.map(u => `<h3>Unité ${u.n}</h3>` + u.entries.map(row).join("")).join("") +
    (t.back || []).map(row).join("");
}
function markToc(){
  const cur = $("tocList").querySelectorAll("a");
  let best = null;
  cur.forEach(a => { a.removeAttribute("aria-current"); if (+a.dataset.p <= R.page) best = a; });
  best?.setAttribute("aria-current", "page");
}
$("tocBtn").addEventListener("click", () => {
  $("toc").hidden = false; $("tocBtn").setAttribute("aria-expanded", "true");
  const cur = $("tocList").querySelector("[aria-current]");
  cur?.scrollIntoView({ block: "center" });
  (cur || $("tocClose")).focus();
});
const closeToc = () => { $("toc").hidden = true; $("tocBtn").setAttribute("aria-expanded", "false"); };
$("tocClose").addEventListener("click", () => { closeToc(); $("tocBtn").focus(); });
$("toc").addEventListener("click", e => { if (e.target === $("toc")) closeToc(); });
$("bookLevels").addEventListener("click", e => {if(e.target.closest("a"))closeToc()});
$("tocList").addEventListener("click", e => { if (e.target.closest("a")) closeToc(); });
addEventListener("keydown", e => { if (e.key === "Escape"){ if (!$("toc").hidden) closeToc(); if (!$("lightbox").hidden){e.preventDefault();closeLightbox();} } });

/* ---------- Activités ---------- */
function actHead(a, lv){
  const back=fromActivity?.id===a.id?fromActivity:null;
  const link=back?(back.hash||"#"):"#"+lv.id+"-p"+pad3(a.pdfPage);
  const label=back?.home?({songs:"Revenir aux chants",workshop:"Revenir aux activités",home:"Revenir à l’accueil"}[back.origin]):"Revenir à la page "+a.printedPage;
  return `<div class="a-head"><div class="inner">
    <a class="backArrow" href="${esc(link)}" aria-label="${esc(label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></a>
    <div><span class="chip">${esc(lv.name)} · Unité ${a.unit} · Page ${a.printedPage}</span>
      <h1>${esc(a.title)}</h1>${a.subtitle ? `<p>${esc(a.subtitle)}</p>` : ""}</div>
    <a class="btn btn-ghost" href="#${lv.id}-p${pad3(a.pdfPage)}">Voir la page ${a.printedPage} du manuel</a>

  </div></div>`;
}
function openActivity(a){
  const lv = level(a.level);
  show("activity");
  document.querySelector(`#topNav a[data-lv="${lv.id}"]`)?.setAttribute("aria-current", "page");
  document.title = `${a.title} · ${lv.name} · L’Éclair du français`;
  store.set("last", { level: lv.id, page: a.pdfPage });
  const el = $("activity");
  const book=store.get("pos."+lv.id);
  if (book!==a.pdfPage) store.set("pos."+lv.id,a.pdfPage);
  if(a.type!=="chant" && !(fromActivity?.id===a.id && fromActivity?.origin==="workshop")) store.set("filter",[lv.id,a.unit,"all"]);
  ({ chant: a.audio ? renderChant : renderPoem, oral: renderOral, exercice: renderExercise, quiz:renderQuiz, poesie:renderPoem })[a.type](a, lv, el);
  if (document.body.classList.contains("over")) {el.scrollTop = 0;el.querySelector(".backArrow")?.focus({preventScroll:true})} else scrollTo({top:0,behavior:"instant"});
}

/* Chant avec paroles synchronisées */
async function renderChant(a, lv, el){
  el.innerHTML = actHead(a, lv) + `<div class="a-body"><div class="song">
    <div class="art-frame" style="aspect-ratio:${a.art.w || 1}/${a.art.h || 1};width:min(100%, calc(72vh * ${(a.art.w || 1) / (a.art.h || 1)}));margin-inline:auto">
      <picture>${a.art.small ? `<source media="(max-width: 700px)" srcset="${esc(a.art.small)}">` : ""}<img src="${esc(a.art.src)}" width="${a.art.w || 1254}" height="${a.art.h || 1254}" alt="${esc(a.art.alt)}" style="object-fit:cover"></picture>
      <div class="notes" aria-hidden="true"><i>♪</i><i>♫</i><i>♪</i><i>♬</i><b></b><b></b><b></b><b></b></div>
    </div>
    <div class="sheet">
      <ol class="lyrics" id="lyrics" aria-label="Paroles du chant">${a.lyrics.map(l => l === "" ? `<li class="gap" aria-hidden="true"></li>` : /^\(.*\)$/.test(l) ? `<li class="tag">${esc(l)}</li>` : `<li><button type="button">${esc(l)}</button></li>`).join("")}</ol>
      <div class="player" role="group" aria-label="Lecteur du chant">
        <div class="p-row">
          <button class="btn btn-gold" id="sPlay" type="button">Écouter</button>
          <button class="btn" id="sPause" type="button" hidden>Pause</button>
          <button class="btn btn-gold" id="sResume" type="button" hidden>Reprendre</button>
          <button class="btn" id="sAgain" type="button" hidden>Réécouter</button>
          <button class="btn speed" id="sSlow" type="button" aria-pressed="false" hidden>Plus lentement</button>
        </div>
        <div class="seek"><span id="sCur">0:00</span>
          <input type="range" id="sSeek" min="0" max="${a.duration || 30}" step="0.05" value="0" aria-label="Position dans le chant">
          <span id="sDur">${fmt(a.duration || 0)}</span></div>
      </div>
      <p class="hint">Touche une ligne pour chanter à partir de cette ligne.</p>
      ${a.credit ? `<p class="hint credit">${esc(a.credit)}</p>` : ""}
    </div>
  </div></div>`;
  el.querySelector(".sheet").prepend(el.querySelector(".player"));
  const cues = a.cues ? window.eclairLocal ? parseVTT(eclairLocal[a.cues]) : await fetch(a.cues).then(r => r.text()).then(parseVTT).catch(() => []) : [];   // pas de repères vérifiés : lecture simple
  if(location.hash!=="#"+a.id||$("activity").hidden)return;
  const lines = [...el.querySelectorAll("#lyrics button")];
  const synced = cues.length === lines.length;
  const btn = id => el.querySelector("#" + id);
  const seek = btn("sSeek");
  // vitesse réduite seulement si le navigateur garde la hauteur de la voix
  if ("preservesPitch" in audio || "webkitPreservesPitch" in audio) btn("sSlow").hidden = false;
  let raf = 0, cur = -1, seeking = false;
  const ensure = () => { loadTrack(a.id, a.audio); audio.preservesPitch = true; audio.webkitPreservesPitch = true; };
  const play = from => { ensure(); if (from != null) audio.currentTime = from; audio.play().catch(() => {}); };
  const highlight = () => {
    const t = audio.currentTime;
    const i = synced ? cues.findIndex(c => t >= c.start && t < c.end) : -1;   // vide entre deux lignes
    if (i !== cur){
      lines[cur]?.classList.remove("on"); lines[cur]?.removeAttribute("aria-current");
      cur = i;
      if (i >= 0){ lines[i].classList.add("on"); lines[i].setAttribute("aria-current", "true");
      const list=$("lyrics");if(list&&list.scrollHeight>list.clientHeight){
        const diff=lines[i].getBoundingClientRect().top-list.getBoundingClientRect().top;
        if(diff>list.clientHeight-55||diff<0)list.scrollTop+=diff-list.clientHeight*.36;
      } }
    }
    if (!seeking) seek.value = t;
    btn("sCur").textContent = fmt(t);
  };
  const loop = () => { highlight(); raf = audio.paused ? 0 : requestAnimationFrame(loop); };
  const sync = ev => {
    if (audioOwner !== a.id || !el.isConnected || $("activity").hidden) return;
    if (ev === "loadedmetadata" && isFinite(audio.duration)){ seek.max = audio.duration; btn("sDur").textContent = fmt(audio.duration); }
    const started = audio.currentTime > 0 && !audio.ended;
    btn("sPlay").hidden = started || audio.ended || !audio.paused;
    btn("sPause").hidden = audio.paused;
    btn("sResume").hidden = !(audio.paused && started);
    btn("sAgain").hidden = !(started || audio.ended);
    if (!audio.paused && !raf) raf = requestAnimationFrame(loop);
    highlight();
    if (ev === "ended"){ lines[cur]?.classList.remove("on");lines[cur]?.removeAttribute("aria-current");cur=-1; }
  };
  audioListeners.add(sync);
  const cleanup = () => { audioListeners.delete(sync); cancelAnimationFrame(raf); removeEventListener("hashchange", cleanup); };
  addEventListener("hashchange", cleanup);
  btn("sPlay").onclick = () => play(0);
  btn("sPause").onclick = () => audio.pause();
  btn("sResume").onclick = () => play();
  btn("sAgain").onclick = () => play(0);
  btn("sSlow").onclick = e => {
    const slow = e.currentTarget.getAttribute("aria-pressed") !== "true";
    e.currentTarget.setAttribute("aria-pressed", slow);
    e.currentTarget.textContent = slow ? "Vitesse normale" : "Plus lentement";
    audio.playbackRate = slow ? 0.8 : 1; audio.defaultPlaybackRate = audio.playbackRate;
  };
  audio.playbackRate = audio.defaultPlaybackRate = 1;
  seek.addEventListener("input", () => { seeking = true; btn("sCur").textContent = fmt(+seek.value); });
  seek.addEventListener("change", () => { ensure(); audio.currentTime = +seek.value; seeking = false; highlight(); sync("seeked"); });
  if (synced) lines.forEach((b, i) => b.onclick = () => play(cues[i].start));
  else lines.forEach(b => { b.tabIndex = -1; b.style.cursor = "default"; b.setAttribute("aria-disabled", "true"); });
  if (!synced) el.querySelector(".hint:not(.credit)").hidden = true;

}
function fmt(s){ s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`; }

/* Poésie : l’enregistrement s’il existe, sinon la voix française de l’appareil. */
function renderPoem(a, lv, el){
  const art = { src: `pages/${lv.id}/std/p${pad3(a.pdfPage)}.webp`, w: 1001, h: 1415, alt: `${a.title}, page ${a.printedPage} du manuel` };
  if (a.audio) return renderChant({ ...a, lyrics: a.lines, art, credit: a.credit || a.author }, lv, el);
  const sung = a.type === "chant", what = sung ? "le chant" : "la poésie";
  el.innerHTML = actHead(a, lv) + `<div class="a-body"><div class="song poem">
    <div class="art-frame" style="aspect-ratio:${art.w}/${art.h};width:min(100%, calc(72vh * ${art.w / art.h}));margin-inline:auto">
      <img src="${esc(art.src)}" width="${art.w}" height="${art.h}" alt="${esc(art.alt)}">
    </div>
    <div class="sheet">
      <div class="player" role="group" aria-label="Lecture de ${what}"><div class="p-row">
        <button class="btn btn-gold" id="pRead" type="button" hidden>Écouter ${what}</button>
        <button class="btn" id="pStop" type="button" hidden>Arrêter</button>
      </div></div>
      <ol class="lyrics" id="lyrics" aria-label="Texte de ${what}">${a.lines.map(l => l === "" ? `<li class="gap" aria-hidden="true"></li>` : `<li><button type="button">${esc(l)}</button></li>`).join("")}</ol>
      <p class="hint" id="pInfo" role="status"></p>
      <p class="hint credit">${esc(a.author)}</p>
    </div>
  </div></div>`;
  const lines = [...el.querySelectorAll("#lyrics button")], read = $("pRead"), stop = $("pStop"), info = $("pInfo");
  const voice = () => (window.speechSynthesis?.getVoices() || []).find(v => /^fr(-|_|$)/i.test(v.lang));
  const refresh = () => {
    if (!read.isConnected) return;
    const ok = !!window.speechSynthesis && !!window.SpeechSynthesisUtterance;
    read.hidden = !ok || !stop.hidden;
    read.closest(".player").hidden = !ok;
    lines.forEach(b => b.disabled = !ok);
    info.textContent = ok ? `Touche un vers pour écouter ${what} à partir de ce vers.` : `Lis ${sung?"le chant":"la poésie"} à voix haute. Pour l’écouter, active une voix française sur ton appareil.`;
  };
  const reset = () => { stopSpeech(); stop.hidden = true; lines.forEach(b => b.classList.remove("on")); refresh(); };
  function say(i, token){
    if (token !== voiceSession || !read.isConnected) return;
    if (i >= lines.length){ reset(); return; }
    const v = voice();
    lines.forEach((b, j) => b.classList.toggle("on", i === j));
    lines[i].scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
    const u = new SpeechSynthesisUtterance(lines[i].textContent);
    if (v){ u.voice = v; u.lang = v.lang; } else u.lang = "fr-FR"; u.rate = lv.id === "cp" ? .8 : .86; u.pitch = 1;
    const pause = lines[i].parentElement.nextElementSibling?.classList.contains("gap") ? 700 : 260;
    u.onend = () => { if (token === voiceSession) setTimeout(() => say(i + 1, token), pause); };
    u.onerror = () => { if (token === voiceSession){ reset(); info.textContent = `La voix est indisponible. Lis ${sung?"le chant":"la poésie"} à voix haute.`; } };
    speechSynthesis.speak(u);
  }
  const start = i => { stopSpeech(); read.hidden = true; stop.hidden = false; say(i, voiceSession); };
  read.onclick = () => start(0);
  stop.onclick = reset;
  lines.forEach((b, i) => b.onclick = () => start(i));
  refresh();
  window.speechSynthesis?.addEventListener?.("voiceschanged", refresh);
  addEventListener("hashchange", () => { stopSpeech(); window.speechSynthesis?.removeEventListener?.("voiceschanged", refresh); }, { once: true });
}

/* Voix des personnages : petit garçon, petite fille, maman, papa, grands-parents, conteur. */
const FEM=/amélie|amelie|audrey|aurélie|aurelie|marie|denise|eloise|julie|hortense|virginie|céline|celine|\bl[ée]a\b|chantal|sylvie|caroline|brigitte|coralie|jacqueline|joséphine|josephine|vivienne|yvette|océane|oceane|sandy|shelley|flo\b|grandma|female|femme|google/i;
const MAS=/thomas|henri|paul|claude|daniel|nicolas|jacques|r[ée]my|antoine|guillaume|jean|alain|mathieu|fabrice|j[ée]r[ôo]me|g[ée]rard|eddy|reed|rocko|grandpa|yves|maxime|louis|thierry|beno[iî]t|\bmale\b|homme/i;
const KID=/eloise|enfant|child|kid/i;
function frVoices(){
  const all=(window.speechSynthesis?.getVoices()||[]).filter(v=>/^fr(-|_|$)/i.test(v.lang));
  const fr=all.filter(v=>/^fr.fr/i.test(v.lang)), list=fr.length?[...fr,...all.filter(v=>!fr.includes(v))]:all;
  const kid=list.filter(v=>KID.test(v.name)), fem=list.filter(v=>FEM.test(v.name)&&!KID.test(v.name)), mas=list.filter(v=>MAS.test(v.name)&&!FEM.test(v.name));
  const other=list.filter(v=>!kid.includes(v)&&!fem.includes(v)&&!mas.includes(v));
  return {list,kid,fem:fem.length?fem:other.length?other:list,mas,other};
}
/* k : rang du personnage parmi ceux du même type (deux petits garçons n’ont pas la même voix). */
function castVoice(kind,k=0){
  const V=frVoices(); if(!V.list.length)return null;
  const pick=(arr,i)=>arr.length?arr[i%arr.length]:null, nudge=(k%2?1:-1)*Math.ceil(k/2)*.07;
  /* Trois voix bien séparées : la mère (voix de femme posée), la petite fille (très aiguë, vive),
     le petit garçon (voix d’homme rendue aiguë, ou voix de femme à mi-hauteur s’il n’y a pas d’homme).
     Quand l’appareil a plusieurs voix, chacune prend une voix différente. */
  const F0=pick(V.fem,0), F1=V.fem.length>1?V.fem[1]:F0, M0=pick(V.mas,0), M1=V.mas.length>1?V.mas[1]:M0;
  switch(kind){
    case"girl":return V.kid.length?{v:pick(V.kid,k),pitch:1.2+nudge,rate:1.06}:{v:F1,pitch:1.9+nudge,rate:1.13};
    case"boy":return M1?{v:M1,pitch:1.55+nudge,rate:1.08}:{v:F1,pitch:1.32+nudge,rate:.97};
    case"woman":return{v:F0,pitch:.95+nudge,rate:.92};
    case"oldwoman":return{v:F0,pitch:.75,rate:.82};
    case"man":return M0?{v:pick(V.mas,k),pitch:.9+nudge,rate:.93}:{v:F0,pitch:.5+nudge,rate:.9};
    case"oldman":return M0?{v:M0,pitch:.72,rate:.82}:{v:F0,pitch:.42,rate:.82};
    case"reader":return{v:F0||M0,pitch:1,rate:.72};   /* lecture de page : lente et posée, pour la classe */
    default:return{v:M0||F0,pitch:M0?1:.7,rate:.9};   /* conteur, lecteur */
  }
}
function castOf(a,role){
  if(role<0)return["narrator",0];
  const c=a.cast||[],kind=c[role]||"boy";
  return[kind,c.slice(0,role).filter(x=>x===kind).length];
}
const BASE={reader:[1,.72],girl:[1.9,1.13],boy:[1.32,.97],woman:[.95,.92],oldwoman:[.75,.82],man:[.5,.9],oldman:[.42,.82]};
function utter(text,kind,k,lvId){
  if(!window.SpeechSynthesisUtterance||!window.speechSynthesis)return null;
  /* sans liste de voix (certains téléphones la donnent tard), on demande quand même le français */
  const cv=castVoice(kind,k)||{v:null,pitch:(BASE[kind]||[.98,.9])[0],rate:(BASE[kind]||[.98,.9])[1]};
  const u=new SpeechSynthesisUtterance(text);
  if(cv.v){u.voice=cv.v;u.lang=cv.v.lang}else u.lang="fr-FR";
  u.pitch=Math.max(0,Math.min(2,cv.pitch));
  u.rate=cv.rate*(lvId==="cp"?.88:lvId==="ce1"?.94:1);
  if(kind==="reader")u.rate=Math.max(.62,u.rate);
  return u;
}

/* Dialogues et questions complémentaires. */
let voiceSession = 0;
function stopSpeech(){
  voiceSession++;
  window.speechSynthesis?.cancel();
}
function renderOral(a,lv,el){
  const [x,y,w,h]=a.hotspot, single=a.panels.length===1;
  const panels=a.panels.map((p,i)=>{
    const frame=single?'style="aspect-ratio:'+w+'/'+(h*1.415)+'"':'';
    const crop=single?'style="position:absolute;max-width:none;aspect-ratio:auto;width:'+100/w+'%;height:auto;left:'+-100*x/w+'%;top:'+-100*y/h+'%"':'';
    return '<button class="panel" '+frame+' data-i="'+i+'" aria-label="Agrandir l’image '+(i+1)+'"><img '+crop+' src="'+esc(p.src)+'" alt="'+esc(p.alt)+'">'+(single?'':'<span class="n">'+(i+1)+'</span>')+'</button>';
  }).join('');
  const who=r=>r<0?"Le conteur":a.roles[r];
  const bubbles=a.dialogue.map(({role,text},i)=>'<button class="bubble '+(role<0?'narrator':'person'+role)+'" data-line="'+i+'"><strong>'+esc(who(role))+'</strong><span>'+esc(text)+'</span></button>').join('');
  const listenLabel=a.narrated?"Écouter l’histoire":"Écouter le dialogue";
  el.innerHTML=actHead(a,lv)+'<div class="a-body"><div class="scenes"><div><div class="panels '+(single?'solo':'')+'">'+panels+'</div><button class="btn btn-small btn-ghost-dark" id="observe">Agrandir '+(single?'la page':'les images')+'</button></div><div class="talk"><h2>À toi de jouer !</h2><p>'+(a.narrated?'Écoute l’histoire, image par image, puis joue la scène.':'Scène imaginée à partir du manuel.')+'</p><div class="saycontrols"><button class="btn btn-small" id="listenAll" hidden>'+listenLabel+'</button><label>Je joue <select id="myPart"><option value="-1">tous les rôles</option>'+a.roles.map((r,i)=>'<option value="'+i+'">'+esc(r)+'</option>').join('')+'</select></label></div><div class="speech">'+bubbles+'</div><p id="voiceInfo" role="status"></p></div></div><div id="training"></div></div>';
  el.querySelectorAll(".panel").forEach(b=>b.onclick=()=>openLightbox(a,+b.dataset.i,b));
  $("observe").onclick=e=>openLightbox(a,0,e.currentTarget);
  const all=$("listenAll"),part=$("myPart"),info=$("voiceInfo");
  const lines=[...el.querySelectorAll(".bubble")];
  const voices=()=>window.speechSynthesis?.getVoices().filter(v=>/^fr(-|_|$)/i.test(v.lang))||[];
  let speaking=false,waiting=-1;
  const refresh=()=>{
    if(!all.isConnected)return;
    const ok=!!window.speechSynthesis&&!!window.SpeechSynthesisUtterance;
    all.hidden=!ok;
    lines.forEach(b=>b.disabled=!ok);
    info.textContent=ok?"Touche une réplique pour la réécouter.":"Lis la scène à voix haute. Pour l’écouter, active une voix française sur ton appareil.";
  };
  refresh();
  window.speechSynthesis?.addEventListener?.("voiceschanged",refresh);
  addEventListener("hashchange",()=>window.speechSynthesis?.removeEventListener?.("voiceschanged",refresh),{once:true});
  function reset(){
    stopSpeech();
  $("reader").inert=false;speaking=false;waiting=-1;
    all.textContent=listenLabel;
    lines.forEach(b=>b.classList.remove("current"));
    el.querySelectorAll(".panel").forEach(b=>b.classList.remove("speaking"));
    refresh();
  }
  function speak(i,chain,token){
    if(token!==voiceSession||!all.isConnected)return;
    if(i===lines.length){reset();return}
    const {role,text,panel}=a.dialogue[i];
    lines.forEach((b,j)=>b.classList.toggle("current",i===j));
    if(panel!==undefined)el.querySelectorAll(".panel").forEach((b,j)=>b.classList.toggle("speaking",j===panel));
    lines[i].scrollIntoView({block:"nearest",behavior:reduceMotion?"auto":"smooth"});
    if(chain&&role>=0&&+part.value===role){
      waiting=i;all.textContent="Continuer";
      info.textContent="À toi, "+a.roles[role]+" ! Lis la phrase puis appuie sur Continuer.";
      return;
    }
    const [kind,k]=castOf(a,role),u=utter(text,kind,k,lv.id);
    if(!u){reset();return}
    speaking=true;all.textContent="Arrêter";
    info.textContent=role<0?"Le conteur raconte.":a.roles[role]+" parle.";
    u.onend=()=>{if(token!==voiceSession)return;if(chain)setTimeout(()=>speak(i+1,true,token),290);else reset()};
    u.onerror=()=>{if(token===voiceSession){reset();info.textContent="La voix est indisponible. Lis le dialogue à voix haute."}};
    window.speechSynthesis.speak(u);
  }
  part.onchange=()=>{
    reset();
    lines.forEach((b,i)=>b.classList.toggle("mine",a.dialogue[i].role===+part.value));
  };
  all.onclick=()=>{
    if(waiting!==-1){const next=waiting+1;waiting=-1;speak(next,true,voiceSession);return}
    if(speaking){reset();return}
    reset();speak(0,true,voiceSession);
  };
  lines.forEach((b,i)=>b.onclick=()=>{reset();speak(i,false,voiceSession)});
  quizBox(a,$("training"),reset);
}
function renderQuiz(a,lv,el){
  el.innerHTML=actHead(a,lv)+'<div class="a-body"><div id="training"></div></div>';
  quizBox(a,$("training"));
}
function quizBox(a,box,interrupt=()=>{}){
  let score=0, i=0;
  function showQuestion(focus){
    if(i===a.questions.length){
      store.set("done."+a.id,true);
      box.innerHTML='<h2>Bravo, tu as terminé !</h2><p>Bonnes réponses au premier essai · '+score+' sur '+i+'</p><div class="quizEnd"><button id="restart" class="btn">Recommencer</button><a class="btn btn-gold" href="#activites">Autres activités</a></div>';
      $("restart").onclick=()=>{score=i=0;showQuestion(true)};
      $("restart").focus();return;
    }
    const q=a.questions[i], choices=Math.random()<.5?[q.answer,q.other]:[q.other,q.answer];
    let tried=false,done=false;
    box.innerHTML='<span class="quizStep">'+(a.dialogue?"J’ai compris":"Je m’entraîne")+' · '+(i+1)+' / '+a.questions.length+'</span><h2 tabindex="-1">'+esc(q.text)+'</h2><div class="alternatives">'+choices.map(t=>'<button>'+esc(t)+'</button>').join('')+'</div><p class="reply" role="status"></p><button class="btn" hidden id="continueQ">'+(i+1===a.questions.length?"Voir mon résultat":"Question suivante")+'</button>';
    if(focus)box.querySelector('h2').focus();
    const answers=[...box.querySelectorAll(".alternatives button")],feedback=box.querySelector(".reply");
    answers.forEach((b,j)=>b.onclick=()=>{
      if(done)return;
      interrupt();
      if(choices[j]!==q.answer){
        tried=true;b.disabled=true;b.classList.add("wrong");feedback.textContent="Essaie encore. "+(a.dialogue?"Relis la réplique "+(a.dialogue[q.line].role<0?"du conteur":"de "+a.roles[a.dialogue[q.line].role])+".":"Relis bien la phrase.");
        answers[1-j].focus();return;
      }
      score+=tried?0:1;done=true;
      answers.forEach(btn=>btn.disabled=true);b.classList.add("correct");
      feedback.textContent="Bravo ! "+(a.dialogue?"« "+a.dialogue[q.line].text+" »":q.answer);
      $("continueQ").hidden=false;$("continueQ").focus();
    });
    $("continueQ").onclick=()=>{i++;showQuestion(true)};
  }
  showQuestion(false);
}

const LB = { a: null, i: 0, zoom: null, opener: null };
LB.zoom = makeZoom($("lbStage"), $("lbImg"), { max: 4, onSwipe: d => lbGo(LB.i + d) });
function openLightbox(a, i, opener){
  LB.a = a; LB.opener = opener;
  $("lightbox").hidden = false;
  lbGo(i);
  $("lbClose").focus();
}
function lbGo(i){
  const ps = LB.a.panels; if (i < 0 || i >= ps.length) return;
  LB.i = i; LB.zoom.reset();
  $("lbImg").src = ps[i].src; $("lbImg").alt = ps[i].alt;
  $("lbTitle").textContent = `Image ${i + 1}`;
  $("lbCount").textContent = `${i + 1} sur ${ps.length}`;
  $("lbPrev").disabled = i === 0; $("lbNext").disabled = i === ps.length - 1;
}
function closeLightbox(){
  if ($("lightbox").hidden) return;
  $("lightbox").hidden = true;
  LB.opener?.focus?.();
}
$("lbPrev").onclick = () => lbGo(LB.i - 1);
$("lbNext").onclick = () => lbGo(LB.i + 1);
$("lbClose").onclick = closeLightbox;
$("lightbox").addEventListener("keydown", e => { if (e.key === "ArrowRight") lbGo(LB.i + 1); if (e.key === "ArrowLeft") lbGo(LB.i - 1); });

/* Exercice : un / une */
function frVoice(){
  if (!("speechSynthesis" in window)) return null;
  return speechSynthesis.getVoices().find(v => /^fr(-|_|$)/i.test(v.lang)) || null;
}
function say(text){
  const v = frVoice(); if (!v) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.85;
  speechSynthesis.speak(u);
}
function renderExercise(a, lv, el){
  const st = { i: 0, firstTry: 0, tried: false, done: false };
  el.innerHTML = actHead(a, lv) + `<div class="a-body"><div class="ex" id="ex"></div></div>`;
  const box = el.querySelector("#ex");
  const draw = () => {
    if (st.done){
      box.innerHTML = `<p class="q">Bravo, tu as terminé !</p>
        <p class="fb ok">Tu as trouvé ${st.firstTry} réponse${st.firstTry > 1 ? "s" : ""} sur ${a.items.length} du premier coup.</p>
        <div class="ex-actions"><button class="btn btn-gold" id="again" type="button">Recommencer</button>
        <a class="btn" href="#${lv.id}-p${pad3(a.pdfPage)}">Revenir à la page ${a.printedPage}</a></div>`;
      box.querySelector("#again").onclick = () => { Object.assign(st, { i: 0, firstTry: 0, tried: false, done: false }); draw(); box.querySelector("button")?.focus(); };
      box.querySelector("#again").focus();
      return;
    }
    const it = a.items[st.i];
    box.innerHTML = `
      <div class="progress" aria-label="Image ${st.i + 1} sur ${a.items.length}">${a.items.map((_, k) => `<span class="${k < st.i ? "done" : k === st.i ? "cur" : ""}"></span>`).join("")}</div>
      <p class="q">${esc(a.question)}</p>
      <div class="pic"><img src="${esc(it.img)}" alt="${esc(it.alt)}"></div>
      <p class="phrase">C’est <span class="blank" id="blank">…</span> ${esc(it.noun)}.</p>
      <div class="choices">${a.choices.map(c => `<button class="btn" type="button" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <p class="fb" id="fb" role="status" aria-live="polite"></p>
      <div class="ex-actions">
        ${frVoice() ? `<button class="btn speed" id="listen" type="button">Écouter</button>` : ""}
        <button class="btn" id="next" type="button" hidden>${st.i < a.items.length - 1 ? "Image suivante" : "Voir mon résultat"}</button>
      </div>`;
    const fb = box.querySelector("#fb");
    box.querySelectorAll(".choices .btn").forEach(b => b.onclick = () => {
      const c = b.dataset.c;
      if (c === it.answer){
        if (!st.tried) st.firstTry++;
        b.classList.add("ok");
        box.querySelectorAll(".choices .btn").forEach(x => { x.disabled = true; if (x !== b) x.classList.add("no"); });
        box.querySelector("#blank").textContent = c;
        fb.className = "fb ok"; fb.textContent = `Bravo ! On dit « ${c} ${it.noun} ».`;
        say(`C’est ${c} ${it.noun}.`);
        const nx = box.querySelector("#next"); nx.hidden = false; nx.focus();
      } else {
        st.tried = true;
        b.classList.add("no"); b.disabled = true;
        fb.className = "fb try"; fb.textContent = `Pas tout à fait. Écoute bien et essaie encore !`;
        box.querySelector(".choices .btn:not([disabled])")?.focus();
      }
    });
    box.querySelector("#listen")?.addEventListener("click", () => {
      const done = box.querySelector("#blank").textContent !== "…";
      say(done ? `C’est ${it.answer} ${it.noun}.` : `${it.noun}`);
    });
    box.querySelector("#next").onclick = () => { st.i++; st.tried = false; if (st.i >= a.items.length) st.done = true; draw(); box.querySelector(".choices .btn, #again")?.focus(); };
  };
  draw();
  if ("speechSynthesis" in window && !frVoice()) speechSynthesis.addEventListener?.("voiceschanged", () => { if (!st.done && !box.querySelector("#listen") && frVoice() && box.querySelector("#blank")?.textContent === "…") draw(); }, { once: true });
}

/* Rotation de l'écran : la piste continue, la mise en page s'adapte. */
addEventListener("orientationchange",resizeReading);

document.querySelectorAll('.tabs a').forEach((a,i)=>a.addEventListener('click',()=>{if(location.hash===a.hash)$(["levels","songs","workshop"][i]).scrollIntoView()}));
addEventListener('keydown',e=>{if(e.key==="Escape"&&!$("activity").hidden&&$("lightbox").hidden&&!e.defaultPrevented&&document.activeElement!==$("lbClose")){const a=$("activity").querySelector(".backArrow");if(a)a.click()}});
if(location.protocol==="file:"){
  const file=document.createElement("script");file.src="js/offline.js";file.onload=route;
  file.onerror=()=>{$("main").textContent="Décompresse le dossier complet avant d’ouvrir le manuel."};
  document.head.append(file);
}else route();
}
