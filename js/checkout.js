(function(){
'use strict';
var d=document;
/* ---------------------------------------------------------------
   EDIT THIS BLOCK ONLY. Public details, no secret keys.
   Bank account details are NOT here: they come from the host's
   BANK_DETAILS environment variable through /api/bank.
---------------------------------------------------------------- */
var CONFIG={
  whatsapp:'2348168001035',
  wallets:[
    {label:'USDC on BEP20 (BNB Smart Chain)',address:'0x33b9cf55eB2F3C97D27b86AbF22F41C6642998ff'},
    {label:'USDC on Solana',address:'6PFyuy2e7wCzMp4dyfpSqiL7E7ei3jZvKp9SF7rcJEZX'},
    {label:'USDT on BEP20 (BNB Smart Chain)',address:'0x33b9cf55eB2F3C97D27b86AbF22F41C6642998ff'},
    {label:'USDT on TRC20 (Tron)',address:'TBVAFKNphDgT1hv5i8AtFPnov9EDh2hhRc'}
  ],
  fallbackRate:0
};
var PLANS={
  portfolio:{name:'Portfolio Website',usd:700,sub:'A clean, fast personal or business site that presents your work properly.',
    list:['Up to 5 sections: home, about, work, services and contact','Responsive on phone, tablet and desktop','Contact form and social links','Basic search engine setup and fast loading','Hosting and domain connection','2 rounds of revisions']},
  educational:{name:'Educational Website',usd:1200,sub:'For schools, tutors and training providers who need to present programmes and take enquiries.',
    list:['Everything in the Portfolio plan','Course or programme pages and staff profiles','Admissions and enquiry forms','Events, news and photo gallery','Student and parent contact options','3 rounds of revisions']},
  ecommerce:{name:'E-commerce Website',usd:1600,sub:'An online store where customers can browse, add to cart and check out.',
    list:['Product catalogue with categories and search','Shopping cart and checkout','Payment set up with the client\'s provider','Order notification emails','Admin area to add and edit products','3 rounds of revisions']}
};
var key=new URLSearchParams(location.search).get('plan');
if(!PLANS.hasOwnProperty(key)){location.replace('index.html#pricing');return}
var cur={key:key,name:PLANS[key].name,usd:PLANS[key].usd};
var rate=0,rates={},rateNote='',bankCur='USD';
var SYM={USD:'$',EUR:'€',GBP:'£',NGN:'₦'};
function fmtUsd(n){return '$'+n.toLocaleString('en-US')}
function fmtNgn(n){return '₦'+Math.round(n).toLocaleString('en-NG')}
function wa(t){return 'https://wa.me/'+CONFIG.whatsapp+'?text='+encodeURIComponent(t)}
function $(id){return d.getElementById(id)}

/* page content */
d.title=cur.name+' | Checkout | Ojo David Oluwadarasimi';
$('co-title').textContent=cur.name;
$('co-sub').textContent=PLANS[key].sub;
$('co-usd').textContent=fmtUsd(cur.usd);
$('pay-plan').textContent=cur.name+' · '+fmtUsd(cur.usd);
var ul=$('co-list');
PLANS[key].list.forEach(function(t){var li=d.createElement('li');li.textContent=t;ul.appendChild(li)});
var oth=$('co-others');
Object.keys(PLANS).forEach(function(k){
  if(k===key)return;
  var a=d.createElement('a');a.href='checkout.html?plan='+k;
  var n=d.createElement('b');n.textContent=PLANS[k].name;n.style.fontWeight='500';
  var s=d.createElement('span');s.textContent='from '+fmtUsd(PLANS[k].usd);
  a.appendChild(n);a.appendChild(s);oth.appendChild(a);
});
$('go-start').href='start.html?plan='+key;
$('amt-crypto').textContent=fmtUsd(cur.usd)+' in USDT or USDC';
$('go-confirm').href=wa('Hi, I chose the '+cur.name+' ('+fmtUsd(cur.usd)+') and paid in crypto. Transaction ID: ');

/* live rate */
function bankAmt(){
  var el=$('amt-bank'),note=$('rate-bank');
  if(bankCur==='USD'){el.textContent=fmtUsd(cur.usd)+' USD';note.textContent='';return}
  if(bankCur==='NGN'){
    if(rate>0){el.textContent='≈ '+fmtNgn(cur.usd*rate)+' (estimate)';note.textContent='The price is '+fmtUsd(cur.usd)+'. '+rateNote+' Message me the exact amount you sent.'}
    else{el.textContent=fmtUsd(cur.usd)+' in naira';note.textContent='Message me for the exact naira amount.'}
    return;
  }
  var r=rates[bankCur];
  if(r>0){el.textContent='≈ '+SYM[bankCur]+Math.ceil(cur.usd*r).toLocaleString('en-US')+' (estimate)';note.textContent='The price is '+fmtUsd(cur.usd)+'. Send the equivalent in '+bankCur+'; message me the exact amount you sent.'}
  else{el.textContent=fmtUsd(cur.usd)+' equivalent in '+bankCur;note.textContent='Message me for the exact '+bankCur+' amount.'}
}
function applyRates(r,all,note){
  rate=r;rates=all||{};rateNote=note;
  $('co-ngn').textContent=r?('≈ '+fmtNgn(cur.usd*r)+' (estimate)'):'';
  bankAmt();
}
bankAmt();
(function(){
  var ctl=('AbortController' in window)?new AbortController():null;
  var t=setTimeout(function(){ctl&&ctl.abort()},6000);
  fetch('https://open.er-api.com/v6/latest/USD',ctl?{signal:ctl.signal}:{})
    .then(function(r){return r.json()})
    .then(function(j){
      clearTimeout(t);var v=j&&j.rates&&j.rates.NGN;
      if(v>0)applyRates(v,j.rates,'Estimated at ₦'+Math.round(v).toLocaleString('en-NG')+' per $1 (live rate). Your bank or the transfer screen confirms the final amount.');
      else throw 0;
    })
    .catch(function(){
      clearTimeout(t);
      if(CONFIG.fallbackRate>0)applyRates(CONFIG.fallbackRate,{},'Estimated at ₦'+CONFIG.fallbackRate.toLocaleString('en-NG')+' per $1.');
      else applyRates(0,{},'Live rate unavailable right now.');
    });
})();

/* bank transfer: details fetched on demand, one currency at a time */
var bf=$('bank-fields'),bmsg=$('bank-msg'),gob=$('go-bank');
function clearBank(){bf.textContent='';bmsg.textContent='';gob.hidden=true}
function copyText(text,btn){
  var o=btn.textContent;
  var ok=function(){btn.textContent='Copied';setTimeout(function(){btn.textContent=o},1500)};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,function(){});
}
[].forEach.call(d.querySelectorAll('[data-cur]'),function(b){
  b.addEventListener('click',function(){
    bankCur=b.dataset.cur;
    [].forEach.call(d.querySelectorAll('[data-cur]'),function(x){x.setAttribute('aria-pressed',x===b)});
    clearBank();bankAmt();
  });
});
$('bank-show').addEventListener('click',function(){
  var btn=this;btn.disabled=true;bmsg.textContent='Loading…';
  fetch('/api/bank',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({currency:bankCur,plan:cur.key,website:$('bank-hp').value})})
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
      var cb=d.createElement('button');cb.type='button';cb.textContent='Copy';cb.setAttribute('aria-label','Copy '+f[0]);
      cb.addEventListener('click',function(){copyText(f[1],cb)});
      row.appendChild(box);row.appendChild(cb);li.appendChild(row);bf.appendChild(li);
    });
    gob.href=wa('Hi, I chose the '+cur.name+' ('+fmtUsd(cur.usd)+') and paid by bank transfer in '+bankCur+'. Amount sent: ');
    gob.hidden=false;
    bmsg.textContent='Use these details for '+bankCur+' only. Double check the account name before sending.';
  })
  .catch(function(){btn.disabled=false;bmsg.textContent='Could not load the details. Please message me on WhatsApp.'});
});

/* crypto wallets: DOM methods only */
var wl=$('wallets');
CONFIG.wallets.forEach(function(w){
  var li=d.createElement('li'),b=d.createElement('b');b.textContent=w.label;li.appendChild(b);
  if(w.address){
    var c=d.createElement('code');c.textContent=w.address;li.appendChild(c);
    var btn=d.createElement('button');btn.type='button';btn.textContent='Copy address';
    btn.addEventListener('click',function(){copyText(w.address,btn)});
    li.appendChild(btn);
  }else{var n=d.createElement('span');n.className='na';n.textContent='Address coming soon';li.appendChild(n)}
  wl.appendChild(li);
});

/* tabs */
var tabs=[].slice.call(d.querySelectorAll('[role=tab]'));
function sel(t){tabs.forEach(function(x){var on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;$(x.getAttribute('aria-controls')).hidden=!on})}
tabs.forEach(function(t,i){
  t.addEventListener('click',function(){sel(t)});
  t.addEventListener('keydown',function(e){
    var n=e.key==='ArrowRight'?i+1:e.key==='ArrowLeft'?i-1:-1;
    if(n<0)return;e.preventDefault();var x=tabs[(n+tabs.length)%tabs.length];sel(x);x.focus();
  });
});
})();
