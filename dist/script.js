const stickers=[...document.querySelectorAll('.sticker')];
const scene=document.querySelector('.scene');
const detail=document.querySelector('#sticker-detail');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let active=null,drag=null,raf=0,ignoreClick=false;
const positions=new Map(stickers.map(s=>[s,{x:0,y:0}]));
function hideLabel(){detail.classList.remove('visible');detail.setAttribute('aria-hidden','true');if(active)active.classList.remove('active');active=null;}
function placeLabel(s){const r=s.getBoundingClientRect();const w=detail.offsetWidth,h=detail.offsetHeight;detail.style.left=`${Math.max(12,Math.min(innerWidth-w-12,r.left+r.width/2-w/2))}px`;detail.style.top=`${Math.max(12,Math.min(innerHeight-h-12,r.top>h+20?r.top-h-12:r.bottom+10))}px`;}
function showLabel(s){if(drag?.moved)return;if(active!==s)hideLabel();active=s;detail.textContent=s.dataset.label;detail.setAttribute('aria-hidden','false');placeLabel(s);detail.classList.add('visible');}
function applyPosition(s,x,y){const r=scene.getBoundingClientRect();const baseX=r.left+s.offsetLeft,baseY=r.top+s.offsetTop;const p={x:Math.max(8-baseX,Math.min(innerWidth-8-baseX-s.offsetWidth,x)),y:Math.max(8-baseY,Math.min(innerHeight-8-baseY-s.offsetHeight,y))};positions.set(s,p);s.style.setProperty('--dx',`${p.x}px`);s.style.setProperty('--dy',`${p.y}px`);}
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
document.querySelector('#reset-stickers').addEventListener('click',()=>{hideLabel();stickers.forEach(s=>{positions.set(s,{x:0,y:0});s.style.setProperty('--dx','0px');s.style.setProperty('--dy','0px');s.style.setProperty('--rx','0deg');s.style.setProperty('--ry','0deg')})});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideLabel()});
document.addEventListener('click',e=>{if(!e.target.closest('.sticker'))hideLabel()});
addEventListener('scroll',hideLabel,{passive:true});addEventListener('resize',()=>{hideLabel();stickers.forEach(s=>{positions.set(s,{x:0,y:0});s.style.setProperty('--dx','0px');s.style.setProperty('--dy','0px')})});
function clock(){document.querySelector('#time').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit'}).format(new Date())}clock();setInterval(clock,60000);document.querySelector('#year').textContent=new Date().getFullYear();

// Scroll-linked blue-to-white transition; content remains readable without JavaScript.
let scrollFrame=0;
function updateCanvas(){const hero=document.querySelector('.hero');const raw=Math.min(1,Math.max(0,scrollY/(hero.offsetHeight*.7)));const p=reduced.matches?(raw>.4?1:0):raw*raw*(3-2*raw);const mix=(a,b)=>Math.round(a+(b-a)*p);document.body.style.backgroundColor=`rgb(${mix(7,255)},${mix(89,255)},${mix(207,255)})`;document.documentElement.style.setProperty('--grid-opacity',1-p);document.documentElement.style.setProperty('--nav-color',`rgb(${mix(255,24)},${mix(255,34)},${mix(255,50)})`);scrollFrame=0;}
addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(updateCanvas)},{passive:true});addEventListener('resize',updateCanvas);updateCanvas();
const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('in-view');observer.unobserve(entry.target)}})},{threshold:.08});document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));
// Reveal heading words without changing semantic text or line breaks.
document.querySelectorAll('.reveal h2').forEach(heading=>{let index=0;const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);nodes.forEach(node=>{const fragment=document.createDocumentFragment();node.textContent.split(/(\s+)/).forEach(word=>{if(!word.trim()){fragment.append(document.createTextNode(word));return}const clip=document.createElement('span');clip.className='word-clip';const span=document.createElement('span');span.className='word-reveal';span.style.setProperty('--word-index',index++);span.textContent=word;clip.append(span);fragment.append(clip)});node.replaceWith(fragment)})});
function updateProgress(){const range=document.documentElement.scrollHeight-innerHeight;document.documentElement.style.setProperty('--scroll-progress',range>0?scrollY/range:0)}addEventListener('scroll',updateProgress,{passive:true});updateProgress();
