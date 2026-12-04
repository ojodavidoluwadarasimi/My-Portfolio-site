(function(){
var d=document,root=d.documentElement,btn=d.getElementById('theme');
function get(){try{return localStorage.getItem('theme')}catch(e){return null}}
function apply(t){
  root.setAttribute('data-theme',t);
  var m=d.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',t==='light'?'#F5F7F4':'#090B0D');
  if(btn){btn.setAttribute('aria-pressed',t==='light');btn.setAttribute('aria-label',t==='light'?'Switch to dark mode':'Switch to light mode')}
}
apply(root.getAttribute('data-theme')==='light'?'light':'dark');
if(btn)btn.addEventListener('click',function(){
  var n=root.getAttribute('data-theme')==='light'?'dark':'light';
  apply(n);try{localStorage.setItem('theme',n)}catch(e){}
});
})();
