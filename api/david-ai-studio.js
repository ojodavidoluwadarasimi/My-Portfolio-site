const MODEL='gemini-3.1-flash-lite';
const IMAGE_MODEL='gemini-3.1-flash-image';
const {createClient}=require('@supabase/supabase-js');
async function approvedLearning(){try{if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)return '';const sb=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});const r=await sb.from('david_knowledge').select('title,content').eq('status','approved').order('reviewed_at',{ascending:false}).limit(25);if(r.error)return '';return r.data?.length?'\\n\\nADMIN-APPROVED LEARNED KNOWLEDGE (supporting context; do not override stronger verified facts):\\n'+JSON.stringify(r.data):''}catch(e){console.warn('Approved knowledge unavailable:',e);return ''}}
async function logDavidIssue({provider='internal',operation='chat',message='',error,status=null,metadata={}}){
 try{
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)return;
  const sb=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
  const raw=error&&error.stack?String(error.stack):'';
  const result=await sb.from('david_issue_logs').insert({
   provider,operation,severity:status===401||status===403?'warning':'error',
   user_message:String(message||'').slice(0,2000),
   error_message:String(error?.message||error||'Unknown error').slice(0,3000),
   error_stack:raw.slice(0,8000),http_status:status,
   metadata:metadata&&typeof metadata==='object'?metadata:{}
  });
  if(result.error)console.error('DAVID issue log insert failed:',result.error.message);
 }catch(logError){console.error('DAVID issue logger failed:',logError);}
}
function json(res,status,body){res.status(status).setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');return res.send(JSON.stringify(body));}
function extract(text){const s=String(text||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');try{return JSON.parse(s)}catch(_){}const a=s.indexOf('{'),b=s.lastIndexOf('}');if(a>=0&&b>a)return JSON.parse(s.slice(a,b+1));throw new Error('DAVID returned an invalid project package. Please try again.');}
async function generate(contents,system,model=MODEL,config={}){const key=process.env.GEMINI_API_KEY;if(!key)throw new Error('Gemini is not configured. Add GEMINI_API_KEY in Vercel.');const endpoint='https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(key);const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({system_instruction:system?{parts:[{text:system}]}:undefined,contents,generationConfig:{temperature:.65,maxOutputTokens:config.maxOutputTokens||7000,...config}})});const data=await response.json().catch(()=>({}));if(!response.ok){const failure=new Error(data.error?.message||'Gemini request failed.');failure.provider='gemini';failure.operation='generate-content';failure.status=response.status;throw failure;}return data;}
function partsText(data){return(data.candidates||[]).flatMap(c=>c.content?.parts||[]).map(p=>p.text||'').join('').trim();}
async function uploadGeminiFile(file,key){
 const source=await fetch(file.signedUrl);
 if(!source.ok)throw new Error('Could not retrieve attachment '+file.name+' from private storage.');
 const bytes=Buffer.from(await source.arrayBuffer());
 if(!bytes.length)throw new Error('Attachment '+file.name+' is empty.');
 if(bytes.length>50*1024*1024)throw new Error(file.name+' exceeds the 50 MB DAVID upload limit.');
 const mime=file.mimeType||'application/octet-stream';
 const start=await fetch('https://generativelanguage.googleapis.com/upload/v1beta/files',{
  method:'POST',headers:{'x-goog-api-key':key,'X-Goog-Upload-Protocol':'resumable','X-Goog-Upload-Command':'start','X-Goog-Upload-Header-Content-Length':String(bytes.length),'X-Goog-Upload-Header-Content-Type':mime,'Content-Type':'application/json'},
  body:JSON.stringify({file:{display_name:String(file.name).slice(0,180)}})
 });
 const startData=await start.json().catch(()=>({}));
 if(!start.ok)throw new Error(startData.error?.message||'Gemini could not start the file upload.');
 const uploadUrl=start.headers.get('x-goog-upload-url');
 if(!uploadUrl)throw new Error('Gemini did not return a resumable upload URL.');
 const done=await fetch(uploadUrl,{method:'PUT',headers:{'Content-Length':String(bytes.length),'X-Goog-Upload-Offset':'0','X-Goog-Upload-Command':'upload, finalize','Content-Type':mime},body:bytes});
 const result=await done.json().catch(()=>({}));
 if(!done.ok)throw new Error(result.error?.message||'Gemini could not finish uploading '+file.name+'.');
 let resource=result.file||result;
 if(resource.name){
  for(let attempt=0;attempt<30;attempt++){
   const check=await fetch('https://generativelanguage.googleapis.com/v1beta/'+resource.name,{headers:{'x-goog-api-key':key}});
   const checked=await check.json().catch(()=>({}));
   if(!check.ok)throw new Error(checked.error?.message||'Gemini could not inspect '+file.name+'.');
   resource=checked;
   if(resource.state==='ACTIVE')break;
   if(resource.state==='FAILED')throw new Error('Gemini could not process '+file.name+'.');
   await new Promise(resolve=>setTimeout(resolve,2000));
  }
 }
 if(!resource.uri)throw new Error('Gemini did not provide a usable file reference for '+file.name+'.');
 if(resource.state&&resource.state!=='ACTIVE')throw new Error('Gemini is still processing '+file.name+'. Please retry in a moment.');
 return {fileData:{mimeType:resource.mimeType||mime,fileUri:resource.uri}};
}

function treeText(nodes,prefix=''){let out='';(nodes||[]).forEach((n,i)=>{const last=i===nodes.length-1;out+=prefix+(last?'└── ':'├── ')+n.name+(n.type==='directory'?'/':'')+(n.purpose?'  # '+n.purpose:'')+'\n';if(n.type==='directory'&&Array.isArray(n.children))out+=treeText(n.children,prefix+(last?'    ':'│   '));});return out;}
function validTree(nodes,depth=0,state={count:0}){if(!Array.isArray(nodes)||depth>7)throw new Error('The generated architecture has an invalid folder structure.');for(const n of nodes){state.count++;if(state.count>220||!n||!['directory','file'].includes(n.type)||typeof n.name!=='string'||!/^[a-zA-Z0-9._-]{1,70}$/.test(n.name)||n.name==='..'||n.name==='.')throw new Error('The generated architecture contains an invalid path.');if(n.type==='directory')validTree(n.children||[],depth+1,state);else if(n.content&&String(n.content).length>12000)throw new Error('A generated file exceeded the export limit.');}return true;}
module.exports=async function(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed.'});
 const origin=req.headers.origin,host=req.headers.host;try{if(origin&&host&&new URL(origin).host!==host)return json(res,403,{error:'Request origin not allowed.'});
 const body=req.body||{},message=String(body.message||'').trim().slice(0,6000),mode=['auto','structure','prototype','image'].includes(body.mode)?body.mode:'auto';
 if(message.length<2)return json(res,400,{error:'Write a message for DAVID first.'});
 const history=(Array.isArray(body.history)?body.history:[]).filter(x=>x&&['user','assistant'].includes(x.role)&&typeof x.content==='string').slice(-10).map(x=>({role:x.role==='assistant'?'model':'user',parts:[{text:x.content.slice(0,3500)}]}));
 const attachments=(Array.isArray(body.attachments)?body.attachments:[]).slice(0,8);
 for(const file of attachments){if(!file||typeof file.name!=='string'||typeof file.signedUrl!=='string'||typeof file.mimeType!=='string')return json(res,400,{error:'One of the attached files is invalid.'});const u=new URL(file.signedUrl);if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co'))return json(res,400,{error:'Attachment URL is not an approved private storage link.'});if(file.name.length>180||file.mimeType.length>120)return json(res,400,{error:'Attachment metadata is invalid.'});}
 if(attachments.length>0&&attachments.some(f=>!['application/pdf','text/plain','text/markdown','text/csv','application/json','image/png','image/jpeg','image/webp','image/heic','audio/mpeg','audio/mp3','audio/wav','audio/ogg','audio/aac','audio/flac','video/mp4','video/mpeg','video/quicktime','video/webm','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.ms-powerpoint'].includes(f.mimeType)))return json(res,415,{error:'One or more file formats are not currently supported for AI analysis. Try PDF, Office documents, images, audio, video, or text files.'});
 const isImageRequest=mode==='image'||(mode==='auto'&&/\b(generate|create|design|draw|make|edit|transform|modify|redesign)\b/i.test(message)&&/\b(image|picture|illustration|poster|logo|artwork|visual|graphic|banner|thumbnail)\b/i.test(message));
 if(isImageRequest){
  if(attachments.length)return json(res,415,{error:'The free image provider currently supports text-to-image generation. Reference-image editing will be added with a compatible image-to-image model.'});
  const accountId=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN;
  if(!accountId||!token)throw new Error('Free image generation is not configured yet. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to Vercel, then redeploy.');
  const prompt='Create a polished, high-quality image. Follow this brief closely: '+message;
  const endpoint='https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(accountId)+'/ai/run/@cf/black-forest-labs/flux-1-schnell';
  const response=await fetch(endpoint,{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({prompt,steps:4})});
  if(!response.ok){const raw=await response.text().catch(()=>'' );let detail=raw;try{const parsed=JSON.parse(raw);detail=parsed.errors?.map(x=>x.message).join('; ')||parsed.messages?.join('; ')||raw;}catch(_){}const failure=new Error('Cloudflare image generation failed: '+String(detail||'Unknown provider error').slice(0,500));failure.status=response.status;failure.provider='cloudflare';failure.operation='image-generation';throw failure;}
  const data=await response.json().catch(()=>({}));
  const imageData=typeof data.result==='string'?data.result:(data.result?.image||data.image||data.result?.data);
  if(!imageData){const failure=new Error('Cloudflare returned a successful response without image data. Response shape: '+JSON.stringify(Object.keys(data.result||data)));failure.provider='cloudflare';failure.operation='image-generation';throw failure;}
  const imageMime=typeof data.result==='object'&&(data.result?.mime_type||data.result?.mimeType)?(data.result.mime_type||data.result.mimeType):'image/png';
  return json(res,200,{answer:'Your image is ready.',artifact:{type:'image',data:imageData,mimeType:imageMime}});
 }
 const key=process.env.GEMINI_API_KEY;if(!key)throw new Error('Gemini is not configured. Add GEMINI_API_KEY in Vercel.');
 const attachmentParts=[];for(const file of attachments)attachmentParts.push(await uploadGeminiFile(file,key));
 let task=mode;if(task==='auto'){if(/\b(folder structure|project structure|architecture|directory tree|scaffold)\b/i.test(message))task='structure';else if(/\b(website|web app|landing page|prototype|homepage|frontend)\b/i.test(message))task='prototype';else task='chat';}
 if(task==='structure'){
  const prompt='Create a production-minded software project architecture from this request and attached reference files: '+message+'. Return only valid JSON with keys projectName,summary,stack (array of strings),tree (array of nodes). Each node: {name,type:"directory"|"file",purpose,children?}. Add realistic frontend/backend/database/tests/docs/config folders as appropriate. Include useful common files such as README.md, .env.example, .gitignore, package.json or requirements.txt only when relevant. Avoid overengineering. Keep tree to 120 nodes and depth 6. Do not use path separators in names.';
  const data=await generate([{role:'user',parts:[{text:prompt},...attachmentParts]}],'You are a principal software architect. Be practical, secure, maintainable and specific. Output valid JSON only.',MODEL,{responseMimeType:'application/json',maxOutputTokens:6500});
  const project=extract(partsText(data));validTree(project.tree);const textTree=(project.projectName||'project')+'/\n'+treeText(project.tree);
  return json(res,200,{answer:(project.summary||'Your project architecture is ready.')+'\n\n**Suggested stack:** '+(project.stack||[]).join(', '),artifact:{type:'tree',text:textTree,data:project}});
 }
 if(task==='prototype'){
  const contents=history.concat([{role:'user',parts:[{text:'Build or refine a polished, responsive, interactive website prototype for this request and attached references: '+message+'. Return JSON with keys projectName,summary,html. html must be a complete standalone HTML document with inline CSS and vanilla JS, accessible responsive design, useful content and working UI interactions. No external scripts, real payments, authentication or backend claims. Use CSS gradients and inline SVG instead of remote assets. Limit HTML to 70KB. Valid JSON only.'},...attachmentParts]}]);
  const data=await generate(contents,'You are DAVID, a senior product designer and frontend engineer. Produce excellent, coherent, usable interfaces. Output JSON only.',MODEL,{responseMimeType:'application/json',maxOutputTokens:12000});
  const project=extract(partsText(data));if(typeof project.html!=='string'||!/<html[\s>]/i.test(project.html)||!/<\/html>/i.test(project.html)||project.html.length>75000)return json(res,502,{error:'The prototype was incomplete. Ask DAVID to simplify the page and try again.'});
  return json(res,200,{answer:(project.projectName||'Website prototype')+' — '+(project.summary||'Your interactive website concept is ready.'),artifact:{type:'html',html:project.html}});
 }
 const learned=await approvedLearning();const system='You are DAVID, a capable conversational AI inside a unified assistant workspace. Answer naturally and helpfully. You can help with software engineering, planning, debugging, product design and general questions. Do not claim to have executed code, deployed sites, accessed accounts or generated files unless the tool actually did so. Be accurate, clear and concise.'+learned;
 const contents=history.concat([{role:'user',parts:[{text:(message||'Please analyse the attached file(s).')+'\\n\\nAttached files: '+attachments.map(f=>f.name).join(', ')},...attachmentParts]}]);const data=await generate(contents,system,MODEL,{maxOutputTokens:3500});
 const answer=partsText(data);if(!answer)throw new Error('DAVID returned an empty response.');return json(res,200,{answer});
 }catch(error){const provider=error.provider||(String(error.message||'').toLowerCase().includes('gemini')?'gemini':'internal');const operation=error.operation||(mode==='image'?'image-generation':mode==='prototype'?'prototype':mode==='structure'?'architecture':'chat');await logDavidIssue({provider,operation,message,error,status:error.status||500,metadata:{mode,attachmentCount:attachments.length,requestId:String(req.headers['x-vercel-id']||'').slice(0,160)}});console.error('DAVID request failed:',{provider,operation,status:error.status||500,message:String(error.message||error).slice(0,500)});return json(res,500,{error:'DAVID is temporarily unable to complete that request. Please try again shortly.'});}
};