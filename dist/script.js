const stickers=[...document.querySelectorAll('.sticker')];
const scene=document.querySelector('.hero .scene');
const detail=document.querySelector('#sticker-detail');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let active=null,drag=null,raf=0,ignoreClick=false;
const positions=new Map(stickers.map(s=>[s,{x:0,y:0}]));
function hideLabel(){if(active)active.classList.remove('active');active=null;if(!detail)return;detail.classList.remove('visible');detail.setAttribute('aria-hidden','true');}
function placeLabel(s){const r=s.getBoundingClientRect();const w=detail.offsetWidth,h=detail.offsetHeight;detail.style.left=`${Math.max(12,Math.min(innerWidth-w-12,r.left+r.width/2-w/2))}px`;detail.style.top=`${Math.max(12,Math.min(innerHeight-h-12,r.top>h+20?r.top-h-12:r.bottom+10))}px`;}
function showLabel(s){if(drag?.moved)return;if(active!==s)hideLabel();active=s;s.classList.add('active');if(!detail)return;detail.textContent=s.dataset.label;detail.setAttribute('aria-hidden','false');placeLabel(s);detail.classList.add('visible');}
function applyPosition(s,x,y){const r=s.offsetParent.getBoundingClientRect();const baseX=r.left+s.offsetLeft,baseY=r.top+s.offsetTop;const p={x:Math.max(8-baseX,Math.min(innerWidth-8-baseX-s.offsetWidth,x)),y:Math.max(8-baseY,Math.min(innerHeight-8-baseY-s.offsetHeight,y))};positions.set(s,p);s.style.setProperty('--dx',`${p.x}px`);s.style.setProperty('--dy',`${p.y}px`);}
stickers.forEach(s=>{
 s.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!drag)showLabel(s)});
 s.addEventListener('focus',()=>{if(!drag)showLabel(s)});
 s.addEventListener('blur',hideLabel);
 s.addEventListener('pointerleave',()=>{s.style.setProperty('--rx','0deg');s.style.setProperty('--ry','0deg');if(!drag)hideLabel()});
 s.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=positions.get(s);const r=s.getBoundingClientRect();drag={s,id:e.pointerId,startX:e.clientX,startY:e.clientY,x:p.x,y:p.y,rect:r,moved:false};ignoreClick=false;s.setPointerCapture(e.pointerId)});
 s.addEventListener('pointermove',e=>{
  if(drag&&drag.s===s){const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;if(Math.hypot(dx,dy)>5&&!drag.moved){drag.moved=true;hideLabel();s.classList.add('dragging');s.style.setProperty('--rx','0deg');s.style.setProperty('--ry','0deg');}if(drag.moved){cancelAnimationFrame(raf);const x=drag.x+dx,y=drag.y+dy;raf=requestAnimationFrame(()=>applyPosition(s,x,y));}return;}
  if(reduced.matches||e.pointerType==='touch')return;
  const x=e.offsetX/s.clientWidth-.5,y=e.offsetY/s.clientHeight-.5;
  cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{s.style.setProperty('--ry',`${x*14}deg`);s.style.setProperty('--rx',`${-y*12}deg`)});
 });
 function endDrag(e){if(!drag||drag.s!==s)return;ignoreClick=drag.moved;cancelAnimationFrame(raf);if(drag.moved)applyPosition(s,drag.x+e.clientX-drag.startX,drag.y+e.clientY-drag.startY);s.classList.remove('dragging');if(s.hasPointerCapture(e.pointerId))s.releasePointerCapture(e.pointerId);drag=null;}
 s.addEventListener('pointerup',endDrag);s.addEventListener('pointercancel',endDrag);
 s.addEventListener('click',()=>{if(ignoreClick){ignoreClick=false;return}showLabel(s)});
 s.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')){e.preventDefault();const p=positions.get(s),step=e.shiftKey?30:10;applyPosition(s,p.x+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),p.y+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0));showLabel(s)}});
});
document.querySelector('#reset-stickers')?.addEventListener('click',()=>{hideLabel();stickers.forEach(s=>{positions.set(s,{x:0,y:0});s.style.setProperty('--dx','0px');s.style.setProperty('--dy','0px');s.style.setProperty('--rx','0deg');s.style.setProperty('--ry','0deg')})});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideLabel()});
document.addEventListener('click',e=>{if(!e.target.closest('.sticker'))hideLabel()});
addEventListener('scroll',hideLabel,{passive:true});addEventListener('resize',()=>{hideLabel();stickers.forEach(s=>{positions.set(s,{x:0,y:0});s.style.setProperty('--dx','0px');s.style.setProperty('--dy','0px')})});
document.querySelector('#year').textContent=new Date().getFullYear();

