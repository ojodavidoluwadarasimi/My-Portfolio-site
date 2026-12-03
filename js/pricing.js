(function(){
'use strict';
var d=document;
/* ---------------------------------------------------------------
   EDIT THIS BLOCK ONLY. Public payment details, no secret keys.
   Leave a value as '' and that option shows "coming soon".
---------------------------------------------------------------- */
var CONFIG={
  whatsapp:'2348168001035',
  /* Paystack naira links, one per plan. Bank details are NOT here: they come from the host's BANK_DETAILS variable. */
  ngnLinks:{portfolio:'',educational:'',ecommerce:''},
  /* Wallet addresses. Network must match exactly. */
  wallets:[
    {label:'USDC on BEP20 (BNB Smart Chain)',address:'0x33b9cf55eB2F3C97D27b86AbF22F41C6642998ff'},
    {label:'USDC on Solana',address:'6PFyuy2e7wCzMp4dyfpSqiL7E7ei3jZvKp9SF7rcJEZX'},
    {label:'USDT on BEP20 (BNB Smart Chain)',address:'0x33b9cf55eB2F3C97D27b86AbF22F41C6642998ff'},
    {label:'USDT on TRC20 (Tron)',address:'TBVAFKNphDgT1hv5i8AtFPnov9EDh2hhRc'}
  ],
  /* Used only if the live rate cannot be loaded. Update occasionally. */
  fallbackRate:0
};
/* -------------------------------------------------------------- */

var plans=d.getElementById('plans'),pay=d.getElementById('pay');
if(!plans||!pay)return;
var rate=0,rates={},rateNote='',cur=null,bankCur='USD';

function fmtUsd(n){return '$'+n.toLocaleString('en-US')}
function fmtNgn(n){return '₦'+Math.round(n).toLocaleString('en-NG')}

function showRates(){
  [].forEach.call(plans.querySelectorAll('.plan'),function(p){
    var el=p.querySelector('[data-ngn]');
    el.textContent=rate?('≈ '+fmtNgn(+p.dataset.usd*rate)+' (estimate)'):'';
  });
  if(cur)fill();
}
function loadRate(){
  var done=function(r,note){rate=r;rateNote=note;showRates()};
  var ctl=('AbortController' in window)?new AbortController():null;
  var t=setTimeout(function(){ctl&&ctl.abort()},6000);
  fetch('https://open.er-api.com/v6/latest/USD',ctl?{signal:ctl.signal}:{})
    .then(function(r){return r.json()})
    .then(function(j){
      clearTimeout(t);
      var v=j&&j.rates&&j.rates.NGN;rates=(j&&j.rates)||{};
      if(v>0){done(v,'Estimated at ₦'+Math.round(v).toLocaleString('en-NG')+' per $1 (live rate). Your bank or the checkout page confirms the final amount.')}
      else throw 0;
    })
    .catch(function(){
      clearTimeout(t);
      if(CONFIG.fallbackRate>0)done(CONFIG.fallbackRate,'Estimated at ₦'+CONFIG.fallbackRate.toLocaleString('en-NG')+' per $1. The final amount is shown at checkout.');
      else done(0,'Live rate unavailable right now. The naira amount is shown at checkout.');
    });
}

function link(a,url,label){
  if(url){a.href=url;a.classList.remove('off');a.textContent=label;a.removeAttribute('aria-disabled')}
  else{a.href='#';a.classList.add('off');a.textContent=label+' (coming soon)';a.setAttribute('aria-disabled','true')}
}
function wa(text){return 'https://wa.me/'+CONFIG.whatsapp+'?text='+encodeURIComponent(text)}

function fill(){
  d.getElementById('pay-plan').textContent=cur.name+' · '+fmtUsd(cur.usd);
  bankAmt();
  d.getElementById('amt-crypto').textContent=fmtUsd(cur.usd)+' in USDT or USDC';
  d.getElementById('go-confirm').href=wa('Hi, I chose the '+cur.name+' ('+fmtUsd(cur.usd)+') and paid in crypto. Transaction ID: ');
}

/* wallets: built with DOM methods, addresses are never run as HTML */
var wl=d.getElementById('wallets'),toastT;
CONFIG.wallets.forEach(function(w){
  var li=d.createElement('li'),b=d.createElement('b');b.textContent=w.label;li.appendChild(b);
  if(w.address){
    var c=d.createElement('code');c.textContent=w.address;li.appendChild(c);
    var btn=d.createElement('button');btn.type='button';btn.textContent='Copy address';
    btn.addEventListener('click',function(){
      var ok=function(){btn.textContent='Copied';clearTimeout(toastT);toastT=setTimeout(function(){btn.textContent='Copy address'},1800)};
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(w.address).then(ok,function(){})}
      else{var r=d.createRange();r.selectNodeContents(c);var s=getSelection();s.removeAllRanges();s.addRange(r);try{d.execCommand('copy');ok()}catch(e){}}
    });
    li.appendChild(btn);
  }else{var n=d.createElement('span');n.className='na';n.textContent='Address coming soon';li.appendChild(n)}
  wl.appendChild(li);
});


/* bank transfer: details are fetched on demand, one currency at a time */
var SYM={USD:'$',EUR:'\u20AC',GBP:'\u00A3',NGN:'\u20A6'};
function bankAmt(){
  var el=d.getElementById('amt-bank'),note=d.getElementById('rate-bank');
  if(!cur)return;
  if(bankCur==='USD'){el.textContent=fmtUsd(cur.usd)+' USD';note.textContent='';return}
  var gn=d.getElementById('go-ngn');
  if(bankCur==='NGN'&&CONFIG.ngnLinks[cur.key]){gn.href=CONFIG.ngnLinks[cur.key];gn.hidden=false}else gn.hidden=true;
  if(bankCur==='NGN'){
    if(rate>0){el.textContent='\u2248 '+fmtNgn(cur.usd*rate)+' (estimate)';note.textContent='The price is '+fmtUsd(cur.usd)+'. '+rateNote+' Message me the exact amount you sent.'}
    else{el.textContent=fmtUsd(cur.usd)+' in naira';note.textContent='Message me for the exact naira amount.'}
    return;
  }
  var r=rates[bankCur];
  if(r>0){el.textContent='\u2248 '+SYM[bankCur]+Math.ceil(cur.usd*r).toLocaleString('en-US')+' (estimate)';note.textContent='The price is '+fmtUsd(cur.usd)+'. Send the equivalent in '+bankCur+'; message me the exact amount you sent.'}
  else{el.textContent=fmtUsd(cur.usd)+' equivalent in '+bankCur;note.textContent='Message me for the exact '+bankCur+' amount.'}
}
var bf=d.getElementById('bank-fields'),bmsg=d.getElementById('bank-msg'),gob=d.getElementById('go-bank');
function clearBank(){bf.textContent='';bmsg.textContent='';gob.hidden=true}
function copyText(text,btn){
  var ok=function(){var o=btn.textContent;btn.textContent='Copied';setTimeout(function(){btn.textContent=o},1500)};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,function(){});
}
[].forEach.call(pay.querySelectorAll('[data-cur]'),function(b){
  b.addEventListener('click',function(){
    bankCur=b.dataset.cur;
    [].forEach.call(pay.querySelectorAll('[data-cur]'),function(x){x.setAttribute('aria-pressed',x===b)});
    clearBank();bankAmt();
  });
});
d.getElementById('bank-show').addEventListener('click',function(){
  if(!cur)return;
  var btn=this;btn.disabled=true;bmsg.textContent='Loading\u2026';
  fetch('/api/bank',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({currency:bankCur,plan:cur.key,website:d.getElementById('bank-hp').value})})
  .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
  .then(function(x){
    btn.disabled=false;
    if(!x.ok||!x.j.fields){bmsg.textContent=(x.j&&x.j.error)||'Could not load the details. Please message me on WhatsApp.';return}
    clearBank();
    x.j.fields.forEach(function(f){
      var li=d.createElement('li'),row=d.createElement('div');row.className='row2';
      var box=d.createElement('div');box.className='f';
      var l=d.createElement('span');l.textContent=f[0];var v=d.createElement('code');v.textContent=f[1];
      box.appendChild(l);box.appendChild(v);
      var cb=d.createElement('button');cb.type='button';cb.textContent='Copy';
      cb.setAttribute('aria-label','Copy '+f[0]);
      cb.addEventListener('click',function(){copyText(f[1],cb)});
      row.appendChild(box);row.appendChild(cb);li.appendChild(row);bf.appendChild(li);
    });
    gob.href=wa('Hi, I chose the '+cur.name+' ('+fmtUsd(cur.usd)+') and paid by bank transfer in '+bankCur+'. Amount sent: ');
    gob.hidden=false;
    bmsg.textContent='Use these details for '+bankCur+' only. Double check the account name before sending.';
  })
  .catch(function(){btn.disabled=false;bmsg.textContent='Could not load the details. Please message me on WhatsApp.'});
});

/* choose a plan */
[].forEach.call(plans.querySelectorAll('[data-choose]'),function(btn){
  btn.addEventListener('click',function(){
    var p=btn.closest('.plan');
    cur={key:p.dataset.plan,name:p.dataset.name,usd:+p.dataset.usd};
    clearBank();fill();pay.hidden=false;
    pay.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
  });
});
d.getElementById('pay-close').addEventListener('click',function(){
  pay.hidden=true;plans.scrollIntoView({block:'center'});
});

/* tabs */
var tabs=[].slice.call(pay.querySelectorAll('[role=tab]'));
function sel(t){
  tabs.forEach(function(x){
    var on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;
    d.getElementById(x.getAttribute('aria-controls')).hidden=!on;
  });
}
tabs.forEach(function(t,i){
  t.addEventListener('click',function(){sel(t)});
  t.addEventListener('keydown',function(e){
    var n=e.key==='ArrowRight'?i+1:e.key==='ArrowLeft'?i-1:-1;
    if(n<0)return;e.preventDefault();var x=tabs[(n+tabs.length)%tabs.length];sel(x);x.focus();
  });
});

loadRate();
})();
