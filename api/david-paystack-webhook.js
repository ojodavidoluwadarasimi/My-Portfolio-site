const crypto=require('crypto');const {createClient}=require('@supabase/supabase-js');
module.exports=async(req,res)=>{
 if(req.method!=='POST')return res.status(405).end();
 const secret=process.env.PAYSTACK_SECRET_KEY;if(!secret)return res.status(503).end();
 const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body||{});
 const signature=req.headers['x-paystack-signature'];const expected=crypto.createHmac('sha512',secret).update(raw).digest('hex');
 if(!signature||!crypto.timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))return res.status(401).end();
 const event=JSON.parse(raw);const sb=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
 const ref=event.data?.reference||null;
 await sb.from('david_payment_events').upsert({provider_event_id:event.data?.id?String(event.data.id):event.event+'_'+String(ref),event_type:event.event,reference:ref,payload:event},{onConflict:'provider_event_id',ignoreDuplicates:true});
 if(event.event==='charge.success'&&ref){
  const v=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(ref),{headers:{Authorization:'Bearer '+secret}}).then(x=>x.json());
  if(v.status&&v.data?.status==='success'){
   const d=v.data,code=d.plan_object?.plan_code||d.plan?.plan_code||null;
   const until=new Date(Date.now()+(d.plan_object?.interval==='annually'?365:30)*86400000).toISOString();
   await sb.from('david_subscriptions').update({status:'active',subscription_code:d.subscription?.subscription_code||null,customer_code:d.customer?.customer_code||null,plan_code:code||undefined,access_until:until,updated_at:new Date().toISOString()}).eq('reference',ref);
  }
 }
 if(event.event==='subscription.disable'&&event.data?.subscription_code)await sb.from('david_subscriptions').update({status:'cancelled',updated_at:new Date().toISOString()}).eq('subscription_code',event.data.subscription_code);
 return res.status(200).json({received:true});
};