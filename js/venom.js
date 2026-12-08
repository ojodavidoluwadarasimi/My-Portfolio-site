/* Black Venom CTA: smooth capsule + several fine filaments shooting together.
   Replaces the earlier blobby single-strand approximation. */
(function(){
'use strict';
var hero=document.querySelector('.hero');
var btn=document.querySelector('.hero .actions .btn.p');
if(!hero||!btn)return;
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var NS='http://www.w3.org/2000/svg';
var style=document.createElement('style');
style.textContent=
'.hero .actions .btn.p.venom-on{position:relative!important;z-index:3!important;isolation:isolate!important;overflow:visible!important;border:1px solid rgba(80,255,160,.48)!important;border-radius:999px!important;background:linear-gradient(180deg,#292d2b 0%,#111513 34%,#030504 100%)!important;color:#f4fff8!important;box-shadow:inset 0 1px 1px rgba(255,255,255,.38),inset 0 -5px 9px rgba(0,0,0,.92),0 5px 18px rgba(0,0,0,.42),0 0 0 1px rgba(0,230,118,.08)!important;text-shadow:0 1px 2px #000!important}'+
'.hero .actions .btn.p.venom-on:before{content:"";position:absolute;inset:3px 9px auto;height:35%;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.25),rgba(255,255,255,.035),transparent);pointer-events:none;z-index:0}'+
'.hero .actions .btn.p.venom-on:after{content:"";position:absolute;left:18%;right:18%;bottom:-2px;height:2px;border-radius:50%;background:rgba(0,230,118,.65);filter:blur(3px);pointer-events:none}'+
'.hero .actions .btn.p.venom-on>*{position:relative;z-index:2}'+
'.vn-filaments{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2;overflow:visible}'+
'.vn-filament{fill:#010302;stroke:#080d09;stroke-width:.9;stroke-linejoin:round;filter:drop-shadow(0 1px 2px rgba(0,0,0,.85))}'+
'.vn-filament-hi{fill:none;stroke:rgba(72,103,82,.34);stroke-width:.72;stroke-linecap:round}'+
'.hero .actions .btn.p.venom-on svg:not(.vn-filaments){color:#c4ffda!important}';
document.head.appendChild(style);
btn.classList.add('venom-on');
var svg=document.createElementNS(NS,'svg');
svg.setAttribute('class','vn-filaments');svg.setAttribute('aria-hidden','true');
svg.setAttribute('viewBox','0 0 '+innerWidth+' '+innerHeight);
document.body.appendChild(svg);
var strands=[];
var count=7;
for(var i=0;i<count;i++){
 var group=document.createElementNS(NS,'g');
 var body=document.createElementNS(NS,'path');body.setAttribute('class','vn-filament');
 var hi=document.createElementNS(NS,'path');hi.setAttribute('class','vn-filament-hi');
 group.appendChild(body);group.appendChild(hi);svg.appendChild(group);
 strands.push({body:body,hi:hi,offset:(i-(count-1)/2),length:0});
}
var point=null,active=false,raf=0,last=0,progress=0;
function setPoint(x,y){var h=hero.getBoundingClientRect();if(x<h.left||x>h.right||y<h.top||y>h.bottom){active=false;point=null;return}point={x:x,y:y};active=true;wake()}
function wake(){if(!reduce&&!raf)raf=requestAnimationFrame(tick)}
hero.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse'||e.pointerType==='pen')setPoint(e.clientX,e.clientY)},{passive:true});
hero.addEventListener('pointermove',function(e){if(e.pointerType==='mouse'||e.pointerType==='pen')setPoint(e.clientX,e.clientY)},{passive:true});
hero.addEventListener('pointerup',function(){active=false;point=null;wake()},{passive:true});
hero.addEventListener('pointerleave',function(){active=false;point=null;wake()},{passive:true});
hero.addEventListener('touchstart',function(e){var t=e.touches[0];if(t)setPoint(t.clientX,t.clientY)},{passive:true});
hero.addEventListener('touchmove',function(e){var t=e.touches[0];if(t)setPoint(t.clientX,t.clientY)},{passive:true});
hero.addEventListener('touchend',function(){active=false;point=null;wake()},{passive:true});
hero.addEventListener('touchcancel',function(){active=false;point=null;wake()},{passive:true});
function capsuleEdge(r,x,y){
 var cx=r.left+r.width/2,cy=r.top+r.height/2,dx=x-cx,dy=y-cy;
 var hw=r.width*.47,hh=r.height*.47;
 var scale=1/Math.max(Math.abs(dx)/hw,Math.abs(dy)/hh,1e-4);
 return {x:cx+dx*scale,y:cy+dy*scale,dx:dx,dy:dy};
}
function taperedPath(a,b,c,base,tip){
 var dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;
 var c1={x:a.x+dx*.34+nx*c,y:a.y+dy*.34+ny*c};
 var c2={x:a.x+dx*.72+nx*c*.35,y:a.y+dy*.72+ny*c*.35};
 var p1={x:a.x+nx*base/2,y:a.y+ny*base/2};
 var p2={x:b.x+nx*tip/2,y:b.y+ny*tip/2};
 var p3={x:b.x-nx*tip/2,y:b.y-ny*tip/2};
 var p4={x:a.x-nx*base/2,y:a.y-ny*base/2};
 return 'M'+p1.x+' '+p1.y+' C'+(c1.x+nx*base*.34)+' '+(c1.y+ny*base*.34)+' '+(c2.x+nx*tip*.6)+' '+(c2.y+ny*tip*.6)+' '+p2.x+' '+p2.y+' L'+p3.x+' '+p3.y+' C'+(c2.x-nx*tip*.6)+' '+(c2.y-ny*tip*.6)+' '+(c1.x-nx*base*.34)+' '+(c1.y-ny*base*.34)+' '+p4.x+' '+p4.y+' Z';
}
function tick(now){
 var dt=Math.min(40,now-(last||now));last=now;
 var r=btn.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
 var target=active&&point?point:null;
 var edge=target?capsuleEdge(r,target.x,target.y):null;
 var distance=edge?Math.hypot(target.x-edge.x,target.y-edge.y):0;
 var wanted=edge&&distance>18?1:0;
 progress+=(wanted-progress)*(wanted>progress?.19:.12);
 if(svg.getAttribute('viewBox')!=='0 0 '+innerWidth+' '+innerHeight)svg.setAttribute('viewBox','0 0 '+innerWidth+' '+innerHeight);
 strands.forEach(function(s,i){
  var visible=progress;
  if(!edge||visible<.01){s.body.setAttribute('d','');s.hi.setAttribute('d','');return}
  var ux=(target.x-edge.x)/(distance||1),uy=(target.y-edge.y)/(distance||1);
  var px=-uy,py=ux;
  var spread=s.offset*2.45;
  var start={x:edge.x+px*spread,y:edge.y+py*spread};
  var end={x:edge.x+(target.x-edge.x)*visible+px*spread*.22,y:edge.y+(target.y-edge.y)*visible+py*spread*.22};
  var curve=s.offset*1.45+Math.sin(now*.003+i)*.45;
  var base=(5.2+(i%3)*.62)*visible,tip=.58*visible;
  s.body.setAttribute('d',taperedPath(start,end,curve,base,tip));
  var hx=start.x+ux*7+px*spread*.1,hy=start.y+uy*7+py*spread*.1;
  var ex=end.x-ux*7,ey=end.y-uy*7;
  s.hi.setAttribute('d','M'+hx+' '+hy+' Q'+(hx+(ex-hx)*.52+px*curve*.3)+' '+(hy+(ey-hy)*.52+py*curve*.3)+' '+ex+' '+ey);
 });
 if(progress>.008||wanted){raf=requestAnimationFrame(tick)}else{raf=0;last=0}
}
addEventListener('resize',function(){svg.setAttribute('viewBox','0 0 '+innerWidth+' '+innerHeight)},{passive:true});
if(reduce){svg.style.display='none';}
})();
