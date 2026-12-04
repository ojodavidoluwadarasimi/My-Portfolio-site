(function(){
var d=document,root=d.documentElement,btn=d.getElementById('theme');
function apply(t){
  if(t==='light')root.setAttribute('data-theme','light');else root.removeAttribute('data-theme');
  var m=d.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',t==='light'?'#C9D9CE':'#090B0D');
  if(btn){btn.setAttribute('aria-pressed',t==='light');btn.setAttribute('aria-label',t==='light'?'Switch to dark mode':'Switch to light mode')}
}
apply(root.getAttribute('data-theme')==='light'?'light':'dark');
if(btn)btn.addEventListener('click',function(){
  var n=root.getAttribute('data-theme')==='light'?'dark':'light';
  apply(n);try{localStorage.setItem('theme',n)}catch(e){}
});
})();
