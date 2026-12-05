const {createClient}=require('@supabase/supabase-js');
function send(res,status,data){res.status(status).setHeader('Content-Type','application/json').setHeader('Cache-Control','no-store');return res.end(JSON.stringify(data));}
module.exports=async(req,res)=>{
 if(req.method!=='POST')return send(res,405,{error:'Method not allowed'});
 try{
  const origin=req.headers.origin,host=req.headers.host;if(origin&&host&&new URL(origin).host!==host)return send(res,403,{error:'Request origin not allowed'});
  const {message,answer,conversationId}=req.body||{};
  const bearer=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(!bearer)return send(res,401,{error:'Conversation authentication required'});
  if(typeof message!=='string'||typeof answer!=='string'||message.length<15||answer.length<30||message.length>5000||answer.length>8000)return send(res,400,{error:'Conversation is too short or too long to review.'});
  const key=process.env.GEMINI_API_KEY,url=process.env.SUPABASE_URL,srv=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key||!url||!srv)return send(res,503,{error:'Learning service is not configured.'});
  const sb=createClient(url,srv,{auth:{persistSession:false}});const auth=await sb.auth.getUser(bearer);if(auth.error||!auth.data.user)return send(res,401,{error:'Conversation authentication expired'});
  let sourceId=null;if(typeof conversationId==='string'){const owner=await sb.from('david_conversations').select('id').eq('id',conversationId).eq('owner_id',auth.data.user.id).maybeSingle();if(!owner.error&&owner.data)sourceId=owner.data.id;}
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:'Extract at most 3 reusable factual knowledge candidates from this user question and assistant answer. Only capture general, verifiable knowledge that would help answer similar questions. Do not extract personal data, credentials, secrets, opinions, transient facts, or unsupported claims. Return JSON array only, each item {title,content}. If none, return [].\\nQUESTION:\\n'+message+'\\nANSWER:\\n'+answer}]}],generationConfig:{responseMimeType:'application/json',temperature:0.1,maxOutputTokens:700}})});
  const data=await response.json();if(!response.ok)throw new Error(data.error?.message||'Knowledge extraction failed.');
  const raw=(data.candidates||[]).flatMap(c=>c.content?.parts||[]).map(p=>p.text||'').join('').trim();let candidates=JSON.parse(raw||'[]');if(!Array.isArray(candidates))candidates=[];
  const clean=candidates.filter(x=>x&&typeof x.title==='string'&&typeof x.content==='string'&&x.title.length<=120&&x.content.length>=20&&x.content.length<=1200).slice(0,3);
  if(!clean.length)return send(res,200,{saved:0});
  const rows=clean.map(x=>({title:x.title.trim(),content:x.content.trim(),source_conversation_id:sourceId,status:'pending'}));
  const result=await sb.from('david_knowledge').insert(rows);if(result.error)throw result.error;
  return send(res,200,{saved:rows.length});
 }catch(e){console.error('DAVID learning:',e);return send(res,500,{error:'Knowledge review could not be queued.'});}
};