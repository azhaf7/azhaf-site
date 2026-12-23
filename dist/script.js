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
const dialogContent=document.querySelector('#dialog-content');
// One board per boat, in the order of the projects. Each works like the project it describes.
const BOARDS=[
 {kind:'report',line:'An Android app for reporting issues at work.',steps:[['Open','Report it','Pick a category, add photos and send it from your phone.'],['In progress','Talk it through','Every report has its own private conversation with the administrators.'],['Resolved','Close it','Filter reports by status and follow each one until it’s sorted.']],built:'Native Android in Kotlin and Jetpack Compose. Node.js, Express and PostgreSQL behind it.'},
 {kind:'planner',line:'A shared task list that keeps a team up to date.',steps:[['Start with an idea','Start with an idea','AI assistance turns a rough idea into a list of tasks.'],['Bring in the team','Bring in the team','Shared workspaces, with permissions for who gets access.'],['Plan the week','Plan the week','See the same work as a calendar or as a task list.'],['Stay in sync','Stay in sync','Everyone’s changes show up for the whole team, through Firebase.']],built:'Blazor screens in a WPF desktop app, written in C# on .NET 8. Firebase for data and sign-in.'},
 {kind:'hotel',line:'A place to find a room, book a stay, and pay online.',steps:[['101','Find a room','Browse the rooms and see which ones are available.'],['102','Book and pay','Make a reservation and pay through Stripe.'],['103','Sign in','Guests and staff each get access to their own areas.'],['104','Run the desk','Staff manage rooms and bookings from an admin dashboard.']],built:'React in front, Node.js and Express behind. Supabase for data, JWT for access, Stripe for payments.'},
 {kind:'jobs',line:'Keep track of applications, companies, and interviews in one place.',steps:[['Wishlist','Save the good ones','Keep each role together with its company and contacts.'],['Applied','See everything','Switch between a Kanban board and a sortable table, or search by role or company.'],['Interview','Prepare','Interview rounds stay connected to the application they belong to.'],['Offer','Know how it’s going','Stage counts, offers and response rate, by company.']],built:'React and Vite in front, Node.js and Express behind, MongoDB Atlas for data.'}];