// Match pointer targets to the opaque image silhouette, not its transparent rectangle.
function buildStickerHitArea(button){const img=button.querySelector('img');if(!img.naturalWidth)return;const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});const size=120;canvas.width=size;canvas.height=size;ctx.drawImage(img,0,0,size,size);const pixels=ctx.getImageData(0,0,size,size).data;const points=[];for(let y=0;y<size;y+=2){for(let x=0;x<size;x+=2){if(pixels[(y*size+x)*4+3]>110)points.push([x/size,y/size])}}if(points.length<3)return;points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lower=[],upper=[];for(const p of points){while(lower.length>=2&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p)}for(const p of points.slice().reverse()){while(upper.length>=2&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p)}const hull=lower.slice(0,-1).concat(upper.slice(0,-1));const w=button.clientWidth,h=button.clientHeight;const ratio=Math.min(w/img.naturalWidth,h/img.naturalHeight);const iw=img.naturalWidth*ratio,ih=img.naturalHeight*ratio,ox=(w-iw)/2,oy=(h-ih)/2;let hit=button.querySelector('.hit-area');if(!hit){hit=document.createElement('span');hit.className='hit-area';hit.setAttribute('aria-hidden','true');button.append(hit)}hit.style.clipPath='polygon('+hull.map(([x,y])=>`${((ox+x*iw)/w*100).toFixed(2)}% ${((oy+y*ih)/h*100).toFixed(2)}%`).join(',')+')';button.classList.remove('shape-loading');}
stickers.forEach(s=>{s.classList.add('shape-loading');const img=s.querySelector('img');if(img.complete)buildStickerHitArea(s);else img.addEventListener('load',()=>buildStickerHitArea(s),{once:true})});
addEventListener('resize',()=>stickers.forEach(buildStickerHitArea));
const projectDialog=document.querySelector('#project-dialog');
let projectTrigger=null;
document.querySelectorAll('.project-open').forEach(link=>link.addEventListener('click',event=>{const html=projectDetails[link.getAttribute('href')];if(!html)return;event.preventDefault();projectTrigger=link;projectDialog.querySelector('.window-title').textContent=link.closest('.project').querySelector('h3').textContent;document.querySelector('#dialog-content').innerHTML=html;projectDialog.showModal();document.body.classList.add('dialog-open');projectDialog.querySelector('.dialog-scroll').scrollTop=0;projectDialog.querySelector('.dialog-close').focus()}));
projectDialog.querySelector('.dialog-close').addEventListener('click',()=>projectDialog.close());
projectDialog.addEventListener('click',event=>{if(event.target===projectDialog){const r=projectDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)projectDialog.close()}});
projectDialog.addEventListener('close',()=>{document.body.classList.remove('dialog-open');projectTrigger?.focus({preventScroll:true})});
// A single, staggered arrival; interactions always take priority over animation.
stickers.forEach((sticker,index)=>{
 const img=sticker.querySelector('img');
 const settle=()=>{if(reduced.matches||scrollY>innerHeight*.4)return;const direction=index%2?1:-1;const animation=img.animate([{opacity:0,transform:`translate(${direction*22}px,-38px) rotate(${direction*7}deg) scale(.94)`},{opacity:1,transform:'translate(0,4px) rotate(0deg) scale(1.012)',offset:.76},{opacity:1,transform:'none'}],{duration:850,delay:index*65,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'});sticker.addEventListener('pointerenter',()=>animation.cancel(),{once:true});sticker.addEventListener('focus',()=>animation.cancel(),{once:true});};
 if(img.complete)settle();else img.addEventListener('load',settle,{once:true});
});


// The hero stays pinned while scrolling moves into it, then dissolves over Copenhagen, which is already in place behind.
const heroSection=document.querySelector('.hero'),cameraSticker=document.querySelector('.camera');
const clamp01=v=>Math.min(1,Math.max(0,v)),smooth=v=>v*v*(3-2*v);
const PINNED=.8,FADE=.95,GONE=1.27,heroCovers=()=>!reduced.matches&&scrollY/innerHeight<(FADE+GONE)/2;
let travelling=false;
function updateHero(){
 if(reduced.matches){heroSection.style.visibility=heroSection.style.opacity='';if(scene)scene.style.transform='';return}
 const s=scrollY/innerHeight,near=clamp01(s/PINNED),fade=smooth(clamp01((s-FADE)/(GONE-FADE)));
 heroSection.style.setProperty('--labels',1-clamp01(s*3));
 heroSection.style.opacity=fade?1-fade:'';heroSection.style.visibility=fade===1?'hidden':'';heroSection.style.pointerEvents=fade?'none':'';
 if(s<PINNED&&scene){
  const p=positions.get(cameraSticker),x=scene.offsetLeft+cameraSticker.offsetLeft+p.x+cameraSticker.offsetWidth*.27,y=scene.offsetTop+cameraSticker.offsetTop+p.y+cameraSticker.offsetHeight*.63,e=near*near;
  scene.style.transformOrigin=`${x-scene.offsetLeft}px ${y-scene.offsetTop}px`;
  scene.style.transform=near?`translate(${((innerWidth/2-x)*e).toFixed(1)}px,${((innerHeight/2-y)*e).toFixed(1)}px) scale(${(1+3.4*e).toFixed(4)})`:'';
 }
}
document.querySelector('#shutter')?.addEventListener('click',()=>{
 const to=innerHeight*1.45;if(reduced.matches){document.querySelector('#about').scrollIntoView();return}
 const from=scrollY,start=performance.now();let halted=false;const halt=()=>{halted=true};addEventListener('wheel',halt,{once:true,passive:true});addEventListener('touchstart',halt,{once:true,passive:true});
 (function step(now){const t=clamp01((now-start)/2100);scrollTo({top:from+(to-from)*smooth(t),behavior:'instant'});if(t<1&&!halted)requestAnimationFrame(step);else{removeEventListener('wheel',halt);removeEventListener('touchstart',halt)}})(start);
});
// The desk: picking an object leans into it, then dissolves into its section.
document.querySelectorAll('a.thing').forEach(link=>link.addEventListener('click',e=>{
 if(reduced.matches||!heroSection.classList.contains('is-live')||e.metaKey||e.ctrlKey||e.shiftKey)return;
 e.preventDefault();if(travelling)return;travelling=true;heroSection.dataset.into=link.dataset.thing;
 const arrive=()=>{const section=document.querySelector(link.hash);section.scrollIntoView({behavior:'instant'});history.pushState(null,'',link.hash);section.tabIndex=-1;section.focus({preventScroll:true});delete heroSection.dataset.into;travelling=false;updatePage()};
 setTimeout(()=>document.startViewTransition?document.startViewTransition(arrive):arrive(),780);
}));
// Autofocus: the brackets lock on to whichever sticker is being looked at.
if(document.querySelector('.person')){
const focusMark=document.querySelector('.focus'),portrait=document.querySelector('.person'),colourPhoto=portrait.querySelector('.in-colour');
function focusOn(s){if(!s){focusMark.classList.remove('locked');return}const r=(s.querySelector('.hit-area')||s).getBoundingClientRect(),h=heroSection.getBoundingClientRect(),cx=r.left+r.width/2-h.left,cy=r.top+r.height/2-h.top,w=s.offsetWidth*(s===portrait?.55:.9),t=s.offsetHeight*.92;for(const[k,v]of[['--fw',w],['--fh',t],['--fx',cx-w/2],['--fy',cy-t/2]])focusMark.style.setProperty(k,`${v}px`);focusMark.classList.add('locked')}
new MutationObserver(()=>focusOn(active&&detail.classList.contains('visible')?active:null)).observe(detail,{attributes:true,attributeFilter:['class','aria-hidden']});
portrait.addEventListener('pointerenter',e=>{const r=portrait.getBoundingClientRect();colourPhoto.style.setProperty('--sx',`${(e.clientX-r.left)/r.width*100}%`);colourPhoto.style.setProperty('--sy',`${(e.clientY-r.top)/r.height*100}%`)});
addEventListener('load',()=>{colourPhoto.src=colourPhoto.dataset.src;if(!reduced.matches&&scrollY<innerHeight*.3)setTimeout(()=>{portrait.classList.add('hello');setTimeout(()=>portrait.classList.remove('hello'),900)},2900)},{once:true});
}

// Two-ink sections: the navigation takes the colour of whatever is beneath it.
const header=document.querySelector('.standard-nav'),workSection=document.querySelector('.work'),projects=[...document.querySelectorAll('.project')],indexLinks=[...document.querySelectorAll('.work-index a')],boardTilt=document.querySelector('.board-tilt'),legs=[...document.querySelectorAll('.leg')];
let pageFrame=0,currentProject=0;
function updatePage(){
 pageFrame=0;updateHero();
 const r=workSection.getBoundingClientRect(),p=Math.min(3.999,Math.max(0,-r.top/(r.height-innerHeight)*4));
 const n=Math.min(3,Math.floor(p+.1));
 if(n!==currentProject){currentProject=n;projects.forEach((el,i)=>el.classList.toggle('is-active',i===n))}
 indexLinks.forEach((a,i)=>i===n?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
 workSection.dataset.over=projects[n].dataset.ink;
 {const q=p+.22,s=Math.min(1,(q%1)/.27);workSection.style.setProperty('--at',q<1?0:Math.min(3,Math.floor(q)-1+s*s*(3-2*s)).toFixed(3))}
 let over='';document.querySelectorAll('[data-over]').forEach(el=>{const b=el.getBoundingClientRect();if(b.top<=40&&b.bottom>40)over=el.dataset.over});
 header.dataset.over=heroCovers()?'':over;
 const w=workSection.getBoundingClientRect();header.classList.toggle('over-work',w.top<=40&&w.bottom>40);
 legs.forEach(leg=>{const b=leg.getBoundingClientRect();leg.firstElementChild.classList.toggle('on',leg.classList.contains('leg-bridge')?b.top<innerHeight*-.12&&b.bottom>innerHeight*.98:b.top<innerHeight*.16&&b.bottom>innerHeight*.7)});
 if(boardTilt&&!reduced.matches){
  const b=boardTilt.getBoundingClientRect();boardTilt.style.setProperty('--tilt',Math.max(0,Math.min(1,(b.top-innerHeight*.3)/(innerHeight*.6))).toFixed(3));
 }
}
const queuePage=()=>{if(!pageFrame)pageFrame=requestAnimationFrame(updatePage)};
addEventListener('scroll',queuePage,{passive:true});addEventListener('resize',queuePage);addEventListener('pageshow',queuePage);updatePage();
const seen=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('seen');seen.unobserve(e.target)}}),{threshold:.35});
document.querySelectorAll('.metro,.skills h2,.hobbies h2,.contact-copy').forEach(el=>seen.observe(el));

