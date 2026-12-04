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

  const clean = value => String(value || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const sleep = ms => new Promise(resolve => window.setTimeout(resolve, ms));

  async function typeMessage(text) {
    const node = document.createElement('div');
    node.className = 'david-ai-msg bot';
    messages.appendChild(node);
    const cursor = document.createElement('span');
    cursor.className = 'david-ai-cursor';
    node.appendChild(cursor);
    let output = '';
    for (let i = 0; i < text.length; i++) {
      output += text[i];
      node.textContent = output;
      node.appendChild(cursor);
      messages.scrollTop = messages.scrollHeight;
      const ch = text[i];
      const delay = ch === '.' || ch === '?' || ch === '!' ? 150 : ch === ',' ? 90 : 17 + Math.random() * 17;
      await sleep(delay);
    }
    cursor.remove();
    history.push({ role: 'assistant', content: text });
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
    addMessage(question, 'user');
    const result = answerQuestion(question);
    if (result.search) {
      await typeMessage('Give me a moment. I’m checking a few sources for you.');
      try {
        const response = await fetch('/api/david-ai-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: question })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Search unavailable');
        if (!data.results || !data.results.length) throw new Error('I could not find useful search results for that question.');
        const summary = data.results.slice(0, 3).map((item, index) =>
          (index + 1) + '. ' + item.title + '\\n' + item.content
        ).join('\\n\\n');
        await typeMessage('Here are the most relevant results I found. These are source summaries, so open the links to read the full information:\\n\\n' + summary);
        addActions(data.results.map(item => ({ label: item.title.slice(0, 42), url: item.url })));
        addActions(linkActions(question));
      } catch (error) {
        await typeMessage('I could not retrieve live search results just now. You can continue this question with ChatGPT or ask Ojo directly.');
        addActions(linkActions(question));
      }
      return;
    }
    await typeMessage(result.text);
    addActions(result.actions);
  }

  function open() {
    panel.classList.add('is-open');
    launch.setAttribute('aria-expanded', 'true');
    input.focus();
  }
  function shut() {
    panel.classList.remove('is-open');
    launch.setAttribute('aria-expanded', 'false');
    launch.focus();
  }

  launch.addEventListener('click', () => panel.classList.contains('is-open') ? shut() : open());
  close.addEventListener('click', shut);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    respond(value);
  });
  quick.addEventListener('click', event => {
    const button = event.target.closest('button[data-question]');
    if (button) respond(button.dataset.question);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.classList.contains('is-open')) shut();
  });

  loadKnowledge().then(() => {
    typeMessage('Hey, welcome in. I’m DAVID AI, Ojo’s portfolio assistant. I can tell you about him, walk you through the things he has built, or help you figure out whether he can take on your project. What brings you here today?');
  });
})();