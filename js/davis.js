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

    if (includesAny(q, ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening'])) {
      return { text: 'Hey. Welcome to Ojo’s portfolio. What would you like to know about his work, projects or services?', actions: [] };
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
    return {
      text: 'That is a little beyond the information I have about Ojo at the moment. I can still help you explore the question. You can search the web, continue with ChatGPT for a broader answer, or ask Ojo directly if it concerns his work or a project.',
      actions: [
        { label: 'Search the web', url: 'https://www.google.com/search?q=' + encodeURIComponent(raw) },
        ...linkActions(raw)
      ]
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

  function respond(raw) {
    const question = safe(raw).trim();
    if (!question) return;
    addMessage(question, 'user');
    const result = answerQuestion(question);
    window.setTimeout(() => {
      addMessage(result.text, 'bot');
      addActions(result.actions);
    }, 220);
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
    addMessage('Hi, I’m DAVID AI. I can help you get to know Ojo, understand what he has built or figure out whether he can help with your project. What are you looking for?', 'bot');
  });
})();