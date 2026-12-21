import { handleSheetRequest, json } from '../lib/rsvp-handler.mjs';

export { validateRSVP } from '../lib/rsvp-handler.mjs';
export { RsvpSubmission } from './submission.mjs';

export function handleRSVP(request, env) {
  return handleSheetRequest(request, env, async (request, data, key, requestId) => {
    if (!env.RSVP_SUBMISSIONS || !env.RSVP_RATE_LIMITER) {
      return json({ error: 'Sổ hồi đáp chưa sẵn sàng. Bạn vui lòng quay lại sau nhé.' }, 503);
    }
    const rawIP = request.headers.get('CF-Connecting-IP') || 'local';
    const { success } = await env.RSVP_RATE_LIMITER.limit({ key: `rsvp:${rawIP}` });
    if (!success) return json({ error: 'Bạn đã gửi nhiều lần. Vui lòng thử lại sau một phút nhé.' }, 429, { 'Retry-After': '60' });
    const object = env.RSVP_SUBMISSIONS.get(env.RSVP_SUBMISSIONS.idFromName(key));
    return object.fetch('https://rsvp.internal/', {
      method: 'POST', body: JSON.stringify({ data, requestId }),
    });
  });
}
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/rsvp') return handleRSVP(request, env);
    if (path.startsWith('/api/')) return json({ error: 'Không tìm thấy API.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
