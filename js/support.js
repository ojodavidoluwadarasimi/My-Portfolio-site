/* Support the Journey (buy-me-a-coffee) page logic.
   Needs api/bank.js on the server to already accept plan:"support" — see the
   note sent alongside this file for the one-line change that unlocks it. */
(function(){
'use strict';
var PRICE=5;
var qtyEl=document.getElementById('qty'),totalEl=document.getElementById('total');
var cups=document.getElementById('cups'),dec=document.getElementById('dec'),inc=document.getElementById('inc');
var proceed=document.getElementById('proceed'),pickSec=document.getElementById('pick'),paySec=document.getElementById('pay'),backPick=document.getElementById('backPick');
var sumEl=document.getElementById('sum'),locNote=document.getElementById('locNote'),recNote=document.getElementById('recNote');
var tabs=document.getElementById('tabs'),paneBank=document.getElementById('pane-bank'),paneCrypto=document.getElementById('pane-crypto');
var curWrap=document.getElementById('cur'),bankAmt=document.getElementById('bankAmt'),bankRate=document.getElementById('bankRate');
var showBank=document.getElementById('showBank'),bankFields=document.getElementById('bankFields'),hp=document.getElementById('hp');
var waConfirm=document.getElementById('waConfirm');

function qty(){return Math.max(1,Math.min(200,parseInt(qtyEl.value,10)||1))}
function refreshTotal(){
  var n=qty();qtyEl.value=n;totalEl.textContent='= $'+(n*PRICE);
  [].forEach.call(cups.querySelectorAll('button'),function(b){b.classList.toggle('on',+b.dataset.n===n)});
}
cups.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;qtyEl.value=b.dataset.n;refreshTotal()});
dec.addEventListener('click',function(){qtyEl.value=qty()-1;refreshTotal()});
inc.addEventListener('click',function(){qtyEl.value=qty()+1;refreshTotal()});
qtyEl.addEventListener('input',refreshTotal);
refreshTotal();

var usd=0,currency='USD',rates={};
function fmtNgn(n){return '₦'+Math.round(n).toLocaleString('en-NG')}

function buildCur(){
  var opts=[{c:'USD',label:'USD'},{c:'NGN',label:'NGN'},{c:'EUR',label:'EUR'},{c:'GBP',label:'GBP'}];
  curWrap.innerHTML='';
  opts.forEach(function(o){
    var b=document.createElement('button');b.type='button';b.textContent=o.label;
    b.setAttribute('aria-pressed',o.c===currency?'true':'false');
    if(o.c===currency&&recNote.dataset.rec===o.c)b.innerHTML+=' <span class="tag">recommended</span>';
    b.addEventListener('click',function(){currency=o.c;renderAmt();buildCur();bankFields.hidden=true});
    curWrap.appendChild(b);
  });
}
function renderAmt(){
  if(currency==='USD'){bankAmt.innerHTML='$'+usd.toFixed(2);bankRate.textContent='';return}
  var r=rates[currency];
  if(r){bankAmt.innerHTML=(currency==='NGN'?fmtNgn(usd*r):(currency==='EUR'?'€':'£')+(usd*r).toFixed(2));bankRate.textContent='estimate, from $'+usd.toFixed(2)}
  else{bankAmt.innerHTML='$'+usd.toFixed(2);bankRate.textContent='rate unavailable, showing USD'}
}
function loadRates(){
  var ctl=('AbortController' in window)?new AbortController():null;
  var t=setTimeout(function(){ctl&&ctl.abort()},6000);
  fetch('https://open.er-api.com/v6/latest/USD',ctl?{signal:ctl.signal}:{})
    .then(function(r){return r.json()})
    .then(function(j){clearTimeout(t);if(j&&j.rates){rates={NGN:j.rates.NGN,EUR:j.rates.EUR,GBP:j.rates.GBP};renderAmt()}})
    .catch(function(){clearTimeout(t)});
}

