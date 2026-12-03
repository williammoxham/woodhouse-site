/* Woodhouse: Looks engine.
   Runs first thing in every page's <head>. Applies the active look (colors, pattern, particles,
   logo finish, video tint) before anything paints, using the copy saved on this device, then
   checks /api/theme for the current look and swaps it in if it changed.
   Looks are set in the private panel at /cellar-admin (Looks tab). */
(function(){
var root=document.documentElement,KEY='wh-look-v1';
var HOUSE={id:'house',name:'House',colors:{bg:'#0a0f0f',accent:'#89d8d0',text:'#f2ead9',warm:'#e3a95c',trim:'#c4915c',soft:'#c8d4d1',muted:'#9db0ac',surface:'#111918',surface2:'#18221f',accent2:'#5fb3ab',deep:'#1f4b47',onAccent:'#0b1211'},
  pattern:{type:'none'},particles:'bubbles',finish:'ebony',tint:{color:'#000000',strength:0}};

/* ---------- color math ---------- */
function hex(h){h=String(h||'').trim();if(/^#[0-9a-f]{3}$/i.test(h))h='#'+h[1]+h[1]+h[2]+h[2]+h[3]+h[3];return /^#[0-9a-f]{6}$/i.test(h)?h.toLowerCase():null;}
function rgb(h){h=hex(h)||'#000000';return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];}
function toHex(c){return '#'+c.map(function(v){v=Math.max(0,Math.min(255,Math.round(v)));return (v<16?'0':'')+v.toString(16);}).join('');}
function mix(a,b,t){var x=rgb(a),y=rgb(b);return toHex([x[0]+(y[0]-x[0])*t,x[1]+(y[1]-x[1])*t,x[2]+(y[2]-x[2])*t]);}
function lum(h){return rgb(h).map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);}).reduce(function(s,v,i){return s+v*[.2126,.7152,.0722][i];},0);}
function contrast(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function best(on,opts){return opts.slice().sort(function(p,q){return contrast(on,q)-contrast(on,p);})[0];}

/* every token the stylesheet uses, worked out from the five main colors */
function tokens(c){
  var bg=hex(c.bg)||HOUSE.colors.bg,ac=hex(c.accent)||HOUSE.colors.accent,tx=hex(c.text)||HOUSE.colors.text,
      wm=hex(c.warm)||HOUSE.colors.warm,tr=hex(c.trim)||HOUSE.colors.trim,dark=lum(bg)<.3;
  var t={ink:bg,'ink-2':hex(c.surface)||mix(bg,ac,.05),'ink-3':hex(c.surface2)||mix(bg,ac,.10),teal:ac,'teal-2':hex(c.accent2)||mix(ac,bg,.22),
    'teal-deep':hex(c.deep)||mix(ac,bg,.72),cream:tx,soft:hex(c.soft)||mix(tx,bg,.16),muted:hex(c.muted)||mix(tx,bg,.36),amber:wm,wood:tr,
    'on-accent':hex(c.onAccent)||best(ac,[mix(bg,'#000000',.3),'#ffffff',bg,tx])};
  var out={};for(var k in t){out['--'+k]=t[k];}
  ['ink','ink-2','ink-3','teal','teal-deep','cream','amber','wood'].forEach(function(k){out['--'+k+'-rgb']=rgb(t[k]).join(',');});
  out['color-scheme']=dark?'dark':'light';return out;
}

/* light looks: wood surfaces stay dark, so they get their own light-on-dark set of colors */
var ZONES='__WOOD_ZONES__';
function lift(c,on,min){var x=c;for(var i=0;i<12&&contrast(x,on)<min;i++)x=mix(x,'#ffffff',.18);return x;}
function zoneCss(c){
  var wood='#17110c',tx=lum(c.bg)>.5?c.bg:'#f2ead9';
  var z=tokens({bg:wood,accent:lift(c.accent,wood,4.2),text:tx,warm:lift(c.warm,wood,4),trim:c.trim,surface:'#1f1711',surface2:'#281e16'});
  var out=[];for(var k in z){if(k!=='color-scheme')out.push(k+':'+z[k]);}
  return 'html[data-tone="light"] :is('+ZONES+'){'+out.join(';')+';color:var(--cream)}';
}

/* ---------- patterns (drawn as SVG so they stay crisp at any size) ---------- */
function svgUrl(s){return 'url("data:image/svg+xml,'+encodeURIComponent(s)+'")';}
var PAT={
  gingham:function(a,b,u){var s=16*u;return [s,'<rect width="'+s/2+'" height="'+s+'" fill="'+a+'" opacity=".5"/><rect width="'+s+'" height="'+s/2+'" fill="'+a+'" opacity=".5"/>'];},
  buffalo:function(a,b,u){var s=48*u;return [s,'<rect width="'+s/2+'" height="'+s+'" fill="'+a+'" opacity=".55"/><rect width="'+s+'" height="'+s/2+'" fill="'+a+'" opacity=".55"/><rect width="'+s/2+'" height="'+s/2+'" fill="'+b+'" opacity=".35"/>'];},
  plaid:function(a,b,u){var s=72*u,k=s/72;function band(x,w,c,o){return '<rect x="'+x*k+'" width="'+w*k+'" height="'+s+'" fill="'+c+'" opacity="'+o+'"/><rect y="'+x*k+'" width="'+s+'" height="'+w*k+'" fill="'+c+'" opacity="'+o+'"/>';}
    return [s,band(0,26,a,.42)+band(34,4,b,.75)+band(46,2,a,.8)+band(56,10,a,.22)+band(68,2,b,.6)];},
  shepherds:function(a,b,u){var s=14*u,h=s/2,l='';for(var i=-1;i<=2;i++){l+='<path d="M'+(i*h/2)+' '+h+' l'+h+' '+(-h)+'" stroke="'+a+'" stroke-width="'+(s/14)+'"/>';}
    return [s,'<rect width="'+h+'" height="'+h+'" fill="'+a+'" opacity=".85"/><g opacity=".7"><svg x="'+h+'" width="'+h+'" height="'+h+'">'+l+'</svg><svg y="'+h+'" width="'+h+'" height="'+h+'" viewBox="0 '+h+' '+h+' '+h+'"><g transform="translate(0 '+h+')">'+l+'</g></svg></g>'];},
  houndstooth:function(a,b,u){var s=20*u,k=s/8;function P(p){return '<polygon fill="'+a+'" points="'+p.map(function(v){return v*k;}).join(' ')+'"/>';}
    return [s,P([0,4,4,4,4,8,0,8])+P([4,4,8,0,8,2,6,4])+P([0,2,2,4,0,4])+P([4,6,6,8,4,8])+P([0,8,2,8,0,10])+P([6,4,8,4,8,6])];},
  herringbone:function(a,b,u){var s=16*u,w=s/2,l='';for(var y=-s;y<=s*2;y+=s/4){l+='<path d="M0 '+(y+w)+' L'+w+' '+y+'" stroke="'+a+'"/><path d="M'+w+' '+y+' L'+s+' '+(y+w)+'" stroke="'+a+'"/>';}
    return [s,'<g stroke-width="'+(s/16)+'" stroke-linecap="square">'+l+'</g>'];},
  pinstripe:function(a,b,u){var s=18*u;return [s,'<rect width="'+Math.max(1,s/18)+'" height="'+s+'" fill="'+a+'"/>'];},
  polka:function(a,b,u){var s=24*u;return [s,'<circle cx="'+s/4+'" cy="'+s/4+'" r="'+s/9+'" fill="'+a+'"/><circle cx="'+s*.75+'" cy="'+s*.75+'" r="'+s/9+'" fill="'+a+'"/>'];},
  diamonds:function(a,b,u){var s=26*u;return [s,'<polygon points="'+s/2+',0 '+s+','+s/2+' '+s/2+','+s+' 0,'+s/2+'" fill="'+a+'" opacity=".9"/>'];},
  argyle:function(a,b,u){var s=36*u;return [s,'<polygon points="'+s/2+',0 '+s+','+s/2+' '+s/2+','+s+' 0,'+s/2+'" fill="'+a+'" opacity=".55"/><path d="M0 0L'+s+' '+s+'M'+s+' 0L0 '+s+'" stroke="'+b+'" stroke-width="'+s/36+'" stroke-dasharray="'+s/18+' '+s/18+'"/>'];},
  hearts:function(a,b,u){var s=30*u,k=s/30;function H(x,y,c){return '<path transform="translate('+x*k+' '+y*k+') scale('+k*.5+')" d="M10 18 C-6 6 4-4 10 4 C16-4 26 6 10 18z" fill="'+c+'"/>';}
    return [s,H(3,4,a)+H(18,19,b)];},
  stars:function(a,b,u){var s=34*u,k=s/34;function S(x,y,r,c){var p=[];for(var i=0;i<10;i++){var rr=i%2?r*.42:r,an=Math.PI/2+i*Math.PI/5;p.push((x+Math.cos(an)*rr)*k+','+(y-Math.sin(an)*rr)*k);}return '<polygon points="'+p.join(' ')+'" fill="'+c+'"/>';}
    return [s,S(8,9,5,a)+S(25,26,4,b)];},
  snowflakes:function(a,b,u){var s=40*u,k=s/40;function F(x,y,r){var l='';for(var i=0;i<6;i++){var an=i*Math.PI/3;l+='<path d="M'+x*k+' '+y*k+' l'+Math.cos(an)*r*k+' '+Math.sin(an)*r*k+'"/>';}return l;}
    return [s,'<g stroke="'+a+'" stroke-width="'+k+'" stroke-linecap="round">'+F(10,10,6)+F(30,30,4)+'</g>'];},
  rainbow:function(a,b,u){var s=48*u,c=['#e63946','#f28c28','#f6d13a','#3fb86b','#3a86ff','#8e5cf7'],r='';c.forEach(function(x,i){r+='<rect y="'+i*s/6+'" width="'+s+'" height="'+s/6+'" fill="'+x+'"/>';});return [s,r];}
};
function patternCss(p){
  if(!p||!PAT[p.type])return null;var u=Math.max(.5,Math.min(3,+p.scale||1)),r=PAT[p.type](hex(p.c1)||'#ffffff',hex(p.c2)||hex(p.c1)||'#ffffff',u),s=r[0];
  return {url:svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="'+s+'" height="'+s+'" viewBox="0 0 '+s+' '+s+'"><g opacity="'+Math.max(.02,Math.min(1,+p.strength||.12))+'">'+r[1]+'</g></svg>'),size:s+'px '+s+'px'};
}

/* ---------- apply ---------- */
var styleEl=null;
function apply(look){
  look=look||HOUSE;var c=Object.assign({},HOUSE.colors,look.id==='house'?{}:{soft:null,muted:null,surface:null,surface2:null,accent2:null,deep:null,onAccent:null},look.colors||{});
  var t=tokens(c);for(var k in t){if(k==='color-scheme')root.style.colorScheme=t[k];else root.style.setProperty(k,t[k]);}
  var p=patternCss(look.pattern),where=(look.pattern&&look.pattern.where)||[];
  if(p){root.style.setProperty('--pat',p.url);root.style.setProperty('--pat-size',p.size);root.setAttribute('data-pat',where.join(' '));}
  else{root.style.removeProperty('--pat');root.removeAttribute('data-pat');}
  var ti=look.tint||{};root.style.setProperty('--vid-tint',hex(ti.color)||'#000000');root.style.setProperty('--vid-tint-op',String(Math.max(0,Math.min(.8,+ti.strength||0))));
  root.setAttribute('data-look',look.id||'custom');
  var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',t['--ink']);
  if(!styleEl){styleEl=document.createElement('style');styleEl.id='wh-look-css';(document.head||root).appendChild(styleEl);}
  var light=lum(t['--ink'])>=.3;root.setAttribute('data-tone',light?'light':'dark');
  styleEl.textContent=CSS+(light?'\n'+zoneCss({bg:t['--ink'],accent:t['--teal'],text:t['--cream'],warm:t['--amber'],trim:t['--wood']}):'');
  window.WH_LOOK=look;
  try{document.dispatchEvent(new CustomEvent('wh:look',{detail:look}));}catch(e){}
}
/* where patterns can show */
var CSS=[
 /* background: behind everything, fixed */
 'html[data-pat~="bg"] body{background-image:var(--pat);background-size:var(--pat-size);background-attachment:fixed}',
 /* menu bar */
 'html[data-pat~="nav"] .nav::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:var(--pat);background-size:var(--pat-size);z-index:0}',
 'html[data-pat~="nav"] .nav-in{position:relative;z-index:1}',
 /* footer: pattern laid over the wood */
 'html[data-pat~="footer"] footer::before{background:var(--pat) 0 0/var(--pat-size),repeating-linear-gradient(90deg,rgba(var(--cream-rgb),.025) 0 2px,transparent 2px 16px),linear-gradient(180deg,rgba(14,12,9,.72),rgba(10,12,11,.84)),var(--oak-tex,none);background-size:var(--pat-size),auto,auto,560px auto}',
 /* accent bands: the booking band and the Explore Santa Cruz divider */
 'html[data-pat~="bands"] .book::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:var(--pat);background-size:var(--pat-size);border-radius:inherit;z-index:0}',
 'html[data-pat~="bands"] .book>*{position:relative;z-index:1}',
 'html[data-pat~="bands"] .vz-beyond::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:var(--pat);background-size:var(--pat-size);z-index:-1}',
 /* event cards */
 'html[data-pat~="cards"] .ev{isolation:isolate}',
 'html[data-pat~="cards"] .ev::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:var(--pat);background-size:var(--pat-size);border-radius:inherit;z-index:-1}',
 /* header video tint */
 '.hero-vid::before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:var(--vid-tint);mix-blend-mode:color;opacity:var(--vid-tint-op,0)}',
 '.hero-vid::after{z-index:2}'
].join('\n');

/* ---------- load: device copy first, then the live look ---------- */
if(window.WH_LOOK_NOAPPLY){window.WH_LOOKS={HOUSE:HOUSE,patternCss:patternCss,tokens:tokens,contrast:contrast,mix:mix,hex:hex,lum:lum,PATTERNS:Object.keys(PAT)};return;}
var cached=null;try{cached=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){}
var preview=/[?&]lookpreview=1/.test(location.search)&&window.parent!==window;
apply(cached&&cached.look||HOUSE);
if(preview){
  window.addEventListener('message',function(e){if(e.origin!==location.origin||!e.data||e.data.type!=='wh-look')return;apply(e.data.look||HOUSE);});
  try{window.parent.postMessage({type:'wh-look-ready'},location.origin);}catch(e){}
}else{
  var go=function(){fetch('/api/theme',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(j){
    if(!j||!j.look)return;var s=JSON.stringify(j.look);if(!cached||JSON.stringify(cached.look)!==s){apply(j.look);}
    try{localStorage.setItem(KEY,JSON.stringify({look:j.look,at:Date.now()}));}catch(e){}
  }).catch(function(){});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
}
window.WH_LOOKS={HOUSE:HOUSE,apply:apply,patternCss:patternCss,tokens:tokens,contrast:contrast,mix:mix,hex:hex,lum:lum,PATTERNS:Object.keys(PAT)};
})();
