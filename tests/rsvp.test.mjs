import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRSVP, RsvpSubmission, validateRSVP } from '../worker/index.mjs';

const url = 'https://wedding.example/api/rsvp';
const valid = { name: '  Nguyễn Văn An  ', attend: 'yes', guests: 2, phone: ' 0901234567 ' };
const ceremony = 'Lễ Thành Hôn (09:00 ngày 17/01)';
const full = { ...valid, side: 'Nhà Gái', events: [ceremony], message: ' Chúc hai bạn hạnh phúc! ' };
const request = (body = valid, headers = {}) => new Request(url, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: new URL(url).origin, ...headers },
  body: JSON.stringify(body),
});

function fixture(t, reply) {
  const posts = [];
  t.mock.method(globalThis, 'fetch', async (target, options) => {
    const body = JSON.parse(options.body);
    posts.push({ url: String(target), body });
    return reply ? reply(body) : Response.json({ ok: true, requestId: body.row[1] });
  });
  const objects = new Map();
  const env = {
    GOOGLE_SHEETS_WEBHOOK_URL: 'https://script.google.com/macros/s/shared-test/exec',
    GOOGLE_SHEETS_WEBHOOK_SECRET: 'test-secret',
    RSVP_RATE_LIMITER: { limit: async () => ({ success: true }) },
    RSVP_SUBMISSIONS: {
      idFromName: name => name,
      get(name) {
        if (!objects.has(name)) {
          const records = new Map();
          const ctx = { storage: {
            get: async key => records.get(key),
            put: async (key, value) => records.set(key, value),
            setAlarm: async () => {},
          } };
          const object = new RsvpSubmission(ctx, env);
          objects.set(name, { fetch: (target, options) => object.fetch(new Request(target, options)) });
        }
        return objects.get(name);
      },
    },
  };
  return { env, posts };
}

test('trims valid names and rejects unsupported attendance or guest counts', () => {
  assert.deepEqual(validateRSVP(valid), { name: 'Nguyễn Văn An', attend: 'yes', guests: 2, phone: '0901234567' });
  assert.ok(validateRSVP({ ...valid, attend: 'no', guests: 0 }));
  assert.ok(validateRSVP({ ...full, events: ['Lễ Thành Hôn (10h30 ngày 17/01)'] }));
  for (const body of [null, [], { ...valid, name: ' ' }, { ...valid, name: 'An\nNguyễn' }, { ...valid, name: 'a'.repeat(101) },
    { ...valid, attend: 'no' }, { ...valid, attend: 'maybe' }, { ...valid, guests: '2' },
    { ...valid, guests: 0 }, { ...valid, guests: 11 }, { ...valid, guests: 1.5 },
    { ...full, phone: undefined }, { ...full, phone: '' }, { ...full, phone: '   ' },
    { ...full, phone: 901234567 }, { ...full, phone: '090\t123' }, { ...full, phone: '0'.repeat(31) },
    { ...full, side: '' }, { ...full, side: 'Khác' }, { ...full, events: [] },
    { ...full, events: [ceremony, ceremony] }, { ...full, events: ['Lễ khác'] },
    { ...full, message: 'a'.repeat(1001) }, { ...full, message: 'Xin\u0000 chào' }]) {
    assert.equal(validateRSVP(body), null);
  }
});

test('writes both attendance choices in the shared nine-column Sheet format', async t => {
  const { env, posts } = fixture(t);
  const form = { ...full, events: undefined, message: undefined };
  assert.equal((await handleRSVP(request(form), env)).status, 201);
  assert.equal((await handleRSVP(request({ ...form, attend: 'no', guests: 0 }), env)).status, 201);
  const { url: endpoint, body: { secret, row } } = posts[0];
  assert.equal(endpoint, env.GOOGLE_SHEETS_WEBHOOK_URL);
  assert.equal(secret, env.GOOGLE_SHEETS_WEBHOOK_SECRET);
  assert.match(row[0], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  assert.match(row[1], /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/);
  assert.deepEqual(row.slice(2), ['Nguyễn Văn An', '0901234567', 'Nhà Gái', 'Có', 2, '', '']);
  assert.deepEqual(posts[1].body.row.slice(2), ['Nguyễn Văn An', '0901234567', 'Nhà Gái', 'Không', 0, '', '']);
});

test('keeps the exact guest count in the notes for the shared 4+ category', async t => {
  const { env, posts } = fixture(t);
  const message = 'ệ'.repeat(1000);
  assert.equal((await handleRSVP(request({ ...full, guests: 8, message }), env)).status, 201);
  assert.deepEqual(posts[0].body.row.slice(6), ['4+', ceremony, `${message}\nThiệp 3D · Số khách đã chọn: 8`]);
});

test('serializes retries and rejects a changed submission with the same key', async t => {
  const { env, posts } = fixture(t);
  const headers = { 'idempotency-key': 'legacy-key-123456789012345' };
  const replies = await Promise.all([handleRSVP(request(valid, headers), env), handleRSVP(request(valid, headers), env)]);
  assert.deepEqual(replies.map(reply => reply.status).sort(), [200, 201]);
  assert.equal((await replies.find(reply => reply.status === 200).json()).duplicate, true);
  assert.equal((await handleRSVP(request({ ...valid, guests: 3 }, headers), env)).status, 409);
  assert.equal(posts.length, 1);
});

test('requires acknowledgement for the same row and permits a failed request to retry', async t => {
  let fail = true;
  const { env, posts } = fixture(t, body => fail
    ? Response.json({ ok: true, requestId: 'wrong-id' })
    : Response.json({ ok: true, requestId: body.row[1] }));
  const headers = { 'idempotency-key': 'retry-key-123456789012345' };
  const response = await handleRSVP(request(valid, headers), env);
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /test-secret|script\.google\.com/);
  fail = false;
  assert.equal((await handleRSVP(request(valid, headers), env)).status, 201);
  assert.equal(posts[0].body.row[1], posts[1].body.row[1]);
});

test('stops malformed and limited requests before contacting the Sheet', async t => {
  const { env, posts } = fixture(t);
  assert.equal((await handleRSVP(new Request(url), env)).status, 405);
  assert.equal((await handleRSVP(request(valid, { origin: 'https://other.example' }), env)).status, 403);
  assert.equal((await handleRSVP(request(valid, { 'content-type': 'text/plain' }), env)).status, 415);
  const malformed = new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
  assert.equal((await handleRSVP(malformed, env)).status, 400);
  assert.equal((await handleRSVP(request({ ...valid, phone: undefined }), env)).status, 400);
  assert.equal((await handleRSVP(request({ ...valid, name: 'x'.repeat(13000) }), env)).status, 413);
  assert.equal((await handleRSVP(request(), {})).status, 503);
  const limited = await handleRSVP(request(), { ...env, RSVP_RATE_LIMITER: { limit: async () => ({ success: false }) } });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal(posts.length, 0);
});
