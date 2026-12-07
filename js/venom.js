/* Venom button: the primary hero button becomes a living black symbiote.
   Bumpy, breathing edge, slow drips, and a tentacle that reaches for your cursor
   (or your finger on a phone, or wanders on its own when nobody is touching).
   Add once, after js/magnetic.js:  <script src="js/venom.js" defer></script> */
(function(){
'use strict';
var btn=document.querySelector('.hero .actions .btn.p');
if(!btn)return;
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var NS='http://www.w3.org/2000/svg',M=44,REACH=34,FIELD=130;
var uid='vn'+Math.random().toString(36).slice(2,7);

/* styles */
var st=document.createElement('style');
st.textContent=
'.venom-on{background:transparent!important;border-color:transparent!important;color:#EAF2EE!important;isolation:isolate;position:relative;overflow:visible}'+
'.venom-on:hover{background:transparent!important;color:#fff!important}'+
'.venom-on svg.vn-ico{color:#00E676}'+
'.venom-on svg.vn-svg,.venom-on:hover svg.vn-svg{transform:none!important;transition:none!important;max-width:none!important}'+
'.vn-svg{position:absolute;pointer-events:none;z-index:-1;overflow:visible;filter:drop-shadow(0 0 12px rgba(0,230,118,.38))}'+
'.vn-rim{fill:var(--acc,#00E676)}.vn-body{fill:#050807}';
document.head.appendChild(st);
btn.classList.add('venom-on');
var ico=btn.querySelector('svg');if(ico)ico.classList.add('vn-ico');

/* svg */
var svg=document.createElementNS(NS,'svg');svg.setAttribute('class','vn-svg');svg.setAttribute('aria-hidden','true');
btn.insertBefore(svg,btn.firstChild);
function mk(tag,attrs,parent){var e=document.createElementNS(NS,tag);for(var k in attrs)e.setAttribute(k,attrs[k]);(parent||svg).appendChild(e);return e}
var defs=mk('defs',{});
['r','b'].forEach(function(n){
  var f=mk('filter',{id:uid+n,x:'-30%',y:'-120%',width:'160%',height:'340%','color-interpolation-filters':'sRGB'},defs);
  mk('feGaussianBlur',{in:'SourceGraphic',stdDeviation:n==='r'?'5.5':'5'},f);
  mk('feColorMatrix',{values:'1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -10'},f);
});
var gR=mk('g',{filter:'url(#'+uid+'r)'}),gB=mk('g',{filter:'url(#'+uid+'b)'});
var baseR=mk('rect',{class:'vn-rim',rx:20,ry:20},gR),baseB=mk('rect',{class:'vn-body',rx:20,ry:20},gB);
var circles=[]; /* each: {r:circleRim,b:circleBody} */
function blob(){var c={r:mk('circle',{class:'vn-rim',r:0},gR),b:mk('circle',{class:'vn-body',r:0},gB)};circles.push(c);return c}
function put(c,x,y,r){c.r.setAttribute('cx',x.toFixed(1));c.r.setAttribute('cy',y.toFixed(1));c.r.setAttribute('r',(r+2.6).toFixed(1));
  c.b.setAttribute('cx',x.toFixed(1));c.b.setAttribute('cy',y.toFixed(1));c.b.setAttribute('r',Math.max(0,r).toFixed(1))}

var W=0,H=0;
function size(){
  W=btn.offsetWidth;H=btn.offsetHeight;
  svg.style.left=(-M)+'px';svg.style.top=(-M)+'px';
  svg.style.setProperty('width',(W+2*M)+'px','important');svg.style.setProperty('height',(H+2*M)+'px','important');svg.setAttribute('viewBox','0 0 '+(W+2*M)+' '+(H+2*M));
  [[baseR,2.6],[baseB,0]].forEach(function(a){
    a[0].setAttribute('x',M-a[1]);a[0].setAttribute('y',M-a[1]);a[0].setAttribute('width',W+2*a[1]);a[0].setAttribute('height',H+2*a[1]);
    a[0].setAttribute('rx',(H+2*a[1])/2);a[0].setAttribute('ry',(H+2*a[1])/2);
  });
}

/* parts */
var EDGE=[],DRIPS=[],CHAIN=[],i;
for(i=0;i<12;i++)EDGE.push({c:blob(),f:.5+Math.random()*.9,p:Math.random()*6.28,a:2+Math.random()*2.4,r:5.5+Math.random()*3,t:i/11,top:i%2===0});
[.22,.52,.8].forEach(function(x,k){DRIPS.push({head:blob(),neck:blob(),x:x,ph:Math.random(),sp:.10+k*.03})});
var CR=[9.5,8.5,7.5,6.4,5.2];
for(i=0;i<CR.length;i++)CHAIN.push({c:blob(),x:0,y:0,r:CR[i]});

/* aim: where the tentacle wants to reach, in page coordinates */
var aim=null,aimAt=0,pulse=0,wander={a:Math.random()*6.28,t:0};
function setAim(x,y){aim={x:x,y:y};aimAt=performance.now()}
var fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
if(fine){addEventListener('pointermove',function(e){setAim(e.clientX,e.clientY)},{passive:true});
  document.addEventListener('pointerleave',function(){aim=null});}
addEventListener('touchstart',function(e){var t=e.touches[0];if(t)setAim(t.clientX,t.clientY)},{passive:true});
addEventListener('touchmove',function(e){var t=e.touches[0];if(t)setAim(t.clientX,t.clientY)},{passive:true});
addEventListener('touchend',function(){aim=null},{passive:true});
btn.addEventListener('pointerdown',function(){pulse=1});
var root={x:0,y:0},reach=0;

function frame(now){
  var t=now/1000,r=btn.getBoundingClientRect();
  var cx=r.left+r.width/2,cy=r.top+r.height/2;
  /* body edge */
  EDGE.forEach(function(e){
    var x=M+W*(.06+.88*e.t)+Math.sin(t*e.f+e.p)*e.a;
    var oy=Math.cos(t*e.f*1.1+e.p)*e.a+(1+pulse*.9)*2;
    var y=e.top?M+oy*-1:M+H+oy;
    put(e.c,x,y,e.r*(1+Math.sin(t*e.f*1.7+e.p)*.14)*(1+pulse*.18));
  });
  /* drips */
  DRIPS.forEach(function(d){
    d.ph+=d.sp*.016;if(d.ph>1)d.ph=0;
    var p=d.ph,x=M+W*d.x,ext=p<.7?Math.pow(p/.7,1.6)*20:20+(p-.7)/.3*16;
    var hr=p<.7?3+p*5:Math.max(0,6.5-(p-.7)/.3*6.5);
    put(d.neck,x,M+H+3,5.5);
    put(d.head,x,M+H+3+ext,hr);
  });
  /* tentacle */
  var target=null,live=aim&&(now-aimAt<1800);
  if(live){var dx=aim.x-cx,dy=aim.y-cy;
    var inX=Math.abs(dx)<r.width/2+FIELD,inY=Math.abs(dy)<r.height/2+FIELD;
    if(inX&&inY)target={x:aim.x,y:aim.y};}
  if(!target&&!fine){ /* phones: wander on its own so it feels alive */
    wander.a+=.004;var ang=Math.sin(wander.a*3.1)*.9-1.57+Math.sin(wander.a)*.8; 
    target={x:cx+Math.cos(ang)*(r.width/2+REACH*.7),y:cy+Math.sin(ang)*(r.height/2+REACH*.7)};}
  var tx,ty,want=0;
  if(target){
    var vx=target.x-cx,vy=target.y-cy,d=Math.hypot(vx,vy)||1;
    /* root on the button edge facing the target */
    var ex=Math.min(Math.abs(vx)/(r.width/2),1),ey=Math.min(Math.abs(vy)/(r.height/2),1);
    root.x=M+W/2+vx/d*Math.min(r.width/2-8,Math.abs(vx)); root.y=M+H/2+vy/d*Math.min(r.height/2-4,Math.abs(vy));
    var dist=Math.max(0,d-Math.hypot(Math.min(r.width/2,Math.abs(vx)),Math.min(r.height/2,Math.abs(vy))));
    want=Math.min(1,dist/REACH);want=Math.min(1,.35+want);
    tx=root.x+vx/d*REACH*want;ty=root.y+vy/d*REACH*want;
  }
  reach+=((target?1:0)-reach)*.08;
  if(!target){tx=root.x;ty=root.y}
  var prevx=root.x,prevy=root.y;
  CHAIN.forEach(function(c,k){
    var f=(k+1)/CHAIN.length,ix=root.x+(tx-root.x)*f,iy=root.y+(ty-root.y)*f;
    if(!c.init){c.x=root.x;c.y=root.y;c.init=true}
    c.x+=(ix-c.x)*(.2-k*.025);c.y+=(iy-c.y)*(.2-k*.025);
    put(c.c,c.x,c.y,c.r*reach*(1+Math.sin(t*3+k)*.06));
  });
  pulse*=.92;
}

var run=false,raf=0,vis=true;
function loop(now){frame(now);raf=run&&vis?requestAnimationFrame(loop):0}
function go(){if(!raf&&run&&vis&&!reduce)raf=requestAnimationFrame(loop)}
function init(){size();frame(performance.now());}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){size()});
addEventListener('resize',size);
init();
if(!reduce){
  if('IntersectionObserver' in window){new IntersectionObserver(function(en){run=en[0].isIntersecting;go()},{threshold:0}).observe(btn)}else run=true;
  document.addEventListener('visibilitychange',function(){vis=!document.hidden;go()});
  run=true;go();
}
})();