// Split-flap board: real text stays in the list for assistive tech; the flaps are decoration.
const FLAPS=' ABCDEFGHIJKLMNOPQRSTUVWXYZ#&.';
const rows=[...document.querySelectorAll('.board-group')].flatMap(group=>{
 const items=[...group.querySelectorAll('li')],width=Math.max(...items.map(li=>li.textContent.length));group.style.setProperty('--cells',width);
 return items.map((li,row)=>{
  const word=li.textContent.toUpperCase().padEnd(width);li.innerHTML=`<span class="sr-only">${li.innerHTML}</span>`;return flapRow(li,word,row);
 });
});
function flapRow(el,word,row){
 const flaps=document.createElement('span');flaps.className='flaps';flaps.setAttribute('aria-hidden','true');
 flaps.innerHTML=[...word].map(()=>'<span class="flap"><b class="top"> </b><b class="bottom"> </b><b class="leaf"> </b></span>').join('');el.append(flaps);
 return{el,word,row,cells:[...flaps.children].map(c=>({top:c.children[0],bottom:c.children[1],leaf:c.children[2],now:' ',busy:false}))};
}
const nap=t=>new Promise(r=>setTimeout(r,t));
async function flip(cell,next){
 const {top,bottom,leaf,now}=cell;
 leaf.className='leaf front';leaf.textContent=now;top.textContent=next;
 await leaf.animate([{transform:'rotateX(0)'},{transform:'rotateX(-90deg)'}],{duration:45,easing:'ease-in'}).finished;
 leaf.className='leaf back';leaf.textContent=next;
 await leaf.animate([{transform:'rotateX(90deg)'},{transform:'rotateX(0)'}],{duration:55,easing:'ease-out'}).finished;
 bottom.textContent=next;leaf.className='leaf';cell.now=next;
}
function setRow(r,turns){r.cells.forEach(async(cell,i)=>{
 const target=cell.want=r.word[i];if(reduced.matches){cell.top.textContent=cell.bottom.textContent=cell.now=target;return}
 if(cell.busy)return;cell.busy=true;await nap(r.row*110+i*38);
 if(target!==' ')for(let k=0;k<turns+i%3;k++)await flip(cell,FLAPS[1+Math.floor(Math.random()*26)]);
 while(cell.now!==cell.want)await flip(cell,cell.want);cell.busy=false;
})}
const boardSeen=new IntersectionObserver(([e])=>{if(e.isIntersecting){boardSeen.disconnect();rows.forEach(r=>setRow(r,5))}},{threshold:.25});if(boardTilt)boardSeen.observe(boardTilt.firstElementChild);
rows.forEach(r=>r.el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!reduced.matches)setRow({...r,row:0},1)}));

