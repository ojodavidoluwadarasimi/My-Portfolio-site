/* Loading screen controller. Shows for at least 5 seconds AND until the page is genuinely ready, then fades out.
   Runs once per real page load (anchor and menu clicks never retrigger it). A 12 second ceiling stops a failed asset
   from trapping the visitor. If this script cannot run, the screen is never shown (it is hidden unless <html> has .ld-on). */
(function(){
  var root=document.documentElement,ld=document.getElementById('ld');
  if(!ld||!root.classList.contains('ld-on'))return;
  var MIN=5000,MAX=12000,t0=performance.now(),finished=false;
  function ready(fn){
    var n=3,hit=false;
    function one(){if(!hit&&--n<=0){hit=true;fn()}}
    if(document.readyState==='complete')one();else addEventListener('load',one,{once:true});
    (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(one,one);
    var hero=document.querySelector('.portrait img');
    if(hero&&!hero.complete){hero.addEventListener('load',one,{once:true});hero.addEventListener('error',one,{once:true})}
    else if(hero&&hero.decode){hero.decode().then(one,one)}else one();
  }
  function leave(){
    if(finished)return;finished=true;
    ld.classList.add('out');
    root.classList.remove('ld-on');            /* unlocks scroll and starts the hero entrance */
    setTimeout(function(){if(ld.parentNode)ld.parentNode.removeChild(ld)},900);
  }
  function whenReady(){
    var wait=Math.max(0,MIN-(performance.now()-t0));
    setTimeout(leave,wait);
  }
  ready(whenReady);
  setTimeout(leave,MAX);
})();
