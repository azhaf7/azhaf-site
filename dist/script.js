const stickers=[...document.querySelectorAll('.sticker')];
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
stickers.forEach(sticker=>{
 sticker.addEventListener('pointermove',e=>{if(reduced.matches||e.pointerType==='touch')return;const r=sticker.getBoundingClientRect();sticker.style.setProperty('--ry',`${((e.clientX-r.left)/r.width-.5)*24}deg`);sticker.style.setProperty('--rx',`${-((e.clientY-r.top)/r.height-.5)*20}deg`);});
 sticker.addEventListener('pointerleave',()=>{sticker.style.setProperty('--ry','0deg');sticker.style.setProperty('--rx','0deg');});
 sticker.addEventListener('click',()=>{const open=!sticker.classList.contains('active');stickers.forEach(s=>{s.classList.remove('active');s.setAttribute('aria-expanded','false')});if(open){sticker.classList.add('active');sticker.setAttribute('aria-expanded','true')}});
});
function closeStickers(){stickers.forEach(s=>{s.classList.remove('active');s.setAttribute('aria-expanded','false')})}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeStickers()});
document.addEventListener('click',e=>{if(!e.target.closest('.sticker'))closeStickers()});
function clock(){document.querySelector('#time').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit'}).format(new Date());}clock();setInterval(clock,60000);document.querySelector('#year').textContent=new Date().getFullYear();
