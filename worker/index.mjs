import rsvpOptions from '../src/rsvp-options.json' with { type: 'json' };

export { RsvpSubmission } from './submission.mjs';
const MAX_BODY = 12000;
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { ...headers, ...extra } });
export function validateRSVP(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const name = typeof body.name === 'string' ? body.name.trim().normalize('NFC') : '';
  if (name.length < 2 || name.length > 100 || /[\u0000-\u001f\u007f]/u.test(name)) return null;
  if (body.attend !== 'yes' && body.attend !== 'no') return null;
  if (!Number.isInteger(body.guests)) return null;
  if (body.attend === 'yes' && (body.guests < 1 || body.guests > 10)) return null;
  if (body.attend === 'no' && body.guests !== 0) return null;
  const { phone = '', side, events, message = '' } = body;
  if (typeof phone !== 'string' || phone.length > 30 || /[\u0000-\u001f\u007f]/u.test(phone)) return null;
  if (typeof message !== 'string' || message.length > 1000 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(message)) return null;
  if (side !== undefined && !rsvpOptions.sides.includes(side)) return null;
  if (events !== undefined && (!Array.isArray(events) || events.length > 1 ||
      events.some(event => event !== rsvpOptions.ceremony) || (body.attend === 'yes' && !events.length))) return null;

  // Omit empty additions so retries from the original form retain their stored hash.
  const data = { name, attend: body.attend, guests: body.guests };
  if (phone.trim()) data.phone = phone.trim();
  if (side) data.side = side;
  if (body.attend === 'yes' && events?.length) data.events = events;
  if (message.trim()) data.message = message.trim();
  return data;
}
async function readBody(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY) throw new Error('too-large');
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) { await reader.cancel(); throw new Error('too-large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const joined = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(joined);
}
async function sheetRequestId(key) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  const value = [...new Uint8Array(digest, 0, 16)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}
export async function handleRSVP(request, env) {
  if (request.method !== 'POST') return json({ error: 'Phương thức không được hỗ trợ.' }, 405, { Allow: 'POST' });
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'Nguồn gửi không hợp lệ.' }, 403);
  if (request.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'Nguồn gửi không hợp lệ.' }, 403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return json({ error: 'Vui lòng gửi nội dung JSON.' }, 415);
  let body;
  try { body = JSON.parse(await readBody(request)); }
  catch (error) { return json({ error: error.message === 'too-large' ? 'Nội dung quá dài.' : 'Nội dung JSON không hợp lệ.' }, error.message === 'too-large' ? 413 : 400); }
  const data = validateRSVP(body);
  if (!data) return json({ error: 'Bạn kiểm tra lại thông tin trong lời hồi đáp nhé.' }, 400);
  if (!env.RSVP_SUBMISSIONS || !env.RSVP_RATE_LIMITER || !env.GOOGLE_SHEETS_WEBHOOK_URL || !env.GOOGLE_SHEETS_WEBHOOK_SECRET) {
    return json({ error: 'Sổ hồi đáp chưa sẵn sàng. Bạn vui lòng quay lại sau nhé.' }, 503);
  }
  const requestKey = request.headers.get('idempotency-key') || crypto.randomUUID();
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(requestKey)) return json({ error: 'Mã xác nhận không hợp lệ.' }, 400);
  try {
    const rawIP = request.headers.get('CF-Connecting-IP') || 'local';
    const { success } = await env.RSVP_RATE_LIMITER.limit({ key: `rsvp:${rawIP}` });
    if (!success) return json({ error: 'Bạn đã gửi nhiều lần. Vui lòng thử lại sau một phút nhé.' }, 429, { 'Retry-After': '60' });
    const key = `thiep3d:sheets:${requestKey}`;
    const requestId = await sheetRequestId(key);
    const object = env.RSVP_SUBMISSIONS.get(env.RSVP_SUBMISSIONS.idFromName(key));
    return await object.fetch('https://rsvp.internal/', {
      method: 'POST', body: JSON.stringify({ data, requestId }),
    });
  } catch {
    return json({ error: 'Chưa xác nhận được lời hồi đáp. Bạn vui lòng thử gửi lại nhé.' }, 503);
  }
}
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/rsvp') return handleRSVP(request, env);
    if (path.startsWith('/api/')) return json({ error: 'Không tìm thấy API.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
