const crypto=require('crypto');
const {hashToken,insertOrder}=require('../lib/project-studio-store');
const MODEL='gemini-3.1-flash-lite';
function json(res,status,body){res.status(status).setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');return res.send(JSON.stringify(body));}
function extract(text){const s=String(text||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');try{return JSON.parse(s)}catch(_){}const a=s.indexOf('{'),b=s.lastIndexOf('}');if(a>=0&&b>a)return JSON.parse(s.slice(a,b+1));throw new Error('The generated project package was invalid.');}
module.exports=async function(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed.'});
 try{
  const origin=req.headers.origin,host=req.headers.host;if(origin&&host&&new URL(origin).host!==host)return json(res,403,{error:'Request origin not allowed.'});
  const b=req.body&&req.body.brief||{},email=String(req.body&&req.body.email||b.email||'').trim().toLowerCase();
  const brief={businessName:String(b.businessName||'').trim().slice(0,120),businessType:String(b.businessType||'').trim().slice(0,160),idea:String(b.idea||'').trim().slice(0,4000),audience:String(b.audience||'').trim().slice(0,300),style:String(b.style||'').trim().slice(0,120),features:String(b.features||'').trim().slice(0,800)};
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(res,400,{error:'Enter a valid email address for payment.'});
  if(brief.idea.length<20)return json(res,400,{error:'Describe the website idea in at least 20 characters.'});
  if(!process.env.GEMINI_API_KEY||!process.env.PAYSTACK_SECRET_KEY)return json(res,503,{error:'Project Studio requires GEMINI_API_KEY and PAYSTACK_SECRET_KEY in Vercel.'});
  const prompt=`You are DAVID Project Studio, a senior product designer and frontend engineer. Create a polished client project blueprint and complete responsive website prototype from this brief: ${JSON.stringify(brief)}. Return ONLY JSON with keys projectName,summary,audience,designDirection,pages(array of {name,purpose}),features(array),stack(array),milestones(array of {name,description}),html(complete standalone HTML). HTML must be visually exceptional, responsive, mobile-first, accessible, coherent, with useful sections and functional vanilla JS interactions. Inline CSS/JS, no external scripts, remote fonts/images, APIs, authentication or real payment claims. Use CSS gradients and inline SVG. Sample data must be clearly illustrative. Safe in sandboxed iframe. Keep HTML under 85KB. Valid JSON only.`;
  const endpoint='https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent?key='+encodeURIComponent(process.env.GEMINI_API_KEY);
  const gr=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:.75,maxOutputTokens:8192,responseMimeType:'application/json'}})});
  const gd=await gr.json().catch(()=>({}));if(!gr.ok)return json(res,gr.status===429?429:502,{error:gd.error&&gd.error.message||'Project generation failed.'});
  const raw=(gd.candidates||[]).flatMap(c=>c.content&&c.content.parts||[]).map(p=>p.text||'').join('');
  const project=extract(raw),required=['projectName','summary','audience','designDirection','pages','features','stack','milestones','html'];
  if(!required.every(k=>project[k]!==undefined)||typeof project.html!=='string'||!/<html[\s>]/i.test(project.html)||!/<\/html>/i.test(project.html)||project.html.length>85000)return json(res,502,{error:'The generated prototype was incomplete. Please try again.'});
  const token=crypto.randomBytes(32).toString('hex'),reference='DPS_'+Date.now()+'_'+crypto.randomBytes(5).toString('hex').toUpperCase();
  const order=await insertOrder({email,brief,project,access_token_hash:hashToken(token),payment_reference:reference,currency:'USD',amount_minor:2000,status:'pending'});
  if(!order||!order.id)throw new Error('Could not save the private prototype session.');
  const base=(process.env.SITE_URL||'https://ojodavidoluwadarasimi.vercel.app').replace(/\/$/,'');
  const pr=await fetch('https://api.paystack.co/transaction/initialize',{method:'POST',headers:{Authorization:'Bearer '+process.env.PAYSTACK_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify({email,amount:2000,currency:'USD',reference,callback_url:base+'/project-studio.html?payment=return',metadata:{order_id:order.id,product:'DAVID Project Studio Prototype Access'}})});
  const pd=await pr.json().catch(()=>({}));if(!pr.ok||!pd.status||!pd.data||!pd.data.authorization_url)return json(res,502,{error:pd.message||'Could not initialize Paystack checkout.'});
  const {html,...summary}=project;
  return json(res,200,{checkoutUrl:pd.data.authorization_url,reference,accessToken:token,project:summary});
 }catch(e){console.error('Project Studio init:',e);return json(res,500,{error:e.message||'Unable to prepare checkout.'});}
};