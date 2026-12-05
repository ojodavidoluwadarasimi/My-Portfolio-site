const {createClient}=require('@supabase/supabase-js');
function send(res,s,d){res.status(s).setHeader('Content-Type','application/json').setHeader('Cache-Control','no-store');return res.end(JSON.stringify(d));}
module.exports=async(req,res)=>{
 if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
 const secret=process.env.PAYSTACK_SECRET_KEY;if(!secret)return send(res,503,{error:'Paystack is not configured.'});
 const {action,email,planCode,currency,callbackUrl}=req.body||{};
 if(action!=='initialize'||!/^\S+@\S+\.\S+$/.test(String(email||''))||typeof planCode!=='string'||!['NGN','USD'].includes(currency))return send(res,400,{error:'Valid email, plan and currency are required.'});
 const url=process.env.SUPABASE_URL,srv=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!srv)return send(res,503,{error:'Subscription storage is not configured.'});
 const sb=createClient(url,srv,{auth:{persistSession:false}});
 const auth=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');let owner=null;
 if(auth){const u=await sb.auth.getUser(auth);if(!u.error)owner=u.data.user?.id||null;}
 const ref='DAVID_'+Date.now()+'_'+Math.random().toString(36).slice(2,10);
 const body={email,plan:planCode,currency,reference:ref,callback_url:callbackUrl||process.env.PAYSTACK_CALLBACK_URL,metadata:{owner_id:owner||'',product:'DAVID subscription'}};
 const p=await fetch('https://api.paystack.co/transaction/initialize',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await p.json();if(!p.ok||!d.status)return send(res,400,{error:d.message||'Paystack checkout initialization failed'});
 const plan=await fetch('https://api.paystack.co/plan/'+encodeURIComponent(planCode),{headers:{Authorization:'Bearer '+secret}}).then(x=>x.json());
 const data=plan.data||{};
 const row=await sb.from('david_subscriptions').insert({owner_id:owner,customer_email:email,provider:'paystack',reference:ref,plan_code:planCode,currency,amount:Number(data.amount||0),interval:data.interval==='annually'?'annually':'monthly',status:'pending'});
 if(row.error)return send(res,500,{error:'Could not save subscription record'});
 return send(res,200,{authorization_url:d.data.authorization_url,reference:ref});
};
