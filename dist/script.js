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
document.querySelector('#year').textContent=new Date().getFullYear();

// Scroll-linked blue-to-white transition; content remains readable without JavaScript.
let scrollFrame=0;
function updateCanvas(){const hero=document.querySelector('.hero');const raw=Math.min(1,Math.max(0,scrollY/(hero.offsetHeight*.7)));const p=reduced.matches?(raw>.4?1:0):raw*raw*(3-2*raw);const mix=(a,b)=>Math.round(a+(b-a)*p);document.body.style.backgroundColor=`rgb(${mix(7,255)},${mix(89,255)},${mix(207,255)})`;document.documentElement.style.setProperty('--grid-opacity',1-p);document.documentElement.style.setProperty('--nav-color',`rgb(${mix(255,24)},${mix(255,34)},${mix(255,50)})`);scrollFrame=0;}
addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(updateCanvas)},{passive:true});addEventListener('resize',updateCanvas);updateCanvas();
const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('in-view');observer.unobserve(entry.target)}})},{threshold:.08});document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));
// Reveal heading words without changing semantic text or line breaks.
document.querySelectorAll('.reveal h2').forEach(heading=>{let index=0;const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);nodes.forEach(node=>{const fragment=document.createDocumentFragment();node.textContent.split(/(\s+)/).forEach(word=>{if(!word.trim()){fragment.append(document.createTextNode(word));return}const clip=document.createElement('span');clip.className='word-clip';const span=document.createElement('span');span.className='word-reveal';span.style.setProperty('--word-index',index++);span.textContent=word;clip.append(span);fragment.append(clip)});node.replaceWith(fragment)})});
function updateProgress(){const range=document.documentElement.scrollHeight-innerHeight;document.documentElement.style.setProperty('--scroll-progress',range>0?scrollY/range:0)}addEventListener('scroll',updateProgress,{passive:true});updateProgress();
// Match pointer targets to the opaque image silhouette, not its transparent rectangle.
function buildStickerHitArea(button){const img=button.querySelector('img');if(!img.naturalWidth)return;const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});const size=120;canvas.width=size;canvas.height=size;ctx.drawImage(img,0,0,size,size);const pixels=ctx.getImageData(0,0,size,size).data;const points=[];for(let y=0;y<size;y+=2){for(let x=0;x<size;x+=2){if(pixels[(y*size+x)*4+3]>110)points.push([x/size,y/size])}}if(points.length<3)return;points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lower=[],upper=[];for(const p of points){while(lower.length>=2&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p)}for(const p of points.slice().reverse()){while(upper.length>=2&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p)}const hull=lower.slice(0,-1).concat(upper.slice(0,-1));const w=button.clientWidth,h=button.clientHeight;const ratio=Math.min(w/img.naturalWidth,h/img.naturalHeight);const iw=img.naturalWidth*ratio,ih=img.naturalHeight*ratio,ox=(w-iw)/2,oy=(h-ih)/2;let hit=button.querySelector('.hit-area');if(!hit){hit=document.createElement('span');hit.className='hit-area';hit.setAttribute('aria-hidden','true');button.append(hit)}hit.style.clipPath='polygon('+hull.map(([x,y])=>`${((ox+x*iw)/w*100).toFixed(2)}% ${((oy+y*ih)/h*100).toFixed(2)}%`).join(',')+')';button.classList.remove('shape-loading');}
stickers.forEach(s=>{s.classList.add('shape-loading');const img=s.querySelector('img');if(img.complete)buildStickerHitArea(s);else img.addEventListener('load',()=>buildStickerHitArea(s),{once:true})});
addEventListener('resize',()=>stickers.forEach(buildStickerHitArea));
const projectDialog=document.querySelector('#project-dialog');
let projectTrigger=null;
document.querySelectorAll('.folder-link').forEach(link=>link.addEventListener('click',event=>{const html=projectDetails[link.getAttribute('href')];if(!html)return;event.preventDefault();projectTrigger=link;const cover=getComputedStyle(link.closest('.folder-project'));['--paper-light','--paper-mid','--paper-dark'].forEach(name=>projectDialog.style.setProperty(name,cover.getPropertyValue(name)));projectDialog.querySelector('.window-title').textContent=link.dataset.title||link.querySelector('h3').textContent;document.querySelector('#dialog-content').innerHTML=html;projectDialog.showModal();document.body.classList.add('dialog-open');projectDialog.querySelector('.dialog-scroll').scrollTop=0;projectDialog.querySelector('.dialog-close').focus()}));
projectDialog.querySelector('.dialog-close').addEventListener('click',()=>projectDialog.close());
projectDialog.addEventListener('click',event=>{if(event.target===projectDialog){const r=projectDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)projectDialog.close()}});
projectDialog.addEventListener('close',()=>{document.body.classList.remove('dialog-open');projectTrigger?.focus({preventScroll:true})});
// A single, staggered arrival; interactions always take priority over animation.
stickers.forEach((sticker,index)=>{
 const img=sticker.querySelector('img');
 const settle=()=>{if(reduced.matches||scrollY>innerHeight*.4)return;const direction=index%2?1:-1;const animation=img.animate([{opacity:0,transform:`translate(${direction*22}px,-38px) rotate(${direction*7}deg) scale(.94)`},{opacity:1,transform:'translate(0,4px) rotate(0deg) scale(1.012)',offset:.76},{opacity:1,transform:'none'}],{duration:850,delay:index*65,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'});sticker.addEventListener('pointerenter',()=>animation.cancel(),{once:true});sticker.addEventListener('focus',()=>animation.cancel(),{once:true});};
 if(img.complete)settle();else img.addEventListener('load',settle,{once:true});
});

addEventListener("pageshow",updateCanvas);


// Reveal content in small groups; no hidden content or scroll interception.
const contentMotionTargets=[...document.querySelectorAll('.about-copy > *, .minimal-copy > *, .type-skill-group, .folder-project, .contact-bottom')];
const contentMotionObserver=new IntersectionObserver(entries=>{
 entries.filter(entry=>entry.isIntersecting).forEach((entry,index)=>{
  contentMotionObserver.unobserve(entry.target);
  if(reduced.matches)return;
  entry.target.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'translateY(0)'}],{duration:720,delay:Math.min(index,3)*85,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
 });
},{threshold:.14});
contentMotionTargets.forEach(el=>contentMotionObserver.observe(el));
const driftingSections=[...document.querySelectorAll('.content > section')];
let contentMotionFrame=0;
function updateContentMotion(){
 contentMotionFrame=0;
 const enabled=!reduced.matches&&innerWidth>600;
 driftingSections.forEach(section=>{
  const rect=section.getBoundingClientRect();
  if(rect.bottom<0||rect.top>innerHeight)return;
  const progress=Math.max(-1,Math.min(1,(rect.top-innerHeight*.35)/innerHeight));
  section.style.setProperty('--section-drift',enabled?`${(progress*14).toFixed(1)}px`:'0px');
  section.querySelectorAll('.folder-project').forEach((folder,index)=>folder.style.setProperty('--folder-drift',enabled?`${(progress*(index%2?16:-12)).toFixed(1)}px`:'0px'));
 });
}
function queueContentMotion(){if(!contentMotionFrame)contentMotionFrame=requestAnimationFrame(updateContentMotion)}
addEventListener('scroll',queueContentMotion,{passive:true});addEventListener('resize',queueContentMotion);reduced.addEventListener('change',()=>{document.querySelectorAll('.content .section, .folder-project').forEach(el=>{el.style.setProperty('--section-drift','0px');el.style.setProperty('--folder-drift','0px')});queueContentMotion()});queueContentMotion();

// Full-screen chapters respond to native scrolling without trapping the page.
const story=document.querySelector('.full-story');
if(story){
 const chapters=[...story.querySelectorAll('.full-chapter')];
 let storyFrame=0;
 function updateStory(){
  storyFrame=0;
  document.querySelector('.standard-nav')?.classList.toggle('nav-on-white',scrollY>innerHeight*.55);
  const storyTop=story.getBoundingClientRect().top;
  const headingCenters=chapters.map(chapter=>{const r=chapter.querySelector('.chapter-heading').getBoundingClientRect();return r.top+r.height/2});
  const lineLength=headingCenters.at(-1)-headingCenters[0];
  story.style.setProperty('--connector-top',`${headingCenters[0]-storyTop}px`);
  story.style.setProperty('--connector-length',`${lineLength}px`);
  story.style.setProperty('--connector-progress',Math.max(0,Math.min(1,(innerHeight*.5-headingCenters[0])/(lineLength||1))));
  chapters.forEach((chapter,index)=>{
   const r=chapter.getBoundingClientRect();
   chapter.classList.toggle('chapter-reached',headingCenters[index]<=innerHeight*.55);
   const entrance=Math.max(0,Math.min(1,(innerHeight-r.top)/(innerHeight*.65)));
   const departure=Math.max(0,Math.min(1,r.bottom/(innerHeight*.5)));
   const visibility=Math.min(entrance,departure);
   const progress=Math.max(0,Math.min(1,(innerHeight*.5-r.top)/(r.height*.65)));
   chapter.style.setProperty('--chapter-shift',reduced.matches?'0px':`${(1-entrance)*65-(1-departure)*35}px`);
   chapter.style.setProperty('--chapter-opacity',reduced.matches?1:.15+.85*visibility);
   chapter.style.setProperty('--chapter-progress',progress.toFixed(4));
   chapter.classList.toggle('chapter-current',r.top<innerHeight*.5&&r.bottom>innerHeight*.5);
  });
 }
 const queueStory=()=>{if(!storyFrame)storyFrame=requestAnimationFrame(updateStory)};
 addEventListener('scroll',queueStory,{passive:true});addEventListener('resize',queueStory);addEventListener('pageshow',queueStory);reduced.addEventListener('change',queueStory);updateStory();
}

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
