// A project's details as a sea chart: every part of the build is a port, and a small boat sails between them.
// Used below deck (script.js) and on the pages in projects/.
function makeChart(html,name){
 const t=document.createElement('template');t.innerHTML=html;const all=q=>[...t.content.querySelectorAll(q)],still=matchMedia('(prefers-reduced-motion: reduce)');
 const ports=all('.project-stack dl>div').map(d=>({name:d.querySelector('dt').textContent,tech:d.querySelector('strong').textContent,text:d.querySelector('p').textContent})),slim=matchMedia('(max-width:800px)').matches,W=slim?390:900,H=slim?430:470,n=ports.length,seed=name.length;
 const hash=k=>{const v=Math.sin(k*127.1+seed*311.7)*43758.5;return v-Math.floor(v)},spot=i=>{const a=n>1?i/(n-1):.5,side=(i+seed)%2;return slim?[side?W*.72:W*.27,52+a*(H-125)]:[110+a*(W-220),side?H*.29:H*.64]};
 const at=ports.map((_,i)=>spot(i)),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 const coast=(i,k)=>{const p=Array.from({length:13},(_,j)=>{const a=j/13*Math.PI*2,r=(slim?30:46)*k*(.72+.5*hash(i*13+j));return [at[i][0]+Math.cos(a)*r*1.35,at[i][1]+Math.sin(a)*r]});let d='M'+mid(p[12],p[0]);p.forEach((q,j)=>{d+=`Q${q} ${mid(q,p[(j+1)%13])}`});return d+'Z'};
 const route=at.slice(1).reduce((d,b,i)=>{const a=at[i];return d+(slim?`C${a[0]} ${mid(a,b)[1]} ${b[0]} ${mid(a,b)[1]} ${b}`:`C${mid(a,b)[0]} ${a[1]} ${mid(a,b)[0]} ${b[1]} ${b}`)},'M'+at[0]);
 const waves=Array.from({length:slim?14:30},(_,k)=>[hash(k+90)*(W-60)+20,hash(k+190)*(H-40)+20]).filter(p=>at.every(q=>Math.hypot((p[0]-q[0])*.8,p[1]-q[1])>(slim?58:92))).map(([x,y])=>`<path d="M${x} ${y}q5-6 10 0t10 0t10 0"/>`).join('');
 const rose=`<g transform="translate(${slim?[W*((seed+1)%2?.24:.78),H*.5]:[W*.5,H*((seed%2)?.84:.86)]}) scale(${slim?.62:.9})"><circle r="38" fill="none"/><circle r="31" fill="none"/>${[0,90,180,270].map(a=>`<path transform="rotate(${a})" d="M0-52 8-8 0 0Z" fill="currentColor"/><path transform="rotate(${a})" d="M0-52-8-8 0 0Z" fill="var(--cream)"/>`).join('')}</g>`;
 const s=document.createElement('section');s.className='chart';s.setAttribute('aria-label',`${name} in detail`);
 s.innerHTML=`<div class="chart-top"><div class="chart-map" style="aspect-ratio:${W}/${H}"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><g class="sea">${waves}${rose}</g>${at.map((_,i)=>`<path class="depth" d="${coast(i,1.75)}"/><path class="depth" d="${coast(i,1.38)}"/><path class="land" d="${coast(i,1)}"/>`).join('')}<path class="route" d="${route}"/>${at.map(p=>`<circle class="buoy" cx="${p[0]}" cy="${p[1]}" r="${slim?6:8}"/>`).join('')}<g class="ship"><g><path class="hull" d="M-24 4H24L16 17H-16Z"/><path class="sail" d="M-2-34V0H-21Z"/><path class="sail" d="M3-28 19 0H3Z"/></g></g></svg><div role="tablist" aria-label="How ${name} is built">${ports.map((p,i)=>`<button type="button" role="tab" id="port-${i}" aria-controls="port-note" style="left:${at[i][0]/W*100}%;top:${(at[i][1]+(slim?38:58))/H*100}%">${p.name}</button>`).join('')}</div></div><div class="port-note" id="port-note" role="tabpanel"><h3></h3><p></p></div></div>
 <div class="cargo"><h2>What’s on board</h2><ul>${all('.project-features li').map(l=>`<li>${l.innerHTML}</li>`).join('')}</ul></div><div class="log"><h2>Ship’s log</h2>${all('.project-notes section').map(l=>`<section>${l.innerHTML}</section>`).join('')}</div>`;
 const tabs=[...s.querySelectorAll('[role=tab]')],note=s.querySelector('.port-note'),line=s.querySelector('.route'),ship=s.querySelector('.ship');let here=0,frame=0;
 const put=v=>{here=v;const long=line.getTotalLength(),p=line.getPointAtLength(v*long),q=line.getPointAtLength(Math.min(1,v+.01)*long);ship.setAttribute('transform',`translate(${p.x} ${p.y-(slim?10:14)}) scale(${slim?.8:1})`);return q.x<p.x?-1:1};
 const where=i=>{const long=line.getTotalLength();let best=0,d=1e9;for(let k=0;k<=200;k++){const p=line.getPointAtLength(long*k/200),e=Math.hypot(p.x-at[i][0],p.y-at[i][1]);if(e<d){d=e;best=k/200}}return best};
 s.pick=i=>{
  i=Math.min(n-1,Math.max(0,i));s.step=i;tabs.forEach((b,k)=>{b.setAttribute('aria-selected',k===i);b.tabIndex=k===i?0:-1});note.setAttribute('aria-labelledby',`port-${i}`);note.children[0].textContent=ports[i].tech;note.children[1].textContent=ports[i].text;note.classList.remove('fresh');void note.offsetWidth;note.classList.add('fresh');
  const from=here,to=where(i),t0=performance.now();cancelAnimationFrame(frame);if(still.matches||from===to)return put(to);
  const go=t=>{const k=Math.min(1,Math.max(0,(t-t0)/1100)),e=k*k*(3-2*k);const face=put(from+(to-from)*e)*(to<from?-1:1);ship.firstElementChild.setAttribute('transform',`scale(${face} 1) rotate(${Math.sin(k*Math.PI*4)*5*(1-k)})`);if(k<1)frame=requestAnimationFrame(go)};frame=requestAnimationFrame(go);
 };
 tabs.forEach((b,i)=>b.addEventListener('click',()=>s.pick(i)));
 s.querySelector('[role=tablist]').addEventListener('keydown',e=>{const by={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!by)return;e.preventDefault();e.stopPropagation();s.pick(s.step+by);tabs[s.step].focus({preventScroll:true})});
 s.pick(0);return s;
}
// On a project's own page the chart takes the place of the plain text, which stays for when there is no JavaScript.
{const story=document.querySelector('.project-story'),html=story&&typeof projectDetails!=='undefined'&&projectDetails['projects/'+location.pathname.split('/').pop().replace(/(\.html)?$/,'.html')];if(html)story.replaceWith(makeChart(html,document.querySelector('h1').textContent))}