function makeBoard({kind,line,steps,built},name,page,source){
 const b=document.createElement('section');b.className='board';b.setAttribute('aria-label',name);
 b.innerHTML=`<div class="board-face ${kind}"><h2 id="dialog-title">${name}</h2><p class="line">${line}</p><div class="play"><div class="steps" role="tablist" aria-label="${name}, step by step">${steps.map(([tab],i)=>`<button type="button" role="tab" id="step-${i}" aria-controls="step-card"><i aria-hidden="true"></i><span>${tab}</span></button>`).join('')}</div><div class="card" id="step-card" role="tabpanel"><h3></h3><p></p>${kind==='report'?'<b class="verdict" aria-hidden="true"></b>':''}</div></div><p class="built"><strong>Built with</strong> ${built}</p><p class="board-links">${source?`<a class="text-link" href="${source.href}" target="_blank" rel="noopener">${source.textContent.replace(/\s*↗/,'')}</a>`:''}<a class="more" href="${page}">Unroll the chart</a></p></div>`;
 const tabs=[...b.querySelectorAll('[role=tab]')],card=b.querySelector('.card'),face=b.firstElementChild;
 b.pick=n=>{
  n=Math.min(tabs.length-1,Math.max(0,n));b.step=n;face.style.setProperty('--n',n);tabs.forEach((t,i)=>{t.setAttribute('aria-selected',i===n);t.tabIndex=i===n?0:-1;t.classList.toggle('done',i<=n)});
  card.setAttribute('aria-labelledby',`step-${n}`);card.children[0].textContent=steps[n][1];card.children[1].textContent=steps[n][2];const stamp=card.querySelector('.verdict');if(stamp)stamp.textContent=steps[n][0];
  card.classList.remove('fresh');void card.offsetWidth;card.classList.add('fresh');
 };
 tabs.forEach((t,i)=>t.addEventListener('click',()=>b.pick(i)));b.pick(0);return b;
}
let projectTrigger=null,goingTo=0;
document.querySelectorAll('.project-open').forEach((link,i)=>link.addEventListener('click',event=>{
 const html=projectDetails[link.getAttribute('href')];if(!html)return;event.preventDefault();projectTrigger=link;dialogContent.innerHTML=html;
 // In 3D you step aboard and the details hang below deck; without it they open in a side sheet.
 const inside=walk.classList.contains('open')&&BOARDS[i]&&window.scenes?.visit(0,true);projectDialog.classList.toggle('inside',!!inside);
 projectDialog.querySelector('.window-title').textContent=link.closest('.project').querySelector('h3').textContent;
 if(inside){
  document.body.classList.add('in-shop');
  const board=makeBoard(BOARDS[i],projectDialog.querySelector('.window-title').textContent,link.getAttribute('href'),dialogContent.querySelector('.project-source a')),leave=document.createElement('button');leave.type='button';leave.className='leave';leave.textContent='Back to the quay';
  dialogContent.replaceChildren(board,leave);
 }
 projectDialog.showModal();document.body.classList.add('dialog-open');projectDialog.querySelector('.dialog-scroll').scrollTop=0;
 if(inside)showBoard(1);else projectDialog.querySelector('.dialog-close').focus();
}));
async function showBoard(n){   // 1 steps aboard and lets the board down, 0 pulls it up and steps off
 if(n===goingTo)return;goingTo=n;unroll(false);const board=dialogContent.querySelector('.board');board.classList.remove('down');if(n)dialogContent.querySelector('.leave').focus({preventScroll:true});
 await window.scenes.visit(n);if(goingTo!==n)return;if(!n)return projectDialog.close();board.classList.add('down');board.querySelector('[aria-selected=true]').focus({preventScroll:true});
}
// The full details are a sea chart, unrolled across the cabin in place of the board.
function unroll(open){
 const board=dialogContent.querySelector('.board'),leave=dialogContent.querySelector('.leave');let sheet=dialogContent.querySelector('.sheet');
 if(!open){if(!sheet)return false;sheet.classList.remove('open');sheet.addEventListener('transitionend',()=>sheet.remove(),{once:true});setTimeout(()=>sheet.remove(),900);leave.textContent='Back to the quay';if(goingTo){board.classList.add('down');board.querySelector('.more').focus({preventScroll:true})}return true}
 if(sheet)return;const name=board.getAttribute('aria-label'),more=board.querySelector('.more');sheet=document.createElement('div');sheet.className='sheet';sheet.innerHTML=`<i></i><div class="paper"><h2>${name}</h2><p class="chart-lead">${board.querySelector('.line').textContent}</p></div><i></i>`;
 sheet.children[1].append(makeChart(projectDetails[more.getAttribute('href')],name));dialogContent.append(sheet);board.classList.remove('down');leave.textContent='Roll up the chart';void sheet.offsetWidth;sheet.classList.add('open');sheet.querySelector('[role=tab]').focus({preventScroll:true});
}
const closeProject=()=>projectDialog.classList.contains('inside')?showBoard(0):projectDialog.close();
projectDialog.querySelector('.dialog-close').addEventListener('click',closeProject);
projectDialog.addEventListener('cancel',event=>{if(projectDialog.classList.contains('inside')&&goingTo){event.preventDefault();unroll(false)||showBoard(0)}});
projectDialog.addEventListener('click',event=>{
 if(event.target.closest('.leave'))return unroll(false)||showBoard(0);if(event.target.closest('.more')&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey){event.preventDefault();return unroll(true)}
 if(event.target===projectDialog&&!projectDialog.classList.contains('inside')){const r=projectDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)projectDialog.close()}});
projectDialog.addEventListener('keydown',event=>{const by={ArrowRight:1,ArrowLeft:-1}[event.key];if(by&&goingTo&&projectDialog.classList.contains('inside')){const board=dialogContent.querySelector('.board.down');if(!board)return;event.preventDefault();board.pick(board.step+by);board.querySelector('[aria-selected=true]').focus({preventScroll:true})}});
// Drag anywhere off the boards to turn the project on its stand.
projectDialog.addEventListener('pointerdown',event=>{
 if(goingTo!==1||!projectDialog.classList.contains('inside')||event.target.closest('.board,.sheet,button'))return;let x=event.clientX;projectDialog.classList.add('turning');
 const move=e=>{window.scenes.spin((e.clientX-x)*.011);x=e.clientX},stop=()=>{projectDialog.classList.remove('turning');removeEventListener('pointermove',move);removeEventListener('pointerup',stop);removeEventListener('pointercancel',stop)};addEventListener('pointermove',move);addEventListener('pointerup',stop);addEventListener('pointercancel',stop)});
