/* Venom button: the "Explore My Work" button becomes a living black symbiote.
   Bumpy, breathing edge and slow drips. When your cursor moves, or your finger touches
   or scrolls, a strand of sticky slime shoots out of the button to that exact point.
   It sags under its own weight, thins out as it stretches, has blobs crawling along it,
   sticks and splats where you are, and snaps when you let go.
   On phones it hangs and sways on its own when untouched.
   Add once, after js/magnetic.js:  <script src="js/venom.js" defer></script> */
(function(){
'use strict';
var hero=document.querySelector('.hero');
var btn=document.querySelector('.hero .actions .btn.p');
if(!btn||!hero)return;
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var NS='http://www.w3.org/2000/svg',M=44;
var uid='vn'+Math.random().toString(36).slice(2,7);

/* ---------- styles ---------- */
var st=document.createElement('style');
st.textContent=
'.venom-on{background:transparent!important;border-color:transparent!important;color:#F3F4F4!important;isolation:isolate;position:relative;overflow:visible}'+
'.venom-on:hover{background:transparent!important;color:#fff!important}'+
'.venom-on svg.vn-ico{color:#e8f7ee}'+
'.venom-on .vn-label{position:relative;z-index:2;display:inline-flex;align-items:center;gap:inherit}'+
'.venom-on svg.vn-svg,.venom-on:hover svg.vn-svg{transform:none!important;transition:none!important;max-width:none!important}'+
'.vn-svg{position:absolute;pointer-events:none;z-index:0;overflow:visible;filter:drop-shadow(0 5px 7px rgba(0,0,0,.65))}'+
'.vn-shot{position:fixed;left:0;top:0;pointer-events:none;z-index:9;overflow:visible;display:none;filter:drop-shadow(0 0 7px rgba(0,0,0,.72))}'+
'.vn-rim{fill:#00e676}.vn-body{fill:#030706}'+
'.vn-prim{fill:#06100b;stroke:#00e676;stroke-opacity:.72;stroke-width:3.2;stroke-linejoin:round}.vn-pbody{fill:#020504;stroke:none}'+
'.vn-gloss{fill:none;stroke:#a9ffd0;stroke-linecap:round;stroke-linejoin:round;opacity:.48}';
document.head.appendChild(st);
btn.classList.add('venom-on');
var ico=btn.querySelector('svg');if(ico)ico.classList.add('vn-ico');

/* ---------- the button body (goo layer inside the button) ---------- */
var svg=document.createElementNS(NS,'svg');svg.setAttribute('class','vn-svg');svg.setAttribute('aria-hidden','true');
btn.insertBefore(svg,btn.firstChild);
var label=document.createElement('span');label.className='vn-label';
while(btn.childNodes.length>1){var node=btn.childNodes[1];label.appendChild(node)}
btn.appendChild(label);
function mk(tag,attrs,parent){var e=document.createElementNS(NS,tag);for(var k in attrs)e.setAttribute(k,attrs[k]);(parent||svg).appendChild(e);return e}
var defs=mk('defs',{});
['r','b'].forEach(function(n){
  var f=mk('filter',{id:uid+n,x:'-30%',y:'-120%',width:'160%',height:'340%','color-interpolation-filters':'sRGB'},defs);
  mk('feGaussianBlur',{in:'SourceGraphic',stdDeviation:n==='r'?'5.5':'5'},f);
  mk('feColorMatrix',{values:'1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -10'},f);
});
var gR=mk('g',{filter:'url(#'+uid+'r)'}),gB=mk('g',{filter:'url(#'+uid+'b)'});
var baseR=mk('rect',{class:'vn-rim'},gR),baseB=mk('rect',{class:'vn-body'},gB);
function blob(){return {r:mk('circle',{class:'vn-rim',r:0},gR),b:mk('circle',{class:'vn-body',r:0},gB)}}
function put(c,x,y,r){var X=x.toFixed(1),Y=y.toFixed(1);c.r.setAttribute('cx',X);c.r.setAttribute('cy',Y);c.r.setAttribute('r',(r+2.6).toFixed(1));
  c.b.setAttribute('cx',X);c.b.setAttribute('cy',Y);c.b.setAttribute('r',Math.max(0,r).toFixed(1))}
var W=0,H=0;
function size(){
  W=btn.offsetWidth;H=btn.offsetHeight;
  svg.style.left=(-M)+'px';svg.style.top=(-M)+'px';
  svg.style.setProperty('width',(W+2*M)+'px','important');svg.style.setProperty('height',(H+2*M)+'px','important');
  svg.setAttribute('viewBox','0 0 '+(W+2*M)+' '+(H+2*M));
  [[baseR,2.6],[baseB,0]].forEach(function(a){
    a[0].setAttribute('x',M-a[1]);a[0].setAttribute('y',M-a[1]);a[0].setAttribute('width',W+2*a[1]);a[0].setAttribute('height',H+2*a[1]);
    a[0].setAttribute('rx',(H+2*a[1])/2);a[0].setAttribute('ry',(H+2*a[1])/2);
  });
}
var EDGE=[],DRIPS=[],i;
for(i=0;i<12;i++)EDGE.push({c:blob(),f:.5+Math.random()*.9,p:Math.random()*6.28,a:2+Math.random()*2.4,r:5.5+Math.random()*3,t:i/11,top:i%2===0});
[.22,.52,.8].forEach(function(x,k){DRIPS.push({head:blob(),neck:blob(),x:x,ph:Math.random(),sp:.10+k*.03})});

/* ---------- the shot: a strand of sticky slime on a full-screen layer ---------- */
var SN=30,LMAX=1400,LIVE=1500,MID=15;
var shot=document.createElementNS(NS,'svg');shot.setAttribute('class','vn-shot');shot.setAttribute('aria-hidden','true');
document.body.appendChild(shot);
var sR=document.createElementNS(NS,'g'),sB=document.createElementNS(NS,'g'),sG=document.createElementNS(NS,'g');shot.appendChild(sR);shot.appendChild(sB);shot.appendChild(sG);
function pth(cls,g){var p=document.createElementNS(NS,'path');p.setAttribute('class',cls);g.appendChild(p);return p}
function pair(){return {r:pth('vn-prim',sR),b:pth('vn-pbody',sB)}}
function dot(){var a=document.createElementNS(NS,'circle'),b=document.createElementNS(NS,'circle');a.setAttribute('class','vn-prim');b.setAttribute('class','vn-pbody');a.setAttribute('r',0);b.setAttribute('r',0);sR.appendChild(a);sB.appendChild(b);return {a:a,b:b}}
function dput(c,x,y,r){var X=x.toFixed(1),Y=y.toFixed(1);c.a.setAttribute('cx',X);c.a.setAttribute('cy',Y);c.a.setAttribute('r',Math.max(0,r).toFixed(1));c.b.setAttribute('cx',X);c.b.setAttribute('cy',Y);c.b.setAttribute('r',Math.max(0,r-1.2).toFixed(1))}
var PA=pair(),PB=pair(),gloss=pth('vn-gloss',sG);
var NODE=[],WID=[],BEAD=[],DROPS=[],tip=dot(),root=dot(),fall=dot();
for(i=0;i<SN;i++){NODE.push({x:0,y:0,vx:0,vy:0,init:false});WID.push(0)}
for(i=0;i<3;i++)BEAD.push({c:dot(),p:i/3});
for(i=0;i<8;i++)DROPS.push({c:dot(),x:0,y:0,vx:0,vy:0,life:0});
var drip={x:0,y:0,vy:0,life:0,t:0};
var shotW=0,shotH=0;
function sizeShot(){shotW=innerWidth;shotH=innerHeight;shot.style.setProperty('width',shotW+'px','important');shot.style.setProperty('height',shotH+'px','important');shot.setAttribute('viewBox','0 0 '+shotW+' '+shotH)}
sizeShot();addEventListener('resize',sizeShot);
/* smooth outline of a variable width strand between node a and b */
function outline(a,b){
  var L=[],R=[],k,p,q,dx,dy,d,nx,ny,w;
  for(k=a;k<=b;k++){
    p=NODE[Math.max(a,k-1)];q=NODE[Math.min(b,k+1)];dx=q.x-p.x;dy=q.y-p.y;d=Math.hypot(dx,dy)||1;nx=-dy/d;ny=dx/d;w=WID[k]/2;
    L.push([NODE[k].x+nx*w,NODE[k].y+ny*w]);R.push([NODE[k].x-nx*w,NODE[k].y-ny*w]);
  }
  function side(P){var o='';for(var j=1;j<P.length-1;j++){var mx=(P[j][0]+P[j+1][0])/2,my=(P[j][1]+P[j+1][1])/2;o+='Q'+P[j][0].toFixed(1)+' '+P[j][1].toFixed(1)+' '+mx.toFixed(1)+' '+my.toFixed(1)}
    return o+'L'+P[P.length-1][0].toFixed(1)+' '+P[P.length-1][1].toFixed(1)}
  var Rr=R.slice().reverse();
  return 'M'+L[0][0].toFixed(1)+' '+L[0][1].toFixed(1)+side(L)+'L'+Rr[0][0].toFixed(1)+' '+Rr[0][1].toFixed(1)+side(Rr)+'Z';
}
function centre(a,b,off){var o='',k,p,q,dx,dy,d;
  for(k=a;k<=b;k++){p=NODE[Math.max(a,k-1)];q=NODE[Math.min(b,k+1)];dx=q.x-p.x;dy=q.y-p.y;d=Math.hypot(dx,dy)||1;
    o+=(k===a?'M':'L')+(NODE[k].x-dy/d*WID[k]*off).toFixed(1)+' '+(NODE[k].y+dx/d*WID[k]*off).toFixed(1)}
  return o}

/* where the tentacle should land, in viewport coordinates */
var aim=null,aimUntil=0,pulse=0,wander=Math.random()*6.28;
var sp=0,lastAim={x:0,y:0},hitDone=false,hit=0,lastT=0,snap=0,wasTgt=false,fell={x:0,y:0,vy:0,age:9};
var fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
function setAim(x,y,ttl){var hr=hero.getBoundingClientRect();if(x<hr.left||x>hr.right||y<hr.top||y>hr.bottom){aimUntil=0;return}aim={x:x,y:y};aimUntil=performance.now()+(ttl||LIVE)}
addEventListener('pointermove',function(e){if(e.pointerType==='mouse'||e.pointerType==='pen')setAim(e.clientX,e.clientY,4000)},{passive:true});
addEventListener('scroll',function(){if(aim&&fine)aimUntil=performance.now()+4000},{passive:true});
document.addEventListener('pointerleave',function(){aimUntil=0});
addEventListener('touchstart',function(e){var t=e.touches[0];if(t)setAim(t.clientX,t.clientY)},{passive:true});
addEventListener('touchmove',function(e){var t=e.touches[0];if(t)setAim(t.clientX,t.clientY)},{passive:true});
addEventListener('touchend',function(){aimUntil=performance.now()+350},{passive:true});
addEventListener('touchcancel',function(){aimUntil=performance.now()+350},{passive:true});
btn.addEventListener('pointerdown',function(){pulse=1});

function frame(now){
  var t=now/1000,r=btn.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  var dt=Math.min(3,Math.max(.3,(now-lastT)/16.7));lastT=now;
  /* body edge */
  EDGE.forEach(function(e){
    var x=M+W*(.06+.88*e.t)+Math.sin(t*e.f+e.p)*e.a;
    var oy=Math.cos(t*e.f*1.1+e.p)*e.a+(1+pulse*.9)*2;
    put(e.c,x,e.top?M-oy:M+H+oy,e.r*(1+Math.sin(t*e.f*1.7+e.p)*.14)*(1+pulse*.18));
  });
  /* drips */
  DRIPS.forEach(function(d){
    d.ph+=d.sp*.016*dt;if(d.ph>1)d.ph=0;
    var p=d.ph,x=M+W*d.x,ext=p<.7?Math.pow(p/.7,1.6)*20:20+(p-.7)/.3*16;
    put(d.neck,x,M+H+3,5.5);put(d.head,x,M+H+3+ext,p<.7?3+p*5:Math.max(0,6.5-(p-.7)/.3*6.5));
  });
  /* the shot */
  var hw=r.width/2,hh=r.height/2,live=aim&&now<aimUntil,tgt=null;
  if(live){var adx=aim.x-cx,ady=aim.y-cy;if(Math.max(Math.abs(adx)/hw,Math.abs(ady)/hh)>1.02)tgt={x:aim.x,y:aim.y}}
  if(!tgt&&!fine){wander+=.006*dt;var an=-1.57+Math.sin(wander*2.3)*1.1+Math.sin(wander*.7)*.6;
    tgt={x:cx+Math.cos(an)*(hw+58),y:cy+Math.sin(an)*(hh+58),idle:true}}
  if(tgt)lastAim=tgt;
  var want=tgt?(tgt.idle?.7:1):0;
  /* letting go of a long, fully stretched strand makes it snap */
  if(!tgt&&wasTgt&&sp>.8&&snap<=0){snap=1;for(i=MID;i<SN;i++){NODE[i].vx*=.4;NODE[i].vy=Math.min(NODE[i].vy,0)}}
  wasTgt=!!tgt&&!tgt.idle;
  sp+=(want-sp)*(1-Math.pow(1-(want>sp?.17:(snap>0?.3:.11)),dt));
  if(sp<.004&&!tgt)sp=0;
  if(snap>0){snap-=.022*dt;if(snap<=0){snap=0;for(i=0;i<SN;i++)NODE[i].init=false}}
  var show=sp>.01||snap>0;
  shot.style.display=show?'block':'none';
  if(show){
    if(tgt)lastAim=tgt;
    var tdx=lastAim.x-cx,tdy=lastAim.y-cy,k=1/Math.max(Math.abs(tdx)/hw,Math.abs(tdy)/hh,.001);
    var rx=cx+tdx*k*.97,ry=cy+tdy*k*.97;                 /* root on the button edge */
    var vx=lastAim.x-rx,vy=lastAim.y-ry,len=Math.hypot(vx,vy)||1;
    if(len>LMAX){vx*=LMAX/len;vy*=LMAX/len;len=LMAX}
    var spp=Math.max(sp,0),ex=rx+vx*spp,ey=ry+vy*spp,nx=-vy/len,ny=vx/len;
    var cur=len*spp;
    var sag=Math.max(16,92-cur*.1)*Math.min(1,cur/90);   /* loose when close, tight when stretched */
    var wm=Math.max(7,Math.min(20,23-cur*.016));       /* thinner in the middle the further it stretches */
    var show2=Math.min(1,sp*1.6),age=1-Math.max(0,snap);
    for(i=0;i<SN;i++){
      var f=i/(SN-1),n=NODE[i],ss=Math.sin(Math.PI*f);
      var wave=Math.sin(t*3.2-i*.4)*Math.min(5,cur/50)*ss;
      var ix=rx+(ex-rx)*f+nx*wave,iy=ry+(ey-ry)*f+ny*wave+sag*ss;
      if(!n.init||i===0){n.x=i===0?rx:ix;n.y=i===0?ry:iy;n.vx=n.vy=0;n.init=true}
      else if(snap>0&&i>=MID){n.vy+=.55*dt;n.vx*=Math.pow(.97,dt);n.x+=n.vx*dt;n.y+=n.vy*dt}
      else{var K=Math.max(.07,.22-i*.005);n.vx=(n.vx+(ix-n.x)*K*dt)*Math.pow(.8,dt);n.vy=(n.vy+(iy-n.y)*K*dt)*Math.pow(.8,dt);n.x+=n.vx*dt;n.y+=n.vy*dt}
      var g=Math.pow(Math.abs(Math.cos(Math.PI*f)),1.5);
      var w=(wm+(29-wm)*g)*show2;
      if(snap>0){ /* the cut ends pinch to nothing */
        var cutNear=i<MID?Math.max(0,1-(MID-i)/5):1,cutFar=i>=MID?Math.max(0,1-(i-MID)/5):1;
        w*=(i<MID?1-(1-Math.pow(1-snap,.5))*Math.pow(Math.max(0,1-(MID-i)/6),1):1);
        if(i>=MID)w*=Math.max(0,1-age*1.15)*(0.35+0.65*Math.min(1,(i-MID)/6));
      }
      WID[i]=Math.max(0,w);
    }
    if(snap>0){
      PA.r.setAttribute('d',outline(0,MID-1));PA.b.setAttribute('d',PA.r.getAttribute('d'));
      PB.r.setAttribute('d',outline(MID,SN-1));PB.b.setAttribute('d',PB.r.getAttribute('d'));
      gloss.setAttribute('d','');
    }else{
      var dstr=outline(0,SN-1);PA.r.setAttribute('d',dstr);PA.b.setAttribute('d',dstr);PB.r.setAttribute('d','');PB.b.setAttribute('d','');
      gloss.setAttribute('d',centre(0,SN-1,-.22));gloss.setAttribute('stroke-width',Math.max(1.2,wm*.28).toFixed(1));
    }
    /* sticky pads at both ends, thick like slime */
    dput(root,rx,ry,(13+hit*3)*show2);
    var lastN=NODE[SN-1];
    dput(tip,lastN.x,lastN.y,snap>0?Math.max(0,1-age*1.4)*14:(17+hit*11+(tgt&&sp>.9?Math.sin(t*5)*1.2:0))*show2);
    /* blobs crawling along the strand */
    BEAD.forEach(function(bd,m){bd.p+=(.004+m*.0013)*dt;if(bd.p>1)bd.p-=1;
      var fi=bd.p*(SN-1),i0=Math.floor(fi),i1=Math.min(SN-1,i0+1),fr=fi-i0,bx=NODE[i0].x+(NODE[i1].x-NODE[i0].x)*fr,by=NODE[i0].y+(NODE[i1].y-NODE[i0].y)*fr;
      var bw=(WID[i0]+(WID[i1]-WID[i0])*fr)/2+3.2,sz=snap>0?0:bw*Math.sin(Math.PI*Math.min(1,bd.p*1.1))*show2;
      dput(bd.c,bx,by,sz)});
    /* drip falling from the lowest sag point */
    if(sag>12&&snap<=0){drip.t+=dt;
      if(drip.life<=0&&drip.t>70){drip.t=0;var dn=NODE[Math.floor(SN*.5)];drip.x=dn.x;drip.y=dn.y+WID[Math.floor(SN*.5)]/2;drip.vy=0;drip.life=1}}
    if(drip.life>0){drip.vy+=.4*dt;drip.y+=drip.vy*dt;drip.life-=.012*dt;dput(fall,drip.x,drip.y,Math.max(0,drip.life)*4.5)}else dput(fall,0,0,0);
    /* splat when it lands */
    if(sp>.93&&!hitDone&&tgt&&!tgt.idle){hitDone=true;hit=1;
      DROPS.forEach(function(p){var an2=Math.random()*6.283,s2=2+Math.random()*4.5;p.x=lastN.x;p.y=lastN.y;p.vx=Math.cos(an2)*s2;p.vy=Math.sin(an2)*s2-1.5;p.life=1})}
    if(sp<.5)hitDone=false;
    hit*=Math.pow(.9,dt);
    DROPS.forEach(function(p){
      if(p.life>0){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.pow(.94,dt);p.vy=p.vy*Math.pow(.94,dt)+.18*dt;p.life-=.03*dt;dput(p.c,p.x,p.y,Math.max(0,p.life)*5)}
      else dput(p.c,0,0,0)});
    /* keep the shot out of the button itself so its rim never draws over the button body */
    var q5=5,bx2=r.left+q5,by2=r.top+q5,bw2=r.width-2*q5,bh2=r.height-2*q5,br=bh2/2;
    shot.style.clipPath='path(evenodd,"M0 0H'+shotW+'V'+shotH+'H0Z M'+(bx2+br).toFixed(1)+' '+by2.toFixed(1)+'H'+(bx2+bw2-br).toFixed(1)+'A'+br.toFixed(1)+' '+br.toFixed(1)+' 0 0 1 '+(bx2+bw2-br).toFixed(1)+' '+(by2+bh2).toFixed(1)+'H'+(bx2+br).toFixed(1)+'A'+br.toFixed(1)+' '+br.toFixed(1)+' 0 0 1 '+(bx2+br).toFixed(1)+' '+by2.toFixed(1)+'Z")';
  }
  pulse*=Math.pow(.92,dt);
}

var run=false,raf=0,vis=true;
function loop(now){frame(now);raf=run&&vis?requestAnimationFrame(loop):0}
function go(){if(!raf&&run&&vis&&!reduce)raf=requestAnimationFrame(loop)}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(size);
addEventListener('resize',size);
size();frame(performance.now());
if(!reduce){
  if('IntersectionObserver' in window){new IntersectionObserver(function(en){run=en[0].isIntersecting;go()},{threshold:0}).observe(hero)}else run=true;
  document.addEventListener('visibilitychange',function(){vis=!document.hidden;go()});
  go();
}
})();
