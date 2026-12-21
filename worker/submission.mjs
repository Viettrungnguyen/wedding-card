import { createSheetsWriter } from './sheets.mjs';
const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

// Keep the class and v1 migration from the existing happywedding-party Worker.
export class RsvpSubmission {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.writeRsvp = createSheetsWriter(env);
    this.queue = Promise.resolve();
  }

  async fetch(request) {
    if (!this.writeRsvp) return json(503, { error: 'Sổ hồi đáp chưa sẵn sàng.' });
    const { data, requestId } = await request.json();
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)));
    const hash = [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('');
    // Serialize concurrent deliveries without holding blockConcurrencyWhile over network I/O.
    const work = this.queue.then(async () => {
      const previous = await this.ctx.storage.get('sent');
      if (previous) return previous.hash === hash ? json(200, { ok: true, id: requestId, duplicate: true })
        : json(409, { error: 'Nội dung phản hồi đã thay đổi. Bạn tải lại thiệp nhé.' });
      try {
        const guestNote = data.guests >= 4 ? `Thiệp 3D · Số khách đã chọn: ${data.guests}` : '';
        await this.writeRsvp({
          name: data.name,
          phone: data.phone ?? '',
          side: data.side ?? '',
          attendance: data.attend === 'yes' ? 'Có' : 'Không',
          guests: data.guests >= 4 ? '4+' : data.guests,
          events: data.events ?? [],
          message: [data.message, guestNote].filter(Boolean).join('\n'),
        }, requestId);
        await this.ctx.storage.put('sent', { hash });
        await this.ctx.storage.setAlarm(Date.now() + 24 * 60 * 60 * 1000);
        return json(201, { ok: true, id: requestId });
      } catch {
        return json(502, { error: 'Chưa xác nhận lưu được lời hồi đáp. Bạn thử gửi lại sau ít phút nhé.' });
      }
    });
    this.queue = work.catch(() => {});
    return work;
  }

  async alarm() { await this.ctx.storage.deleteAll(); }
}
