/* DAVID AI v0.2 — structured portfolio knowledge and useful handoffs */
(function () {
  const launch = document.getElementById('david-ai-launch');
  const panel = document.getElementById('david-ai-panel');
  if (!launch || !panel) return;

  const messages = panel.querySelector('.david-ai-messages');
  const input = panel.querySelector('input');
  const form = panel.querySelector('form');
  const close = panel.querySelector('.david-ai-close');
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
  const Speech = window.speechSynthesis;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const voiceToggle = panel.querySelector('.david-ai-voice');
  const micButton = panel.querySelector('.david-ai-mic');
  const status = panel.querySelector('.david-ai-status');

  const clean = value => String(value || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const sleep = ms => new Promise(resolve => window.setTimeout(resolve, ms));

  function chooseVoice() {
    if (!Speech) return null;
    const voices = Speech.getVoices();
    return voices.find(v => /^en(-|_)/i.test(v.lang) && /david|daniel|guy|aaron|james| male/i.test(v.name))
      || voices.find(v => /^en(-|_)/i.test(v.lang) && /google uk english male|microsoft.*(david|mark|guy)/i.test(v.name))
      || voices.find(v => /^en(-|_)/i.test(v.lang))
      || null;
  }

  function speak(text) {
    if (!voiceEnabled || !Speech || !text) return;
    Speech.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.96;
    utterance.pitch = 0.82;
    const voice = chooseVoice();
    if (voice) utterance.voice = voice;
    utterance.onstart = () => {
      panel.classList.add('is-speaking');
      setStatus('DAVID IS SPEAKING');
    };
    utterance.onend = utterance.onerror = () => {
      panel.classList.remove('is-speaking');
      if (panel.classList.contains('is-open')) setStatus('OJO’S PORTFOLIO ASSISTANT');
    };
    Speech.speak(utterance);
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
    return node;
  }

  function welcome() {
    if (welcomed) return;
    welcomed = true;
    const greeting = 'Hello, welcome! I’m DAVID, Ojo’s virtual assistant. I can tell you about his projects, technical skills, services, and how to work with him. What would you like to know?';
    typeMessage(greeting, { speak: true });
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
    recognition.onstart = () => {
      micButton.classList.add('is-listening');
      micButton.setAttribute('aria-label', 'Listening');
      setStatus('LISTENING · SPEAK NOW');
    };
    recognition.onend = () => {
      micButton.classList.remove('is-listening');
      micButton.setAttribute('aria-label', 'Speak your question');
      setStatus('OJO’S PORTFOLIO ASSISTANT');
    };
    recognition.onerror = () => setStatus('VOICE INPUT UNAVAILABLE · TYPE INSTEAD');
    recognition.onresult = event => {
      const spoken = event.results[0][0].transcript;
      input.value = spoken;
      form.requestSubmit();
    };
    micButton.addEventListener('click', () => {
      try { recognition.start(); } catch (error) { recognition.stop(); }
    });
  }

  async function typeMessage(text, options = {}) {
    const node = document.createElement('div');
    node.className = 'david-ai-msg bot';
    messages.appendChild(node);
    const cursor = document.createElement('span');
    cursor.className = 'david-ai-cursor';
    node.appendChild(cursor);

    const parts = text.match(/[^.!?]+[.!?]+[”’"')\]]*|[^.!?]+$/g) || [text];
    let output = '';
    for (const part of parts) {
      if (options.speak && voiceEnabled && Speech && typeof SpeechSynthesisUtterance !== 'undefined') {
        await new Promise(resolve => {
          const utterance = new SpeechSynthesisUtterance(part);
          utterance.lang = 'en-US';
          utterance.rate = 0.96;
          utterance.pitch = 0.88;
          const voice = chooseVoice();
          if (voice) utterance.voice = voice;
          let revealed = 0;
          let fallbackTimer = null;
          const revealTo = target => {
            const limit = Math.max(revealed, Math.min(part.length, target));
            while (revealed < limit) {
              output += part[revealed++];
              node.textContent = output;
              node.appendChild(cursor);
            }
            messages.scrollTop = messages.scrollHeight;
          };
          const clearFallback = () => {
            if (fallbackTimer !== null) {
              window.clearInterval(fallbackTimer);
              fallbackTimer = null;
            }
          };
          utterance.onstart = () => {
            panel.classList.add('is-speaking');
            setStatus('DAVID IS SPEAKING');
            // Some mobile speech engines omit boundary events. Reveal by word as a fallback.
            fallbackTimer = window.setInterval(() => {
              if (revealed >= part.length) return clearFallback();
              const next = part.indexOf(' ', revealed);
              revealTo(next < 0 ? part.length : next + 1);
            }, 145);
          };
          utterance.onboundary = event => {
            if (typeof event.charIndex === 'number') {
              clearFallback();
              const nextSpace = part.indexOf(' ', event.charIndex);
              revealTo(nextSpace < 0 ? part.length : nextSpace + 1);
            }
          };
          utterance.onend = () => {
            clearFallback();
            revealTo(part.length);
            panel.classList.remove('is-speaking');
            resolve();
          };
          utterance.onerror = () => {
            clearFallback();
            revealTo(part.length);
            panel.classList.remove('is-speaking');
            resolve();
          };
          Speech.speak(utterance);
        });
      } else {
        for (let i = 0; i < part.length; i++) {
          output += part[i];
          node.textContent = output;
          node.appendChild(cursor);
          messages.scrollTop = messages.scrollHeight;
          await sleep(part[i] === ',' ? 65 : 12);
        }
      }
    }
    cursor.remove();
    history.push({ role: 'assistant', content: text });
    setStatus('OJO’S PORTFOLIO ASSISTANT');
  }
  const includesAny = (text, terms) => terms.some(term => text.includes(term));
  const safe = value => String(value || '').replace(/[<>]/g, '');

  function addMessage(text, who) {
    const node = document.createElement('div');
    node.className = 'david-ai-msg ' + who;
    node.textContent = text;
    messages.appendChild(node);
    messages.scrollTop = messages.scrollHeight;
    history.push({ role: who === 'user' ? 'user' : 'assistant', content: text });
  }

  function addActions(actions) {
    if (!actions.length) return;
    const row = document.createElement('div');
    row.className = 'david-ai-actions';
    actions.forEach(action => {
      const link = document.createElement('a');
      link.className = 'david-ai-action';
      link.href = action.url;
      link.textContent = action.label;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      row.appendChild(link);
    });
    messages.appendChild(row);
    messages.scrollTop = messages.scrollHeight;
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

  async function respond(raw) {
    const question = safe(raw).trim();
    if (!question) return;
    if (isResponding) return;
    isResponding = true;
    addMessage(question, 'user');
    const thinking = showThinking();
    setStatus('THINKING · PREPARING A RESPONSE');

    try {
    if (window.DAVIDAIEngine && typeof window.DAVIDAIEngine.reply === 'function') {
      try {
        const data = await window.DAVIDAIEngine.reply(question, history.slice(0, -1));
        thinking.remove();
        const answer = data.answer || 'I could not form a useful answer. Please try asking another way.';
        await typeMessage(answer, { speak: true });
        setStatus('OJO’S PORTFOLIO ASSISTANT');
        if (Array.isArray(data.sources) && data.sources.length) {
          addActions(data.sources.map(item => ({ label: String(item.title || 'Open source').slice(0, 42), url: item.url })));
        }
        return;
      } catch (error) {
        console.error('DAVID AI request failed:', error);
      }
    }

    thinking.remove();
    const fallback = answerQuestion(question);
    if (fallback.search) {
      const message = 'My reasoning service is temporarily unavailable, and I cannot verify that answer right now. Please try again shortly.';
      await typeMessage(message, { speak: true });
      addActions(linkActions(question));
      return;
    }
    const message = fallback.text + ' (My advanced response service is temporarily unavailable.)';
    await typeMessage(message, { speak: true });
    addActions(fallback.actions);
    } finally {
      isResponding = false;
      setStatus('OJO’S PORTFOLIO ASSISTANT');
    }
  }

  function open() {
    panel.classList.add('is-open');
    launch.setAttribute('aria-expanded', 'true');
    if (Speech) Speech.cancel();
    welcome();
    window.setTimeout(() => input.focus(), 220);
  }
  function shut() {
    panel.classList.remove('is-open');
    if (Speech) Speech.cancel();
    panel.classList.remove('is-speaking');
    if (recognition) recognition.stop();
    launch.setAttribute('aria-expanded', 'false');
    launch.focus();
  }

  launch.addEventListener('click', () => panel.classList.contains('is-open') ? shut() : open());
  close.addEventListener('click', shut);
  if (voiceToggle) {
    voiceToggle.addEventListener('click', () => {
      voiceEnabled = !voiceEnabled;
      voiceToggle.classList.toggle('is-muted', !voiceEnabled);
      voiceToggle.setAttribute('aria-pressed', String(voiceEnabled));
      voiceToggle.setAttribute('aria-label', voiceEnabled ? 'Mute DAVID voice' : 'Enable DAVID voice');
      if (!voiceEnabled && Speech) Speech.cancel();
      if (voiceEnabled) setStatus('VOICE RESPONSES ENABLED');
    });
  }
  setupVoiceInput();
  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    if (!value.trim() || isResponding) return;
    input.value = '';
    respond(value);
  });
  quick.addEventListener('click', event => {
    const button = event.target.closest('button[data-question]');
    if (button && !isResponding) respond(button.dataset.question);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.classList.contains('is-open')) shut();
  });

  loadKnowledge();
})();