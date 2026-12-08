/* "Explore My Work" gets a wobbly, glowing green outline that breathes around the
   button's edge on its own — no cursor tracking, no stretching, nothing shoots out.
   Add once, after js/magnetic.js:  <script src="js/venom.js" defer></script> */
(function(){
'use strict';
var btn=document.querySelector('.hero .actions .btn.p');
if(!btn)return;
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var NS='http://www.w3.org/2000/svg',M=22,uid='vn'+Math.random().toString(36).slice(2,7);

var st=document.createElement('style');
st.textContent='.vn-svg{position:absolute;pointer-events:none;z-index:-1;overflow:visible;filter:drop-shadow(0 0 8px rgba(0,230,118,.45))}';
document.head.appendChild(st);

var svg=document.createElementNS(NS,'svg');svg.setAttribute('class','vn-svg');svg.setAttribute('aria-hidden','true');
btn.style.position=btn.style.position||'relative';
btn.insertBefore(svg,btn.firstChild);
var defs=document.createElementNS(NS,'defs');svg.appendChild(defs);
var filt=document.createElementNS(NS,'filter');filt.setAttribute('id',uid);filt.setAttribute('x','-40%');filt.setAttribute('y','-120%');filt.setAttribute('width','180%');filt.setAttribute('height','340%');filt.setAttribute('color-interpolation-filters','sRGB');
defs.appendChild(filt);
var blur=document.createElementNS(NS,'feGaussianBlur');blur.setAttribute('in','SourceGraphic');blur.setAttribute('stdDeviation','4');filt.appendChild(blur);
var cm=document.createElementNS(NS,'feColorMatrix');cm.setAttribute('values','1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9');filt.appendChild(cm);
var g=document.createElementNS(NS,'g');g.setAttribute('filter','url(#'+uid+')');svg.appendChild(g);

var N=16,dots=[];
for(var i=0;i<N;i++){
  var c=document.createElementNS(NS,'circle');c.setAttribute('fill','var(--acc,#00E676)');c.setAttribute('r',0);g.appendChild(c);
  dots.push({c:c,t:i/N,f:.5+Math.random()*.7,p:Math.random()*6.28,a:1.6+Math.random()*2,r:5.5+Math.random()*3});
}
var W=0,H=0;
function size(){
  W=btn.offsetWidth;H=btn.offsetHeight;
  svg.style.left=(-M)+'px';svg.style.top=(-M)+'px';
  svg.style.setProperty('width',(W+2*M)+'px','important');svg.style.setProperty('height',(H+2*M)+'px','important');
  svg.setAttribute('viewBox','0 0 '+(W+2*M)+' '+(H+2*M));
}
function perim(t){ /* t: 0..1 around a stadium shape (rounded-pill) the size of the button */
  var rad=H/2,straight=Math.max(0,W-H);
  var per=2*straight+2*Math.PI*rad,d=t*per,x,y,ang;
  if(d<straight){x=M+rad+d;y=M}
  else if(d<straight+Math.PI*rad){ang=(d-straight)/rad;x=M+rad+straight+Math.sin(ang)*rad;y=M+rad-Math.cos(ang)*rad}
  else if(d<2*straight+Math.PI*rad){x=M+rad+straight-(d-straight-Math.PI*rad);y=M+H}
  else{ang=(d-2*straight-Math.PI*rad)/rad;x=M+rad-Math.sin(ang)*rad;y=M+rad+Math.cos(ang)*rad}
  return {x:x,y:y};
}
function frame(now){
  var t=now/1000;
  dots.forEach(function(d){
    var p=perim((d.t+Math.sin(t*.15+d.p)*.004)%1);
    var cx=W/2+M,cy=H/2+M,nx=(p.x-cx),ny=(p.y-cy),nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;
    var push=Math.sin(t*d.f+d.p)*d.a;
    d.c.setAttribute('cx',(p.x+nx*push).toFixed(1));
    d.c.setAttribute('cy',(p.y+ny*push).toFixed(1));
    d.c.setAttribute('r',(d.r*(1+Math.sin(t*d.f*1.6+d.p)*.18)).toFixed(1));
  });
}
var run=false,raf=0,vis=true;
function loop(now){frame(now);raf=run&&vis?requestAnimationFrame(loop):0}
function go(){if(!raf&&run&&vis&&!reduce)raf=requestAnimationFrame(loop)}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(size);
addEventListener('resize',size);
size();frame(performance.now());
if(!reduce){
  if('IntersectionObserver' in window){new IntersectionObserver(function(en){run=en[0].isIntersecting;go()},{threshold:0}).observe(btn)}else run=true;
  document.addEventListener('visibilitychange',function(){vis=!document.hidden;go()});
  run=true;go();
}
})();
