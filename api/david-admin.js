const {createClient}=require('@supabase/supabase-js');
const ADMIN=String(process.env.DAVID_ADMIN_EMAIL||'').trim().toLowerCase();
function send(res,status,data){res.status(status).setHeader('Content-Type','application/json').setHeader('Cache-Control','no-store');return res.end(JSON.stringify(data));}
module.exports=async(req,res)=>{
 if(!['GET','POST'].includes(req.method))return send(res,405,{error:'Method not allowed'});
 const token=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
 if(!token)return send(res,401,{error:'Sign in required'});
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!ADMIN)return send(res,503,{error:'Admin backend environment is incomplete'});
 const sb=createClient(url,key,{auth:{persistSession:false}});
 const auth=await sb.auth.getUser(token);
 if(auth.error||!auth.data.user||String(auth.data.user.email||'').trim().toLowerCase()!==ADMIN)return send(res,403,{error:'Administrator access denied'});
 const op=String(req.query.op||req.body?.op||'overview');
 try{
  if(req.method==='GET'&&op==='overview'){
   const [users,chats,messages,payments,pending,issues]=await Promise.all([
    sb.from('david_conversations').select('owner_id',{count:'exact',head:true}),
    sb.from('david_conversations').select('id,title,owner_id,created_at,updated_at').order('updated_at',{ascending:false}).limit(30),
    sb.from('david_messages').select('id',{count:'exact',head:true}),
    sb.from('david_payments').select('*').order('created_at',{ascending:false}).limit(50),
    sb.from('david_knowledge').select('id,title,content,status,created_at').eq('status','pending').order('created_at',{ascending:false}).limit(40),
    sb.from('david_issue_logs').select('id,provider,operation,severity,user_message,error_message,error_stack,http_status,request_id,metadata,resolved,created_at').order('created_at',{ascending:false}).limit(100),
    
   ]);
   for(const x of [users,chats,messages,payments,pending,issues])if(x.error)throw x.error;
   return send(res,200,{stats:{conversations:users.count||0,messages:messages.count||0,payments:payments.data.filter(x=>x.status==='success').length,pendingKnowledge:pending.data.length,openIssues:issues.data.filter(x=>!x.resolved).length},conversations:chats.data,payments:payments.data,knowledge:pending.data,issues:issues.data});
  }
  if(req.method==='GET'&&op==='conversation'){const id=String(req.query.id||'');if(!id)return send(res,400,{error:'Conversation ID required'});const result=await sb.from('david_messages').select('id,role,content,attachments,created_at').eq('conversation_id',id).order('created_at',{ascending:true}).limit(200);if(result.error)throw result.error;return send(res,200,{messages:result.data});}
  if(req.method==='POST'&&op==='issue-resolve'){
   const {id,resolved}=req.body||{};if(!id||typeof resolved!=='boolean')return send(res,400,{error:'Invalid issue update'});
   const r=await sb.from('david_issue_logs').update({resolved,resolved_at:resolved?new Date().toISOString():null}).eq('id',id).select('id,resolved,resolved_at').single();if(r.error)throw r.error;return send(res,200,{item:r.data});
  }
  if(req.method==='POST'&&op==='knowledge-review'){
   const {id,status}=req.body||{};if(!id||!['approved','rejected'].includes(status))return send(res,400,{error:'Invalid review request'});
   const r=await sb.from('david_knowledge').update({status,reviewed_at:new Date().toISOString()}).eq('id',id).eq('status','pending').select().single();if(r.error)throw r.error;return send(res,200,{item:r.data});
  }
  return send(res,404,{error:'Unknown admin operation'});
 }catch(e){console.error('DAVID admin:',e);return send(res,500,{error:e.message||'Admin operation failed'});}
};