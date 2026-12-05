const crypto = require('crypto');
const TABLE = 'project_studio_orders';
function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Project Studio storage is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel.');
  return { url: url.replace(/\/$/, ''), key };
}
function headers(extra = {}) {
  const c = config();
  return { apikey: c.key, Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json', ...extra };
}
function hashToken(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }
async function request(path, options = {}) {
  const c = config();
  const response = await fetch(c.url + '/rest/v1/' + path, { ...options, headers: headers(options.headers || {}) });
  const body = await response.text();
  let data = null; try { data = body ? JSON.parse(body) : null; } catch (_) {}
  if (!response.ok) {
    const message = data && data.message ? data.message : 'Supabase storage request failed.';
    throw new Error(message);
  }
  return data;
}
async function insertOrder(order) {
  const rows = await request(TABLE, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(order) });
  return rows && rows[0];
}
async function findByReference(reference) {
  const rows = await request(TABLE + '?payment_reference=eq.' + encodeURIComponent(reference) + '&select=*', { method: 'GET' });
  return rows && rows[0];
}
async function markPaid(id, paidAt) {
  await request(TABLE + '?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'paid', paid_at: paidAt }) });
}
module.exports = { hashToken, insertOrder, findByReference, markPaid };