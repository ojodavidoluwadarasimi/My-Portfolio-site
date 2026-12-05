const {createClient}=require('@supabase/supabase-js');
function send(res,status,data){res.status(status).setHeader('Content-Type','application/json').setHeader('Cache-Control','no-store, max-age=0').setHeader('Pragma','no-cache');return res.end(JSON.stringify(data));}
module.exports=async(req,res)=>{
 if(req.method!=='GET')return send(res,405,{ok:false,message:'Method not allowed.'});
 const reference=String(req.query.reference||req.query.trxref||'').trim();
 if(!/^DAVID_[A-Za-z0-9_-]{10,100}$/.test(reference))return send(res,400,{ok:false,message:'The payment reference is missing or invalid.'});
 const secret=process.env.PAYSTACK_SECRET_KEY,url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!secret||!url||!key)return send(res,503,{ok:false,message:'Payment verification is temporarily unavailable.'});
 try{
  const sb=createClient(url,key,{auth:{persistSession:false}});
  const lookup=await sb.from('david_payments').select('id,reference,amount,currency,status,product_name,customer_email,paid_at').eq('reference',reference).maybeSingle();
  if(lookup.error)throw lookup.error;
  if(!lookup.data)return send(res,404,{ok:false,message:'We could not find this payment.'});
  const payment=lookup.data;
  if(payment.status==='success')return send(res,200,{ok:true,status:'success',reference,product:payment.product_name,currency:payment.currency,amount:payment.amount/100,paidAt:payment.paid_at});
  const response=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(reference),{method:'GET',headers:{Authorization:'Bearer '+secret,Accept:'application/json'}});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.status)return send(res,502,{ok:false,status:'pending',message:'We could not confirm the transaction with Paystack yet. Please retry in a moment.'});
  const transaction=result.data||{};
  if(transaction.reference!==reference||Number(transaction.amount)!==Number(payment.amount)||String(transaction.currency||'').toUpperCase()!==payment.currency){
   console.error('DAVID payment verification mismatch',reference);
   return send(res,409,{ok:false,status:'pending',message:'The transaction details do not match this payment. Please contact support.'});
  }
  if(transaction.status!=='success'){
   if(['failed','abandoned','reversed'].includes(transaction.status)){
    const failed=await sb.from('david_payments').update({status:transaction.status==='reversed'?'refunded':'failed',updated_at:new Date().toISOString()}).eq('id',payment.id).neq('status','success');
    if(failed.error)throw failed.error;
    return send(res,200,{ok:false,status:transaction.status==='reversed'?'refunded':'failed',message:transaction.status==='abandoned'?'The checkout was not completed. No payment was confirmed.':'Paystack did not confirm a successful payment.'});
   }
   return send(res,200,{ok:false,status:'pending',message:'Your payment is still being processed. This page will check again.'});
  }
  const updated=await sb.from('david_payments').update({status:'success',paid_at:transaction.paid_at||new Date().toISOString(),gateway_response:{id:transaction.id,channel:transaction.channel,reference:transaction.reference,paid_at:transaction.paid_at,customer:transaction.customer}}).eq('id',payment.id).neq('status','success').select('id').maybeSingle();
  if(updated.error)throw updated.error;
  return send(res,200,{ok:true,status:'success',reference,product:payment.product_name,currency:payment.currency,amount:payment.amount/100,paidAt:transaction.paid_at||new Date().toISOString()});
 }catch(error){console.error('DAVID payment verification error:',error);return send(res,500,{ok:false,message:'We could not verify this payment right now. Please try again.'});}
};