const {createClient}=require('@supabase/supabase-js');
const ADMIN=String(process.env.DAVID_ADMIN_EMAIL||'').trim().toLowerCase();
function send(res,status,data){res.status(status).setHeader('Content-Type','application/json').setHeader('Cache-Control','no-store');return res.end(JSON.stringify(data));}
module.exports=async(req,res)=>{
 if(!['GET','POST'].includes(req.method))return send(res,405,{error:'Method not allowed'});
 const token=String(req.headers.authorization||'').replace(/^Bearer\\s+/i,'');
 if(!token)return send(res,401,{error:'Sign in required'});
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!ADMIN)return send(res,503,{error:'Admin backend environment is incomplete'});
 const sb=createClient(url,key,{auth:{persistSession:false}});
 const auth=await sb.auth.getUser(token);
 if(auth.error||!auth.data.user||String(auth.data.user.email||'').trim().toLowerCase()!==ADMIN)return send(res,403,{error:'Administrator access denied'});
 const op=String(req.query.op||req.body?.op||'overview');
 try{
  if(req.method==='GET'&&op==='overview'){
   const [users,chats,messages,subs,pending,plans]=await Promise.all([
    sb.from('david_conversations').select('owner_id',{count:'exact',head:true}),
    sb.from('david_conversations').select('id,title,owner_id,created_at,updated_at').order('updated_at',{ascending:false}).limit(30),
    sb.from('david_messages').select('id',{count:'exact',head:true}),
    sb.from('david_subscriptions').select('*').order('created_at',{ascending:false}).limit(30),
    sb.from('david_knowledge').select('id,title,content,status,created_at').eq('status','pending').order('created_at',{ascending:false}).limit(40),
    sb.from('david_plans').select('*').eq('active',true).order('created_at',{ascending:false})
   ]);
   for(const x of [users,chats,messages,subs,pending,plans])if(x.error)throw x.error;
   return send(res,200,{stats:{conversations:users.count||0,messages:messages.count||0,subscriptions:subs.data.filter(x=>x.status==='active').length,pendingKnowledge:pending.data.length},conversations:chats.data,subscriptions:subs.data,knowledge:pending.data,plans:plans.data});
  }
  if(req.method==='POST'&&op==='knowledge-review'){
   const {id,status}=req.body||{};if(!id||!['approved','rejected'].includes(status))return send(res,400,{error:'Invalid review request'});
   const r=await sb.from('david_knowledge').update({status,reviewed_at:new Date().toISOString()}).eq('id',id).eq('status','pending').select().single();if(r.error)throw r.error;return send(res,200,{item:r.data});
  }
  if(req.method==='POST'&&op==='create-plan'){
   const {name,amount,currency,interval}=req.body||{};
   if(typeof name!=='string'||name.trim().length<2||name.length>80||!Number.isFinite(amount)||amount<=0||!['NGN','USD'].includes(currency)||!['monthly','annually'].includes(interval))return send(res,400,{error:'Enter a valid name, amount, currency and billing interval.'});
   if(!process.env.PAYSTACK_SECRET_KEY)return send(res,503,{error:'Paystack is not configured.'});
   const minor=Math.round(amount*100);
   const p=await fetch('https://api.paystack.co/plan',{method:'POST',headers:{Authorization:'Bearer '+process.env.PAYSTACK_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify({name:name.trim(),amount:minor,currency,interval,send_invoices:true,send_sms:false})});
   const d=await p.json();if(!p.ok||!d.status)throw new Error(d.message||'Paystack plan creation failed');
   const saved=await sb.from('david_plans').upsert({plan_code:d.data.plan_code,name:d.data.name,currency:d.data.currency,amount:d.data.amount,interval:d.data.interval,active:true,provider_payload:d.data},{onConflict:'plan_code'});if(saved.error)throw saved.error;
   return send(res,200,{plan:d.data});
  }
  if(req.method==='POST'&&op==='toggle-plan'){
   const {planCode,active}=req.body||{};if(typeof planCode!=='string'||typeof active!=='boolean')return send(res,400,{error:'Invalid plan update'});
   const result=await sb.from('david_plans').update({active}).eq('plan_code',planCode).select().single();if(result.error)throw result.error;return send(res,200,{plan:result.data});
  }
  return send(res,404,{error:'Unknown admin operation'});
 }catch(e){console.error('DAVID admin:',e);return send(res,500,{error:e.message||'Admin operation failed'});}
};