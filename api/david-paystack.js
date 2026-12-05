const {createClient}=require('@supabase/supabase-js');
function send(res,s,d){res.status(s).setHeader('Content-Type','application/json').setHeader('Cache-Control','no-store');return res.end(JSON.stringify(d));}
module.exports=async(req,res)=>{
 if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
 const secret=process.env.PAYSTACK_SECRET_KEY,url=process.env.SUPABASE_URL,srv=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!secret||!url||!srv)return send(res,503,{error:'Payment service is not configured.'});
 const {email,currency,productName}=req.body||{};
 if(!/^\S+@\S+\.\S+$/.test(String(email||''))||!['NGN','USD'].includes(currency))return send(res,400,{error:'Enter a valid email and currency.'});
 const configured=Number(process.env[currency==='NGN'?'DAVID_ACCESS_AMOUNT_NGN':'DAVID_ACCESS_AMOUNT_USD']);
 if(!Number.isFinite(configured)||configured<=0||configured>10000000)return send(res,503,{error:'The one-time price for this currency has not been configured yet.'});
 const minor=Math.round(configured*100);
 const sb=createClient(url,srv,{auth:{persistSession:false}});
 const authToken=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');let owner=null;
 if(authToken){const auth=await sb.auth.getUser(authToken);if(!auth.error)owner=auth.data.user?.id||null;}
 const reference='DAVID_'+Date.now()+'_'+require('crypto').randomBytes(6).toString('hex');
 const product=String(productName||'DAVID access').slice(0,100);
 const saved=await sb.from('david_payments').insert({owner_id:owner,customer_email:String(email).trim().toLowerCase(),reference,currency,amount:minor,product_name:product,status:'pending'});
 if(saved.error)return send(res,500,{error:'Could not create the payment record.'});
 const response=await fetch('https://api.paystack.co/transaction/initialize',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({email:String(email).trim(),amount:minor,currency,reference,callback_url:process.env.PAYSTACK_CALLBACK_URL,metadata:{owner_id:owner||'',product_name:product}})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||!data.status){await sb.from('david_payments').update({status:'failed'}).eq('reference',reference);return send(res,400,{error:data.message||'Paystack checkout initialization failed.'});}
 return send(res,200,{authorization_url:data.data.authorization_url,reference});
};