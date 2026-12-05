const crypto=require('crypto');const {createClient}=require('@supabase/supabase-js');
module.exports.config={api:{bodyParser:false}};
async function rawBody(req){const chunks=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));return Buffer.concat(chunks);}
function verify(raw,signature,secret){if(typeof signature!=='string'||!/^[0-9a-f]{128}$/i.test(signature))return false;const expected=crypto.createHmac('sha512',secret).update(raw).digest();const supplied=Buffer.from(signature,'hex');return supplied.length===expected.length&&crypto.timingSafeEqual(supplied,expected);}
module.exports=async(req,res)=>{
 if(req.method!=='POST')return res.status(405).end();
 try{
  const secret=process.env.PAYSTACK_SECRET_KEY;if(!secret)return res.status(503).end();
  const raw=await rawBody(req);if(!verify(raw,req.headers['x-paystack-signature'],secret))return res.status(401).end();
  const event=JSON.parse(raw.toString('utf8')),url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return res.status(503).end();
  const sb=createClient(url,key,{auth:{persistSession:false}}),ref=event.data?.reference;
  if(!ref)return res.status(200).json({received:true});
  const eventId=event.data?.id?String(event.data.id):String(event.event)+'_'+String(ref);
  const logged=await sb.from('david_payment_events').upsert({provider_event_id:eventId,event_type:event.event,reference:ref,payload:event},{onConflict:'provider_event_id',ignoreDuplicates:true});
  if(logged.error)throw logged.error;
  if(event.event==='charge.success'){
   const response=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(ref),{headers:{Authorization:'Bearer '+secret}});
   const verified=await response.json().catch(()=>({})),d=verified.data;
   if(!response.ok||!verified.status||d?.status!=='success')return res.status(200).json({received:true,verified:false});
   const found=await sb.from('david_payments').select('id,amount,currency,status').eq('reference',ref).maybeSingle();
   if(found.error)throw found.error;if(!found.data)return res.status(200).json({received:true,matched:false});
   if(Number(d.amount)!==Number(found.data.amount)||String(d.currency).toUpperCase()!==found.data.currency)return res.status(200).json({received:true,matched:false});
   if(found.data.status!=='success'){const saved=await sb.from('david_payments').update({status:'success',paid_at:d.paid_at||new Date().toISOString(),gateway_response:{id:d.id,channel:d.channel,reference:d.reference,paid_at:d.paid_at,customer:d.customer}}).eq('id',found.data.id);if(saved.error)throw saved.error;}
  }else if(event.event==='charge.failed'){
   const failed=await sb.from('david_payments').update({status:'failed',updated_at:new Date().toISOString()}).eq('reference',ref).neq('status','success');if(failed.error)throw failed.error;
  }
  return res.status(200).json({received:true});
 }catch(e){console.error('DAVID Paystack webhook:',e);return res.status(500).end();}
};