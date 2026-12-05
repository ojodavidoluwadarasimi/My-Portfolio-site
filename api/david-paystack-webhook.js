const crypto=require('crypto');const {createClient}=require('@supabase/supabase-js');
module.exports.config={api:{bodyParser:false}};
async function rawBody(req){const chunks=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));return Buffer.concat(chunks);}
function safeEqualHex(a,b){if(!/^[0-9a-f]{128}$/i.test(a||'')||!/^[0-9a-f]{128}$/i.test(b||''))return false;return crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));}
function verify(raw,headers){
 const modern=headers['paystack-signature'],legacy=headers['x-paystack-signature'];
 const signingSecret=process.env.PAYSTACK_WEBHOOK_SECRET;
 if(modern&&signingSecret){
  const fields=String(modern).split(',').map(x=>x.trim());const t=fields.find(x=>x.startsWith('t='))?.slice(2);
  if(!/^\d+$/.test(t||'')||Math.abs(Date.now()/1000-Number(t))>300)return false;
  const expected=crypto.createHmac('sha512',signingSecret).update(t+'.').update(raw).digest('hex');
  return fields.filter(x=>x.startsWith('v1=')).some(x=>{const pair=x.slice(3).split(':');return pair.length===2&&safeEqualHex(expected,pair[1]);});
 }
 if(legacy&&process.env.PAYSTACK_SECRET_KEY){
  const expected=crypto.createHmac('sha512',process.env.PAYSTACK_SECRET_KEY).update(raw).digest('hex');
  return safeEqualHex(expected,String(legacy));
 }
 return false;
}
module.exports=async(req,res)=>{
 if(req.method!=='POST')return res.status(405).end();
 try{
  const raw=await rawBody(req);if(!verify(raw,req.headers))return res.status(401).end();
  const event=JSON.parse(raw.toString('utf8'));
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,secret=process.env.PAYSTACK_SECRET_KEY;
  if(!url||!key||!secret)return res.status(503).end();
  const sb=createClient(url,key,{auth:{persistSession:false}});
  const ref=event.data?.reference;if(!ref)return res.status(200).json({received:true});
  const eventId=event.data?.id?String(event.data.id):String(event.event)+'_'+String(ref);
  const logged=await sb.from('david_payment_events').upsert({provider_event_id:eventId,event_type:event.event,reference:ref,payload:event},{onConflict:'provider_event_id',ignoreDuplicates:true});
  if(logged.error)throw logged.error;
  if(event.event==='charge.success'){
   const verified=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(ref),{headers:{Authorization:'Bearer '+secret}});
   const result=await verified.json().catch(()=>({}));
   if(!verified.ok||!result.status||result.data?.status!=='success')return res.status(200).json({received:true,verified:false});
   const d=result.data;
   const payment=await sb.from('david_payments').select('id,amount,currency,status').eq('reference',ref).maybeSingle();
   if(payment.error)throw payment.error;
   if(!payment.data)return res.status(200).json({received:true,matched:false});
   if(Number(d.amount)!==Number(payment.data.amount)||String(d.currency).toUpperCase()!==payment.data.currency)return res.status(200).json({received:true,matched:false});
   if(payment.data.status!=='success'){
    const saved=await sb.from('david_payments').update({status:'success',paid_at:d.paid_at||new Date().toISOString(),gateway_response:{id:d.id,channel:d.channel,reference:d.reference,paid_at:d.paid_at,customer:d.customer}}).eq('id',payment.data.id);
    if(saved.error)throw saved.error;
   }
  }else if(event.event==='charge.failed'){
   await sb.from('david_payments').update({status:'failed',updated_at:new Date().toISOString()}).eq('reference',ref).neq('status','success');
  }
  return res.status(200).json({received:true});
 }catch(e){console.error('DAVID Paystack webhook:',e);return res.status(500).end();}
};