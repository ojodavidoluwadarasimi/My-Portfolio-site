const MODEL = 'gemini-3.1-flash-lite';
// Paid checkout flow: prototypes are stored server-side until Paystack verifies payment.

const MAX_BRIEF = 4000;

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(JSON.stringify(body));
}

function extractJson(text) {
  const cleaned = String(text || '').trim().replace(/^\`\`\`(?:json)?\s*/i, '').replace(/\s*\`\`\`$/, '');
  try { return JSON.parse(cleaned); } catch (_) {}
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first >= 0 && last > first) return JSON.parse(cleaned.slice(first, last + 1));
  throw new Error('The design model returned an invalid project package. Please try again.');
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  const origin = req.headers.origin;
  const host = req.headers.host;
  try {
    if (origin && host && new URL(origin).host !== host) return json(res, 403, { error: 'Request origin not allowed.' });
  } catch (_) { return json(res, 403, { error: 'Invalid request origin.' }); }

  const brief = req.body && req.body.brief && typeof req.body.brief === 'object' ? req.body.brief : {};
  const businessName = String(brief.businessName || '').trim().slice(0, 120);
  const businessType = String(brief.businessType || '').trim().slice(0, 160);
  const idea = String(brief.idea || '').trim().slice(0, MAX_BRIEF);
  const audience = String(brief.audience || '').trim().slice(0, 300);
  const style = String(brief.style || '').trim().slice(0, 120);
  const features = String(brief.features || '').trim().slice(0, 800);

  if (!idea || idea.length < 20) return json(res, 400, { error: 'Describe the website idea in at least 20 characters.' });
  if (!process.env.GEMINI_API_KEY) return json(res, 503, { error: 'Project Studio is not configured. Add GEMINI_API_KEY in Vercel.' });

  const prompt = `You are DAVID Project Studio, a senior product designer and frontend engineer. Turn the supplied client brief into a practical project plan and a polished, functional website prototype.

CLIENT BRIEF
Business or product: ${businessName || 'Not supplied'}
Business type: ${businessType || 'Not supplied'}
Idea: ${idea}
Target audience: ${audience || 'Infer cautiously from the idea'}
Visual direction: ${style || 'Choose a distinctive, professional direction appropriate to the business'}
Requested features: ${features || 'Recommend a sensible MVP feature set'}

Return ONLY valid JSON with exactly these keys:
{
 "projectName": "short name",
 "summary": "2-3 sentence concept",
 "audience": "target audience",
 "designDirection": "specific visual direction including palette, typography and layout",
 "pages": [{"name":"Page name","purpose":"What it does"}],
 "features": ["feature"],
 "stack": ["technology"],
 "milestones": [{"name":"Milestone","description":"Deliverable"}],
 "html": "complete standalone HTML document"
}

HTML REQUIREMENTS
- Generate a complete responsive website prototype, not a wireframe or description.
- Include all HTML, CSS and any small vanilla JavaScript inside this one HTML document.
- Use polished visual hierarchy, thoughtful spacing, strong typography, responsive mobile layout, accessible labels and realistic sample content relevant to the brief.
- Include a working navigation, clear hero section, relevant sections, and functional interactions where appropriate (for example mobile menu, tabs, filters, FAQ accordion, or add-to-cart demo depending on project).
- Do not include API calls, real payment processing, login/auth claims, backend/database claims, external scripts, external fonts, external images or remote resources. Use CSS gradients, inline SVG, and well-designed placeholders instead.
- Do not use copyrighted brand assets. Make the prototype self-contained and safe to display in a sandboxed iframe.
- Keep the HTML concise enough to fit in the response. Focus on a coherent homepage prototype with useful interactions.
- Clearly treat all sample products, testimonials, figures and business details as illustrative placeholders, not real client facts.
- Return JSON string escaping correctly. No markdown fences and no text outside JSON.`;

  try {
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent?key=' + encodeURIComponent(process.env.GEMINI_API_KEY);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.75,
          maxOutputTokens: 8192,
          responseMimeType: 'application/json'
        }
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.error && data.error.message ? data.error.message : 'Gemini project generation failed.';
      console.error('DAVID Project Studio Gemini error:', response.status, detail);
      return json(res, response.status === 429 ? 429 : 502, { error: detail });
    }
    const output = (data.candidates || []).flatMap(c => c.content && c.content.parts || []).map(p => p.text || '').join('').trim();
    if (!output) return json(res, 502, { error: 'Gemini returned an empty project package. Please try again.' });
    const project = extractJson(output);
    const required = ['projectName', 'summary', 'designDirection', 'pages', 'features', 'stack', 'milestones', 'html'];
    if (!required.every(key => project[key] !== undefined)) return json(res, 502, { error: 'The generated project package is incomplete. Please try again.' });
    if (typeof project.html !== 'string' || !/<html[\s>]/i.test(project.html) || !/<\/html>/i.test(project.html)) {
      return json(res, 502, { error: 'The generated website template was incomplete. Please regenerate it.' });
    }
    if (project.html.length > 90000) return json(res, 502, { error: 'The generated prototype exceeded the preview limit. Try a smaller brief.' });
    return json(res, 200, { project, model: MODEL });
  } catch (error) {
    console.error('DAVID Project Studio error:', error);
    return json(res, 500, { error: error.message || 'Project generation failed. Please try again.' });
  }
};