projectDialog.addEventListener('close',()=>{if(projectDialog.classList.contains('inside')){goingTo=0;window.scenes.visit(0,true)}document.body.classList.remove('dialog-open','in-shop');projectTrigger?.focus({preventScroll:true})});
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
addEventListener('pageshow',e=>{if(e.persisted){delete heroSection?.dataset.into;travelling=false}});   // back from Quick view
document.querySelectorAll('a.thing').forEach(link=>link.addEventListener('click',e=>{
 if(reduced.matches||!heroSection.classList.contains('is-live')||e.metaKey||e.ctrlKey||e.shiftKey)return;
 e.preventDefault();if(travelling)return;travelling=true;heroSection.dataset.into=link.dataset.thing;
 const arrive=()=>{const section=document.querySelector(link.hash);section.scrollIntoView({behavior:'instant'});history.pushState(null,'',link.hash);section.tabIndex=-1;section.focus({preventScroll:true});delete heroSection.dataset.into;travelling=false;updatePage()};
 if(!link.hash){setTimeout(()=>{location.href=link.href},900);return}   // the browser dissolves between the two pages (site.css)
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
const header=document.querySelector('.standard-nav'),workSection=document.querySelector('.work'),projects=[...document.querySelectorAll('.project')],indexLinks=[...document.querySelectorAll('.work-index a')],voyage=document.querySelector('.voyage'),voyageStage=voyage.firstElementChild,walk=document.querySelector('.walk'),legs=[...document.querySelectorAll('.leg')];
let pageFrame=0;
// Work is one stop however many projects there are: window.berth counts along the line of boats and scenes.js sails them in.
window.berth=0;const moored=()=>(berth%projects.length+projects.length)%projects.length;
function sail(by){window.berth+=by;updatePage();const list=document.querySelector('.work-index'),a=indexLinks[moored()];list.scrollTo({left:a.offsetLeft-(list.clientWidth-a.offsetWidth)/2,behavior:reduced.matches?'auto':'smooth'})}
function callIn(hash){const n=+(/^#work-(\d+)$/.exec(hash)?.[1]||0)-1;if(!projects[n])return;const half=projects.length/2;let by=n-moored();if(by>half)by-=projects.length;if(by<-half)by+=projects.length;if(by)sail(by)}
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#work-"]');if(!a)return;callIn(a.getAttribute('href'));if(a.closest('.work-index')&&walk.classList.contains('open'))e.preventDefault()},true);
document.querySelectorAll('.quay button').forEach((b,i)=>b.addEventListener('click',()=>sail(i?1:-1)));
document.querySelector('.quay').addEventListener('keydown',e=>{const by={ArrowRight:1,ArrowLeft:-1}[e.key];if(!by)return;e.preventDefault();sail(by);if(e.target.closest('.work-index'))indexLinks[moored()].focus({preventScroll:true})});
addEventListener('hashchange',()=>callIn(location.hash));
function updatePage(){
 pageFrame=0;updateHero();
 const open=walk.classList.contains('open');let gone=false;
 if(open){
  // The ride dissolves into the carriage, the card shows while you stand on the quay (see QUAY in scenes.js), and the cinema screen dissolves into the bay.
  const u=walk.firstElementChild.offsetHeight,k=-walk.getBoundingClientRect().top/u,out=k-(walk.offsetHeight/u-2);
  voyageStage.style.opacity=k>0?1-smooth(clamp01((k-.44)/.18)):'';voyage.style.visibility=k>.63?'hidden':'';voyage.classList.toggle('boarding',k>.015);
  gone=out>.6;walk.style.opacity=out>.28?1-smooth(clamp01((out-.28)/.31)):'';walk.style.visibility=gone?'hidden':'';if(out>.4)document.querySelector('.contact-copy').classList.add('seen');
  const p=-workSection.getBoundingClientRect().top/u,quay=p>.85&&p<2.4,on=quay?moored():-1;
  projects.forEach((el,i)=>el.classList.toggle('is-active',i===on));workSection.querySelector('.work-copy').classList.toggle('on',quay);indexLinks.forEach((a,i)=>i===on?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
 }
 let over='';document.querySelectorAll('[data-over]').forEach(el=>{if(open&&(gone?walk.contains(el):el.classList.contains('contact')))return;const b=el.getBoundingClientRect();if(b.top<=40&&b.bottom>40)over=el.dataset.over});
 header.dataset.over=heroCovers()?'':over;
 legs.forEach(leg=>{const b=leg.getBoundingClientRect();leg.firstElementChild.classList.toggle('on',leg.classList.contains('leg-bridge')?b.top<innerHeight*-.12&&b.bottom>innerHeight*.98:b.top<innerHeight*.16&&b.bottom>innerHeight*.7)});
}
const queuePage=()=>{if(!pageFrame)pageFrame=requestAnimationFrame(updatePage)};
addEventListener('scroll',queuePage,{passive:true});addEventListener('resize',queuePage);addEventListener('pageshow',queuePage);updatePage();callIn(location.hash);
// Arriving at a section, or coming back from a project, starts right there. scenes.js calls this once the page has its full height.
const root=document.documentElement,back=['back_forward','reload'].includes(performance.getEntriesByType('navigation')[0]?.type);let place=null;try{place=JSON.parse(sessionStorage.place||'null')}catch{}
function land(){
 if(!root.classList.contains('landing'))return;
 if(back&&place){if(place.berth!==berth)sail(place.berth-berth);scrollTo({top:place.y,behavior:'instant'})}else{callIn(location.hash);let to=null;try{to=document.querySelector(location.hash)}catch{}to?.scrollIntoView({behavior:'instant'})}
 updatePage();
}
addEventListener('load',()=>{land();const t0=performance.now();(function wait(){if(window.scenes&&!scenes.settled()&&performance.now()-t0<2500)return setTimeout(wait,60);root.classList.remove('landing');history.scrollRestoration='auto'})()});
addEventListener('pagehide',()=>{try{sessionStorage.place=JSON.stringify({y:scrollY,berth})}catch{}});
const seen=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('seen');seen.unobserve(e.target)}}),{threshold:.35});
document.querySelectorAll('.metro,.skills h2,.hobbies h2,.contact-copy').forEach(el=>seen.observe(el));
// scenes.js decides whether there is 3D; only then can you step aboard, and Contact waits for the walk to end.
addEventListener('load',()=>{if(!walk.classList.contains('open'))return;seen.unobserve(document.querySelector('.contact-copy'));document.querySelectorAll('.project-open').forEach(a=>{a.textContent='Step aboard'})});
// A long way along the page, links dissolve instead of racing through everything in between.
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]:not(.thing)'),hash=a?.getAttribute('href');if(!a||hash.length<2||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||reduced.matches||!document.startViewTransition)return;const to=document.querySelector(hash);if(!to||Math.abs(to.getBoundingClientRect().top)<innerHeight*1.6)return;e.preventDefault();document.startViewTransition(()=>{to.scrollIntoView({behavior:'instant'});history.pushState(null,'',hash);updatePage()})});

// Navigation follows reading position; hover previews the destination.
const mainNav=document.querySelector('.standard-nav nav');
if(mainNav){
 const links=[...mainNav.querySelectorAll('a')];
 const track=document.createElement('span');track.className='nav-track';track.setAttribute('aria-hidden','true');mainNav.append(track);
 let activeLink=null,navFrame=0;
 function moveTrack(link){mainNav.style.setProperty('--nav-visible',link?'1':'0');if(link){mainNav.style.setProperty('--nav-left',`${link.offsetLeft}px`);mainNav.style.setProperty('--nav-width',`${link.offsetWidth}px`)}}
 function updateNav(){navFrame=0;activeLink=links.find(link=>{const section=document.querySelector(link.hash);if(!section||walk.style.visibility==='hidden'&&walk.contains(section))return false;const r=section.getBoundingClientRect();return r.top<=innerHeight*.45&&r.bottom>innerHeight*.45})||null;links.forEach(link=>{if(link===activeLink)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});moveTrack(activeLink)}
 links.forEach(link=>{link.addEventListener('pointerenter',()=>moveTrack(link));link.addEventListener('focus',()=>moveTrack(link));link.addEventListener('blur',()=>moveTrack(activeLink))});mainNav.addEventListener('pointerleave',()=>moveTrack(activeLink));
 const queueNav=()=>{if(!navFrame)navFrame=requestAnimationFrame(updateNav)};addEventListener('scroll',queueNav,{passive:true});addEventListener('resize',queueNav);addEventListener('pageshow',queueNav);document.fonts.ready.then(queueNav);updateNav();
}
function updateCopenhagenTime(){const now=new Date();document.querySelectorAll('.island-time').forEach(el=>{el.textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit'}).format(now);el.dateTime=now.toISOString()})}updateCopenhagenTime();setInterval(updateCopenhagenTime,10000);
