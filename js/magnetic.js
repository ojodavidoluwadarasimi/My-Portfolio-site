/* Magnetic hero buttons.
   The buttons lean toward your cursor before you even touch them, stretch a little
   when you get close, then spring back when you leave. Icons inside move a bit more
   than the button for depth. On phones your finger is the magnet, and they float gently when untouched.
   Add once, after js/motion.js:  <script src="js/magnetic.js" defer></script> */
(function(){
'use strict';
var btns=[].slice.call(document.querySelectorAll('.hero .actions .btn'));
if(!btns.length)return;
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
var hero=document.querySelector('.hero');
function inHero(x,y){if(!hero)return false;var r=hero.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;}

var FIELD=80;      /* px around the button where the pull starts */
var MAXX=20,MAXY=13; /* furthest the button can lean, in px */
var K=.16,DAMP=.74; /* spring stiffness and damping */

var items=btns.map(function(el){
  return {el:el,ico:el.querySelector('svg'),x:0,y:0,vx:0,vy:0,tx:0,ty:0,s:1,ts:1,active:false};
});
var raf=0;

/* motion.js has an older, weaker hover effect that also writes the button's offset.
   Re-running our loop after every move/leave makes our value the one that is painted. */
items.forEach(function(it){
  ['pointermove','pointerleave'].forEach(function(t){it.el.addEventListener(t,function(){wake()})});
});

function clamp(v,m){return Math.max(-m,Math.min(m,v))}
function tick(){
  var moving=false;
  items.forEach(function(it){
    it.vx=(it.vx+(it.tx-it.x)*K)*DAMP;it.vy=(it.vy+(it.ty-it.y)*K)*DAMP;
    it.x+=it.vx;it.y+=it.vy;it.s+=(it.ts-it.s)*.22;
    var still=Math.abs(it.vx)<.02&&Math.abs(it.vy)<.02&&Math.abs(it.tx-it.x)<.05&&Math.abs(it.ty-it.y)<.05&&Math.abs(it.ts-it.s)<.002;
    if(still){it.x=it.tx;it.y=it.ty;it.s=it.ts}else moving=true;
    it.el.style.translate=it.x.toFixed(2)+'px '+it.y.toFixed(2)+'px';
    it.el.style.scale=it.s.toFixed(3);
    if(it.ico)it.ico.style.translate=(it.x*.55).toFixed(2)+'px '+(it.y*.55).toFixed(2)+'px';
  });
  raf=moving?requestAnimationFrame(tick):0;
}
function wake(){if(!raf)raf=requestAnimationFrame(tick)}

if(reduce)return;

if(fine){
  addEventListener('pointermove',function(e){
    if(!inHero(e.clientX,e.clientY)){items.forEach(function(it){it.tx=it.ty=0;it.ts=1});wake();return}
    items.forEach(function(it){
      var r=it.el.getBoundingClientRect();
      /* undo our own offset so the field stays put while the button moves */
      var cx=r.left+r.width/2-it.x,cy=r.top+r.height/2-it.y;
      var inX=e.clientX>cx-r.width/2-FIELD&&e.clientX<cx+r.width/2+FIELD;
      var inY=e.clientY>cy-r.height/2-FIELD&&e.clientY<cy+r.height/2+FIELD;
      if(inX&&inY){
        it.tx=clamp((e.clientX-cx)/(r.width/2+FIELD),1)*MAXX;it.ty=clamp((e.clientY-cy)/(r.height/2+FIELD),1)*MAXY;
        var over=e.clientX>cx-r.width/2&&e.clientX<cx+r.width/2&&e.clientY>cy-r.height/2&&e.clientY<cy+r.height/2;
        it.ts=over?1.06:1.02;
      }else{it.tx=0;it.ty=0;it.ts=1}
    });
    wake();
  },{passive:true});
  document.addEventListener('pointerleave',function(){items.forEach(function(it){it.tx=it.ty=0;it.ts=1});wake()});
  items.forEach(function(it){
    it.el.addEventListener('pointerdown',function(){
      /* Liquid-glass CTA physically presses inward; the existing glass styling stays untouched. */
      it.ts=it.el.classList.contains('g')?.93:.95;
      wake();
    });
    it.el.addEventListener('pointerup',function(){
      it.ts=it.el.classList.contains('g')?1:1.06;
      wake();
    });
    it.el.addEventListener('pointercancel',function(){it.ts=1;wake()});
    it.el.addEventListener('blur',function(){it.ts=1;wake()});
  });
}else{
  /* Phones: no cursor, so the finger is the magnet. While you touch or drag a finger near a
     button it leans toward you, and when nobody is touching it floats gently on its own. */
  var fingerDown=false;
  function pull(x,y){
    if(!inHero(x,y)){items.forEach(function(it){it.tx=it.ty=0;it.ts=1});wake();return}
    items.forEach(function(it){
      var r=it.el.getBoundingClientRect();
      var cx=r.left+r.width/2-it.x,cy=r.top+r.height/2-it.y;
      var inX=x>cx-r.width/2-FIELD*1.4&&x<cx+r.width/2+FIELD*1.4;
      var inY=y>cy-r.height/2-FIELD*1.4&&y<cy+r.height/2+FIELD*1.4;
      if(inX&&inY){
        it.tx=clamp((x-cx)/(r.width/2+FIELD*1.4),1)*MAXX;it.ty=clamp((y-cy)/(r.height/2+FIELD*1.4),1)*MAXY;
        var over=x>cx-r.width/2&&x<cx+r.width/2&&y>cy-r.height/2&&y<cy+r.height/2;
        it.ts=over?.96:1.03;
      }else{it.tx=it.ty=0;it.ts=1}
    });
    wake();
  }
  function release(){fingerDown=false;items.forEach(function(it){it.tx=it.ty=0;it.ts=1});wake()}
  addEventListener('touchstart',function(e){var t=e.touches[0];if(t){fingerDown=true;pull(t.clientX,t.clientY)}},{passive:true});
  addEventListener('touchmove',function(e){var t=e.touches[0];if(t)pull(t.clientX,t.clientY)},{passive:true});
  addEventListener('touchend',release,{passive:true});
  addEventListener('touchcancel',release,{passive:true});
  /* idle float, only while the hero is on screen and nobody is touching */
  var heroOn=true,idleRaf=0;
  var hero=document.querySelector('.hero');
  if(hero&&'IntersectionObserver' in window)new IntersectionObserver(function(en){heroOn=en[0].isIntersecting;if(heroOn)idle()}).observe(hero);
  function idle(){
    if(idleRaf)return;
    (function step(now){
      if(!heroOn||document.hidden){idleRaf=0;return}
      if(!fingerDown){
        var t=now/1000;
        items.forEach(function(it,k){it.tx=Math.sin(t*.9+k*1.7)*5;it.ty=Math.cos(t*.7+k*2.3)*3.5;it.ts=1+Math.sin(t*1.1+k)*.012});
        wake();
      }
      idleRaf=requestAnimationFrame(step);
    })(performance.now());
  }
  idle();
}
})();
