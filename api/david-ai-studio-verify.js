const { hashToken, findByReference, markPaid } = require('../lib/project-studio-store');
function json(res,status,body){res.status(status).setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');return res.send(JSON.stringify(body));}
module.exports=async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed.'});
 try{
  const reference=String(req.body&&req.body.reference||'').trim(),token=String(req.body&&req.body.accessToken||'').trim();
  if(!/^DPS_[A-Za-z0-9_]+$/.test(reference)||token.length!==64)return json(res,400,{error:'Invalid payment session.'});
  if(!process.env.PAYSTACK_SECRET_KEY)return json(res,503,{error:'Payment verification is not configured.'});
  const order=await findByReference(reference);if(!order||order.access_token_hash!==hashToken(token))return json(res,404,{error:'Project session not found.'});
  if(order.status!=='paid'){
   const response=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(reference),{headers:{Authorization:'Bearer '+process.env.PAYSTACK_SECRET_KEY}});
   const result=await response.json().catch(()=>({}));const tx=result.data;
   if(!response.ok||!result.status||!tx||tx.status!=='success'||tx.currency!=='USD'||Number(tx.amount)!==2000||tx.reference!==reference)return json(res,402,{error:'Payment is not confirmed yet. If you just paid, wait a moment and retry.'});
   await markPaid(order.id,tx.paid_at||new Date().toISOString());
  }
  return json(res,200,{paid:true,project:order.project});
 }catch(error){console.error('Project Studio verify:',error);return json(res,500,{error:'We could not verify payment. Please retry.'});}
};