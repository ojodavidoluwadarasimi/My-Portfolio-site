/* Pricing cards on the home page: live naira estimate under each price.
   Payment itself now lives on checkout.html (js/checkout.js). */
(function(){
'use strict';
var plans=document.getElementById('plans');
if(!plans)return;
function fmtNgn(n){return '₦'+Math.round(n).toLocaleString('en-NG')}
function show(rate){
  [].forEach.call(plans.querySelectorAll('.plan'),function(p){
    var el=p.querySelector('[data-ngn]');
    el.textContent=rate?('≈ '+fmtNgn(+p.dataset.usd*rate)+' (estimate)'):'';
  });
}
var ctl=('AbortController' in window)?new AbortController():null;
var t=setTimeout(function(){ctl&&ctl.abort()},6000);
fetch('https://open.er-api.com/v6/latest/USD',ctl?{signal:ctl.signal}:{})
  .then(function(r){return r.json()})
  .then(function(j){clearTimeout(t);var v=j&&j.rates&&j.rates.NGN;if(v>0)show(v)})
  .catch(function(){clearTimeout(t)});
})();
