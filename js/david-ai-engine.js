(function () {
  async function reply(message, history) {
    const response = await fetch('/api/david-ai-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history: Array.isArray(history) ? history.slice(-12) : [] })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'DAVID AI is temporarily unavailable.');
    return data;
  }
  window.DAVIDAIEngine = { reply };
})();