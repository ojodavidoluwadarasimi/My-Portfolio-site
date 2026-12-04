(() => {
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const state={client:null,conversation:null,instruction:null,content:null};
 const views=['overview','conversations','instructions','content','leads'];
 const toast=msg=>{const n=$('#toast');n.textContent=msg;n.classList.add('show');setTimeout(()=>n.classList.remove('show'),2600)};
 const show=(id)=>{views.forEach(v=>$('#view-'+v).classList.toggle('active',v===id));$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===id));$('#page-title').textContent=id==='instructions'?'DAVID AI':id==='content'?'Website content':id==='leads'?'Leads & enquiries':id[0].toUpperCase()+id.slice(1);$('#sidebar').classList.remove('open');};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const date=s=>s?new Date(s).toLocaleString(): '—';
 async function init(){
   try{
    const cfg=await fetch('/api/admin-config',{cache:'no-store'}).then(r=>r.json());
    if(!cfg.configured){$('#setup-view').hidden=false;$('#setup-message').textContent=cfg.error||'Supabase environment variables are missing.';$('#connection-label').textContent='Supabase not configured';return;}
    if(!window.supabase?.createClient)throw new Error('Supabase client failed to load.');
    state.client=window.supabase.createClient(cfg.url,cfg.anonKey);
    $('#connection-label').textContent='Supabase connected';
    const {data:{session}}=await state.client.auth.getSession();
    await renderAuth(session);
    state.client.auth.onAuthStateChange((_event,session)=>renderAuth(session));
   }catch(e){$('#setup-view').hidden=false;$('#setup-message').textContent=e.message||'Could not connect to Supabase.';$('#connection-label').textContent='Connection error';}
 }
 async function renderAuth(session){
   $('#login-view').hidden=!!session;$('#app-view').hidden=!session;
   if(!session)return;
   $('#admin-email').textContent=session.user.email||'Administrator';
   const {data:admin,error}=await state.client.from('admin_users').select('user_id,is_active').eq('user_id',session.user.id).maybeSingle();
   if(error||!admin?.is_active){await state.client.auth.signOut();$('#login-view').hidden=false;$('#app-view').hidden=true;$('#login-error').textContent='This account is not authorised for the admin portal.';return;}
   await refreshAll();
 }
 async function refreshAll(){
   await Promise.all([loadOverview(),loadConversations(),loadInstructions(),loadContent(),loadLeads()]);
 }
 async function count(table,query){let q=state.client.from(table).select('*',{count:'exact',head:true});if(query)q=query(q);const {count,error}=await q;if(error)throw error;return count||0;}
 async function loadOverview(){
  try{
   const [open,urgent,leads,instructions]=await Promise.all([
    count('conversations',q=>q.in('status',['open','in_progress'])),count('conversations',q=>q.eq('status','urgent')),
    count('leads',q=>q.eq('status','new')),count('ai_instructions')
   ]);
   $('#stat-open').textContent=open;$('#stat-urgent').textContent=urgent;$('#stat-leads').textContent=leads;$('#stat-instructions').textContent=instructions;$('#conversation-count').textContent=open+urgent;
   const {data:recent}=await state.client.from('conversations').select('*').order('last_message_at',{ascending:false}).limit(5);
   $('#recent-conversations').innerHTML=recent?.length?recent.map(c=>'<div class="record"><div><strong>'+esc(c.visitor_name||c.subject||'Website visitor')+'</strong><small>'+esc(c.status)+' · '+date(c.last_message_at)+'</small></div><button data-open-conversation="'+c.id+'">Open ↗</button></div>').join(''):'No conversations have been recorded yet.';
   const {data:latestLeads}=await state.client.from('leads').select('*').order('created_at',{ascending:false}).limit(5);
   $('#recent-leads').innerHTML=latestLeads?.length?latestLeads.map(l=>'<div class="record"><div><strong>'+esc(l.name||'New enquiry')+'</strong><small>'+esc(l.service||'Service not specified')+' · '+date(l.created_at)+'</small></div><span class="status">'+esc(l.status)+'</span></div>').join(''):'No enquiries yet.';
  }catch(e){toast('Dashboard data could not load: '+e.message);}
 }
 async function loadConversations(){
  const status=$('#conversation-filter').value;let q=state.client.from('conversations').select('*').order('last_message_at',{ascending:false}).limit(100);if(status!=='all')q=q.eq('status',status);
  const {data,error}=await q;if(error){$('#conversation-list').textContent=error.message;return;}
  $('#conversation-list').innerHTML=data?.length?'<table class="data-table"><thead><tr><th>VISITOR</th><th>STATUS</th><th>LAST MESSAGE</th><th></th></tr></thead><tbody>'+data.map(c=>'<tr><td><strong>'+esc(c.visitor_name||'Website visitor')+'</strong><br>'+esc(c.visitor_email||c.visitor_phone||'No contact shared')+'</td><td><span class="status '+(c.status==='urgent'?'urgent':'')+'">'+esc(c.status)+'</span></td><td>'+date(c.last_message_at)+'</td><td><button class="row-action" data-open-conversation="'+c.id+'">View →</button></td></tr>').join('')+'</tbody></table>':'<div class="empty-state">No conversations match this filter.</div>';
 }
 async function openConversation(id){
  const {data:c,error}=await state.client.from('conversations').select('*').eq('id',id).single();if(error){toast(error.message);return;}state.conversation=c;
  const {data:msgs}=await state.client.from('conversation_messages').select('*').eq('conversation_id',id).order('created_at');
  $('#transcript-title').textContent=c.visitor_name||'Website visitor';$('#transcript-messages').innerHTML=msgs?.length?msgs.map(m=>'<div class="message '+(m.role==='user'?'user':'')+'"><small>'+esc(m.role.toUpperCase())+' · '+date(m.created_at)+'</small>'+esc(m.content)+'</div>').join(''):'<p class="muted">No messages stored for this conversation yet.</p>';
  $('#transcript-panel').hidden=false;$('#transcript-panel').scrollIntoView({behavior:'smooth',block:'start'});
 }
 async function changeConversation(status){if(!state.conversation)return;const {error}=await state.client.from('conversations').update({status,updated_at:new Date().toISOString()}).eq('id',state.conversation.id);if(error)return toast(error.message);state.conversation.status=status;toast('Conversation updated.');await loadConversations();await loadOverview();}
 async function loadInstructions(){
  const {data,error}=await state.client.from('ai_instructions').select('*').order('updated_at',{ascending:false});if(error){$('#instruction-list').textContent=error.message;return;}
  $('#instruction-list').innerHTML=data?.length?data.map(i=>'<div class="record"><div><strong>'+esc(i.title)+'</strong><small>Version '+i.version+' · '+date(i.updated_at)+(i.is_active?' · ACTIVE':'')+'</small></div><button data-edit-instruction="'+i.id+'">Edit ↗</button></div>').join(''):'No instruction sets yet.';
 }
 async function saveInstruction(){
  const title=$('#instruction-title').value.trim(),content=$('#instruction-content').value.trim(),active=$('#instruction-active').checked;if(!title||!content){$('#instruction-error').textContent='Add a title and instruction content.';return;}
  $('#instruction-error').textContent='';if(active){const {error}=await state.client.from('ai_instructions').update({is_active:false}).neq('id','00000000-0000-0000-0000-000000000000');if(error)return $('#instruction-error').textContent=error.message;}
  let result;if(state.instruction){result=await state.client.from('ai_instructions').update({title,content,is_active:active,version:(state.instruction.version||1)+1,updated_by:(await state.client.auth.getUser()).data.user.id,updated_at:new Date().toISOString()}).eq('id',state.instruction.id);}else{result=await state.client.from('ai_instructions').insert({title,content,is_active:active,updated_by:(await state.client.auth.getUser()).data.user.id});}
  if(result.error){$('#instruction-error').textContent=result.error.message;return;}state.instruction=null;$('#instruction-title').value='';$('#instruction-content').value='';$('#instruction-active').checked=false;toast('Instruction set saved.');await loadInstructions();await loadOverview();
 }
 async function loadContent(){
  const {data,error}=await state.client.from('site_content').select('*').order('updated_at',{ascending:false});if(error){$('#content-list').textContent=error.message;return;}
  $('#content-list').innerHTML=data?.length?data.map(c=>'<div class="record"><div><strong>'+esc(c.label)+'</strong><small>'+esc(c.content_key)+' · '+date(c.updated_at)+'</small></div><button data-edit-content="'+c.id+'">Edit ↗</button></div>').join(''):'No editable content records yet.';
 }
 async function saveContent(){
  const label=$('#content-label').value.trim(),key=$('#content-key').value.trim(),raw=$('#content-json').value.trim();let content;try{content=JSON.parse(raw||'{}')}catch(e){$('#content-error').textContent='Content must be valid JSON.';return;}
  if(!label||!key){$('#content-error').textContent='Add a label and unique content key.';return;}
  const user=(await state.client.auth.getUser()).data.user;let q=state.content?state.client.from('site_content').update({label,content,updated_by:user.id,updated_at:new Date().toISOString()}).eq('id',state.content.id):state.client.from('site_content').insert({label,content_key:key,content,updated_by:user.id});
  const {error}=await q;if(error){$('#content-error').textContent=error.message;return;}state.content=null;$('#content-label').value='';$('#content-key').value='';$('#content-json').value='';$('#content-error').textContent='';toast('Content record saved.');await loadContent();
 }
 async function loadLeads(){
  const {data,error}=await state.client.from('leads').select('*').order('created_at',{ascending:false}).limit(200);if(error){$('#lead-list').textContent=error.message;return;}
  $('#lead-list').innerHTML=data?.length?'<table class="data-table"><thead><tr><th>NAME / CONTACT</th><th>SERVICE</th><th>STATUS</th><th>DATE</th></tr></thead><tbody>'+data.map(l=>'<tr><td><strong>'+esc(l.name||'Unknown')+'</strong><br>'+esc(l.email||l.phone||'No contact')}</td><td>'+esc(l.service||'—')+'</td><td><span class="status">'+esc(l.status)+'</span></td><td>'+date(l.created_at)+'</td></tr>').join('')+'</tbody></table>':'<div class="empty-state">No leads recorded yet.</div>';
 }
 $$('.nav-item').forEach(b=>b.addEventListener('click',()=>show(b.dataset.view)));
 $$('[data-go]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.go)));
 $('#mobile-menu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
 $('#login-form').addEventListener('submit',async e=>{e.preventDefault();const btn=$('#login-submit');btn.disabled=true;$('#login-error').textContent='';const {error}=await state.client.auth.signInWithPassword({email:$('#login-email').value.trim(),password:$('#login-password').value});btn.disabled=false;if(error)$('#login-error').textContent=error.message;});
 $('#sign-out').addEventListener('click',()=>state.client.auth.signOut());
 $('#conversation-filter').addEventListener('change',loadConversations);
 $('#conversation-list').addEventListener('click',e=>{const b=e.target.closest('[data-open-conversation]');if(b)openConversation(b.dataset.openConversation);});
 $('#recent-conversations').addEventListener('click',e=>{const b=e.target.closest('[data-open-conversation]');if(b){show('conversations');openConversation(b.dataset.openConversation);}});
 $('#close-transcript').addEventListener('click',()=>$('#transcript-panel').hidden=true);
 $('#mark-progress').addEventListener('click',()=>changeConversation('in_progress'));$('#mark-urgent').addEventListener('click',()=>changeConversation('urgent'));$('#mark-resolved').addEventListener('click',()=>changeConversation('resolved'));
 $('#new-instruction').addEventListener('click',()=>{state.instruction=null;$('#instruction-title').value='';$('#instruction-content').value='';$('#instruction-active').checked=false;});
 $('#save-instruction').addEventListener('click',saveInstruction);
 $('#instruction-list').addEventListener('click',async e=>{const b=e.target.closest('[data-edit-instruction]');if(!b)return;const {data}=await state.client.from('ai_instructions').select('*').eq('id',b.dataset.editInstruction).single();if(!data)return;state.instruction=data;$('#instruction-title').value=data.title;$('#instruction-content').value=data.content;$('#instruction-active').checked=data.is_active;$('#instruction-title').scrollIntoView({behavior:'smooth',block:'center'});});
 $('#new-content').addEventListener('click',()=>{state.content=null;$('#content-label').value='';$('#content-key').value='';$('#content-json').value='{}';$('#content-editing').textContent='New content record';});
 $('#save-content').addEventListener('click',saveContent);
 $('#content-list').addEventListener('click',async e=>{const b=e.target.closest('[data-edit-content]');if(!b)return;const {data}=await state.client.from('site_content').select('*').eq('id',b.dataset.editContent).single();if(!data)return;state.content=data;$('#content-label').value=data.label;$('#content-key').value=data.content_key;$('#content-json').value=JSON.stringify(data.content,null,2);$('#content-editing').textContent='Editing '+data.content_key;$('#content-label').scrollIntoView({behavior:'smooth',block:'center'});});
 init();
})();