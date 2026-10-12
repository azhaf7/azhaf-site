const stickers=[...document.querySelectorAll('.sticker')];
const scene=document.querySelector('.scene');
const detail=document.querySelector('#sticker-detail');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let active=null,drag=null,raf=0,ignoreClick=false;
const positions=new Map(stickers.map(s=>[s,{x:0,y:0}]));
function hideLabel(){detail.classList.remove('visible');detail.setAttribute('aria-hidden','true');if(active)active.classList.remove('active');active=null;}
function placeLabel(s){const r=s.getBoundingClientRect();const w=detail.offsetWidth,h=detail.offsetHeight;detail.style.left=`${Math.max(12,Math.min(innerWidth-w-12,r.left+r.width/2-w/2))}px`;detail.style.top=`${Math.max(12,Math.min(innerHeight-h-12,r.top>h+20?r.top-h-12:r.bottom+10))}px`;}
function showLabel(s){if(drag?.moved)return;if(active!==s)hideLabel();active=s;detail.textContent=s.dataset.label;detail.setAttribute('aria-hidden','false');placeLabel(s);detail.classList.add('visible');}
function applyPosition(s,x,y){const maxX=scene.clientWidth-s.offsetLeft-s.offsetWidth;const maxY=scene.clientHeight-s.offsetTop-s.offsetHeight;const p={x:Math.max(-s.offsetLeft,Math.min(maxX,x)),y:Math.max(-s.offsetTop,Math.min(maxY,y))};positions.set(s,p);s.style.setProperty('--dx',`${p.x}px`);s.style.setProperty('--dy',`${p.y}px`);}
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
addEventListener('scroll',hideLabel,{passive:true});addEventListener('resize',()=>{hideLabel();stickers.forEach(s=>{const p=positions.get(s);applyPosition(s,p.x,p.y)})});
function clock(){document.querySelector('#time').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit'}).format(new Date())}clock();setInterval(clock,60000);document.querySelector('#year').textContent=new Date().getFullYear();
