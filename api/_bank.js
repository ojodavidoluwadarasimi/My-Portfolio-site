/* Shared logic. Account details live ONLY in the BANK_DETAILS environment
   variable on the host, never in this repo. Returns one currency per request. */
var CURRENCIES = ['USD', 'EUR', 'GBP', 'NGN'];
var PLANS = ['portfolio', 'educational', 'ecommerce', 'support'];
var H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

function sameSite(origin, host) {
  if (!origin) return false;
  try { var o = new URL(origin).host; return o === host || /^localhost(:\d+)?$/.test(o); } catch (e) { return false; }
}

module.exports = function handle(method, body, origin, host) {
  if (method !== 'POST') return { status: 405, headers: H, body: { error: 'Method not allowed' } };
  if (!sameSite(origin, host)) return { status: 403, headers: H, body: { error: 'Not allowed' } };
  if (!body || typeof body !== 'object') return { status: 400, headers: H, body: { error: 'Bad request' } };
  if (body.website) return { status: 400, headers: H, body: { error: 'Bad request' } }; /* honeypot */
  if (CURRENCIES.indexOf(body.currency) < 0 || PLANS.indexOf(body.plan) < 0) return { status: 400, headers: H, body: { error: 'Bad request' } };
  var all;
  try { all = JSON.parse(process.env.BANK_DETAILS || ''); } catch (e) { all = null; }
  if (!all || !Array.isArray(all[body.currency])) return { status: 503, headers: H, body: { error: 'Bank details are not available right now. Please message me on WhatsApp.' } };
  return { status: 200, headers: H, body: { currency: body.currency, fields: all[body.currency] } };
};
