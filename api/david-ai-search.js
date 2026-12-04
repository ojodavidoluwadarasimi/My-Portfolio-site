/* DAVID AI web search proxy. Keep TAVILY_API_KEY in Vercel environment variables. */
const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff'
};

function send(res, status, body) {
  Object.keys(HEADERS).forEach(function (key) { res.setHeader(key, HEADERS[key]); });
  return res.status(status).json(body);
}

module.exports = async function (req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed.' });

  const origin = req.headers.origin;
  const host = req.headers.host;
  try {
    if (!origin || new URL(origin).host !== host) {
      return send(res, 403, { error: 'Request origin not allowed.' });
    }
  } catch (_) {
    return send(res, 403, { error: 'Request origin not allowed.' });
  }

  const query = req.body && typeof req.body.query === 'string'
    ? req.body.query.trim().slice(0, 400)
    : '';
  if (!query || query.length < 3) return send(res, 400, { error: 'Enter a more specific search question.' });

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return send(res, 503, { error: 'Live search is not configured yet.' });

  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query: query,
        search_depth: 'basic',
        topic: 'general',
        max_results: 5,
        include_answer: false,
        include_raw_content: false
      })
    });

    if (!response.ok) {
      return send(res, 502, { error: 'The live search service could not complete that search.' });
    }

    const data = await response.json();
    const results = (Array.isArray(data.results) ? data.results : []).slice(0, 5).map(function (item) {
      return {
        title: String(item.title || 'Source').slice(0, 180),
        url: String(item.url || ''),
        content: String(item.content || '').slice(0, 900),
        score: Number(item.score || 0)
      };
    }).filter(function (item) {
      return /^https?:\/\//i.test(item.url) && item.content;
    });

    return send(res, 200, { query: query, results: results });
  } catch (_) {
    return send(res, 502, { error: 'Live search is temporarily unavailable.' });
  }
};
