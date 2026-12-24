/* Icons, navigation and the mockup's own controls, shared by every page in this set. */
const I={
check:'<path d="M20 6 9 17l-5-5"/>',back:'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
send:'<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
chat:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
home:'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
chart:'<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
calendar:'<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
wallet:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',chevron:'<path d="m9 18 6-6-6-6"/>',x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
trophy:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
grid:'<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
list:'<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
help:'<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'
};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const Q=new URLSearchParams(location.search), FRAMED=Q.has('framed');
const href=o=>{const q=new URLSearchParams(location.search);q.delete('framed');for(const k in o)q.set(k,o[k]);return '?'+q};

/* Shows the page, or on a desktop screen the page inside a phone frame.
   views: which sizes it's designed for; the first is where it opens. */
function start({name,views,param='state',states,render}){
  const now=Q.get(param)||Object.keys(states||{})[0];
  const framed=!FRAMED&&innerWidth>=700&&(Q.get('view')||views[0])==='phone';
  if(!FRAMED){
    const link=(o,t,on)=>`<a href="${href(o)}"${on?' aria-current="true"':''}>${t}</a>`;
    document.body.insertAdjacentHTML('afterbegin',`<div class="mock" role="region" aria-label="Mockup controls (not part of the design)"><strong>${name}</strong>
      ${Object.entries(states||{}).map(([k,t])=>link({[param]:k},t,k===now)).join('')}
      ${views.length>1&&innerWidth>=700?'<i></i>'+link({view:'phone'},'Phone',framed)+link({view:'desktop'},'Desktop',!framed):''}
      <i></i><a href="index.html">All pages</a></div>`);
  }
  if(framed){
    const q=new URLSearchParams(location.search);q.set('framed','1');
    $('#app').innerHTML=`<iframe class="phone-frame" title="${name} on a phone" src="?${q}"></iframe>`;
    return;
  }
  render($('#app'),now);
}
/* Links between mockups open in the whole window; links to screens that aren't drawn say so. */
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href],[data-off]');if(!a||a.closest('.mock'))return;
  const h=a.getAttribute('href')||'#';
  if(a.dataset.off!==undefined||h==='#'){e.preventDefault();$('.mock-note')?.remove();
    document.body.insertAdjacentHTML('beforeend',`<p class="mock-note" role="status">${a.dataset.off||a.textContent.trim()} isn’t part of this mockup.</p>`);
    setTimeout(()=>$('.mock-note')?.remove(),2600);}
  else if(FRAMED&&!/^(#|sms:|tel:|https?:)/.test(h)){e.preventDefault();window.top.location.href=new URL(h,location.href.split('?')[0]).href;}
});

const badge=(n,what)=>n?`<span class="count" aria-hidden="true">${n}</span><span class="sr-only">, ${n} ${what}</span>`:'';
const item=([label,icon,to,n],cur)=>`<a href="${to||'#'}"${label===cur?' aria-current="page"':''}>${ic(icon)}${label}${badge(n,'unread')}</a>`;
const PLAYER=[['Home','home','profile.html'],['Standings','chart'],['Messages','chat','messages.html',1]];
const ADMIN=[['Dashboard','grid','admin.html'],['Players','users'],['Divisions','trophy'],['Sessions','calendar'],['Matches','list'],['Standings','chart'],['Messages','chat']];
const playerNav=cur=>({
  side:`<nav class="side" aria-label="Main"><img src="logo.svg" alt="CSOPL" width="115" height="46">${PLAYER.map(i=>item(i,cur)).join('')}${item(['Help','help'])}${item(['Contact us','phone'])}
    <div class="who"><p>Alex Moreno</p><button data-off="Sign out">${ic('logout')}Sign out</button></div></nav>`,
  tabs:`<nav class="tabs" aria-label="Main">${PLAYER.map(i=>item(i,cur)).join('')}</nav>`});
const adminNav=cur=>{const pick=n=>ADMIN.find(i=>i[0]===n);return{
  side:`<nav class="side" aria-label="Main"><img src="logo.svg" alt="CSOPL" width="115" height="46">${ADMIN.map(i=>item(i,cur)).join('')}${item(['League site','home','landing.html'])}
    <div class="who"><p>League admin</p><button data-off="Sign out">${ic('logout')}Sign out</button></div></nav>`,
  tabs:`<nav class="tabs" aria-label="Main">${['Dashboard','Matches','Players','Messages'].map(n=>item(pick(n),cur)).join('')}<button type="button" id="more" aria-haspopup="dialog">${ic('more')}More</button></nav>`}};
