const vietnamTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'medium',
});

export function formatRsvpForSheet(data) {
  const guestNote = data.guests >= 4 ? `Thiệp 3D · Số khách đã chọn: ${data.guests}` : '';
  return {
    name: data.name,
    phone: data.phone ?? '',
    side: data.side ?? '',
    attendance: data.attend === 'yes' ? 'Có' : 'Không',
    guests: data.guests >= 4 ? '4+' : data.guests,
    events: data.events ?? [],
    message: [data.message, guestNote].filter(Boolean).join('\n'),
  };
}

export function createSheetsWriter(env, { fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  const secret = env.GOOGLE_SHEETS_WEBHOOK_SECRET?.trim();
  const endpoint = URL.parse(env.GOOGLE_SHEETS_WEBHOOK_URL?.trim() || '');
  if (!secret || endpoint?.origin !== 'https://script.google.com' ||
      endpoint.username || endpoint.password ||
      !/^\/(?:macros|a\/macros\/[\w.-]+)\/s\/[\w-]+\/exec$/.test(endpoint.pathname)) return null;

  return async function appendRsvp(data, id) {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({ secret, row: [
        vietnamTime.format(now()), id, data.name, data.phone, data.side, data.attendance,
        data.guests === '4+' ? data.guests : Number(data.guests), data.events.join('\n'), data.message,
      ] }),
    });
    const reply = response.ok ? await response.json() : null;
    if (reply?.ok !== true || reply.requestId !== id) {
      throw new Error('Apps Script did not confirm the RSVP row');
    }
  };
}