proceed.addEventListener('click',function(){
  usd=qty()*PRICE;
  sumEl.textContent=qty()+' coffee'+(qty()>1?'s':'')+' · $'+usd.toFixed(2);
  pickSec.hidden=true;paySec.hidden=false;paySec.scrollIntoView({behavior:'smooth',block:'start'});
  renderAmt();buildCur();
  waConfirm.href='https://wa.me/2348168001035?text='+encodeURIComponent("Hi Ojo, I just sent "+qty()+" coffee"+(qty()>1?'s':'')+" ($"+usd.toFixed(2)+") your way. Here's my payment confirmation.");
  detectLocation();
});
backPick.addEventListener('click',function(){paySec.hidden=true;pickSec.hidden=false;pickSec.scrollIntoView({behavior:'smooth',block:'start'})});

tabs.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  [].forEach.call(tabs.querySelectorAll('button'),function(x){x.setAttribute('aria-selected',x===b?'true':'false')});
  var bank=b.dataset.tab==='bank';paneBank.hidden=!bank;paneCrypto.hidden=bank;
});

function normalizeFields(f){
  /* Accepts whatever shape BANK_DETAILS[currency] turns out to be: a flat
     alternating array ["Account name","Jane Doe","Account number","123"],
     an array of [label,value] pairs, or a plain {label:value} object. */
  var out=[];
  if(!f)return out;
  if(Array.isArray(f)){
    if(f.length&&Array.isArray(f[0])){
      f.forEach(function(pair){out.push([String(pair[0]),String(pair[1])])});
    }else{
      for(var i=0;i<f.length;i+=2)out.push([String(f[i]),String(f[i+1]==null?'':f[i+1])]);
    }
  }else if(typeof f==='object'){
    Object.keys(f).forEach(function(k){out.push([k.replace(/_/g,' '),String(f[k])])});
  }
  return out;
}

showBank.addEventListener('click',function(){
  if(hp.value){return} /* honeypot: a real visitor never fills this */
  showBank.disabled=true;showBank.textContent='Loading…';
  fetch('/api/bank',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currency:currency,plan:'support',website:hp.value})})
    .then(function(r){if(!r.ok)throw 0;return r.json()})
    .then(function(data){
      bankFields.innerHTML='';
      normalizeFields(data&&data.fields).forEach(function(pair){
        var li=document.createElement('li');
        li.innerHTML='<b>'+pair[0]+'</b><div class="row2"><code>'+pair[1]+'</code><button type="button" class="copy" data-copy="'+pair[1].replace(/"/g,'&quot;')+'">Copy</button></div>';
        bankFields.appendChild(li);
      });
      bankFields.hidden=false;showBank.textContent='Show bank details';showBank.disabled=false;
    })
    .catch(function(){showBank.textContent='Could not load, try again';showBank.disabled=false});
});
document.addEventListener('click',function(e){
  var b=e.target.closest('.copy');if(!b)return;
  navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy).then(function(){
    var old=b.textContent;b.textContent='Copied';setTimeout(function(){b.textContent=old},1200);
  });
});

function detectLocation(){
  var ctl=('AbortController' in window)?new AbortController():null;
  var t=setTimeout(function(){ctl&&ctl.abort()},5000);
  fetch('https://get.geojs.io/v1/ip/country.json',ctl?{signal:ctl.signal}:{})
    .then(function(r){return r.json()})
    .then(function(j){
      clearTimeout(t);var code=j&&j.country_code;
      if(code==='NG'){currency='NGN';recNote.dataset.rec='NGN';locNote.textContent="Showing Nigerian bank transfer by default — you're in Nigeria.";recNote.textContent='Naira is the easiest option for you. USD, EUR, GBP and crypto also work.'}
      else if(code){currency='USD';recNote.dataset.rec='USD';locNote.textContent='Showing USD by default for your region.';recNote.textContent='USD bank transfer is usually easiest from outside Nigeria. Crypto also works from anywhere.'}
      else{locNote.textContent='Pick whichever currency is easiest for you.'}
      renderAmt();buildCur();loadRates();
    })
    .catch(function(){clearTimeout(t);locNote.textContent='Pick whichever currency is easiest for you.';loadRates()});
}
})();
