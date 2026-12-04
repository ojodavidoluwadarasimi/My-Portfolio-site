(function(){
'use strict';
var d=document,WA='2348168001035',MAIL='ojodavidoluwadarasimi.pro@gmail.com';
function $(i){return d.getElementById(i)}
var map={portfolio:0,educational:1,ecommerce:2};
var q=new URLSearchParams(location.search).get('plan');
if(q&&map.hasOwnProperty(q))$('f-plan').selectedIndex=map[q];

function val(id){return $(id).value.trim()}
function check(){
  var bad=[];
  ['f-name','f-biz','f-pages'].forEach(function(id){
    var ok=!!val(id);$(id).classList.toggle('bad',!ok);if(!ok)bad.push(id);
  });
  var m=val('f-mail');
  if(m&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)){$('f-mail').classList.add('bad');bad.push('f-mail')}else $('f-mail').classList.remove('bad');
  $('st-err').textContent=bad.length?'Please fill in the highlighted fields.':'';
  if(bad.length)$(bad[0]).focus();
  return !bad.length;
}
function text(){
  var L=['New website project request','',
    'Name: '+val('f-name'),
    'Business or project: '+val('f-biz'),
    'Plan: '+$('f-plan').value,
    'Payment: '+$('f-paid').value,'',
    'Pages or sections:',val('f-pages')];
  if(val('f-like'))L.push('','Websites I like:',val('f-like'));
  if(val('f-more'))L.push('','Other notes:',val('f-more'));
  if(val('f-wa')||val('f-mail')){L.push('');if(val('f-wa'))L.push('WhatsApp: '+val('f-wa'));if(val('f-mail'))L.push('Email: '+val('f-mail'))}
  return L.join('\n');
}
$('send-wa').addEventListener('click',function(){
  if(!check())return;
  window.open('https://wa.me/'+WA+'?text='+encodeURIComponent(text()),'_blank','noopener');
});
$('send-mail').addEventListener('click',function(){
  if(!check())return;
  location.href='mailto:'+MAIL+'?subject='+encodeURIComponent('Website project: '+val('f-biz'))+'&body='+encodeURIComponent(text());
});
['f-name','f-biz','f-pages','f-mail'].forEach(function(id){$(id).addEventListener('input',function(){$(id).classList.remove('bad')})});
})();
