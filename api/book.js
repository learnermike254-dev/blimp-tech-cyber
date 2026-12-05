/**
 * Vercel serverless function: POST /api/book
 * Validates a booking request and stores it in Supabase (table: public.bookings).
 *
 * Required environment variables (set in Vercel > Project > Settings > Environment Variables):
 *   SUPABASE_URL                e.g. https://abcdxyz.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY   secret key; server-side ONLY, never put it in script.js
 * Optional:
 *   ALLOWED_ORIGIN              e.g. https://www.yourdomain.co.ke  (blocks other sites from posting)
 *
 * No npm packages needed: uses the built-in fetch of Node 18+.
 */

const PHONE_RE = /^(?:\+?254|0)[17]\d{8}$/;
const SERVICES = [
  'Secretarial Services',
  'Government Services',
  'Non-Government Services',
  'Bookings & Brand Recognition',
  'Not sure, please advise'
];

function clean(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

function send(res, status, payload) {
  res.status(status).setHeader('Cache-Control', 'no-store').json(payload);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { ok: false, error: 'Method not allowed' });
  }

  // Optional origin lock
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && req.headers.origin && req.headers.origin !== allowed) {
    return send(res, 403, { ok: false, error: 'Forbidden' });
  }

  // Parse body
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { return send(res, 400, { ok: false, error: 'Invalid JSON' }); }
  }
  if (!body || typeof body !== 'object') { return send(res, 400, { ok: false, error: 'Invalid body' }); }

  // Honeypot: real visitors never fill this hidden field. Pretend success to bots.
  if (clean(body.website, 100)) { return send(res, 200, { ok: true }); }

  // Cloudflare Turnstile: enforced only when TURNSTILE_SECRET_KEY is set. Fails closed.
  const tsSecret = process.env.TURNSTILE_SECRET_KEY;
  if (tsSecret) {
    const token = clean(body.turnstileToken, 2048);
    if (!token) { return send(res, 403, { ok: false, error: 'Security check required' }); }
    try {
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const form = new URLSearchParams({ secret: tsSecret, response: token });
      if (ip) { form.set('remoteip', ip); }
      const v = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
      const out = await v.json();
      if (!out.success) { return send(res, 403, { ok: false, error: 'Security check failed' }); }
    } catch (err) {
      console.error('Turnstile verification error', err);
      return send(res, 502, { ok: false, error: 'Could not verify security check' });
    }
  }

  const name = clean(body.name, 80);
  const phone = clean(body.phone, 30);
  const service = clean(body.service, 60);
  const message = clean(body.message, 600);
  const time = clean(body.time, 20);
  const date = clean(body.date, 10);
  const channel = body.channel === 'email' ? 'email' : 'whatsapp';

  const errors = [];
  if (name.length < 2) { errors.push('name'); }
  if (!PHONE_RE.test(phone.replace(/[\s\-().]/g, ''))) { errors.push('phone'); }
  if (SERVICES.indexOf(service) === -1) { errors.push('service'); }
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) { errors.push('date'); }
  else if (date) {
    // Reject impossible dates like 2026-02-30 that pass the regex but fail the DB insert.
    const p = date.split('-').map(Number);
    const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    if (dt.getUTCFullYear() !== p[0] || dt.getUTCMonth() !== p[1] - 1 || dt.getUTCDate() !== p[2]) { errors.push('date'); }
  }
  if (errors.length) { return send(res, 422, { ok: false, error: 'Invalid fields', fields: errors }); }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    return send(res, 500, { ok: false, error: 'Server not configured' });
  }

  const row = {
    name: name,
    phone: phone,
    service: service,
    preferred_date: date || null,
    preferred_time: time || null,
    message: message || null,
    channel: channel
  };

  try {
    const r = await fetch(url.replace(/\/+$/, '') + '/rest/v1/bookings', {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(row)
    });
    if (!r.ok) {
      console.error('Supabase insert failed', r.status, await r.text());
      return send(res, 502, { ok: false, error: 'Could not save booking' });
    }
    return send(res, 201, { ok: true });
  } catch (err) {
    console.error('Supabase request error', err);
    return send(res, 502, { ok: false, error: 'Could not save booking' });
  }
};
