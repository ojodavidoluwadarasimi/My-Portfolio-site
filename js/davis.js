/* DAVID AI v0.2 — structured portfolio knowledge and useful handoffs */
(function () {
  const launch = document.getElementById('david-ai-launch');
  const panel = document.getElementById('david-ai-panel');
  if (!launch || !panel) return;

  const messages = panel.querySelector('.david-ai-messages');
  const scrollDown = document.createElement('button');
  scrollDown.type = 'button';
  scrollDown.className = 'david-ai-scroll-down';
  scrollDown.setAttribute('aria-label', 'Scroll to latest message');
  scrollDown.title = 'Scroll to latest message';
  scrollDown.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15m-6-6 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  panel.insertBefore(scrollDown, panel.querySelector('.david-ai-quick'));
  const updateScrollDown = () => {
    const remaining = messages.scrollHeight - messages.scrollTop - messages.clientHeight;
    scrollDown.classList.toggle('is-visible', remaining > 100);
  };
  messages.addEventListener('scroll', updateScrollDown, { passive: true });
  scrollDown.addEventListener('click', () => {
    messages.scrollTo({ top: messages.scrollHeight, behavior: 'smooth' });
  });
  const input = panel.querySelector('input');
  const form = panel.querySelector('form');
  const close = panel.querySelector('.david-ai-close');
  const expand = panel.querySelector('.david-ai-expand');
  const quick = panel.querySelector('.david-ai-quick');
  const WHATSAPP = 'https://wa.me/2348168001035';
  const CHATGPT = 'https://chatgpt.com/';
  const KNOWLEDGE_URL = 'data/david-ai-knowledge.json';
  let knowledge = null;
  let history = [];
  let welcomed = false;
  let isResponding = false;
  let voiceEnabled = true;
  let recognition = null;
  let currentAudio = null;
  let audioContext = null;
  let audioUnlockPromise = null;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const voiceToggle = panel.querySelector('.david-ai-voice');
  const micButton = panel.querySelector('.david-ai-mic');
  const status = panel.querySelector('.david-ai-status');

  const clean = value => String(value || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const sleep = ms => new Promise(resolve => window.setTimeout(resolve, ms));

  function unlockAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return Promise.reject(new Error('This browser does not support audio playback.'));
    try {
      if (!audioContext || audioContext.state === 'closed') audioContext = new AudioContextClass();
      audioUnlockPromise = audioContext.resume();
      return audioUnlockPromise;
    } catch (error) {
      return Promise.reject(error);
    }
  }

  function stopVoice() {
    if (currentAudio) {
      try { currentAudio.stop(); } catch (error) {}
      currentAudio = null;
    }
    panel.classList.remove('is-speaking');
  }

  function updateVoiceButton() {
    if (!voiceToggle) return;
    voiceToggle.classList.toggle('is-muted', !voiceEnabled);
    voiceToggle.setAttribute('aria-pressed', String(voiceEnabled));
    voiceToggle.setAttribute('aria-label', voiceEnabled ? 'Mute DAVID voice' : 'Enable DAVID voice');
    voiceToggle.title = voiceEnabled ? 'Mute voice' : 'Enable voice';
  }

  async function generateSpeech(text) {
    const response = await fetch('/api/david-ai-speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.audio) throw new Error((data.error || 'Gemini voice is unavailable.') + ' [HTTP ' + response.status + ']');
    const binary = atob(data.audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  function setStatus(text) {
    if (status) status.textContent = text;
  }

  function showThinking() {
    const node = document.createElement('div');
    node.className = 'david-ai-msg bot david-ai-thinking';
    node.setAttribute('aria-label', 'DAVID is thinking');
    node.innerHTML = '<span>Thinking</span><i></i><i></i><i></i>';
    messages.appendChild(node);
    messages.scrollTop = messages.scrollHeight;
    updateScrollDown();
    return node;
  }

  function welcome() {
    if (welcomed) return;
    welcomed = true;
    const greeting = 'Hello, welcome! I’m DAVID, Ojo’s virtual assistant. I can tell you about his projects, technical skills, services, and how to work with him. What would you like to know?';
    const thinking = showThinking();
    setStatus('DAVID IS GETTING READY');
    typeMessage(greeting, { speak: true, thinkingNode: thinking }).catch(error => {
      console.error('DAVID welcome failed:', error);
      if (thinking.isConnected) thinking.remove();
      setStatus('WELCOME VOICE UNAVAILABLE · ASK A QUESTION TO RETRY');
    });
  }

  function setupVoiceInput() {
    if (!SpeechRecognition || !micButton) {
      if (micButton) micButton.hidden = true;
      return;
    }
    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    let micIsListening = false;

    const resetMic = () => {
      micIsListening = false;
      micButton.classList.remove('is-listening');
      micButton.setAttribute('aria-label', 'Speak your question');
      micButton.title = 'Speak your question';
    };

    recognition.onstart = () => {
      micIsListening = true;
      micButton.classList.add('is-listening');
      micButton.setAttribute('aria-label', 'Stop listening');
      micButton.title = 'Stop listening';
      setStatus('LISTENING · SPEAK NOW');
    };
    recognition.onend = () => {
      resetMic();
      setStatus('OJO’S PORTFOLIO ASSISTANT');
    };
    recognition.onerror = () => {
      resetMic();
      setStatus('VOICE INPUT UNAVAILABLE · TYPE INSTEAD');
    };
    recognition.onresult = event => {
      const spoken = event.results[0][0].transcript.trim();
      if (spoken) {
        input.value = spoken;
        form.requestSubmit();
      }
    };
    micButton.addEventListener('click', () => {
      if (micIsListening) {
        recognition.stop();
        resetMic();
        return;
      }
      try {
        recognition.start();
      } catch (error) {
        resetMic();
        setStatus('VOICE INPUT UNAVAILABLE · TRY AGAIN');
      }
    });
  }

  async function typeMessage(text, options = {}) {
    const speak = options.speak && voiceEnabled;
    const thinkingNode = options.thinkingNode || null;
    const node = document.createElement('div');
    node.className = 'david-ai-msg bot';
    if (!speak) {
      if (thinkingNode) thinkingNode.remove();
      messages.appendChild(node);
      for (let i = 0; i < text.length; i++) {
        node.textContent = text.slice(0, i + 1);
        messages.scrollTop = messages.scrollHeight;
        await sleep(text[i] === ',' ? 35 : 5);
      }
      renderFormattedText(node,text);
      history.push({ role: 'assistant', content: text });
      persistDavidMessage('assistant', text);
      messageTools(node, 'assistant', text);
      return;
    }

    // One complete TTS request for the full answer. Reveal the text against
    // the returned audio timeline; do not split or paraphrase the response.
    try {
      // Keep the animated thinking indicator visible until the complete voice is ready.
      const wav = await generateSpeech(text);
      if (!audioContext || audioContext.state === 'closed') await unlockAudio();
      if (audioContext.state !== 'running') await audioContext.resume();
      let audioBuffer;
      try { audioBuffer = await audioContext.decodeAudioData(wav.slice(0)); }
      catch (decodeError) { throw new Error('Browser could not decode Gemini audio: ' + decodeError.message); }
      if (!voiceEnabled) {
        renderFormattedText(node,text);
        history.push({ role: 'assistant', content: text });
        persistDavidMessage('assistant', text);
        messageTools(node, 'assistant', text);
        messages.appendChild(node);
        return;
      }

      if (thinkingNode) thinkingNode.remove();
      messages.appendChild(node);
      // Re-activate the audio output immediately before playback. Mobile browsers
      // can suspend an AudioContext while the network TTS request is pending.
      if (audioContext.state !== 'running') await audioContext.resume();
      if (audioContext.state !== 'running') throw new Error('Audio output is suspended by the browser. Tap the sound icon and try again.');
      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      currentAudio = source;
      panel.classList.add('is-speaking');
      setStatus('DAVID IS SPEAKING');
      const startedAt = audioContext.currentTime;
      const duration = Math.max(audioBuffer.duration, 0.05);
      await new Promise(resolve => {
        const timer = window.setInterval(() => {
          const progress = Math.min(1, (audioContext.currentTime - startedAt) / duration);
          const visible = Math.min(text.length, Math.floor(progress * text.length));
          node.textContent = text.slice(0, visible);
          messages.scrollTop = messages.scrollHeight;
        }, 30);
        source.onended = () => {
          window.clearInterval(timer);
          renderFormattedText(node,text);
          if (currentAudio === source) currentAudio = null;
          panel.classList.remove('is-speaking');
          resolve();
        };
        source.start(0);
      });
    } catch (error) {
      console.error('DAVID full-response speech failed:', error);
      panel.classList.remove('is-speaking');
      setStatus('VOICE ERROR · ' + String(error.message || 'Playback unavailable').slice(0, 90));
      if (thinkingNode) thinkingNode.remove();
      messages.appendChild(node);
      renderFormattedText(node,text);
    }

    history.push({ role: 'assistant', content: text });
    persistDavidMessage('assistant', text);
    if (speak && status && status.textContent.startsWith('VOICE ERROR')) return;
    setStatus('OJO’S PORTFOLIO ASSISTANT');
  }

  // All capabilities are selected automatically from the visitor's request.
  const studioMode = 'auto';
  function copyText(value){if(navigator.clipboard?.writeText)navigator.clipboard.writeText(String(value)).catch(()=>fallbackCopy(value));else fallbackCopy(value);}
  function fallbackCopy(value){const t=document.createElement('textarea');t.value=String(value);document.body.appendChild(t);t.select();try{document.execCommand('copy')}catch(e){}t.remove();}
  // Safe Markdown renderer: creates DOM nodes only; never injects model HTML.
  function renderFormattedText(node, value) {
    const raw = String(value || '');
    node.replaceChildren();
    node.dataset.rawContent = raw;
    const renderInline = (parent, source) => {
      const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_)/g;
      let cursor = 0, match;
      while ((match = pattern.exec(source))) {
        if (match.index > cursor) parent.appendChild(document.createTextNode(source.slice(cursor, match.index)));
        const token = match[0];
        const isBold = token.startsWith('**') || token.startsWith('__');
        const markerLength = isBold ? 2 : 1;
        const content = token.slice(markerLength, -markerLength);
        const element = document.createElement(isBold ? 'strong' : 'em');
        element.textContent = content;
        parent.appendChild(element);
        cursor = pattern.lastIndex;
      }
      if (cursor < source.length) parent.appendChild(document.createTextNode(source.slice(cursor)));
    };
    const lines = raw.replace(/\r\n?/g, '\n').split('\n');
    let paragraph = [], list = null, listType = '';
    const flushParagraph = () => {
      if (!paragraph.length) return;
      const p = document.createElement('p');
      renderInline(p, paragraph.join(' '));
      node.appendChild(p);
      paragraph = [];
    };
    const flushList = () => {
      if (list) node.appendChild(list);
      list = null;
      listType = '';
    };
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) { flushParagraph(); flushList(); continue; }
      const heading = line.match(/^(#{1,3})\s+(.+)$/);
      const bullet = line.match(/^[-*+]\s+(.+)$/);
      const numbered = line.match(/^\d+[.)]\s+(.+)$/);
      if (heading) {
        flushParagraph(); flushList();
        const h = document.createElement('h' + Math.min(heading[1].length + 1, 4));
        renderInline(h, heading[2]);
        node.appendChild(h);
      } else if (bullet || numbered) {
        flushParagraph();
        const type = bullet ? 'ul' : 'ol';
        if (!list || listType !== type) { flushList(); list = document.createElement(type); listType = type; }
        const li = document.createElement('li');
        renderInline(li, (bullet || numbered)[1]);
        list.appendChild(li);
      } else {
        flushList();
        paragraph.push(line);
      }
    }
    flushParagraph();
    flushList();
  }

  function messageTools(node,role,value){
    node.dataset.rawContent=String(value||'');
    const row=document.createElement('div');row.className='david-ai-message-tools';
    const make=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);row.appendChild(b);};
    make('Copy',()=>copyText(value));
    make('Edit',()=>{
      const editor=document.createElement('textarea');editor.className='david-ai-edit';editor.value=value;
      const save=document.createElement('button');save.type='button';save.textContent='Save';
      const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';
      const actions=document.createElement('div');actions.className='david-ai-message-tools';actions.append(save,cancel);
      node.replaceChildren(editor,actions);editor.focus();
      cancel.onclick=()=>{renderFormattedText(node,value);messageTools(node,role,value);};
      save.onclick=()=>{const next=editor.value.trim();if(!next||isResponding)return;
        const all=[...messages.querySelectorAll('.david-ai-msg')];
        const userNode=role==='user'?node:node.previousElementSibling;
        if(!userNode||!userNode.classList.contains('user'))return;
        const prompt=role==='user'?next:(userNode.dataset.rawContent||userNode.textContent);
        const userIndex=all.indexOf(userNode);
        history=history.slice(0,Math.max(0,userIndex));
        history.push({role:'user',content:prompt});
        let cursor=userNode.nextElementSibling;
        while(cursor){const following=cursor.nextElementSibling;if(cursor.classList.contains('david-ai-msg')||cursor.classList.contains('david-ai-artifact')||cursor.classList.contains('david-ai-actions'))cursor.remove();cursor=following;}
        renderFormattedText(userNode,prompt);messageTools(userNode,'user',prompt);
        syncDavidHistory();respondEdited(prompt);
      };
    });
    if(role==='assistant')make('Regenerate',()=>{const prev=node.previousElementSibling;if(!prev||!prev.classList.contains('user')||isResponding)return;const prompt=prev.dataset.rawContent||prev.textContent;let cursor=node;while(cursor){const following=cursor.nextElementSibling;if(cursor.classList.contains('david-ai-msg')||cursor.classList.contains('david-ai-artifact')||cursor.classList.contains('david-ai-actions'))cursor.remove();cursor=following;}history=history.slice(0,-1);syncDavidHistory();respondEdited(prompt);});
    node.appendChild(row);
  }
  function respondEdited(prompt){if(isResponding)return;const thinking=showThinking();isResponding=true;setStatus('THINKING · REGENERATING RESPONSE');
    fetch('/api/david-ai-studio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:prompt,mode:'auto',history:history.slice(0,-1)})})
    .then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');if(d.artifact)renderStudioArtifact(d.artifact);return d.answer||'Your result is ready.';})
    .then(answer=>{typeMessage(answer,{speak:true,thinkingNode:thinking});queueLearning(prompt,answer);})
    .catch(e=>{console.error('DAVID edited request failed:',e);return typeMessage('I’m sorry, I couldn’t complete that just now. Please try again in a moment.',{thinkingNode:thinking});})
    .finally(()=>{isResponding=false;setStatus('OJO’S PORTFOLIO ASSISTANT');});
  }
  function renderStudioArtifact(a){
    const card=document.createElement('section');card.className='david-ai-artifact';
    const title=document.createElement('strong');title.textContent=a.type==='tree'?'PROJECT STRUCTURE':a.type==='html'?'WEBSITE PREVIEW':'GENERATED IMAGE';card.appendChild(title);
    const action=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;card.appendChild(b);};
    const download=(blob,name)=>{const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    if(a.type==='tree'){const pre=document.createElement('pre');pre.textContent=a.text||'';card.appendChild(pre);action('Copy structure',()=>copyText(a.text||''));action('Download TXT',()=>download(new Blob([a.text||''],{type:'text/plain'}),'project-structure.txt'));action('Download JSON',()=>download(new Blob([JSON.stringify(a.data||{},null,2)],{type:'application/json'}),'project-structure.json'));}
    if(a.type==='html'){const frame=document.createElement('iframe');frame.title='Generated website prototype';frame.setAttribute('sandbox','allow-scripts');frame.srcdoc=a.html||'';card.appendChild(frame);action('Download HTML',()=>download(new Blob([a.html||''],{type:'text/html'}),'website-prototype.html'));}
    if(a.type==='image'){const img=document.createElement('img');img.alt='Generated design';img.src='data:'+(a.mimeType||'image/png')+';base64,'+a.data;card.appendChild(img);action('Download image',()=>{const link=document.createElement('a');link.href=img.src;link.download='david-design.png';link.click();});}
    messages.appendChild(card);messages.scrollTop=messages.scrollHeight;
  }
  const includesAny = (text, terms) => terms.some(term => text.includes(term));
  const safe = value => String(value || '').replace(/[<>]/g, '');

  // Supabase anonymous visitor identity and conversation persistence.
  let davidSupabase=null,davidVisitorId=null,davidConversationId=null,davidStoragePromise=null;
  async function initDavidStorage(){
    if(davidStoragePromise)return davidStoragePromise;
    davidStoragePromise=(async()=>{
      const cfg=window.DAVID_SUPABASE_CONFIG;
      if(!cfg||!window.supabase?.createClient)throw new Error('Supabase client not loaded');
      davidSupabase=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
      let session=await davidSupabase.auth.getSession();if(session.error)throw session.error;
      if(!session.data.session){const auth=await davidSupabase.auth.signInAnonymously();if(auth.error)throw auth.error;session={data:{session:auth.data.session}};}
      davidVisitorId=session.data.session?.user?.id;
      // Resume only the visitor's own last conversation. This makes the chat
      // survive refreshes without ever loading another visitor's messages.
      const savedId=localStorage.getItem('david-ai-conversation-id');
      if(savedId){
        const convo=await davidSupabase.from('david_conversations').select('id,created_at').eq('id',savedId).eq('owner_id',davidVisitorId).maybeSingle();
        if(!convo.error&&convo.data){
          const createdDay=new Date(convo.data.created_at).toLocaleDateString();
          const today=new Date().toLocaleDateString();
          if(createdDay!==today){
            // Start a clean daily chat without deleting yesterday's database history.
            localStorage.removeItem('david-ai-conversation-id');
            davidConversationId=null;
          } else {
          const prior=await davidSupabase.from('david_messages').select('role,content,created_at').eq('conversation_id',savedId).eq('owner_id',davidVisitorId).order('created_at',{ascending:true}).limit(80);
          if(!prior.error&&prior.data?.length){
            davidConversationId=savedId;
            history=prior.data.filter(m=>['user','assistant'].includes(m.role)).map(m=>({role:m.role,content:m.content}));
            welcomed=true;
            prior.data.forEach(m=>{
              const node=document.createElement('div');node.className='david-ai-msg '+(m.role==='user'?'user':'bot');
              renderFormattedText(node,m.content);messages.appendChild(node);messageTools(node,m.role,m.content);
            });
            messages.scrollTop=messages.scrollHeight;
          } else { localStorage.removeItem('david-ai-conversation-id'); }
          }
        } else { localStorage.removeItem('david-ai-conversation-id'); }
      }
      setStatus('READY');
    })().catch(err=>{console.warn('DAVID storage:',err);setStatus('CHAT HISTORY NOT READY');return null;});
    return davidStoragePromise;
  }
  async function persistDavidMessage(role,content,attachments=[]){
    await initDavidStorage();if(!davidSupabase||!davidVisitorId||!content)return;
    try{
      if(!davidConversationId){const created=await davidSupabase.from('david_conversations').insert({owner_id:davidVisitorId,title:String(content).slice(0,70)||'New conversation'}).select('id').single();if(created.error)throw created.error;davidConversationId=created.data.id;localStorage.setItem('david-ai-conversation-id',davidConversationId);}
      const saved=await davidSupabase.from('david_messages').insert({conversation_id:davidConversationId,owner_id:davidVisitorId,role,content,attachments});if(saved.error)throw saved.error;
    }catch(err){console.warn('DAVID message save:',err);}
  }

  async function syncDavidHistory(){
    await initDavidStorage();if(!davidSupabase||!davidVisitorId||!davidConversationId)return;
    const removed=await davidSupabase.from('david_messages').delete().eq('conversation_id',davidConversationId).eq('owner_id',davidVisitorId);
    if(removed.error){console.warn('DAVID history sync delete failed:',removed.error);return;}
    const rows=history.filter(x=>['user','assistant'].includes(x.role)&&typeof x.content==='string').map(x=>({conversation_id:davidConversationId,owner_id:davidVisitorId,role:x.role,content:x.content}));
    if(rows.length){const saved=await davidSupabase.from('david_messages').insert(rows);if(saved.error)console.warn('DAVID history sync insert failed:',saved.error);}
  }

  // Screenshot-matched + menu with native Camera, Photos and Files pickers.
  const attachButton=document.createElement('button');attachButton.type='button';attachButton.className='david-ai-attach';attachButton.textContent='+';attachButton.setAttribute('aria-label','Attach files');
  const attachMenu=document.createElement('div');attachMenu.className='david-ai-attachment-menu';attachMenu.setAttribute('role','menu');
  const pendingFiles=[];const pendingBar=document.createElement('div');pendingBar.className='david-ai-pending-files';
  const pickers={
    camera:Object.assign(document.createElement('input'),{type:'file',accept:'image/*',capture:'environment'}),
    photos:Object.assign(document.createElement('input'),{type:'file',accept:'image/*',multiple:true}),
    files:Object.assign(document.createElement('input'),{type:'file',multiple:true})
  };
  Object.values(pickers).forEach(p=>{p.hidden=true;form.appendChild(p);});
  [['camera','◎','Camera'],['photos','▧','Photos'],['files','♧','Files'],['plugins','◉','Plugins']].forEach(([key,icon,label])=>{
    const item=document.createElement('button');item.type='button';item.setAttribute('role','menuitem');item.innerHTML='<span class="attach-icon">'+icon+'</span><span>'+label+'</span>';
    item.addEventListener('click',()=>{attachMenu.classList.remove('is-open');if(pickers[key])pickers[key].click();else setStatus('PLUGINS NOT CONNECTED YET');});attachMenu.appendChild(item);
  });
  function renderPendingFiles(){pendingBar.replaceChildren();pendingBar.classList.toggle('has-files',pendingFiles.length>0);pendingFiles.forEach((file,index)=>{const chip=document.createElement('div');chip.className='david-ai-file-chip';if(file.type&&file.type.startsWith('image/')){const preview=document.createElement('img');preview.className='david-ai-file-preview';preview.alt=file.name;preview.src=URL.createObjectURL(file);chip.appendChild(preview);}const label=document.createElement('span');label.textContent=file.name;const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove '+file.name);remove.onclick=()=>{pendingFiles.splice(index,1);renderPendingFiles();};chip.append(label,remove);pendingBar.appendChild(chip);});}
  Object.values(pickers).forEach(p=>p.addEventListener('change',()=>{Array.from(p.files||[]).forEach(file=>{if(!pendingFiles.some(f=>f.name===file.name&&f.size===file.size))pendingFiles.push(file);});renderPendingFiles();p.value='';}));
  attachButton.addEventListener('click',()=>attachMenu.classList.toggle('is-open'));
  document.addEventListener('click',event=>{if(!attachMenu.contains(event.target)&&event.target!==attachButton)attachMenu.classList.remove('is-open');});
  form.insertBefore(attachButton,micButton);form.insertBefore(attachMenu,form.firstChild);form.insertBefore(pendingBar,form.firstChild);
  function addMessage(text, who) {
    const node = document.createElement('div');
    node.className = 'david-ai-msg ' + who;
    renderFormattedText(node,text);
    messages.appendChild(node);
    messageTools(node, who === 'user' ? 'user' : 'assistant', text);
    messages.scrollTop = messages.scrollHeight;
    history.push({ role: who === 'user' ? 'user' : 'assistant', content: text });
    persistDavidMessage(who === 'user' ? 'user' : 'assistant', text);
  }

  function addActions(actions) {
    if (!actions.length) return;
    const row = document.createElement('div');
    row.className = 'david-ai-actions';
    actions.forEach(action => {
      if(action.kind==='lead'){
        const button=document.createElement('button');button.type='button';button.className='david-ai-action';button.textContent=action.label;
        button.addEventListener('click',showLeadCapture);row.appendChild(button);return;
      }
      const link = document.createElement('a');
      link.className = 'david-ai-action';
      link.href = action.url;
      link.textContent = action.label;
      if(!action.internal){link.target = '_blank';link.rel = 'noopener noreferrer';}
      row.appendChild(link);
    });
    messages.appendChild(row);
    messages.scrollTop = messages.scrollHeight;
    updateScrollDown();
  }

  function handoffUrl(){
    const summary=history.slice(-8).map(m=>(m.role==='user'?'Visitor: ':'DAVID: ')+m.content).join('\n').slice(0,2200);
    return WHATSAPP+'?text='+encodeURIComponent('Hello Ojo, I spoke with DAVID AI on your portfolio. Here is a short summary of what I need:\n\n'+summary+'\n\nPlease let me know the next step.');
  }

  function showLeadCapture(){
    const card=document.createElement('section');card.className='david-ai-lead-card';
    const heading=document.createElement('h3');heading.textContent='Leave Ojo a message';
    const note=document.createElement('p');note.textContent='Add your details and a short note. Choose how you would like to send it.';
    const name=document.createElement('input');name.type='text';name.placeholder='Your name';name.autocomplete='name';name.maxLength=100;name.required=true;
    const contact=document.createElement('input');contact.type='text';contact.placeholder='WhatsApp number or email';contact.autocomplete='email';contact.maxLength=160;contact.required=true;
    const details=document.createElement('textarea');details.placeholder='What would you like Ojo to help with?';details.rows=4;details.maxLength=1200;
    const actions=document.createElement('div');actions.className='david-ai-lead-actions';
    const whatsapp=document.createElement('button');whatsapp.type='button';whatsapp.className='david-ai-lead-primary';whatsapp.textContent='Send via WhatsApp';
    const email=document.createElement('button');email.type='button';email.className='david-ai-lead-secondary';email.textContent='Send via Email';
    const error=document.createElement('small');error.className='david-ai-lead-error';error.setAttribute('role','alert');error.setAttribute('aria-live','polite');
    [name,contact,details].forEach(el=>{el.className='david-ai-lead-field';card.appendChild(el);});
    actions.append(whatsapp,email);card.append(heading,note);
    // Keep the visual order from the reference: heading, explanation, fields, actions.
    card.insertBefore(heading,card.firstChild);card.insertBefore(note,heading.nextSibling);
    card.append(actions,error);
    function getLead(){
      const visitorName=name.value.trim(),visitorContact=contact.value.trim(),request=details.value.trim();
      if(!visitorName||!visitorContact){error.textContent='Please add your name and a contact detail.';return null;}
      error.textContent='';
      return {visitorName,visitorContact,request:request||'I would like to discuss a project.'};
    }
    function leadMessage(lead){
      return 'Hello Ojo, I would like to discuss a project.\n\nName: '+lead.visitorName+'\nContact: '+lead.visitorContact+'\nRequest: '+lead.request;
    }
    whatsapp.addEventListener('click',()=>{
      const lead=getLead();if(!lead)return;
      const url=WHATSAPP+'?text='+encodeURIComponent(leadMessage(lead));
      window.open(url,'_blank','noopener,noreferrer');
      whatsapp.textContent='WhatsApp opened';
    });
    email.addEventListener('click',()=>{
      const lead=getLead();if(!lead)return;
      const subject='New project enquiry from '+lead.visitorName;
      const body=leadMessage(lead);
      window.location.href='mailto:ojodavidoluwadarasimi100@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
    });
    messages.appendChild(card);messages.scrollTop=messages.scrollHeight;updateScrollDown();name.focus();
  }

  function recommendPlan(question){
    const q=clean(question);
    const shop=/\b(shop|store|sell|selling|products|product catalogue|cart|checkout|online orders|inventory|ecommerce|e commerce)\b/.test(q);
    const school=/\b(school|academy|education|educational|students|student|courses|course|admission|learning|cbt|exam|examination|training|tutor)\b/.test(q);
    const portfolio=/\b(portfolio|personal brand|resume|cv|consultant|freelancer|professional profile|showcase|artist|photographer)\b/.test(q);
    if([shop,school,portfolio].filter(Boolean).length!==1)return null;
    if(shop)return {key:'ecommerce',label:'E-commerce Website',price:'from $1,600',reason:'You need product listings, a shopping cart, checkout and order handling.'};
    if(school)return {key:'educational',label:'Educational Website',price:'from $1,200',reason:'Your project needs programme or course information, enquiries and education-focused pages.'};
    return {key:'portfolio',label:'Portfolio Website',price:'from $700',reason:'A portfolio is suited to presenting your work, services and contact information.'};
  }
  function linkActions(question) {
    const encoded = encodeURIComponent('I am visiting Ojo David Oluwadarasimi portfolio. Help me research this question with current information, and clearly separate verified facts from assumptions: ' + question);
    const waText = encodeURIComponent('Hello Ojo, I was speaking with DAVID AI on your portfolio. I would like to ask you about: ' + question);
    return [
      { label: 'Continue with ChatGPT', url: CHATGPT + '?q=' + encoded },
      { label: 'Ask Ojo on WhatsApp', url: WHATSAPP + '?text=' + waText }
    ];
  }

  function projectReply(project) {
    return project.name + ' is ' + project.description + ' The main technologies used are ' + project.stack.join(', ') + '. You can explore the live project and its source code below.';
  }

  function answerQuestion(raw) {
    const q = clean(raw);
    const k = knowledge;
    if (!k) return { text: 'I am having trouble loading Ojo’s portfolio information at the moment. You can still reach him directly on WhatsApp.', actions: linkActions(raw) };

    if (/^(hi|hello|hey|heyy|yoo|yo|sup|what s up|whats up|good morning|good afternoon|good evening)$/.test(q)) {
      const greetings = {
        yoo: 'Yooo. How are you doing? Welcome in. What can I help you find out about Ojo?',
        yo: 'Yo. Good to have you here. What would you like to know?',
        sup: 'Not much, just here to help you explore Ojo’s work. What’s up with you?',
        'what s up': 'All good over here. What brings you by? Curious about a project, or just looking around?',
        'whats up': 'All good over here. What brings you by? Curious about a project, or just looking around?',
        'good morning': 'Good morning. Welcome to Ojo’s portfolio. What can I help you with today?',
        'good afternoon': 'Good afternoon. Welcome in. What would you like to know about Ojo?',
        'good evening': 'Good evening. Glad you stopped by. What can I help you find?',
        heyy: 'Heyyy. Welcome in. What are you curious about?',
        hey: 'Hey. Welcome in. What would you like to know?',
        hi: 'Hey. Welcome to Ojo’s portfolio. What can I help you with?',
        hello: 'Hello. Welcome in. Are you here to explore the projects or looking to build something?'
      };
      return { text: greetings[q] || greetings.hello, actions: [] };
    }
    if (/^(how are you|how r you|hru|how are things)$/.test(q)) {
      return { text: 'I’m doing well, thanks for asking. How about you? And while you’re here, feel free to ask me anything about Ojo or his work.', actions: [] };
    }
    if (/^(thanks|thank you|thx|appreciate it)$/.test(q)) {
      return { text: 'You’re welcome. That’s what I’m here for. Anything else you’d like to know?', actions: [] };
    }
    if (/^(bye|goodbye|see you|later)$/.test(q)) {
      return { text: 'Take care. Thanks for stopping by. You know where to find me if another question comes up.', actions: [] };
    }
    if (includesAny(q, ['who are you', 'what are you', 'your name'])) {
      return { text: 'I am DAVID AI, Ojo’s portfolio assistant. I can walk you through his work, explain the projects, help you understand the services and point you to the right place if you want to work with him.', actions: [] };
    }
    if (includesAny(q, ['who is ojo', 'about ojo', 'tell me about ojo', 'background', 'about him', 'who is david'])) {
      return { text: k.owner.name + ' is ' + k.owner.summary + ' His professional direction is ' + k.owner.positioning, actions: [{ label: 'View portfolio', url: 'https://ojodavidoluwadarasimi.vercel.app/#about' }] };
    }
    const project = k.projects.find(p => p.topics.some(term => q.includes(clean(term))) || q.includes(clean(p.name)));
    if (project) return { text: projectReply(project), actions: [{ label: 'View live project', url: project.live }, { label: 'View source code', url: project.github }] };
    if (includesAny(q, ['project', 'projects', 'portfolio work', 'what has he built', 'show me his work'])) {
      return { text: 'The two featured projects are ' + k.projects.map(p => p.name).join(' and ') + '. One is an examination practice platform and the other is a footwear online store. I can take you through either one.', actions: k.projects.map(p => ({ label: p.name, url: p.live })) };
    }
    if (includesAny(q, ['service', 'services', 'what can he build', 'what does he offer', 'hire', 'work with ojo', 'website for my business'])) {
      return { text: 'Ojo works across a few kinds of web products. ' + k.services.map(s => s.name + ': ' + s.details).join(' ') + ' Tell me what you have in mind and I can point you toward the best next step.', actions: [{ label: 'Start a project brief', url: k.contact.projectBrief }, { label: 'Discuss on WhatsApp', url: k.contact.whatsapp }] };
    }
    if (includesAny(q, ['price', 'pricing', 'cost', 'how much', 'budget', 'rate'])) {
      return { text: 'The current starting prices are ' + k.pricing.plans.map(p => p.name + ' at $' + p.startingAt.toLocaleString('en-US')).join(', ') + '. Delivery is usually ' + k.pricing.typicalDelivery.toLowerCase() + '. ' + k.pricing.note, actions: [{ label: 'View pricing', url: 'https://ojodavidoluwadarasimi.vercel.app/#pricing' }, { label: 'Get a project quote', url: k.contact.projectBrief }] };
    }
    if (includesAny(q, ['technology', 'tech stack', 'programming language', 'tools', 'what does he use', 'skills', 'know how to code'])) {
      return { text: 'The technologies shown across Ojo’s projects include HTML5, CSS3, JavaScript, Python, FastAPI, Supabase, PostgreSQL, Paystack and Vercel. He is also actively developing his foundations in systems programming, algorithms, mathematics and high performance computing. I would rather be precise than claim expertise the portfolio does not establish.', actions: [{ label: 'Explore technologies', url: 'https://ojodavidoluwadarasimi.vercel.app/#technologies' }] };
    }
    if (includesAny(q, ['interest', 'quant', 'system engineer', 'artificial intelligence', 'ai engineer', 'hft', 'high frequency', 'distributed systems', 'low latency'])) {
      return { text: 'Ojo is working toward deeper capability in artificial intelligence, systems engineering and quantitative development. He is particularly interested in algorithms, operating systems, networking, distributed systems, concurrency, C++, mathematics and high performance computing. These are active learning directions, not claims of completed specialisation.', actions: [{ label: 'Read his engineering interests', url: 'https://ojodavidoluwadarasimi.vercel.app/#interests' }] };
    }
    if (includesAny(q, ['contact', 'email', 'whatsapp', 'reach him', 'talk to ojo', 'speak to ojo'])) {
      return { text: 'The quickest way to reach Ojo is WhatsApp. You can also use LinkedIn or email. If you are asking about a project, send a short brief so he has the details before replying.', actions: [{ label: 'WhatsApp Ojo', url: k.contact.whatsapp }, { label: 'LinkedIn', url: k.contact.linkedin }, { label: 'Email Ojo', url: 'mailto:' + k.contact.email }] };
    }
    if (includesAny(q, ['university', 'school', 'education', 'degree', 'qualification', 'experience', 'client', 'company', 'job'])) {
      return { text: 'I do not have enough verified information in Ojo’s public portfolio to answer that accurately. I would rather not make something up. You can ask him directly, or continue the question with ChatGPT for broader context.', actions: linkActions(raw) };
    }
    if (includesAny(q, ['search the web', 'search google', 'look this up', 'find current information', 'latest news', 'latest information'])) {
      return { text: 'I’ll look that up and bring back a few useful sources.', actions: [], search: true };
    }
    return {
      text: 'That goes beyond the information I have in Ojo’s portfolio knowledge. Let me check the web for useful sources.',
      actions: [],
      search: true
    };
  }

  async function loadKnowledge() {
    try {
      const response = await fetch(KNOWLEDGE_URL, { cache: 'no-cache' });
      if (!response.ok) throw new Error('Knowledge file unavailable');
      knowledge = await response.json();
    } catch (error) {
      knowledge = null;
    }
  }

  async function uploadPendingFiles(){
    if(!pendingFiles.length)return [];
    await initDavidStorage();
    if(!davidSupabase||!davidVisitorId)throw new Error('Secure file storage is not ready. Refresh and try again.');
    const uploaded=[];
    for(const file of pendingFiles){
      if(file.size>50*1024*1024)throw new Error(file.name+' is larger than the 50 MB file limit.');
      const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-100)||'attachment';
      const path=davidVisitorId+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,9)+'-'+safeName;
      const result=await davidSupabase.storage.from('david-attachments').upload(path,file,{contentType:file.type||'application/octet-stream',upsert:false});
      if(result.error)throw new Error('Could not upload '+file.name+': '+result.error.message);
      const signed=await davidSupabase.storage.from('david-attachments').createSignedUrl(path,3600);
      if(signed.error)throw new Error('Could not prepare '+file.name+' for DAVID: '+signed.error.message);
      uploaded.push({name:file.name,mimeType:file.type||'application/octet-stream',path,signedUrl:signed.data.signedUrl,size:file.size});
    }
    pendingFiles.splice(0,pendingFiles.length);renderPendingFiles();return uploaded;
  }

  function queueLearning(question,answer){if(!question||!answer)return;initDavidStorage().then(async()=>{if(!davidSupabase)return;const session=await davidSupabase.auth.getSession();const token=session.data.session?.access_token;if(!token)return;return fetch('/api/david-learn',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({message:question,answer,conversationId:davidConversationId||null})});}).catch(error=>console.warn('DAVID learning queue:',error));}

  async function respond(raw) {
    const question=safe(raw).trim();
    if((!question&&!pendingFiles.length)||isResponding)return;
    isResponding=true;
    const filesToSend=pendingFiles.slice();
    const displayQuestion=question||'Please review the attached file(s).';
    const userNode=document.createElement('div');userNode.className='david-ai-msg user';
    renderFormattedText(userNode,displayQuestion+(filesToSend.length?'\n\n📎 '+filesToSend.map(f=>f.name).join(', '):''));
    messages.appendChild(userNode);messageTools(userNode,'user',displayQuestion);messages.scrollTop=messages.scrollHeight;
    history.push({role:'user',content:displayQuestion});
    const thinking=showThinking();setStatus(filesToSend.length?'UPLOADING FILES · PREPARING DAVID':'THINKING · PREPARING A RESPONSE');
    try{
      const attachments=await uploadPendingFiles();
      if(attachments.length){
        const names=attachments.map(f=>f.name);
        renderFormattedText(userNode,displayQuestion+'\n\n📎 '+names.join(', '));messageTools(userNode,'user',displayQuestion);
        await persistDavidMessage('user',displayQuestion,attachments.map(({name,mimeType,path,size})=>({name,mimeType,path,size})));
      }else await persistDavidMessage('user',displayQuestion);
      // Answer simple greetings immediately so they never depend on an API round-trip.
      const isSimpleGreeting = !attachments.length && /^(hi|hello|hey|hiya|yo|good morning|good afternoon|good evening|how are you|what's up|whats up)[!.?,\s]*$/i.test(question);
      if (isSimpleGreeting) {
        const greetingAnswer = 'Hello! I’m here. What would you like to work on today?';
        await typeMessage(greetingAnswer,{speak:false,thinkingNode:thinking});
        return;
      }
      const finderIntent=/\b(show|find|see|view|example|examples|similar|matching)\b[\s\S]{0,80}\b(project|projects|work|website|store|school|shop|education|ecommerce)\b/i.test(question)
        || /\b(project|projects|example|examples)\b/i.test(question);
      if(finderIntent){
        const q=clean(question);
        const match=knowledge?.projects?.find(p=>p.topics.some(t=>q.includes(clean(t)))||q.includes(clean(p.name))
          ||(p.name==='ScoreWise CBT Portal'&&/school|education|student|exam|cbt|course|learning/.test(q))
          ||(p.name==='Kicks & Cuffs'&&/shop|store|ecommerce|e commerce|product|cart|inventory/.test(q)));
        if(match){
          await typeMessage('A relevant example is **'+match.name+'**. '+match.description+'\n\nThe project uses '+match.stack.join(', ')+'.',{speak:false,thinkingNode:thinking});
          addActions([{label:'Open live project',url:match.live},{label:'View source code',url:match.github}]);return;
        }
      }
      const planRecommendation=recommendPlan(question);
      if(planRecommendation){
        const answer='Based on what you described, I recommend the **'+planRecommendation.label+'** ('+planRecommendation.price+'). '+planRecommendation.reason+'\n\nThis is a starting price. The final scope and any additional features can be agreed before payment.';
        await typeMessage(answer,{speak:false,thinkingNode:thinking});
        addActions([{label:'View plan and payment',url:'checkout.html?plan='+planRecommendation.key,internal:true},{label:'Tell Ojo about the project',url:'start.html?plan='+planRecommendation.key,internal:true},{label:'Leave a message',kind:'lead'}]);
        return;
      }
      if(/\b(leave (a )?message|send (ojo )?a message|hire (ojo|him)|contact (ojo|him)|talk to ojo directly|speak to ojo directly)\b/i.test(question)){
        await typeMessage('I can pass your details and a summary of this conversation to Ojo. Fill in the short contact card below and continue to WhatsApp.',{speak:false,thinkingNode:thinking});
        showLeadCapture();return;
      }
      // Route normal conversation through DAVID Chat. Studio is reserved
      // for attachments, image generation, project structures and prototypes.
      const wantsImage = /\b(generate|create|design|draw|make|edit|transform|modify|redesign)\b[\s\S]{0,120}\b(image|picture|illustration|poster|logo|artwork|visual|graphic|banner|thumbnail)\b/i.test(question)
        || /\b(image|picture|illustration|poster|logo|artwork|visual|graphic|banner|thumbnail)\b[\s\S]{0,120}\b(generate|create|design|draw|make)\b/i.test(question);
      const wantsBuild = /\b(build|create|design|scaffold|generate)\b[\s\S]{0,120}\b(website|web app|landing page|prototype|project structure|folder structure|architecture)\b/i.test(question)
        || /\b(folder structure|project structure|directory tree|software architecture|website prototype)\b/i.test(question);
      const useStudio = attachments.length > 0 || wantsImage || wantsBuild;
      let data;
      if (useStudio) {
        const response = await fetch('/api/david-ai-studio', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({
            message: question || 'Analyse the attached file(s) and help me with them.',
            mode: 'auto', history: history.slice(0,-1),
            attachments: attachments.map(({name,mimeType,signedUrl})=>({name,mimeType,signedUrl}))
          })
        });
        data = await response.json().catch(()=>({}));
        if (!response.ok) throw new Error(data.error || 'DAVID could not complete this request.');
        if (data.artifact) renderStudioArtifact(data.artifact);
      } else {
        if (!window.DAVIDAIEngine || typeof window.DAVIDAIEngine.reply !== 'function') {
          throw new Error('DAVID chat is temporarily unavailable. Please refresh and try again.');
        }
        data = await window.DAVIDAIEngine.reply(question, history.slice(0,-1));
      }
      const finalAnswer = data.answer || 'I’m here. What would you like to work on?';
      await typeMessage(finalAnswer,{speak:true,thinkingNode:thinking});
      queueLearning(question,finalAnswer);
      if(Array.isArray(data.sources)&&data.sources.length)addActions(data.sources.map(item=>({label:String(item.title||'Open source').slice(0,42),url:item.url})));
      addActions([{label:'Talk to Ojo directly',url:handoffUrl()},{label:'Leave a message',kind:'lead'}]);
      return;
    }catch(error){
      console.error('DAVID request failed (private browser diagnostics):',error);await typeMessage('I’m sorry, I couldn’t complete that just now. Please try again in a moment.',{thinkingNode:thinking});
    }finally{
      if(thinking.isConnected)thinking.remove();isResponding=false;setStatus('OJO’S PORTFOLIO ASSISTANT');
    }
  }

  function open() {
    // Create/resume audio synchronously from the launch-button gesture so
    // mobile autoplay policies permit the later Gemini voice playback.
    unlockAudio().catch(error => console.warn('Audio unlock deferred:', error));
    panel.classList.add('is-open');
    launch.setAttribute('aria-expanded', 'true');
    stopVoice();
    welcome();
    window.setTimeout(() => input.focus(), 220);
  }
  function shut() {
    panel.classList.remove('is-open');
    panel.classList.remove('is-fullscreen');
    document.documentElement.classList.remove('david-ai-fullscreen-open');
    if (expand) { expand.setAttribute('aria-pressed', 'false'); expand.setAttribute('aria-label', 'Open full-screen chat'); }
    stopVoice();
    panel.classList.remove('is-speaking');
    if (recognition) recognition.stop();
    launch.setAttribute('aria-expanded', 'false');
    launch.focus();
  }

  launch.addEventListener('click', () => panel.classList.contains('is-open') ? shut() : open());
  close.addEventListener('click', shut);
  if (voiceToggle) {
    updateVoiceButton();
    voiceToggle.addEventListener('click', () => {
      voiceEnabled = !voiceEnabled;
      updateVoiceButton();
      if (!voiceEnabled) stopVoice();
      if (voiceEnabled) setStatus('GEMINI VOICE ENABLED');
    });
  }
  if (expand) {
    expand.addEventListener('click', () => {
      const active = panel.classList.toggle('is-fullscreen');
      document.documentElement.classList.toggle('david-ai-fullscreen-open', active);
      expand.setAttribute('aria-pressed', String(active));
      expand.setAttribute('aria-label', active ? 'Exit full-screen chat' : 'Open full-screen chat');
      expand.title = active ? 'Exit full-screen' : 'Open full-screen';
    });
  }
  setupVoiceInput();
  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    if ((!value.trim() && !pendingFiles.length) || isResponding) return;
    
    input.value = '';
    unlockAudio().catch(error => console.warn('Audio unlock deferred:', error));
    respond(value);
  });
  quick.addEventListener('click', event => {
    const button = event.target.closest('button[data-question]');
    if (button && !isResponding) respond(button.dataset.question);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.classList.contains('is-fullscreen')) {
      panel.classList.remove('is-fullscreen');
      document.documentElement.classList.remove('david-ai-fullscreen-open');
      if (expand) { expand.setAttribute('aria-pressed', 'false'); expand.setAttribute('aria-label', 'Open full-screen chat'); }
      return;
    }
    if (event.key === 'Escape' && panel.classList.contains('is-open')) shut();
  });

  loadKnowledge();
  initDavidStorage();
})();