// Navigation follows reading position; hover previews the destination.
const mainNav=document.querySelector('.standard-nav nav');
if(mainNav){
 const links=[...mainNav.querySelectorAll('a')];
 const track=document.createElement('span');track.className='nav-track';track.setAttribute('aria-hidden','true');mainNav.append(track);
 let activeLink=null,navFrame=0;
 function moveTrack(link){mainNav.style.setProperty('--nav-visible',link?'1':'0');if(link){mainNav.style.setProperty('--nav-left',`${link.offsetLeft}px`);mainNav.style.setProperty('--nav-width',`${link.offsetWidth}px`)}}
 function updateNav(){navFrame=0;activeLink=links.find(link=>{const section=document.querySelector(link.hash);if(!section)return false;const r=section.getBoundingClientRect();return r.top<=innerHeight*.45&&r.bottom>innerHeight*.45})||null;links.forEach(link=>{if(link===activeLink)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});moveTrack(activeLink)}
 links.forEach(link=>{link.addEventListener('pointerenter',()=>moveTrack(link));link.addEventListener('focus',()=>moveTrack(link));link.addEventListener('blur',()=>moveTrack(activeLink))});mainNav.addEventListener('pointerleave',()=>moveTrack(activeLink));
 const queueNav=()=>{if(!navFrame)navFrame=requestAnimationFrame(updateNav)};addEventListener('scroll',queueNav,{passive:true});addEventListener('resize',queueNav);addEventListener('pageshow',queueNav);document.fonts.ready.then(queueNav);updateNav();
}
function updateCopenhagenTime(){const now=new Date();document.querySelectorAll('.island-time').forEach(el=>{el.textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit'}).format(now);el.dateTime=now.toISOString()})}updateCopenhagenTime();setInterval(updateCopenhagenTime,10000);
