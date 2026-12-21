import { isIP } from 'node:net';
import { handleSheetRequest, json } from '../lib/rsvp-handler.mjs';
import { createSheetsWriter, formatRsvpForSheet } from '../lib/rsvp-sheets.mjs';

// These limits apply within one function instance. Apps Script deduplicates
// deliveries across instances using the same request ID.
const requestsByIP = new Map();
let requestCount = 0;
let resetAt = 0;

function allowRequest(request) {
  const now = Date.now();
  if (now >= resetAt) {
    requestsByIP.clear();
    requestCount = 0;
    resetAt = now + 60_000;
  }
  const forwarded = request.headers.get('x-vercel-forwarded-for')?.trim() || '';
  const ip = isIP(forwarded) ? forwarded : 'local';
  const count = requestsByIP.get(ip) ?? 0;
  if (count >= 5 || requestCount >= 100) return false;
  requestsByIP.set(ip, count + 1);
  requestCount++;
  return true;
}

export default {
  fetch(request) {
    return handleSheetRequest(request, process.env, async (request, data, _key, requestId) => {
      const writeRsvp = createSheetsWriter(process.env);
      if (!writeRsvp) return json({ error: 'Sổ hồi đáp chưa sẵn sàng. Bạn vui lòng quay lại sau nhé.' }, 503);
      if (!allowRequest(request)) {
        return json({ error: 'Bạn đã gửi nhiều lần. Vui lòng thử lại sau một phút nhé.' }, 429, { 'Retry-After': '60' });
      }
      try {
        await writeRsvp(formatRsvpForSheet(data), requestId);
        return json({ ok: true, id: requestId });
      } catch {
        return json({ error: 'Chưa xác nhận lưu được lời hồi đáp. Bạn thử gửi lại sau ít phút nhé.' }, 502);
      }
    });
  },
};
